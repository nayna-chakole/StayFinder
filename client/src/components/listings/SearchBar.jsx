/**
 * StayFinder Unified SearchBar Component
 * Polished Airbnb-inspired search capsule with:
 * - Four clearly separated fields: Where, Check in, Check out, Who
 * - Short placeholder: "Search destinations"
 * - Dynamic autocomplete dropdown with keyboard (Up/Down/Enter/Escape), mouse, and touch support
 * - Clean date popover with check-in/check-out pickers and quick presets
 * - Guest selector popover with adult/child counters and 16-guest validation
 * - High z-index stacking to prevent any clipping from sticky navigation
 * - Visually integrated #FF385C search button
 * - Responsive desktop capsule and mobile card layout
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Search,
  MapPin,
  Calendar,
  Users,
  SlidersHorizontal,
  AlertCircle,
  X,
  Sparkles,
  ChevronRight,
  Minus,
  Plus,
} from 'lucide-react';
import { formatDate } from '../../utils/formatDate.js';
import { GLOBAL_DESTINATIONS } from '../../data/destinations.js';

export const POPULAR_SUGGESTIONS = [
  // Quick Global Region & Country Shortcuts
  { city: 'Europe', country: 'France, UK, Italy, Switzerland', region: 'Europe', aliases: ['europe', 'european'], tag: 'Haussmannian lofts, chalets & villas' },
  { city: 'United States', country: 'USA', region: 'North America', aliases: ['usa', 'us', 'america', 'united states'], tag: 'Aspen chalets, Malibu ocean villas' },
  { city: 'United Kingdom', country: 'UK', region: 'Europe', aliases: ['uk', 'britain', 'england', 'united kingdom'], tag: 'Kensington townhouses & Cotswolds manors' },
  { city: 'Japan', country: 'Japan', region: 'Asia', aliases: ['japan', 'nippon', 'nihon'], tag: 'Tokyo skyline penthouses & Kyoto ryokans' },
  { city: 'India', country: 'India', region: 'Asia', aliases: ['india', 'bharat'], tag: 'Goa beachfront villas, Manali chalets, Jaipur havelis' },

  // Premier Worldwide Cities & Destinations
  { city: 'Tokyo', country: 'Japan', region: 'Asia', aliases: ['japan'], tag: 'Skyline penthouses & culture' },
  { city: 'Paris', country: 'France', region: 'Europe', aliases: ['france', 'europe'], tag: 'Haussmannian lofts near Le Marais' },
  { city: 'London', country: 'United Kingdom', region: 'Europe', aliases: ['uk', 'england', 'britain', 'europe'], tag: 'Victorian townhouses & gardens' },
  { city: 'Aspen', country: 'United States', region: 'North America', aliases: ['usa', 'us', 'colorado'], tag: 'Ski-in alpine chalets & saunas' },
  { city: 'Malibu', country: 'United States', region: 'North America', aliases: ['usa', 'us', 'california'], tag: 'Pacific cliffside infinity pools' },
  { city: 'Zermatt', country: 'Switzerland', region: 'Europe', aliases: ['switzerland', 'europe', 'alps'], tag: 'Matterhorn views & alpine spas' },
  { city: 'Rome', country: 'Italy', region: 'Europe', aliases: ['italy', 'europe'], tag: 'Trastevere rooftop terraces & domes' },
  { city: 'Bali', country: 'Indonesia', region: 'Asia', aliases: ['indonesia', 'asia', 'ubud'], tag: 'Bamboo eco-villas & rice terraces' },
  { city: 'Dubai', country: 'United Arab Emirates', region: 'Middle East', aliases: ['uae', 'emirates'], tag: 'Skyline plunge pools & penthouses' },
  { city: 'Maldives', country: 'Maldives', region: 'Indian Ocean', aliases: ['male', 'atoll'], tag: 'Overwater turquoise lagoon villas' },
  { city: 'Kyoto', country: 'Japan', region: 'Asia', aliases: ['japan'], tag: 'Traditional cedar ryokans & zen gardens' },
  { city: 'Cotswolds', country: 'United Kingdom', region: 'Europe', aliases: ['uk', 'england', 'britain', 'europe'], tag: 'Honey limestone manors & gardens' },
  { city: 'Bangkok', country: 'Thailand', region: 'Asia', aliases: ['thailand'], tag: 'Chao Phraya riverfront lofts' },
  { city: 'Singapore', country: 'Singapore', region: 'Asia', aliases: ['singapore'], tag: 'Marina Bay skyline glass sanctuaries' },
  { city: 'Istanbul', country: 'Turkey', region: 'Europe', aliases: ['turkey', 'europe'], tag: 'Bosphorus waterfront Ottoman yalı suites' },
  { city: 'Goa', country: 'India', region: 'Asia', aliases: ['india'], tag: 'Portuguese villas & golden beaches' },
  { city: 'Manali', country: 'India', region: 'Asia', aliases: ['india', 'himalayas'], tag: 'Himalayan chalets & snow peaks' },
  { city: 'Jaipur', country: 'India', region: 'Asia', aliases: ['india', 'rajasthan'], tag: 'Royal Rajputana heritage havelis' },
  { city: 'Udaipur', country: 'India', region: 'Asia', aliases: ['india', 'rajasthan'], tag: 'Lake Pichola palace view estates' },
  { city: 'Mumbai', country: 'India', region: 'Asia', aliases: ['india', 'maharashtra'], tag: 'Arabian Sea skyline penthouses' },
];

export default function SearchBar({
  initialLocation = '',
  initialCheckIn = '',
  initialCheckOut = '',
  initialGuests = '',
  compact = false,
  onOpenFilter,
}) {
  const navigate = useNavigate();
  const routerLocation = useLocation();

  // Core state
  const [location, setLocation] = useState(initialLocation);
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [adults, setAdults] = useState(
    initialGuests ? Math.max(1, parseInt(initialGuests, 10)) : 1
  );
  const [children, setChildren] = useState(0);

  // Active popover: null | 'where' | 'dates' | 'who'
  const [activeField, setActiveField] = useState(null);
  const [keyboardIndex, setKeyboardIndex] = useState(-1);
  const [validationError, setValidationError] = useState('');

  const containerRef = useRef(null);
  const locationInputRef = useRef(null);

  const totalGuests = adults + children;

  // Sync with prop changes
  useEffect(() => {
    setLocation(initialLocation);
  }, [initialLocation]);

  useEffect(() => {
    setCheckIn(initialCheckIn);
  }, [initialCheckIn]);

  useEffect(() => {
    setCheckOut(initialCheckOut);
  }, [initialCheckOut]);

  useEffect(() => {
    if (initialGuests) {
      const g = parseInt(initialGuests, 10);
      if (!isNaN(g) && g > 0) {
        setAdults(g);
        setChildren(0);
      }
    }
  }, [initialGuests]);

  // Click outside listener to dismiss popovers
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setActiveField(null);
        setKeyboardIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  // Today string for date constraints (YYYY-MM-DD)
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  // Filtered destination suggestions with country and regional alias matching
  const filteredSuggestions = useMemo(() => {
    const q = location.trim().toLowerCase();
    if (!q) return POPULAR_SUGGESTIONS;

    const isUsa = q === 'usa' || q === 'us' || q === 'united states' || q === 'america';
    const isUk = q === 'uk' || q === 'united kingdom' || q === 'britain' || q === 'england';
    const isEurope = q === 'europe' || q === 'european';
    const isAsia = q === 'asia';
    const isIndia = q === 'india' || q === 'bharat';
    const isJapan = q === 'japan';

    return POPULAR_SUGGESTIONS.filter((s) => {
      if (isUsa && (s.country.toLowerCase().includes('united states') || s.country.toLowerCase().includes('usa') || s.city.toLowerCase() === 'united states')) return true;
      if (isUk && (s.country.toLowerCase().includes('united kingdom') || s.country.toLowerCase().includes('uk') || s.city.toLowerCase() === 'united kingdom')) return true;
      if (isEurope && (s.region?.toLowerCase() === 'europe' || s.country.toLowerCase() === 'europe' || s.city.toLowerCase() === 'europe')) return true;
      if (isAsia && (s.region?.toLowerCase() === 'asia' || s.country.toLowerCase() === 'asia')) return true;
      if (isIndia && (s.country.toLowerCase() === 'india' || s.city.toLowerCase() === 'india')) return true;
      if (isJapan && (s.country.toLowerCase() === 'japan' || s.city.toLowerCase() === 'japan')) return true;

      return (
        s.city.toLowerCase().includes(q) ||
        s.country.toLowerCase().includes(q) ||
        (s.region && s.region.toLowerCase().includes(q)) ||
        (s.aliases && s.aliases.some((a) => a.toLowerCase().includes(q))) ||
        s.tag.toLowerCase().includes(q)
      );
    });
  }, [location]);

  // Keyboard navigation for suggestions
  const handleKeyDown = (e) => {
    if (activeField !== 'where') return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setKeyboardIndex((prev) =>
        prev < filteredSuggestions.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setKeyboardIndex((prev) =>
        prev > 0 ? prev - 1 : filteredSuggestions.length - 1
      );
    } else if (e.key === 'Enter') {
      if (keyboardIndex >= 0 && filteredSuggestions[keyboardIndex]) {
        e.preventDefault();
        handleSelectSuggestion(filteredSuggestions[keyboardIndex].city);
      }
    } else if (e.key === 'Escape') {
      setActiveField(null);
      setKeyboardIndex(-1);
    }
  };

  const handleSelectSuggestion = (city) => {
    setLocation(city);
    setValidationError('');
    setKeyboardIndex(-1);
    // Smoothly shift to dates
    setActiveField('dates');
  };

  const handleApplyPreset = (daysFromNow, durationDays) => {
    const start = new Date();
    start.setDate(start.getDate() + daysFromNow);
    const end = new Date(start);
    end.setDate(end.getDate() + durationDays);

    const startStr = start.toISOString().split('T')[0];
    const endStr = end.toISOString().split('T')[0];

    setCheckIn(startStr);
    setCheckOut(endStr);
    setValidationError('');
  };

  const handleSearch = (e) => {
    if (e) e.preventDefault();
    setValidationError('');

    const trimmedLocation = location.trim();

    // Date validation
    if (checkIn && !checkOut) {
      setValidationError('Please select a check-out date.');
      setActiveField('dates');
      return;
    }
    if (!checkIn && checkOut) {
      setValidationError('Please select a check-in date.');
      setActiveField('dates');
      return;
    }
    if (checkIn && checkOut) {
      const cIn = new Date(checkIn);
      const cOut = new Date(checkOut);
      if (cOut <= cIn) {
        setValidationError('Check-out date must be after check-in date.');
        setActiveField('dates');
        return;
      }
    }

    setActiveField(null);

    const params = new URLSearchParams();
    if (trimmedLocation) params.append('location', trimmedLocation);
    if (checkIn) params.append('checkIn', checkIn);
    if (checkOut) params.append('checkOut', checkOut);
    if (totalGuests > 0) params.append('guests', String(totalGuests));

    navigate(`/search?${params.toString()}`);
  };

  // Helper date display (e.g. "Nov 14" or "Add dates")
  const formatShortDate = (dateString) => {
    if (!dateString) return null;
    try {
      const parts = dateString.split('-');
      if (parts.length === 3) {
        const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      }
    } catch {
      // fallback
    }
    return dateString;
  };

  // ==========================================
  // COMPACT NAVBAR PILL MODE
  // ==========================================
  if (compact) {
    const handleCompactClick = () => {
      // If on homepage, smooth scroll to hero search bar and focus it
      if (routerLocation.pathname === '/') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setTimeout(() => {
          const heroInput = document.querySelector('#hero-search-container input[type="text"]');
          if (heroInput) {
            heroInput.focus();
          }
        }, 350);
      } else {
        // Navigate to search with existing params
        const params = new URLSearchParams();
        if (initialLocation) params.append('location', initialLocation);
        if (initialCheckIn) params.append('checkIn', initialCheckIn);
        if (initialCheckOut) params.append('checkOut', initialCheckOut);
        if (initialGuests) params.append('guests', initialGuests);
        navigate(`/search?${params.toString()}`);
      }
    };

    return (
      <div
        onClick={handleCompactClick}
        className="group flex items-center divide-x divide-gray-200 border border-gray-300 rounded-full py-1.5 pl-4 pr-1.5 shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer text-xs font-semibold text-gray-800 bg-white hover:border-gray-400"
        title="Search accommodations"
      >
        <span className="pr-3 text-gray-900 font-bold truncate max-w-[120px]">
          {initialLocation || 'Anywhere'}
        </span>
        <span className="px-3 text-gray-600 font-medium hidden sm:inline truncate max-w-[140px]">
          {initialCheckIn && initialCheckOut
            ? `${formatShortDate(initialCheckIn)} – ${formatShortDate(initialCheckOut)}`
            : 'Any week'}
        </span>
        <span className="px-3 text-gray-500 font-normal hidden md:inline">
          {initialGuests ? `${initialGuests} guest${Number(initialGuests) > 1 ? 's' : ''}` : 'Add guests'}
        </span>
        <div className="pl-2">
          <div className="w-8 h-8 rounded-full bg-[#FF385C] group-hover:bg-[#E00B41] text-white flex items-center justify-center shadow-xs transition-colors">
            <Search className="w-3.5 h-3.5 stroke-[2.6]" />
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // EXPANDED PRIMARY AIRBNB-INSPIRED CAPSULE
  // ==========================================
  return (
    <div className="w-full max-w-4xl mx-auto relative z-40" ref={containerRef}>
      {/* Inline Validation Alert */}
      {validationError && (
        <div className="mb-3 px-4 py-2.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium rounded-2xl flex items-center justify-between shadow-xs animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-[#FF385C]" />
            <span>{validationError}</span>
          </div>
          <button
            type="button"
            onClick={() => setValidationError('')}
            className="text-rose-500 hover:text-rose-800 cursor-pointer ml-3"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Search Capsule Form */}
      <form
        onSubmit={handleSearch}
        className={`bg-white rounded-3xl sm:rounded-full border border-gray-200/90 shadow-lg hover:shadow-xl transition-all duration-300 p-2 relative flex flex-col sm:flex-row items-stretch sm:items-center ${
          activeField ? 'bg-gray-100/60 ring-2 ring-black/5' : ''
        }`}
      >
        {/* 1. WHERE / DESTINATION FIELD */}
        <div
          onClick={() => {
            setActiveField('where');
            if (locationInputRef.current) locationInputRef.current.focus();
          }}
          className={`relative flex-1 px-5 py-3 rounded-2xl sm:rounded-full transition-all duration-200 text-left cursor-pointer group ${
            activeField === 'where'
              ? 'bg-white shadow-md ring-1 ring-black/5'
              : 'hover:bg-gray-100/70'
          }`}
        >
          <label className="block text-[11px] font-extrabold uppercase tracking-wider text-gray-900 mb-0.5">
            Where
          </label>
          <div className="flex items-center space-x-2">
            <input
              ref={locationInputRef}
              type="text"
              value={location}
              onKeyDown={handleKeyDown}
              onChange={(e) => {
                setLocation(e.target.value);
                setValidationError('');
                setActiveField('where');
                setKeyboardIndex(-1);
              }}
              onFocus={() => setActiveField('where')}
              placeholder="Search destinations"
              className="w-full text-sm font-medium text-gray-900 bg-transparent placeholder-gray-500 focus:outline-none truncate"
            />
            {location && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLocation('');
                  if (locationInputRef.current) locationInputRef.current.focus();
                }}
                className="w-5 h-5 rounded-full bg-gray-200 hover:bg-gray-300 text-gray-600 flex items-center justify-center text-xs flex-shrink-0 cursor-pointer transition"
                aria-label="Clear destination"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Autocomplete Suggestions Popover */}
          {activeField === 'where' && (
            <div className="absolute left-0 top-full mt-3 w-[calc(100vw-32px)] sm:w-[420px] max-w-full bg-white rounded-3xl shadow-2xl border border-gray-100 p-4 z-[70] animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-100">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  Popular Destinations
                </span>
                <span className="text-[11px] text-[#FF385C] font-semibold flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Handpicked Worldwide
                </span>
              </div>

              <div className="max-h-72 overflow-y-auto space-y-1 scrollbar-thin">
                {filteredSuggestions.length > 0 ? (
                  filteredSuggestions.map((dest, idx) => (
                    <button
                      key={dest.city}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectSuggestion(dest.city);
                      }}
                      onMouseEnter={() => setKeyboardIndex(idx)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 text-left rounded-2xl transition group cursor-pointer ${
                        keyboardIndex === idx
                          ? 'bg-rose-50 text-rose-950'
                          : 'hover:bg-gray-50 text-gray-800'
                      }`}
                    >
                      <div className="flex items-center space-x-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition ${
                            keyboardIndex === idx
                              ? 'bg-[#FF385C] text-white'
                              : 'bg-gray-100 text-gray-600 group-hover:bg-rose-100 group-hover:text-[#FF385C]'
                          }`}
                        >
                          <MapPin className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">
                            {dest.city}, {dest.country}
                          </p>
                          <p className="text-[11px] text-gray-500 truncate">
                            {dest.tag}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-[#FF385C] flex-shrink-0" />
                    </button>
                  ))
                ) : (
                  <div className="py-6 text-center text-xs text-gray-500">
                    No matching destinations found. Press Enter to search "{location}".
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Divider 1 */}
        <div
          className={`hidden sm:block h-8 w-px bg-gray-200 transition-opacity ${
            activeField === 'where' || activeField === 'dates'
              ? 'opacity-0'
              : 'opacity-100'
          }`}
        />

        {/* 2. CHECK IN FIELD */}
        <div
          onClick={() => setActiveField('dates')}
          className={`relative sm:w-36 px-4 py-3 rounded-2xl sm:rounded-full transition-all duration-200 text-left cursor-pointer group ${
            activeField === 'dates'
              ? 'bg-white shadow-md ring-1 ring-black/5'
              : 'hover:bg-gray-100/70'
          }`}
        >
          <label className="block text-[11px] font-extrabold uppercase tracking-wider text-gray-900 mb-0.5">
            Check in
          </label>
          <div className="text-xs sm:text-sm font-medium truncate">
            {checkIn ? (
              <span className="text-gray-900 font-bold">{formatShortDate(checkIn)}</span>
            ) : (
              <span className="text-gray-500">Add dates</span>
            )}
          </div>
        </div>

        {/* Divider 2 */}
        <div
          className={`hidden sm:block h-8 w-px bg-gray-200 transition-opacity ${
            activeField === 'dates' ? 'opacity-0' : 'opacity-100'
          }`}
        />

        {/* 3. CHECK OUT FIELD */}
        <div
          onClick={() => setActiveField('dates')}
          className={`relative sm:w-36 px-4 py-3 rounded-2xl sm:rounded-full transition-all duration-200 text-left cursor-pointer group ${
            activeField === 'dates'
              ? 'bg-white shadow-md ring-1 ring-black/5'
              : 'hover:bg-gray-100/70'
          }`}
        >
          <label className="block text-[11px] font-extrabold uppercase tracking-wider text-gray-900 mb-0.5">
            Check out
          </label>
          <div className="text-xs sm:text-sm font-medium truncate">
            {checkOut ? (
              <span className="text-gray-900 font-bold">{formatShortDate(checkOut)}</span>
            ) : (
              <span className="text-gray-500">Add dates</span>
            )}
          </div>
        </div>

        {/* DATES POPOVER (Anchored for Check-in & Check-out) */}
        {activeField === 'dates' && (
          <div className="absolute left-0 sm:left-1/4 top-full mt-3 w-[calc(100vw-32px)] sm:w-[480px] max-w-full bg-white rounded-3xl shadow-2xl border border-gray-100 p-5 z-[70] animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-gray-100">
              <div className="flex items-center space-x-2">
                <Calendar className="w-4 h-4 text-[#FF385C]" />
                <span className="text-xs font-bold text-gray-900">
                  Select Travel Dates
                </span>
              </div>
              {(checkIn || checkOut) && (
                <button
                  type="button"
                  onClick={() => {
                    setCheckIn('');
                    setCheckOut('');
                  }}
                  className="text-xs text-[#FF385C] hover:underline font-semibold cursor-pointer"
                >
                  Clear dates
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                  Check-in Date
                </label>
                <input
                  type="date"
                  min={todayStr}
                  value={checkIn}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCheckIn(val);
                    setValidationError('');
                    if (checkOut && new Date(val) >= new Date(checkOut)) {
                      setCheckOut('');
                    }
                  }}
                  className="w-full text-xs font-semibold text-gray-900 bg-transparent focus:outline-none cursor-pointer"
                />
              </div>

              <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                  Check-out Date
                </label>
                <input
                  type="date"
                  min={checkIn || todayStr}
                  value={checkOut}
                  onChange={(e) => {
                    setCheckOut(e.target.value);
                    setValidationError('');
                  }}
                  className="w-full text-xs font-semibold text-gray-900 bg-transparent focus:outline-none cursor-pointer"
                />
              </div>
            </div>

            {/* Quick Presets */}
            <div className="space-y-2 mb-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Quick Presets
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleApplyPreset(4, 3)}
                  className="px-3 py-1.5 rounded-full border border-gray-200 hover:border-gray-900 bg-white text-xs font-medium text-gray-700 hover:text-black transition cursor-pointer"
                >
                  Next Weekend
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyPreset(1, 7)}
                  className="px-3 py-1.5 rounded-full border border-gray-200 hover:border-gray-900 bg-white text-xs font-medium text-gray-700 hover:text-black transition cursor-pointer"
                >
                  Next 7 Days
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyPreset(14, 7)}
                  className="px-3 py-1.5 rounded-full border border-gray-200 hover:border-gray-900 bg-white text-xs font-medium text-gray-700 hover:text-black transition cursor-pointer"
                >
                  In 2 Weeks
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-gray-100">
              <span className="text-[11px] text-gray-500">
                {checkIn && checkOut
                  ? `${formatShortDate(checkIn)} → ${formatShortDate(checkOut)}`
                  : 'Choose flexible dates'}
              </span>
              <button
                type="button"
                onClick={() => setActiveField('who')}
                className="px-5 py-2 bg-gray-900 hover:bg-black text-white rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Next: Guests
              </button>
            </div>
          </div>
        )}

        {/* Divider 3 */}
        <div
          className={`hidden sm:block h-8 w-px bg-gray-200 transition-opacity ${
            activeField === 'dates' || activeField === 'who'
              ? 'opacity-0'
              : 'opacity-100'
          }`}
        />

        {/* 4. WHO / GUESTS FIELD */}
        <div
          onClick={() => setActiveField('who')}
          className={`relative flex-1 sm:w-48 px-5 py-3 rounded-2xl sm:rounded-full transition-all duration-200 text-left cursor-pointer group flex items-center justify-between ${
            activeField === 'who'
              ? 'bg-white shadow-md ring-1 ring-black/5'
              : 'hover:bg-gray-100/70'
          }`}
        >
          <div className="flex-1 min-w-0 pr-2">
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-gray-900 mb-0.5">
              Who
            </label>
            <div className="text-xs sm:text-sm font-medium truncate">
              {totalGuests > 0 ? (
                <span className="text-gray-900 font-bold">
                  {totalGuests} guest{totalGuests > 1 ? 's' : ''}
                </span>
              ) : (
                <span className="text-gray-500">Add guests</span>
              )}
            </div>
          </div>

          {/* Integrated Action Cluster (Filter Button & Pink Search Button) */}
          <div className="flex items-center space-x-1.5 flex-shrink-0">
            {onOpenFilter && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenFilter();
                }}
                title="Filters"
                className="p-2.5 rounded-full hover:bg-gray-200/80 text-gray-600 cursor-pointer transition hidden sm:inline-flex"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            )}

            <button
              type="submit"
              className="w-12 h-12 rounded-full bg-[#FF385C] hover:bg-[#E00B41] text-white flex items-center justify-center shadow-md shadow-rose-200 transition-all hover:scale-105 active:scale-95 cursor-pointer"
              title="Search accommodations"
            >
              <Search className="w-5 h-5 stroke-[2.6]" />
            </button>
          </div>

          {/* GUEST PICKER POPOVER */}
          {activeField === 'who' && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-full mt-3 w-[calc(100vw-32px)] sm:w-80 max-w-full bg-white rounded-3xl shadow-2xl border border-gray-100 p-5 z-[70] animate-in fade-in zoom-in-95 duration-150"
            >
              <div className="space-y-4">
                {/* Adults */}
                <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                  <div>
                    <p className="text-xs font-bold text-gray-900">Adults</p>
                    <p className="text-[11px] text-gray-500">Ages 13 or above</p>
                  </div>
                  <div className="flex items-center space-x-3">
                    <button
                      type="button"
                      disabled={adults <= 1}
                      onClick={() => setAdults((a) => Math.max(1, a - 1))}
                      className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-700 hover:border-black disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-5 text-center text-xs font-bold text-gray-900">
                      {adults}
                    </span>
                    <button
                      type="button"
                      disabled={totalGuests >= 16}
                      onClick={() => setAdults((a) => a + 1)}
                      className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-700 hover:border-black disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Children */}
                <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                  <div>
                    <p className="text-xs font-bold text-gray-900">Children</p>
                    <p className="text-[11px] text-gray-500">Ages 0–12</p>
                  </div>
                  <div className="flex items-center space-x-3">
                    <button
                      type="button"
                      disabled={children <= 0}
                      onClick={() => setChildren((c) => Math.max(0, c - 1))}
                      className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-700 hover:border-black disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-5 text-center text-xs font-bold text-gray-900">
                      {children}
                    </span>
                    <button
                      type="button"
                      disabled={totalGuests >= 16}
                      onClick={() => setChildren((c) => c + 1)}
                      className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-700 hover:border-black disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-between">
                <span className="text-[11px] text-gray-500 font-medium">
                  Max 16 guests
                </span>
                <button
                  type="button"
                  onClick={() => setActiveField(null)}
                  className="px-5 py-2 bg-gray-900 hover:bg-black text-white rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
