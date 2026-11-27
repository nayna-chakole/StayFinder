/**
 * EditListing Page
 * Allows property owners to update existing listing details
 */

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import ListingForm from '../components/forms/ListingForm.jsx';
import listingService from '../services/listing.service.js';
import useAuth from '../hooks/useAuth.js';
import Loader from '../components/common/Loader.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import { Edit3 } from 'lucide-react';

export default function EditListing() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [initialData, setInitialData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchListing = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await listingService.getListingById(id);
        const listing = res?.data?.listing;
        if (!listing) {
          setError({ message: 'Property not found', errors: null });
          return;
        }

        // Verify ownership (admins may also edit)
        const hostId = listing.host?.id || listing.host?._id || listing.host;
        const currentUserId = user?.id || user?._id;
        if (hostId && currentUserId && String(hostId) !== String(currentUserId) && user?.role !== 'admin') {
          setError({ message: 'Forbidden. You can only edit properties that you own.', errors: null });
          return;
        }

        setInitialData(listing);
      } catch (err) {
        setError({
          message: err.message || 'Unable to retrieve listing for editing.',
          errors: Array.isArray(err.errors) ? err.errors : null,
        });
      } finally {
        setLoading(false);
      }
    };

    fetchListing();
  }, [id, user]);

  const handleUpdate = async (updateData) => {
    setSaving(true);
    setError(null);
    try {
      await listingService.updateListing(id, updateData);
      navigate(`/listings/${id}`);
    } catch (err) {
      setError({
        message: err.message || 'Failed to update property.',
        errors: Array.isArray(err.errors) ? err.errors : null,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <Loader size="lg" text="Loading property details..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <div className="inline-flex items-center space-x-2 text-xs font-bold text-[#FF385C] uppercase tracking-wider mb-2">
            <Edit3 className="w-4 h-4" />
            <span>Edit Property</span>
          </div>
          <h1 className="text-3xl font-extrabold text-gray-950 tracking-tight">
            Update Listing Information
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Modify pricing, descriptions, capacity, or property photography.
          </p>
        </div>

        {error && (
          <ErrorMessage
            title="Notice"
            message={typeof error === 'string' ? error : error.message}
            errors={typeof error === 'string' ? null : error.errors}
          />
        )}

        {initialData && (
          <ListingForm
            initialData={initialData}
            onSubmit={handleUpdate}
            isLoading={saving}
            isEdit={true}
          />
        )}
      </div>
    </div>
  );
}
