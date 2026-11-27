/**
 * ImageGallery Component
 * Airbnb-style 5-image mosaic with mobile responsive carousel & lightbox modal
 */

import React, { useState, useEffect } from 'react';
import { Grid, X, ChevronLeft, ChevronRight } from 'lucide-react';

const FALLBACK =
  'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1200&q=80';

export default function ImageGallery({ images = [], title = 'Property Photo' }) {
  const [showModal, setShowModal] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  const displayImages = images && images.length > 0 ? images : [FALLBACK];

  // Lightbox keyboard shortcuts & body scroll lock
  useEffect(() => {
    if (!showModal) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowModal(false);
      } else if (e.key === 'ArrowLeft') {
        setActiveIdx((prev) => (prev === 0 ? displayImages.length - 1 : prev - 1));
      } else if (e.key === 'ArrowRight') {
        setActiveIdx((prev) => (prev === displayImages.length - 1 ? 0 : prev + 1));
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [showModal, displayImages.length]);

  return (
    <div className="relative">
      {/* Mobile view (single image with photo count & quick tap controls) */}
      <div
        onClick={() => setShowModal(true)}
        className="sm:hidden relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-gray-100 cursor-pointer group"
      >
        <img
          src={displayImages[activeIdx] || FALLBACK}
          alt={title}
          className="w-full h-full object-cover"
        />
        {displayImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveIdx((prev) => (prev === 0 ? displayImages.length - 1 : prev - 1));
              }}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/95 text-gray-900 flex items-center justify-center shadow-md z-10 cursor-pointer"
              aria-label="Previous photo"
            >
              <ChevronLeft className="w-5 h-5 stroke-[2.2]" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveIdx((prev) => (prev === displayImages.length - 1 ? 0 : prev + 1));
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/95 text-gray-900 flex items-center justify-center shadow-md z-10 cursor-pointer"
              aria-label="Next photo"
            >
              <ChevronRight className="w-5 h-5 stroke-[2.2]" />
            </button>
            <div className="absolute bottom-3 right-3 bg-black/75 backdrop-blur-md text-white text-[11px] font-medium px-2.5 py-1 rounded-full z-10">
              {activeIdx + 1} / {displayImages.length}
            </div>
          </>
        )}
      </div>

      {/* Desktop Mosaic Gallery */}
      <div className="hidden sm:grid grid-cols-4 grid-rows-2 gap-2 h-[420px] rounded-2xl overflow-hidden relative">
        {/* Main large image */}
        <div
          onClick={() => {
            setActiveIdx(0);
            setShowModal(true);
          }}
          className="col-span-2 row-span-2 relative cursor-pointer group bg-gray-100 overflow-hidden"
        >
          <img
            src={displayImages[0] || FALLBACK}
            alt={`${title} - 1`}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-102"
          />
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
        </div>

        {/* 4 smaller images */}
        {[1, 2, 3, 4].map((index) => {
          const img = displayImages[index] || displayImages[0] || FALLBACK;
          return (
            <div
              key={index}
              onClick={() => {
                setActiveIdx(index % displayImages.length);
                setShowModal(true);
              }}
              className="relative cursor-pointer group bg-gray-100 overflow-hidden"
            >
              <img
                src={img}
                alt={`${title} - ${index + 1}`}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
            </div>
          );
        })}

        {/* "Show all photos" floating button */}
        <button
          onClick={() => setShowModal(true)}
          className="absolute bottom-4 right-4 bg-white/95 hover:bg-white text-gray-900 text-xs font-semibold px-4 py-2 rounded-xl shadow-md backdrop-blur-md flex items-center space-x-2 border border-gray-300 transition-all cursor-pointer"
        >
          <Grid className="w-3.5 h-3.5" />
          <span>Show all {displayImages.length} photos</span>
        </button>
      </div>

      {/* Lightbox Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col justify-between p-4 sm:p-8 animate-in fade-in duration-200">
          <div className="flex items-center justify-between text-white">
            <span className="text-sm font-medium">
              {activeIdx + 1} / {displayImages.length}
            </span>
            <button
              onClick={() => setShowModal(false)}
              className="p-2 rounded-full hover:bg-white/10 text-white cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="relative flex-1 flex items-center justify-center max-h-[80vh] my-auto">
            <img
              src={displayImages[activeIdx] || FALLBACK}
              alt={`${title} - full`}
              className="max-h-full max-w-full object-contain rounded-xl"
            />

            {displayImages.length > 1 && (
              <>
                <button
                  onClick={() =>
                    setActiveIdx(
                      (activeIdx - 1 + displayImages.length) % displayImages.length
                    )
                  }
                  className="absolute left-2 sm:left-4 p-3 rounded-full bg-white/20 hover:bg-white/40 text-white backdrop-blur-md transition cursor-pointer"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  onClick={() =>
                    setActiveIdx((activeIdx + 1) % displayImages.length)
                  }
                  className="absolute right-2 sm:right-4 p-3 rounded-full bg-white/20 hover:bg-white/40 text-white backdrop-blur-md transition cursor-pointer"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}
          </div>

          <div className="text-center text-xs text-gray-400 pb-2 truncate max-w-xl mx-auto">
            {title}
          </div>
        </div>
      )}
    </div>
  );
}
