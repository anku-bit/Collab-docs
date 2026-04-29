import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import './styles/global.css';

const Login       = lazy(() => import('./pages/Login'));
const Register    = lazy(() => import('./pages/Register'));
const Dashboard   = lazy(() => import('./pages/Dashboard'));
const EditorPage  = lazy(() => import('./pages/EditorPage'));

const Loader = () => (
  <div className="page-loader">
    <div className="spinner" />
    <p>Loading…</p>
  </div>
);

const Guard = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <Loader />;
  return user ? children : <Navigate to="/login" replace />;
};

const Public = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <Loader />;
  return user ? <Navigate to="/" replace /> : children;
};

function AppRoutes() {
  return (
    <Suspense fallback={<Loader />}>
      <Routes>
        <Route path="/login"    element={<Public><Login /></Public>} />
        <Route path="/register" element={<Public><Register /></Public>} />
        <Route path="/"         element={<Guard><Dashboard /></Guard>} />
        <Route path="/doc/:id"  element={<Guard><EditorPage /></Guard>} />
        <Route path="*"         element={<Navigate to="/" />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <AppRoutes />
          <Toaster
            position="bottom-right"
            toastOptions={{
              style: {
                background: 'var(--bg-3)',
                color: 'var(--text-0)',
                border: '1px solid var(--border-md)',
                fontSize: '13px',
              },
              success: { iconTheme: { primary: '#4ade80', secondary: 'white' } },
              error:   { iconTheme: { primary: '#f87171', secondary: 'white' } },
            }}
          />
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
