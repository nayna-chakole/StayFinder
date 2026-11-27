/**
 * StayFinder Host Dashboard Page
 * Comprehensive hosting management center displaying host-owned properties,
 * listing status toggling (availability), guest reservations with status filters,
 * and server-authoritative financial and occupancy metrics.
 */

import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import { useCurrency } from '../context/CurrencyContext.jsx';
import hostService from '../services/host.service.js';
import listingService from '../services/listing.service.js';
import AdminApprovalPanel from '../components/admin/AdminApprovalPanel.jsx';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Button from '../components/common/Button.jsx';
import formatCurrency, { formatINR } from '../utils/formatCurrency.js';
import { formatDate } from '../utils/formatDate.js';
import {
  Home,
  PlusCircle,
  Edit,
  Trash2,
  DollarSign,
  Users,
  Eye,
  EyeOff,
  AlertTriangle,
  CalendarDays,
  Clock,
  CheckCircle2,
  XCircle,
  Sparkles,
  TrendingUp,
  Receipt,
  User,
  Search,
  Percent,
  Star,
  ExternalLink,
  Bed,
  Bath,
  ShieldCheck,
} from 'lucide-react';

export default function HostDashboard() {
  const { user } = useAuth();
  const { currency, exchangeRate, convertPrice } = useCurrency();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('properties'); // 'properties' | 'reservations' | 'admin'
  const [reservationFilter, setReservationFilter] = useState('all'); // 'all' | 'confirmed' | 'completed' | 'cancelled'
  const [listingFilter, setListingFilter] = useState('all'); // 'all' | 'active' | 'unlisted'
  const [listingSearch, setListingSearch] = useState('');

  // Summary and metrics state from host API
  const [summary, setSummary] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Listing deletion confirmation state
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Listing status toggle state
  const [togglingId, setTogglingId] = useState(null);

  const fetchDashboardData = async () => {
    setLoading(true);
    setError(null);

    try {
      // 1. Fetch host summary metrics
      const summaryRes = await hostService.getHostDashboardSummary();
      if (summaryRes?.data) {
        setSummary(summaryRes.data);
        setListings(summaryRes.data.properties || []);
      }

      // 2. Fetch host bookings
      const params = {};
      if (reservationFilter !== 'all') {
        params.status = reservationFilter;
      }
      const bookingsRes = await hostService.getHostBookings(params);
      if (bookingsRes?.data) {
        setBookings(bookingsRes.data.bookings || []);
      }
    } catch (err) {
      console.warn('Host dashboard error:', err);
      setError(err.message || 'Could not load your host data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [user, reservationFilter]);

  const handleDeleteListing = async (id) => {
    setDeleting(true);
    try {
      await listingService.deleteListing(id);
      setDeleteConfirmId(null);
      await fetchDashboardData();
    } catch (err) {
      setError(err.message || 'Failed to delete property listing.');
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleAvailability = async (id, currentIsActive) => {
    setTogglingId(id);
    try {
      const nextStatus = currentIsActive === false ? true : false;
      await listingService.updateListing(id, { isActive: nextStatus });
      // Optimistically update local listing state
      setListings((prev) =>
        prev.map((l) =>
          (l.id || l._id) === id ? { ...l, isActive: nextStatus } : l
        )
      );
      // Re-fetch in background to update summary metrics
      const summaryRes = await hostService.getHostDashboardSummary();
      if (summaryRes?.data) {
        setSummary(summaryRes.data);
      }
    } catch (err) {
      setError(err.message || 'Failed to update property availability status.');
    } finally {
      setTogglingId(null);
    }
  };

  const financials = summary?.financials || {
    grossBookingValue: 0,
    cancelledBookingValue: 0,
    netEstimatedBookingValue: 0,
  };

  const reservationsMeta = summary?.reservations || {
    total: 0,
    upcoming: 0,
    active: 0,
    completed: 0,
    cancelled: 0,
    totalNightsBooked: 0,
    totalGuestsHosted: 0,
    occupancyRate: 0,
  };

  // Real occupancy rate calculation
  const occupancyRate =
    reservationsMeta.occupancyRate ??
    (listings.length > 0
      ? Math.min(
          100,
          Math.round(
            (reservationsMeta.totalNightsBooked / (listings.length * 30)) * 100
          )
        )
      : 0);

  // Filter listings
  const activeListingsCount = listings.filter((l) => l.isActive !== false).length;
  const unlistedListingsCount = listings.filter((l) => l.isActive === false).length;

  const filteredListings = listings.filter((l) => {
    if (listingFilter === 'active' && l.isActive === false) return false;
    if (listingFilter === 'unlisted' && l.isActive !== false) return false;
    if (listingSearch.trim()) {
      const q = listingSearch.toLowerCase().trim();
      const titleMatch = l.title?.toLowerCase().includes(q);
      const cityMatch = l.location?.city?.toLowerCase().includes(q);
      const countryMatch = l.location?.country?.toLowerCase().includes(q);
      if (!titleMatch && !cityMatch && !countryMatch) return false;
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-gray-50/60 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-[#FF385C]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Hosting Command Center</span>
            </div>
            <h1 className="text-3xl font-extrabold text-gray-950 tracking-tight mt-1">
              Host Dashboard
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">
              Welcome back, {user?.name}. Manage your accommodations, availability status, and guest reservations.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <Link to="/host/listings/new">
              <Button variant="primary" icon={PlusCircle}>
                Create New Listing
              </Button>
            </Link>
          </div>
        </div>

        {error && <ErrorMessage title="Dashboard Alert" message={error} />}

        {/* Real Backend Financial & Operational KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Gross Booking Value */}
          <div className="bg-white rounded-3xl p-5 border border-gray-200/80 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Gross Bookings
              </span>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-2xl font-black text-gray-950">
                {currency === 'INR'
                  ? formatINR(Math.round(financials.grossBookingValue * (exchangeRate || 86.5)))
                  : formatCurrency(financials.grossBookingValue, 'USD')}
              </p>
              <p className="text-[11px] text-gray-400 mt-0.5">
                {currency === 'INR'
                  ? `Approx. ${formatCurrency(financials.grossBookingValue, 'USD')}`
                  : `Approx. ${formatINR(Math.round(financials.grossBookingValue * (exchangeRate || 86.5)))}`}
              </p>
            </div>
          </div>

          {/* Net Booking Value Estimate */}
          <div className="bg-white rounded-3xl p-5 border border-gray-200/80 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Net Est. Payout (86%)
              </span>
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                <DollarSign className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-2xl font-black text-indigo-950">
                {currency === 'INR'
                  ? formatINR(Math.round(financials.netEstimatedBookingValue * (exchangeRate || 86.5)))
                  : formatCurrency(financials.netEstimatedBookingValue, 'USD')}
              </p>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Estimated host earnings after 14% service fee (actual payouts occur via Stripe upon check-in)
              </p>
            </div>
          </div>

          {/* Total Accommodations (Active vs Unlisted) */}
          <div className="bg-white rounded-3xl p-5 border border-gray-200/80 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Total Properties
              </span>
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-[#FF385C] flex items-center justify-center font-bold">
                <Home className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-2xl font-black text-gray-950">{listings.length}</p>
              <p className="text-[11px] text-gray-500 mt-0.5">
                <span className="text-emerald-600 font-semibold">{activeListingsCount} listed</span>
                {' · '}
                <span className="text-gray-400">{unlistedListingsCount} unlisted</span>
              </p>
            </div>
          </div>

          {/* Occupancy Rate */}
          <div className="bg-white rounded-3xl p-5 border border-gray-200/80 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Occupancy (30d Period)
              </span>
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                <Percent className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-2xl font-black text-gray-950">
                {occupancyRate}%
              </p>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Calculated from actual available days and unique booked nights
              </p>
            </div>
          </div>
        </div>

        {/* Financial Transparency Notice */}
        <div className="bg-blue-50/60 border border-blue-200/60 rounded-2xl p-4 flex items-start space-x-3 text-xs text-blue-900">
          <Receipt className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <b>Financial Accuracy Note:</b> Financial figures shown above are server-calculated
            booking value estimates derived from verified reservation records.
            Actual payouts occur following payment settlement upon guest check-in.
          </p>
        </div>

        {/* Tab Navigation */}
        <div className="border-b border-gray-200 flex space-x-8 text-sm font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('properties')}
            className={`pb-3 border-b-2 transition cursor-pointer flex items-center space-x-2 ${
              activeTab === 'properties'
                ? 'border-[#FF385C] text-[#FF385C]'
                : 'border-transparent text-gray-500 hover:text-gray-900'
            }`}
          >
            <Home className="w-4 h-4" />
            <span>My Listings ({listings.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('reservations')}
            className={`pb-3 border-b-2 transition cursor-pointer flex items-center space-x-2 ${
              activeTab === 'reservations'
                ? 'border-[#FF385C] text-[#FF385C]'
                : 'border-transparent text-gray-500 hover:text-gray-900'
            }`}
          >
            <CalendarDays className="w-4 h-4" />
            <span>Guest Reservations ({reservationsMeta.total})</span>
          </button>

          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`pb-3 border-b-2 transition cursor-pointer flex items-center space-x-2 ${
                activeTab === 'admin'
                  ? 'border-[#FF385C] text-[#FF385C]'
                  : 'border-transparent text-gray-500 hover:text-gray-900'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Admin: Approvals & Moderation</span>
            </button>
          )}
        </div>

        {/* Tab 1: Properties Management View */}
        {activeTab === 'properties' && (
          <div className="space-y-6">
            {/* Filter & Search Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { key: 'all', label: `All (${listings.length})` },
                  { key: 'active', label: `Listed (${activeListingsCount})` },
                  { key: 'unlisted', label: `Unlisted (${unlistedListingsCount})` },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setListingFilter(f.key)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                      listingFilter === f.key
                        ? 'bg-gray-950 text-white'
                        : 'bg-white text-gray-700 border border-gray-200 hover:border-gray-400'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={listingSearch}
                  onChange={(e) => setListingSearch(e.target.value)}
                  placeholder="Filter by title or city..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-full border border-gray-200 bg-white text-xs text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#FF385C]/30 focus:border-[#FF385C]"
                />
              </div>
            </div>

            {/* Properties List */}
            <div className="bg-white rounded-3xl border border-gray-200 shadow-xs overflow-hidden">
              <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-gray-900 text-lg">Your Published Accommodations</h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Toggle listing availability, edit property descriptions, or preview public pages
                  </p>
                </div>
                <span className="text-xs font-semibold text-gray-500">
                  {filteredListings.length} of {listings.length} accommodations
                </span>
              </div>

              {loading ? (
                <div className="p-12">
                  <Loader text="Loading your properties..." />
                </div>
              ) : filteredListings.length === 0 ? (
                <div className="p-12">
                  <EmptyState
                    icon={Home}
                    title="No accommodations found"
                    description={
                      listingSearch
                        ? `No listings matching "${listingSearch}"`
                        : "Publish your first stay and start receiving reservations from travelers worldwide."
                    }
                    actionLabel={listingSearch ? 'Clear search' : 'Add New Listing'}
                    onAction={
                      listingSearch
                        ? () => setListingSearch('')
                        : () => navigate('/host/listings/new')
                    }
                  />
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {filteredListings.map((l) => {
                    const id = l.id || l._id;
                    const approvalStatus = l.approvalStatus || 'approved';
                    const isListed = l.isActive !== false && approvalStatus !== 'rejected';
                    const isToggling = togglingId === id;
                    const lockToggle = approvalStatus === 'rejected';

                    return (
                      <div
                        key={id}
                        className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 hover:bg-gray-50/50 transition"
                      >
                        {/* Property Media & Details */}
                        <div className="flex items-start space-x-4 min-w-0 flex-1">
                          <div className="relative w-24 h-20 rounded-2xl overflow-hidden bg-gray-100 flex-shrink-0">
                            <img
                              src={(l.images && l.images[0]) || ''}
                              alt={l.title}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.target.src =
                                  'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=400&q=80';
                              }}
                            />
                            {l.category && (
                              <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded-md bg-black/70 text-white text-[9px] font-bold uppercase">
                                {l.category}
                              </span>
                            )}
                          </div>

                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              {/* Status Badge */}
                              {approvalStatus === 'rejected' ? (
                                <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                                  <span>Rejected by Admin</span>
                                </span>
                              ) : isListed ? (
                                <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                  <span>Listed</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                  <span>Unlisted (Hidden)</span>
                                </span>
                              )}

                              {l.averageRating > 0 && (
                                <span className="flex items-center text-xs font-bold text-gray-700">
                                  <Star className="w-3.5 h-3.5 fill-amber-400 stroke-amber-400 mr-0.5" />
                                  <span>{Number(l.averageRating).toFixed(1)}</span>
                                  <span className="text-gray-400 ml-1">({l.reviewCount || 0})</span>
                                </span>
                              )}
                            </div>

                            <h4 className="font-bold text-gray-950 text-sm hover:text-[#FF385C] transition truncate">
                              <Link to={`/listings/${id}`}>{l.title}</Link>
                            </h4>

                            <p className="text-xs text-gray-500 truncate">
                              {l.location?.city}, {l.location?.country} · Up to {l.maxGuests} guests
                            </p>

                            {approvalStatus === 'rejected' && l.rejectionReason && (
                              <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-100 rounded-lg px-2 py-0.5 truncate">
                                Admin note: {l.rejectionReason}
                              </p>
                            )}

                            <p className="text-xs font-bold text-gray-950 pt-0.5">
                              {currency === 'INR'
                                ? formatINR(convertPrice(l.pricePerNight))
                                : formatCurrency(l.pricePerNight, 'USD')}
                              <span className="font-normal text-gray-500"> / night</span>
                            </p>
                          </div>
                        </div>

                        {/* Management Actions */}
                        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center flex-shrink-0 pt-2 sm:pt-0">
                          {/* Availability Toggle Button */}
                          <button
                            type="button"
                            onClick={() => handleToggleAvailability(id, l.isActive)}
                            disabled={isToggling || lockToggle}
                            title={
                              lockToggle
                                ? 'Listing requires administrator approval before publishing publicly'
                                : isListed
                                ? 'Unlist property (hide from search)'
                                : 'List property (make public)'
                            }
                            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition flex items-center space-x-1.5 ${
                              lockToggle
                                ? 'border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed'
                                : isListed
                                ? 'border-gray-200 hover:border-gray-300 bg-white hover:bg-gray-50 text-gray-700 cursor-pointer'
                                : 'border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 cursor-pointer'
                            }`}
                          >
                            {isToggling ? (
                              <Loader size="xs" />
                            ) : lockToggle ? (
                              <>
                                <Clock className="w-3.5 h-3.5 text-gray-400" />
                                <span>Rejected</span>
                              </>
                            ) : isListed ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5 text-gray-400" />
                                <span>Unlist</span>
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Make Public</span>
                              </>
                            )}
                          </button>

                          {/* Preview Public Page */}
                          <Link
                            to={`/listings/${id}`}
                            className="p-2 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition"
                            title="Preview Public Listing"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>

                          {/* Edit Listing */}
                          <Link
                            to={`/host/listings/${id}/edit`}
                            className="p-2 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition"
                            title="Edit Listing Details"
                          >
                            <Edit className="w-4 h-4" />
                          </Link>

                          {/* Delete Listing */}
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(id)}
                            className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                            title="Delete Accommodation"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Reservations View */}
        {activeTab === 'reservations' && (
          <div className="space-y-6">
            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-gray-500 mr-2">Filter Status:</span>
              {[
                { key: 'all', label: 'All Reservations' },
                { key: 'confirmed', label: 'Confirmed' },
                { key: 'completed', label: 'Completed' },
                { key: 'cancelled', label: 'Cancelled' },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setReservationFilter(f.key)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    reservationFilter === f.key
                      ? 'bg-gray-950 text-white'
                      : 'bg-white text-gray-700 border border-gray-200 hover:border-gray-400'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="bg-white rounded-3xl p-12 border border-gray-200">
                <Loader text="Loading reservations..." />
              </div>
            ) : bookings.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 border border-gray-200">
                <EmptyState
                  icon={CalendarDays}
                  title="No reservations found"
                  description="When travelers reserve your properties, their booking details, dates, and payout estimates will appear here."
                />
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-gray-200 shadow-xs overflow-hidden divide-y divide-gray-100">
                {bookings.map((b) => {
                  const bookingId = b.id || b._id;
                  const guestName = b.guest?.name || 'Guest Traveler';
                  const guestEmail = b.guest?.email;
                  const propertyTitle = b.listing?.title || 'Accommodation';
                  const propertyImage =
                    (b.listing?.images && b.listing.images[0]) || '';
                  const status = b.status;

                  return (
                    <div
                      key={bookingId}
                      className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 hover:bg-gray-50/50 transition"
                    >
                      {/* Left: Property & Guest Info */}
                      <div className="flex items-start space-x-4">
                        <img
                          src={propertyImage}
                          alt={propertyTitle}
                          className="w-20 h-16 rounded-xl object-cover bg-gray-100 flex-shrink-0"
                          onError={(e) => {
                            e.target.src =
                              'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=400&q=80';
                          }}
                        />
                        <div className="space-y-1">
                          <span className="text-[11px] font-mono text-gray-400">
                            Ref: {bookingId.slice(-8).toUpperCase()}
                          </span>
                          <h4 className="font-bold text-gray-900 text-sm hover:text-[#FF385C] transition">
                            <Link to={`/listings/${b.listing?.id || b.listing?._id}`}>
                              {propertyTitle}
                            </Link>
                          </h4>
                          <div className="flex items-center space-x-2 text-xs text-gray-600">
                            <div className="flex items-center space-x-1 font-medium">
                              <User className="w-3.5 h-3.5 text-gray-400" />
                              <span>{guestName}</span>
                            </div>
                            {guestEmail && (
                              <>
                                <span>·</span>
                                <span className="text-gray-400">{guestEmail}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Middle: Stay Dates and Guests */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                        <div>
                          <p className="text-[10px] font-bold uppercase text-gray-400">Dates</p>
                          <p className="font-semibold text-gray-900 mt-0.5">
                            {formatDate(b.checkIn)} – {formatDate(b.checkOut)}
                          </p>
                          <p className="text-[11px] text-gray-500">
                            {b.nights} night{b.nights === 1 ? '' : 's'}
                          </p>
                        </div>

                        <div>
                          <p className="text-[10px] font-bold uppercase text-gray-400">Guests</p>
                          <p className="font-semibold text-gray-900 mt-0.5">
                            {b.guestCount} traveler{b.guestCount === 1 ? '' : 's'}
                          </p>
                        </div>

                        <div>
                          <p className="text-[10px] font-bold uppercase text-gray-400">Booking Value</p>
                          <p className="font-bold text-gray-950 mt-0.5">
                            {currency === 'INR'
                              ? formatINR(b.totalPriceINR || Math.round(b.totalPrice * (exchangeRate || 86.5)))
                              : formatCurrency(b.totalPriceUSD || b.totalPrice, 'USD')}
                          </p>
                          <p className="text-[11px] text-gray-500">
                            {currency === 'INR'
                              ? formatCurrency(b.totalPriceUSD || b.totalPrice, 'USD')
                              : formatINR(b.totalPriceINR || Math.round(b.totalPrice * (exchangeRate || 86.5)))}
                          </p>
                        </div>
                      </div>

                      {/* Right: Status Pill */}
                      <div className="flex items-center space-x-3 self-end md:self-center">
                        <span
                          className={`inline-flex items-center space-x-1 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                            status === 'confirmed'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : status === 'completed'
                              ? 'bg-blue-50 text-blue-800 border border-blue-200'
                              : 'bg-rose-50 text-rose-800 border border-rose-200'
                          }`}
                        >
                          {status === 'confirmed' && <CheckCircle2 className="w-3.5 h-3.5" />}
                          {status === 'completed' && <Clock className="w-3.5 h-3.5" />}
                          {status === 'cancelled' && <XCircle className="w-3.5 h-3.5" />}
                          <span>{status}</span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Admin Host & Listing Approvals View */}
        {activeTab === 'admin' && user?.role === 'admin' && (
          <AdminApprovalPanel onListingModerated={fetchDashboardData} />
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h4 className="font-bold text-gray-900 text-base">Delete Accommodation?</h4>
              <p className="text-xs text-gray-500 leading-relaxed">
                This will permanently delete the property from StayFinder and remove it from search results.
              </p>
            </div>

            <div className="flex items-center space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 py-2.5 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <Button
                variant="danger"
                size="md"
                isLoading={deleting}
                onClick={() => handleDeleteListing(deleteConfirmId)}
                className="flex-1"
              >
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
