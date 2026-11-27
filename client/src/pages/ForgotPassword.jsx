/**
 * StayFinder Forgot Password Page
 * 3-Step Email OTP Verification Flow:
 * 1. Enter email address -> Send 6-digit OTP
 * 2. Verify 6-digit OTP with 60s resend cooldown and 10-minute expiry timer
 * 3. Set new secure password
 */

import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import authService from '../services/auth.service.js';
import useAuth from '../hooks/useAuth.js';
import Input from '../components/common/Input.jsx';
import Button from '../components/common/Button.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import {
  Mail,
  KeyRound,
  Lock,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  Eye,
  EyeOff,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const { setUser } = useAuth();

  // Wizard step: 1 = Email, 2 = Verify OTP, 3 = New Password, 4 = Success
  const [step, setStep] = useState(1);

  // Form states
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Status & Timers
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [cooldown, setCooldown] = useState(0); // in seconds
  const [expirySeconds, setExpirySeconds] = useState(600); // 10 minutes (600s)

  // Resend cooldown timer
  useEffect(() => {
    let timer;
    if (cooldown > 0) {
      timer = setInterval(() => {
        setCooldown((prev) => Math.max(0, prev - 1));
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [cooldown]);

  // Expiry timer
  useEffect(() => {
    let timer;
    if (step === 2 && expirySeconds > 0) {
      timer = setInterval(() => {
        setExpirySeconds((prev) => Math.max(0, prev - 1));
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [step, expirySeconds]);

  const formatTimer = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Step 1: Send OTP
  const handleRequestOtp = async (e) => {
    e?.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError('Please enter your account email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await authService.forgotPassword(email.trim().toLowerCase());
      setCooldown(60);
      setExpirySeconds(600);
      setStep(2);
      if (res?.data?.resetToken) {
        setResetToken(res.data.resetToken);
      }
    } catch (err) {
      setError(err.message || 'Failed to send verification code. Please check the email address.');
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP
  const handleResendOtp = async () => {
    if (cooldown > 0) return;
    setError(null);
    setLoading(true);
    try {
      const res = await authService.forgotPassword(email.trim().toLowerCase());
      setCooldown(60);
      setExpirySeconds(600);
      setOtp('');
      if (res?.data?.resetToken) {
        setResetToken(res.data.resetToken);
      }
    } catch (err) {
      setError(err.message || 'Could not resend code. Please wait before trying again.');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError(null);

    const cleanOtp = otp.trim();
    if (!cleanOtp || cleanOtp.length !== 6 || !/^\d{6}$/.test(cleanOtp)) {
      setError('Please enter the 6-digit numeric verification code.');
      return;
    }

    setLoading(true);
    try {
      const res = await authService.verifyOtp({
        email: email.trim().toLowerCase(),
        otp: cleanOtp,
      });

      if (res?.data?.resetToken) {
        setResetToken(res.data.resetToken);
      }
      setStep(3);
    } catch (err) {
      setError(err.message || 'Invalid or expired verification code. Please check and try again.');
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Set New Password
  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please ensure both passwords are identical.');
      return;
    }

    setLoading(true);
    try {
      const res = await authService.resetPassword({
        resetToken,
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
        newPassword,
      });

      if (res?.data?.user) {
        setUser(res.data.user);
      }
      setStep(4);
    } catch (err) {
      setError(err.message || 'Failed to update password. Please restart the verification flow.');
    } finally {
      setLoading(false);
    }
  };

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

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-gray-50">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-gray-200 shadow-xl space-y-6">
        {/* Brand Icon & Heading */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#FF385C] to-[#E00B41] text-white shadow-md shadow-rose-200 mb-2">
            <KeyRound className="w-6 h-6 stroke-[2.2]" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
            {step === 1 && 'Reset your password'}
            {step === 2 && 'Enter verification code'}
            {step === 3 && 'Create new password'}
            {step === 4 && 'Password updated!'}
          </h2>
          <p className="text-xs text-gray-500 max-w-xs mx-auto">
            {step === 1 && "Enter your registered email and we'll send a 6-digit verification code."}
            {step === 2 && `We've sent a 6-digit code to ${email}.`}
            {step === 3 && 'Choose a strong, secure password for your account.'}
            {step === 4 && 'Your password has been changed securely and your session is active.'}
          </p>
        </div>

        {error && <ErrorMessage title="Notice" message={error} />}

        {/* ==========================================
            STEP 1: Enter Email
        =========================================== */}
        {step === 1 && (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <Input
              label="Account Email"
              name="email"
              type="email"
              required
              icon={Mail}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              helperText="We will send a 6-digit verification code to this address."
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={loading}
              className="w-full mt-2"
            >
              <span>Send 6-Digit Code</span>
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>

            <div className="pt-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-600">
              <Link to="/login" className="inline-flex items-center space-x-1 hover:text-gray-900 font-medium">
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to sign in</span>
              </Link>

              <Link to="/register" className="font-bold text-[#FF385C] hover:text-[#E00B41] underline">
                Create new account
              </Link>
            </div>
          </form>
        )}

        {/* ==========================================
            STEP 2: Enter 6-Digit OTP
        =========================================== */}
        {step === 2 && (
          <form onSubmit={handleVerifyOtp} className="space-y-5 animate-in fade-in duration-200">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5 text-center">
                6-Digit Verification Code
              </label>
              <div className="flex justify-center">
                <input
                  type="text"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••••"
                  autoFocus
                  className="w-48 text-center tracking-[0.5em] text-2xl font-mono font-bold py-2.5 px-4 rounded-2xl border-2 border-gray-300 focus:border-[#FF385C] focus:outline-hidden text-gray-900"
                />
              </div>
            </div>

            {/* Timers Bar */}
            <div className="flex items-center justify-between text-[11px] text-gray-500 bg-gray-50 p-3 rounded-xl border border-gray-200">
              <div className="flex items-center space-x-1.5">
                <Clock className="w-3.5 h-3.5 text-gray-400" />
                <span>
                  Expires in: <b className="text-gray-900">{formatTimer(expirySeconds)}</b>
                </span>
              </div>

              <div>
                {cooldown > 0 ? (
                  <span className="text-gray-400 font-medium">Resend in {cooldown}s</span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={loading}
                    className="font-bold text-[#FF385C] hover:underline inline-flex items-center space-x-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Resend Code</span>
                  </button>
                )}
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={loading}
              className="w-full"
            >
              <span>Verify & Continue</span>
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-xs text-gray-500 hover:text-gray-900 font-medium inline-flex items-center space-x-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Change email address</span>
              </button>
            </div>
          </form>
        )}

        {/* ==========================================
            STEP 3: Create New Password
        =========================================== */}
        {step === 3 && (
          <form onSubmit={handleResetPassword} className="space-y-4 animate-in fade-in duration-200">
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
              {confirmPassword && newPassword === confirmPassword && (
                <p className="mt-1 text-[11px] text-emerald-600 flex items-center space-x-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                  <span>Passwords match</span>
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
          </form>
        )}

        {/* ==========================================
            STEP 4: Success Confirmation
        =========================================== */}
        {step === 4 && (
          <div className="space-y-5 animate-in fade-in duration-300 text-center">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex flex-col items-center space-y-2 text-xs text-emerald-900">
              <CheckCircle2 className="w-8 h-8 text-emerald-600" />
              <p className="font-bold text-sm text-emerald-950">Password Successfully Updated</p>
              <p className="text-center text-emerald-800">
                Your StayFinder account password has been changed and your session is securely active.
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
        )}
      </div>
    </div>
  );
}
