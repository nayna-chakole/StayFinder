/**
 * Reusable Error Alert & Error Banner Component
 */

import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

export default function ErrorMessage({
  title = 'Something went wrong',
  message,
  errors,
  onRetry,
  className = '',
}) {
  if (!message && (!errors || errors.length === 0)) return null;

  return (
    <div
      className={`rounded-2xl bg-rose-50 border border-rose-200 p-4 sm:p-5 text-rose-900 ${className}`}
      role="alert"
    >
      <div className="flex items-start space-x-3">
        <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
        <div className="flex-1 text-sm">
          <h4 className="font-semibold text-rose-950">{title}</h4>
          {message && <p className="mt-1 text-xs text-rose-800 leading-relaxed">{message}</p>}

          {errors && Array.isArray(errors) && errors.length > 0 && (
            <ul className="mt-2 list-disc list-inside space-y-1 text-xs text-rose-800">
              {errors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          )}

          {onRetry && (
            <button
              onClick={onRetry}
              className="mt-3 inline-flex items-center space-x-1.5 text-xs font-semibold text-rose-900 hover:text-black underline cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Try again</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
