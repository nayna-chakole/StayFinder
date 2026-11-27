/**
 * Reusable Loader Component & Skeleton
 */

import React from 'react';
import { Loader2 } from 'lucide-react';

export default function Loader({ size = 'md', text = 'Loading...' }) {
  const sizeMap = {
    sm: 'w-4 h-4',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
  };

  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 space-y-3">
      <Loader2 className={`${sizeMap[size] || sizeMap.md} animate-spin text-[#FF385C]` } />
      {text && <p className="text-xs font-medium text-gray-500 animate-pulse">{text}</p>}
    </div>
  );
}

export function ListingSkeleton() {
  return (
    <div className="animate-pulse space-y-3">
      <div className="w-full aspect-[4/3] bg-gray-200 rounded-2xl"></div>
      <div className="space-y-2">
        <div className="h-4 bg-gray-200 rounded w-3/4"></div>
        <div className="h-3 bg-gray-200 rounded w-1/2"></div>
        <div className="h-4 bg-gray-200 rounded w-1/4 mt-2"></div>
      </div>
    </div>
  );
}

export function ListingGridSkeleton({ count = 8 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
      {Array.from({ length: count }).map((_, i) => (
        <ListingSkeleton key={i} />
      ))}
    </div>
  );
}
