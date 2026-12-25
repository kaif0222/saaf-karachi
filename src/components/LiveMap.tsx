import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { LatLng } from "../lib/geo";

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  /** Tailwind classes for the round pin (background + text colour). */
  colorClass: string;
  icon: string;
  label?: string;
  size?: number;
  highlight?: boolean;
  onClick?: () => void;
}

interface LiveMapProps {
  center: LatLng;
  markers?: MapMarker[];
  user?: LatLng | null;
  zoom?: number;
  className?: string;
  /** When set, shows a draggable red pin and reports where it was dropped. */
  draggable?: { position: LatLng; onMove: (p: LatLng) => void };
  satellite?: boolean;
  fitToMarkers?: boolean;
  /** Walking route drawn as a dashed line. */
  route?: LatLng[];
  /** AI hotspot zones drawn as shaded circles. */
  zones?: { id: string; lat: number; lng: number; radius: number; label: string; risk: number }[];
  /** Town boundary polygons with name labels. */
  boundaries?: { name: string; rings: [number, number][][] }[];
}

function pinHtml(m: MapMarker) {
  const size = m.size ?? 40;
  const ring = m.highlight ? "box-shadow:0 0 0 5px rgba(20,33,90,.25);" : "";
  const label = m.label
    ? `<span class="mt-1 px-2 py-0.5 rounded-full bg-surface text-navy font-label font-medium text-label-sm shadow-sm border border-outline-variant whitespace-nowrap">${m.label}</span>`
    : "";
  return `<div class="flex flex-col items-center" style="transform:translate(-50%,-${size / 2}px)">
    <div class="rounded-full border-2 border-surface shadow-md flex items-center justify-center ${m.colorClass}" style="width:${size}px;height:${size}px;${ring}">
      <span class="material-symbols-outlined" style="font-size:${Math.round(size * 0.5)}px">${m.icon}</span>
    </div>${label}
  </div>`;
}

const USER_ICON = L.divIcon({
  className: "",
  html: `<div style="transform:translate(-50%,-50%)" class="relative flex items-center justify-center">
    <span class="w-8 h-8 rounded-full bg-water-soft opacity-80 animate-ping absolute"></span>
    <span class="w-4 h-4 rounded-full bg-water-blue border-2 border-surface shadow relative"></span>
  </div>`,
  iconSize: [0, 0],
});

const DRAG_ICON = L.divIcon({
  className: "",
  html: `<div style="transform:translate(-50%,-100%)" class="flex flex-col items-center">
    <div class="w-10 h-10 rounded-full bg-open-red border-2 border-surface shadow-md flex items-center justify-center text-white">
      <span class="material-symbols-outlined" style="font-size:20px">location_on</span>
    </div>
  </div>`,
  iconSize: [0, 0],
});

const STREET_TILES = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}";
const SAT_TILES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

