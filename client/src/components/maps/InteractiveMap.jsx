/**
 * StayFinder Interactive Map Component
 * OpenStreetMap & Leaflet integration rendering custom StayFinder markers,
 * popups with property photography & rates, and graceful coordinate fallbacks.
 */

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Navigation } from 'lucide-react';
import { useCurrency } from '../../context/CurrencyContext.jsx';
import formatCurrency from '../../utils/formatCurrency.js';

/**
 * Creates custom HTML marker icon for StayFinder with pricing badge
 */
const createCustomPriceIcon = (formattedPrice, isSelected = false) => {
  const displayPrice = formattedPrice || '';
  return L.divIcon({
    className: 'custom-stayfinder-marker',
    html: `
      <div style="
        background-color: ${isSelected ? '#000000' : '#FF385C'};
        color: #ffffff;
        font-family: system-ui, -apple-system, sans-serif;
        font-size: 11px;
        font-weight: 700;
        padding: 4px 8px;
        border-radius: 9999px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.25);
        display: inline-flex;
        align-items: center;
        white-space: nowrap;
        cursor: pointer;
        border: 2px solid #ffffff;
        transition: transform 0.15s ease;
      ">
        ${displayPrice || '📍'}
      </div>
    `,
    iconSize: [displayPrice && displayPrice.length > 5 ? 64 : 48, 26],
    iconAnchor: [displayPrice && displayPrice.length > 5 ? 32 : 24, 13],
    popupAnchor: [0, -14],
  });
};

/**
 * Single property pin icon
 */
const createSinglePinIcon = () => {
  return L.divIcon({
    className: 'custom-stayfinder-pin',
    html: `
      <div style="
        width: 38px;
        height: 38px;
        border-radius: 50%;
        background-color: #FF385C;
        color: #ffffff;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 14px rgba(255, 56, 92, 0.45);
        border: 3px solid #ffffff;
      ">
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
          <polyline points="9 22 9 12 15 12 15 22"/>
        </svg>
      </div>
    `,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
    popupAnchor: [0, -20],
  });
};

export default function InteractiveMap({
  listing,
  listings = [],
  height = '400px',
  zoom = 13,
  className = '',
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const { formatPrice } = useCurrency();

  // Determine whether this is single listing mode or multi-listing mode
  const isSingle = Boolean(listing);
  const items = isSingle ? [listing] : listings;

  // Filter items with valid coordinates
  const validItems = items.filter(
    (item) =>
      item &&
      item.coordinates &&
      typeof item.coordinates.lat === 'number' &&
      typeof item.coordinates.lng === 'number' &&
      !isNaN(item.coordinates.lat) &&
      !isNaN(item.coordinates.lng) &&
      item.coordinates.lat >= -90 &&
      item.coordinates.lat <= 90 &&
      item.coordinates.lng >= -180 &&
      item.coordinates.lng <= 180
  );

  useEffect(() => {
    if (!mapContainerRef.current) return;

    // If no valid coordinates, clean up existing map and exit
    if (validItems.length === 0) {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      return;
    }

    // Determine initial center and zoom
    let center = [0, 0];
    let initialZoom = zoom;

    if (isSingle) {
      center = [listing.coordinates.lat, listing.coordinates.lng];
      initialZoom = zoom;
    } else {
      const avgLat =
        validItems.reduce((acc, curr) => acc + curr.coordinates.lat, 0) /
        validItems.length;
      const avgLng =
        validItems.reduce((acc, curr) => acc + curr.coordinates.lng, 0) /
        validItems.length;
      center = [avgLat, avgLng];
    }

    // Reuse or create map
    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center,
        zoom: initialZoom,
        scrollWheelZoom: false,
      });

      // Add OpenStreetMap tile layer
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
      }).addTo(map);

      mapInstanceRef.current = map;
    } else {
      mapInstanceRef.current.setView(center, initialZoom);
    }

    const map = mapInstanceRef.current;

    // Clear previous markers
    map.eachLayer((layer) => {
      if (layer instanceof L.Marker) {
        map.removeLayer(layer);
      }
    });

    const markerBounds = [];

    // Add markers
    validItems.forEach((item) => {
      const lat = item.coordinates.lat;
      const lng = item.coordinates.lng;
      markerBounds.push([lat, lng]);

      const formattedPrice =
        item.pricePerNight != null ? formatPrice(item.pricePerNight) : '';

      const icon = isSingle
        ? createSinglePinIcon()
        : createCustomPriceIcon(formattedPrice);

      const marker = L.marker([lat, lng], { icon }).addTo(map);

      // Popup HTML content
      const imageSrc =
        (item.images && item.images[0]) ||
        'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=400&q=80';
      const title = item.title || 'Accommodation';
      const city = item.location?.city || '';
      const country = item.location?.country || '';
      const price = item.pricePerNight != null ? formatPrice(item.pricePerNight) : '';
      const id = item.id || item._id;

      const popupContent = `
        <div style="font-family: system-ui, sans-serif; width: 200px; padding: 2px;">
          <a href="/listings/${id}" style="text-decoration: none; color: inherit; display: block;">
            <img src="${imageSrc}" alt="${title}" style="width: 100%; height: 110px; object-fit: cover; border-radius: 8px; margin-bottom: 6px;" />
            <div style="font-weight: 700; font-size: 13px; color: #111827; line-height: 1.2; margin-bottom: 3px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
              ${title}
            </div>
            <div style="font-size: 11px; color: #6b7280; margin-bottom: 4px;">
              ${city ? `${city}, ` : ''}${country}
            </div>
            <div style="font-size: 12px; font-weight: 800; color: #111827;">
              ${price} <span style="font-weight: 400; font-size: 10px; color: #6b7280;">night</span>
            </div>
          </a>
        </div>
      `;

      marker.bindPopup(popupContent, { maxWidth: 220, closeButton: false });
    });

    // Fit bounds if multiple markers exist
    if (!isSingle && markerBounds.length > 1) {
      map.fitBounds(markerBounds, { padding: [40, 40], maxZoom: 14 });
    }

    // Cleanup on unmount
    return () => {
      // Do not remove instance synchronously to prevent re-creation flicker, but remove when unmounted
    };
  }, [items, isSingle, zoom, formatPrice]);

  // Handle unmount cleanup
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Graceful fallback when coordinates are missing
  if (validItems.length === 0) {
    const loc = listing?.location?.city || 'this property';
    return (
      <div
        style={{ height }}
        className={`w-full rounded-3xl bg-gray-50 border border-gray-200 flex flex-col items-center justify-center p-6 text-center space-y-3 ${className}`}
      >
        <div className="w-12 h-12 rounded-2xl bg-gray-200/60 flex items-center justify-center text-gray-500">
          <MapPin className="w-6 h-6 stroke-[1.8]" />
        </div>
        <div>
          <h4 className="text-sm font-bold text-gray-900">Map coordinates unavailable</h4>
          <p className="text-xs text-gray-500 max-w-sm mt-0.5">
            Exact geographic coordinates have not been indexed for {loc}. The property is located in{' '}
            {listing?.location?.city || 'the designated location'}.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden rounded-3xl border border-gray-200 shadow-xs ${className}`}>
      <div ref={mapContainerRef} style={{ height }} className="w-full z-0" />
      <div className="absolute bottom-2.5 left-3 z-10 bg-white/90 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-semibold text-gray-700 shadow-xs flex items-center space-x-1.5 pointer-events-none">
        <Navigation className="w-3 h-3 text-[#FF385C]" />
        <span>OpenStreetMap Interactive Explorer</span>
      </div>
    </div>
  );
}
