import React, { useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { useFasalStore } from './hooks/useFasalStore.js';
import AppShell from './components/AppShell.jsx';
import FloatingAskAi from './components/FloatingAskAi.jsx';
import OverviewPage from './pages/OverviewPage.jsx';
import StageWorkspace from './pages/StageWorkspace.jsx';
import HealthPage from './pages/HealthPage.jsx';
import LedgerPage from './pages/LedgerPage.jsx';
import HarvestPage from './pages/HarvestPage.jsx';
import AdvisoryPage from './pages/AdvisoryPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

/**
 * Root application router composing AppShell, stage-driven routes, and the floating field copilot.
 */
export default function App() {
  const store = useFasalStore();
  const [askRequest, setAskRequest] = useState(null);

  return (
    <AppShell
      fields={store.fields}
      activeField={store.activeField}
      activeSeason={store.activeSeason}
      onSelectField={store.selectField}
      onCreateField={store.createField}
      onResetDemo={store.resetDemo}
      openHealthCount={store.openHealthCount}
      seasonTotalINR={store.seasonExpenses.totalINR}
      isOfflineEffective={store.isOfflineEffective}
      browserOnline={store.browserOnline}
      simulateOffline={store.simulateOffline}
      onToggleSimulateOffline={store.toggleSimulateOffline}
      weather={store.weather}
      weatherLoading={store.weatherLoading}
      onRequestGps={store.requestGps}
    >
      <Routes>
        <Route
          path="/"
          element={
            <OverviewPage
              field={store.activeField}
              season={store.activeSeason}
              crop={store.crop}
              daysSinceSowing={store.daysSinceSowing}
              seasonExpenses={store.seasonExpenses}
              weather={store.weather}
            />
          }
        />
        <Route
          path="/fields/:fieldId/seasons/:seasonId/stages/:stageId"
          element={
            <StageWorkspace
              fields={store.fields}
              weather={store.weather}
              isOfflineEffective={store.isOfflineEffective}
              onToggleChecklist={store.toggleChecklist}
              onAddTask={store.addTask}
              onUpdateTaskStatus={store.updateTaskStatus}
              onAddEvent={store.addEvent}
              onConfirmNextStage={store.confirmNextStage}
              onCreateHealthCase={store.createHealthCase}
              onRecordIntervention={store.recordIntervention}
              onRecordFollowUp={store.recordFollowUp}
              onAskSahayak={(question) => setAskRequest({ question, ts: Date.now() })}
            />
          }
        />
        <Route
          path="/health"
          element={
            <HealthPage
              field={store.activeField}
              season={store.activeSeason}
              crop={store.crop}
              daysSinceSowing={store.daysSinceSowing}
              isOfflineEffective={store.isOfflineEffective}
              onCreateHealthCase={store.createHealthCase}
              onRecordIntervention={store.recordIntervention}
              onRecordFollowUp={store.recordFollowUp}
            />
          }
        />
        <Route
          path="/ledger"
          element={
            <LedgerPage
              field={store.activeField}
              season={store.activeSeason}
              seasonExpenses={store.seasonExpenses}
              onAddExpense={store.addEvent}
            />
          }
        />
        <Route
          path="/harvest"
          element={
            <HarvestPage
              field={store.activeField}
              season={store.activeSeason}
              seasonExpenses={store.seasonExpenses}
              weather={store.weather}
              isOfflineEffective={store.isOfflineEffective}
              offlineQueue={store.offlineQueue}
              onQueueOffline={store.queueOffline}
              onSyncQueue={store.syncQueue}
              syncingQueue={store.syncingQueue}
              batchHistory={store.batchHistory}
              onSaveBatch={store.saveBatch}
              onClearHistory={store.clearHistory}
              onUpdateHarvestConfig={store.updateHarvestConfig}
            />
          }
        />
        <Route
          path="/advisory"
          element={
            <AdvisoryPage
              field={store.activeField}
              season={store.activeSeason}
              crop={store.crop}
              daysSinceSowing={store.daysSinceSowing}
              seasonExpenses={store.seasonExpenses}
              weather={store.weather}
              weatherLoading={store.weatherLoading}
              onSelectDistrict={store.selectDistrict}
              onRequestGps={store.requestGps}
              isOfflineEffective={store.isOfflineEffective}
            />
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <FloatingAskAi
        field={store.activeField}
        season={store.activeSeason}
        crop={store.crop}
        daysSinceSowing={store.daysSinceSowing}
        seasonExpenses={store.seasonExpenses}
        weather={store.weather}
        isOfflineEffective={store.isOfflineEffective}
        askRequest={askRequest}
        onClearAskRequest={() => setAskRequest(null)}
      />
    </AppShell>
  );
}
