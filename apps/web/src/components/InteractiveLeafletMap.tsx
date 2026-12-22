'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { formatINR, type Destination } from '@tripnest/shared';

interface Props {
  destinations: Destination[];
  selectedSlug: string;
  onSelect: (slug: string) => void;
  categoryColors: Record<string, string>;
}

export default function InteractiveLeafletMap({
  destinations,
  selectedSlug,
  onSelect,
  categoryColors,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [25.6, 86.2],
      zoom: 5,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Re-render pins when filters or selection change
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    if (destinations.length === 0) return;

    const bounds: [number, number][] = [];

    destinations.forEach((dest) => {
      const isSelected = dest.slug === selectedSlug;
      const color = categoryColors[dest.categorySlug] ?? '#123c33';

      const marker = L.circleMarker([dest.latitude, dest.longitude], {
        radius: isSelected ? 11 : 7,
        fillColor: color,
        color: isSelected ? '#e09a38' : '#ffffff',
        weight: isSelected ? 3.5 : 2,
        opacity: 1,
        fillOpacity: isSelected ? 1 : 0.88,
      });

      const popupHtml = `
        <div style="min-width:190px;font-family:system-ui,-apple-system,sans-serif;">
          <img src="${dest.coverImage}" alt="${dest.name}" style="width:100%;height:92px;object-fit:cover;border-radius:8px;margin-bottom:6px;" />
          <div style="font-size:10px;font-weight:700;color:#b45309;text-transform:uppercase;">${dest.stateName} · ${dest.categoryName}</div>
          <div style="font-size:14px;font-weight:800;color:#123c33;margin-top:1px;">${dest.name}</div>
          <div style="font-size:11px;color:#475569;margin-top:2px;">From ${formatINR(dest.budgetMin)} · ${dest.recommendedDaysMin}–${dest.recommendedDaysMax} days</div>
          <a href="/destinations/${dest.slug}" style="display:inline-block;margin-top:6px;font-size:11px;font-weight:700;color:#123c33;text-decoration:underline;">Open full guide →</a>
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.bindTooltip(dest.name, {
        direction: 'top',
        offset: [0, -8],
        opacity: 0.92,
      });

      marker.on('click', () => {
        onSelect(dest.slug);
      });

      marker.addTo(layer);
      bounds.push([dest.latitude, dest.longitude]);
    });

    if (bounds.length === 1) {
      map.flyTo(bounds[0], 9, { duration: 0.6 });
    } else {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 9 });
    }
  }, [destinations, selectedSlug, categoryColors, onSelect]);

  return (
    <div
      ref={containerRef}
      className="z-0 h-[480px] w-full overflow-hidden rounded-2xl border border-forest/15 bg-sage/30 sm:h-[540px]"
    />
  );
}
