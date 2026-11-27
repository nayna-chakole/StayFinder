/**
 * ListingForm Component
 * Airbnb-inspired multi-step listing wizard for creating and editing StayFinder properties.
 * Features:
 * - 5 clear guided steps with step indicator & validation per step
 * - Interactive photo manager with live thumbnail previews, remove actions, and presets
 * - Lucide amenity icons
 * - Live price & net payout estimate calculator
 * - Step-by-step navigation with direct jump support in edit mode
 */

import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Input from '../common/Input.jsx';
import Button from '../common/Button.jsx';
import ErrorMessage from '../common/ErrorMessage.jsx';
import { CATEGORIES } from '../listings/CategoryBar.jsx';
import { useCurrency } from '../../context/CurrencyContext.jsx';
import hostService from '../../services/host.service.js';
import formatCurrency, { formatINR } from '../../utils/formatCurrency.js';
import {
  MapPin,
  DollarSign,
  Users,
  Image as ImageIcon,
  CheckSquare,
  Sparkles,
  Bed,
  Bath,
  ArrowRight,
  ArrowLeft,
  Trash2,
  Plus,
  Eye,
  Check,
  Building,
  Wifi,
  Waves,
  UtensilsCrossed,
  Wind,
  Tv,
  Car,
  Flame,
  Dumbbell,
  Laptop,
  WashingMachine,
  Sun,
  Palmtree,
  Snowflake,
  ShieldCheck,
  Info,
  Calendar,
  Upload,
  Loader2,
} from 'lucide-react';

const AMENITIES_CATALOG = [
  { name: 'Wifi', icon: Wifi },
  { name: 'Kitchen', icon: UtensilsCrossed },
  { name: 'Free parking on premises', icon: Car },
  { name: 'Pool', icon: Waves },
  { name: 'Air conditioning', icon: Wind },
  { name: 'Dedicated workspace', icon: Laptop },
  { name: 'TV', icon: Tv },
  { name: 'Washer', icon: WashingMachine },
  { name: 'Hot tub', icon: Bath },
  { name: 'Patio or balcony', icon: Sun },
  { name: 'BBQ grill', icon: Flame },
  { name: 'Beach access', icon: Palmtree },
  { name: 'Ski-in / ski-out', icon: Snowflake },
  { name: 'Security cameras', icon: ShieldCheck },
  { name: 'Fireplace', icon: Flame },
  { name: 'Gym', icon: Dumbbell },
];

const PRESET_COORDINATES = [
  { label: 'Aspen, Colorado', lat: 39.1911, lng: -106.8175, city: 'Aspen', state: 'Colorado', country: 'United States' },
  { label: 'Malibu, California', lat: 34.0259, lng: -118.7798, city: 'Malibu', state: 'California', country: 'United States' },
  { label: 'Maui, Hawaii', lat: 20.7984, lng: -156.3319, city: 'Maui', state: 'Hawaii', country: 'United States' },
  { label: 'Zermatt, Switzerland', lat: 45.9765, lng: 7.7491, city: 'Zermatt', state: 'Valais', country: 'Switzerland' },
  { label: 'Kyoto, Japan', lat: 35.0116, lng: 135.7681, city: 'Kyoto', state: 'Kansai', country: 'Japan' },
  { label: 'Goa, India', lat: 15.2993, lng: 74.1240, city: 'Goa', state: 'Goa', country: 'India' },
];

const STEPS = [
  { id: 1, title: 'Basics & Category', desc: 'Title, category, description' },
  { id: 2, title: 'Location', desc: 'Address & coordinates' },
  { id: 3, title: 'Spaces & Pricing', desc: 'Rates & capacity' },
  { id: 4, title: 'Photos', desc: 'Property gallery' },
  { id: 5, title: 'Amenities & Review', desc: 'Features & publish' },
];

