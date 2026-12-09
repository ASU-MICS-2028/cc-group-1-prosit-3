import L from 'leaflet';
import { useEffect, useRef } from 'react';
import type { DispatchStop, SmartBin } from '../types/smartCity';

interface AccraBinMapProps {
  bins: SmartBin[];
  priorityStops: DispatchStop[];
}

function getMarkerColor(fillPct: number): string {
  if (fillPct >= 80) {
    return '#f43f5e';
  }
  if (fillPct >= 50) {
    return '#f59e0b';
  }
  return '#10b981';
}

export function AccraBinMap({ bins, priorityStops }: AccraBinMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const el = containerRef.current;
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

    if (priorityStops.length >= 2) {
      const routeCoords: L.LatLngExpression[] = priorityStops.map((s) => [s.lat, s.lng]);
      L.polyline(routeCoords, {
        color: '#10b981',
        weight: 3,
        dashArray: '6, 8',
        opacity: 0.9,
      }).addTo(group);
    }

    for (const bin of bins) {
      const color = getMarkerColor(bin.fillPct);
      if (bin.fillPct >= 80) {
        L.circleMarker([bin.lat, bin.lng], {
          radius: 17,
          color: 'transparent',
          fillColor: color,
          fillOpacity: 0.22,
        }).addTo(group);
      }
      const marker = L.circleMarker([bin.lat, bin.lng], {
        radius: bin.fillPct >= 80 ? 9 : 7,
        color: '#050811',
        weight: 2,
        fillColor: color,
        fillOpacity: 1,
      });
      marker.bindPopup(
        `<div style="font-family:'Plus Jakarta Sans',sans-serif;min-width:160px;line-height:1.45">
          <div style="font-weight:700;color:#f8fafc;font-size:13px">${bin.binId}</div>
          <div style="color:#94a3b8;font-size:11px;margin-bottom:4px">Zone: ${bin.zoneId}</div>
          <div style="color:${color};font-weight:700;font-size:12px">Fill: ${bin.fillPct}% · ETA ${bin.hoursToFull}h</div>
          <div style="color:#64748b;font-size:11px;margin-top:2px">Tier: ${bin.subscriberTier} · Bat ${bin.batteryPct}%</div>
        </div>`,
      );
      marker.addTo(group);
    }
  }, [bins, priorityStops]);

  return (
    <div className="smartcity-dark-map overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B1221] shadow-2xl shadow-black/40">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-3.5">
        <div>
          <h3 className="text-sm font-semibold text-white">Live Accra Smart-Bin Map</h3>
          <p className="text-xs text-slate-400">
            Dark tactical OpenStreetMap · dashed emerald dispatch corridor
          </p>
        </div>
        <div className="flex items-center gap-3.5 text-[11px] font-medium text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e]" />
            &ge;80%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_8px_#f59e0b]" />
            50–79%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#10b981]" />
            &lt;50%
          </span>
        </div>
      </div>
      <div
        ref={containerRef}
        data-testid="accra-bin-map"
        className="h-[430px] w-full bg-[#070d19]"
      />
    </div>
  );
}
