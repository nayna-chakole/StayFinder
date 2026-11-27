/**
 * StayFinder DestinationCard Component
 * Displays curated travel destination photography, region, and direct search navigation
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, ArrowUpRight } from 'lucide-react';

const FALLBACK_DEST_IMG =
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80';

export default function DestinationCard({ destination }) {
  const navigate = useNavigate();
  const [imgSrc, setImgSrc] = useState(destination.image || FALLBACK_DEST_IMG);

  const handleClick = () => {
    navigate(`/search?location=${encodeURIComponent(destination.name)}`);
  };

  return (
    <div
      onClick={handleClick}
      className="group relative isolate z-0 flex flex-col overflow-hidden rounded-2xl cursor-pointer bg-gray-100 aspect-[4/5] sm:aspect-[3/4] shadow-xs hover:shadow-xl transition-all duration-300"
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick();
        }
      }}
      aria-label={`Explore stays in ${destination.name}, ${destination.country}`}
    >
      {/* Destination Image */}
      <img
        src={imgSrc}
        alt={`${destination.name}, ${destination.country}`}
        loading="lazy"
        onError={() => setImgSrc(FALLBACK_DEST_IMG)}
        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-108"
      />

      {/* Contrast Scrim */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent pointer-events-none" />

      {/* Top Floating Badge */}
      {destination.highlight && (
        <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-md text-gray-900 text-[10px] font-bold uppercase tracking-wider shadow-xs">
          {destination.highlight}
        </div>
      )}

      {/* Arrow Indicator */}
      <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/40 group-hover:bg-[#FF385C] text-white flex items-center justify-center backdrop-blur-xs transition-colors duration-300 shadow-xs">
        <ArrowUpRight className="w-4 h-4 stroke-[2.2] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </div>

      {/* Content Bottom */}
      <div className="absolute bottom-0 inset-x-0 p-4 text-white">
        <div className="flex items-center space-x-1.5 text-xs text-rose-300 font-medium mb-1">
          <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{destination.country}</span>
        </div>
        <h3 className="text-lg font-bold text-white tracking-tight leading-snug group-hover:text-rose-100 transition">
          {destination.name}
        </h3>
        <p className="text-xs text-gray-300 mt-1 line-clamp-1">
          {destination.tag}
        </p>
      </div>
    </div>
  );
}
