import { useEffect, useRef } from 'react';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/**
 * Real geographic map of Bhopal, Madhya Pradesh (OpenStreetMap tiles).
 *
 * This replaces the old decorative vector "route network": it shows genuine
 * streets, water and surrounding areas rather than an illustration. It is a
 * plain basemap centred on the city — it does not draw transport routes,
 * stations or availability, and it is not labelled as live transport data.
 *
 * The approximate city-centre coordinates used are 23.2599 N, 77.4126 E.
 */
export const BHOPAL_CENTRE: [number, number] = [23.2599, 77.4126];

export function BhopalMap({ className = '' }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    // On touch devices, map dragging would capture the page scroll. Keep the
    // map interactive via its zoom controls, but let the page scroll normally.
    const coarsePointer =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)').matches
        : false;

    const map = L.map(el, {
      center: BHOPAL_CENTRE,
      zoom: 12,
      zoomControl: true,
      // Never hijack the page's scroll wheel — the page stays scrollable.
      scrollWheelZoom: false,
      dragging: !coarsePointer,
      attributionControl: true,
    });
    mapRef.current = map;

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);

    // Marker for Bhopal — an inline styled pin so no marker image is needed.
    const pin = L.divIcon({
      className: 'tp-map-pin',
      html:
        '<span style="display:block;width:18px;height:18px;border-radius:9999px;background:#4F46E5;border:3px solid #FFFFFF;box-shadow:0 2px 6px rgba(20,33,61,0.45)"></span>',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });

    L.marker(BHOPAL_CENTRE, { icon: pin, title: 'Bhopal', alt: 'Bhopal' })
      .addTo(map)
      .bindTooltip('Bhopal, Madhya Pradesh', {
        permanent: true,
        direction: 'right',
        offset: [12, 0],
        className: 'tp-map-label',
      });

    // Keep tiles crisp when the responsive container changes size.
    const resize = () => map.invalidateSize();
    window.addEventListener('resize', resize);
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    observer?.observe(el);

    return () => {
      window.removeEventListener('resize', resize);
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      // `relative z-0` creates a stacking context so the map's panes never
      // cover the sticky page header; `overflow-hidden` keeps tiles inside.
      className={`relative z-0 w-full overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#EEF2F7] ${className}`}
      aria-label="Interactive OpenStreetMap of Bhopal, Madhya Pradesh, India"
    />
  );
}
