/**
 * NotFound 404 Page
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, Home } from 'lucide-react';
import Button from '../components/common/Button.jsx';

export default function NotFound() {
  return (
    <div className="min-h-[75vh] flex flex-col items-center justify-center text-center px-4 py-16 bg-white">
      <div className="w-16 h-16 rounded-3xl bg-rose-50 text-[#FF385C] flex items-center justify-center mb-6 shadow-sm">
        <Compass className="w-8 h-8 stroke-[2]" />
      </div>

      <span className="text-xs font-bold uppercase tracking-wider text-rose-600 mb-2">
        Error 404
      </span>
      <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-950 tracking-tight mb-3">
        Page Not Found
      </h1>
      <p className="text-sm text-gray-600 max-w-md mx-auto mb-8 leading-relaxed">
        We can't seem to find the page you're looking for. It may have moved or no longer exists.
      </p>

      <Link to="/">
        <Button variant="primary" icon={Home}>
          Back to Explore
        </Button>
      </Link>
    </div>
  );
}
