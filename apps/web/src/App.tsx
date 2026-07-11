import { Routes, Route, Navigate } from 'react-router-dom';
import { WorkflowListPage } from './components/pages/WorkflowListPage';
import { WorkflowEditorPage } from './components/pages/WorkflowEditorPage';
import { LoginPage } from './components/pages/LoginPage';
import { useAuthStore } from './store/auth.store';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  return isLoggedIn ? <>{children}</> : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <WorkflowListPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/workflows/:id/edit"
        element={
          <ProtectedRoute>
            <WorkflowEditorPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
