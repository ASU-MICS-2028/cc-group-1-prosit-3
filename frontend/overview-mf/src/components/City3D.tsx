import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Map as MapIcon, Maximize2, Minimize2 } from 'lucide-react';
import type { SimulatorState } from '@smartcity/design';
import {
  buildRoutes, pathBetween, Path, Projection, rand, seaOutline, standInBuildings, typicalHeight,
  type CityGeoFile, type GeoBuilding, type XZ,
} from './cityGeo';

/*
 * The simulated city in 3D (three.js), at real size: one scene unit is one metre, and the places are
 * where they are in Accra. Roads follow the real driving routes and buildings are their real
 * OpenStreetMap footprints once scripts/geo/build_city_geo.py has been run (src/geo/accra-city.json);
 * before that, links are straight and buildings are stand-ins, and the view says so.
 *
 * The scene is built once; each new state from /api/v1/simulator only changes colours, sizes and
 * targets. Everything that moves smoothly (traffic, the truck, rain, readings in flight, the camera
 * flying to an area) is animated in the render loop.
 */

type Props = {
  state: SimulatorState;
  selected: string | null;
  onSelect: (id: string) => void;
};

// Traffic is drawn this many times faster than real life, so it visibly moves from above.
const TRAFFIC_SPEEDUP = 6;
const CARS_PER_ROUTE = 70;
// Where the readings go: the API and the AWS cloud are not places in Accra, so they float above it,
// over the empty north-west corner of the view (set once the city's size is known).
const API_POS = new THREE.Vector3();
const CLOUD_POS = new THREE.Vector3();

const GOOD = new THREE.Color('#13703A');
const WATCH = new THREE.Color('#E08A00');
const ACT = new THREE.Color('#D0142E');
const BLUE = new THREE.Color('#1F6FFF');
const stateColor = (s: string): THREE.Color => (s === 'act' ? ACT : s === 'watch' ? WATCH : GOOD);
// Brighter versions for the route lines, which are drawn unlit and must read at night too.
const LINE_GOOD = new THREE.Color('#34C46A');
const LINE_WATCH = new THREE.Color('#FFA51F');
const LINE_ACT = new THREE.Color('#FF3B4E');
const speedColor = (kmh: number): THREE.Color => (kmh < 12 ? LINE_ACT : kmh < 22 ? LINE_WATCH : LINE_GOOD);

/** The built map data, if scripts/geo/build_city_geo.py has been run; null otherwise. */
async function loadGeo(): Promise<CityGeoFile | null> {
  const ctx = import.meta.webpackContext('../geo', { recursive: false, regExp: /^\.\/accra-city\.json$/, mode: 'lazy' });
  const key = ctx.keys()[0];
  if (!key) return null;
  const mod = (await ctx(key)) as { default?: CityGeoFile } & CityGeoFile;
  const geo = mod.default ?? mod;
  if (!geo.places?.length) return null;
  // An early build of the script did not write "built"; routes being there means it was built.
  return { ...geo, built: geo.built ?? geo.routes.length > 0, buildings: geo.buildings ?? [], streets: geo.streets ?? [], coast: geo.coast ?? [] };
}

/** Sky colour, sun height and how dark it is, from the simulated hour (Accra sunrise ~06:00, sunset ~18:00). */
function daylight(hour: number): { sky: THREE.Color; sun: number; night: number } {
  const day = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
  const night = THREE.MathUtils.clamp(1 - day * 2.2, 0, 1);
  const dusk = Math.exp(-Math.pow(hour - 18.2, 2) / 0.6) + Math.exp(-Math.pow(hour - 6.1, 2) / 0.6);
  const sky = new THREE.Color('#0B1430').lerp(new THREE.Color('#9CC8F2'), Math.min(1, day * 1.6)).lerp(new THREE.Color('#F2A766'), Math.min(0.45, dusk * 0.5));
  return { sky, sun: day, night };
}

/** Gives every vertex of a geometry one colour, so parts can be merged into one coloured mesh. */
function paint(g: THREE.BufferGeometry, c: THREE.Color): THREE.BufferGeometry {
  const n = g.getAttribute('position').count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** A car, trotro (minibus) or waste truck made of a few boxes and wheels, merged into one mesh. Real metres, front at +z. */
function vehicleGeometry(kind: 'car' | 'trotro' | 'truck'): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, l: number, x: number, y: number, z: number, c: string): void => {
    const g = new THREE.BoxGeometry(w, h, l).toNonIndexed();
    g.translate(x, y, z);
    parts.push(paint(g, new THREE.Color(c)));
  };
  const wheels = (w: number, axles: number[]): void => {
    axles.forEach((z) => [-1, 1].forEach((s) => {
      const g = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 10).toNonIndexed();
      g.rotateZ(Math.PI / 2);
      g.translate((s * w) / 2, 0.36, z);
      parts.push(paint(g, new THREE.Color('#141414')));
    }));
  };
  if (kind === 'car') {
    box(1.8, 0.7, 4.4, 0, 0.7, 0, '#FFFFFF'); // body (tinted per car)
    box(1.6, 0.55, 2.2, 0, 1.3, -0.2, '#FFFFFF'); // cabin
    box(1.62, 0.45, 0.05, 0, 1.3, 0.92, '#24303F'); // windscreen
    box(1.62, 0.45, 0.05, 0, 1.3, -1.32, '#24303F'); // rear window
    wheels(1.8, [-1.4, 1.4]);
  } else if (kind === 'trotro') {
    box(1.95, 1.6, 4.9, 0, 1.2, 0, '#FFFFFF');
    box(1.97, 0.5, 4.6, 0, 1.55, 0, '#2A3442'); // windows band
    box(1.8, 0.25, 3.2, 0, 2.12, -0.4, '#3A3A3A'); // roof rack
    wheels(1.95, [-1.6, 1.6]);
  } else {
    box(2.4, 2.4, 2.0, 0, 1.6, 3.2, '#F1F1F1'); // cab
    box(2.5, 2.9, 6.2, 0, 1.95, -1.0, '#2F7D32'); // compactor body
    box(2.42, 0.6, 0.05, 0, 2.2, 4.22, '#24303F'); // windscreen
    box(2.52, 0.25, 6.22, 0, 3.3, -1.0, '#F2C230'); // yellow stripe
    wheels(2.4, [-3.0, -1.6, 3.0]);
  }
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}

