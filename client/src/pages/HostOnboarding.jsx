/**
 * StayFinder Host Onboarding Page
 * 12-Step Airbnb-style guided hosting journey with real-time validation,
 * photo previews, summary review, and instant host & listing activation.
 */

import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import hostService from '../services/host.service.js';
import { useCurrency } from '../context/CurrencyContext.jsx';
import formatCurrency, { formatINR } from '../utils/formatCurrency.js';
import Button from '../components/common/Button.jsx';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import {
  Sparkles,
  Home,
  Building2,
  Hotel,
  TreePine,
  Castle,
  DollarSign,
  CalendarCheck,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Wifi,
  Tv,
  Car,
  Utensils,
  Waves,
  Briefcase,
  Flame,
  Wind,
  Camera,
  Plus,
  RefreshCw,
  Upload,
  Star,
  Trash2,
  Loader2,
} from 'lucide-react';

const PROPERTY_TYPES = [
  { id: 'apartment', label: 'Apartment', icon: Building2, desc: 'A self-contained unit within a multi-family building' },
  { id: 'house', label: 'Entire House', icon: Home, desc: 'A standalone residential home with private entrance' },
  { id: 'villa', label: 'Luxury Villa', icon: Castle, desc: 'An upscale estate, often with private pool and gardens' },
  { id: 'guesthouse', label: 'Guesthouse', icon: Home, desc: 'A detached carriage house, casita or guest suite' },
  { id: 'hotel', label: 'Boutique Hotel', icon: Hotel, desc: 'A stylish hospitality stay or bed & breakfast' },
  { id: 'cabin', label: 'Cabin or Lodge', icon: TreePine, desc: 'A rustic getaway surrounded by nature and woods' },
];

const AVAILABLE_AMENITIES = [
  { id: 'WiFi', label: 'Fast Wi-Fi', icon: Wifi },
  { id: 'Kitchen', label: 'Fully-Equipped Kitchen', icon: Utensils },
  { id: 'Free Parking', label: 'Free On-Premises Parking', icon: Car },
  { id: 'Air Conditioning', label: 'Air Conditioning', icon: Wind },
  { id: 'Dedicated Workspace', label: 'Dedicated Workspace', icon: Briefcase },
  { id: 'Pool', label: 'Swimming Pool', icon: Waves },
  { id: 'Washer', label: 'Washer & Dryer', icon: RefreshCw },
  { id: 'Heating', label: 'Central Heating', icon: Flame },
  { id: 'TV', label: 'Smart TV / Streaming', icon: Tv },
  { id: 'Hot Tub', label: 'Hot Tub / Jacuzzi', icon: Waves },
  { id: 'Smoke Alarm', label: 'Smoke & CO Alarm', icon: ShieldCheck },
];

