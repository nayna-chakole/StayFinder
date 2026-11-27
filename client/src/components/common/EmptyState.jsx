/**
 * Reusable EmptyState Component
 */

import React from 'react';
import { Compass, Database, SearchX, PlusCircle } from 'lucide-react';
import Button from './Button.jsx';

export default function EmptyState({
  icon: Icon = SearchX,
  title = 'No results found',
  description = 'Try adjusting your search criteria or removing some filters to discover more stays.',
  actionLabel,
  onAction,
  isDbNotice = false,
  className = '',
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center py-16 px-6 max-w-lg mx-auto ${className}`}
    >
      <div className="w-16 h-16 rounded-2xl bg-rose-50 text-[#FF385C] flex items-center justify-center mb-5 shadow-xs">
        <Icon className="w-8 h-8 stroke-[1.8]" />
      </div>

      <h3 className="text-xl font-bold text-gray-900 mb-2">{title}</h3>
      <p className="text-sm text-gray-600 leading-relaxed mb-6">{description}</p>

      {actionLabel && onAction && (
        <Button variant="primary" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
