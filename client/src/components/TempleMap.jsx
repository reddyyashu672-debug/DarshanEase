import L from 'leaflet';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

const createTemplePinIcon = (bookable) =>
  L.divIcon({
    className: 'de-map-pin-wrapper',
    html: `<div style="
      width: 28px;
      height: 28px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      background: ${bookable ? '#6b1d1d' : '#d97706'};
      border: 2px solid #fff8ea;
      box-shadow: 0 3px 8px rgba(0,0,0,0.35);
      display: flex;
      align-items: center;
      justify-content: center;
    "><span style="transform: rotate(45deg); color: #fff8ea; font-size: 12px; font-weight: 700;">&#x2726;</span></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  });

export default function TempleMap({
  temples = [],
  height = '420px',
  singleZoom = 14,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const map = L.map(containerRef.current, {
      center: [20, 78],
      zoom: 3,
      scrollWheelZoom: true,
      zoomAnimation: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.stop();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group || !map._container) return;

    group.clearLayers();

    const validTemples = temples.filter(
      (t) =>
        typeof t?.location?.latitude === 'number' &&
        typeof t?.location?.longitude === 'number'
    );

    if (validTemples.length === 0) {
      map.setView([20, 40], 2, { animate: false });
      return;
    }

    const bounds = [];

    validTemples.forEach((temple) => {
      const lat = temple.location.latitude;
      const lon = temple.location.longitude;
      bounds.push([lat, lon]);

      const marker = L.marker([lat, lon], {
        icon: createTemplePinIcon(Boolean(temple.darshanAvailability)),
      });

      const popupEl = document.createElement('div');
      popupEl.style.minWidth = '190px';
      popupEl.innerHTML = `
        <strong style="color:#6b1d1d; display:block; margin-bottom:2px;">${temple.name}</strong>
        <span style="font-size:12px; color:#555; display:block; margin-bottom:6px;">
          ${[temple.location.city, temple.location.country].filter(Boolean).join(', ')}
        </span>
        <span style="font-size:11px; display:inline-block; padding:2px 8px; border-radius:999px; background:${
          temple.darshanAvailability ? '#eef5ec' : '#f8f0e3'
        }; color:${temple.darshanAvailability ? '#255f2e' : '#6e5a4f'}; margin-bottom:8px;">
          ${temple.darshanAvailability ? 'Online Booking Enabled' : 'Global Directory'}
        </span>
      `;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'View Temple';
      btn.className = 'btn btn-sm btn-de-primary w-100';
      btn.onclick = () => navigate(`/temples/${temple._id}`);
      popupEl.appendChild(btn);

      marker.bindPopup(popupEl);
      marker.addTo(group);
    });

    if (validTemples.length === 1) {
      map.setView(bounds[0], singleZoom, { animate: false });
    } else {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12, animate: false });
    }
  }, [temples, navigate, singleZoom]);

  return (
    <div
      ref={containerRef}
      className="rounded-4 border overflow-hidden shadow-sm"
      style={{ height, width: '100%', zIndex: 1 }}
      aria-label="Interactive temple locations map"
    />
  );
}
