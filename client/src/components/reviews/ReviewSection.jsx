/**
 * StayFinder ReviewSection Component
 * Displays authentic verified guest reviews, star rating distribution breakdown,
 * and gated review submission for eligible guests with completed stays.
 */

import React, { useState, useEffect } from 'react';
import reviewService from '../../services/review.service.js';
import useAuth from '../../hooks/useAuth.js';
import Button from '../common/Button.jsx';
import ErrorMessage from '../common/ErrorMessage.jsx';
import Loader from '../common/Loader.jsx';
import { formatDate } from '../../utils/formatDate.js';
import {
  Star,
  MessageSquare,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  Sparkles,
} from 'lucide-react';

export default function ReviewSection({ listingId, hostId, onReviewAdded }) {
  const { user, isAuthenticated } = useAuth();

  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState({
    totalReviews: 0,
    averageRating: 0,
    breakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Review eligibility state
  const [eligibility, setEligibility] = useState({
    isEligible: false,
    eligibleBookingId: null,
    reason: '',
  });
  const [checkingEligibility, setCheckingEligibility] = useState(false);

  // Form submission state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const fetchReviews = async () => {
    try {
      const res = await reviewService.getListingReviews(listingId);
      if (res?.data) {
        setReviews(res.data.reviews || []);
        if (res.data.stats) {
          setStats(res.data.stats);
        }
      }
    } catch (err) {
      console.warn('Failed to load reviews:', err);
      setError('Could not retrieve reviews for this property.');
    } finally {
      setLoading(false);
    }
  };

  const verifyEligibility = async () => {
    if (!isAuthenticated) {
      setEligibility({ isEligible: false, eligibleBookingId: null, reason: '' });
      return;
    }

    setCheckingEligibility(true);
    try {
      const res = await reviewService.checkEligibility(listingId);
      if (res?.data) {
        setEligibility(res.data);
      }
    } catch (err) {
      setEligibility({ isEligible: false, eligibleBookingId: null, reason: '' });
    } finally {
      setCheckingEligibility(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchReviews();
  }, [listingId]);

  useEffect(() => {
    verifyEligibility();
  }, [listingId, isAuthenticated, user]);

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!comment || comment.trim().length < 5) {
      setSubmitError('Please write a review comment of at least 5 characters.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const payload = {
        listingId,
        rating,
        comment: comment.trim(),
        bookingId: eligibility.eligibleBookingId,
      };

      const res = await reviewService.createReview(payload);
      if (res?.data) {
        setSubmitSuccess(true);
        setComment('');
        // Refresh reviews & eligibility
        await fetchReviews();
        await verifyEligibility();
        if (onReviewAdded) {
          onReviewAdded(res.data.stats);
        }
      }
    } catch (err) {
      setSubmitError(err.message || 'Failed to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  const total = stats.totalReviews || 0;
  const avg = stats.averageRating || 0;
  const breakdown = stats.breakdown || { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

  return (
    <section id="reviews" className="space-y-8 pt-8 border-t border-gray-100">
      {/* Header and Aggregate Stats */}
      <div className="space-y-6">
        <div className="flex items-baseline space-x-3">
          <div className="flex items-center space-x-1.5 text-2xl font-black text-gray-950">
            <Star className="w-6 h-6 fill-amber-400 stroke-amber-400" />
            <span>{total > 0 ? avg.toFixed(2) : 'No reviews'}</span>
          </div>
          {total > 0 && (
            <>
              <span className="text-gray-300 font-bold">·</span>
              <span className="text-xl font-bold text-gray-900">
                {total} review{total === 1 ? '' : 's'}
              </span>
            </>
          )}
        </div>

        {/* Star Rating Breakdown Bar Charts */}
        {total > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 max-w-2xl bg-gray-50/70 p-5 rounded-2xl border border-gray-100">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = breakdown[star] || 0;
              const percent = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={star} className="flex items-center space-x-3 text-xs">
                  <span className="w-12 font-medium text-gray-600 flex items-center space-x-1">
                    <span>{star}</span>
                    <Star className="w-3 h-3 fill-gray-400 stroke-gray-400" />
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-gray-200 overflow-hidden">
                    <div
                      className="h-full bg-amber-400 rounded-full transition-all duration-500"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <span className="w-8 text-right font-medium text-gray-500">{count}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Eligible Guest Review Submission Box */}
      {eligibility.isEligible && (
        <div className="bg-rose-50/40 border border-rose-200/70 rounded-3xl p-6 sm:p-8 space-y-5 animate-in fade-in duration-300">
          <div className="flex items-center space-x-2.5 text-[#FF385C]">
            <Sparkles className="w-5 h-5" />
            <h3 className="font-extrabold text-gray-900 text-base sm:text-lg">
              Leave a Review for Your Stay
            </h3>
          </div>
          <p className="text-xs text-gray-600 leading-relaxed">
            As a verified guest who completed a stay at this property, your feedback helps
            future travelers and hosts maintain high quality standards.
          </p>

          {submitError && <ErrorMessage title="Submission Notice" message={submitError} />}

          {submitSuccess && (
            <div className="flex items-center space-x-2 text-emerald-800 bg-emerald-50 border border-emerald-200 p-4 rounded-2xl text-xs font-semibold">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
              <span>Thank you! Your verified review has been published.</span>
            </div>
          )}

          <form onSubmit={handleSubmitReview} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
                Overall Experience Rating
              </label>
              <div className="flex items-center space-x-2">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => setRating(s)}
                    className="p-1 hover:scale-110 transition cursor-pointer"
                  >
                    <Star
                      className={`w-7 h-7 transition-colors ${
                        s <= rating
                          ? 'fill-amber-400 stroke-amber-400'
                          : 'stroke-gray-300 hover:stroke-amber-300'
                      }`}
                    />
                  </button>
                ))}
                <span className="text-sm font-bold text-gray-900 ml-2">
                  {rating} of 5 stars
                </span>
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                  Your Review
                </label>
                <span className="text-[11px] text-gray-400">
                  {comment.length}/1000 characters (min. 5)
                </span>
              </div>
              <textarea
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                maxLength={1000}
                placeholder="Describe your experience with the accommodation, cleanliness, host communication, and location..."
                className="w-full rounded-2xl border border-gray-300 p-3.5 text-xs text-gray-900 placeholder-gray-400 focus:border-black focus:outline-none focus:ring-1 focus:ring-black resize-none"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={submitting}
              disabled={comment.trim().length < 5}
              className="px-6"
            >
              Publish Verified Review
            </Button>
          </form>
        </div>
      )}

      {/* Reviews List */}
      {loading ? (
        <Loader text="Loading guest reviews..." />
      ) : reviews.length === 0 ? (
        <div className="bg-gray-50 rounded-2xl p-8 text-center space-y-2 border border-gray-100">
          <MessageSquare className="w-8 h-8 text-gray-400 mx-auto" />
          <h4 className="text-sm font-bold text-gray-900">No reviews yet</h4>
          <p className="text-xs text-gray-500 max-w-sm mx-auto">
            This property hasn't received any guest reviews yet. Be among the first travelers to book and share your feedback!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          {reviews.map((r) => {
            const id = r.id || r._id;
            const guestName = r.guest?.name || 'Verified Guest';
            const guestAvatar = r.guest?.avatar;

            return (
              <div
                key={id}
                className="bg-white rounded-2xl p-5 border border-gray-100 shadow-xs space-y-3"
              >
                {/* Guest Header */}
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-full bg-gray-800 text-white flex items-center justify-center font-bold text-xs overflow-hidden flex-shrink-0">
                    {guestAvatar ? (
                      <img src={guestAvatar} alt={guestName} className="w-full h-full object-cover" />
                    ) : (
                      guestName.charAt(0)
                    )}
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-gray-900">{guestName}</h5>
                    <p className="text-[11px] text-gray-400">{formatDate(r.createdAt)}</p>
                  </div>
                </div>

                {/* Rating Stars */}
                <div className="flex items-center space-x-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-3.5 h-3.5 ${
                        i < r.rating
                          ? 'fill-amber-400 stroke-amber-400'
                          : 'stroke-gray-200 fill-gray-50'
                      }`}
                    />
                  ))}
                  <span className="text-[11px] font-bold text-gray-700 ml-1.5">
                    {r.rating}.0
                  </span>
                </div>

                {/* Review Text */}
                <p className="text-xs text-gray-700 leading-relaxed">{r.comment}</p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
