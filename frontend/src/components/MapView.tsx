import L from 'leaflet';
import { List, Map as MapIcon, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { StatusKind } from '../lib/names';
import { useConnection } from '../lib/runtime';
import { STATUS_WORD } from '../lib/status';

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  kind: StatusKind;
  icon: LucideIcon;
  label: string;
  /** Status word and reading, read out in the list view. */
  detail?: string;
}

export interface MapStop {
  n: number;
  lat: number;
  lng: number;
  state: 'done' | 'next' | 'todo';
  label: string;
  detail?: string;
}

export interface MapViewProps {
  title: string;
  center: [number, number];
  zoom: number;
  height: number | string;
  markers?: MapMarker[];
  stops?: MapStop[];
  route?: { done: [number, number][]; todo: [number, number][] };
  me?: [number, number];
  pin?: { lat: number; lng: number; onMove: (lat: number, lng: number) => void };
  showLabels?: boolean;
  toolbar?: ReactNode;
  /** Small maps on phone screens hide the map/list switch and link elsewhere. */
  hideSwitch?: boolean;
  onSelect?: (id: string) => void;
  rounded?: boolean;
}

/** OpenStreetMap data in CARTO's light, low-colour style so our markers carry the colour (spec 5.7). */
const TILES = {
  light: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
  dark: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
};
export const MAP_CREDIT =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';

function pinHtml(m: MapMarker): string {
  const Icon = m.icon;
  return renderToStaticMarkup(
    <span className={`pin ${m.kind}`} style={{ position: 'relative', margin: 0, left: 0, top: 0 }}>
      <Icon className="i s16" aria-hidden="true" />
      <span className={`shape ${m.kind}`} />
    </span>,
  );
}

const PIN_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:40px;height:40px;fill:var(--color-accent);stroke:var(--color-bg-card);stroke-width:1.5"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3" style="fill:var(--color-bg-card)"/></svg>';

