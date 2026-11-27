/**
 * StayFinder Friendly Auth Modal
 * Welcoming guest prompt for login or registration when attempting protected actions
 * Preserves redirect paths, selected dates, and guest parameters
 */

import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Compass, Heart, CalendarDays, Lock, X, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';
import Button from '../common/Button.jsx';

export default function AuthModal({
  isOpen,
  onClose,
  actionType,
  type,
  propertyTitle = '',
  redirectUrl = '',
}) {
  const navigate = useNavigate();
  const location = useLocation();

  if (!isOpen) return null;

  const currentType = actionType || type || 'booking';

  // Determine destination URL to return to following successful authentication
  const targetUrl = redirectUrl || (location.pathname + (location.search || ''));
  const encodedRedirect = encodeURIComponent(targetUrl);

  const getDetails = () => {
    switch (currentType) {
      case 'wishlist':
        return {
          icon: Heart,
          badge: 'Saved Accommodations',
          title: 'Save your favorite stays',
          description: propertyTitle
            ? `Sign in to add "${propertyTitle}" to your personal wishlist and view it anytime.`
            : 'Sign in to save properties to your personal wishlist, compare getaways, and sync across your devices.',
        };
      case 'booking':
        return {
          icon: CalendarDays,
          badge: 'Verified Reservation',
          title: 'Sign in to reserve your stay',
          description: propertyTitle
            ? `Almost there! Log in or create your StayFinder account to secure your reservation at "${propertyTitle}".`
            : 'Log in or sign up to complete your booking with live date-locking and instant confirmation.',
        };
      case 'trips':
        return {
          icon: CalendarDays,
          badge: 'My Trips Portal',
          title: 'Sign in to access your trips',
          description:
            'Log in or sign up to view your upcoming getaways, past stay receipts, and reservation details.',
        };
      default:
        return {
          icon: Compass,
          badge: 'StayFinder Account',
          title: 'Welcome to StayFinder',
          description:
            'Sign in or register to unlock instant bookings, personalized wishlists, and host collaboration.',
        };
    }
  };

  const details = getDetails();
  const Icon = details.icon;

  const handleLogin = () => {
    onClose();
    navigate(`/login?redirect=${encodedRedirect}`, {
      state: { from: { pathname: location.pathname, search: location.search } },
    });
  };

  const handleRegister = () => {
    onClose();
    navigate(`/register?redirect=${encodedRedirect}`, {
      state: { from: { pathname: location.pathname, search: location.search } },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-6 shadow-2xl relative">
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition cursor-pointer"
          aria-label="Close modal"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Icon & Badge */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-[#FF385C] flex items-center justify-center mx-auto shadow-xs">
            <Icon className="w-7 h-7 stroke-[2.2]" />
          </div>

          <span className="inline-block px-3 py-1 bg-rose-100/70 text-rose-800 text-[11px] font-bold rounded-full">
            {details.badge}
          </span>

          <h3 className="text-2xl font-black text-gray-950 tracking-tight">
            {details.title}
          </h3>

          <p className="text-xs text-gray-600 leading-relaxed max-w-sm mx-auto">
            {details.description}
          </p>
        </div>

        {/* Guest Guarantees */}
        <div className="bg-gray-50 rounded-2xl p-3.5 space-y-2 text-[11px] text-gray-600 border border-gray-100">
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>Encrypted credentials & secure session tokens</span>
          </div>
          <div className="flex items-center space-x-2">
            <Sparkles className="w-4 h-4 text-[#FF385C] flex-shrink-0" />
            <span>Preserves your dates, destination, and guest count</span>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-2.5 pt-1">
          <Button
            variant="primary"
            size="lg"
            onClick={handleLogin}
            className="w-full py-3.5 text-sm font-bold shadow-md shadow-rose-200 cursor-pointer"
          >
            <span>Log in to your account</span>
            <ArrowRight className="w-4 h-4 ml-1.5" />
          </Button>

          <button
            type="button"
            onClick={handleRegister}
            className="w-full py-3 border border-gray-300 hover:border-black rounded-xl text-xs font-semibold text-gray-800 hover:bg-gray-50 transition cursor-pointer"
          >
            Don't have an account? Sign up
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 text-[11px] text-gray-400 hover:text-gray-700 transition cursor-pointer"
          >
            Continue exploring as guest
          </button>
        </div>
      </div>
    </div>
  );
}
