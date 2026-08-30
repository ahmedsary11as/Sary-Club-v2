import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { FeatureProvider, useFeatures } from './context/FeatureContext';
import { LoginView } from './components/auth/LoginView';
import { AppLayout } from './components/layout/AppLayout';
import { DashboardView } from './components/dashboard/DashboardView';
import { PlayersListView } from './components/players/PlayersListView';
import { PlayerDetailView } from './components/players/PlayerDetailView';
import { PlayerFormModal } from './components/players/PlayerFormModal';
import { SessionsListView } from './components/sessions/SessionsListView';
import { SessionFormModal } from './components/sessions/SessionFormModal';
import { AttendanceRecordModal } from './components/attendance/AttendanceRecordModal';
import { AttendanceReportView } from './components/attendance/AttendanceReportView';
import { PaymentsView } from './components/payments/PaymentsView';
import { EvaluationsListView } from './components/evaluations/EvaluationsListView';
import { SettingsView } from './components/settings/SettingsView';
import { FeatureManagementView } from './components/settings/FeatureManagementView';
import { AuditLogsView } from './components/settings/AuditLogsView';
import { LoadingSpinner } from './components/common/LoadingSpinner';
import { ParentAuthProvider, useParentAuth } from './context/ParentAuthContext';
import { ParentLoginView } from './components/parent/ParentLoginView';
import { ParentDashboardView } from './components/parent/ParentDashboardView';
import { Player, TrainingSession } from './types';

const MainAppContent: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const { isFeatureEnabled } = useFeatures();

  // Navigation State
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

  // Global Modals State
  const [showPlayerModal, setShowPlayerModal] = useState<boolean>(false);
  const [playerToEdit, setPlayerToEdit] = useState<Player | null>(null);
  const [playersRefreshKey, setPlayersRefreshKey] = useState(0);
  const [sessionsRefreshKey, setSessionsRefreshKey] = useState(0);

  const [showSessionModal, setShowSessionModal] = useState<boolean>(false);
  const [sessionToEdit, setSessionToEdit] = useState<TrainingSession | null>(null);

  const [showAttendanceModal, setShowAttendanceModal] = useState<boolean>(false);
  const [sessionForAttendance, setSessionForAttendance] = useState<TrainingSession | null>(null);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <LoadingSpinner message="Initializing Sary's Club..." className="text-white" />
      </div>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  const handleSelectTab = (tab: string) => {
    setCurrentTab(tab);
    setSelectedPlayerId(null);
  };

  const handleOpenAddPlayer = () => {
    setPlayerToEdit(null);
    setShowPlayerModal(true);
  };

  const handleOpenEditPlayer = (player: Player) => {
    setPlayerToEdit(player);
    setShowPlayerModal(true);
  };

  const handleOpenScheduleSession = () => {
    setSessionToEdit(null);
    setShowSessionModal(true);
  };

  const handleOpenEditSession = (session: TrainingSession) => {
    setSessionToEdit(session);
    setShowSessionModal(true);
  };

  const handleOpenTakeAttendance = (session: TrainingSession) => {
    setSessionForAttendance(session);
    setShowAttendanceModal(true);
  };

  const handleSelectPlayer = (playerId: string) => {
    setSelectedPlayerId(playerId);
  };

  return (
    <AppLayout
      currentTab={currentTab}
      onSelectTab={handleSelectTab}
      onOpenQuickAddPlayer={handleOpenAddPlayer}
      onOpenQuickScheduleSession={handleOpenScheduleSession}
    >
      {/* If a specific player is selected, show full detailed profile */}
      {selectedPlayerId ? (
        <PlayerDetailView
          playerId={selectedPlayerId}
          onBack={() => setSelectedPlayerId(null)}
          onEditPlayer={handleOpenEditPlayer}
          refreshKey={playersRefreshKey}
        />
      ) : (
        <>
          {currentTab === 'dashboard' && (
            <DashboardView
              onNavigate={handleSelectTab}
              onOpenAddPlayer={handleOpenAddPlayer}
              onOpenScheduleSession={handleOpenScheduleSession}
              onOpenRecordAttendance={handleOpenTakeAttendance}
              onSelectPlayer={handleSelectPlayer}
            />
          )}

          {currentTab === 'players' && isFeatureEnabled('players') && (
            <PlayersListView
              onSelectPlayer={handleSelectPlayer}
              onOpenAddPlayer={handleOpenAddPlayer}
              onOpenEditPlayer={handleOpenEditPlayer}
              refreshKey={playersRefreshKey}
            />
          )}

          {currentTab === 'sessions' && isFeatureEnabled('sessions') && (
            <SessionsListView
              onOpenSchedule={handleOpenScheduleSession}
              onOpenEditSession={handleOpenEditSession}
              onOpenTakeAttendance={handleOpenTakeAttendance}
              refreshKey={sessionsRefreshKey}
            />
          )}

          {currentTab === 'attendance' && isFeatureEnabled('attendance') && (
            <AttendanceReportView onSelectPlayer={handleSelectPlayer} />
          )}

          {currentTab === 'payments' && isFeatureEnabled('payments') && (
            <PaymentsView onSelectPlayer={handleSelectPlayer} />
          )}

          {currentTab === 'evaluations' && isFeatureEnabled('evaluations') && (
            <EvaluationsListView onSelectPlayer={handleSelectPlayer} />
          )}

          {currentTab === 'settings' && isFeatureEnabled('settings') && (
            <SettingsView />
          )}

          {currentTab === 'features' && <FeatureManagementView />}

          {currentTab === 'audit' && isFeatureEnabled('audit_logs') && (
            <AuditLogsView />
          )}
        </>
      )}

      {/* Global Modals */}
      {showPlayerModal && (
        <PlayerFormModal
          isOpen={showPlayerModal}
          onClose={() => setShowPlayerModal(false)}
          playerToEdit={playerToEdit}
          onSuccess={() => {
            setPlayersRefreshKey((k) => k + 1);
          }}
        />
      )}

      {showSessionModal && (
        <SessionFormModal
          isOpen={showSessionModal}
          onClose={() => setShowSessionModal(false)}
          sessionToEdit={sessionToEdit}
          onSuccess={() => {
            setSessionsRefreshKey((k) => k + 1);
          }}
        />
      )}

      {showAttendanceModal && sessionForAttendance && (
        <AttendanceRecordModal
          isOpen={showAttendanceModal}
          onClose={() => setShowAttendanceModal(false)}
          session={sessionForAttendance}
          onSuccess={() => {
            setSessionsRefreshKey((k) => k + 1);
          }}
        />
      )}
    </AppLayout>
  );
};

const ParentAppContent: React.FC = () => {
  const { parent, loading } = useParentAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <LoadingSpinner message="Loading..." className="text-white" />
      </div>
    );
  }

  if (!parent) {
    return <ParentLoginView />;
  }

  return <ParentDashboardView />;
};

const ParentApp: React.FC = () => (
  <ParentAuthProvider>
    <ParentAppContent />
  </ParentAuthProvider>
);

function isParentPath(): boolean {
  const path = window.location.pathname;
  return path === '/parent-login' || path.startsWith('/parent/') || path === '/parent';
}

export default function App() {
  if (isParentPath()) {
    return <ParentApp />;
  }

  return (
    <AuthProvider>
      <SettingsProvider>
        <FeatureProvider>
          <MainAppContent />
        </FeatureProvider>
      </SettingsProvider>
    </AuthProvider>
  );
}