/** All buildings as one mesh: footprints pushed up to their height, walls and roofs coloured. */
function buildingMesh(list: GeoBuilding[]): THREE.Mesh {
  const r = rand('buildings');
  const walls = ['#E9E4DA', '#D9D2C4', '#F2EEE6', '#C9D4DE', '#E7D9C3', '#DCC8B5', '#BFC8C9', '#E2D3BD'].map((c) => new THREE.Color(c));
  const roofs = ['#9C5B3B', '#7C8792', '#B7B2A8', '#8D9AA5', '#A86A4A'].map((c) => new THREE.Color(c));
  const geos: THREE.BufferGeometry[] = [];
  for (const b of list) {
    if (b.fp.length < 3) continue;
    const h = typicalHeight(b, r);
    const shape = new THREE.Shape(b.fp.map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).toNonIndexed();
    g.rotateX(-Math.PI / 2); // the shape's (x, -z) lies on the ground; the extrusion goes up
    const wall = walls[Math.floor(r() * walls.length)];
    const roof = roofs[Math.floor(r() * roofs.length)];
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const c = nor.getY(i) > 0.5 ? roof : wall;
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    geos.push(g);
  }
  const merged = geos.length ? mergeGeometries(geos) ?? new THREE.BufferGeometry() : new THREE.BufferGeometry();
  geos.forEach((g) => g.dispose());
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, emissive: new THREE.Color('#FFB85C'), emissiveIntensity: 0 });
  const mesh = new THREE.Mesh(merged, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** A flat ribbon along a polyline, width in metres, for roads seen close up. */
function ribbon(pts: XZ[], width: number, y: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * (width / 2);
    const nz = (dx / len) * (width / 2);
    pos.push(p[0] + nx, y, p[1] + nz, p[0] - nx, y, p[1] - nz);
    if (i > 0) {
      const k = i * 2;
      idx.push(k - 2, k, k - 1, k - 1, k, k + 1); // wound so the top faces up
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Round dots that stay the same size on screen, for places, traffic and readings seen from far. */
function dotTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.beginPath();
  g.arc(32, 32, 26, 0, Math.PI * 2);
  g.fillStyle = '#FFFFFF';
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

type Route = ReturnType<typeof buildRoutes>[number];
type Car = { route: number; s: number; dir: 1 | -1; kind: 0 | 1 };
type Packet = { from: THREE.Vector3; via: THREE.Vector3 | null; t: number; dur: number };
type Fly = { fromT: THREE.Vector3; toT: THREE.Vector3; fromP: THREE.Vector3; toP: THREE.Vector3; t: number };

type Scene = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  buildingMat: THREE.MeshStandardMaterial;
  routes: Route[];
  routeLines: LineMaterial[];
  lineMeshes: Line2[];
  stripes: THREE.Mesh[];
  routeSpeed: number[];
  routeLoad: number[];
  cars: Car[];
  carMeshes: [THREE.InstancedMesh, THREE.InstancedMesh];
  carDots: THREE.Points;
  placeXz: Map<string, XZ>;
  nodeDots: THREE.Points;
  nodeOrder: string[];
  feederGap: Map<string, number>;
  beacon: Map<string, THREE.Mesh>;
  bins: Map<string, THREE.Mesh>;
  flood: Map<string, THREE.Mesh>;
  truck: THREE.Group;
  truckDot: THREE.Points;
  truckPath: Path | null;
  truckS: number;
  truckGoal: number;
  rain: THREE.LineSegments;
  rainAmount: number;
  clouds: THREE.Group;
  hub: THREE.Group;
  packets: Packet[];
  packetDots: THREE.Points;
  labelEls: Array<{ el: HTMLElement; pos: THREE.Vector3 }>;
  lastSent: number;
  route: string;
  fly: Fly | null;
  home: { target: THREE.Vector3; pos: THREE.Vector3 };
  real: boolean;
  dispose: () => void;
};

function buildScene(host: HTMLDivElement, labels: HTMLDivElement, geo: CityGeoFile | null, state: SimulatorState, onSelect: (id: string) => void): Scene {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, logarithmicDepthBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  renderer.domElement.style.display = 'block';

  // Where everything is, in metres. The map data's own origin wins, so both agree exactly.
  const proj = geo ? new Projection(geo.origin.lat, geo.origin.lng) : Projection.around(state.zones);
  const placeXz = new Map<string, XZ>();
  state.zones.forEach((z) => {
    const g = geo?.places.find((p) => p.id === z.id);
    placeXz.set(z.id, g?.roadXz ?? g?.xz ?? proj.xz(z.lat, z.lng));
  });
  state.drains.forEach((d) => placeXz.set(d.id, proj.xz(d.lat, d.lng)));
  const routes = buildRoutes(geo ?? { built: false, attribution: '', origin: { lat: 0, lng: 0 }, places: [], routes: [], buildings: [], streets: [], coast: [] }, placeXz);
  const real = !!geo?.built && routes.every((r) => r.real);
  const xs = [...placeXz.values()].map((p) => p[0]);
  const zs = [...placeXz.values()].map((p) => p[1]);
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs), 2000);
  const centre = new THREE.Vector3((Math.max(...xs) + Math.min(...xs)) / 2, 0, (Math.max(...zs) + Math.min(...zs)) / 2);

  API_POS.set(Math.min(...xs) - span * 0.02, span * 0.12, Math.min(...zs) - span * 0.12);
  CLOUD_POS.set(centre.x - span * 0.05, span * 0.22, Math.min(...zs) - span * 0.3);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#9CC8F2', span * 1.2, span * 4);
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 1, span * 8);
  const home = { target: centre.clone(), pos: centre.clone().add(new THREE.Vector3(-span * 0.05, span * 0.62, span * 0.78)) };
  camera.position.copy(home.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(home.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minDistance = 25;
  controls.maxDistance = span * 2.5;
  controls.zoomSpeed = 1.6;
  controls.screenSpacePanning = false;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.25;
  controls.addEventListener('start', () => {
    controls.autoRotate = false; // stop turning once someone takes the camera
  });

  const hemi = new THREE.HemisphereLight('#DDEBFF', '#6E7B5A', 0.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#FFF3DC', 1.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);

  // Land, and the sea where the coast really is (once the map data is built).
  const land = new THREE.Mesh(new THREE.PlaneGeometry(span * 8, span * 8), new THREE.MeshStandardMaterial({ color: '#C9C2A4', roughness: 1 }));
  land.rotation.x = -Math.PI / 2;
  land.position.copy(centre).setY(-0.5);
  land.receiveShadow = true;
  // Land and sea are drawn first without writing depth, so the sea always covers the land under it
  // (half a metre apart is too close to tell apart from 20 km up) and everything else draws over both.
  (land.material as THREE.Material).depthWrite = false;
  land.renderOrder = -2;
  scene.add(land);
  const outline = seaOutline(geo?.coast ?? []);
  if (outline) {
    const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
    const sea = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: '#3C8DD6', roughness: 0.6, metalness: 0, side: THREE.DoubleSide }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = 0.1;
    sea.renderOrder = -1;
    (sea.material as THREE.Material).depthWrite = false;
    scene.add(sea);
  }

  // Buildings: the real footprints, or stand-ins around each area until the map data is built.
  const blds = geo?.buildings.length ? geo.buildings : standInBuildings(placeXz, routes);
  const buildings = buildingMesh(blds);
  scene.add(buildings);
  const buildingMat = buildings.material as THREE.MeshStandardMaterial;

  // Streets around each area (map data only), then the simulated routes on top.
  const asphalt = new THREE.MeshStandardMaterial({ color: '#5A5E66', roughness: 0.95, side: THREE.DoubleSide });
  const width: Record<string, number> = { motorway: 22, trunk: 18, primary: 14, secondary: 11, tertiary: 9, residential: 6, unclassified: 6, service: 4 };
  const streetGeos = (geo?.streets ?? []).filter((s) => s.pts.length > 1).map((s) => ribbon(s.pts, width[s.kind.replace('_link', '')] ?? 6, 0.2));
  if (streetGeos.length) {
    const streets = new THREE.Mesh(mergeGeometries(streetGeos)!, asphalt);
    streets.receiveShadow = true;
    scene.add(streets);
    streetGeos.forEach((g) => g.dispose());
  }
  const routeGeos = routes.map((r) => ribbon(r.path.pts, 16, 0.3));
  const routeRibbons = new THREE.Mesh(mergeGeometries(routeGeos)!, asphalt);
  routeRibbons.receiveShadow = true;
  scene.add(routeRibbons);
  routeGeos.forEach((g) => g.dispose());
  // A coloured line on each route that keeps its width on screen, so the network reads from far.
  // From far, a line that keeps its width on screen; close up it would cover the cars, so a painted
  // centre stripe between the two lanes takes over.
  const routeLines: LineMaterial[] = [];
  const lineMeshes: Line2[] = [];
  const stripes: THREE.Mesh[] = [];
  routes.forEach((r) => {
    const stripe = new THREE.Mesh(ribbon(r.path.pts, 1.6, 0.45), new THREE.MeshBasicMaterial({ color: LINE_GOOD, side: THREE.DoubleSide }));
    stripe.visible = false;
    scene.add(stripe);
    stripes.push(stripe);
    const lg = new LineGeometry();
    lg.setPositions(r.path.pts.flatMap(([x, z]) => [x, 2, z]));
    // Both opaque and unfogged, the casing drawn first, so the colour sits cleanly on top from any distance.
    const casingMat = new LineMaterial({ color: 0x1b2430, linewidth: 7 });
    const mat = new LineMaterial({ color: LINE_GOOD.getHex(), linewidth: 4 });
    casingMat.fog = false;
    casingMat.depthWrite = false; // so the colour line at the same height is never hidden by its casing
    mat.fog = false;
    const casing = new Line2(lg, casingMat);
    casing.renderOrder = 1;
    const line = new Line2(lg, mat);
    line.renderOrder = 2;
    scene.add(casing, line);
    routeLines.push(casingMat, mat);
    lineMeshes.push(casing, line);
  });

  // Traffic: real-size cars and trotros on their own side of the road, plus dots seen from far.
  const carMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15 });
  const carMeshes: [THREE.InstancedMesh, THREE.InstancedMesh] = [
    new THREE.InstancedMesh(vehicleGeometry('car'), carMat, routes.length * CARS_PER_ROUTE),
    new THREE.InstancedMesh(vehicleGeometry('trotro'), carMat, routes.length * CARS_PER_ROUTE),
  ];
  const tints = ['#F6C32C', '#FFFFFF', '#D0142E', '#2E6BE6', '#222631', '#C8CCD2', '#7A1E2B'].map((c) => new THREE.Color(c));
  const trotroTints = ['#F3F0E6', '#E8C547', '#FFFFFF'].map((c) => new THREE.Color(c));
  const cars: Car[] = [];
  const cr = rand('cars');
  routes.forEach((r, route) => {
    for (let i = 0; i < CARS_PER_ROUTE; i++) {
      const kind = cr() < 0.3 ? 1 : 0;
      cars.push({ route, s: cr() * r.path.length, dir: cr() < 0.5 ? 1 : -1, kind });
      const idx = cars.length - 1;
      carMeshes[kind].setColorAt(idx, kind ? trotroTints[Math.floor(cr() * 3)] : tints[Math.floor(cr() * tints.length)]);
      carMeshes[1 - kind].setColorAt(idx, tints[0]);
    }
  });
  carMeshes.forEach((m) => {
    m.castShadow = true;
    m.frustumCulled = false;
    scene.add(m);
  });
  const dot = dotTexture();
  const carDots = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(cars.length * 3), 3)),
    new THREE.PointsMaterial({ size: 4, sizeAttenuation: false, color: '#FFFFFF', map: dot, transparent: true, alphaTest: 0.3, depthWrite: false }),
  );
  carDots.frustumCulled = false;
  scene.add(carDots);

  // Places as nodes on the routes: a dot per area and drain that keeps its size, coloured by state.
  const nodeOrder = [...state.zones.map((z) => z.id), ...state.drains.map((d) => d.id)];
  const nodePos = new Float32Array(nodeOrder.length * 3);
  nodeOrder.forEach((id, i) => {
    const p = placeXz.get(id)!;
    nodePos.set([p[0], 6, p[1]], i * 3);
  });
  const nodeGeo = new THREE.BufferGeometry();
  nodeGeo.setAttribute('position', new THREE.BufferAttribute(nodePos, 3));
  nodeGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nodeOrder.length * 3).fill(0.5), 3));
  const nodeDots = new THREE.Points(nodeGeo, new THREE.PointsMaterial({ size: 18, sizeAttenuation: false, vertexColors: true, map: dot, transparent: true, alphaTest: 0.3, depthTest: false }));
  nodeDots.renderOrder = 5;
  scene.add(nodeDots);

  // Each area: a bin you can see close up, an alert beam seen from anywhere, a label.
  const beacon = new Map<string, THREE.Mesh>();
  const bins = new Map<string, THREE.Mesh>();
  const labelEls: Scene['labelEls'] = [];
  state.zones.forEach((z) => {
    const [x, zz] = placeXz.get(z.id)!;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(90, 90, 1800, 32, 1, true), new THREE.MeshBasicMaterial({ color: ACT, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    b.position.set(x, 900, zz);
    scene.add(b);
    beacon.set(z.id, b);
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.65, 1.3, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#3B6E3F', side: THREE.DoubleSide }));
    shell.position.set(x + 12, 0.65, zz + 12);
    scene.add(shell);
    const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.62, 1, 16), new THREE.MeshStandardMaterial({ color: GOOD }));
    fill.position.set(x + 12, 0.5, zz + 12);
    scene.add(fill);
    bins.set(z.id, fill);
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'city3d-label';
    el.dataset.zone = z.id;
    el.addEventListener('click', () => onSelect(z.id));
    labels.appendChild(el);
    labelEls.push({ el, pos: new THREE.Vector3(x, 6, zz) });
  });

  // Drains: a pool that spreads over the streets once the drain overflows (real metres).
  const flood = new Map<string, THREE.Mesh>();
  state.drains.forEach((d) => {
    const [x, z] = placeXz.get(d.id)!;
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ color: '#3D7FE0', transparent: true, opacity: 0, roughness: 0.1, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, 0.6, z);
    scene.add(pool);
    flood.set(d.id, pool);
    const el = document.createElement('div');
    el.className = 'city3d-tag';
    el.dataset.drain = d.id;
    labels.appendChild(el);
    labelEls.push({ el, pos: new THREE.Vector3(x, 6, z) });
  });

  // The API and the AWS cloud float above the city, since they are not places in it.
  const hub = new THREE.Group();
  const puffMat = new THREE.MeshStandardMaterial({ color: '#F4F7FF', emissive: '#9DB8FF', emissiveIntensity: 0.25, roughness: 0.9 });
  [[0, 0, 0, 420], [380, -70, 40, 320], [-370, -80, 20, 300], [140, 170, -60, 290]].forEach(([x, y, z, rr]) => {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(rr, 24, 16), puffMat);
    puff.position.set(x, y, z);
    hub.add(puff);
  });
  hub.position.copy(CLOUD_POS);
  hub.visible = false;
  scene.add(hub);
  const api = new THREE.Mesh(new THREE.OctahedronGeometry(260), new THREE.MeshStandardMaterial({ color: '#1E3A8A', emissive: '#2E5BFF', emissiveIntensity: 0.45, roughness: 0.4 }));
  api.position.copy(API_POS);
  scene.add(api);
  const apiTag = document.createElement('div');
  apiTag.className = 'city3d-tag city3d-api';
  apiTag.textContent = 'City API and app';
  const cloudTag = document.createElement('div');
  cloudTag.className = 'city3d-tag city3d-cloud';
  cloudTag.innerHTML = 'AWS cloud<br><span>IoT Core, Kinesis, Lambda</span>';
  labels.append(apiTag, cloudTag);
  labelEls.push({ el: apiTag, pos: API_POS.clone().setY(API_POS.y + 450) }, { el: cloudTag, pos: CLOUD_POS.clone().setY(CLOUD_POS.y + 650) });

  // The waste truck, real size, with a dot and a label so it can be found from far.
  const truck = new THREE.Group();
  const truckBody = new THREE.Mesh(vehicleGeometry('truck'), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
  truckBody.castShadow = true;
  truck.add(truckBody);
  scene.add(truck);
  const truckDot = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 8, 0], 3)),
    new THREE.PointsMaterial({ size: 12, sizeAttenuation: false, color: '#2F7D32', map: dot, transparent: true, alphaTest: 0.3, depthTest: false }),
  );
  truckDot.renderOrder = 6;
  truck.add(truckDot);
  const truckLabel = document.createElement('div');
  truckLabel.className = 'city3d-tag city3d-truck';
  truckLabel.textContent = 'Waste truck';
  labels.appendChild(truckLabel);
  labelEls.push({ el: truckLabel, pos: new THREE.Vector3() });
  const start = placeXz.get(state.truck.zoneId) ?? [0, 0];
  truck.position.set(start[0] + 8, 0.3, start[1] + 8);

  // Rain falls in a box around where the camera looks; clouds gather over the city.
  const DROPS = 5000;
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 6), 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#AFC8EA', transparent: true, opacity: 0.6 }));
  rain.visible = false;
  rain.frustumCulled = false;
  const rr = rand('rain');
  rain.userData.seed = Array.from({ length: DROPS * 3 }, () => rr());
  scene.add(rain);
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#6F7787', transparent: true, opacity: 0, roughness: 1, depthWrite: false });
  const cr2 = rand('clouds');
  for (let i = 0; i < 18; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(700 + cr2() * 900, 16, 12), cloudMat);
    puff.scale.y = 0.4;
    puff.position.set(centre.x - span * 0.6 + cr2() * span * 1.2, 2600 + cr2() * 500, centre.z - span * 0.6 + cr2() * span * 1.2);
    clouds.add(puff);
  }
  scene.add(clouds);

  // Readings in flight, drawn as dots that keep their size on screen.
  const packetDots = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(256 * 3), 3)),
    new THREE.PointsMaterial({ size: 9, sizeAttenuation: false, color: '#7FD3FF', map: dot, transparent: true, alphaTest: 0.3, depthWrite: false }),
  );
  packetDots.frustumCulled = false;
  scene.add(packetDots);

  const dispose = (): void => {
    controls.dispose();
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      mesh.geometry?.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((m) => m.dispose());
    });
    dot.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    labels.innerHTML = '';
  };

  return {
    renderer, scene, camera, controls, sun, hemi, buildingMat, routes, routeLines, lineMeshes, stripes,
    routeSpeed: routes.map(() => 40), routeLoad: routes.map(() => 0.4), cars, carMeshes, carDots,
    placeXz, nodeDots, nodeOrder, feederGap: new Map(), beacon, bins, flood,
    truck, truckDot, truckPath: null, truckS: 0, truckGoal: 0, rain, rainAmount: 0, clouds, hub,
    packets: [], packetDots, labelEls, lastSent: -1, route: 'api', fly: null, home, real, dispose,
  };
}

