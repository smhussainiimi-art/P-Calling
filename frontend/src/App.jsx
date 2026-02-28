import { Navigate, Route, Routes } from 'react-router-dom';
import DashboardLayout from './components/DashboardLayout';
import DashboardPage from './pages/DashboardPage';
import TeamsPage from './pages/TeamsPage';
import AgentsPage from './pages/AgentsPage';
import NumbersPage from './pages/NumbersPage';
import CallLogsPage from './pages/CallLogsPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  return (
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/teams" element={<TeamsPage />} />
        <Route path="/agents" element={<AgentsPage />} />
        <Route path="/numbers" element={<NumbersPage />} />
        <Route path="/call-logs" element={<CallLogsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}
