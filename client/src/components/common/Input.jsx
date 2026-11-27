/**
 * Reusable Form Input Component
 */

import React, { forwardRef } from 'react';

export const Input = forwardRef(
  (
    {
      label,
      name,
      type = 'text',
      placeholder = '',
      error,
      helperText,
      required = false,
      disabled = false,
      className = '',
      containerClassName = '',
      icon: Icon,
      rightElement,
      ...props
    },
    ref
  ) => {
    return (
      <div className={`w-full ${containerClassName}`}>
        {label && (
          <label
            htmlFor={name}
            className="block text-xs font-semibold text-gray-700 mb-1.5"
          >
            {label} {required && <span className="text-[#FF385C]">*</span>}
          </label>
        )}

        <div className="relative rounded-xl shadow-xs">
          {Icon && (
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
              <Icon className="w-4 h-4" />
            </div>
          )}

          <input
            ref={ref}
            id={name}
            name={name}
            type={type}
            placeholder={placeholder}
            disabled={disabled}
            required={required}
            className={`w-full rounded-xl border transition-all text-sm py-2.5 px-3.5 text-gray-900 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#FF385C] focus:border-transparent disabled:bg-gray-50 disabled:text-gray-500 ${
              Icon ? 'pl-10' : ''
            } ${rightElement ? 'pr-11' : ''} ${
              error
                ? 'border-red-400 focus:ring-red-400'
                : 'border-gray-300 hover:border-gray-400'
            } ${className}`}
            {...props}
          />

          {rightElement && (
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
              {rightElement}
            </div>
          )}
        </div>

        {error ? (
          <p className="mt-1.5 text-xs text-red-600 font-medium">{error}</p>
        ) : helperText ? (
          <p className="mt-1 text-xs text-gray-500">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';

export default Input;
