/**
 * StayFinder Home Page
 * Global Accommodation Marketplace Landing Experience
 * Features:
 * - Premium hero destination search
 * - Sticky category navigation
 * - Curated global property discovery with live availability
 * - Iconic destination cards across Europe, Americas, Asia, and Middle East
 * - Curated editorial travel collections
 * - Zero-pill typographic discipline and responsive layouts
 */

import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import SearchBar from '../components/listings/SearchBar.jsx';
import CategoryBar from '../components/listings/CategoryBar.jsx';
import ListingGrid from '../components/listings/ListingGrid.jsx';
import FilterPanel from '../components/listings/FilterPanel.jsx';
import DestinationCard from '../components/destinations/DestinationCard.jsx';
import useListings from '../hooks/useListings.js';
import { GLOBAL_DESTINATIONS } from '../data/destinations.js';
import {
  SlidersHorizontal,
  Compass,
  ShieldCheck,
  CreditCard,
  MessageSquare,
  Clock,
  ArrowRight,
  Sparkles,
  X,
  Building,
  Mountain,
  Palmtree,
  Trees,
} from 'lucide-react';

const CATEGORY_NAMES = {
  city: 'City Stays & Skyline Lofts',
  luxury: 'Luxury Mansions & Estates',
  mountains: 'Mountain Lodges & Alpine Chalets',
  beachfront: 'Beachfront Villas & Retreats',
  heritage: 'Historic & Heritage Stays',
  countryside: 'Countryside Manors & Cottages',
  unique: 'Architectural & Unique Sanctuaries',
  cabin: 'Alpine Chalets & Cabins',
};

const EDITORIAL_COLLECTIONS = [
  {
    title: 'Alpine & Snow Escapes',
    subtitle: 'Ski-in timber chalets and panoramic mountain saunas',
    query: 'cabin',
    image:
      'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=800&q=80',
    destinations: 'Aspen · Zermatt · Manali',
  },
  {
    title: 'Oceanfront & Island Sanctuaries',
    subtitle: 'Overwater bungalows and cliffside infinity pools',
    query: 'beachfront',
    image:
      'https://images.unsplash.com/photo-1514282401047-d79a71a590e8?auto=format&fit=crop&w=800&q=80',
    destinations: 'Maldives · Malibu · Bali · Goa',
  },
  {
    title: 'Metropolitan Sky Living',
    subtitle: 'Designer penthouses with iconic skyline vistas',
    query: 'city',
    image:
      'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=80',
    destinations: 'Tokyo · Paris · London · Dubai',
  },
  {
    title: 'Historic Heritage Residences',
    subtitle: 'Haussmannian lofts, royal havelis & Victorian estates',
    query: 'heritage',
    image:
      'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=800&q=80',
    destinations: 'Paris · London · Jaipur · Istanbul',
  },
];

