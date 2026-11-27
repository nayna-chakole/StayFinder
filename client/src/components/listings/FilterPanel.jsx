/**
 * FilterPanel Component
 * Modal drawer for refined price ranges, guest capacity, advanced amenity filters, and sorting
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  SlidersHorizontal,
  Check,
  Wifi,
  Waves,
  Wind,
  UtensilsCrossed,
  Car,
  Briefcase,
  Tv,
  Shirt,
  Flame,
  Sun,
  Mountain,
} from 'lucide-react';
import Button from '../common/Button.jsx';
import { useCurrency } from '../../context/CurrencyContext.jsx';

export const AMENITY_OPTIONS = [
  { id: 'Wifi', label: 'Wi-Fi', icon: Wifi },
  { id: 'Pool', label: 'Pool', icon: Waves },
  { id: 'Air conditioning', label: 'Air Conditioning', icon: Wind },
  { id: 'Kitchen', label: 'Kitchen', icon: UtensilsCrossed },
  { id: 'Free parking on premises', label: 'Free Parking', icon: Car },
  { id: 'Dedicated workspace', label: 'Dedicated Workspace', icon: Briefcase },
  { id: 'TV', label: 'TV', icon: Tv },
  { id: 'Washer', label: 'Washer', icon: Shirt },
  { id: 'Hot tub', label: 'Hot Tub', icon: Flame },
  { id: 'BBQ grill', label: 'BBQ Grill', icon: UtensilsCrossed },
  { id: 'Beach access', label: 'Beach Access', icon: Waves },
  { id: 'Patio or balcony', label: 'Patio / Balcony', icon: Sun },
  { id: 'Ski-in / ski-out', label: 'Ski-in / Ski-out', icon: Mountain },
];

const parseInitialAmenities = (amenitiesProp) => {
  if (Array.isArray(amenitiesProp)) return amenitiesProp;
  if (typeof amenitiesProp === 'string' && amenitiesProp.trim()) {
    return amenitiesProp
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
};

export const PROPERTY_TYPES = [
  { id: '', label: 'Any Property Type' },
  { id: 'apartment', label: 'Apartment & Loft' },
  { id: 'villa', label: 'Villa & Mansion' },
  { id: 'cabin', label: 'Cabin & Chalet' },
  { id: 'beachfront', label: 'Beachfront' },
  { id: 'mountains', label: 'Mountain Lodge' },
  { id: 'heritage', label: 'Historic & Heritage' },
  { id: 'countryside', label: 'Countryside Cottage' },
  { id: 'unique', label: 'Unique Sanctuary' },
];

export default function FilterPanel({
  isOpen,
  onClose,
  initialFilters = {},
  onApply,
}) {
  const { currencySymbol } = useCurrency();
  const [minPrice, setMinPrice] = useState(initialFilters.minPrice || '');
  const [maxPrice, setMaxPrice] = useState(initialFilters.maxPrice || '');
  const [guests, setGuests] = useState(initialFilters.guests || '');
  const [category, setCategory] = useState(initialFilters.category || '');
  const [sort, setSort] = useState(initialFilters.sort || '');
  const [selectedAmenities, setSelectedAmenities] = useState(() =>
    parseInitialAmenities(initialFilters.amenities)
  );

  // Sync state whenever filter panel is opened or initialFilters change
  useEffect(() => {
    if (isOpen) {
      setMinPrice(initialFilters.minPrice || '');
      setMaxPrice(initialFilters.maxPrice || '');
      setGuests(initialFilters.guests || '');
      setCategory(initialFilters.category || '');
      setSort(initialFilters.sort || '');
      setSelectedAmenities(parseInitialAmenities(initialFilters.amenities));
    }
  }, [
    isOpen,
    initialFilters.minPrice,
    initialFilters.maxPrice,
    initialFilters.guests,
    initialFilters.category,
    initialFilters.sort,
    initialFilters.amenities,
  ]);

  if (!isOpen) return null;

  const toggleAmenity = (amenityId) => {
    setSelectedAmenities((prev) => {
      const exists = prev.some(
        (a) => a.toLowerCase() === amenityId.toLowerCase()
      );
      if (exists) {
        return prev.filter(
          (a) => a.toLowerCase() !== amenityId.toLowerCase()
        );
      }
      return [...prev, amenityId];
    });
  };

  const handleApply = () => {
    onApply({
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      guests: guests ? Number(guests) : undefined,
      category: category || undefined,
      sort: sort || undefined,
      amenities:
        selectedAmenities.length > 0 ? selectedAmenities.join(',') : undefined,
    });
    onClose();
  };

  const handleClear = () => {
    setMinPrice('');
    setMaxPrice('');
    setGuests('');
    setCategory('');
    setSort('');
    setSelectedAmenities([]);
    onApply({
      minPrice: undefined,
      maxPrice: undefined,
      guests: undefined,
      category: undefined,
      sort: undefined,
      amenities: undefined,
    });
    onClose();
  };

  const activeCount = [
    Boolean(minPrice),
    Boolean(maxPrice),
    Boolean(guests),
    Boolean(category),
    Boolean(sort),
    selectedAmenities.length > 0,
  ].filter(Boolean).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl animate-in fade-in duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
            aria-label="Close filters"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center space-x-2">
            <h3 className="font-bold text-gray-900 text-base">Filters</h3>
            {activeCount > 0 && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-[#FF385C]">
                {activeCount} active
              </span>
            )}
          </div>
          <div className="w-9"></div> {/* Balancer */}
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Price Range */}
          <div>
            <h4 className="text-sm font-bold text-gray-900 mb-2">Price Range</h4>
            <p className="text-xs text-gray-500 mb-4">Nightly prices before taxes and fees</p>
            <div className="grid grid-cols-2 gap-4">
              <div className="border border-gray-300 rounded-2xl p-3 focus-within:border-black">
                <label className="block text-[10px] font-bold uppercase text-gray-500">
                  Minimum ({currencySymbol})
                </label>
                <input
                  type="number"
                  min="0"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder={currencySymbol === '₹' ? 'e.g. 3000' : 'e.g. 50'}
                  className="w-full text-sm font-semibold text-gray-900 bg-transparent focus:outline-none mt-1"
                />
              </div>

              <div className="border border-gray-300 rounded-2xl p-3 focus-within:border-black">
                <label className="block text-[10px] font-bold uppercase text-gray-500">
                  Maximum ({currencySymbol})
                </label>
                <input
                  type="number"
                  min="0"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="e.g. 500"
                  className="w-full text-sm font-semibold text-gray-900 bg-transparent focus:outline-none mt-1"
                />
              </div>
            </div>
          </div>

          {/* Guest Count */}
          <div className="pt-4 border-t border-gray-100">
            <h4 className="text-sm font-bold text-gray-900 mb-2">Guests</h4>
            <p className="text-xs text-gray-500 mb-4">Minimum accommodation capacity</p>
            <div className="flex flex-wrap gap-2">
              {['Any', '1', '2', '4', '6', '8+'].map((opt) => {
                const val = opt === 'Any' ? '' : opt.replace('+', '');
                const isSelected = guests === val;

                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setGuests(val)}
                    className={`px-4 py-2 rounded-full text-xs font-semibold border transition cursor-pointer ${
                      isSelected
                        ? 'bg-gray-950 text-white border-gray-950'
                        : 'border-gray-300 text-gray-700 hover:border-gray-500'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Property Type Filter */}
          <div className="pt-4 border-t border-gray-100">
            <h4 className="text-sm font-bold text-gray-900 mb-2">Property Type</h4>
            <p className="text-xs text-gray-500 mb-4">Choose the style of architecture or sanctuary</p>
            <div className="flex flex-wrap gap-2">
              {PROPERTY_TYPES.map((pt) => {
                const isSelected = category.toLowerCase() === pt.id.toLowerCase();
                return (
                  <button
                    key={pt.id || 'any'}
                    type="button"
                    onClick={() => setCategory(pt.id)}
                    className={`px-4 py-2 rounded-full text-xs font-semibold border transition cursor-pointer ${
                      isSelected
                        ? 'bg-gray-950 text-white border-gray-950 shadow-2xs'
                        : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400'
                    }`}
                  >
                    {pt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Amenities Multi-Select Filter */}
          <div className="pt-4 border-t border-gray-100">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-bold text-gray-900">Amenities</h4>
              {selectedAmenities.length > 0 && (
                <span className="text-xs font-semibold text-[#FF385C]">
                  {selectedAmenities.length} selected
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 mb-4">
              Filter stays offering specific conveniences and features
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {AMENITY_OPTIONS.map((amenity) => {
                const isSelected = selectedAmenities.some(
                  (a) => a.toLowerCase() === amenity.id.toLowerCase()
                );
                const Icon = amenity.icon;
                return (
                  <button
                    key={amenity.id}
                    type="button"
                    onClick={() => toggleAmenity(amenity.id)}
                    className={`flex items-center space-x-2.5 p-3 rounded-2xl border text-left transition cursor-pointer ${
                      isSelected
                        ? 'border-gray-950 bg-gray-950 text-white shadow-xs'
                        : 'border-gray-200 hover:border-gray-400 bg-white text-gray-800'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 flex-shrink-0 ${
                        isSelected ? 'text-white' : 'text-gray-600'
                      }`}
                    />
                    <span className="text-xs font-semibold truncate flex-1">
                      {amenity.label}
                    </span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-white flex-shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sorting Order */}
          <div className="pt-4 border-t border-gray-100">
            <h4 className="text-sm font-bold text-gray-900 mb-2">Sort by</h4>
            <div className="space-y-2">
              {[
                { id: '', label: 'Recommended / Newest' },
                { id: 'price_asc', label: 'Price: Low to High' },
                { id: 'price_desc', label: 'Price: High to Low' },
                { id: 'guests_desc', label: 'Highest Capacity' },
              ].map((s) => (
                <label
                  key={s.id}
                  className="flex items-center justify-between p-3 rounded-xl border border-gray-200 hover:bg-gray-50 cursor-pointer"
                >
                  <span className="text-xs font-medium text-gray-800">{s.label}</span>
                  <input
                    type="radio"
                    name="sortOption"
                    value={s.id}
                    checked={sort === s.id}
                    onChange={() => setSort(s.id)}
                    className="accent-[#FF385C]"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between p-5 border-t border-gray-100 bg-gray-50">
          <button
            type="button"
            onClick={handleClear}
            className="text-xs font-semibold text-gray-600 hover:text-black underline cursor-pointer"
          >
            Clear all
          </button>
          <Button variant="primary" onClick={handleApply}>
            Apply Filters
          </Button>
        </div>
      </div>
    </div>
  );
}
