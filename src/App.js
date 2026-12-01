import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './components/Layout/MainLayout';
import ComplaintsPage from './components/Dashboard/ComplaintsPage';
import ChannelsPage from './components/Dashboard/ChannelsPage';
import DocumentsPage from './components/Dashboard/DocumentsPage';
import AiAgentPage from './components/Dashboard/AiAgentPage';
import AuditLogsPage from './components/Dashboard/AuditLogsPage';
import ObservabilityPage from './components/Dashboard/ObservabilityPage';
import MonitorsPage from './components/Dashboard/MonitorsPage';
import EscalationsPage from './components/Dashboard/EscalationsPage';
import LoginPage from './components/Auth/LoginPage';
import { getStoredAuth, clearStoredAuth } from './components/services/api';
import { ThemeModeProvider } from './theme/ThemeContext';

function App() {
  const [auth, setAuth] = useState(() => getStoredAuth());

  if (!auth?.access_token) {
    return (
      <ThemeModeProvider>
        <LoginPage onLogin={(user) => setAuth({ ...getStoredAuth(), user })} />
      </ThemeModeProvider>
    );
  }

  return (
    <ThemeModeProvider>
      <Router>
        <Routes>
          <Route path="/" element={<MainLayout onLogout={() => { clearStoredAuth(); setAuth(null); }} />} />
          <Route path="/dashboard" element={<MainLayout onLogout={() => { clearStoredAuth(); setAuth(null); }} />} />
          <Route path="/complaints" element={<ComplaintsPage />} />
          <Route path="/disputes" element={<ComplaintsPage />} />
          <Route path="/incidents" element={<ComplaintsPage />} />
          <Route path="/channels" element={<ChannelsPage />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/ai-agent" element={<AiAgentPage />} />
          <Route path="/escalations" element={<EscalationsPage />} />
          <Route path="/audit-logs" element={<AuditLogsPage />} />
          <Route path="/observability" element={<ObservabilityPage />} />
          <Route path="/monitors" element={<MonitorsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </ThemeModeProvider>
  );
}

export default App;