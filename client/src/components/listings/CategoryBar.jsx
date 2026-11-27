/**
 * StayFinder CategoryBar Component
 * Responsive, horizontally scrollable category navigation with desktop scroll buttons,
 * smooth touch scrolling on mobile, and high-contrast active state indicators.
 */

import React, { useRef, useState, useEffect } from 'react';
import {
  Compass,
  Building2,
  Crown,
  Mountain,
  Waves,
  Landmark,
  Trees,
  Sparkles,
  TreePine,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

export const CATEGORIES = [
  { id: '', label: 'All Stays', icon: Compass },
  { id: 'city', label: 'City Stays', icon: Building2 },
  { id: 'luxury', label: 'Luxury', icon: Crown },
  { id: 'mountains', label: 'Mountains', icon: Mountain },
  { id: 'beachfront', label: 'Beachfront', icon: Waves },
  { id: 'heritage', label: 'Heritage', icon: Landmark },
  { id: 'countryside', label: 'Countryside', icon: Trees },
  { id: 'unique', label: 'Unique Stays', icon: Sparkles },
  { id: 'cabin', label: 'Cabins', icon: TreePine },
];

export default function CategoryBar({
  selectedCategory = '',
  onSelectCategory,
}) {
  const scrollRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScroll = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 10);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
    }
  };

  useEffect(() => {
    checkScroll();
    window.addEventListener('resize', checkScroll);
    return () => window.removeEventListener('resize', checkScroll);
  }, []);

  const handleScroll = (direction) => {
    if (scrollRef.current) {
      const offset = direction === 'left' ? -240 : 240;
      scrollRef.current.scrollBy({ left: offset, behavior: 'smooth' });
      setTimeout(checkScroll, 300);
    }
  };

  const currentCategory = (selectedCategory || '').trim().toLowerCase();
  const isAllActive = currentCategory === '' || currentCategory === 'all';

  useEffect(() => {
    if (scrollRef.current && currentCategory && !isAllActive) {
      const activeTab = scrollRef.current.querySelector('[aria-selected="true"]');
      if (activeTab) {
        activeTab.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
  }, [currentCategory, isAllActive]);

  return (
    <div className="relative flex items-center w-full group/cat">
      {/* Desktop Left Scroll Button */}
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => handleScroll('left')}
          aria-label="Scroll categories left"
          className="hidden md:flex absolute left-0 z-10 w-8 h-8 -translate-x-3 items-center justify-center rounded-full bg-white border border-gray-300 shadow-md text-gray-700 hover:text-black hover:scale-105 transition-all cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4 stroke-[2.2]" />
        </button>
      )}

      {/* Horizontally Scrollable Categories Track */}
      <div
        ref={scrollRef}
        onScroll={checkScroll}
        className="flex items-center space-x-6 sm:space-x-8 overflow-x-auto scrollbar-none py-2 px-1 w-full scroll-smooth"
        role="tablist"
        aria-label="Stay categories"
      >
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const isActive = cat.id === '' ? isAllActive : currentCategory === cat.id.toLowerCase();

          return (
            <button
              key={cat.id || 'all'}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectCategory(cat.id)}
              className={`group flex flex-col items-center space-y-1.5 pb-2 transition-all flex-shrink-0 cursor-pointer border-b-2 outline-none ${
                isActive
                  ? 'border-[#FF385C] text-gray-950 font-bold'
                  : 'border-transparent text-gray-500 hover:text-gray-900 hover:border-gray-200'
              }`}
            >
              <Icon
                className={`w-5 h-5 transition-transform duration-200 group-hover:scale-110 ${
                  isActive
                    ? 'text-[#FF385C] stroke-[2.2]'
                    : 'text-gray-400 group-hover:text-gray-700 stroke-[1.8]'
                }`}
              />
              <span className="text-xs whitespace-nowrap tracking-tight">{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Desktop Right Scroll Button */}
      {canScrollRight && (
        <button
          type="button"
          onClick={() => handleScroll('right')}
          aria-label="Scroll categories right"
          className="hidden md:flex absolute right-0 z-10 w-8 h-8 translate-x-3 items-center justify-center rounded-full bg-white border border-gray-300 shadow-md text-gray-700 hover:text-black hover:scale-105 transition-all cursor-pointer"
        >
          <ChevronRight className="w-4 h-4 stroke-[2.2]" />
        </button>
      )}
    </div>
  );
}
