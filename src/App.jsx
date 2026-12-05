import React, { useEffect, useMemo, useState } from 'react';
import { Route, Routes, useNavigate } from 'react-router-dom';
import { CROPS, SCENARIO_PRESETS } from './lib/crops.js';
import { daysBetweenDates } from './lib/fasalData.js';
import {
  computeSeasonExpenses,
  loadActiveFieldId,
  loadFields,
  resetToDemoFields,
  saveActiveFieldId,
  saveFields,
} from './lib/fasalStorage.js';
import { fetchDistrictWeather, loadCachedWeather } from './lib/weather.js';
import {
  clearBatchHistory,
  enqueueOfflineOffer,
  loadBatchHistory,
  loadOfflineQueue,
  removeQueuedOffer,
  saveBatchToHistory,
} from './lib/storage.js';
import AppShell from './components/AppShell.jsx';
import OverviewPage from './pages/OverviewPage.jsx';
import JourneyPage from './pages/JourneyPage.jsx';
import HealthPage from './pages/HealthPage.jsx';
import LedgerPage from './pages/LedgerPage.jsx';
import HarvestPage from './pages/HarvestPage.jsx';
import AdvisoryPage from './pages/AdvisoryPage.jsx';

export default function App() {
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

  const crop = CROPS[activeField?.cropId] || CROPS.maize;
  const daysSinceSowing = daysBetweenDates(activeField?.sowingDate);
  const seasonExpenses = useMemo(() => computeSeasonExpenses(activeField), [activeField]);
  const openHealthCount = (activeField?.healthCases || []).filter((c) => c.status !== 'Resolved').length;

  useEffect(() => {
    if (isOfflineEffective || !activeField) return;
    let cancelled = false;
    setWeatherLoading(true);
    fetchDistrictWeather({ districtName: activeField.district, customCoords })
      .then((res) => {
        if (!cancelled) setWeather(res);
      })
      .catch(() => {
        // Keep cached weather quietly
      })
      .finally(() => {
        if (!cancelled) setWeatherLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeField?.district, customCoords, isOfflineEffective]);

  const handleRequestGps = () => {
    if (!navigator.geolocation) return;
    setWeatherLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCustomCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude });
      },
      () => {
        setWeatherLoading(false);
      },
      { timeout: 6000 }
    );
  };

  const updateActiveField = (updater) => {
    setFields((prev) => prev.map((f) => (f.id === activeField.id ? updater(f) : f)));
  };

  const handleCreateField = ({ name, cropId, district, areaKatha, sowingDate }) => {
    const newField = {
      id: `field-${Date.now()}`,
      name,
      cropId,
      district,
      areaKatha,
      sowingDate,
      confirmedStage: 'Germination',
      isDemo: false,
      events: [
        {
          id: `evt-${Date.now()}`,
          date: sowingDate,
          type: 'sowing',
          title: 'Field Created & Sowing Recorded',
          notes: `Sown ${CROPS[cropId]?.name || 'crop'} in ${district} (${areaKatha} Katha).`,
          stage: 'Germination',
          costINR: 0,
          expenseCategory: null,
          imageDataUrl: '',
        },
      ],
      healthCases: [],
      harvestConfig: {
        moistureEnabled: true,
        ...SCENARIO_PRESETS[0].input,
        cropId,
        district,
      },
    };
    setFields((prev) => [newField, ...prev]);
    setActiveFieldId(newField.id);
    setCustomCoords(null);
    navigate('/journey');
  };

  const handleAddEvent = (eventPayload) => {
    updateActiveField((f) => ({
      ...f,
      events: [{ id: `evt-${Date.now()}`, ...eventPayload }, ...(f.events || [])],
    }));
  };

  const handleCreateHealthCase = ({ title, notes, images, aiAssessment }) => {
    const today = new Date().toISOString().slice(0, 10);
    const caseId = `HC-${String((activeField.healthCases?.length || 0) + 5).padStart(3, '0')}`;
    const newCase = {
      id: caseId,
      title,
      status: 'Monitoring',
      openedDate: today,
      initialObservation: { date: today, notes, images, aiAssessment },
      intervention: null,
      followUp: null,
    };
    updateActiveField((f) => ({
      ...f,
      healthCases: [newCase, ...(f.healthCases || [])],
      events: [
        {
          id: `evt-${Date.now()}`,
          date: today,
          type: 'health_observation',
          title: `${caseId} Opened: ${title}`,
          notes,
          stage: f.confirmedStage,
          costINR: 0,
          expenseCategory: null,
          imageDataUrl: images?.[0] || '',
        },
        ...(f.events || []),
      ],
    }));
  };

  const handleRecordIntervention = (caseId, { actionTaken, costINR }) => {
    const today = new Date().toISOString().slice(0, 10);
    updateActiveField((f) => ({
      ...f,
      healthCases: (f.healthCases || []).map((hc) =>
        hc.id === caseId ? { ...hc, intervention: { date: today, actionTaken, costINR } } : hc
      ),
      events: [
        {
          id: `evt-${Date.now()}`,
          date: today,
          type: 'expense',
          title: `${caseId} Intervention`,
          notes: actionTaken,
          stage: f.confirmedStage,
          costINR,
          expenseCategory: 'Crop Care',
          imageDataUrl: '',
        },
        ...(f.events || []),
      ],
    }));
  };

  const handleRecordFollowUp = (caseId, { notes, imageDataUrl, visualComparison }) => {
    const today = new Date().toISOString().slice(0, 10);
    const statusMap = {
      improved: 'Improved (Visual)',
      persisted: 'Persisted (Monitoring)',
      worsened: 'Worsened (Consult KVK)',
      unclear: 'Follow-Up Logged',
    };
    updateActiveField((f) => ({
      ...f,
      healthCases: (f.healthCases || []).map((hc) =>
        hc.id === caseId
          ? {
              ...hc,
              status: statusMap[visualComparison?.trend] || 'Follow-Up Logged',
              followUp: { date: today, notes, imageDataUrl, visualComparison },
            }
          : hc
      ),
      events: [
        {
          id: `evt-${Date.now()}`,
          date: today,
          type: 'health_observation',
          title: `${caseId} Follow-Up Photo`,
          notes,
          stage: f.confirmedStage,
          costINR: 0,
          expenseCategory: null,
          imageDataUrl,
        },
        ...(f.events || []),
      ],
    }));
  };

  const handleSyncQueue = async () => {
    if (isOfflineEffective || offlineQueue.length === 0) return;
    setSyncingQueue(true);
    try {
      for (const item of offlineQueue) {
        const resp = await fetch('/api/parse-offer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: item.text,
            imageBase64: item.imageBase64 || '',
            mimeType: item.mimeType || 'image/png',
            currentCropId: item.cropId || activeField.cropId,
          }),
        });
        if (resp.ok) setOfflineQueue(removeQueuedOffer(item.id));
      }
    } finally {
      setSyncingQueue(false);
    }
  };

  return (
    <AppShell
      fields={fields}
      activeField={activeField}
      onSelectField={(id) => {
        setActiveFieldId(id);
        setCustomCoords(null);
      }}
      onCreateField={handleCreateField}
      onUpdateStage={(stage) => updateActiveField((f) => ({ ...f, confirmedStage: stage }))}
      onResetDemo={() => {
        const demo = resetToDemoFields();
        setFields(demo);
        setActiveFieldId(demo[0].id);
        setCustomCoords(null);
      }}
      openHealthCount={openHealthCount}
      seasonTotalINR={seasonExpenses.totalINR}
      isOfflineEffective={isOfflineEffective}
      browserOnline={browserOnline}
      simulateOffline={simulateOffline}
      onToggleSimulateOffline={() => setSimulateOffline((v) => !v)}
      weather={weather}
      weatherLoading={weatherLoading}
      onRequestGps={handleRequestGps}
    >
      <Routes>
        <Route
          path="/"
          element={
            <OverviewPage
              field={activeField}
              crop={crop}
              daysSinceSowing={daysSinceSowing}
              seasonExpenses={seasonExpenses}
              weather={weather}
            />
          }
        />
        <Route
          path="/journey"
          element={
            <JourneyPage
              field={activeField}
              crop={crop}
              daysSinceSowing={daysSinceSowing}
              seasonExpenses={seasonExpenses}
              weather={weather}
              isOfflineEffective={isOfflineEffective}
              onAddEvent={handleAddEvent}
              onUpdateStage={(stage) => updateActiveField((f) => ({ ...f, confirmedStage: stage }))}
            />
          }
        />
        <Route
          path="/health"
          element={
            <HealthPage
              field={activeField}
              crop={crop}
              daysSinceSowing={daysSinceSowing}
              isOfflineEffective={isOfflineEffective}
              onCreateHealthCase={handleCreateHealthCase}
              onRecordIntervention={handleRecordIntervention}
              onRecordFollowUp={handleRecordFollowUp}
            />
          }
        />
        <Route
          path="/ledger"
          element={
            <LedgerPage
              field={activeField}
              seasonExpenses={seasonExpenses}
              onAddExpense={handleAddEvent}
            />
          }
        />
        <Route
          path="/harvest"
          element={
            <HarvestPage
              field={activeField}
              seasonExpenses={seasonExpenses}
              weather={weather}
              isOfflineEffective={isOfflineEffective}
              offlineQueue={offlineQueue}
              onQueueOffline={(item) => setOfflineQueue(enqueueOfflineOffer(item))}
              onSyncQueue={handleSyncQueue}
              syncingQueue={syncingQueue}
              batchHistory={batchHistory}
              onSaveBatch={(analysis) =>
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
                )
              }
              onClearHistory={() => setBatchHistory(clearBatchHistory())}
              onUpdateHarvestConfig={(nextCfg) => updateActiveField((f) => ({ ...f, harvestConfig: nextCfg }))}
            />
          }
        />
        <Route
          path="/advisory"
          element={
            <AdvisoryPage
              field={activeField}
              crop={crop}
              daysSinceSowing={daysSinceSowing}
              seasonExpenses={seasonExpenses}
              weather={weather}
              weatherLoading={weatherLoading}
              onSelectDistrict={(d) => {
                setCustomCoords(null);
                updateActiveField((f) => ({ ...f, district: d }));
              }}
              onRequestGps={handleRequestGps}
              isOfflineEffective={isOfflineEffective}
            />
          }
        />
      </Routes>
    </AppShell>
  );
}