export default function Home() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryParam = searchParams.get('category') || '';
  const selectedCategory = categoryParam.toLowerCase() === 'all' ? '' : categoryParam;
  const [filters, setFilters] = useState(() => ({
    minPrice: searchParams.get('minPrice') ? Number(searchParams.get('minPrice')) : undefined,
    maxPrice: searchParams.get('maxPrice') ? Number(searchParams.get('maxPrice')) : undefined,
    guests: searchParams.get('guests') ? Number(searchParams.get('guests')) : undefined,
    sort: searchParams.get('sort') || undefined,
    amenities: searchParams.get('amenities') || undefined,
  }));
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [showAllDestinations, setShowAllDestinations] = useState(false);
  const resultsRef = useRef(null);

  // Smooth scroll to property-results if navigated via #property-results
  useEffect(() => {
    if (window.location.hash === '#property-results' && resultsRef.current) {
      setTimeout(() => {
        const yOffset = -140;
        const y = resultsRef.current.getBoundingClientRect().top + window.pageYOffset + yOffset;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }, 100);
    }
  }, []);

  // Sync state if searchParams change externally
  useEffect(() => {
    setFilters({
      minPrice: searchParams.get('minPrice') ? Number(searchParams.get('minPrice')) : undefined,
      maxPrice: searchParams.get('maxPrice') ? Number(searchParams.get('maxPrice')) : undefined,
      guests: searchParams.get('guests') ? Number(searchParams.get('guests')) : undefined,
      sort: searchParams.get('sort') || undefined,
      amenities: searchParams.get('amenities') || undefined,
    });
  }, [searchParams]);

  // Combine category selection with modal filters
  const activeFilters = {
    ...filters,
    category: selectedCategory || undefined,
    limit: 12,
  };

  const { listings, loading, error, isDbOffline, refetch } = useListings(activeFilters);

  const handleSelectCategory = (catId) => {
    const nextParams = new URLSearchParams(searchParams);
    if (!catId || catId.toLowerCase() === 'all') {
      nextParams.delete('category');
    } else {
      nextParams.set('category', catId);
    }
    setSearchParams(nextParams, { replace: true });

    setTimeout(() => {
      if (resultsRef.current) {
        const yOffset = -140; // account for navbar + sticky category bar
        const element = resultsRef.current;
        const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
    }, 40);
  };

  const handleApplyFilters = (newFilters) => {
    setFilters(newFilters);
    const nextParams = new URLSearchParams(searchParams);
    ['minPrice', 'maxPrice', 'guests', 'sort', 'amenities', 'category'].forEach((k) => {
      const v = newFilters[k];
      if (v === undefined || v === null || v === '') {
        nextParams.delete(k);
      } else {
        nextParams.set(k, String(v));
      }
    });
    setSearchParams(nextParams, { replace: true });
    setTimeout(() => {
      if (resultsRef.current) {
        const yOffset = -140;
        const y = resultsRef.current.getBoundingClientRect().top + window.pageYOffset + yOffset;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
    }, 40);
  };

  const handleResetFilters = () => {
    const nextParams = new URLSearchParams(searchParams);
    ['category', 'minPrice', 'maxPrice', 'guests', 'sort', 'amenities'].forEach((k) => {
      nextParams.delete(k);
    });
    setSearchParams(nextParams, { replace: true });
    setFilters({});
  };

  const displayedDestinations = showAllDestinations
    ? GLOBAL_DESTINATIONS
    : GLOBAL_DESTINATIONS.slice(0, 8);

  const categoryTitle = selectedCategory
    ? CATEGORY_NAMES[selectedCategory] ||
      selectedCategory.charAt(0).toUpperCase() + selectedCategory.slice(1)
    : 'Curated Stays Worldwide';

  return (
    <div className="min-h-screen bg-white text-gray-900">
      {/* 1. Global Marketplace Hero Section */}
      <section className="relative z-[35] bg-gradient-to-b from-gray-50/80 via-white to-white pt-12 pb-16 px-4 sm:px-6 lg:px-8 border-b border-gray-100">
        <div className="max-w-7xl mx-auto text-center space-y-4 mb-9">
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-gray-950 tracking-tight max-w-4xl mx-auto leading-[1.15]">
            Exceptional homes for unforgettable journeys.
          </h1>

          <p className="text-gray-600 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            From alpine chalets in Aspen and Zermatt to overwater villas in the Maldives, historic lofts in Paris, and bamboo sanctuaries in Bali.
          </p>
        </div>

        {/* Global Destination / Date / Guest Search Bar */}
        <div id="hero-search-container" className="relative z-30">
          <SearchBar onOpenFilter={() => setIsFilterOpen(true)} />
        </div>
      </section>

      {/* 2. Accessible Sticky Destination Category Navigation */}
      <section className="sticky top-20 z-30 bg-white/95 backdrop-blur-md border-b border-gray-100 shadow-xs py-2.5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            <CategoryBar
              selectedCategory={selectedCategory}
              onSelectCategory={handleSelectCategory}
            />
          </div>

          <button
            type="button"
            onClick={() => setIsFilterOpen(true)}
            className="hidden sm:inline-flex items-center space-x-2 border border-gray-300 rounded-xl px-4 py-2.5 text-xs font-semibold text-gray-800 hover:border-black transition flex-shrink-0 cursor-pointer shadow-xs bg-white"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
          </button>
        </div>
      </section>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-20">
        {/* 3. Filtered / Featured Accommodations Section */}
        <section ref={resultsRef} id="property-results" className="space-y-6 scroll-mt-36">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#FF385C]">
                  {selectedCategory ? 'Filtered Accommodations' : 'Worldwide Selection'}
                </span>
                {selectedCategory && (
                  <span className="text-xs font-medium text-gray-500">
                    · Active filter
                  </span>
                )}
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-gray-950 tracking-tight mt-0.5">
                {categoryTitle}
              </h2>
              <p className="text-xs sm:text-sm text-gray-600 mt-1">
                {selectedCategory
                  ? `Showing top-rated ${CATEGORY_NAMES[selectedCategory] || selectedCategory} with live availability and instant booking confirmation.`
                  : 'Live availability, transparent pricing, and instant reservation confirmation across the globe.'}
              </p>
            </div>

            <div className="flex items-center space-x-4">
              {selectedCategory && (
                <button
                  type="button"
                  onClick={() => handleSelectCategory('')}
                  className="inline-flex items-center space-x-1 text-xs text-rose-600 hover:text-rose-800 font-semibold underline cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Show all stays</span>
                </button>
              )}
              <Link
                to="/search"
                className="inline-flex items-center space-x-1.5 text-xs font-bold text-gray-800 hover:text-black transition"
              >
                <span>View all available stays</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Active Filter Chips on Home */}
          {(filters.amenities || filters.minPrice || filters.maxPrice || filters.guests) && (
            <div className="flex flex-wrap items-center gap-2 pt-1 pb-1">
              <span className="text-xs text-gray-500 font-semibold mr-1">Active filters:</span>
              {filters.amenities &&
                filters.amenities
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
                          const currentList = filters.amenities
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean);
                          const nextList = currentList.filter(
                            (a) => a.toLowerCase() !== amenity.toLowerCase()
                          );
                          handleApplyFilters({
                            ...filters,
                            amenities: nextList.length > 0 ? nextList.join(',') : undefined,
                          });
                        }}
                        className="cursor-pointer ml-1 text-gray-500 hover:text-black"
                        aria-label={`Remove ${amenity} filter`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
              {filters.minPrice && (
                <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-gray-100 text-gray-800 text-xs font-medium">
                  <span>Min: {filters.minPrice}</span>
                  <button
                    onClick={() => handleApplyFilters({ ...filters, minPrice: undefined })}
                    className="cursor-pointer ml-1 text-gray-500 hover:text-black"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {filters.maxPrice && (
                <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-gray-100 text-gray-800 text-xs font-medium">
                  <span>Max: {filters.maxPrice}</span>
                  <button
                    onClick={() => handleApplyFilters({ ...filters, maxPrice: undefined })}
                    className="cursor-pointer ml-1 text-gray-500 hover:text-black"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {filters.guests && (
                <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-gray-100 text-gray-800 text-xs font-medium">
                  <span>{filters.guests}+ guests</span>
                  <button
                    onClick={() => handleApplyFilters({ ...filters, guests: undefined })}
                    className="cursor-pointer ml-1 text-gray-500 hover:text-black"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs text-rose-600 hover:text-rose-800 font-semibold underline ml-2 cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}

          <ListingGrid
            listings={listings}
            loading={loading}
            error={error}
            isDbOffline={isDbOffline}
            onRetry={refetch}
            onResetFilters={handleResetFilters}
          />
        </section>

        {/* 4. Editorial Discovery Collections */}
        <section className="space-y-6 pt-6 border-t border-gray-100">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#FF385C]">
              Curated Travel
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-gray-950 tracking-tight mt-0.5">
              Explore by Architectural Style
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 mt-1">
              Handcrafted collections tailored to the style of travel you desire.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {EDITORIAL_COLLECTIONS.map((col) => (
              <div
                key={col.title}
                onClick={() => handleSelectCategory(col.query)}
                className="group relative isolate z-0 rounded-3xl overflow-hidden aspect-[4/5] bg-gray-900 cursor-pointer shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-end p-6 text-white"
              >
                <img
                  src={col.image}
                  alt={col.title}
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-75 group-hover:opacity-85"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />

                <div className="relative z-10 space-y-1.5">
                  <p className="text-[11px] font-semibold text-rose-300 uppercase tracking-wider">
                    {col.destinations}
                  </p>
                  <h3 className="text-lg font-bold text-white group-hover:text-rose-100 transition-colors">
                    {col.title}
                  </h3>
                  <p className="text-xs text-gray-200 line-clamp-2 leading-relaxed">
                    {col.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 5. Iconic Global Destinations */}
        <section className="space-y-6 pt-6 border-t border-gray-100">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#FF385C]">
                Worldwide Discovery
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-gray-950 tracking-tight mt-0.5">
                Iconic Destinations
              </h2>
              <p className="text-xs sm:text-sm text-gray-600 mt-1">
                Explore handpicked accommodations across premier destinations worldwide.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAllDestinations(!showAllDestinations)}
              className="inline-flex items-center space-x-1.5 text-xs font-bold text-[#FF385C] hover:text-[#E00B41] transition cursor-pointer self-start sm:self-auto"
            >
              <span>
                {showAllDestinations
                  ? 'Show fewer destinations'
                  : `Explore all ${GLOBAL_DESTINATIONS.length} global destinations`}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {displayedDestinations.map((dest) => (
              <DestinationCard key={dest.name} destination={dest} />
            ))}
          </div>
        </section>

        {/* 6. Guest Confidence & Service Standards (No developer info) */}
        <section className="pt-8 pb-4 border-t border-gray-100">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 text-[#FF385C] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-gray-950">
                Verified Accommodations
              </h3>
              <p className="text-xs text-gray-600 leading-relaxed">
                Every property features genuine architectural photography, authentic amenities, and vetted host credentials.
              </p>
            </div>

            <div className="space-y-2">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 text-[#FF385C] flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-gray-950">
                15-Minute Reservation Hold
              </h3>
              <p className="text-xs text-gray-600 leading-relaxed">
                Your dates are temporarily locked while you complete checkout, ensuring zero double-bookings or concurrent conflicts.
              </p>
            </div>

            <div className="space-y-2">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 text-[#FF385C] flex items-center justify-center">
                <CreditCard className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-gray-950">
                Seamless Global Payments
              </h3>
              <p className="text-xs text-gray-600 leading-relaxed">
                Automatic localized pricing in your domestic currency with bank-grade encryption and 3D Secure authentication.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Filter Modal */}
      <FilterPanel
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        onApply={handleApplyFilters}
        initialFilters={{ ...filters, category: selectedCategory }}
      />
    </div>
  );
}
