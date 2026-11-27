/**
 * StayFinder Reset Password Page
 * Validates reset token and sets new password with live strength verification
 */

import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import authService from '../services/auth.service.js';
import Input from '../components/common/Input.jsx';
import Button from '../components/common/Button.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import { Lock, Eye, EyeOff, CheckCircle2, KeyRound, ArrowRight, ShieldCheck } from 'lucide-react';

export default function ResetPassword() {
  const navigate = useNavigate();
  const params = useParams();
  const [searchParams] = useSearchParams();
  const { setUser } = useAuth();

  const urlToken = params.token || searchParams.get('token') || '';
  const urlEmail = searchParams.get('email') || '';

  const [token, setToken] = useState(urlToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (urlToken) {
      setToken(urlToken);
    }
  }, [urlToken]);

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

  const strength = getPasswordStrength(newPassword);
  const passwordsMatch = confirmPassword.length > 0 && newPassword === confirmPassword;
  const passwordsMismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!token.trim()) {
      setError('Please provide a valid password reset token.');
      return;
    }

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please verify both passwords are identical.');
      return;
    }

    setLoading(true);

    try {
      const payload = {
        newPassword,
      };

      if (/^\d{6}$/.test(token.trim()) && urlEmail) {
        payload.email = urlEmail;
        payload.otp = token.trim();
      } else {
        payload.resetToken = token.trim();
      }

      const res = await authService.resetPassword(payload);

      if (res?.data?.user) {
        setUser(res.data.user);
      }
      setIsSuccess(true);
    } catch (err) {
      setError(err.message || 'Invalid or expired password reset token/code. Please request a new one.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-gray-50">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-gray-200 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#FF385C] to-[#E00B41] text-white shadow-md shadow-rose-200 mb-2">
            <KeyRound className="w-6 h-6 stroke-[2.2]" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
            Create New Password
          </h2>
          <p className="text-xs text-gray-500 max-w-xs mx-auto">
            Choose a strong, secure password for your StayFinder account.
          </p>
        </div>

        {error && <ErrorMessage title="Reset Failed" message={error} />}

        {isSuccess ? (
          <div className="space-y-5 animate-in fade-in duration-300 text-center">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex flex-col items-center space-y-2 text-xs text-emerald-900">
              <CheckCircle2 className="w-8 h-8 text-emerald-600" />
              <p className="font-bold text-sm text-emerald-950">Password Successfully Updated</p>
              <p className="text-center text-emerald-800">
                Your password has been changed and your account session is securely verified.
              </p>
            </div>

            <Button
              type="button"
              variant="primary"
              size="lg"
              className="w-full flex items-center justify-center space-x-2"
              onClick={() => navigate('/profile')}
            >
              <span>Go to My Account</span>
              <ArrowRight className="w-4 h-4" />
            </Button>

            <Link
              to="/"
              className="inline-block text-xs text-gray-500 hover:text-gray-900 font-medium"
            >
              Explore Stays Homepage
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {!urlToken && (
              <Input
                label="Reset Token"
                name="token"
                required
                icon={KeyRound}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste security reset token"
                helperText="Paste the token sent to your email or generated in the previous step."
              />
            )}

            <div>
              <Input
                label="New Password"
                name="newPassword"
                type={showPassword ? 'text' : 'password'}
                required
                icon={Lock}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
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
              {newPassword && (
                <div className="mt-1.5 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-gray-500">Strength</span>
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
                label="Confirm New Password"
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
              Update Password
            </Button>

            <div className="pt-4 border-t border-gray-100 text-center text-xs text-gray-600">
              <Link
                to="/login"
                className="font-medium text-gray-700 hover:text-gray-900"
              >
                Cancel and return to Sign in
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
