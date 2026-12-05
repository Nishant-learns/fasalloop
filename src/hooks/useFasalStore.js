import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CROPS, SCENARIO_PRESETS } from '../lib/crops.js';
import { daysBetweenDates } from '../lib/fasalData.js';
import { getStageDefinitions } from '../lib/stageDefinitions.js';
import {
  computeSeasonExpenses,
  loadActiveFieldId,
  loadFields,
  resetToDemoFields,
  saveActiveFieldId,
  saveFields,
} from '../lib/fasalStorage.js';
import { fetchDistrictWeather, loadCachedWeather } from '../lib/weather.js';
import {
  clearBatchHistory,
  enqueueOfflineOffer,
  loadBatchHistory,
  loadOfflineQueue,
  removeQueuedOffer,
  saveBatchToHistory,
} from '../lib/storage.js';
import { postJson } from '../lib/apiClient.js';

/**
 * Centralized FasalLoop Crop-Season OS store hook.
 * Separates multi-field season persistence, task/health mutations, weather sync,
 * and offline queue management cleanly from UI routing in App.jsx.
 */
export function useFasalStore() {
  const navigate = useNavigate();
  const [fields, setFields] = useState(() => loadFields());
  const [activeFieldId, setActiveFieldId] = useState(() => loadActiveFieldId(loadFields()));
  const [browserOnline, setBrowserOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [simulateOffline, setSimulateOffline] = useState(false);
  const [weather, setWeather] = useState(() => loadCachedWeather());
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [customCoords, setCustomCoords] = useState(null);
  const [batchHistory, setBatchHistory] = useState(() => loadBatchHistory());
  const [offlineQueue, setOfflineQueue] = useState(() => loadOfflineQueue());
  const [syncingQueue, setSyncingQueue] = useState(false);

  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    saveFields(fields);
  }, [fields]);

  useEffect(() => {
    if (activeFieldId) saveActiveFieldId(activeFieldId);
  }, [activeFieldId]);

  const isOfflineEffective = !browserOnline || simulateOffline;
  const activeField = useMemo(
    () => fields.find((f) => f.id === activeFieldId) || fields[0],
    [fields, activeFieldId]
  );
  const activeSeason = activeField.seasons[0];
  const crop = CROPS[activeSeason.cropId] || CROPS.maize;
  const daysSinceSowing = daysBetweenDates(activeSeason.sowingDate);
  const seasonExpenses = useMemo(() => computeSeasonExpenses(activeSeason), [activeSeason]);
  const openHealthCount = (activeSeason.healthCases || []).filter((c) => c.status !== 'Resolved').length;

  useEffect(() => {
    if (isOfflineEffective || !activeField) return;
    let cancelled = false;
    setWeatherLoading(true);
    fetchDistrictWeather({ districtName: activeField.district, customCoords })
      .then((res) => {
        if (!cancelled) setWeather(res);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setWeatherLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeField?.district, customCoords, isOfflineEffective]);

  const updateActiveSeason = (updater) => {
    setFields((prev) =>
      prev.map((f) =>
        f.id === activeField.id
          ? { ...f, seasons: f.seasons.map((s) => (s.id === activeSeason.id ? updater(s) : s)) }
          : f
      )
    );
  };

  const requestGps = () => {
    if (!navigator.geolocation) return;
    setWeatherLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => setCustomCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => setWeatherLoading(false),
      { timeout: 6000 }
    );
  };

  const createField = ({ name, cropId, variety, district, areaKatha, sowingDate }) => {
    const firstStage = getStageDefinitions(cropId)[0];
    const newFieldId = `field-${Date.now()}`;
    const newSeasonId = 'season-01';
    const newField = {
      id: newFieldId,
      name,
      district,
      areaKatha,
      isDemo: false,
      seasons: [
        {
          id: newSeasonId,
          label: `${CROPS[cropId]?.name.split(' ')[0] || cropId} · 2026–27 Season`,
          cropId,
          variety: variety || 'Standard',
          sowingDate,
          confirmedStageId: firstStage.id,
          stageVisits: { [firstStage.id]: { enteredAt: sowingDate, completedChecks: [] } },
          tasks: [],
          events: [
            {
              id: `evt-${Date.now()}`,
              date: sowingDate,
              stageId: firstStage.id,
              type: 'sowing',
              title: 'Field & Season Created',
              notes: `Started ${CROPS[cropId]?.name || cropId} (${variety}) in ${district}.`,
              costINR: 0,
              expenseCategory: null,
              imageDataUrl: '',
            },
          ],
          healthCases: [],
          harvestConfig: { moistureEnabled: true, ...SCENARIO_PRESETS[0].input, cropId, district },
        },
      ],
    };
    setFields((prev) => [newField, ...prev]);
    setActiveFieldId(newFieldId);
    setCustomCoords(null);
    navigate(`/fields/${newFieldId}/seasons/${newSeasonId}/stages/${firstStage.id}`);
  };

  const toggleChecklist = (stageId, item) => {
    updateActiveSeason((s) => {
      const visit = s.stageVisits?.[stageId] || { enteredAt: new Date().toISOString().slice(0, 10), completedChecks: [] };
      const exists = visit.completedChecks.includes(item);
      const nextChecks = exists ? visit.completedChecks.filter((c) => c !== item) : [...visit.completedChecks, item];
      return { ...s, stageVisits: { ...(s.stageVisits || {}), [stageId]: { ...visit, completedChecks: nextChecks } } };
    });
  };

  const buildCompletedEvent = (task, today) => ({
    id: `evt-${Date.now()}`,
    date: today,
    stageId: task.stageId,
    type: 'activity',
    title: `Completed: ${task.title}`,
    notes: `${task.why} (${task.sourceLabel})`,
    costINR: 0,
    expenseCategory: null,
    imageDataUrl: '',
  });

  const addTask = (taskPayload, completeImmediately = false) => {
    const today = new Date().toISOString().slice(0, 10);
    const newTask = { id: `task-${Date.now()}`, ...taskPayload, completedAt: completeImmediately ? today : undefined };
    updateActiveSeason((s) => ({
      ...s,
      tasks: [newTask, ...(s.tasks || [])],
      events: completeImmediately ? [buildCompletedEvent(taskPayload, today), ...(s.events || [])] : s.events || [],
    }));
  };

  const updateTaskStatus = (taskId, nextStatus) => {
    const today = new Date().toISOString().slice(0, 10);
    updateActiveSeason((s) => {
      const target = (s.tasks || []).find((t) => t.id === taskId);
      const nextTasks = (s.tasks || []).map((t) =>
        t.id === taskId ? { ...t, status: nextStatus, completedAt: nextStatus === 'completed' ? today : t.completedAt } : t
      );
      const nextEvents =
        nextStatus === 'completed' && target ? [buildCompletedEvent(target, today), ...(s.events || [])] : s.events || [];
      return { ...s, tasks: nextTasks, events: nextEvents };
    });
  };

  const confirmNextStage = (nextStageId) => {
    const today = new Date().toISOString().slice(0, 10);
    updateActiveSeason((s) => ({
      ...s,
      confirmedStageId: nextStageId,
      stageVisits: {
        ...(s.stageVisits || {}),
        [nextStageId]: s.stageVisits?.[nextStageId] || { enteredAt: today, completedChecks: [] },
      },
      events: [
        {
          id: `evt-${Date.now()}`,
          date: today,
          stageId: nextStageId,
          type: 'activity',
          title: `Farmer Confirmed Transition to Stage: ${nextStageId}`,
          notes: 'Stage transition confirmed manually based on field inspection.',
          costINR: 0,
          expenseCategory: null,
          imageDataUrl: '',
        },
        ...(s.events || []),
      ],
    }));
  };

  const addEvent = (eventPayload) => {
    updateActiveSeason((s) => ({
      ...s,
      events: [{ id: `evt-${Date.now()}`, ...eventPayload }, ...(s.events || [])],
    }));
  };

  const createHealthCase = ({ stageId, title, notes, images, aiAssessment }) => {
    const today = new Date().toISOString().slice(0, 10);
    const caseId = `HC-${String((activeSeason.healthCases?.length || 0) + 5).padStart(3, '0')}`;
    const newCase = {
      id: caseId,
      stageId: stageId || activeSeason.confirmedStageId,
      title,
      status: 'Monitoring',
      openedDate: today,
      initialObservation: { date: today, notes, images, aiAssessment },
      intervention: null,
      followUp: null,
    };
    updateActiveSeason((s) => ({
      ...s,
      healthCases: [newCase, ...(s.healthCases || [])],
      events: [
        {
          id: `evt-${Date.now()}`,
          date: today,
          stageId: newCase.stageId,
          type: 'health_observation',
          title: `${caseId} Opened: ${title}`,
          notes,
          costINR: 0,
          expenseCategory: null,
          imageDataUrl: images?.[0] || '',
        },
        ...(s.events || []),
      ],
    }));
  };

  const recordIntervention = (caseId, { actionTaken, costINR }) => {
    const today = new Date().toISOString().slice(0, 10);
    updateActiveSeason((s) => {
      const target = (s.healthCases || []).find((c) => c.id === caseId);
      return {
        ...s,
        healthCases: (s.healthCases || []).map((hc) =>
          hc.id === caseId ? { ...hc, intervention: { date: today, actionTaken, costINR } } : hc
        ),
        events: [
          {
            id: `evt-${Date.now()}`,
            date: today,
            stageId: target?.stageId || s.confirmedStageId,
            type: 'expense',
            title: `${caseId} Intervention`,
            notes: actionTaken,
            costINR,
            expenseCategory: 'Crop Care',
            imageDataUrl: '',
          },
          ...(s.events || []),
        ],
      };
    });
  };

  const recordFollowUp = (caseId, { notes, imageDataUrl, visualComparison }) => {
    const today = new Date().toISOString().slice(0, 10);
    const statusMap = {
      improved: 'Improved (Visual)',
      persisted: 'Persisted (Monitoring)',
      worsened: 'Worsened (Consult KVK)',
      unclear: 'Follow-Up Logged',
    };
    updateActiveSeason((s) => {
      const target = (s.healthCases || []).find((c) => c.id === caseId);
      return {
        ...s,
        healthCases: (s.healthCases || []).map((hc) =>
          hc.id === caseId
            ? { ...hc, status: statusMap[visualComparison?.trend] || 'Follow-Up Logged', followUp: { date: today, notes, imageDataUrl, visualComparison } }
            : hc
        ),
        events: [
          {
            id: `evt-${Date.now()}`,
            date: today,
            stageId: target?.stageId || s.confirmedStageId,
            type: 'health_observation',
            title: `${caseId} Follow-Up Photo`,
            notes,
            costINR: 0,
            expenseCategory: null,
            imageDataUrl,
          },
          ...(s.events || []),
        ],
      };
    });
  };

  const syncQueue = async () => {
    if (isOfflineEffective || offlineQueue.length === 0) return;
    setSyncingQueue(true);
    try {
      for (const item of offlineQueue) {
        try {
          await postJson('/api/parse-offer', {
            text: item.text,
            imageBase64: item.imageBase64 || '',
            mimeType: item.mimeType || 'image/jpeg',
            currentCropId: item.cropId || activeSeason.cropId,
          });
          setOfflineQueue(removeQueuedOffer(item.id));
        } catch {
          // Keep failed item queued
        }
      }
    } finally {
      setSyncingQueue(false);
    }
  };

  return {
    fields,
    activeField,
    activeSeason,
    crop,
    daysSinceSowing,
    seasonExpenses,
    openHealthCount,
    isOfflineEffective,
    browserOnline,
    simulateOffline,
    toggleSimulateOffline: () => setSimulateOffline((v) => !v),
    weather,
    weatherLoading,
    requestGps,
    selectField: (id) => {
      setActiveFieldId(id);
      setCustomCoords(null);
    },
    selectDistrict: (d) => {
      setCustomCoords(null);
      setFields((prev) => prev.map((f) => (f.id === activeField.id ? { ...f, district: d } : f)));
    },
    resetDemo: () => {
      const demo = resetToDemoFields();
      setFields(demo);
      setActiveFieldId(demo[0].id);
      setCustomCoords(null);
      navigate('/');
    },
    createField,
    toggleChecklist,
    addTask,
    updateTaskStatus,
    confirmNextStage,
    addEvent,
    createHealthCase,
    recordIntervention,
    recordFollowUp,
    updateHarvestConfig: (nextCfg) => updateActiveSeason((s) => ({ ...s, harvestConfig: nextCfg })),
    batchHistory,
    saveBatch: (analysis) =>
      setBatchHistory(
        saveBatchToHistory({
          cropName: analysis.crop.name,
          initialWeightQ: analysis.initialWeightQ,
          initialMoisture: analysis.initialMoisture,
          targetMoisture: analysis.targetMoisture,
          bestLabel: analysis.bestOption.label,
          netProceeds: analysis.bestOption.netProceeds,
          advantage: analysis.netAdvantageVsSecond,
        })
      ),
    clearHistory: () => setBatchHistory(clearBatchHistory()),
    offlineQueue,
    queueOffline: (item) => setOfflineQueue(enqueueOfflineOffer(item)),
    syncingQueue,
    syncQueue,
  };
}