export function MapView(props: MapViewProps) {
  const { online } = useConnection();
  const [view, setView] = useState<'map' | 'list'>('map');
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const onMoveRef = useRef(props.pin?.onMove);
  const onSelectRef = useRef(props.onSelect);
  onMoveRef.current = props.pin?.onMove;
  onSelectRef.current = props.onSelect;

  useEffect(() => {
    if (view !== 'map' || !el.current) return;
    const dark = document.documentElement.dataset.theme === 'dark';
    const m = L.map(el.current, { zoomControl: true, attributionControl: true }).setView(
      props.center,
      props.zoom,
    );
    L.tileLayer(dark ? TILES.dark : TILES.light, {
      attribution: MAP_CREDIT,
      maxZoom: 19,
      subdomains: 'abcd',
    }).addTo(m);
    m.attributionControl.setPrefix(false);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
      layer.current = null;
    };
    // Recreate only when switching back to the map; layers update below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    const style = getComputedStyle(document.documentElement);
    const accent = style.getPropertyValue('--color-accent').trim() || '#1F5FBF';
    const muted = style.getPropertyValue('--color-text-muted').trim() || '#706759';
    if (props.route?.done.length) {
      L.polyline(props.route.done, {
        color: muted,
        weight: 4,
        dashArray: '2 8',
        lineCap: 'round',
      }).addTo(g);
    }
    if (props.route?.todo.length) {
      L.polyline(props.route.todo, {
        color: accent,
        weight: 5,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(g);
    }
    for (const mk of props.markers ?? []) {
      const marker = L.marker([mk.lat, mk.lng], {
        icon: L.divIcon({
          className: 'sc-marker',
          html: pinHtml(mk),
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        }),
        title: `${mk.label}${mk.detail ? `, ${mk.detail}` : ''}`,
        keyboard: true,
      }).addTo(g);
      marker.bindTooltip(mk.label, {
        permanent: props.showLabels,
        direction: 'right',
        offset: [16, 0],
        className: 'sc-label',
      });
      marker.on('click', () => onSelectRef.current?.(mk.id));
    }
    for (const s of props.stops ?? []) {
      const size = s.state === 'next' ? 36 : 28;
      L.marker([s.lat, s.lng], {
        icon: L.divIcon({
          className: 'sc-marker',
          html: `<span class="stopn ${s.state === 'done' ? 'done' : s.state === 'next' ? 'next' : ''}" style="position:relative;margin:0;left:0;top:0">${s.n}</span>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        }),
        title: `Stop ${s.n}, ${s.label}`,
        zIndexOffset: s.state === 'next' ? 500 : 0,
      }).addTo(g);
    }
    if (props.me) {
      L.marker(props.me, {
        icon: L.divIcon({
          className: 'sc-marker',
          html: '<span class="me" style="position:relative;margin:0;left:0;top:0;display:block"></span>',
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        }),
        title: 'You are here',
        interactive: false,
      }).addTo(g);
    }
    if (props.pin) {
      const pin = L.marker([props.pin.lat, props.pin.lng], {
        draggable: true,
        icon: L.divIcon({
          className: 'sc-marker',
          html: PIN_SVG,
          iconSize: [40, 40],
          iconAnchor: [20, 38],
        }),
        title: 'Problem location. Drag to move.',
        keyboard: true,
      }).addTo(g);
      pin.on('dragend', () => {
        const p = pin.getLatLng();
        onMoveRef.current?.(p.lat, p.lng);
      });
    }
    // Pin identity changes each render; its position is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    view,
    props.markers,
    props.stops,
    props.route,
    props.me,
    props.pin?.lat,
    props.pin?.lng,
    props.showLabels,
  ]);

  const hasPin = Boolean(props.pin);
  useEffect(() => {
    const m = map.current;
    if (!m || !hasPin) return;
    const onClick = (e: L.LeafletMouseEvent) => onMoveRef.current?.(e.latlng.lat, e.latlng.lng);
    m.on('click', onClick);
    return () => {
      m.off('click', onClick);
    };
  }, [view, hasPin]);

  const pinLat = props.pin?.lat;
  const pinLng = props.pin?.lng;
  useEffect(() => {
    if (pinLat != null && pinLng != null) map.current?.panTo([pinLat, pinLng]);
  }, [pinLat, pinLng]);

  const listItems = [
    ...(props.stops ?? []).map((s) => ({
      key: `s${s.n}`,
      lead: (
        <span
          className={`stopn ${s.state === 'done' ? 'done' : ''}`}
          style={{ position: 'static', margin: 0, flex: 'none' }}
        >
          {s.n}
        </span>
      ),
      label: s.label,
      detail: s.detail,
      id: undefined as string | undefined,
    })),
    ...(props.markers ?? []).map((m) => ({
      key: m.id,
      lead: (
        <span className={`tag ${m.kind}`}>
          <span className={`shape ${m.kind}`} aria-hidden="true" />
          {STATUS_WORD[m.kind]}
        </span>
      ),
      label: m.label,
      detail: m.detail,
      id: m.id,
    })),
  ];

  const radius = props.rounded === false ? 0 : 12;
  return (
    <section className="col" aria-label={props.title} style={{ gap: 0 }}>
      {(!props.hideSwitch || props.toolbar) && (
        <div className="row sp" style={{ padding: '10px 12px', flexWrap: 'wrap', gap: 8 }}>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {props.toolbar}
          </div>
          {!props.hideSwitch && (
            <span className="seg" role="group" aria-label="View">
              <button
                type="button"
                className={view === 'map' ? 'on' : ''}
                aria-pressed={view === 'map'}
                onClick={() => setView('map')}
              >
                <MapIcon className="i s16" aria-hidden="true" />
                &nbsp;Map
              </button>
              <button
                type="button"
                className={view === 'list' ? 'on' : ''}
                aria-pressed={view === 'list'}
                onClick={() => setView('list')}
              >
                <List className="i s16" aria-hidden="true" />
                &nbsp;List
              </button>
            </span>
          )}
        </div>
      )}
      {view === 'map' ? (
        <div className="mapbox" style={{ height: props.height, borderRadius: radius }}>
          <div ref={el} style={{ position: 'absolute', inset: 0 }} data-testid="leaflet-map" />
          {!online && (
            <span className="plabel" style={{ left: 8, top: 8, zIndex: 500 }}>
              Map tiles need a connection. Switch to the list to see everything.
            </span>
          )}
        </div>
      ) : (
        <ul
          className="col"
          style={{
            minHeight: typeof props.height === 'number' ? Math.min(props.height, 240) : undefined,
          }}
        >
          {listItems.length === 0 && (
            <li className="p-caption t2" style={{ padding: 16 }}>
              Nothing to show here.
            </li>
          )}
          {listItems.map((i) => (
            <li
              key={i.key}
              className="row"
              style={{
                gap: 12,
                padding: '10px 16px',
                borderTop: '1px solid var(--color-border-hairline)',
              }}
            >
              {i.lead}
              <span className="col" style={{ flex: 1, minWidth: 0 }}>
                {i.id && props.onSelect ? (
                  <button
                    type="button"
                    className="link"
                    style={{
                      background: 'none',
                      border: 0,
                      padding: 0,
                      textAlign: 'left',
                      font: 'inherit',
                      fontWeight: 500,
                    }}
                    onClick={() => props.onSelect?.(i.id as string)}
                  >
                    {i.label}
                  </button>
                ) : (
                  <span style={{ fontWeight: 500 }}>{i.label}</span>
                )}
                {i.detail && <span className="p-caption t2">{i.detail}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
