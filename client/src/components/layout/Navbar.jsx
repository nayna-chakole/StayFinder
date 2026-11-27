/**
 * StayFinder Navbar Component
 * Responsive navigation, compact search pill, and user profile account menu
 */

import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import useAuth from '../../hooks/useAuth.js';
import SearchBar from '../listings/SearchBar.jsx';
import {
  Compass,
  Menu,
  User,
  Heart,
  CalendarDays,
  PlusCircle,
  LayoutDashboard,
  LogOut,
  LogIn,
  UserPlus,
  Luggage,
  ShieldCheck,
} from 'lucide-react';

export default function Navbar() {
  const { user, isAuthenticated, isHost, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const openLogoutConfirm = () => {
    setMenuOpen(false);
    setShowLogoutConfirm(true);
  };

  const cancelLogout = () => {
    setShowLogoutConfirm(false);
  };

  const confirmLogout = async () => {
    setShowLogoutConfirm(false);
    await logout();
    navigate('/');
  };

  const isHomePage = location.pathname === '/';
  const isSearchPage = location.pathname === '/search';
  const [heroSearchVisible, setHeroSearchVisible] = useState(isHomePage);
  const showCompactSearch = !isSearchPage && (!isHomePage || !heroSearchVisible);

  useEffect(() => {
    if (!isHomePage) {
      setHeroSearchVisible(false);
      return;
    }

    const checkHeroVisibility = () => {
      const heroEl = document.getElementById('hero-search-container');
      if (!heroEl) return window.scrollY < 120;
      if (heroEl.contains(document.activeElement)) return true;
      const rect = heroEl.getBoundingClientRect();
      return rect.bottom > 80 && rect.top < window.innerHeight;
    };

    setHeroSearchVisible(checkHeroVisibility());

    let observer = null;
    let pollInterval = null;

    const setupObserver = () => {
      const heroEl = document.getElementById('hero-search-container');
      if (!heroEl) return false;

      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          if (heroEl.contains(document.activeElement)) {
            setHeroSearchVisible(true);
            return;
          }
          setHeroSearchVisible(entry.isIntersecting);
        },
        {
          root: null,
          rootMargin: '-80px 0px 0px 0px',
          threshold: [0, 0.05, 0.1],
        }
      );

      observer.observe(heroEl);
      return true;
    };

    if (!setupObserver()) {
      pollInterval = setInterval(() => {
        if (setupObserver()) {
          clearInterval(pollInterval);
        }
      }, 50);
    }

    const handleScrollOrInteraction = () => {
      setHeroSearchVisible(checkHeroVisibility());
    };

    window.addEventListener('scroll', handleScrollOrInteraction, { passive: true });
    window.addEventListener('resize', handleScrollOrInteraction, { passive: true });
    document.addEventListener('focusin', handleScrollOrInteraction);
    document.addEventListener('focusout', handleScrollOrInteraction);

    return () => {
      if (pollInterval) clearInterval(pollInterval);
      if (observer) observer.disconnect();
      window.removeEventListener('scroll', handleScrollOrInteraction);
      window.removeEventListener('resize', handleScrollOrInteraction);
      document.removeEventListener('focusin', handleScrollOrInteraction);
      document.removeEventListener('focusout', handleScrollOrInteraction);
    };
  }, [isHomePage, location.pathname]);

  const handleExploreStays = (e) => {
    e?.preventDefault();
    setMenuOpen(false);
    if (isHomePage) {
      const el = document.getElementById('property-results');
      if (el) {
        const yOffset = -140;
        const y = el.getBoundingClientRect().top + window.pageYOffset + yOffset;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 520, behavior: 'smooth' });
      }
    } else {
      navigate('/#property-results');
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20 gap-4">
          {/* Brand Zone */}
          <Link to="/" className="flex items-center space-x-2.5 flex-shrink-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#FF385C] to-[#E00B41] flex items-center justify-center text-white shadow-md shadow-rose-200">
              <Compass className="w-6 h-6 stroke-[2.2]" />
            </div>
            <span className="text-2xl font-black tracking-tight text-[#FF385C] whitespace-nowrap">
              StayFinder
            </span>
          </Link>

          {/* Center Search Zone: Omit on Home top and SearchResults page to eliminate duplicate search bar */}
          <div className="hidden md:flex flex-1 max-w-md mx-auto justify-center transition-all duration-300">
            {showCompactSearch ? (
              <div className="animate-in fade-in duration-200 w-full flex justify-center">
                <SearchBar compact={true} />
              </div>
            ) : null}
          </div>

          {/* Nav Links & Right Actions */}
          <div className="flex items-center space-x-1 sm:space-x-3">
            <nav className="hidden lg:flex items-center space-x-1 text-xs font-semibold text-gray-700">
              <a
                href="#property-results"
                onClick={handleExploreStays}
                className="px-3 py-2 rounded-full hover:bg-gray-100 hover:text-gray-950 transition whitespace-nowrap cursor-pointer"
              >
                Explore Stays
              </a>
              <Link
                to="/wishlist"
                className="px-3 py-2 rounded-full hover:bg-gray-100 hover:text-gray-950 transition flex items-center space-x-1.5 whitespace-nowrap"
              >
                <Heart className="w-3.5 h-3.5 text-[#FF385C]" />
                <span>Wishlist</span>
              </Link>
              <Link
                to={isAuthenticated ? '/my-bookings' : '/login?redirect=/my-bookings'}
                className="px-3 py-2 rounded-full hover:bg-gray-100 hover:text-gray-950 transition flex items-center space-x-1.5 whitespace-nowrap"
              >
                <Luggage className="w-3.5 h-3.5 text-gray-500" />
                <span>Trips</span>
              </Link>
            </nav>

            {isAdmin && (
              <Link
                to="/admin"
                className="hidden sm:inline-flex items-center space-x-1.5 text-xs font-semibold text-gray-900 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-2 rounded-full transition whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#FF385C]" />
                <span>Admin Approvals</span>
              </Link>
            )}

            {isHost ? (
              <Link
                to="/host/dashboard"
                className="hidden sm:inline-flex items-center space-x-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-100 px-3 py-2 rounded-full transition whitespace-nowrap"
              >
                <PlusCircle className="w-3.5 h-3.5 text-[#FF385C]" />
                <span>Host Dashboard</span>
              </Link>
            ) : !isAdmin ? (
              <Link
                to={isAuthenticated ? '/host/onboarding' : '/register?role=host&redirect=/host/dashboard'}
                className="hidden sm:inline-block text-xs font-semibold text-gray-800 hover:bg-gray-100 px-3 py-2 rounded-full transition whitespace-nowrap"
              >
                Become a Host
              </Link>
            ) : null}

            {/* User Dropdown Trigger */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen(!menuOpen)}
                className="flex items-center space-x-2 border border-gray-300 rounded-full py-1.5 px-3 hover:shadow-md transition cursor-pointer bg-white"
                aria-expanded={menuOpen}
                aria-label="User account menu"
              >
                <Menu className="w-4 h-4 text-gray-600" />
                <div className="w-7 h-7 rounded-full bg-gray-800 text-white flex items-center justify-center font-bold text-xs uppercase overflow-hidden">
                  {user?.avatar ? (
                    <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                  ) : user?.name ? (
                    user.name.charAt(0)
                  ) : (
                    <User className="w-4 h-4 text-gray-300" />
                  )}
                </div>
              </button>

              {/* Dropdown Menu */}
              {menuOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 z-50 text-xs animate-in fade-in duration-150">
                  {isAuthenticated ? (
                    <>
                      <Link
                        to="/profile"
                        onClick={() => setMenuOpen(false)}
                        className="block px-4 py-2.5 border-b border-gray-100 hover:bg-gray-50 transition cursor-pointer"
                      >
                        <p className="font-bold text-gray-950 truncate">{user.name}</p>
                        <p className="text-gray-500 truncate text-[11px]">{user.email}</p>
                        <div className="flex items-center space-x-1.5 mt-1">
                          <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-50 text-rose-700">
                            {user.role}
                          </span>
                          <span className="text-[10px] text-gray-400 font-medium">Manage profile →</span>
                        </div>
                      </Link>

                      <Link
                        to="/profile"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center space-x-2.5 px-4 py-2.5 text-gray-800 hover:bg-gray-50 font-medium"
                      >
                        <User className="w-4 h-4 text-gray-500" />
                        <span>My Profile & Account</span>
                      </Link>

                      <a
                        href="#property-results"
                        onClick={handleExploreStays}
                        className="flex items-center space-x-2.5 px-4 py-2.5 text-gray-800 hover:bg-gray-50 font-medium cursor-pointer"
                      >
                        <Compass className="w-4 h-4 text-gray-500" />
                        <span>Explore Stays</span>
                      </a>

                      <Link
                        to="/my-bookings"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center space-x-2.5 px-4 py-2.5 text-gray-800 hover:bg-gray-50 font-medium"
                      >
                        <CalendarDays className="w-4 h-4 text-gray-500" />
                        <span>My Trips & Bookings</span>
                      </Link>

                      <Link
                        to="/wishlist"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center space-x-2.5 px-4 py-2.5 text-gray-800 hover:bg-gray-50 font-medium"
                      >
                        <Heart className="w-4 h-4 text-[#FF385C]" />
                        <span>Saved Wishlist</span>
                      </Link>

                      {isHost || isAdmin ? (
                        <>
                          <div className="border-t border-gray-100 my-1"></div>
                          {isAdmin && (
                            <Link
                              to="/admin"
                              onClick={() => setMenuOpen(false)}
                              className="flex items-center space-x-2.5 px-4 py-2.5 text-rose-700 bg-rose-50/70 hover:bg-rose-50 font-semibold"
                            >
                              <ShieldCheck className="w-4 h-4 text-[#FF385C]" />
                              <span>Admin Approval Dashboard</span>
                            </Link>
                          )}
                          <Link
                            to="/host/dashboard"
                            onClick={() => setMenuOpen(false)}
                            className="flex items-center space-x-2.5 px-4 py-2.5 text-gray-800 hover:bg-gray-50 font-medium"
                          >
                            <LayoutDashboard className="w-4 h-4 text-gray-500" />
                            <span>
                              {isAdmin ? 'Admin & Host Hub' : 'Host Dashboard'}
                            </span>
                          </Link>
                          <Link
                            to="/host/listings/new"
                            onClick={() => setMenuOpen(false)}
                            className="flex items-center space-x-2.5 px-4 py-2.5 text-gray-800 hover:bg-gray-50 font-medium"
                          >
                            <PlusCircle className="w-4 h-4 text-[#FF385C]" />
                            <span>Create New Listing</span>
                          </Link>
                        </>
                      ) : (
                        <>
                          <div className="border-t border-gray-100 my-1"></div>
                          <Link
                            to="/host/onboarding"
                            onClick={() => setMenuOpen(false)}
                            className="flex items-center space-x-2.5 px-4 py-2.5 text-gray-800 hover:bg-gray-50 font-medium"
                          >
                            <PlusCircle className="w-3.5 h-3.5 text-[#FF385C]" />
                            <span>Become a Host</span>
                          </Link>
                        </>
                      )}

                      <div className="border-t border-gray-100 my-1"></div>

                      <button
                        type="button"
                        onClick={openLogoutConfirm}
                        className="w-full flex items-center space-x-2.5 px-4 py-2.5 text-left text-rose-600 hover:bg-rose-50 font-medium cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Log out</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <Link
                        to="/login"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center space-x-2.5 px-4 py-2.5 text-gray-900 font-semibold hover:bg-gray-50"
                      >
                        <LogIn className="w-4 h-4 text-gray-500" />
                        <span>Log in</span>
                      </Link>

                      <Link
                        to="/register"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center space-x-2.5 px-4 py-2.5 text-gray-700 hover:bg-gray-50"
                      >
                        <UserPlus className="w-4 h-4 text-gray-500" />
                        <span>Sign up</span>
                      </Link>

                      <div className="border-t border-gray-100 my-1"></div>

                      <a
                        href="#property-results"
                        onClick={handleExploreStays}
                        className="flex items-center space-x-2.5 px-4 py-2.5 text-gray-700 hover:bg-gray-50 cursor-pointer"
                      >
                        <Compass className="w-4 h-4 text-gray-500" />
                        <span>Explore Stays</span>
                      </a>

                      <Link
                        to="/register?role=host&redirect=/host/dashboard"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center space-x-2.5 px-4 py-2.5 text-gray-700 hover:bg-gray-50"
                      >
                        <PlusCircle className="w-4 h-4 text-[#FF385C]" />
                        <span>Become a Host</span>
                      </Link>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Logout Confirmation Dialog Modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-950">Are you sure you want to log out?</h3>
              </div>
            </div>
            <p className="text-xs text-gray-600 leading-relaxed">
              Cancel will keep your session active, or confirm to sign out of your StayFinder account.
            </p>
            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={cancelLogout}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmLogout}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 shadow-sm transition cursor-pointer"
              >
                Yes, Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
