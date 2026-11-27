/**
 * StayFinder Login Page
 * Email/password credentials authentication with HTTP-only cookie session
 */

import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import Input from '../components/common/Input.jsx';
import Button from '../components/common/Button.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import { Compass, Eye, EyeOff, Lock, Mail, Sparkles } from 'lucide-react';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Extract redirect target preserving pathname, query string, dates and guests
  const searchParams = new URLSearchParams(location.search);
  const redirectParam = searchParams.get('redirect');
  const stateFrom = location.state?.from;
  const statePath =
    typeof stateFrom === 'string'
      ? stateFrom
      : stateFrom?.pathname
      ? stateFrom.pathname + (stateFrom.search || '')
      : null;

  const targetRedirect = redirectParam ? decodeURIComponent(redirectParam) : statePath || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const loggedUser = await login({ email, password });
      if (redirectParam) {
        navigate(decodeURIComponent(redirectParam), { replace: true });
      } else if (loggedUser?.role === 'host') {
        navigate('/host/dashboard', { replace: true });
      } else {
        navigate(targetRedirect, { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-gray-50">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-gray-200 shadow-xl space-y-6">
        {/* Brand Icon & Heading */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#FF385C] to-[#E00B41] text-white shadow-md shadow-rose-200 mb-2">
            <Compass className="w-7 h-7 stroke-[2.2]" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
            Welcome back to StayFinder
          </h2>
          <p className="text-xs text-gray-500">
            Sign in to manage your bookings, wishlist, and hosting dashboard
          </p>
        </div>

        {targetRedirect !== '/' && (
          <div className="p-3 bg-rose-50 border border-rose-100 rounded-2xl flex items-center space-x-2 text-xs text-rose-800">
            <Sparkles className="w-4 h-4 text-[#FF385C] flex-shrink-0" />
            <span>
              {targetRedirect.includes('/listings/')
                ? 'Sign in to complete your reservation. Your selected dates and guests are saved.'
                : targetRedirect.includes('/wishlist')
                ? 'Sign in to access and sync your favorite properties.'
                : targetRedirect.includes('/my-bookings')
                ? 'Sign in to access your upcoming trips and receipts.'
                : 'Sign in to continue to your requested page.'}
            </span>
          </div>
        )}

        {error && <ErrorMessage title="Authentication failed" message={error} />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email Address"
            name="email"
            type="email"
            required
            icon={Mail}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />

          <Input
            label="Password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            required
            icon={Lock}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            rightElement={
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="text-gray-400 hover:text-gray-600 focus:outline-none"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
          />

          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-500">Need account recovery?</span>
            <Link
              to="/forgot-password"
              className="font-medium text-[#FF385C] hover:text-[#E00B41] hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={loading}
            className="w-full mt-2"
          >
            Log in
          </Button>
        </form>

        <div className="pt-4 border-t border-gray-100 text-center text-xs text-gray-600">
          <span>Don't have an account? </span>
          <Link
            to={
              redirectParam
                ? `/register?redirect=${encodeURIComponent(redirectParam)}${redirectParam.includes('host') ? '&role=host' : ''}`
                : '/register'
            }
            className="font-bold text-[#FF385C] hover:text-[#E00B41] underline"
          >
            Sign up
          </Link>
        </div>
      </div>
    </div>
  );
}
