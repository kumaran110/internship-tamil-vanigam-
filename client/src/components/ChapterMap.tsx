import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { Chapter } from '../types';

export const ChapterMap: React.FC<{
  chapters: Chapter[];
  selectedId?: string | null;
  onSelect?: (chapter: Chapter) => void;
  height?: string;
}> = ({ chapters, selectedId, onSelect, height = '400px' }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [11.5, 79.5],
      zoom: 6,
      scrollWheelZoom: false,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    markersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = markersRef.current;
    if (!map || !group) return;

    group.clearLayers();
    if (chapters.length === 0) return;

    const bounds: L.LatLngExpression[] = [];
    for (const ch of chapters) {
      if (!Number.isFinite(ch.latitude) || !Number.isFinite(ch.longitude)) continue;
      const isSelected = ch.id === selectedId;
      const icon = L.divIcon({
        className: 'tv-map-pin',
        iconSize: isSelected ? [20, 20] : [14, 14],
        iconAnchor: isSelected ? [10, 10] : [7, 7],
      });
      const marker = L.marker([ch.latitude, ch.longitude], { icon });
      marker.bindPopup(
        `<div style="font-family: 'Plus Jakarta Sans', sans-serif; min-width: 190px;">
          <div style="font-weight: 700; color: #101D35; font-size: 13px;">${ch.name}</div>
          <div style="color: #64748b; font-size: 11px; margin-top: 2px;">${ch.city}, ${ch.country}</div>
          <div style="color: #2457A7; font-size: 11px; font-weight: 600; margin-top: 6px;">${ch.meeting_day} · ${ch.meeting_time}</div>
          <div style="color: #334155; font-size: 11px; margin-top: 4px;">${ch.member_count} members · ${ch.open_categories_count ?? 0} open seats</div>
          <a href="/chapters/${ch.id}" style="display:inline-block;margin-top:8px;color:#2457A7;font-weight:600;font-size:11px;text-decoration:none;">View Chapter →</a>
        </div>`
      );
      if (onSelect) marker.on('click', () => onSelect(ch));
      marker.addTo(group);
      bounds.push([ch.latitude, ch.longitude]);
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 11);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds as L.LatLngBoundsExpression, { padding: [40, 40], maxZoom: 11 });
    }
  }, [chapters, selectedId, onSelect]);

  return (
    <div
      ref={containerRef}
      style={{ height }}
      className="w-full overflow-hidden rounded-xl border border-surface-border bg-surface-light z-0"
    />
  );
};
