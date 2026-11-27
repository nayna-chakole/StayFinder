/**
 * StayFinder Protected Admin Approval Dashboard Page (/admin)
 * Dedicated administrator console for host verification, identity document review,
 * and property listing moderation before publication.
 */

import React from 'react';
import { Link } from 'react-router-dom';
import AdminApprovalPanel from '../components/admin/AdminApprovalPanel.jsx';
import { ShieldCheck, ArrowLeft } from 'lucide-react';

export default function AdminDashboard() {
  return (
    <div className="min-h-screen bg-gray-50/60 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-[#FF385C]">
              <ShieldCheck className="w-4 h-4" />
              <span>Trust, Safety & Compliance</span>
            </div>
            <h1 className="text-3xl font-extrabold text-gray-950 tracking-tight mt-1">
              Admin Approval Dashboard
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">
              Review host onboarding applications, inspect private identity verification documents, and moderate new property listings before public publication.
            </p>
          </div>

          <Link
            to="/host/dashboard"
            className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-2xl bg-white border border-gray-200 hover:bg-gray-100 text-xs font-bold text-gray-800 transition self-start"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </Link>
        </div>

        <AdminApprovalPanel />
      </div>
    </div>
  );
}
