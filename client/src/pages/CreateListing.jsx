/**
 * CreateListing Page
 * Allows authenticated hosts to publish new accommodations
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ListingForm from '../components/forms/ListingForm.jsx';
import listingService from '../services/listing.service.js';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import { Home } from 'lucide-react';

export default function CreateListing() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleCreate = async (listingData) => {
    setLoading(true);
    setError(null);
    try {
      const res = await listingService.createListing(listingData);
      const createdId = res?.data?.listing?.id || res?.data?.listing?._id;
      if (createdId) {
        navigate(`/listings/${createdId}`);
      } else {
        navigate('/host/dashboard');
      }
    } catch (err) {
      setError({
        message:
          err.message ||
          'Failed to create property. Verify your connection and role authorization.',
        errors: Array.isArray(err.errors) ? err.errors : null,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <div className="inline-flex items-center space-x-2 text-xs font-bold text-[#FF385C] uppercase tracking-wider mb-2">
            <Home className="w-4 h-4" />
            <span>Host Portal</span>
          </div>
          <h1 className="text-3xl font-extrabold text-gray-950 tracking-tight">
            Publish a New Accommodation
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Fill in property details, photography links, location coordinates, and pricing.
          </p>
        </div>

        {error && (
          <ErrorMessage
            title="Creation Error"
            message={error.message}
            errors={error.errors}
          />
        )}

        <ListingForm onSubmit={handleCreate} isLoading={loading} isEdit={false} />
      </div>
    </div>
  );
}
