import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { useAuth } from './auth/AuthProvider';
import { LoginScreen } from './screens/login';
import { LeadsList } from './screens/leads-list';
import { LeadCard } from './screens/lead-card';
import { UsersScreen } from './screens/users';

function Shell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">SSQ</div>
        <nav>
          <NavLink to="/leads">Заявки</NavLink>
          <NavLink to="/users">Пользователи</NavLink>
        </nav>
        <div className="me">
          <span>{user?.name}</span>
          <button
            className="link"
            onClick={async () => {
              await logout();
              navigate('/login');
            }}
          >
            Выйти
          </button>
        </div>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}

function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="center">Загрузка…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Shell>{children}</Shell>;
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginScreen />} />
        <Route
          path="/leads"
          element={
            <Protected>
              <LeadsList />
            </Protected>
          }
        />
        <Route
          path="/leads/:id"
          element={
            <Protected>
              <LeadCard />
            </Protected>
          }
        />
        <Route
          path="/users"
          element={
            <Protected>
              <UsersScreen />
            </Protected>
          }
        />
        <Route path="*" element={<Navigate to="/leads" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