export default function HostOnboarding() {
  const { user, isAuthenticated, isHost, setUser, checkAuth } = useAuth();
  const { currency, exchangeRate } = useCurrency();
  const navigate = useNavigate();

  // Page level state
  const [loadingStatus, setLoadingStatus] = useState(true);

  // 12-Step wizard state (1 to 12)
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  // Form Fields
  const [propertyType, setPropertyType] = useState('apartment');
  const [location, setLocation] = useState({
    address: '',
    city: '',
    state: '',
    country: 'United States',
    zipCode: '',
    coordinates: { lat: 0, lng: 0 },
  });
  const [capacity, setCapacity] = useState({
    maxGuests: 2,
    bedrooms: 1,
    beds: 1,
    bathrooms: 1,
  });
  const [amenities, setAmenities] = useState(['WiFi', 'Kitchen', 'Air Conditioning']);
  const [images, setImages] = useState([]);
  const [photoError, setPhotoError] = useState(null);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const fileInputRef = useRef(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [houseRules, setHouseRules] = useState({
    checkInTime: '15:00',
    checkOutTime: '11:00',
    petsAllowed: false,
    smokingAllowed: false,
    partiesAllowed: false,
    additionalRules: '',
  });
  const [cancellationPolicy, setCancellationPolicy] = useState('flexible');
  const [pricing, setPricing] = useState({
    pricePerNight: 120,
    cleaningFee: 30,
    currency: 'USD',
  });
  const [contactInfo, setContactInfo] = useState({
    fullName: user?.name || '',
    phone: '',
    email: user?.email || '',
    preferredContact: 'any',
    emergencyContact: '',
    hostStory: '',
  });
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  // Fetch existing draft/application details to pre-fill if returning
  useEffect(() => {
    const fetchDraft = async () => {
      if (!isAuthenticated) {
        setLoadingStatus(false);
        return;
      }

      try {
        setLoadingStatus(true);
        const res = await hostService.getMyApplication();
        if (res?.data?.application) {
          const app = res.data.application;
          setPropertyType(app.propertyType || 'apartment');
          if (app.location) {
            setLocation({
              address: app.location.address || '',
              city: app.location.city || '',
              state: app.location.state || '',
              country: app.location.country || 'United States',
              zipCode: app.location.zipCode || '',
              coordinates: app.location.coordinates || { lat: 0, lng: 0 },
            });
          }
          if (app.capacity) {
            setCapacity({
              maxGuests: app.capacity.maxGuests || 2,
              bedrooms: app.capacity.bedrooms || 1,
              beds: app.capacity.beds || 1,
              bathrooms: app.capacity.bathrooms || 1,
            });
          }
          if (Array.isArray(app.amenities)) setAmenities(app.amenities);
          if (Array.isArray(app.images)) setImages(app.images);
          if (app.title) setTitle(app.title);
          if (app.description) setDescription(app.description);
          if (app.pricing) {
            setPricing({
              pricePerNight: app.pricing.pricePerNight || 120,
              cleaningFee: app.pricing.cleaningFee || 30,
              currency: 'USD',
            });
          }
          if (app.contactInfo) {
            setContactInfo({
              fullName: app.contactInfo.fullName || user?.name || '',
              phone: app.contactInfo.phone || '',
              email: app.contactInfo.email || user?.email || '',
              preferredContact: app.contactInfo.preferredContact || 'any',
              emergencyContact: app.contactInfo.emergencyContact || '',
              hostStory: app.contactInfo.hostStory || '',
            });
          }
        }
      } catch (err) {
        console.warn('Failed to load onboarding state:', err);
      } finally {
        setLoadingStatus(false);
      }
    };

    fetchDraft();
  }, [isAuthenticated, user]);

  // If already a host, redirect directly to Host Dashboard
  useEffect(() => {
    if (isHost) {
      navigate('/host/dashboard', { replace: true });
    }
  }, [isHost, navigate]);

  // Pre-fill user data when available
  useEffect(() => {
    if (user) {
      setContactInfo((prev) => ({
        ...prev,
        fullName: prev.fullName || user.name || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [user]);

  // Photo handlers

  const handleRemovePhoto = (index) => {
    setImages(images.filter((_, idx) => idx !== index));
  };

  const handleSetCoverPhoto = (index) => {
    if (index === 0) return;
    setImages((prev) => {
      const selected = prev[index];
      const rest = prev.filter((_, idx) => idx !== index);
      return [selected, ...rest];
    });
  };

  const handleDeviceFiles = async (files) => {
    setPhotoError(null);
    if (!files || files.length === 0) return;

    const fileArray = Array.from(files);
    const validFiles = [];
    const maxFileSize = 10 * 1024 * 1024; // 10MB

    for (const file of fileArray) {
      const ext = file.name.split('.').pop().toLowerCase();
      const mime = file.type.toLowerCase();

      // 1. Strict SVG check
      if (ext === 'svg' || mime === 'image/svg+xml' || file.name.toLowerCase().includes('.svg')) {
        setPhotoError('SVG images are rejected for security. Please provide JPEG, PNG, or WebP images.');
        return;
      }

      // 2. MIME & extension check
      if (
        !['image/jpeg', 'image/png', 'image/webp'].includes(mime) &&
        !['jpg', 'jpeg', 'png', 'webp'].includes(ext)
      ) {
        setPhotoError(`"${file.name}" has an unsupported format. Only JPEG, PNG, and WebP are allowed.`);
        return;
      }

      // 3. Size check
      if (file.size > maxFileSize) {
        setPhotoError(`"${file.name}" exceeds the 10MB file size limit.`);
        return;
      }

      validFiles.push(file);
    }

    if (validFiles.length === 0) return;

    if (images.length + validFiles.length > 20) {
      setPhotoError('You can upload a maximum of 20 photos for your accommodation.');
      return;
    }

    setIsUploadingPhotos(true);
    setUploadProgress(15);

    try {
      const formData = new FormData();
      validFiles.forEach((file) => {
        formData.append('photos', file);
      });

      const res = await hostService.uploadPhotos(formData, (progressEvent) => {
        if (progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 90) / progressEvent.total);
          setUploadProgress(percent);
        }
      });

      if (res?.data?.urls && Array.isArray(res.data.urls)) {
        setImages((prev) => [...prev, ...res.data.urls]);
        setUploadProgress(100);
      } else {
        throw new Error('Upload succeeded but server did not return image URLs.');
      }
    } catch (err) {
      setPhotoError(err.message || 'Failed to upload photographs. Please check your connection and try again.');
    } finally {
      setIsUploadingPhotos(false);
      setUploadProgress(0);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      handleDeviceFiles(e.dataTransfer.files);
    }
  };

  // Step Validation before advancing
  const validateCurrentStep = () => {
    setFormError(null);

    switch (step) {
      case 2: // Property Type
        if (!propertyType) {
          setFormError('Please select a property category.');
          return false;
        }
        return true;
      case 3: // Location
        if (!location.address.trim() || !location.city.trim() || !location.country.trim()) {
          setFormError('Please provide street address, city, and country.');
          return false;
        }
        return true;
      case 4: // Capacity
        if (capacity.maxGuests < 1 || capacity.bedrooms < 1 || capacity.beds < 1) {
          setFormError('Please specify valid capacity for guests, bedrooms, and beds.');
          return false;
        }
        return true;
      case 5: // Amenities
        return true;
      case 6: // Photos
        if (isUploadingPhotos) {
          setFormError('Please wait for photos to finish uploading before continuing.');
          return false;
        }
        if (images.length === 0) {
          setFormError('At least 1 property photograph is required to showcase your accommodation.');
          return false;
        }
        return true;
      case 7: // Title & Description
        if (!title.trim() || title.trim().length < 5) {
          setFormError('Property title must be at least 5 characters long.');
          return false;
        }
        if (!description.trim() || description.trim().length < 20) {
          setFormError('Property description must be at least 20 characters long.');
          return false;
        }
        return true;
      case 8: // House Rules
        return true;
      case 9: // Pricing
        if (!pricing.pricePerNight || pricing.pricePerNight < 10) {
          setFormError('Nightly rate must be at least $10.');
          return false;
        }
        return true;
      case 10: // Contact Info
        if (!contactInfo.phone.trim()) {
          setFormError('A verified host contact phone number is required.');
          return false;
        }
        return true;
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (validateCurrentStep()) {
      setStep((prev) => Math.min(12, prev + 1));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBack = () => {
    setFormError(null);
    setStep((prev) => Math.max(1, prev - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Final Onboarding Submission: immediately grants host role, publishes listing, and opens Host Dashboard
  const handleSubmitApplication = async () => {
    if (!agreedToTerms) {
      setFormError('Please confirm that you agree to StayFinder hosting guidelines and standards.');
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const payload = {
        propertyType,
        location,
        capacity,
        amenities,
        images,
        title: title.trim(),
        description: description.trim(),
        houseRules,
        cancellationPolicy,
        pricing,
        contactInfo,
      };

      const res = await hostService.applyToHost(payload);
      if (res?.data?.token) {
        localStorage.setItem('stayfinder_token', res.data.token);
      }
      if (res?.data?.user) {
        setUser(res.data.user);
      } else {
        await checkAuth();
      }
      navigate('/host/dashboard', { replace: true });
    } catch (err) {
      setFormError(err.message || 'Failed to complete host onboarding. Please review your entries.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingStatus) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center py-20">
        <Loader text="Loading your hosting profile..." />
      </div>
    );
  }

  // ==========================================
  // 12-Step Guided Onboarding Journey
  // ==========================================
  return (
    <div className="min-h-screen bg-gray-50/70 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Top Progress Tracker */}
        {step > 1 && (
          <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-xs space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-gray-700">
              <span className="flex items-center space-x-1.5 text-[#FF385C]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Step {step} of 12</span>
              </span>
              <span className="text-gray-400">
                {step === 2 && 'Property Type'}
                {step === 3 && 'Location & Address'}
                {step === 4 && 'Guest Capacity & Rooms'}
                {step === 5 && 'Amenities & Facilities'}
                {step === 6 && 'Property Photographs'}
                {step === 7 && 'Title & Description'}
                {step === 8 && 'House Rules & Policies'}
                {step === 9 && 'Pricing & Fees'}
                {step === 10 && 'Host Contact Info'}
                {step === 11 && 'Review All Details'}
                {step === 12 && 'Publish Listing'}
              </span>
            </div>
            {/* Progress bar */}
            <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#FF385C] to-[#E00B41] transition-all duration-300 rounded-full"
                style={{ width: `${(step / 12) * 100}%` }}
              />
            </div>
          </div>
        )}

        {formError && <ErrorMessage title="Please check your entries" message={formError} />}

        {/* =========================================================================
            STEP 1: Welcome & Introduction
        ========================================================================== */}
        {step === 1 && (
          <div className="space-y-8 animate-in fade-in duration-300">
            {/* Hero Header */}
            <div className="text-center space-y-3">
              <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-rose-50 text-[#FF385C] text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>StayFinder Host Experience</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-black text-gray-950 tracking-tight max-w-2xl mx-auto">
                Become a Host on StayFinder
              </h1>

              <p className="text-gray-600 text-sm sm:text-base max-w-xl mx-auto leading-relaxed">
                Turn your extra space into steady income. Set up your property, publish your listing directly, and welcome travelers from across the globe.
              </p>
            </div>

            {/* 3 Value Pillars */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="bg-white rounded-3xl p-6 border border-gray-200 shadow-xs space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 text-[#FF385C] flex items-center justify-center font-bold">
                  <DollarSign className="w-6 h-6 stroke-[2.2]" />
                </div>
                <h3 className="text-base font-bold text-gray-950">Keep Up to 86% Revenue</h3>
                <p className="text-xs text-gray-600 leading-relaxed">
                  Transparent fee structures. You set the nightly price, cleaning fees, and rules.
                </p>
              </div>

              <div className="bg-white rounded-3xl p-6 border border-gray-200 shadow-xs space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                  <CalendarCheck className="w-6 h-6 stroke-[2.2]" />
                </div>
                <h3 className="text-base font-bold text-gray-950">Zero Scheduling Conflicts</h3>
                <p className="text-xs text-gray-600 leading-relaxed">
                  Automated 15-minute reservation hold protects against double-bookings atomically.
                </p>
              </div>

              <div className="bg-white rounded-3xl p-6 border border-gray-200 shadow-xs space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                  <ShieldCheck className="w-6 h-6 stroke-[2.2]" />
                </div>
                <h3 className="text-base font-bold text-gray-950">Host Protection & Safety</h3>
                <p className="text-xs text-gray-600 leading-relaxed">
                  Every traveler is authenticated with confirmed profiles and payment methods.
                </p>
              </div>
            </div>

            {/* Onboarding Overview Card */}
            <div className="bg-white rounded-3xl p-8 border border-gray-200 shadow-md space-y-6">
              <div>
                <h2 className="text-xl font-bold text-gray-950">Your 12-Step Hosting Journey</h2>
                <p className="text-xs text-gray-500 mt-1">
                  We'll guide you step-by-step through property details, photographs, house rules, pricing, and contact info so you can go live immediately.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-gray-700">
                <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100 space-y-1">
                  <span className="font-bold text-[#FF385C]">1–3</span>
                  <p className="font-semibold text-gray-950">Property & Location</p>
                  <p className="text-[11px] text-gray-500">Type, address, city</p>
                </div>
                <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100 space-y-1">
                  <span className="font-bold text-[#FF385C]">4–6</span>
                  <p className="font-semibold text-gray-950">Capacity & Photos</p>
                  <p className="text-[11px] text-gray-500">Rooms, amenities, media</p>
                </div>
                <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100 space-y-1">
                  <span className="font-bold text-[#FF385C]">7–9</span>
                  <p className="font-semibold text-gray-950">Rules & Pricing</p>
                  <p className="text-[11px] text-gray-500">Nightly rate & policies</p>
                </div>
                <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100 space-y-1">
                  <span className="font-bold text-[#FF385C]">10–12</span>
                  <p className="font-semibold text-gray-950">Review & Publish</p>
                  <p className="text-[11px] text-gray-500">Instant host activation</p>
                </div>
              </div>

              {/* Start Button */}
              <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4">
                <Button
                  variant="primary"
                  size="lg"
                  icon={ArrowRight}
                  className="w-full sm:w-auto px-8 py-3.5 text-sm font-bold shadow-md shadow-rose-200"
                  onClick={() => {
                    if (!isAuthenticated) {
                      navigate('/login?redirect=/host/onboarding');
                    } else {
                      setStep(2);
                    }
                  }}
                >
                  Start Hosting Onboarding
                </Button>
                <span className="text-[11px] text-gray-500">
                  Your host dashboard and listing activate immediately upon completion
                </span>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            STEP 2: Property Type
        ========================================================================== */}
        {step === 2 && (
          <div className="bg-white rounded-3xl p-8 border border-gray-200 shadow-md space-y-6 animate-in fade-in duration-200">
            <div>
              <span className="text-xs font-bold text-[#FF385C] uppercase tracking-wider">Step 2 of 12</span>
              <h2 className="text-2xl font-black text-gray-950 mt-1">Which best describes your place?</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Choose the primary accommodation category that fits your property.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {PROPERTY_TYPES.map((pt) => {
                const Icon = pt.icon;
                const isSelected = propertyType === pt.id;
                return (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() => setPropertyType(pt.id)}
                    className={`p-5 rounded-2xl border-2 text-left transition cursor-pointer flex items-start space-x-4 ${
                      isSelected
                        ? 'border-[#FF385C] bg-rose-50/50 shadow-xs'
                        : 'border-gray-200 hover:border-gray-300 bg-white'
                    }`}
                  >
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-[#FF385C] text-white' : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="space-y-0.5">
                      <p className="font-bold text-sm text-gray-950">{pt.label}</p>
                      <p className="text-xs text-gray-500 leading-relaxed">{pt.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-6 border-t border-gray-100 flex items-center justify-between">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center space-x-1.5 text-xs font-bold text-gray-600 hover:text-gray-900 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <Button variant="primary" size="md" onClick={handleNext}>
                <span>Next: Location</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* =========================================================================
            STEP 3: Location and Address
        ========================================================================== */}
        {step === 3 && (
          <div className="bg-white rounded-3xl p-8 border border-gray-200 shadow-md space-y-6 animate-in fade-in duration-200">
            <div>
              <span className="text-xs font-bold text-[#FF385C] uppercase tracking-wider">Step 3 of 12</span>
              <h2 className="text-2xl font-black text-gray-950 mt-1">Where is your property located?</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Your full address is only shared with confirmed guests with paid reservations.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Street Address <span className="text-[#FF385C]">*</span>
                </label>
                <input
                  type="text"
                  value={location.address}
                  onChange={(e) => setLocation({ ...location, address: e.target.value })}
                  placeholder="e.g. 124 Ocean Breeze Way, Apt 4B"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#FF385C]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    City <span className="text-[#FF385C]">*</span>
                  </label>
                  <input
                    type="text"
                    value={location.city}
                    onChange={(e) => setLocation({ ...location, city: e.target.value })}
                    placeholder="e.g. Miami"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#FF385C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    State / Province / Region
                  </label>
                  <input
                    type="text"
                    value={location.state}
                    onChange={(e) => setLocation({ ...location, state: e.target.value })}
                    placeholder="e.g. Florida"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#FF385C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Country <span className="text-[#FF385C]">*</span>
                  </label>
                  <input
                    type="text"
                    value={location.country}
                    onChange={(e) => setLocation({ ...location, country: e.target.value })}
                    placeholder="e.g. United States"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#FF385C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Postal / ZIP Code
                  </label>
                  <input
                    type="text"
                    value={location.zipCode}
                    onChange={(e) => setLocation({ ...location, zipCode: e.target.value })}
                    placeholder="e.g. 33139"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#FF385C]"
                  />
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-gray-100 flex items-center justify-between">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center space-x-1.5 text-xs font-bold text-gray-600 hover:text-gray-900 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <Button variant="primary" size="md" onClick={handleNext}>
                <span>Next: Capacity & Rooms</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* =========================================================================
            STEP 4: Guest Capacity, Bedrooms, Beds & Bathrooms
        ========================================================================== */}
        {step === 4 && (
          <div className="bg-white rounded-3xl p-8 border border-gray-200 shadow-md space-y-6 animate-in fade-in duration-200">
            <div>
              <span className="text-xs font-bold text-[#FF385C] uppercase tracking-wider">Step 4 of 12</span>
              <h2 className="text-2xl font-black text-gray-950 mt-1">Share some basics about your place</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Specify accommodation capacity to ensure traveler comfort.
              </p>
            </div>

            <div className="divide-y divide-gray-100">
              {/* Max Guests */}
              <div className="py-4 flex items-center justify-between">
                <div>
                  <p className="font-bold text-sm text-gray-950">Maximum Guests</p>
                  <p className="text-xs text-gray-500">Total travelers allowed to stay</p>
                </div>
                <div className="flex items-center space-x-3">
                  <button
                    type="button"
                    onClick={() => setCapacity({ ...capacity, maxGuests: Math.max(1, capacity.maxGuests - 1) })}
                    className="w-9 h-9 rounded-full border border-gray-300 hover:border-gray-500 flex items-center justify-center font-bold text-gray-700 cursor-pointer"
                  >
                    -
                  </button>
                  <span className="w-8 text-center font-bold text-sm text-gray-950">{capacity.maxGuests}</span>
                  <button
                    type="button"
                    onClick={() => setCapacity({ ...capacity, maxGuests: Math.min(25, capacity.maxGuests + 1) })}
                    className="w-9 h-9 rounded-full border border-gray-300 hover:border-gray-500 flex items-center justify-center font-bold text-gray-700 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Bedrooms */}
              <div className="py-4 flex items-center justify-between">
                <div>
                  <p className="font-bold text-sm text-gray-950">Bedrooms</p>
                  <p className="text-xs text-gray-500">Dedicated sleeping rooms</p>
                </div>
                <div className="flex items-center space-x-3">
                  <button
                    type="button"
                    onClick={() => setCapacity({ ...capacity, bedrooms: Math.max(1, capacity.bedrooms - 1) })}
                    className="w-9 h-9 rounded-full border border-gray-300 hover:border-gray-500 flex items-center justify-center font-bold text-gray-700 cursor-pointer"
                  >
                    -
                  </button>
                  <span className="w-8 text-center font-bold text-sm text-gray-950">{capacity.bedrooms}</span>
                  <button
                    type="button"
                    onClick={() => setCapacity({ ...capacity, bedrooms: Math.min(15, capacity.bedrooms + 1) })}
                    className="w-9 h-9 rounded-full border border-gray-300 hover:border-gray-500 flex items-center justify-center font-bold text-gray-700 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Beds */}
              <div className="py-4 flex items-center justify-between">
                <div>
                  <p className="font-bold text-sm text-gray-950">Beds</p>
                  <p className="text-xs text-gray-500">Total beds available across all rooms</p>
                </div>
                <div className="flex items-center space-x-3">
                  <button
                    type="button"
                    onClick={() => setCapacity({ ...capacity, beds: Math.max(1, capacity.beds - 1) })}
                    className="w-9 h-9 rounded-full border border-gray-300 hover:border-gray-500 flex items-center justify-center font-bold text-gray-700 cursor-pointer"
                  >
                    -
                  </button>
                  <span className="w-8 text-center font-bold text-sm text-gray-950">{capacity.beds}</span>
                  <button
                    type="button"
                    onClick={() => setCapacity({ ...capacity, beds: Math.min(20, capacity.beds + 1) })}
                    className="w-9 h-9 rounded-full border border-gray-300 hover:border-gray-500 flex items-center justify-center font-bold text-gray-700 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Bathrooms */}
              <div className="py-4 flex items-center justify-between">
                <div>
                  <p className="font-bold text-sm text-gray-950">Bathrooms</p>
                  <p className="text-xs text-gray-500">Full or half bathrooms</p>
                </div>
                <div className="flex items-center space-x-3">
                  <button
                    type="button"
                    onClick={() => setCapacity({ ...capacity, bathrooms: Math.max(0.5, capacity.bathrooms - 0.5) })}
                    className="w-9 h-9 rounded-full border border-gray-300 hover:border-gray-500 flex items-center justify-center font-bold text-gray-700 cursor-pointer"
                  >
                    -
                  </button>
                  <span className="w-8 text-center font-bold text-sm text-gray-950">{capacity.bathrooms}</span>
                  <button
                    type="button"
                    onClick={() => setCapacity({ ...capacity, bathrooms: Math.min(10, capacity.bathrooms + 0.5) })}
                    className="w-9 h-9 rounded-full border border-gray-300 hover:border-gray-500 flex items-center justify-center font-bold text-gray-700 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-gray-100 flex items-center justify-between">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center space-x-1.5 text-xs font-bold text-gray-600 hover:text-gray-900 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <Button variant="primary" size="md" onClick={handleNext}>
                <span>Next: Amenities</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* =========================================================================
            STEP 5: Amenities and Facilities
        ========================================================================== */}
        {step === 5 && (
          <div className="bg-white rounded-3xl p-8 border border-gray-200 shadow-md space-y-6 animate-in fade-in duration-200">
            <div>
              <span className="text-xs font-bold text-[#FF385C] uppercase tracking-wider">Step 5 of 12</span>
              <h2 className="text-2xl font-black text-gray-950 mt-1">What amenities do you offer?</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Select all features that guests can enjoy during their stay.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {AVAILABLE_AMENITIES.map((item) => {
                const Icon = item.icon;
                const isChecked = amenities.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (isChecked) {
                        setAmenities(amenities.filter((a) => a !== item.id));
                      } else {
                        setAmenities([...amenities, item.id]);
                      }
                    }}
                    className={`p-3.5 rounded-2xl border text-left transition cursor-pointer flex items-center space-x-3 ${
                      isChecked
                        ? 'border-[#FF385C] bg-rose-50 text-gray-950 font-bold'
                        : 'border-gray-200 hover:border-gray-300 text-gray-700'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isChecked ? 'bg-[#FF385C] text-white' : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-xs">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-6 border-t border-gray-100 flex items-center justify-between">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center space-x-1.5 text-xs font-bold text-gray-600 hover:text-gray-900 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <Button variant="primary" size="md" onClick={handleNext}>
                <span>Next: Photographs</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* =========================================================================
            STEP 6: Upload Property Photographs
        ========================================================================== */}
        {step === 6 && (
          <div className="bg-white rounded-3xl p-8 border border-gray-200 shadow-md space-y-6 animate-in fade-in duration-200">
            <div>
              <span className="text-xs font-bold text-[#FF385C] uppercase tracking-wider">Step 6 of 12</span>
              <h2 className="text-2xl font-black text-gray-950 mt-1">Add photos of your accommodation</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                High quality photos help guests envision their stay. Select photos from your device (JPEG, PNG, WebP up to 10MB each).
              </p>
            </div>

            {photoError && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 flex items-start space-x-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{photoError}</span>
              </div>
            )}

            {/* Device Photo Dropzone & Direct Native Computer File Picker */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`relative p-8 border-2 border-dashed rounded-3xl text-center space-y-4 transition cursor-pointer select-none ${
                isDraggingOver
                  ? 'border-[#FF385C] bg-rose-50/50 scale-[1.01]'
                  : 'border-gray-300 hover:border-[#FF385C] bg-gray-50/50 hover:bg-rose-50/20'
              } ${isUploadingPhotos ? 'pointer-events-none opacity-80' : ''}`}
            >
              <input
                id="host-onboarding-photo-input"
                ref={fileInputRef}
                type="file"
                multiple
                disabled={isUploadingPhotos}
                aria-label="Add photos from your computer"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    handleDeviceFiles(e.target.files);
                  }
                }}
              />

              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 flex items-center justify-center text-[#FF385C] shadow-xs">
                {isUploadingPhotos ? (
                  <Loader2 className="w-7 h-7 animate-spin" />
                ) : (
                  <Upload className="w-7 h-7" />
                )}
              </div>

              <div className="space-y-1">
                <p className="text-sm font-bold text-gray-900">
                  {isUploadingPhotos
                    ? `Uploading photographs... ${uploadProgress > 0 ? `${uploadProgress}%` : ''}`
                    : 'Choose property photos from your device'}
                </p>
                <p className="text-xs text-gray-500">
                  Drag and drop files here, or click to browse multiple photos
                </p>
              </div>

              <div>
                <span className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#FF385C] text-white text-xs font-bold shadow-xs">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isUploadingPhotos ? 'Uploading...' : 'Add Photos from Computer'}</span>
                </span>
              </div>

              {isUploadingPhotos && (
                <div className="max-w-xs mx-auto w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-[#FF385C] h-full transition-all duration-300 rounded-full"
                    style={{ width: `${Math.max(15, uploadProgress)}%` }}
                  />
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-center gap-2 text-[11px] text-gray-400">
                <span className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 font-medium">JPEG, PNG, WebP</span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 font-medium">Up to 10MB per file</span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 font-medium">Multiple selection supported</span>
              </div>
            </div>

            {/* Photo Gallery Grid */}
            {images.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-900">
                    Uploaded Photos ({images.length})
                  </span>
                  <span className="text-[11px] text-gray-500">
                    Click "Set as Cover" on any photo to make it the primary display
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {images.map((img, idx) => (
                    <div
                      key={idx}
                      className={`relative group rounded-2xl overflow-hidden aspect-4/3 bg-gray-100 border transition ${
                        idx === 0 ? 'border-[#FF385C] ring-2 ring-[#FF385C]/20 shadow-sm' : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <img
                        src={img}
                        alt={`Accommodation preview ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />

                      {/* Cover Photo Badge / Set Cover Button */}
                      {idx === 0 ? (
                        <div className="absolute top-2 left-2 px-2.5 py-1 rounded-lg bg-black/75 text-white text-[10px] font-bold flex items-center space-x-1 shadow-xs">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          <span>Cover Photo</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSetCoverPhoto(idx);
                          }}
                          className="absolute top-2 left-2 px-2 py-1 rounded-lg bg-white/90 text-gray-800 hover:bg-[#FF385C] hover:text-white text-[10px] font-bold transition shadow-sm opacity-90 group-hover:opacity-100 flex items-center space-x-1 cursor-pointer"
                          title="Designate as primary cover photo"
                        >
                          <Star className="w-3 h-3" />
                          <span>Set as Cover</span>
                        </button>
                      )}

                      {/* Remove Button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemovePhoto(idx);
                        }}
                        className="absolute top-2 right-2 p-1.5 rounded-full bg-white/90 text-rose-600 hover:bg-rose-600 hover:text-white transition shadow-sm cursor-pointer"
                        title="Remove photograph"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Navigation buttons */}
            <div className="pt-6 border-t border-gray-100 flex items-center justify-between">
              <button
                type="button"
                onClick={handleBack}
                disabled={isUploadingPhotos}
                className="inline-flex items-center space-x-1.5 text-xs font-bold text-gray-600 hover:text-gray-900 cursor-pointer disabled:opacity-50"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <Button
                variant="primary"
                size="md"
                onClick={handleNext}
                isLoading={isUploadingPhotos}
                disabled={isUploadingPhotos}
              >
                <span>Next: Title & Description</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* =========================================================================
            STEP 7: Property Title and Description
        ========================================================================== */}
        {step === 7 && (
          <div className="bg-white rounded-3xl p-8 border border-gray-200 shadow-md space-y-6 animate-in fade-in duration-200">
            <div>
              <span className="text-xs font-bold text-[#FF385C] uppercase tracking-wider">Step 7 of 12</span>
              <h2 className="text-2xl font-black text-gray-950 mt-1">Describe your accommodation</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Catchy titles and clear descriptions attract more traveler reservations.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-gray-700">
                    Property Title <span className="text-[#FF385C]">*</span>
                  </label>
                  <span className="text-[11px] text-gray-400">{title.length}/100</span>
                </div>
                <input
                  type="text"
                  maxLength={100}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Modern Sunset Loft with Panoramic Ocean Views"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#FF385C]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-gray-700">
                    Property Description <span className="text-[#FF385C]">*</span>
                  </label>
                  <span className="text-[11px] text-gray-400">{description.length}/2000</span>
                </div>
                <textarea
                  rows={5}
                  maxLength={2000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the atmosphere, unique features, view, neighborhood, and amenities that make your stay special..."
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#FF385C]"
                />
              </div>
            </div>

            <div className="pt-6 border-t border-gray-100 flex items-center justify-between">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center space-x-1.5 text-xs font-bold text-gray-600 hover:text-gray-900 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <Button variant="primary" size="md" onClick={handleNext}>
                <span>Next: House Rules</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* =========================================================================
            STEP 8: House Rules & Cancellation Policies
        ========================================================================== */}
        {step === 8 && (
          <div className="bg-white rounded-3xl p-8 border border-gray-200 shadow-md space-y-6 animate-in fade-in duration-200">
            <div>
              <span className="text-xs font-bold text-[#FF385C] uppercase tracking-wider">Step 8 of 12</span>
              <h2 className="text-2xl font-black text-gray-950 mt-1">House rules & cancellation policy</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Set clear expectations for travelers before they book.
              </p>
            </div>

            <div className="space-y-4">
              {/* Check-in / Check-out Windows */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Check-in Time</label>
                  <input
                    type="time"
                    value={houseRules.checkInTime}
                    onChange={(e) => setHouseRules({ ...houseRules, checkInTime: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-gray-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Check-out Time</label>
                  <input
                    type="time"
                    value={houseRules.checkOutTime}
                    onChange={(e) => setHouseRules({ ...houseRules, checkOutTime: e.target.value })}
                    className="w-full px-4 py-2 rounded-xl border border-gray-300 text-xs"
                  />
                </div>
              </div>

              {/* Toggles */}
              <div className="divide-y divide-gray-100">
                <div className="py-3 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-gray-900">Pets Allowed</p>
                    <p className="text-[11px] text-gray-500">Allow travelers with pets</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={houseRules.petsAllowed}
                    onChange={(e) => setHouseRules({ ...houseRules, petsAllowed: e.target.checked })}
                    className="w-4 h-4 text-[#FF385C] rounded-sm focus:ring-[#FF385C]"
                  />
                </div>

                <div className="py-3 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-gray-900">Smoking Allowed</p>
                    <p className="text-[11px] text-gray-500">Smoking permitted indoors</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={houseRules.smokingAllowed}
                    onChange={(e) => setHouseRules({ ...houseRules, smokingAllowed: e.target.checked })}
                    className="w-4 h-4 text-[#FF385C] rounded-sm focus:ring-[#FF385C]"
                  />
                </div>

                <div className="py-3 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-gray-900">Events / Parties Allowed</p>
                    <p className="text-[11px] text-gray-500">Large gatherings permitted</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={houseRules.partiesAllowed}
                    onChange={(e) => setHouseRules({ ...houseRules, partiesAllowed: e.target.checked })}
                    className="w-4 h-4 text-[#FF385C] rounded-sm focus:ring-[#FF385C]"
                  />
                </div>
              </div>

              {/* Cancellation Policy Selection */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-2">
                  Cancellation Policy
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { id: 'flexible', label: 'Flexible', desc: 'Full refund up to 24h before check-in' },
                    { id: 'moderate', label: 'Moderate', desc: 'Full refund up to 5 days before check-in' },
                    { id: 'strict', label: 'Strict', desc: '50% refund up to 7 days before check-in' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setCancellationPolicy(p.id)}
                      className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                        cancellationPolicy === p.id
                          ? 'border-[#FF385C] bg-rose-50 shadow-xs'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <p className="text-xs font-bold text-gray-950">{p.label}</p>
                      <p className="text-[11px] text-gray-500 mt-0.5">{p.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-gray-100 flex items-center justify-between">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center space-x-1.5 text-xs font-bold text-gray-600 hover:text-gray-900 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <Button variant="primary" size="md" onClick={handleNext}>
                <span>Next: Pricing & Fees</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* =========================================================================
            STEP 9: Nightly Pricing and Additional Charges
        ========================================================================== */}
        {step === 9 && (
          <div className="bg-white rounded-3xl p-8 border border-gray-200 shadow-md space-y-6 animate-in fade-in duration-200">
            <div>
              <span className="text-xs font-bold text-[#FF385C] uppercase tracking-wider">Step 9 of 12</span>
              <h2 className="text-2xl font-black text-gray-950 mt-1">Set your nightly price</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                You can adjust pricing anytime after your listing is published.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Base Nightly Rate (USD) <span className="text-[#FF385C]">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 font-bold text-sm">$</span>
                  <input
                    type="number"
                    min="10"
                    step="1"
                    value={pricing.pricePerNight}
                    onChange={(e) => setPricing({ ...pricing, pricePerNight: Number(e.target.value) })}
                    className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-gray-300 text-sm font-bold text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#FF385C]"
                  />
                </div>
                {currency === 'INR' && (
                  <p className="text-[11px] text-gray-500 mt-1">
                    Approx. {formatINR(Math.round(pricing.pricePerNight * (exchangeRate || 86.5)))} in INR.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Cleaning Fee (Optional)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 font-bold text-sm">$</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={pricing.cleaningFee}
                    onChange={(e) => setPricing({ ...pricing, cleaningFee: Number(e.target.value) })}
                    className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-gray-300 text-sm font-bold text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#FF385C]"
                  />
                </div>
              </div>

              {/* Host Net Earnings Breakdown Card */}
              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl space-y-2 text-xs">
                <div className="flex items-center justify-between font-bold text-emerald-950">
                  <span>Host Payout Estimate (86% Net)</span>
                  <span>~${Math.round(pricing.pricePerNight * 0.86)} / night</span>
                </div>
                <p className="text-[11px] text-emerald-800 leading-relaxed">
                  Based on standard 14% platform service fee. Payouts are transferred automatically via Stripe upon guest check-in.
                </p>
              </div>
            </div>

            <div className="pt-6 border-t border-gray-100 flex items-center justify-between">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center space-x-1.5 text-xs font-bold text-gray-600 hover:text-gray-900 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <Button variant="primary" size="md" onClick={handleNext}>
                <span>Next: Host Contact Info</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* =========================================================================
            STEP 10: Host Contact Information
        ========================================================================== */}
        {step === 10 && (
          <div className="bg-white rounded-3xl p-8 border border-gray-200 shadow-md space-y-6 animate-in fade-in duration-200">
            <div>
              <span className="text-xs font-bold text-[#FF385C] uppercase tracking-wider">Step 10 of 12</span>
              <h2 className="text-2xl font-black text-gray-950 mt-1">Host contact information</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Confirmed guests will use these details to coordinate check-in and reach you during their stay.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Host Full Name <span className="text-[#FF385C]">*</span>
                </label>
                <input
                  type="text"
                  value={contactInfo.fullName}
                  onChange={(e) => setContactInfo({ ...contactInfo, fullName: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#FF385C]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Primary Phone Number <span className="text-[#FF385C]">*</span>
                  </label>
                  <input
                    type="tel"
                    value={contactInfo.phone}
                    onChange={(e) => setContactInfo({ ...contactInfo, phone: e.target.value })}
                    placeholder="+1 (555) 000-0000"
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#FF385C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Contact Email <span className="text-[#FF385C]">*</span>
                  </label>
                  <input
                    type="email"
                    value={contactInfo.email}
                    onChange={(e) => setContactInfo({ ...contactInfo, email: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#FF385C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  About You & Hosting Story (Optional)
                </label>
                <textarea
                  rows={3}
                  value={contactInfo.hostStory}
                  onChange={(e) => setContactInfo({ ...contactInfo, hostStory: e.target.value })}
                  placeholder="Share a short greeting, what you enjoy about hosting, or tips for guests visiting your area..."
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#FF385C]"
                />
              </div>
            </div>

            <div className="pt-6 border-t border-gray-100 flex items-center justify-between">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center space-x-1.5 text-xs font-bold text-gray-600 hover:text-gray-900 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <Button variant="primary" size="md" onClick={handleNext}>
                <span>Next: Review All Details</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* =========================================================================
            STEP 11: Review All Information
        ========================================================================== */}
        {step === 11 && (
          <div className="bg-white rounded-3xl p-8 border border-gray-200 shadow-md space-y-6 animate-in fade-in duration-200">
            <div>
              <span className="text-xs font-bold text-[#FF385C] uppercase tracking-wider">Step 11 of 12</span>
              <h2 className="text-2xl font-black text-gray-950 mt-1">Review your property details</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Double-check your accommodation summary before publishing live to StayFinder.
              </p>
            </div>

            {/* Summary Card */}
            <div className="border border-gray-200 rounded-2xl overflow-hidden divide-y divide-gray-100 text-xs">
              {/* Photo & Title Banner */}
              <div className="p-4 bg-gray-50 flex items-start justify-between">
                <div className="flex items-start space-x-4">
                  {images[0] ? (
                    <img src={images[0]} alt="Property" className="w-24 h-20 rounded-xl object-cover shrink-0 border border-gray-200 shadow-xs" />
                  ) : (
                    <div className="w-24 h-20 rounded-xl bg-gray-200 flex items-center justify-center text-gray-400">
                      <Camera className="w-6 h-6" />
                    </div>
                  )}
                  <div className="space-y-1">
                    <span className="px-2 py-0.5 rounded-md bg-[#FF385C]/10 text-[#FF385C] font-bold text-[10px] uppercase">
                      {propertyType}
                    </span>
                    <h4 className="font-bold text-sm text-gray-950">{title}</h4>
                    <p className="text-gray-500">{location.address}, {location.city}, {location.country}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(6)}
                  className="text-xs text-[#FF385C] font-bold hover:underline cursor-pointer shrink-0"
                >
                  Edit Photos
                </button>
              </div>

              {images.length > 1 && (
                <div className="p-3 bg-gray-50/70 border-t border-gray-100 flex items-center space-x-2 overflow-x-auto">
                  <span className="text-[10px] font-bold text-gray-400 uppercase shrink-0">Gallery ({images.length}):</span>
                  {images.map((img, i) => (
                    <div key={i} className="relative w-12 h-10 rounded-lg overflow-hidden shrink-0 border border-gray-200">
                      <img src={img} alt={`Gallery ${i + 1}`} className="w-full h-full object-cover" />
                      {i === 0 && (
                        <span className="absolute bottom-0 inset-x-0 bg-black/75 text-[8px] text-center text-white font-bold leading-tight">Cover</span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Specs */}
              <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-gray-700">
                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Guests</span>
                  <p className="font-bold text-gray-950 mt-0.5">{capacity.maxGuests} max</p>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Bedrooms</span>
                  <p className="font-bold text-gray-950 mt-0.5">{capacity.bedrooms} bedroom(s)</p>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Beds / Baths</span>
                  <p className="font-bold text-gray-950 mt-0.5">{capacity.beds} beds · {capacity.bathrooms} baths</p>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Nightly Price</span>
                  <p className="font-bold text-emerald-700 mt-0.5">${pricing.pricePerNight} / night</p>
                </div>
              </div>

              {/* Amenities */}
              <div className="p-4 space-y-1.5">
                <span className="text-[10px] text-gray-400 font-bold uppercase">Selected Amenities ({amenities.length})</span>
                <div className="flex flex-wrap gap-1.5">
                  {amenities.map((a) => (
                    <span key={a} className="px-2 py-0.5 rounded-lg bg-gray-100 text-gray-800 text-[11px] font-medium">
                      {a}
                    </span>
                  ))}
                </div>
              </div>

              {/* Host Contact */}
              <div className="p-4 flex items-center justify-between text-gray-700">
                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase">Host Contact</span>
                  <p className="font-bold text-gray-950 mt-0.5">{contactInfo.fullName} ({contactInfo.phone})</p>
                  <p className="text-gray-500">{contactInfo.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(10)}
                  className="text-xs text-[#FF385C] font-bold hover:underline cursor-pointer"
                >
                  Edit
                </button>
              </div>
            </div>

            <div className="pt-6 border-t border-gray-100 flex items-center justify-between">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center space-x-1.5 text-xs font-bold text-gray-600 hover:text-gray-900 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <Button variant="primary" size="md" onClick={handleNext}>
                <span>Next: Final Confirmation</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* =========================================================================
            STEP 12: Publish Listing & Activate Host Account
        ========================================================================== */}
        {step === 12 && (
          <div className="bg-white rounded-3xl p-8 border border-gray-200 shadow-md space-y-6 animate-in fade-in duration-200">
            <div>
              <span className="text-xs font-bold text-[#FF385C] uppercase tracking-wider">Step 12 of 12</span>
              <h2 className="text-2xl font-black text-gray-950 mt-1">Ready to publish your listing</h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Confirm your agreement to StayFinder hosting guidelines and standards to activate your host account.
              </p>
            </div>

            <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-3 text-xs text-gray-700">
              <div className="flex items-start space-x-3">
                <input
                  type="checkbox"
                  id="agree-terms"
                  checked={agreedToTerms}
                  onChange={(e) => setAgreedToTerms(e.target.checked)}
                  className="mt-0.5 w-4 h-4 text-[#FF385C] rounded-sm focus:ring-[#FF385C] cursor-pointer"
                />
                <label htmlFor="agree-terms" className="cursor-pointer leading-relaxed">
                  <span className="font-bold text-gray-950">Hosting Standards Agreement:</span> I confirm that all submitted accommodation details, photographs, and contact numbers are accurate, and I agree to welcome StayFinder travelers in accordance with our hosting guidelines.
                </label>
              </div>
            </div>

            <div className="pt-6 border-t border-gray-100 flex items-center justify-between">
              <button
                type="button"
                onClick={handleBack}
                disabled={submitting}
                className="inline-flex items-center space-x-1.5 text-xs font-bold text-gray-600 hover:text-gray-900 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Review</span>
              </button>

              <Button
                variant="primary"
                size="lg"
                isLoading={submitting}
                disabled={!agreedToTerms}
                onClick={handleSubmitApplication}
                className="px-8 shadow-md shadow-rose-200"
              >
                Complete Onboarding &amp; Publish Listing
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
