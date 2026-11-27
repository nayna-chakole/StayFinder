/**
 * ProtectedRoute Component
 * Guards routes requiring authentication or specific roles (e.g., Host)
 */

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import Loader from '../components/common/Loader.jsx';

export default function ProtectedRoute({ children, requireHost = false, requireAdmin = false }) {
  const { user, loading, isAuthenticated, isHost, isAdmin } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader size="lg" text="Authenticating session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    const fullPath = location.pathname + (location.search || '');
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(fullPath)}`}
        state={{ from: location }}
        replace
      />
    );
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  if (requireHost && !isHost && !isAdmin) {
    // If route requires host role but user is a guest, redirect to host onboarding
    return <Navigate to="/host/onboarding" replace />;
  }

  return children;
}

