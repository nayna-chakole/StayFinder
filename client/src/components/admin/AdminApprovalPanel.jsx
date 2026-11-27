/**
 * StayFinder AdminApprovalPanel Component
 * Reusable administrator moderation center for:
 * 1. Reviewing Host Applications & Private Government Identity Verification Documents
 * 2. Approving or rejecting Host Applications with mandatory feedback
 * 3. Reviewing and moderating Property Listings (Pending / Approved / Rejected)
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import adminService from '../../services/admin.service.js';
import useAuth from '../../hooks/useAuth.js';
import Loader from '../common/Loader.jsx';
import ErrorMessage from '../common/ErrorMessage.jsx';
import EmptyState from '../common/EmptyState.jsx';
import Button from '../common/Button.jsx';
import { formatDate } from '../../utils/formatDate.js';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Eye,
  Check,
  X,
  AlertTriangle,
  Home,
  FileCheck2,
  UserCheck,
  Lock,
  ExternalLink,
  Clock,
  Sparkles,
} from 'lucide-react';

const DOC_TYPE_LABELS = {
  passport: 'Passport',
  drivers_license: "Driver's License",
  national_id: 'National ID Card',
};

export default function AdminApprovalPanel({ onListingModerated }) {
  const { user } = useAuth();
  const [sectionTab, setSectionTab] = useState('hosts'); // 'hosts' | 'listings'

  // Host Applications state
  const [adminHosts, setAdminHosts] = useState([]);
  const [adminApplications, setAdminApplications] = useState([]);
  const [hostFilter, setHostFilter] = useState('all'); // 'all' | 'pending' | 'approved' | 'rejected'
  const [hostsLoading, setHostsLoading] = useState(false);

  // Listing Review state
  const [adminListings, setAdminListings] = useState([]);
  const [listingFilter, setListingFilter] = useState('pending'); // 'all' | 'pending' | 'approved' | 'rejected'
  const [listingsLoading, setListingsLoading] = useState(false);

  // Feedback / Alerts
  const [actionSuccess, setActionSuccess] = useState(null);
  const [error, setError] = useState(null);

  // Application Review Modal & Authenticated Private ID Document Blob URL
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [idDocPreviewUrl, setIdDocPreviewUrl] = useState(null);
  const [idDocLoading, setIdDocLoading] = useState(false);
  const [idDocError, setIdDocError] = useState(null);
  const [identityRejectReason, setIdentityRejectReason] = useState('');
  const [showIdRejectBox, setShowIdRejectBox] = useState(false);

  // Application/Listing Rejection Reason Modal
  const [rejectModalTarget, setRejectModalTarget] = useState(null); // { type: 'app' | 'host' | 'listing', id, name }
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [rejectIdentityToo, setRejectIdentityToo] = useState(false);
  const [rejecting, setRejecting] = useState(false);

  const showToast = (msg) => {
    setActionSuccess(msg);
    setTimeout(() => setActionSuccess(null), 4500);
  };

  const fetchHostsAndApplications = useCallback(async () => {
    if (user?.role !== 'admin') return;
    setHostsLoading(true);
    setError(null);
    try {
      const [hostsRes, appsRes] = await Promise.allSettled([
        adminService.getHostApplications(hostFilter),
        adminService.getApplications(hostFilter),
      ]);

      if (hostsRes.status === 'fulfilled' && hostsRes.value?.data?.hosts) {
        setAdminHosts(hostsRes.value.data.hosts);
      }
      if (appsRes.status === 'fulfilled' && appsRes.value?.data?.applications) {
        setAdminApplications(appsRes.value.data.applications);
      }
    } catch (err) {
      setError(err.message || 'Failed to load host verification requests.');
    } finally {
      setHostsLoading(false);
    }
  }, [user?.role, hostFilter]);

  const fetchListingsForModeration = useCallback(async () => {
    if (user?.role !== 'admin') return;
    setListingsLoading(true);
    setError(null);
    try {
      const res = await adminService.getAdminListings(listingFilter);
      if (res?.data?.listings) {
        setAdminListings(res.data.listings);
      }
    } catch (err) {
      setError(err.message || 'Failed to load listings for review.');
    } finally {
      setListingsLoading(false);
    }
  }, [user?.role, listingFilter]);

  useEffect(() => {
    fetchHostsAndApplications();
  }, [fetchHostsAndApplications]);

  useEffect(() => {
    fetchListingsForModeration();
  }, [fetchListingsForModeration]);

  // Securely stream private ID image into a revocable Blob URL when modal opens
  useEffect(() => {
    let active = true;
    let createdObjectUrl = null;

    const loadIdImage = async () => {
      const filename = selectedApplication?.identityVerification?.documentFile;
      if (!filename) {
        setIdDocPreviewUrl(null);
        setIdDocError(null);
        return;
      }

      setIdDocLoading(true);
      setIdDocError(null);
      try {
        const blobData = await adminService.fetchAdminIdentityDocumentBlob(filename);
        if (!active) return;
        const blob = blobData instanceof Blob ? blobData : new Blob([blobData]);
        createdObjectUrl = URL.createObjectURL(blob);
        setIdDocPreviewUrl(createdObjectUrl);
      } catch (err) {
        if (active) {
          setIdDocError(err.message || 'Unable to retrieve encrypted identity document preview.');
        }
      } finally {
        if (active) setIdDocLoading(false);
      }
    };

    setShowIdRejectBox(false);
    setIdentityRejectReason('');
    loadIdImage();

    return () => {
      active = false;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [selectedApplication]);

  const handleUpdateHostStatus = async (hostId, nextStatus, reason = '') => {
    setError(null);
    try {
      await adminService.updateHostStatus(hostId, nextStatus, reason);
      showToast(`Host account status updated to "${nextStatus}".`);
      await fetchHostsAndApplications();
      await fetchListingsForModeration();
      if (onListingModerated) onListingModerated();
    } catch (err) {
      setError(err.message || 'Failed to update host status.');
    }
  };

  const handleApproveApplication = async (appId) => {
    setError(null);
    try {
      await adminService.approveApplication(appId);
      showToast('Host application approved and accommodation listing published.');
      setSelectedApplication(null);
      await fetchHostsAndApplications();
      await fetchListingsForModeration();
      if (onListingModerated) onListingModerated();
    } catch (err) {
      setError(err.message || 'Failed to approve host application.');
    }
  };

  const handleVerifyIdentity = async (appId, status, reason = '') => {
    setError(null);
    try {
      const res = await adminService.verifyApplicationIdentity(appId, status, reason);
      if (res?.data?.application) {
        setSelectedApplication(res.data.application);
      }
      setShowIdRejectBox(false);
      setIdentityRejectReason('');
      showToast(`Identity document marked as "${status}".`);
      await fetchHostsAndApplications();
    } catch (err) {
      setError(err.message || 'Failed to update identity verification status.');
    }
  };

  const handleApproveListing = async (listingId) => {
    setError(null);
    try {
      await adminService.approveListing(listingId);
      showToast('Property listing approved and published to public search.');
      await fetchListingsForModeration();
      if (onListingModerated) onListingModerated();
    } catch (err) {
      setError(err.message || 'Failed to approve property listing.');
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectionReasonInput.trim()) {
      setError('A rejection reason is required so the host knows what to improve.');
      return;
    }

    setRejecting(true);
    setError(null);
    try {
      if (rejectModalTarget.type === 'app') {
        await adminService.rejectApplication(
          rejectModalTarget.id,
          rejectionReasonInput.trim(),
          rejectIdentityToo
        );
        setSelectedApplication(null);
      } else if (rejectModalTarget.type === 'host') {
        await adminService.updateHostStatus(
          rejectModalTarget.id,
          'rejected',
          rejectionReasonInput.trim()
        );
      } else if (rejectModalTarget.type === 'listing') {
        await adminService.rejectListing(rejectModalTarget.id, rejectionReasonInput.trim());
      }

      showToast(
        rejectModalTarget.type === 'listing'
          ? 'Property listing rejected and hidden from public search.'
          : 'Host application rejected with explanation saved.'
      );
      setRejectModalTarget(null);
      setRejectionReasonInput('');
      setRejectIdentityToo(false);
      await fetchHostsAndApplications();
      await fetchListingsForModeration();
      if (onListingModerated) onListingModerated();
    } catch (err) {
      setError(err.message || 'Failed to submit rejection.');
    } finally {
      setRejecting(false);
    }
  };

  const renderIdentityBadge = (idStatus) => {
    if (idStatus === 'verified') {
      return (
        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <UserCheck className="w-3 h-3" />
          <span>ID Verified</span>
        </span>
      );
    }
    if (idStatus === 'pending') {
      return (
        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
          <Clock className="w-3 h-3" />
          <span>ID Pending</span>
        </span>
      );
    }
    if (idStatus === 'rejected') {
      return (
        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
          <XCircle className="w-3 h-3" />
          <span>ID Rejected</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-500 border border-gray-200">
        No ID Submitted
      </span>
    );
  };

  if (user?.role !== 'admin') {
    return null;
  }

  return (
    <div className="space-y-6">
      {actionSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs font-semibold flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {error && <ErrorMessage title="Moderation Notice" message={error} />}

      {/* Sub-navigation between Host Verification and Listing Review */}
      <div className="flex flex-wrap items-center gap-3 border-b border-gray-200 pb-3">
        <button
          type="button"
          onClick={() => setSectionTab('hosts')}
          className={`inline-flex items-center space-x-2 px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer ${
            sectionTab === 'hosts'
              ? 'bg-gray-950 text-white shadow-xs'
              : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
          }`}
        >
          <ShieldCheck className="w-4 h-4 text-[#FF385C]" />
          <span>
            Host Applications & ID Verification ({adminHosts.filter((h) => h.hostStatus === 'pending').length} Pending)
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSectionTab('listings')}
          className={`inline-flex items-center space-x-2 px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer ${
            sectionTab === 'listings'
              ? 'bg-gray-950 text-white shadow-xs'
              : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
          }`}
        >
          <Home className="w-4 h-4 text-[#FF385C]" />
          <span>
            Listing Moderation ({adminListings.filter((l) => l.approvalStatus === 'pending').length} in Queue)
          </span>
        </button>
      </div>

      {/* SECTION 1: HOST APPLICATIONS & IDENTITY VERIFICATION */}
      {sectionTab === 'hosts' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: 'all', label: `All (${adminHosts.length})` },
              { key: 'pending', label: `Pending (${adminHosts.filter((h) => h.hostStatus === 'pending').length})` },
              { key: 'approved', label: `Approved (${adminHosts.filter((h) => h.hostStatus === 'approved').length})` },
              { key: 'rejected', label: `Rejected (${adminHosts.filter((h) => h.hostStatus === 'rejected').length})` },
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setHostFilter(f.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  hostFilter === f.key
                    ? 'bg-gray-950 text-white'
                    : 'bg-white text-gray-700 border border-gray-200 hover:border-gray-400'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {hostsLoading ? (
            <div className="py-12 flex justify-center">
              <Loader text="Loading host applications..." />
            </div>
          ) : adminHosts.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="No host applications found"
              description="There are currently no host accounts matching the selected filter."
            />
          ) : (
            <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-gray-600">
                  <thead className="bg-gray-50/80 text-[11px] font-bold uppercase tracking-wider text-gray-500 border-b border-gray-200">
                    <tr>
                      <th className="py-3.5 px-5">Host Applicant</th>
                      <th className="py-3.5 px-5">Identity Status</th>
                      <th className="py-3.5 px-5">Registered</th>
                      <th className="py-3.5 px-5">Listings</th>
                      <th className="py-3.5 px-5">Host Status</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {adminHosts.map((h) => {
                      const hostId = h.id || h._id;
                      const matchingApp = adminApplications.find(
                        (app) => (app.applicant?._id || app.applicant?.id || app.applicant) === hostId
                      );
                      const idStatus =
                        h.identityVerification?.status ||
                        matchingApp?.identityVerification?.status ||
                        'none';

                      return (
                        <tr key={hostId} className="hover:bg-gray-50/60 transition">
                          <td className="py-4 px-5">
                            <div className="flex items-center space-x-3">
                              <div className="w-8 h-8 rounded-full bg-rose-50 text-[#FF385C] font-bold flex items-center justify-center shrink-0 overflow-hidden">
                                {h.avatar ? (
                                  <img src={h.avatar} alt={h.name} className="w-full h-full object-cover" />
                                ) : (
                                  h.name?.charAt(0) || 'H'
                                )}
                              </div>
                              <div>
                                <p className="font-bold text-gray-950">{h.name}</p>
                                <p className="text-[11px] text-gray-400">{h.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-5">{renderIdentityBadge(idStatus)}</td>
                          <td className="py-4 px-5 text-[11px]">
                            {formatDate(h.createdAt || new Date())}
                          </td>
                          <td className="py-4 px-5 font-semibold text-gray-800">
                            {h.listingsCount || 0}
                          </td>
                          <td className="py-4 px-5">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize ${
                                h.hostStatus === 'approved'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : h.hostStatus === 'rejected'
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}
                            >
                              {h.hostStatus || 'pending'}
                            </span>
                          </td>
                          <td className="py-4 px-5 text-right space-x-2 whitespace-nowrap">
                            {matchingApp && (
                              <button
                                type="button"
                                onClick={() => setSelectedApplication(matchingApp)}
                                className="inline-flex items-center space-x-1 px-3 py-1 rounded-xl text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition cursor-pointer"
                                title="Review Submitted Property Details, Photos, and ID Document"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Review Details & ID</span>
                              </button>
                            )}

                            {h.hostStatus !== 'approved' && (
                              <button
                                type="button"
                                onClick={() =>
                                  matchingApp
                                    ? handleApproveApplication(matchingApp.id)
                                    : handleUpdateHostStatus(hostId, 'approved')
                                }
                                className="inline-flex items-center space-x-1 px-3 py-1 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition cursor-pointer shadow-xs"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Approve</span>
                              </button>
                            )}
                            {h.hostStatus !== 'rejected' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectModalTarget({
                                    type: matchingApp ? 'app' : 'host',
                                    id: matchingApp ? matchingApp.id : hostId,
                                    name: h.name,
                                    hasIdDoc: Boolean(matchingApp?.identityVerification?.documentFile),
                                  });
                                  setRejectionReasonInput('');
                                  setRejectIdentityToo(false);
                                }}
                                className="inline-flex items-center space-x-1 px-3 py-1 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: LISTING REVIEW & MODERATION */}
      {sectionTab === 'listings' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: 'pending', label: 'Pending Review' },
              { key: 'approved', label: 'Approved' },
              { key: 'rejected', label: 'Rejected' },
              { key: 'all', label: 'All Listings' },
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

          {listingsLoading ? (
            <div className="py-12 flex justify-center">
              <Loader text="Loading property listings..." />
            </div>
          ) : adminListings.length === 0 ? (
            <EmptyState
              icon={Home}
              title="No listings in this queue"
              description={`There are no property listings with status "${listingFilter}".`}
            />
          ) : (
            <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-xs divide-y divide-gray-100">
              {adminListings.map((l) => {
                const lId = l.id || l._id;
                const status = l.approvalStatus || 'approved';

                return (
                  <div
                    key={lId}
                    className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-gray-50/50 transition"
                  >
                    <div className="flex items-start space-x-4 min-w-0 flex-1">
                      <img
                        src={l.images?.[0] || ''}
                        alt={l.title}
                        className="w-24 h-20 rounded-2xl object-cover bg-gray-100 border border-gray-200 shrink-0"
                        onError={(e) => {
                          e.target.src =
                            'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=400&q=80';
                        }}
                      />
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize ${
                              status === 'approved'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : status === 'rejected'
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {status}
                          </span>
                          {renderIdentityBadge(l.host?.identityVerification?.status)}
                          <span className="text-[11px] text-gray-500">
                            Host: <b>{l.host?.name || 'Host'}</b> ({l.host?.email})
                          </span>
                        </div>

                        <h4 className="font-bold text-gray-950 text-sm truncate">{l.title}</h4>
                        <p className="text-xs text-gray-500">
                          {l.location?.city}, {l.location?.country} · ${l.pricePerNight}/night · Max {l.maxGuests} guests
                        </p>
                        {status === 'rejected' && l.rejectionReason && (
                          <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-100 rounded-lg px-2.5 py-1 mt-1">
                            <b>Rejection Reason:</b> {l.rejectionReason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Link
                        to={`/listings/${lId}`}
                        className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </Link>

                      {status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleApproveListing(lId)}
                          className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approve Listing</span>
                        </button>
                      )}

                      {status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => {
                            setRejectModalTarget({
                              type: 'listing',
                              id: lId,
                              name: l.title,
                            });
                            setRejectionReasonInput('');
                          }}
                          className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ADMIN APPLICATION & IDENTITY DOCUMENT INSPECTION MODAL */}
      {selectedApplication && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto border border-gray-200">
            <div className="flex items-start justify-between">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-rose-50 text-[#FF385C] border border-rose-200">
                  {selectedApplication.propertyType}
                </span>
                <h3 className="text-xl font-black text-gray-950 mt-1">
                  {selectedApplication.title}
                </h3>
                <p className="text-xs text-gray-500">
                  Applicant: <b>{selectedApplication.contactInfo?.fullName || selectedApplication.applicant?.name}</b> · {selectedApplication.location?.city}, {selectedApplication.location?.country}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedApplication(null)}
                className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Government Identity Verification Inspection Box */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center space-x-2">
                  <Lock className="w-4 h-4 text-slate-700" />
                  <span className="font-bold text-slate-900">Private Host Identity Verification</span>
                </div>
                {renderIdentityBadge(selectedApplication.identityVerification?.status)}
              </div>

              {selectedApplication.identityVerification?.documentFile ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white p-3 rounded-xl border border-slate-200">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-gray-400">Legal Name</span>
                      <p className="font-bold text-gray-900 mt-0.5">
                        {selectedApplication.identityVerification.legalName || '—'}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-gray-400">Document Type</span>
                      <p className="font-bold text-gray-900 mt-0.5">
                        {DOC_TYPE_LABELS[selectedApplication.identityVerification.documentType] ||
                          selectedApplication.identityVerification.documentType ||
                          'Government ID'}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-gray-400">Issuing Country</span>
                      <p className="font-bold text-gray-900 mt-0.5">
                        {selectedApplication.identityVerification.issuingCountry || '—'}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-gray-400">ID Last 4</span>
                      <p className="font-mono font-bold text-gray-900 mt-0.5">
                        •••• {selectedApplication.identityVerification.documentNumberLast4 || '----'}
                      </p>
                    </div>
                  </div>

                  {/* Authenticated Private Image Preview */}
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="text-[10px] font-bold uppercase text-gray-400 mb-2">
                      Uploaded Government ID Document (Admin-Only Access)
                    </p>
                    {idDocLoading ? (
                      <div className="py-6 flex justify-center">
                        <Loader size="sm" text="Decrypting secure document preview..." />
                      </div>
                    ) : idDocError ? (
                      <p className="text-rose-600 text-xs">{idDocError}</p>
                    ) : idDocPreviewUrl ? (
                      <img
                        src={idDocPreviewUrl}
                        alt="Submitted Government ID"
                        className="max-h-56 mx-auto rounded-lg border border-gray-200 object-contain"
                      />
                    ) : null}
                  </div>

                  {/* Separate Identity Approve / Reject Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center space-x-2">
                      {selectedApplication.identityVerification.status !== 'verified' && (
                        <button
                          type="button"
                          onClick={() => handleVerifyIdentity(selectedApplication.id, 'verified')}
                          className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer"
                        >
                          <FileCheck2 className="w-3.5 h-3.5" />
                          <span>Mark ID Verified</span>
                        </button>
                      )}
                      {selectedApplication.identityVerification.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => setShowIdRejectBox(!showIdRejectBox)}
                          className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject ID Document</span>
                        </button>
                      )}
                    </div>
                    {selectedApplication.identityVerification.rejectionReason && (
                      <span className="text-[11px] text-rose-700">
                        ID Note: {selectedApplication.identityVerification.rejectionReason}
                      </span>
                    )}
                  </div>

                  {showIdRejectBox && (
                    <div className="p-3 bg-white rounded-xl border border-rose-200 space-y-2">
                      <input
                        type="text"
                        value={identityRejectReason}
                        onChange={(e) => setIdentityRejectReason(e.target.value)}
                        placeholder="Reason for rejecting ID document (e.g. Expired ID or unreadable text)..."
                        className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs focus:outline-hidden focus:ring-2 focus:ring-[#FF385C]"
                      />
                      <div className="flex justify-end space-x-2">
                        <button
                          type="button"
                          onClick={() => setShowIdRejectBox(false)}
                          className="px-3 py-1 text-xs text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            identityRejectReason.trim() &&
                            handleVerifyIdentity(
                              selectedApplication.id,
                              'rejected',
                              identityRejectReason.trim()
                            )
                          }
                          className="px-3 py-1 text-xs font-bold bg-rose-600 text-white rounded-lg cursor-pointer"
                        >
                          Save ID Rejection
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-gray-500 text-xs">
                  No government ID document uploaded with this application.
                </p>
              )}
            </div>

            {/* Photo Gallery Grid */}
            {selectedApplication.images && selectedApplication.images.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase text-gray-400">
                  Property Photographs ({selectedApplication.images.length})
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {selectedApplication.images.map((img, idx) => (
                    <div key={idx} className="rounded-xl overflow-hidden aspect-4/3 bg-gray-100 border border-gray-200">
                      <img src={img} alt={`Property ${idx + 1}`} className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Details Breakdown */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-gray-50 p-4 rounded-2xl border border-gray-200 text-xs">
              <div>
                <span className="text-[10px] text-gray-400 uppercase font-bold">Nightly Rate</span>
                <p className="font-bold text-gray-950 mt-0.5">${selectedApplication.pricing?.pricePerNight} / night</p>
              </div>
              <div>
                <span className="text-[10px] text-gray-400 uppercase font-bold">Capacity</span>
                <p className="font-bold text-gray-950 mt-0.5">{selectedApplication.capacity?.maxGuests} guests</p>
              </div>
              <div>
                <span className="text-[10px] text-gray-400 uppercase font-bold">Bedrooms & Beds</span>
                <p className="font-bold text-gray-950 mt-0.5">
                  {selectedApplication.capacity?.bedrooms} bed · {selectedApplication.capacity?.beds} beds
                </p>
              </div>
              <div>
                <span className="text-[10px] text-gray-400 uppercase font-bold">Baths</span>
                <p className="font-bold text-gray-950 mt-0.5">{selectedApplication.capacity?.bathrooms} bathrooms</p>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1 text-xs">
              <span className="text-[10px] font-bold uppercase text-gray-400">Description</span>
              <p className="text-gray-700 leading-relaxed bg-gray-50 p-3 rounded-xl border border-gray-100">
                {selectedApplication.description}
              </p>
            </div>

            {/* Contact Info */}
            <div className="bg-rose-50/50 p-4 rounded-2xl border border-rose-100 text-xs space-y-1">
              <span className="text-[10px] font-bold uppercase text-[#FF385C]">Applicant Contact Details</span>
              <p className="font-bold text-gray-950">
                {selectedApplication.contactInfo?.fullName} · {selectedApplication.contactInfo?.phone}
              </p>
              <p className="text-gray-600">{selectedApplication.contactInfo?.email}</p>
              {selectedApplication.contactInfo?.hostStory && (
                <p className="text-gray-700 italic pt-1">"{selectedApplication.contactInfo.hostStory}"</p>
              )}
            </div>

            {/* Modal Actions */}
            <div className="pt-2 flex items-center justify-end space-x-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => {
                  setRejectModalTarget({
                    type: 'app',
                    id: selectedApplication.id,
                    name: selectedApplication.contactInfo?.fullName || 'Applicant',
                    hasIdDoc: Boolean(selectedApplication.identityVerification?.documentFile),
                  });
                  setRejectionReasonInput('');
                  setRejectIdentityToo(false);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition cursor-pointer"
              >
                Reject with Reason
              </button>

              <Button
                variant="primary"
                size="md"
                onClick={() => handleApproveApplication(selectedApplication.id)}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                <Check className="w-4 h-4 mr-1" />
                <span>Approve & Activate Listing</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* REJECTION REASON MODAL (Shared for Applications, Hosts, and Listings) */}
      {rejectModalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-gray-200">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-gray-950 text-base">
                  {rejectModalTarget.type === 'listing' ? 'Reject Property Listing' : 'Reject Host Application'}
                </h3>
                <p className="text-xs text-gray-500">{rejectModalTarget.name}</p>
              </div>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              Provide a clear reason for this rejection. The message will be visible to the host so they can update details or re-submit.
            </p>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Rejection Reason <span className="text-[#FF385C]">*</span>
              </label>
              <textarea
                rows={3}
                value={rejectionReasonInput}
                onChange={(e) => setRejectionReasonInput(e.target.value)}
                placeholder="e.g. Please upload a clearer photo of your government ID or interior rooms."
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#FF385C]"
              />
            </div>

            {rejectModalTarget.type === 'app' && rejectModalTarget.hasIdDoc && (
              <label className="flex items-center space-x-2 text-xs text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rejectIdentityToo}
                  onChange={(e) => setRejectIdentityToo(e.target.checked)}
                  className="rounded-sm text-[#FF385C] focus:ring-[#FF385C]"
                />
                <span>Also mark submitted identity document as rejected</span>
              </label>
            )}

            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setRejectModalTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition cursor-pointer"
              >
                Cancel
              </button>
              <Button
                variant="danger"
                size="md"
                isLoading={rejecting}
                onClick={handleConfirmReject}
              >
                Confirm Rejection
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