/** Moves the scene to a new state: colours, sizes, weather, light, the truck's goal and readings leaving. */
function applyState(v: Scene, s: SimulatorState, selected: string | null): void {
  const zones = new Map(s.zones.map((z) => [z.id, z]));
  const d = new Date(s.simTime);
  const hour = d.getUTCHours() + d.getUTCMinutes() / 60;

  // Light, sky and haze. Harmattan dust and rain pull the haze in.
  const { sky, sun, night } = daylight(hour);
  const worstAqi = Math.max(...s.zones.map((z) => z.aqi));
  const dust = THREE.MathUtils.clamp((worstAqi - 90) / 120, 0, 1);
  const rainK = Math.min(1, s.rainMmPerHr / 38);
  const fogColor = sky.clone().lerp(new THREE.Color('#C9A46A'), dust * 0.7).lerp(new THREE.Color('#5E6A7A'), rainK * 0.6);
  v.scene.background = fogColor;
  (v.scene.fog as THREE.Fog).color = fogColor;
  v.scene.userData.haze = 1 - dust * 0.55 - rainK * 0.35;
  v.scene.userData.sunAngle = THREE.MathUtils.clamp(((hour - 6) / 12) * Math.PI, 0.25, Math.PI - 0.25);
  v.sun.intensity = 0.35 + sun * 1.5 * (1 - rainK * 0.55) * (1 - dust * 0.35);
  v.sun.color = sun > 0.02 ? new THREE.Color('#FFF3DC').lerp(new THREE.Color('#FFB070'), Math.max(0, 1 - sun * 2.5)) : new THREE.Color('#9FB4E8');
  v.hemi.intensity = 0.55 + sun * 0.5;
  v.buildingMat.emissiveIntensity = night * 0.22;
  v.rainAmount = rainK;
  v.rain.visible = rainK > 0.02;
  (v.rain.material as THREE.LineBasicMaterial).opacity = 0.25 + rainK * 0.55;
  ((v.clouds.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).opacity = rainK * 0.85;

  // Routes: colour by speed; traffic by how many vehicles were counted at each end.
  v.routes.forEach((r, i) => {
    const za = zones.get(r.from);
    const zb = zones.get(r.to);
    if (!za || !zb) return;
    const kmh = (za.speedKmh + zb.speedKmh) / 2;
    v.routeSpeed[i] = kmh;
    v.routeLoad[i] = Math.min(1, (za.vehicles + zb.vehicles) / 2 / 110);
    v.routeLines[i * 2 + 1].color.copy(speedColor(kmh));
    (v.stripes[i].material as THREE.MeshBasicMaterial).color.copy(speedColor(kmh));
  });

  // Nodes: state colour (blue when picked).
  const colors = v.nodeDots.geometry.getAttribute('color') as THREE.BufferAttribute;
  v.nodeOrder.forEach((id, i) => {
    const z = zones.get(id);
    const dr = s.drains.find((x) => x.id === id);
    const c = id === selected ? BLUE : z ? stateColor(z.state) : dr ? (dr.state === 'good' ? new THREE.Color('#3D7FE0') : stateColor(dr.state)) : GOOD;
    colors.setXYZ(i, c.r, c.g, c.b);
  });
  colors.needsUpdate = true;
  v.nodeDots.userData.base = Float32Array.from(colors.array as Float32Array);
  const urgent = new Set(s.incidents.filter((i) => !i.resolvedAt && i.severity === 'act').map((i) => i.zoneId));
  s.zones.forEach((z) => {
    const b = v.beacon.get(z.id);
    if (b) b.userData.on = urgent.has(z.id);
    const fill = v.bins.get(z.id);
    if (fill) {
      const f = Math.max(0.04, z.binFillPct / 100) * 1.2;
      fill.scale.y = f;
      fill.position.y = f / 2;
      (fill.material as THREE.MeshStandardMaterial).color.copy(z.binFillPct >= 90 ? ACT : z.binFillPct >= 75 ? WATCH : GOOD);
    }
    v.feederGap.set(z.id, z.loadKw > 0 ? (z.loadKw - z.meterKw) / z.loadKw : 0);
  });

  // Floods spread up to a few hundred metres around an overflowing drain.
  s.drains.forEach((dr) => {
    const pool = v.flood.get(dr.id);
    if (!pool) return;
    const over = Math.max(0, dr.levelPct - 92) / 25;
    pool.scale.setScalar(20 + over * 380);
    (pool.material as THREE.MeshStandardMaterial).opacity = Math.min(0.75, over * 1.6);
  });

  // Truck: follow the roads from where it was to where it is heading, as far as the API says it got.
  const t = s.truck;
  const from = zones.get(t.zoneId);
  const to = t.headingTo ? zones.get(t.headingTo) : undefined;
  if (from && to) {
    const path = pathBetween(v.routes, from.id, to.id);
    const same = v.truckPath && path && v.truckPath.length === path.length && v.truckPath.pts[0][0] === path.pts[0][0] && v.truckPath.pts[0][1] === path.pts[0][1];
    if (path && !same) {
      v.truckPath = path;
      v.truckS = 0;
    }
    const total = Math.hypot(from.lat - to.lat, from.lng - to.lng) || 1;
    const f = THREE.MathUtils.clamp(1 - Math.hypot(t.lat - to.lat, t.lng - to.lng) / total, 0, 1);
    v.truckGoal = f * (v.truckPath?.length ?? 0);
  } else if (v.truckPath) {
    v.truckGoal = v.truckPath.length; // arrived: finish the drive
  }

  // Readings leaving the city: one dot per area each time a batch goes out.
  v.route = s.pipeline.route;
  const sentNow = s.pipeline.readingsSent;
  if (s.running && v.lastSent >= 0 && sentNow > v.lastSent) {
    s.zones.forEach((z, k) => {
      const p = v.placeXz.get(z.id)!;
      v.packets.push({ from: new THREE.Vector3(p[0], 30, p[1]), via: s.pipeline.route === 'cloud' ? CLOUD_POS.clone() : null, t: -k * 0.06, dur: s.pipeline.route === 'cloud' ? 3.4 : 1.8 });
    });
    v.packets = v.packets.slice(-250);
  }
  v.lastSent = sentNow;

  v.labelEls.forEach(({ el }) => {
    const id = el.dataset.zone;
    if (id) {
      const z = zones.get(id);
      if (!z) return;
      el.dataset.state = z.id === selected ? 'selected' : z.state;
      el.innerHTML = `<strong>${z.name}</strong><span>${Math.round(z.speedKmh)} km/h · bin ${Math.round(z.binFillPct)}%</span>`;
    }
    const drainId = el.dataset.drain;
    if (drainId) {
      const dr = s.drains.find((x) => x.id === drainId);
      if (!dr) return;
      el.dataset.state = dr.state;
      el.textContent = `${dr.name.split(/[ ,]/)[0]} drain ${Math.round(dr.levelPct)}%`;
    }
  });
}

/** Starts a smooth camera flight to a place, or back to the whole city. */
function flyTo(v: Scene, target: THREE.Vector3, distance: number): void {
  v.controls.autoRotate = false;
  const dir = v.camera.position.clone().sub(v.controls.target).normalize();
  if (dir.y < 0.35) dir.setY(0.55).normalize();
  v.fly = { fromT: v.controls.target.clone(), toT: target.clone(), fromP: v.camera.position.clone(), toP: target.clone().addScaledVector(dir, distance), t: 0 };
}

export function City3D({ state, selected, onSelect }: Props): React.ReactElement {
  const frameRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;
  const firstState = useRef(state);
  const [geo, setGeo] = useState<CityGeoFile | null | undefined>(undefined);
  const [full, setFull] = useState(false);
  const [failed, setFailed] = useState(false);
  const [real, setReal] = useState(false);

  useEffect(() => {
    let alive = true;
    loadGeo().then((g) => alive && setGeo(g), () => alive && setGeo(null));
    return () => {
      alive = false;
    };
  }, []);

  // Fullscreen: the real thing where the browser allows it, a fixed overlay where it does not (iPhone).
  useEffect(() => {
    const onChange = (): void => setFull(!!frameRef.current && document.fullscreenElement === frameRef.current);
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !document.fullscreenElement) setFull(false);
    };
    document.addEventListener('fullscreenchange', onChange);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      window.removeEventListener('keydown', onKey);
    };
  }, []);
  const toggleFull = (): void => {
    const el = frameRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (full) setFull(false);
    else if (typeof el.requestFullscreen === 'function') el.requestFullscreen().catch(() => setFull(true));
    else setFull(true);
  };
  const goHome = (): void => {
    const v = sceneRef.current;
    if (v) flyTo(v, v.home.target, v.home.pos.distanceTo(v.home.target));
  };

  useEffect(() => {
    const host = hostRef.current;
    const labels = labelsRef.current;
    const frame = frameRef.current;
    if (!host || !labels || !frame || geo === undefined) return undefined;
    let v: Scene;
    try {
      v = buildScene(host, labels, geo, firstState.current, (id) => {
        selectRef.current(id);
        const p = v.placeXz.get(id);
        if (p) flyTo(v, new THREE.Vector3(p[0], 0, p[1]), 650);
      });
    } catch {
      setFailed(true);
      return undefined;
    }
    sceneRef.current = v;
    setReal(v.real);

    const resize = (): void => {
      const w = host.clientWidth;
      const fs = document.fullscreenElement === frame || frame.classList.contains('city3d-full');
      const narrow = w < 640;
      const h = fs ? window.innerHeight : narrow ? Math.round(w * 0.8) : Math.max(320, Math.round(w * 0.56));
      v.renderer.setSize(w, h);
      labels.classList.toggle('city3d-compact', narrow);
      v.camera.fov = narrow ? 52 : 42;
      v.camera.aspect = w / h;
      v.camera.updateProjectionMatrix();
      v.routeLines.forEach((m) => m.resolution.set(w, h));
      labels.style.height = `${h}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(frame);
    window.addEventListener('resize', resize);

    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const one = new THREE.Vector3(1, 1, 1);
    const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
    const tmp = new THREE.Vector3();
    const at = { x: 0, z: 0, heading: 0 };
    const clock = new THREE.Clock();
    let raf = 0;
    const loop = (): void => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, clock.getDelta());
      const time = clock.elapsedTime;

      if (v.fly) {
        v.fly.t = Math.min(1, v.fly.t + dt / 1.6);
        const k = v.fly.t < 0.5 ? 2 * v.fly.t * v.fly.t : 1 - Math.pow(-2 * v.fly.t + 2, 2) / 2;
        v.controls.target.lerpVectors(v.fly.fromT, v.fly.toT, k);
        v.camera.position.lerpVectors(v.fly.fromP, v.fly.toP, k);
        if (v.fly.t >= 1) v.fly = null;
      }
      v.controls.update();
      const camDist = v.camera.position.distanceTo(v.controls.target);

      // Sun and shadows follow what the camera looks at, sized to the view.
      const shadowSize = THREE.MathUtils.clamp(camDist * 0.9, 150, 6000);
      const angle = (v.scene.userData.sunAngle as number | undefined) ?? 1;
      v.sun.position.copy(v.controls.target).add(tmp.set(Math.cos(angle) * shadowSize, Math.sin(angle) * shadowSize, -shadowSize * 0.4));
      v.sun.target.position.copy(v.controls.target);
      const sc = v.sun.shadow.camera;
      sc.left = sc.bottom = -shadowSize;
      sc.right = sc.top = shadowSize;
      sc.near = 1;
      sc.far = shadowSize * 4;
      sc.updateProjectionMatrix();
      const fog = v.scene.fog as THREE.Fog;
      const haze = (v.scene.userData.haze as number | undefined) ?? 1;
      fog.near = camDist * 1.2 * haze;
      fog.far = Math.max(fog.near + 500, camDist * 5 * haze);

      // Traffic: as many vehicles as the route's load, moving at its speed, on their own side.
      const carPos = v.carDots.geometry.getAttribute('position') as THREE.BufferAttribute;
      const counts = v.routes.map(() => 0);
      v.cars.forEach((c, i) => {
        const r = v.routes[c.route];
        counts[c.route]++;
        const mesh = v.carMeshes[c.kind];
        v.carMeshes[1 - c.kind].setMatrixAt(i, hidden);
        if (counts[c.route] > 6 + v.routeLoad[c.route] * (CARS_PER_ROUTE - 6)) {
          mesh.setMatrixAt(i, hidden);
          carPos.setXYZ(i, 0, -1e6, 0);
          return;
        }
        const kmh = Math.max(3, v.routeSpeed[c.route]) * (c.kind ? 0.85 : 1);
        c.s += c.dir * (kmh / 3.6) * TRAFFIC_SPEEDUP * dt;
        if (c.s > r.path.length) c.s -= r.path.length;
        if (c.s < 0) c.s += r.path.length;
        r.path.at(c.s, at);
        const heading = c.dir > 0 ? at.heading : at.heading + Math.PI;
        // Ghana drives on the right: shift to the right of the direction of travel.
        tmp.set(at.x - Math.cos(heading) * 3.2, 0.3, at.z + Math.sin(heading) * 3.2);
        q.setFromAxisAngle(up, heading);
        m4.compose(tmp, q, one);
        mesh.setMatrixAt(i, m4);
        carPos.setXYZ(i, tmp.x, 3, tmp.z);
      });
      v.carMeshes.forEach((m) => (m.instanceMatrix.needsUpdate = true));
      carPos.needsUpdate = true;
      v.carDots.visible = camDist > 1800;
      const close = camDist < 3000;
      v.lineMeshes.forEach((m) => (m.visible = !close));
      v.stripes.forEach((m) => (m.visible = close));

      // Alert beams pulse; a feeder losing readings makes its node flicker.
      v.beacon.forEach((b) => {
        (b.material as THREE.MeshBasicMaterial).opacity = b.userData.on ? 0.16 + 0.12 * Math.sin(time * 5) : 0;
      });
      const base = v.nodeDots.userData.base as Float32Array | undefined;
      if (base) {
        const colors = v.nodeDots.geometry.getAttribute('color') as THREE.BufferAttribute;
        v.nodeOrder.forEach((id, i) => {
          const off = (v.feederGap.get(id) ?? 0) > 0.2 && Math.sin(time * 23 + i) > 0.6;
          colors.setXYZ(i, off ? 0.15 : base[i * 3], off ? 0.15 : base[i * 3 + 1], off ? 0.15 : base[i * 3 + 2]);
        });
        colors.needsUpdate = true;
      }

      // Rain falls around where the camera looks.
      if (v.rain.visible) {
        const box = THREE.MathUtils.clamp(camDist * 1.4, 300, 12000);
        const height = box * 0.5;
        const drop = box * 0.012;
        const seed = v.rain.userData.seed as number[];
        const pos = v.rain.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = pos.array as Float32Array;
        const fall = time * height * (0.5 + 0.5 * v.rainAmount);
        for (let i = 0; i < seed.length / 3; i++) {
          const x = v.controls.target.x + (seed[i * 3] - 0.5) * box;
          const z = v.controls.target.z + (seed[i * 3 + 1] - 0.5) * box;
          const y = height - ((seed[i * 3 + 2] * height + fall) % height);
          arr.set([x, y + drop, z, x + drop * 0.1, y, z], i * 6);
        }
        pos.needsUpdate = true;
      }

      // The truck drives along the roads toward how far the API says it got.
      if (v.truckPath) {
        const step = Math.max(8, Math.abs(v.truckGoal - v.truckS) * 1.5) * dt;
        if (v.truckS < v.truckGoal) v.truckS = Math.min(v.truckGoal, v.truckS + step);
        v.truckPath.at(v.truckS, at);
        v.truck.position.set(at.x - Math.cos(at.heading) * 3.2, 0.3, at.z + Math.sin(at.heading) * 3.2);
        v.truck.rotation.y = at.heading;
      }
      v.truckDot.visible = camDist > 1200;

      // Readings in flight: up to the cloud and on to the API, or straight to the API.
      const pk = v.packetDots.geometry.getAttribute('position') as THREE.BufferAttribute;
      v.packets = v.packets.filter((p) => {
        p.t += dt / p.dur;
        return p.t < 1;
      });
      for (let i = 0; i < pk.count; i++) {
        const p = v.packets[i];
        if (!p || p.t < 0) {
          pk.setXYZ(i, 0, -1e6, 0);
          continue;
        }
        if (p.via) {
          const half = p.t < 0.5;
          const k = half ? p.t * 2 : (p.t - 0.5) * 2;
          tmp.copy(half ? p.from : p.via).lerp(half ? p.via : API_POS, k);
        } else {
          tmp.copy(p.from).lerp(API_POS, p.t);
        }
        pk.setXYZ(i, tmp.x, tmp.y, tmp.z);
      }
      pk.needsUpdate = true;
      v.hub.visible = v.route === 'cloud';

      v.renderer.render(v.scene, v.camera);

      // HTML labels follow their places; hidden when off screen. Drain tags show close up or when in trouble.
      const w = v.renderer.domElement.clientWidth;
      const h = v.renderer.domElement.clientHeight;
      v.labelEls.forEach(({ el, pos }) => {
        if (el.classList.contains('city3d-truck')) pos.copy(v.truck.position).setY(9);
        let show = true;
        if (el.classList.contains('city3d-cloud')) show = v.route === 'cloud';
        if (el.dataset.drain) show = camDist < 9000 || el.dataset.state !== 'good';
        tmp.copy(pos).project(v.camera);
        const visible = show && tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05;
        el.style.visibility = visible ? 'visible' : 'hidden';
        el.style.transform = `translate(-50%, -100%) translate(${((tmp.x + 1) / 2) * w}px, ${((1 - tmp.y) / 2) * h - 10}px)`;
      });
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', resize);
      sceneRef.current = null;
      v.dispose();
    };
  }, [geo]);

  useEffect(() => {
    const v = sceneRef.current;
    if (v) applyState(v, state, selected);
  }, [state, selected, geo]);

  const btn = 'pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-full bg-white/90 px-3 text-[13px] font-medium text-slate-900 shadow-sm ring-1 ring-black/10 hover:bg-white';
  return (
    <div ref={frameRef} className={`city3d-frame relative w-full overflow-hidden bg-[#0B1430] ${full ? 'city3d-full' : ''}`}>
      <div ref={hostRef} className="w-full" role="img" aria-label="3D view of the simulated city at real size" />
      <div ref={labelsRef} className="pointer-events-none absolute inset-x-0 top-0 [&>button]:pointer-events-auto" />
      {failed ? (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white/85">This browser cannot draw 3D (WebGL is off). Use the flat map instead.</div>
      ) : null}
      {geo === undefined ? <div className="flex h-64 items-center justify-center text-sm text-white/80">Loading the map of Accra…</div> : null}
      <div className="pointer-events-none absolute right-3 top-3 flex gap-2">
        <button type="button" className={btn} onClick={goHome} aria-label="Show the whole city">
          <MapIcon className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Whole city</span>
        </button>
        <button type="button" className={btn} onClick={toggleFull} aria-label={full ? 'Leave fullscreen' : 'Fullscreen'} aria-pressed={full}>
          {full ? <Minimize2 className="h-4 w-4" aria-hidden="true" /> : <Maximize2 className="h-4 w-4" aria-hidden="true" />}
          <span className="hidden sm:inline">{full ? 'Exit' : 'Fullscreen'}</span>
        </button>
      </div>
      <div className="pointer-events-none absolute bottom-2 left-3 right-3 flex flex-wrap items-end justify-between gap-x-3 gap-y-1 text-[11px] text-white/90 [text-shadow:0_1px_2px_rgba(0,0,0,0.7)]">
        <span>
          {geo === undefined ? '' : real ? 'Real size. Roads follow the actual driving routes. ' : 'Real size and places. Real routes and buildings show once the map data is built. '}
          Traffic moves {TRAFFIC_SPEEDUP} times faster than life.
        </span>
        {real && geo?.attribution ? <span>{geo.attribution}</span> : null}
      </div>
    </div>
  );
}
