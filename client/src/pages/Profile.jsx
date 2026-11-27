/**
 * StayFinder User Profile & Account Page
 * Manages personal information, travel avatar, bio, security credentials, and hosting preferences
 */

import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import bookingService from '../services/booking.service.js';
import wishlistService from '../services/wishlist.service.js';
import hostService from '../services/host.service.js';
import Input from '../components/common/Input.jsx';
import Button from '../components/common/Button.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import Loader from '../components/common/Loader.jsx';
import {
  User,
  Mail,
  Lock,
  Camera,
  ShieldCheck,
  CalendarDays,
  Heart,
  Home,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Eye,
  EyeOff,
  LayoutDashboard,
  Check,
  AlertCircle,
  Clock,
} from 'lucide-react';

const PRESET_AVATARS = [
  {
    name: 'Adventurer',
    url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=256&q=80',
  },
  {
    name: 'Photographer',
    url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=256&q=80',
  },
  {
    name: 'Nomad',
    url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=256&q=80',
  },
  {
    name: 'Explorer',
    url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=256&q=80',
  },
  {
    name: 'Alpine Traveler',
    url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=256&q=80',
  },
  {
    name: 'Coastal Voyager',
    url: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=256&q=80',
  },
];

export default function Profile() {
  const navigate = useNavigate();
  const { user, isHost, isAdmin, isIdentityVerified, updateProfile } = useAuth();
  const idVerificationStatus = user?.identityVerification?.status || 'none';
  const isApprovedHost = user?.role === 'host';

  // Personal Info State
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [isCustomAvatar, setIsCustomAvatar] = useState(false);
  const [infoLoading, setInfoLoading] = useState(false);
  const [infoSuccess, setInfoSuccess] = useState(false);
  const [infoError, setInfoError] = useState(null);

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwSuccess, setPwSuccess] = useState(false);
  const [pwError, setPwError] = useState(null);

  // Role upgrade state
  const [roleLoading, setRoleLoading] = useState(false);
  const [roleSuccess, setRoleSuccess] = useState(false);

  // Account Stats
  const [tripsCount, setTripsCount] = useState(0);
  const [wishlistCount, setWishlistCount] = useState(0);
  const [hostedListingsCount, setHostedListingsCount] = useState(0);
  const [statsLoading, setStatsLoading] = useState(true);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setBio(user.bio || '');
      setAvatar(user.avatar || '');
    }
  }, [user]);

  useEffect(() => {
    let mounted = true;
    const loadStats = async () => {
      try {
        setStatsLoading(true);
        const [bookingsRes, wishlistRes] = await Promise.allSettled([
          bookingService.getMyBookings(),
          wishlistService.getWishlist(),
        ]);

        if (mounted && bookingsRes.status === 'fulfilled' && bookingsRes.value?.data?.bookings) {
          setTripsCount(bookingsRes.value.data.bookings.length);
        }

        if (mounted && wishlistRes.status === 'fulfilled' && wishlistRes.value?.data?.wishlist) {
          setWishlistCount(wishlistRes.value.data.wishlist.length);
        }

        if (mounted && isHost) {
          try {
            const hostSummary = await hostService.getDashboardSummary();
            if (hostSummary?.data?.listingsCount !== undefined) {
              setHostedListingsCount(hostSummary.data.listingsCount);
            }
          } catch {
            // Ignored if host summary is not yet available
          }
        }
      } catch (err) {
        console.warn('Profile stats fetch error:', err);
      } finally {
        if (mounted) setStatsLoading(false);
      }
    };

    loadStats();
    return () => {
      mounted = false;
    };
  }, [isHost]);

  // Handle personal info update
  const handleUpdateInfo = async (e) => {
    e.preventDefault();
    setInfoError(null);
    setInfoSuccess(false);

    if (name.trim().length < 2) {
      setInfoError('Name must be at least 2 characters long.');
      return;
    }

    if (avatar && (/\.svg($|[?#])/i.test(avatar) || /image\/svg/i.test(avatar) || /<svg/i.test(avatar))) {
      setInfoError('SVG images are not permitted for security reasons. Please provide JPEG, PNG, or WebP images.');
      return;
    }

    setInfoLoading(true);
    try {
      await updateProfile({
        name: name.trim(),
        bio: bio.trim(),
        avatar: avatar.trim(),
      });
      setInfoSuccess(true);
      setTimeout(() => setInfoSuccess(false), 4000);
    } catch (err) {
      setInfoError(err.message || 'Failed to update personal details.');
    } finally {
      setInfoLoading(false);
    }
  };

  // Handle password update
  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(false);

    if (!currentPassword) {
      setPwError('Please enter your current password.');
      return;
    }

    if (newPassword.length < 6) {
      setPwError('New password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPwError('New passwords do not match. Please verify both fields.');
      return;
    }

    setPwLoading(true);
    try {
      await updateProfile({
        currentPassword,
        newPassword,
      });
      setPwSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setTimeout(() => setPwSuccess(false), 4000);
    } catch (err) {
      setPwError(err.message || 'Failed to change password. Please check your current password.');
    } finally {
      setPwLoading(false);
    }
  };

  // Handle role upgrade to host
  const handleBecomeHost = async () => {
    setRoleLoading(true);
    try {
      await updateProfile({ role: 'host' });
      setRoleSuccess(true);
      setTimeout(() => {
        navigate('/host/dashboard');
      }, 1000);
    } catch (err) {
      setInfoError(err.message || 'Failed to update role.');
    } finally {
      setRoleLoading(false);
    }
  };

  const getInitials = (userName) => {
    if (!userName) return 'U';
    const parts = userName.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return userName.slice(0, 2).toUpperCase();
  };

  const memberYear = user?.createdAt
    ? new Date(user.createdAt).getFullYear()
    : new Date().getFullYear();

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Top Profile Hero Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            {/* Avatar Display */}
            <div className="relative group">
              {avatar ? (
                <img
                  src={avatar}
                  alt={user?.name || 'User'}
                  className="w-20 h-20 rounded-full object-cover border-2 border-[#FF385C] shadow-sm"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatar('')}
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-[#FF385C] to-[#E00B41] text-white font-bold text-2xl flex items-center justify-center shadow-md">
                  {getInitials(user?.name)}
                </div>
              )}
              <span className="absolute bottom-0 right-0 p-1 bg-white rounded-full border border-gray-200 shadow-xs text-gray-500">
                <Camera className="w-3.5 h-3.5" />
              </span>
            </div>

            {/* User Title & Badges */}
            <div className="space-y-1">
              <div className="flex items-center space-x-2.5 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
                  {user?.name || 'User Profile'}
                </h1>
                {isAdmin ? (
                  <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-[#FF385C] border border-rose-200">
                    <ShieldCheck className="w-3 h-3" />
                    <span>StayFinder Admin</span>
                  </span>
                ) : isApprovedHost ? (
                  <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                    <Sparkles className="w-3 h-3 text-emerald-600" />
                    <span>StayFinder Host</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-200">
                    <User className="w-3 h-3 text-gray-500" />
                    <span>StayFinder Traveler</span>
                  </span>
                )}
              </div>

              <div className="flex items-center space-x-3 text-xs text-gray-500 flex-wrap">
                <span className="flex items-center space-x-1">
                  <Mail className="w-3.5 h-3.5 text-gray-400" />
                  <span>{user?.email}</span>
                </span>
                <span>•</span>
                {isIdentityVerified ? (
                  <span className="flex items-center space-x-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700 font-semibold">Identity Verified</span>
                  </span>
                ) : idVerificationStatus === 'pending' ? (
                  <span className="flex items-center space-x-1">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span className="text-amber-700 font-medium">ID Verification Pending</span>
                  </span>
                ) : idVerificationStatus === 'rejected' ? (
                  <span className="flex items-center space-x-1">
                    <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                    <span className="text-rose-700 font-medium">ID Verification Rejected</span>
                  </span>
                ) : (
                  <span className="flex items-center space-x-1">
                    <User className="w-3.5 h-3.5 text-gray-400" />
                    <span className="text-gray-600 font-medium">Email Account</span>
                  </span>
                )}
                <span>•</span>
                <span>Member since {memberYear}</span>
              </div>
            </div>
          </div>

          {/* Quick Counter Badges */}
          <div className="flex items-center gap-3 border-t md:border-t-0 md:border-l border-gray-100 pt-4 md:pt-0 md:pl-6">
            <Link
              to="/my-bookings"
              className="flex-1 md:flex-initial p-3 bg-gray-50 hover:bg-rose-50 rounded-2xl border border-gray-200 hover:border-rose-200 transition text-center group cursor-pointer"
            >
              <div className="text-xl font-black text-gray-950 group-hover:text-[#FF385C]">
                {statsLoading ? '...' : tripsCount}
              </div>
              <div className="text-[11px] font-semibold text-gray-500 group-hover:text-rose-900">
                Trips & Stays
              </div>
            </Link>

            <Link
              to="/wishlist"
              className="flex-1 md:flex-initial p-3 bg-gray-50 hover:bg-rose-50 rounded-2xl border border-gray-200 hover:border-rose-200 transition text-center group cursor-pointer"
            >
              <div className="text-xl font-black text-gray-950 group-hover:text-[#FF385C]">
                {statsLoading ? '...' : wishlistCount}
              </div>
              <div className="text-[11px] font-semibold text-gray-500 group-hover:text-rose-900">
                Wishlist Stays
              </div>
            </Link>

            {isHost && (
              <Link
                to="/host/dashboard"
                className="flex-1 md:flex-initial p-3 bg-amber-50/70 hover:bg-amber-100/70 rounded-2xl border border-amber-200 transition text-center group cursor-pointer"
              >
                <div className="text-xl font-black text-amber-950">
                  {statsLoading ? '...' : hostedListingsCount}
                </div>
                <div className="text-[11px] font-semibold text-amber-800">
                  Properties
                </div>
              </Link>
            )}
          </div>
        </div>

        {/* Main Grid: Details + Settings */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Personal Information & Avatar Picker (2 cols) */}
          <div className="lg:col-span-2 space-y-8">
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-sm space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-gray-950">Personal Information</h2>
                  <p className="text-xs text-gray-500">
                    Update your public profile name, bio and photo across StayFinder
                  </p>
                </div>
              </div>

              {infoSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center space-x-2 text-xs text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>Profile details updated successfully.</span>
                </div>
              )}

              {infoError && <ErrorMessage title="Profile update failed" message={infoError} />}

              <form onSubmit={handleUpdateInfo} className="space-y-5">
                <Input
                  label="Full Name"
                  name="name"
                  required
                  icon={User}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your Name"
                />

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Input
                      name="email"
                      type="email"
                      disabled
                      icon={Mail}
                      value={user?.email || ''}
                      className="bg-gray-50 text-gray-500 cursor-not-allowed"
                    />
                    <div className="absolute right-3 top-3 text-[11px] font-semibold text-gray-500 flex items-center space-x-1">
                      <Lock className="w-3.5 h-3.5 text-gray-400" />
                      <span>Primary Email</span>
                    </div>
                  </div>
                  <p className="text-[11px] text-gray-400 mt-1">
                    Your email address is secured for login and reservation confirmations.
                  </p>
                </div>

                {/* Avatar Selection Section */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-gray-700">
                      Profile Avatar
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsCustomAvatar(!isCustomAvatar)}
                      className="text-xs font-medium text-[#FF385C] hover:underline cursor-pointer"
                    >
                      {isCustomAvatar ? 'Choose from preset avatars' : 'Enter custom image URL'}
                    </button>
                  </div>

                  {isCustomAvatar ? (
                    <Input
                      label="Image URL"
                      name="avatarUrl"
                      icon={Camera}
                      value={avatar}
                      onChange={(e) => setAvatar(e.target.value)}
                      placeholder="https://example.com/photo.jpg"
                      helperText="Paste any public HTTPS image link."
                    />
                  ) : (
                    <div>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                        {PRESET_AVATARS.map((preset) => (
                          <button
                            key={preset.name}
                            type="button"
                            onClick={() => setAvatar(preset.url)}
                            className={`p-1.5 rounded-2xl border-2 transition cursor-pointer flex flex-col items-center space-y-1 ${
                              avatar === preset.url
                                ? 'border-[#FF385C] bg-rose-50 shadow-xs'
                                : 'border-gray-200 hover:border-gray-300'
                            }`}
                          >
                            <img
                              src={preset.url}
                              alt={preset.name}
                              className="w-12 h-12 rounded-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                            <span className="text-[10px] font-medium text-gray-700 text-center truncate w-full">
                              {preset.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* About / Bio */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-gray-700">
                      About You (Bio)
                    </label>
                    <span className="text-[11px] text-gray-400">
                      {bio.length}/500
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    value={bio}
                    maxLength={500}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Tell hosts and guests a little about yourself, your favorite travel destinations, or why you love exploring the world."
                    className="w-full px-4 py-2.5 rounded-2xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#FF385C] focus:border-transparent text-sm text-gray-800 placeholder-gray-400 transition"
                  />
                </div>

                <div className="pt-2">
                  <Button
                    type="submit"
                    variant="primary"
                    isLoading={infoLoading}
                    className="w-full sm:w-auto"
                  >
                    Save Profile Changes
                  </Button>
                </div>
              </form>
            </div>

            {/* Hosting Upgrade or Controls Card */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-sm space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-[#FF385C]">
                    <Home className="w-3.5 h-3.5 text-[#FF385C]" />
                    <span>Hosting on StayFinder</span>
                  </div>
                  <h3 className="text-lg font-bold text-gray-950 mt-1">
                    {isHost ? 'Host Controls & Listings' : 'Become a StayFinder Host'}
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {isHost
                      ? 'Manage reservations, track earnings, and publish vacation rental listings.'
                      : 'Earn income by sharing your space with verified travelers worldwide.'}
                  </p>
                </div>
              </div>

              {roleSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center space-x-2 text-xs text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>Congratulations! Your account has been upgraded to Host status.</span>
                </div>
              )}

              {isAdmin ? (
                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <Link
                    to="/admin"
                    className="flex-1 px-4 py-3 bg-[#FF385C] hover:bg-[#E00B41] text-white text-xs font-bold rounded-2xl flex items-center justify-center space-x-2 transition"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Open Admin Approval Dashboard</span>
                  </Link>
                  <Link
                    to="/host/dashboard"
                    className="flex-1 px-4 py-3 bg-gray-900 hover:bg-black text-white text-xs font-bold rounded-2xl flex items-center justify-center space-x-2 transition"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Host Hub</span>
                  </Link>
                </div>
              ) : isApprovedHost ? (
                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <Link
                    to="/host/dashboard"
                    className="flex-1 px-4 py-3 bg-gray-900 hover:bg-black text-white text-xs font-bold rounded-2xl flex items-center justify-center space-x-2 transition"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Go to Host Dashboard</span>
                  </Link>

                  <Link
                    to="/host/listings/new"
                    className="flex-1 px-4 py-3 bg-[#FF385C] hover:bg-[#E00B41] text-white text-xs font-bold rounded-2xl flex items-center justify-center space-x-2 transition"
                  >
                    <Home className="w-4 h-4" />
                    <span>Create New Listing</span>
                  </Link>
                </div>
              ) : (
                <div className="pt-2">
                  <div className="bg-rose-50/60 border border-rose-100 rounded-2xl p-4 mb-4 space-y-2 text-xs text-rose-900">
                    <p className="font-semibold text-rose-950">Host Advantages:</p>
                    <ul className="space-y-1 list-disc list-inside text-rose-800">
                      <li>Guided onboarding with smart pricing and currency support</li>
                      <li>Instant host activation with immediate listing publication</li>
                      <li>Full control over calendar availability, house rules, and cleaning fees</li>
                    </ul>
                  </div>

                  <Link
                    to="/host/onboarding"
                    className="inline-flex items-center space-x-2 px-6 py-3 bg-[#FF385C] hover:bg-[#E00B41] text-white text-xs font-bold rounded-2xl shadow-sm transition"
                  >
                    <span>Start Host Onboarding</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Password & Account Security (1 col) */}
          <div className="space-y-8">
            {/* Password Change Form */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-sm space-y-5">
              <div>
                <h2 className="text-lg font-bold text-gray-950">Security & Password</h2>
                <p className="text-xs text-gray-500">
                  Ensure your account is protected with a secure password
                </p>
              </div>

              {pwSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center space-x-2 text-xs text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>Password changed successfully.</span>
                </div>
              )}

              {pwError && <ErrorMessage title="Password update failed" message={pwError} />}

              <form onSubmit={handleUpdatePassword} className="space-y-4">
                <Input
                  label="Current Password"
                  name="currentPassword"
                  type={showCurrentPassword ? 'text' : 'password'}
                  required
                  icon={Lock}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                      className="text-gray-400 hover:text-gray-600 focus:outline-none cursor-pointer"
                      tabIndex="-1"
                    >
                      {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                />

                <Input
                  label="New Password"
                  name="newPassword"
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  icon={Lock}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  helperText="Minimum 6 characters"
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="text-gray-400 hover:text-gray-600 focus:outline-none cursor-pointer"
                      tabIndex="-1"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                />

                <Input
                  label="Confirm New Password"
                  name="confirmNewPassword"
                  type={showConfirmNewPassword ? 'text' : 'password'}
                  required
                  icon={Lock}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="••••••••"
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowConfirmNewPassword(!showConfirmNewPassword)}
                      className="text-gray-400 hover:text-gray-600 focus:outline-none cursor-pointer"
                      tabIndex="-1"
                    >
                      {showConfirmNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                />

                <div className="pt-2">
                  <Button
                    type="submit"
                    variant="primary"
                    isLoading={pwLoading}
                    className="w-full"
                  >
                    Update Password
                  </Button>
                </div>
              </form>
            </div>

            {/* Quick Shortcuts */}
            <div className="bg-white rounded-3xl p-6 border border-gray-200 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-gray-900">Your Travel Hub</h3>
              <div className="space-y-2">
                <Link
                  to="/my-bookings"
                  className="w-full flex items-center justify-between p-3 rounded-2xl hover:bg-gray-50 border border-gray-100 transition group"
                >
                  <div className="flex items-center space-x-2.5 text-xs font-semibold text-gray-800">
                    <CalendarDays className="w-4 h-4 text-gray-400 group-hover:text-[#FF385C]" />
                    <span>My Trips & Receipts</span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-gray-400 group-hover:text-gray-900" />
                </Link>

                <Link
                  to="/wishlist"
                  className="w-full flex items-center justify-between p-3 rounded-2xl hover:bg-gray-50 border border-gray-100 transition group"
                >
                  <div className="flex items-center space-x-2.5 text-xs font-semibold text-gray-800">
                    <Heart className="w-4 h-4 text-gray-400 group-hover:text-[#FF385C]" />
                    <span>Saved Wishlist</span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-gray-400 group-hover:text-gray-900" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
