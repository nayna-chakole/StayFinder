/**
 * StayFinder Registration Page
 * Account registration for Guests and Hosts
 */

import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import Input from '../components/common/Input.jsx';
import Button from '../components/common/Button.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import { Compass, User, Mail, Lock, ShieldCheck, Home, Sparkles, Eye, EyeOff, CheckCircle2 } from 'lucide-react';

export default function Register() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'host' ? 'host' : 'guest';

  const { register } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [role, setRole] = useState(initialRole);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const getPasswordStrength = (pass) => {
    if (!pass) return { score: 0, label: '', color: '' };
    if (pass.length < 6) return { score: 1, label: 'Too short (min 6 chars)', color: 'bg-rose-500 text-rose-600' };
    let score = 1;
    if (pass.length >= 8) score++;
    if (/[0-9]/.test(pass) && /[a-zA-Z]/.test(pass)) score++;
    if (/[^a-zA-Z0-9]/.test(pass)) score++;

    if (score <= 2) return { score: 2, label: 'Fair', color: 'bg-amber-500 text-amber-600' };
    if (score === 3) return { score: 3, label: 'Good', color: 'bg-blue-500 text-blue-600' };
    return { score: 4, label: 'Strong', color: 'bg-emerald-500 text-emerald-600' };
  };

  const strength = getPasswordStrength(password);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match. Please ensure both passwords are identical.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);

    try {
      await register({
        name,
        email,
        password,
        role,
      });

      // If redirect query is present, honor it
      const redirectParam = searchParams.get('redirect');
      if (redirectParam) {
        navigate(decodeURIComponent(redirectParam));
      } else if (role === 'host') {
        navigate('/host/dashboard');
      } else {
        navigate('/');
      }
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-gray-50">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-gray-200 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#FF385C] to-[#E00B41] text-white shadow-md shadow-rose-200 mb-2">
            <Compass className="w-7 h-7 stroke-[2.2]" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
            Create your StayFinder account
          </h2>
          <p className="text-xs text-gray-500">
            Join thousands of travelers and hosts across the globe
          </p>
        </div>

        {searchParams.get('redirect') && (
          <div className="p-3 bg-rose-50 border border-rose-100 rounded-2xl flex items-center space-x-2 text-xs text-rose-800">
            <Sparkles className="w-4 h-4 text-[#FF385C] flex-shrink-0" />
            <span>
              {decodeURIComponent(searchParams.get('redirect')).includes('/listings/')
                ? 'Sign up to complete your reservation. Your selected dates and guests are saved.'
                : 'Sign up to access your saved properties and reservations.'}
            </span>
          </div>
        )}

        {error && <ErrorMessage title="Registration failed" message={error} />}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Account Role Selector */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Account Type
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole('guest')}
                className={`p-3 rounded-2xl border text-xs font-semibold flex flex-col items-center space-y-1 transition cursor-pointer ${
                  role === 'guest'
                    ? 'border-[#FF385C] bg-rose-50 text-[#FF385C] shadow-xs'
                    : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
              >
                <User className="w-4 h-4" />
                <span>Traveler / Guest</span>
              </button>

              <button
                type="button"
                onClick={() => setRole('host')}
                className={`p-3 rounded-2xl border text-xs font-semibold flex flex-col items-center space-y-1 transition cursor-pointer ${
                  role === 'host'
                    ? 'border-[#FF385C] bg-rose-50 text-[#FF385C] shadow-xs'
                    : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
              >
                <Home className="w-4 h-4" />
                <span>Property Host</span>
              </button>
            </div>
          </div>

          <Input
            label="Full Name"
            name="name"
            required
            icon={User}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Jane Doe"
          />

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

          <div>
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
                  className="text-gray-400 hover:text-gray-600 focus:outline-none cursor-pointer"
                  tabIndex="-1"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />
            {password && (
              <div className="mt-1.5 space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-gray-500">Password strength</span>
                  <span className={`font-semibold ${strength.color.split(' ')[1]}`}>
                    {strength.label}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1 h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${strength.score >= 1 ? strength.color.split(' ')[0] : 'bg-gray-200'}`} />
                  <div className={`h-full rounded-full transition-all ${strength.score >= 2 ? strength.color.split(' ')[0] : 'bg-gray-200'}`} />
                  <div className={`h-full rounded-full transition-all ${strength.score >= 3 ? strength.color.split(' ')[0] : 'bg-gray-200'}`} />
                  <div className={`h-full rounded-full transition-all ${strength.score >= 4 ? strength.color.split(' ')[0] : 'bg-gray-200'}`} />
                </div>
              </div>
            )}
          </div>

          <div>
            <Input
              label="Confirm Password"
              name="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              required
              icon={Lock}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="text-gray-400 hover:text-gray-600 focus:outline-none cursor-pointer"
                  tabIndex="-1"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />
            {passwordsMatch && (
              <p className="mt-1 text-[11px] text-emerald-600 flex items-center space-x-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                <span>Passwords match</span>
              </p>
            )}
            {passwordsMismatch && (
              <p className="mt-1 text-[11px] text-rose-500 font-medium">
                Passwords do not match
              </p>
            )}
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={loading}
            className="w-full mt-2"
          >
            Create Account
          </Button>
        </form>

        <div className="pt-4 border-t border-gray-100 text-center text-xs text-gray-600">
          <span>Already have an account? </span>
          <Link
            to={
              searchParams.get('redirect')
                ? `/login?redirect=${encodeURIComponent(searchParams.get('redirect'))}`
                : searchParams.get('role') === 'host' || role === 'host'
                ? '/login?redirect=/host/dashboard'
                : '/login'
            }
            className="font-bold text-[#FF385C] hover:text-[#E00B41] underline"
          >
            Log in
          </Link>
        </div>
      </div>
    </div>
  );
}
