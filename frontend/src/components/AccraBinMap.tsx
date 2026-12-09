import L from 'leaflet';
import { useEffect, useRef } from 'react';
import type { DispatchStop, SmartBin } from '../types/smartCity';

interface AccraBinMapProps {
  bins: SmartBin[];
  priorityStops: DispatchStop[];
}

function getMarkerColor(fillPct: number): string {
  if (fillPct >= 80) {
    return '#dc2626';
  }
  if (fillPct >= 50) {
    return '#d97706';
  }
  return '#059669';
}

export function AccraBinMap({ bins, priorityStops }: AccraBinMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    // Skip Leaflet canvas/DOM setup in jsdom unit tests
    if (!el || typeof window === 'undefined' || navigator.userAgent.includes('jsdom')) {
      return;
    }

    if (!mapRef.current) {
      const map = L.map(el, {
        center: [5.605, -0.155],
        zoom: 12,
        scrollWheelZoom: false,
      });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);
      layerGroupRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) {
      return;
    }
    group.clearLayers();

    // Draw dashed traffic-aware dispatch route across priority stops
    if (priorityStops.length >= 2) {
      const routeCoords: L.LatLngExpression[] = priorityStops.map((s) => [s.lat, s.lng]);
      L.polyline(routeCoords, {
        color: '#059669',
        weight: 3.5,
        dashArray: '8, 8',
        opacity: 0.85,
      }).addTo(group);
    }

    // Plot every Accra smart bin with color-coded fill circle
    for (const bin of bins) {
      const color = getMarkerColor(bin.fillPct);
      const marker = L.circleMarker([bin.lat, bin.lng], {
        radius: bin.fillPct >= 80 ? 11 : 8,
        color: '#ffffff',
        weight: 2.5,
        fillColor: color,
        fillOpacity: 0.92,
      });
      marker.bindPopup(
        `<div style="font-family:Inter,sans-serif;min-width:150px">
          <strong style="color:#0f172a">${bin.binId}</strong><br/>
          <span style="color:#475569;font-size:12px">Zone: ${bin.zoneId}</span><br/>
          <span style="color:${color};font-weight:700">Fill: ${bin.fillPct}%</span> · ETA: ${bin.hoursToFull}h<br/>
          <span style="color:#64748b;font-size:11px">Tier: ${bin.subscriberTier} · Battery: ${bin.batteryPct}%</span>
        </div>`,
      );
      marker.addTo(group);
    }
  }, [bins, priorityStops]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Live Accra Smart-Bin Map (OpenStreetMap)
          </h2>
          <p className="text-xs text-slate-500">
            Dashed emerald line shows traffic-aware priority pickup route
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
            &ge;80% Critical
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            50–79%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
            &lt;50%
          </span>
        </div>
      </div>
      <div
        ref={containerRef}
        data-testid="accra-bin-map"
        className="h-[420px] w-full bg-slate-100"
      />
    </div>
  );
}
