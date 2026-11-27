/**
 * StayFinder Main Application Component
 * Configures React Router, AuthProvider, layout boundaries, and route guards
 */

import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { CurrencyProvider } from './context/CurrencyContext.jsx';

// Layout
import Navbar from './components/layout/Navbar.jsx';
import Footer from './components/layout/Footer.jsx';

// Route Guards
import ProtectedRoute from './routes/ProtectedRoute.jsx';

// Pages
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import SearchResults from './pages/SearchResults.jsx';
import ListingDetails from './pages/ListingDetails.jsx';
import CreateListing from './pages/CreateListing.jsx';
import EditListing from './pages/EditListing.jsx';
import MyBookings from './pages/MyBookings.jsx';
import Checkout from './pages/Checkout.jsx';
import BookingConfirmation from './pages/BookingConfirmation.jsx';
import Wishlist from './pages/Wishlist.jsx';
import HostDashboard from './pages/HostDashboard.jsx';
import HostOnboarding from './pages/HostOnboarding.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import Profile from './pages/Profile.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CurrencyProvider>
          <div className="min-h-screen flex flex-col bg-white text-gray-900 selection:bg-rose-100 selection:text-rose-900">
          <Navbar />

          <div className="flex-1">
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/reset-password/:token" element={<ResetPassword />} />
              <Route path="/search" element={<SearchResults />} />
              <Route path="/listings/:id" element={<ListingDetails />} />
              <Route path="/wishlist" element={<Wishlist />} />

              {/* Protected Guest / Traveler Routes */}
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <Profile />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/my-bookings"
                element={
                  <ProtectedRoute>
                    <MyBookings />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/checkout"
                element={
                  <ProtectedRoute>
                    <Checkout />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/booking-confirmation/:bookingId"
                element={
                  <ProtectedRoute>
                    <BookingConfirmation />
                  </ProtectedRoute>
                }
              />

              {/* Protected Host Management Routes */}
              <Route
                path="/host/onboarding"
                element={
                  <ProtectedRoute>
                    <HostOnboarding />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/host/dashboard"
                element={
                  <ProtectedRoute requireHost={true}>
                    <HostDashboard />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/host/listings/new"
                element={
                  <ProtectedRoute requireHost={true}>
                    <CreateListing />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/host/listings/:id/edit"
                element={
                  <ProtectedRoute requireHost={true}>
                    <EditListing />
                  </ProtectedRoute>
                }
              />

              {/* Protected Administrator Approval Dashboard */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requireAdmin={true}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />

              {/* 404 Catch-All */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </div>

          <Footer />
        </div>
        </CurrencyProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