export default function ListingForm({
  initialData = {},
  onSubmit,
  isLoading = false,
  isEdit = false,
}) {
  const navigate = useNavigate();
  const { currency, convertPrice, exchangeRate } = useCurrency();

  const [currentStep, setCurrentStep] = useState(1);

  // Field states
  const [title, setTitle] = useState(initialData.title || '');
  const [description, setDescription] = useState(initialData.description || '');
  const [category, setCategory] = useState(initialData.category || 'apartment');

  const [address, setAddress] = useState(initialData.location?.address || '');
  const [city, setCity] = useState(initialData.location?.city || '');
  const [state, setState] = useState(initialData.location?.state || '');
  const [country, setCountry] = useState(initialData.location?.country || '');
  const [postalCode, setPostalCode] = useState(initialData.location?.postalCode || '');

  const [lat, setLat] = useState(initialData.coordinates?.lat || 39.1911);
  const [lng, setLng] = useState(initialData.coordinates?.lng || -106.8175);

  const [pricePerNight, setPricePerNight] = useState(initialData.pricePerNight || 150);
  const [cleaningFee, setCleaningFee] = useState(initialData.cleaningFee ?? 65);
  const [maxGuests, setMaxGuests] = useState(initialData.maxGuests || 4);
  const [bedrooms, setBedrooms] = useState(initialData.bedrooms ?? 2);
  const [beds, setBeds] = useState(initialData.beds || 2);
  const [bathrooms, setBathrooms] = useState(initialData.bathrooms || 1.5);

  const initialImagesList =
    initialData.images && initialData.images.length > 0
      ? initialData.images
      : [
          'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80',
          'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80',
          'https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1200&q=80',
        ];

  const [images, setImages] = useState(initialImagesList);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const fileInputRef = useRef(null);

  const [amenities, setAmenities] = useState(
    initialData.amenities || ['Wifi', 'Kitchen', 'Free parking on premises', 'Air conditioning']
  );
  const [errors, setErrors] = useState([]);

  // Calculate host net payout (~86% after 14% platform service fee)
  const nightlyNumeric = Number(pricePerNight) || 0;
  const estimatedPlatformFee = Math.round(nightlyNumeric * 0.14);
  const estimatedHostPayout = Math.max(0, nightlyNumeric - estimatedPlatformFee);

  const handleToggleAmenity = (item) => {
    if (amenities.includes(item)) {
      setAmenities(amenities.filter((a) => a !== item));
    } else {
      setAmenities([...amenities, item]);
    }
  };

  const handleApplyPreset = (preset) => {
    setCity(preset.city);
    setState(preset.state || '');
    setCountry(preset.country);
    setLat(preset.lat);
    setLng(preset.lng);
  };

  const hasForbiddenSvgPattern = (str) =>
    /\.svg($|[?#&])/i.test(str) ||
    /image\/svg/i.test(str) ||
    /<svg/i.test(str) ||
    /svg\+xml/i.test(str);

  const handleDeviceFiles = async (fileList) => {
    const selectedFiles = Array.from(fileList || []);
    if (selectedFiles.length === 0) return;

    setErrors([]);
    const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const allowedExts = ['.jpg', '.jpeg', '.png', '.webp'];
    const maxFileSize = 10 * 1024 * 1024;
    const validFiles = [];
    const rejectedErrors = [];

    for (const file of selectedFiles) {
      const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));
      const mimeOk = allowedMimeTypes.includes(file.type.toLowerCase());
      const extOk = allowedExts.includes(ext);

      if (!mimeOk && !extOk) {
        rejectedErrors.push(`"${file.name}" is not a supported image format (JPEG, PNG, or WebP only).`);
        continue;
      }
      if (file.size > maxFileSize) {
        rejectedErrors.push(`"${file.name}" exceeds the 10MB file size limit.`);
        continue;
      }
      validFiles.push(file);
    }

    if (rejectedErrors.length > 0 && validFiles.length === 0) {
      setErrors(rejectedErrors);
      if (fileInputRef.current) fileInputRef.current.value = '';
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
        if (rejectedErrors.length > 0) {
          setErrors(rejectedErrors);
        }
      } else {
        throw new Error('Upload succeeded but server did not return image URLs.');
      }
    } catch (err) {
      setErrors([err.message || 'Failed to upload photographs. Please try again.']);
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

  const handleRemoveImage = (indexToRemove) => {
    setImages(images.filter((_, idx) => idx !== indexToRemove));
  };

  const validateStep = (stepNumber) => {
    const stepErrors = [];

    if (stepNumber === 1) {
      if (!title.trim() || title.trim().length < 5) {
        stepErrors.push('Property title must be at least 5 characters long');
      } else if (title.trim().length > 100) {
        stepErrors.push('Property title cannot exceed 100 characters');
      }
      if (!description.trim() || description.trim().length < 20) {
        stepErrors.push('Property description must be at least 20 characters long');
      } else if (description.trim().length > 3000) {
        stepErrors.push('Property description cannot exceed 3000 characters');
      }
    } else if (stepNumber === 2) {
      if (!address.trim()) stepErrors.push('Street address is required');
      if (!city.trim()) stepErrors.push('City is required');
      if (!country.trim()) stepErrors.push('Country is required');
      if (lat === '' || isNaN(Number(lat)) || Number(lat) < -90 || Number(lat) > 90) {
        stepErrors.push('Latitude must be between -90 and 90');
      }
      if (lng === '' || isNaN(Number(lng)) || Number(lng) < -180 || Number(lng) > 180) {
        stepErrors.push('Longitude must be between -180 and 180');
      }
    } else if (stepNumber === 3) {
      if (isNaN(Number(pricePerNight)) || Number(pricePerNight) < 1) {
        stepErrors.push('Price per night must be at least $1');
      }
      if (cleaningFee !== '' && (isNaN(Number(cleaningFee)) || Number(cleaningFee) < 0)) {
        stepErrors.push('Cleaning fee must be $0 or greater');
      }
      if (isNaN(Number(maxGuests)) || Number(maxGuests) < 1 || Number(maxGuests) > 50) {
        stepErrors.push('Maximum guest capacity must be between 1 and 50');
      }
      if (bedrooms !== '' && (isNaN(Number(bedrooms)) || Number(bedrooms) < 0)) {
        stepErrors.push('Bedrooms must be 0 or greater');
      }
      if (isNaN(Number(beds)) || Number(beds) < 1) {
        stepErrors.push('Beds must be at least 1');
      }
      if (isNaN(Number(bathrooms)) || Number(bathrooms) < 0.5) {
        stepErrors.push('Bathrooms must be at least 0.5');
      }
    } else if (stepNumber === 4) {
      if (isUploadingPhotos) {
        stepErrors.push('Please wait for your selected photos to finish uploading');
      }
      if (images.length === 0) {
        stepErrors.push('Please provide at least one valid property photo');
      }
      const hasSvg = images.some((img) => hasForbiddenSvgPattern(img));
      if (hasSvg) {
        stepErrors.push('SVG images are not permitted. Only valid JPEG, PNG, or WebP images are allowed.');
      }
    }

    return stepErrors;
  };

  const handleNext = () => {
    setErrors([]);
    const stepErrors = validateStep(currentStep);
    if (stepErrors.length > 0) {
      setErrors(stepErrors);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (currentStep < 5) {
      setCurrentStep(currentStep + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBack = () => {
    setErrors([]);
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleStepClick = (stepId) => {
    // In edit mode allow jumping directly, or validate current before jumping forward
    if (isEdit || stepId <= currentStep) {
      setErrors([]);
      setCurrentStep(stepId);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      const stepErrors = validateStep(currentStep);
      if (stepErrors.length > 0) {
        setErrors(stepErrors);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setCurrentStep(stepId);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isLoading || isUploadingPhotos) return;
    setErrors([]);

    // Full validation across steps 1..4
    const allErrors = [];
    let firstFailingStep = null;
    for (let s = 1; s <= 4; s++) {
      const stepErrs = validateStep(s);
      if (stepErrs.length > 0) {
        if (firstFailingStep === null) firstFailingStep = s;
        allErrors.push(...stepErrs);
      }
    }

    if (allErrors.length > 0) {
      setErrors(allErrors);
      if (firstFailingStep !== null) {
        setCurrentStep(firstFailingStep);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      category: (category || 'apartment').trim().toLowerCase(),
      location: {
        address: address.trim(),
        city: city.trim(),
        state: state.trim(),
        country: country.trim(),
        postalCode: postalCode.trim(),
      },
      coordinates: {
        lat: Number(lat),
        lng: Number(lng),
      },
      pricePerNight: Number(pricePerNight),
      cleaningFee: Math.max(0, Number(cleaningFee) || 0),
      maxGuests: Number(maxGuests),
      bedrooms: Math.max(0, Number(bedrooms) || 0),
      beds: Math.max(1, Number(beds) || 1),
      bathrooms: Math.max(0.5, Number(bathrooms) || 1),
      images: images.filter(Boolean),
      amenities,
    };

    onSubmit(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-3xl mx-auto">
      {/* Step Stepper Header */}
      <div className="bg-white rounded-3xl p-4 sm:p-6 border border-gray-200/80 shadow-xs">
        <div className="flex items-center justify-between text-xs font-bold text-gray-500 mb-4 px-1">
          <span>Step {currentStep} of {STEPS.length}</span>
          <span className="text-[#FF385C] font-semibold">{STEPS[currentStep - 1]?.title}</span>
        </div>

        {/* Stepper Tabs */}
        <div className="grid grid-cols-5 gap-2">
          {STEPS.map((s) => {
            const isCompleted = s.id < currentStep;
            const isCurrent = s.id === currentStep;

            return (
              <button
                key={s.id}
                type="button"
                onClick={() => handleStepClick(s.id)}
                className={`flex flex-col items-center py-2 px-1 rounded-xl transition cursor-pointer text-center ${
                  isCurrent
                    ? 'bg-rose-50 text-[#FF385C] font-bold'
                    : isCompleted
                    ? 'text-gray-900 hover:bg-gray-50'
                    : 'text-gray-400 hover:text-gray-600'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold mb-1 transition ${
                    isCurrent
                      ? 'bg-[#FF385C] text-white'
                      : isCompleted
                      ? 'bg-emerald-600 text-white'
                      : 'bg-gray-100 text-gray-400'
                  }`}
                >
                  {isCompleted ? <Check className="w-3.5 h-3.5" /> : s.id}
                </div>
                <span className="hidden sm:inline text-[11px] truncate max-w-full">
                  {s.title.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {errors.length > 0 && (
        <ErrorMessage
          title="Please review the following requirements"
          errors={errors}
        />
      )}

      {/* STEP 1: Basics & Category */}
      {currentStep === 1 && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-xs space-y-6 animate-in fade-in duration-150">
          <div className="border-b border-gray-100 pb-4">
            <h3 className="text-xl font-bold text-gray-950">1. Basic Property Details</h3>
            <p className="text-xs text-gray-500 mt-1">
              Start with a memorable title and choose the category that best describes your accommodation.
            </p>
          </div>

          <div>
            <Input
              label="Property Headline / Title"
              name="title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Modern Alpine Chalet with Panoramic Mountain Views"
              helperText="Give your stay a distinctive, authentic title (5–100 characters)"
            />
            <div className="flex justify-end text-[11px] text-gray-400 mt-1">
              <span>{title.length}/100 characters</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-2">
              Property Category <span className="text-[#FF385C]">*</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {CATEGORIES.filter((c) => c.id).map((c) => {
                const isSelected = category === c.id;
                const CategoryIcon = c.icon;
                const isIconComponent =
                  typeof CategoryIcon === 'function' ||
                  (typeof CategoryIcon === 'object' && CategoryIcon !== null);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'border-[#FF385C] bg-rose-50/60 ring-2 ring-[#FF385C]/20'
                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <span className="text-base">
                      {isIconComponent ? (
                        <CategoryIcon
                          className={`w-5 h-5 ${
                            isSelected ? 'text-[#FF385C]' : 'text-gray-600'
                          }`}
                        />
                      ) : (
                        CategoryIcon || '🏠'
                      )}
                    </span>
                    <span className="text-xs font-bold text-gray-900 mt-1.5">{c.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-gray-700">
                Full Description <span className="text-[#FF385C]">*</span>
              </label>
              <span className="text-[11px] text-gray-400">{description.length} characters (min 20)</span>
            </div>
            <textarea
              rows={5}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the atmosphere, scenic views, interior layout, and unique host amenities..."
              className="w-full rounded-2xl border border-gray-300 py-3 px-4 text-sm text-gray-900 bg-white focus:outline-hidden focus:ring-2 focus:ring-[#FF385C]/30 focus:border-[#FF385C]"
            />
          </div>
        </div>
      )}

      {/* STEP 2: Location & Coordinates */}
      {currentStep === 2 && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-xs space-y-6 animate-in fade-in duration-150">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <div>
              <h3 className="text-xl font-bold text-gray-950">2. Location & Geographic Coordinates</h3>
              <p className="text-xs text-gray-500 mt-1">
                Pinpoint your property so guests can explore local attractions on the interactive map.
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-rose-50 text-[#FF385C] flex items-center justify-center flex-shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
          </div>

          {/* Location Presets */}
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-gray-500 block mb-2">
              Quick Fill Location Presets:
            </span>
            <div className="flex flex-wrap gap-2">
              {PRESET_COORDINATES.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => handleApplyPreset(p)}
                  className="px-3.5 py-1.5 rounded-full border border-gray-200 hover:border-gray-400 bg-gray-50 hover:bg-gray-100 text-xs font-semibold text-gray-700 transition cursor-pointer"
                >
                  + {p.label}
                </button>
              ))}
            </div>
          </div>

          <Input
            label="Street Address"
            name="address"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="e.g. 742 Evergreen Terrace"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="City"
              name="city"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Aspen"
            />
            <Input
              label="State / Province"
              name="state"
              value={state}
              onChange={(e) => setState(e.target.value)}
              placeholder="e.g. Colorado"
            />
            <Input
              label="Country"
              name="country"
              required
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="e.g. United States"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Postal / Zip Code"
              name="postalCode"
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
              placeholder="e.g. 81611"
            />
            <Input
              label="Latitude (-90 to 90)"
              type="number"
              step="any"
              required
              value={lat}
              onChange={(e) => setLat(e.target.value)}
            />
            <Input
              label="Longitude (-180 to 180)"
              type="number"
              step="any"
              required
              value={lng}
              onChange={(e) => setLng(e.target.value)}
            />
          </div>
        </div>
      )}

      {/* STEP 3: Spaces & Pricing */}
      {currentStep === 3 && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-xs space-y-6 animate-in fade-in duration-150">
          <div className="border-b border-gray-100 pb-4">
            <h3 className="text-xl font-bold text-gray-950">3. Spaces & Pricing</h3>
            <p className="text-xs text-gray-500 mt-1">
              Set your nightly rate, standard cleaning fee, and maximum guest allowances.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Input
              label="Base Price per Night ($ USD)"
              type="number"
              min="1"
              required
              icon={DollarSign}
              value={pricePerNight}
              onChange={(e) => setPricePerNight(e.target.value)}
              helperText="Guest standard nightly charge"
            />

            <Input
              label="Standard Cleaning Fee ($ USD)"
              type="number"
              min="0"
              icon={DollarSign}
              value={cleaningFee}
              onChange={(e) => setCleaningFee(e.target.value)}
              helperText="One-time cleaning fee per reservation"
            />
          </div>

          {/* Live Payout Calculator Card */}
          <div className="bg-gradient-to-br from-gray-900 to-gray-800 text-white rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-gray-300">
              <span className="flex items-center space-x-1.5">
                <DollarSign className="w-4 h-4 text-emerald-400" />
                <span>Estimated Host Payout Calculator</span>
              </span>
              <span className="text-emerald-400 font-semibold">86% Net Payout</span>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2 text-center border-t border-gray-700/60">
              <div>
                <p className="text-[11px] text-gray-400">Nightly Price</p>
                <p className="text-lg font-bold text-white mt-0.5">
                  ${nightlyNumeric}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-gray-400">Platform/Fee (14%)</p>
                <p className="text-lg font-bold text-rose-300 mt-0.5">
                  -${estimatedPlatformFee}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-gray-400">You Receive / Night</p>
                <p className="text-lg font-black text-emerald-400 mt-0.5">
                  ${estimatedHostPayout}
                </p>
              </div>
            </div>

            {currency === 'INR' && (
              <p className="text-[11px] text-gray-400 text-right pt-1">
                Approx. {formatINR(Math.round(estimatedHostPayout * (exchangeRate || 86.5)))} / night
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
            <Input
              label="Max Guests"
              type="number"
              min="1"
              max="50"
              required
              icon={Users}
              value={maxGuests}
              onChange={(e) => setMaxGuests(e.target.value)}
            />
            <Input
              label="Bedrooms"
              type="number"
              min="0"
              icon={Building}
              value={bedrooms}
              onChange={(e) => setBedrooms(e.target.value)}
            />
            <Input
              label="Beds"
              type="number"
              min="1"
              icon={Bed}
              value={beds}
              onChange={(e) => setBeds(e.target.value)}
            />
            <Input
              label="Bathrooms"
              type="number"
              min="0.5"
              step="0.5"
              icon={Bath}
              value={bathrooms}
              onChange={(e) => setBathrooms(e.target.value)}
            />
          </div>
        </div>
      )}

      {/* STEP 4: Photography Gallery */}
      {currentStep === 4 && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-xs space-y-6 animate-in fade-in duration-150">
          <div className="border-b border-gray-100 pb-4">
            <h3 className="text-xl font-bold text-gray-950">4. Property Photography</h3>
            <p className="text-xs text-gray-500 mt-1">
              High-quality photography is the #1 decision factor for travelers. Upload at least one photo from your computer.
            </p>
          </div>

          {/* Upload from Computer Dropzone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`relative p-6 border-2 border-dashed rounded-2xl text-center space-y-3 transition cursor-pointer select-none ${
              isDraggingOver
                ? 'border-[#FF385C] bg-rose-50/50'
                : 'border-gray-300 hover:border-[#FF385C] bg-gray-50/60 hover:bg-rose-50/20'
            } ${isUploadingPhotos ? 'pointer-events-none opacity-80' : ''}`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              disabled={isUploadingPhotos}
              aria-label="Upload property photos from computer"
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  handleDeviceFiles(e.target.files);
                }
              }}
            />
            <div className="w-11 h-11 mx-auto rounded-2xl bg-rose-50 flex items-center justify-center text-[#FF385C]">
              {isUploadingPhotos ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Upload className="w-5 h-5" />
              )}
            </div>
            <div>
              <p className="text-xs font-bold text-gray-900">
                {isUploadingPhotos
                  ? `Uploading photographs... ${uploadProgress > 0 ? `${uploadProgress}%` : ''}`
                  : 'Upload photos from your computer'}
              </p>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Drag and drop JPEG, PNG, or WebP files here, or click to browse (max 10MB each)
              </p>
            </div>
          </div>

          {/* Gallery Preview Grid */}
          <div>
            <div className="flex items-center justify-between mb-3 text-xs font-bold text-gray-700">
              <span>Photo Gallery ({images.length} photos added)</span>
              {images.length > 0 && <span className="text-gray-400">First photo is cover image</span>}
            </div>

            {images.length === 0 ? (
              <div className="p-8 border-2 border-dashed border-gray-200 rounded-2xl text-center text-xs text-gray-500 space-y-2">
                <ImageIcon className="w-8 h-8 mx-auto text-gray-300" />
                <p>No photos added yet. Upload photos from your computer above.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {images.map((img, idx) => (
                  <div
                    key={`${img}-${idx}`}
                    className="relative group rounded-2xl overflow-hidden border border-gray-200 aspect-video bg-gray-100"
                  >
                    <img
                      src={img}
                      alt={`Property photo ${idx + 1}`}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.target.src =
                          'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=400&q=80';
                      }}
                    />
                    {idx === 0 && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/75 text-white text-[10px] font-bold">
                        Cover Photo
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(idx)}
                      className="absolute top-2 right-2 p-1.5 rounded-full bg-black/60 text-white hover:bg-rose-600 transition cursor-pointer"
                      title="Remove image"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEP 5: Amenities & Review */}
      {currentStep === 5 && (
        <div className="space-y-6 animate-in fade-in duration-150">
          {/* Amenities Selector */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-xs space-y-5">
            <div className="border-b border-gray-100 pb-4">
              <h3 className="text-xl font-bold text-gray-950">5. Property Amenities</h3>
              <p className="text-xs text-gray-500 mt-1">
                Select all features and conveniences available to travelers during their stay.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {AMENITIES_CATALOG.map((item) => {
                const isChecked = amenities.includes(item.name);
                const Icon = item.icon;

                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => handleToggleAmenity(item.name)}
                    className={`flex items-center space-x-3 p-3 rounded-2xl border cursor-pointer transition text-left ${
                      isChecked
                        ? 'border-[#FF385C] bg-rose-50/60 ring-2 ring-[#FF385C]/20 text-gray-950'
                        : 'border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0 ${
                        isChecked ? 'bg-[#FF385C] text-white' : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-semibold leading-tight">{item.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Review Summary Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-200 shadow-xs space-y-4">
            <h4 className="text-sm font-bold uppercase tracking-wider text-gray-500">
              Listing Summary Preview
            </h4>

            <div className="flex flex-col sm:flex-row sm:items-center space-y-4 sm:space-y-0 sm:space-x-5 p-4 rounded-2xl bg-gray-50 border border-gray-100">
              {images[0] ? (
                <img
                  src={images[0]}
                  alt="Cover preview"
                  className="w-full sm:w-28 h-24 rounded-xl object-cover flex-shrink-0 bg-gray-200"
                />
              ) : (
                <div className="w-28 h-24 rounded-xl bg-gray-200 flex items-center justify-center text-gray-400">
                  <ImageIcon className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <span className="inline-block px-2 py-0.5 rounded-md bg-gray-200 text-gray-800 text-[10px] font-bold uppercase">
                  {category}
                </span>
                <h5 className="font-bold text-gray-950 text-sm truncate">{title || 'Untitled Listing'}</h5>
                <p className="text-xs text-gray-500">
                  {city || 'City'}, {country || 'Country'} · Up to {maxGuests} guests · {bedrooms} bed / {bathrooms} bath
                </p>
                <p className="text-xs font-bold text-gray-950">
                  ${pricePerNight} <span className="font-normal text-gray-500">/ night</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Buttons Footer */}
      <div className="flex items-center justify-between pt-4 border-t border-gray-200">
        <div>
          {currentStep > 1 ? (
            <Button
              type="button"
              variant="outline"
              size="md"
              icon={ArrowLeft}
              onClick={handleBack}
            >
              Back
            </Button>
          ) : (
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-5 py-2.5 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>

        <div className="flex items-center space-x-3">
          {currentStep < 5 ? (
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={handleNext}
              className="px-6"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          ) : (
            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isLoading}
              className="px-8 font-bold shadow-md shadow-rose-200 cursor-pointer"
            >
              {isEdit ? 'Save Changes' : 'Publish Accommodation'}
            </Button>
          )}

          {isEdit && currentStep < 5 && (
            <Button
              type="submit"
              variant="secondary"
              size="md"
              isLoading={isLoading}
              className="text-xs"
            >
              Quick Save
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