/** Real interactive map (OpenStreetMap / Esri satellite tiles via Leaflet — free, no API key). */
export function LiveMap({
  center,
  markers = [],
  user,
  zoom = 13,
  className = "",
  draggable,
  satellite = false,
  fitToMarkers = false,
  route,
  zones,
  boundaries,
}: LiveMapProps) {
  const overlayRef = useRef<L.LayerGroup | null>(null);
  const elRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const userRef = useRef<L.Marker | null>(null);
  const dragRef = useRef<L.Marker | null>(null);
  const fittedRef = useRef(false);
  const onMoveRef = useRef(draggable?.onMove);
  onMoveRef.current = draggable?.onMove;

  // Create the map once.
  useEffect(() => {
    if (!elRef.current || mapRef.current) return;
    const map = L.map(elRef.current, { zoomControl: false, attributionControl: true }).setView(
      [center.lat, center.lng],
      zoom
    );
    L.control.zoom({ position: "bottomright" }).addTo(map);
    overlayRef.current = L.layerGroup().addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(elRef.current);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Street / satellite tiles.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    tileRef.current?.remove();
    tileRef.current = L.tileLayer(satellite ? SAT_TILES : STREET_TILES, {
      maxZoom: 19,
      attribution: satellite ? "Imagery © Esri" : "Tiles © Esri, HERE, OpenStreetMap",
      subdomains: "abcd",
    }).addTo(map);
  }, [satellite]);

  // Pins.
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    markers.forEach((m) => {
      const mk = L.marker([m.lat, m.lng], {
        icon: L.divIcon({ className: "", html: pinHtml(m), iconSize: [0, 0] }),
        keyboard: true,
        title: m.label,
      });
      if (m.onClick) mk.on("click", m.onClick);
      mk.addTo(layer);
    });
    if (fitToMarkers && !fittedRef.current && markers.length > 1) {
      map.fitBounds(L.latLngBounds(markers.map((m) => [m.lat, m.lng] as [number, number])), {
        padding: [60, 60],
        maxZoom: 15,
      });
      fittedRef.current = true;
    }
  }, [markers, fitToMarkers]);

  // Hotspot zones + route line.
  useEffect(() => {
    const map = mapRef.current;
    const layer = overlayRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    (boundaries || []).forEach((b) => {
      b.rings.forEach((ring) => {
        L.polygon(ring, { color: "#14215A", weight: 1.5, fillColor: "#0E7C3A", fillOpacity: 0.05 })
          .bindTooltip(`${b.name} Town`, { sticky: true })
          .addTo(layer);
      });
    });
    (zones || []).forEach((z) => {
      const color = z.risk >= 60 ? "#E5383B" : z.risk >= 35 ? "#F28C28" : "#F7C531";
      L.circle([z.lat, z.lng], { radius: z.radius, color, weight: 2, fillColor: color, fillOpacity: 0.18, dashArray: "6 6" })
        .bindTooltip(`${z.label} (${z.risk}% risk)`, { direction: "top" })
        .addTo(layer);
    });
    if (route && route.length > 1) {
      const line = L.polyline(route.map((p) => [p.lat, p.lng] as [number, number]), {
        color: "#14215A",
        weight: 4,
        dashArray: "8 8",
      }).addTo(layer);
      map.fitBounds(line.getBounds(), { padding: [70, 70], maxZoom: 16 });
    }
  }, [zones, route, boundaries]);

  // User location dot.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!user) {
      userRef.current?.remove();
      userRef.current = null;
      return;
    }
    if (!userRef.current) {
      userRef.current = L.marker([user.lat, user.lng], { icon: USER_ICON, interactive: false }).addTo(map);
    } else {
      userRef.current.setLatLng([user.lat, user.lng]);
    }
  }, [user?.lat, user?.lng]);

  // Draggable report pin.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!draggable) {
      dragRef.current?.remove();
      dragRef.current = null;
      return;
    }
    const { lat, lng } = draggable.position;
    if (!dragRef.current) {
      const mk = L.marker([lat, lng], { icon: DRAG_ICON, draggable: true }).addTo(map);
      mk.on("dragend", () => {
        const p = mk.getLatLng();
        onMoveRef.current?.({ lat: p.lat, lng: p.lng });
      });
      map.on("click", (e: L.LeafletMouseEvent) => {
        mk.setLatLng(e.latlng);
        onMoveRef.current?.({ lat: e.latlng.lat, lng: e.latlng.lng });
      });
      dragRef.current = mk;
      map.setView([lat, lng], 16);
    } else {
      const cur = dragRef.current.getLatLng();
      if (Math.abs(cur.lat - lat) > 1e-6 || Math.abs(cur.lng - lng) > 1e-6) {
        dragRef.current.setLatLng([lat, lng]);
        map.setView([lat, lng], map.getZoom());
      }
    }
  }, [draggable?.position.lat, draggable?.position.lng, Boolean(draggable)]);

  // Recentre when the requested centre changes (e.g. GPS fix arrives).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || draggable || fittedRef.current) return;
    map.setView([center.lat, center.lng], map.getZoom());
  }, [center.lat, center.lng]);

  return <div ref={elRef} className={`z-0 ${className}`} />;
}
