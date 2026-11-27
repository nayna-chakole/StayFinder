/**
 * ListingGrid Component
 * Responsive grid displaying collection of ListingCards
 */

import React from 'react';
import ListingCard from './ListingCard.jsx';
import { ListingGridSkeleton } from '../common/Loader.jsx';
import EmptyState from '../common/EmptyState.jsx';
import ErrorMessage from '../common/ErrorMessage.jsx';

export default function ListingGrid({
  listings = [],
  loading = false,
  error = null,
  isDbOffline = false,
  onRetry,
  onResetFilters,
}) {
  if (loading) {
    return <ListingGridSkeleton count={8} />;
  }

  if (error) {
    return (
      <div className="py-8">
        <ErrorMessage
          title="Could not load accommodations"
          message={error}
          onRetry={onRetry}
        />
        {isDbOffline && (
          <EmptyState
            title="Service temporarily unavailable"
            description="We are experiencing a temporary network interruption. Please tap retry to reload available stays."
            actionLabel="Retry Loading"
            onAction={onRetry}
          />
        )}
      </div>
    );
  }

  if (!listings || listings.length === 0) {
    return (
      <EmptyState
        title="No accommodations found"
        description="We couldn't find any stays matching your current filters. Try expanding your price range, choosing another destination, or resetting filters."
        actionLabel={onResetFilters ? 'Reset All Filters' : undefined}
        onAction={onResetFilters}
      />
    );
  }

  // Responsive balanced layout when result set has 1, 2, or 3 items so cards maintain perfect proportions without awkward isolation
  if (listings.length === 1) {
    return (
      <div className="max-w-md w-full">
        <ListingCard listing={listings[0]} />
      </div>
    );
  }

  if (listings.length === 2) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 max-w-2xl gap-x-6 gap-y-10">
        {listings.map((listing) => (
          <ListingCard key={listing.id || listing._id} listing={listing} />
        ))}
      </div>
    );
  }

  if (listings.length === 3) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 max-w-5xl gap-x-6 gap-y-10">
        {listings.map((listing) => (
          <ListingCard key={listing.id || listing._id} listing={listing} />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-10">
      {listings.map((listing) => (
        <ListingCard key={listing.id || listing._id} listing={listing} />
      ))}
    </div>
  );
}
