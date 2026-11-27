/**
 * StayFinder SearchResults Page
 * Displays query results, active filter chips, pagination, filter modal,
 * and destination suggestions when no stays match.
 */

import React, { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import SearchBar from '../components/listings/SearchBar.jsx';
import CategoryBar from '../components/listings/CategoryBar.jsx';
import ListingGrid from '../components/listings/ListingGrid.jsx';
import FilterPanel from '../components/listings/FilterPanel.jsx';
import InteractiveMap from '../components/maps/InteractiveMap.jsx';
import useListings from '../hooks/useListings.js';
import { useCurrency } from '../context/CurrencyContext.jsx';
import {
  SlidersHorizontal,
  X,
  ArrowLeft,
  ArrowRight,
  Map,
  LayoutGrid,
  Calendar,
  MapPin,
  Sparkles,
  RefreshCw,
} from 'lucide-react';

const SUGGESTED_DESTINATIONS = [
  { name: 'Tokyo', country: 'Japan', desc: 'Modern ryokans & skyline penthouses' },
  { name: 'Paris', country: 'France', desc: 'Haussmannian lofts near Le Marais' },
  { name: 'London', country: 'United Kingdom', desc: 'Kensington Victorian townhouses' },
  { name: 'Bali', country: 'Indonesia', desc: 'Bamboo eco-villas & rice terraces' },
  { name: 'Aspen', country: 'United States', desc: 'Alpine ski chalets & mountain saunas' },
  { name: 'Dubai', country: 'UAE', desc: 'Burj Khalifa skyline view penthouses' },
  { name: 'Rome', country: 'Italy', desc: 'Trastevere rooftop pergolas' },
  { name: 'Maldives', country: 'Maldives', desc: 'Overwater lagoon bungalows' },
  { name: 'Zermatt', country: 'Switzerland', desc: 'Matterhorn peak chalets' },
  { name: 'Goa', country: 'India', desc: 'Heritage beachfront villas' },
];

export default function SearchResults() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { currencySymbol } = useCurrency();
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'map'

  const location = searchParams.get('location') || '';
  const checkIn = searchParams.get('checkIn') || '';
  const checkOut = searchParams.get('checkOut') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const guests = searchParams.get('guests') || '';
  const category = searchParams.get('category') || '';
  const sort = searchParams.get('sort') || '';
  const amenities = searchParams.get('amenities') || '';
  const page = parseInt(searchParams.get('page') || '1', 10);

  const activeFilters = {
    location: location || undefined,
    checkIn: checkIn || undefined,
    checkOut: checkOut || undefined,
    minPrice: minPrice ? Number(minPrice) : undefined,
    maxPrice: maxPrice ? Number(maxPrice) : undefined,
    guests: guests ? Number(guests) : undefined,
    category: category || undefined,
    sort: sort || undefined,
    amenities: amenities || undefined,
    page,
    limit: 12,
  };

  const { listings, pagination, loading, error, isDbOffline, refetch } =
    useListings(activeFilters);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value === undefined || value === null || value === '') {
      next.delete(key);
    } else {
      next.set(key, String(value));
    }
    next.set('page', '1');
    setSearchParams(next);
  };

  const removeParam = (key) => {
    updateParam(key, '');
  };

  const removeDates = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('checkIn');
    next.delete('checkOut');
    next.set('page', '1');
    setSearchParams(next);
  };

  const handleApplyFilters = (newFilters) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(newFilters).forEach(([k, v]) => {
      if (v === undefined || v === null || v === '') {
        next.delete(k);
      } else {
        next.set(k, String(v));
      }
    });
    next.set('page', '1');
    setSearchParams(next);
  };

  const handlePageChange = (newPage) => {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(newPage));
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDestinationClick = (destName) => {
    const next = new URLSearchParams(searchParams);
    next.set('location', destName);
    next.set('page', '1');
    setSearchParams(next);
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Search Header */}
      <div className="border-b border-gray-200 py-6 px-4 sm:px-6 lg:px-8 bg-gray-50/50 relative z-20">
        <div className="max-w-7xl mx-auto space-y-4">
          <SearchBar
            initialLocation={location}
            initialCheckIn={checkIn}
            initialCheckOut={checkOut}
            initialGuests={guests}
            onOpenFilter={() => setIsFilterOpen(true)}
          />

          {/* Active Filter Chips */}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              onClick={() => setIsFilterOpen(true)}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full border border-gray-300 bg-white hover:border-black text-xs font-semibold text-gray-800 transition cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
            </button>

            {location && (
              <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-gray-100 text-gray-800 text-xs font-medium">
                <MapPin className="w-3 h-3 text-[#FF385C]" />
                <span>{location}</span>
                <button
                  onClick={() => removeParam('location')}
                  className="cursor-pointer ml-1 text-gray-500 hover:text-black"
                  aria-label="Remove location filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {checkIn && checkOut && (
              <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-gray-100 text-gray-800 text-xs font-medium">
                <Calendar className="w-3 h-3 text-[#FF385C]" />
                <span>
                  {checkIn} → {checkOut}
                </span>
                <button
                  onClick={removeDates}
                  className="cursor-pointer ml-1 text-gray-500 hover:text-black"
                  aria-label="Remove dates filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {minPrice && (
              <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-gray-100 text-gray-800 text-xs font-medium">
                <span>Min: {currencySymbol}{minPrice}</span>
                <button
                  onClick={() => removeParam('minPrice')}
                  className="cursor-pointer ml-1 text-gray-500 hover:text-black"
                  aria-label="Remove min price filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {maxPrice && (
              <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-gray-100 text-gray-800 text-xs font-medium">
                <span>Max: {currencySymbol}{maxPrice}</span>
                <button
                  onClick={() => removeParam('maxPrice')}
                  className="cursor-pointer ml-1 text-gray-500 hover:text-black"
                  aria-label="Remove max price filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {guests && (
              <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-gray-100 text-gray-800 text-xs font-medium">
                <span>{guests}+ guests</span>
                <button
                  onClick={() => removeParam('guests')}
                  className="cursor-pointer ml-1 text-gray-500 hover:text-black"
                  aria-label="Remove guest count filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {category && (
              <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-gray-100 text-gray-800 text-xs font-medium capitalize">
                <span>{category}</span>
                <button
                  onClick={() => removeParam('category')}
                  className="cursor-pointer ml-1 text-gray-500 hover:text-black"
                  aria-label="Remove category filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {amenities &&
              amenities
                .split(',')
                .map((a) => a.trim())
                .filter(Boolean)
                .map((amenity) => (
                  <span
                    key={amenity}
                    className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-gray-100 text-gray-800 text-xs font-medium"
                  >
                    <span>{amenity}</span>
                    <button
                      onClick={() => {
                        const currentList = amenities
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean);
                        const nextList = currentList.filter(
                          (a) => a.toLowerCase() !== amenity.toLowerCase()
                        );
                        updateParam('amenities', nextList.length > 0 ? nextList.join(',') : '');
                      }}
                      className="cursor-pointer ml-1 text-gray-500 hover:text-black"
                      aria-label={`Remove ${amenity} filter`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}

            {(location || checkIn || minPrice || maxPrice || guests || category || amenities) && (
              <button
                onClick={() => setSearchParams(new URLSearchParams())}
                className="text-xs text-rose-600 hover:text-rose-800 font-semibold underline ml-2 cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>
        </div>

        {/* Category Navigation Bar for Search Results */}
        <div className="max-w-7xl mx-auto pt-4 border-t border-gray-200/70">
          <CategoryBar
            selectedCategory={category}
            onSelectCategory={(catId) => updateParam('category', catId)}
          />
        </div>
      </div>

      {/* Main Results Body */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-950">
              {location ? `Stays in ${location}` : 'Explore handpicked accommodations'}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {loading
                ? 'Searching availability...'
                : `${pagination.total} stay${pagination.total === 1 ? '' : 's'} available`}
              {checkIn && checkOut && !loading && ` · ${checkIn} to ${checkOut}`}
              {guests && !loading && ` · ${guests} guest${Number(guests) > 1 ? 's' : ''}`}
            </p>
          </div>

          {/* Map / Grid View Toggle */}
          <div className="inline-flex items-center p-1 bg-gray-100 rounded-2xl border border-gray-200">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white text-gray-900 shadow-xs'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                viewMode === 'map'
                  ? 'bg-white text-gray-900 shadow-xs'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Map className="w-3.5 h-3.5" />
              <span>Map</span>
            </button>
          </div>
        </div>

        {/* View Content */}
        {viewMode === 'map' ? (
          <div className="space-y-4">
            <InteractiveMap listings={listings} height="560px" />
            <p className="text-xs text-gray-400 text-center">
              Click on any price tag on the map to preview the stay and jump directly to its booking page.
            </p>
          </div>
        ) : listings.length > 0 ? (
          <div className="space-y-8">
            <ListingGrid
              listings={listings}
              loading={loading}
              error={error}
              isDbOffline={isDbOffline}
              onRetry={refetch}
              onResetFilters={() => setSearchParams(new URLSearchParams())}
            />

            {/* When there are 1-2 matching stays, provide a clean "Explore more global destinations" section below */}
            {listings.length <= 2 && (
              <div className="pt-8 border-t border-gray-100">
                <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-gray-500 mb-3">
                  <Sparkles className="w-3.5 h-3.5 text-[#FF385C]" />
                  <span>Explore more iconic global destinations</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {SUGGESTED_DESTINATIONS.filter(
                    (d) => !location || !d.name.toLowerCase().includes(location.toLowerCase())
                  ).slice(0, 8).map((dest) => (
                    <button
                      key={dest.name}
                      type="button"
                      onClick={() => handleDestinationClick(dest.name)}
                      className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-full border border-gray-200 hover:border-gray-900 bg-white hover:bg-gray-50 text-xs font-medium text-gray-800 transition cursor-pointer shadow-2xs"
                    >
                      <span>{dest.name}</span>
                      <span className="text-[10px] text-gray-400 font-normal">({dest.country})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : !loading && (
          /* Informative Empty State with Destination Suggestions */
          <div className="py-12 px-4 max-w-2xl mx-auto text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-rose-50 text-[#FF385C] flex items-center justify-center mx-auto shadow-xs">
              <MapPin className="w-8 h-8 stroke-[1.8]" />
            </div>

            <div className="space-y-2">
              <h3 className="text-xl font-bold text-gray-950">
                {location
                  ? `No available stays found in "${location}"`
                  : 'No accommodations match your current filters'}
              </h3>
              <p className="text-sm text-gray-600 leading-relaxed max-w-lg mx-auto">
                {checkIn && checkOut
                  ? 'Properties may be reserved for your chosen dates. Try adjusting your dates, expanding your price range, or exploring these popular destinations:'
                  : 'Try searching for another destination, adjusting your guest count, or exploring one of our handpicked getaways:'}
              </p>
            </div>

            {/* Quick Destination Suggestions */}
            <div className="pt-2">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">
                Suggested Destinations
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {SUGGESTED_DESTINATIONS.map((dest) => (
                  <button
                    key={dest.name}
                    type="button"
                    onClick={() => handleDestinationClick(dest.name)}
                    className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-full border border-gray-200 hover:border-gray-900 bg-white hover:bg-gray-50 text-xs font-medium text-gray-800 transition cursor-pointer shadow-2xs"
                  >
                    <span>{dest.name}</span>
                    <span className="text-[10px] text-gray-400 font-normal">({dest.country})</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 flex items-center justify-center gap-3">
              {(checkIn || minPrice || maxPrice || guests || category) && (
                <button
                  type="button"
                  onClick={() => setSearchParams(new URLSearchParams(location ? { location } : {}))}
                  className="px-4 py-2 border border-gray-300 rounded-xl text-xs font-semibold text-gray-700 hover:bg-gray-50 transition cursor-pointer"
                >
                  Reset Dates & Filters
                </button>
              )}
              <button
                type="button"
                onClick={() => setSearchParams(new URLSearchParams())}
                className="px-4 py-2 bg-gray-900 hover:bg-black text-white rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                Explore All Stays
              </button>
            </div>
          </div>
        )}

        {/* Pagination Controls */}
        {pagination.pages > 1 && (
          <div className="pt-8 pb-12 flex items-center justify-center space-x-4 border-t border-gray-100">
            <button
              disabled={page <= 1}
              onClick={() => handlePageChange(page - 1)}
              className="inline-flex items-center space-x-1.5 px-4 py-2 border border-gray-300 rounded-xl text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>

            <span className="text-xs font-medium text-gray-600">
              Page {pagination.page} of {pagination.pages}
            </span>

            <button
              disabled={page >= pagination.pages}
              onClick={() => handlePageChange(page + 1)}
              className="inline-flex items-center space-x-1.5 px-4 py-2 border border-gray-300 rounded-xl text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <span>Next</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </main>

      <FilterPanel
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        initialFilters={{ minPrice, maxPrice, guests, category, sort, amenities }}
        onApply={handleApplyFilters}
      />
    </div>
  );
}
