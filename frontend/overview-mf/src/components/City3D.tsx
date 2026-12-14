import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { SimulatorState } from '@smartcity/design';

/*
 * The simulated city in 3D (three.js). It draws the same eight areas, four drains and one truck as
 * the flat map, from the same /api/v1/simulator state, and adds what a flat map cannot show well:
 * day and night, rain, harmattan haze, cars moving at the speed the roads allow, bins filling, drains
 * rising, a flickering feeder, and each reading leaving its area's gateway on its way to the app.
 *
 * The scene is built once; each new state only changes colours, sizes and targets. Everything that
 * moves smoothly (cars, rain, the truck, readings in flight) is animated in the render loop.
 */

type Props = {
  state: SimulatorState;
  selected: string | null;
  onSelect: (id: string) => void;
};

// The flat map's schematic layout (1000 x 600), so both views agree on where things are.
const ZONE_XY: Record<string, [number, number]> = {
  CIRCLE: [215, 300],
  MAKOLA: [215, 470],
  OSU: [420, 470],
  AIRPORT: [430, 280],
  EAST_LEGON: [610, 205],
  MADINA: [565, 75],
  SPINTEX: [760, 300],
  TEMA: [915, 215],
};
const DRAIN_XY: Record<string, [number, number]> = { ODAWNA: [300, 225], KANESHIE: [90, 360], KORLE: [80, 515], NIMA: [320, 385] };
const ROADS: Array<[string, string]> = [
  ['CIRCLE', 'MAKOLA'], ['MAKOLA', 'OSU'], ['CIRCLE', 'AIRPORT'], ['OSU', 'AIRPORT'], ['AIRPORT', 'EAST_LEGON'],
  ['EAST_LEGON', 'MADINA'], ['AIRPORT', 'MADINA'], ['AIRPORT', 'SPINTEX'], ['SPINTEX', 'TEMA'], ['EAST_LEGON', 'SPINTEX'],
];
// How built-up each area is: towers in the centre, low homes in East Legon and Madina.
const DENSITY: Record<string, { count: number; tall: number; spread: number }> = {
  CIRCLE: { count: 34, tall: 9, spread: 6.5 },
  MAKOLA: { count: 40, tall: 6, spread: 6.5 },
  OSU: { count: 30, tall: 7, spread: 6 },
  AIRPORT: { count: 26, tall: 12, spread: 6 },
  EAST_LEGON: { count: 26, tall: 3, spread: 7 },
  MADINA: { count: 30, tall: 3.5, spread: 6.5 },
  SPINTEX: { count: 20, tall: 5, spread: 6.5 },
  TEMA: { count: 18, tall: 6, spread: 7 },
};
// Where the city's API sits, and the cloud (IoT Core, Kinesis, Lambda) the readings pass through.
const API_XY: [number, number] = [330, 400];
const CLOUD_POS = new THREE.Vector3(10, 30, -38);

const SCALE = 10;
const toWorld = ([x, y]: [number, number]): THREE.Vector3 => new THREE.Vector3((x - 500) / SCALE, 0, (y - 300) / SCALE);
const zoneWorld = (id: string): THREE.Vector3 => toWorld(ZONE_XY[id] ?? [500, 300]);

const GOOD = new THREE.Color('#13703A');
const WATCH = new THREE.Color('#E08A00');
const ACT = new THREE.Color('#D0142E');
const BLUE = new THREE.Color('#1F6FFF');
const stateColor = (s: string): THREE.Color => (s === 'act' ? ACT : s === 'watch' ? WATCH : GOOD);
const speedColor = (kmh: number): THREE.Color => (kmh < 12 ? ACT : kmh < 22 ? WATCH : GOOD);

/** Seeded random numbers, so the skyline is the same on every load. */
function rand(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** A facade with a grid of windows, some lit, used for both the day colour and the night glow. */
function windowTextures(): { map: THREE.CanvasTexture; glow: THREE.CanvasTexture } {
  const make = (night: boolean): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = night ? '#000000' : '#FFFFFF';
    g.fillRect(0, 0, 64, 128);
    const r = rand('windows');
    for (let y = 6; y < 124; y += 10) {
      for (let x = 5; x < 60; x += 12) {
        const lit = r() < 0.55;
        g.fillStyle = night ? (lit ? '#FFD58A' : '#000000') : '#9AA7B8';
        g.fillRect(x, y, 7, 5);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  return { map: make(false), glow: make(true) };
}

function sampleCoast(): THREE.Vector2[] {
  // Same curve as the flat map's coastline: M0,575 C180,560 360,552 520,520 S760,420 1000,345
  const a = new THREE.CubicBezierCurve(new THREE.Vector2(0, 575), new THREE.Vector2(180, 560), new THREE.Vector2(360, 552), new THREE.Vector2(520, 520));
  const b = new THREE.CubicBezierCurve(new THREE.Vector2(520, 520), new THREE.Vector2(680, 488), new THREE.Vector2(760, 420), new THREE.Vector2(1000, 345));
  return [...a.getPoints(24), ...b.getPoints(24).slice(1)];
}

/** Sky colour, sun height and how dark it is, from the simulated hour (Accra sunrise ~06:00, sunset ~18:00). */
function daylight(hour: number): { sky: THREE.Color; sun: number; night: number } {
  const day = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI)); // 0 at night, 1 at noon
  const night = THREE.MathUtils.clamp(1 - day * 2.2, 0, 1);
  const dusk = Math.exp(-Math.pow(hour - 18.2, 2) / 0.6) + Math.exp(-Math.pow(hour - 6.1, 2) / 0.6);
  const sky = new THREE.Color('#0B1430').lerp(new THREE.Color('#9CC8F2'), Math.min(1, day * 1.6)).lerp(new THREE.Color('#F2A766'), Math.min(0.55, dusk * 0.6));
  return { sky, sun: day, night };
}

type Car = { road: number; t: number; dir: 1 | -1; lane: number };
type Packet = { from: THREE.Vector3; via: THREE.Vector3 | null; to: THREE.Vector3; t: number; dur: number; mesh: THREE.Mesh };

type Scene = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  buildingMat: THREE.MeshStandardMaterial;
  roadFlow: THREE.Mesh[];
  carMesh: THREE.InstancedMesh;
  cars: Car[];
  roadSpeed: number[];
  roadLoad: number[];
  zoneRing: Map<string, THREE.Mesh>;
  beacon: Map<string, THREE.Mesh>;
  binFill: Map<string, THREE.Mesh>;
  pole: Map<string, THREE.Mesh>;
  poleGap: Map<string, number>;
  drainWater: Map<string, THREE.Mesh>;
  flood: Map<string, THREE.Mesh>;
  truck: THREE.Group;
  truckTarget: THREE.Vector3;
  rain: THREE.LineSegments;
  rainAmount: number;
  clouds: THREE.Group;
  hub: THREE.Group;
  packets: Packet[];
  packetGeo: THREE.SphereGeometry;
  labels: HTMLDivElement;
  labelEls: Array<{ el: HTMLElement; pos: THREE.Vector3 }>;
  lastSent: number;
  lastTicks: number;
  route: string;
  dispose: () => void;
};

function buildScene(host: HTMLDivElement, labels: HTMLDivElement, onSelect: (id: string) => void): Scene {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  renderer.domElement.style.display = 'block';

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#9CC8F2', 90, 220);
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.5, 600);
  camera.position.set(-4, 46, 58);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(4, 0, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.44;
  controls.minDistance = 25;
  controls.maxDistance = 170;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.35;
  controls.addEventListener('start', () => {
    controls.autoRotate = false; // stop turning once someone takes the camera
  });

  const hemi = new THREE.HemisphereLight('#DDEBFF', '#6E7B5A', 0.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#FFF3DC', 1.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -70;
  sc.right = 70;
  sc.top = 50;
  sc.bottom = -50;
  sc.far = 260;
  scene.add(sun, sun.target);

  // Land and sea
  const land = new THREE.Mesh(new THREE.PlaneGeometry(520, 380), new THREE.MeshStandardMaterial({ color: '#C9C2A4', roughness: 1 }));
  land.rotation.x = -Math.PI / 2;
  land.position.set(0, -0.05, -10);
  land.receiveShadow = true;
  scene.add(land);
  const coast = sampleCoast();
  const seaShape = new THREE.Shape();
  seaShape.moveTo((coast[0].x - 500) / SCALE - 60, -(coast[0].y - 300) / SCALE);
  coast.forEach((p) => seaShape.lineTo((p.x - 500) / SCALE, -(p.y - 300) / SCALE));
  seaShape.lineTo((1000 - 500) / SCALE + 60, -(345 - 300) / SCALE);
  seaShape.lineTo(110, -90);
  seaShape.lineTo(-110, -90);
  const sea = new THREE.Mesh(new THREE.ShapeGeometry(seaShape), new THREE.MeshStandardMaterial({ color: '#3C8DD6', roughness: 0.35, metalness: 0.1 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = 0.02;
  sea.receiveShadow = true;
  scene.add(sea);
  // A pale beach line along the coast
  const beach = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(coast.map((p) => new THREE.Vector3((p.x - 500) / SCALE, 0.08, (p.y - 300) / SCALE))),
    new THREE.LineBasicMaterial({ color: '#F1E4C0' }),
  );
  scene.add(beach);

  // Buildings: one instanced mesh for the whole skyline.
  const { map, glow } = windowTextures();
  const buildingMat = new THREE.MeshStandardMaterial({ map, emissiveMap: glow, emissive: new THREE.Color('#FFC46B'), emissiveIntensity: 0, roughness: 0.85 });
  const blocks: Array<{ p: THREE.Vector3; w: number; d: number; h: number; c: THREE.Color }> = [];
  const palette = ['#E9E4DA', '#D9D2C4', '#F2EEE6', '#C9D4DE', '#E7D9C3', '#DCC8B5', '#BFC8C9'].map((c) => new THREE.Color(c));
  Object.entries(DENSITY).forEach(([id, d]) => {
    const r = rand(id);
    const c = zoneWorld(id);
    for (let i = 0; i < d.count; i++) {
      const a = r() * Math.PI * 2;
      const dist = 2.2 + Math.sqrt(r()) * d.spread;
      const p = new THREE.Vector3(c.x + Math.cos(a) * dist, 0, c.z + Math.sin(a) * dist);
      const near = 1 - dist / (d.spread + 2.2);
      const h = 0.8 + r() * d.tall * (0.35 + near);
      blocks.push({ p, w: 0.9 + r() * 1.4, d: 0.9 + r() * 1.4, h, c: palette[Math.floor(r() * palette.length)] });
    }
  });
  const buildings = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), buildingMat, blocks.length);
  const m4 = new THREE.Matrix4();
  blocks.forEach((b, i) => {
    m4.compose(new THREE.Vector3(b.p.x, b.h / 2, b.p.z), new THREE.Quaternion(), new THREE.Vector3(b.w, b.h, b.d));
    buildings.setMatrixAt(i, m4);
    buildings.setColorAt(i, b.c);
  });
  buildings.castShadow = true;
  buildings.receiveShadow = true;
  scene.add(buildings);

  // Roads, a speed strip on each, and power lines strung along them.
  const roadFlow: THREE.Mesh[] = [];
  const roadMat = new THREE.MeshStandardMaterial({ color: '#4A4E57', roughness: 0.95 });
  const powerPts: THREE.Vector3[] = [];
  ROADS.forEach(([a, b]) => {
    const pa = zoneWorld(a);
    const pb = zoneWorld(b);
    const len = pa.distanceTo(pb);
    const mid = pa.clone().add(pb).multiplyScalar(0.5);
    const angle = Math.atan2(pb.x - pa.x, pb.z - pa.z);
    const road = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, len), roadMat);
    road.position.set(mid.x, 0.06, mid.z);
    road.rotation.y = angle;
    road.receiveShadow = true;
    scene.add(road);
    const flow = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, len), new THREE.MeshStandardMaterial({ color: GOOD, emissive: GOOD, emissiveIntensity: 0.35 }));
    flow.position.set(mid.x, 0.08, mid.z);
    flow.rotation.y = angle;
    scene.add(flow);
    roadFlow.push(flow);
    const side = new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle)).multiplyScalar(1.8);
    powerPts.push(pa.clone().add(side).setY(3.2), pb.clone().add(side).setY(3.2));
  });
  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(powerPts), new THREE.LineBasicMaterial({ color: '#2B2F3A', transparent: true, opacity: 0.55 })));

  // Cars: up to 14 per road, shown in proportion to the vehicles counted.
  const CARS_PER_ROAD = 14;
  const carMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.4, 1), new THREE.MeshStandardMaterial({ roughness: 0.5 }), ROADS.length * CARS_PER_ROAD);
  carMesh.castShadow = true;
  const carColors = ['#F6C32C', '#FFFFFF', '#D0142E', '#2E6BE6', '#222631', '#E7E7E7'].map((c) => new THREE.Color(c));
  const cars: Car[] = [];
  const cr = rand('cars');
  ROADS.forEach((_, road) => {
    for (let i = 0; i < CARS_PER_ROAD; i++) {
      cars.push({ road, t: cr(), dir: cr() < 0.5 ? 1 : -1, lane: 0 });
      carMesh.setColorAt(cars.length - 1, carColors[Math.floor(cr() * carColors.length)]);
    }
  });
  cars.forEach((c) => (c.lane = c.dir));
  scene.add(carMesh);

  // Each area: a ring that shows its state, an alert beacon, a bin, a feeder pole and a gateway mast.
  const zoneRing = new Map<string, THREE.Mesh>();
  const beacon = new Map<string, THREE.Mesh>();
  const binFill = new Map<string, THREE.Mesh>();
  const pole = new Map<string, THREE.Mesh>();
  const labelEls: Scene['labelEls'] = [];
  Object.keys(ZONE_XY).forEach((id) => {
    const c = zoneWorld(id);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.0, 40), new THREE.MeshBasicMaterial({ color: GOOD, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(c.x, 0.16, c.z);
    ring.userData.zone = id;
    scene.add(ring);
    zoneRing.set(id, ring);

    const b = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 40, 24, 1, true), new THREE.MeshBasicMaterial({ color: ACT, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    b.position.set(c.x, 20, c.z);
    scene.add(b);
    beacon.set(id, b);

    const binShell = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.8, 18, 1, true), new THREE.MeshStandardMaterial({ color: '#9AA3AE', transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
    binShell.position.set(c.x + 1.6, 0.9, c.z + 1.6);
    scene.add(binShell);
    const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 18), new THREE.MeshStandardMaterial({ color: GOOD }));
    fill.position.set(c.x + 1.6, 0.5, c.z + 1.6);
    fill.castShadow = true;
    scene.add(fill);
    binFill.set(id, fill);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.2, 6), new THREE.MeshStandardMaterial({ color: '#3B4150' }));
    mast.position.set(c.x - 1.7, 2.1, c.z - 1.4);
    scene.add(mast);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshStandardMaterial({ color: '#7FD3FF', emissive: '#7FD3FF', emissiveIntensity: 1.2 }));
    lamp.position.set(c.x - 1.7, 4.4, c.z - 1.4);
    scene.add(lamp);
    pole.set(id, lamp);

    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'city3d-label';
    el.dataset.zone = id;
    el.addEventListener('click', () => onSelect(id));
    labels.appendChild(el);
    labelEls.push({ el, pos: new THREE.Vector3(c.x, 5.6, c.z) });
  });

  // Drains: an open channel and its water; a pool spreads on the road once it overflows.
  const drainWater = new Map<string, THREE.Mesh>();
  const flood = new Map<string, THREE.Mesh>();
  Object.entries(DRAIN_XY).forEach(([id, xy]) => {
    const p = toWorld(xy);
    const channel = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2, 4.2), new THREE.MeshStandardMaterial({ color: '#7D7A72', transparent: true, opacity: 0.55 }));
    channel.position.set(p.x, 1, p.z);
    scene.add(channel);
    const water = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1, 4), new THREE.MeshStandardMaterial({ color: BLUE, emissive: BLUE, emissiveIntensity: 0.25, transparent: true, opacity: 0.85 }));
    water.position.set(p.x, 0.5, p.z);
    scene.add(water);
    drainWater.set(id, water);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshStandardMaterial({ color: '#3D7FE0', transparent: true, opacity: 0, roughness: 0.15 }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(p.x, 0.2, p.z);
    scene.add(pool);
    flood.set(id, pool);
    const el = document.createElement('div');
    el.className = 'city3d-tag';
    el.dataset.drain = id;
    labels.appendChild(el);
    labelEls.push({ el, pos: new THREE.Vector3(p.x, 0.5, p.z + 3.4) });
  });

  // The city's API (the app) and the cloud the readings travel through.
  const apiPos = toWorld(API_XY);
  const api = new THREE.Mesh(new THREE.BoxGeometry(3.2, 7, 3.2), new THREE.MeshStandardMaterial({ color: '#1E3A8A', emissive: '#2E5BFF', emissiveIntensity: 0.25, roughness: 0.4 }));
  api.position.set(apiPos.x, 3.5, apiPos.z);
  api.castShadow = true;
  scene.add(api);
  const apiTop = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.5, 8), new THREE.MeshStandardMaterial({ color: '#C7D2FE', emissive: '#C7D2FE', emissiveIntensity: 0.6 }));
  apiTop.position.set(apiPos.x, 8.2, apiPos.z);
  scene.add(apiTop);
  const apiLabel = document.createElement('div');
  apiLabel.className = 'city3d-tag city3d-api';
  apiLabel.textContent = 'City API and app';
  labels.appendChild(apiLabel);
  labelEls.push({ el: apiLabel, pos: new THREE.Vector3(apiPos.x - 4.2, 7.5, apiPos.z + 1.5) });

  const hub = new THREE.Group();
  const puffMat = new THREE.MeshStandardMaterial({ color: '#F4F7FF', emissive: '#9DB8FF', emissiveIntensity: 0.25, roughness: 0.9 });
  [[0, 0, 0, 3.4], [3.2, -0.6, 0.4, 2.6], [-3.1, -0.7, 0.2, 2.5], [1.2, 1.4, -0.5, 2.4]].forEach(([x, y, z, r]) => {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), puffMat);
    puff.position.set(x, y, z);
    hub.add(puff);
  });
  hub.position.copy(CLOUD_POS);
  hub.visible = false;
  scene.add(hub);
  const hubLabel = document.createElement('div');
  hubLabel.className = 'city3d-tag city3d-cloud';
  hubLabel.innerHTML = 'AWS cloud<br><span>IoT Core, Kinesis, Lambda</span>';
  labels.appendChild(hubLabel);
  labelEls.push({ el: hubLabel, pos: CLOUD_POS.clone().setY(CLOUD_POS.y + 5) });

  // The waste truck
  const truck = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 2.2), new THREE.MeshStandardMaterial({ color: '#2F7D32' }));
  body.position.set(0, 0.75, -0.3);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.8), new THREE.MeshStandardMaterial({ color: '#F1F1F1' }));
  cab.position.set(0, 0.65, 1.15);
  body.castShadow = true;
  cab.castShadow = true;
  truck.add(body, cab);
  scene.add(truck);
  const truckLabel = document.createElement('div');
  truckLabel.className = 'city3d-tag city3d-truck';
  truckLabel.textContent = 'Waste truck';
  labels.appendChild(truckLabel);
  const truckLabelPos = new THREE.Vector3();
  labelEls.push({ el: truckLabel, pos: truckLabelPos });

  // Rain over central Accra, and clouds that come with it.
  const DROPS = 2600;
  const rainPos = new Float32Array(DROPS * 6);
  const rr = rand('rain');
  for (let i = 0; i < DROPS; i++) {
    const x = -50 + rr() * 70;
    const z = -25 + rr() * 50;
    const y = rr() * 40;
    rainPos.set([x, y, z, x + 0.1, y - 0.9, z], i * 6);
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#AFC8EA', transparent: true, opacity: 0.6 }));
  rain.visible = false;
  scene.add(rain);
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#6F7787', transparent: true, opacity: 0, roughness: 1, depthWrite: false });
  const cr2 = rand('clouds');
  for (let i = 0; i < 14; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(4 + cr2() * 4, 16, 12), cloudMat);
    puff.scale.y = 0.45;
    puff.position.set(-45 + cr2() * 60, 34 + cr2() * 4, -22 + cr2() * 40);
    clouds.add(puff);
  }
  scene.add(clouds);

  const packetGeo = new THREE.SphereGeometry(0.38, 10, 8);

  const dispose = (): void => {
    controls.dispose();
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      mesh.geometry?.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((m) => m.dispose());
    });
    map.dispose();
    glow.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    labels.innerHTML = '';
  };

  return {
    renderer, scene, camera, controls, sun, hemi, buildingMat, roadFlow, carMesh, cars,
    roadSpeed: ROADS.map(() => 40), roadLoad: ROADS.map(() => 0.4),
    zoneRing, beacon, binFill, pole, poleGap: new Map(), drainWater, flood,
    truck, truckTarget: zoneWorld('AIRPORT'), rain, rainAmount: 0, clouds, hub,
    packets: [], packetGeo, labels, labelEls, lastSent: -1, lastTicks: -1, route: 'api', dispose,
  };
}

/** Moves the scene to a new state: colours, sizes, weather, light and the readings leaving each area. */
function applyState(v: Scene, s: SimulatorState, selected: string | null): void {
  const zones = new Map(s.zones.map((z) => [z.id, z]));
  const hour = (() => {
    const d = new Date(s.simTime);
    return d.getUTCHours() + d.getUTCMinutes() / 60;
  })();

  // Light, sky and haze. Harmattan dust and bad air turn the haze tan and pull it in.
  const { sky, sun, night } = daylight(hour);
  const worstAqi = Math.max(...s.zones.map((z) => z.aqi));
  const dust = THREE.MathUtils.clamp((worstAqi - 90) / 120, 0, 1);
  const rainK = Math.min(1, s.rainMmPerHr / 38);
  const fogColor = sky.clone().lerp(new THREE.Color('#C9A46A'), dust * 0.75).lerp(new THREE.Color('#5E6A7A'), rainK * 0.6);
  v.scene.background = fogColor;
  const fog = v.scene.fog as THREE.Fog;
  fog.color = fogColor;
  fog.near = 90 - dust * 60 - rainK * 35;
  fog.far = 220 - dust * 120 - rainK * 70;
  const angle = ((hour - 6) / 12) * Math.PI;
  v.sun.position.set(Math.cos(angle) * 80, Math.max(6, Math.sin(angle) * 90), -30);
  v.sun.intensity = 0.35 + sun * 1.5 * (1 - rainK * 0.55) * (1 - dust * 0.35);
  v.sun.color = sun > 0.02 ? new THREE.Color('#FFF3DC').lerp(new THREE.Color('#FFB070'), Math.max(0, 1 - sun * 2.5)) : new THREE.Color('#9FB4E8');
  v.hemi.intensity = 0.55 + sun * 0.5;
  v.buildingMat.emissiveIntensity = night * 0.7;
  v.rainAmount = rainK;
  v.rain.visible = rainK > 0.02;
  (v.rain.material as THREE.LineBasicMaterial).opacity = 0.25 + rainK * 0.55;
  v.clouds.children.forEach((c) => (((c as THREE.Mesh).material as THREE.MeshStandardMaterial).opacity = rainK * 0.85));

  // Roads: colour by speed, cars by how many vehicles were counted.
  ROADS.forEach(([a, b], i) => {
    const za = zones.get(a);
    const zb = zones.get(b);
    if (!za || !zb) return;
    const kmh = (za.speedKmh + zb.speedKmh) / 2;
    v.roadSpeed[i] = kmh;
    v.roadLoad[i] = Math.min(1, (za.vehicles + zb.vehicles) / 2 / 110);
    const mat = v.roadFlow[i].material as THREE.MeshStandardMaterial;
    mat.color.copy(speedColor(kmh));
    mat.emissive.copy(speedColor(kmh));
  });

  // Areas: state ring, alert beacon, bin fill, feeder lamp.
  const urgent = new Set(s.incidents.filter((i) => !i.resolvedAt && i.severity === 'act').map((i) => i.zoneId));
  s.zones.forEach((z) => {
    const ring = v.zoneRing.get(z.id);
    if (ring) {
      (ring.material as THREE.MeshBasicMaterial).color.copy(z.id === selected ? BLUE : stateColor(z.state));
      ring.scale.setScalar(z.id === selected ? 1.25 : 1);
    }
    const beacon = v.beacon.get(z.id);
    if (beacon) beacon.userData.on = urgent.has(z.id);
    const fill = v.binFill.get(z.id);
    if (fill) {
      const f = Math.max(0.04, z.binFillPct / 100);
      fill.scale.y = f * 1.7;
      fill.position.y = (f * 1.7) / 2;
      (fill.material as THREE.MeshStandardMaterial).color.copy(z.binFillPct >= 90 ? ACT : z.binFillPct >= 75 ? WATCH : GOOD);
    }
    v.poleGap.set(z.id, z.loadKw > 0 ? (z.loadKw - z.meterKw) / z.loadKw : 0);
  });

  // Drains and floods
  s.drains.forEach((d) => {
    const water = v.drainWater.get(d.id);
    if (water) {
      const h = Math.max(0.05, Math.min(1.05, d.levelPct / 100)) * 1.9;
      water.scale.y = h;
      water.position.y = h / 2;
      (water.material as THREE.MeshStandardMaterial).color.copy(d.levelPct >= 100 ? ACT : BLUE);
    }
    const pool = v.flood.get(d.id);
    if (pool) {
      const over = Math.max(0, d.levelPct - 92) / 25;
      pool.scale.setScalar(1 + over * 9);
      (pool.material as THREE.MeshStandardMaterial).opacity = Math.min(0.8, over * 1.6);
    }
  });

  // Truck: drive toward where the API says it is now.
  const t = s.truck;
  const from = zones.get(t.zoneId);
  const to = t.headingTo ? zones.get(t.headingTo) : undefined;
  let target = zoneWorld(t.zoneId);
  if (from && to) {
    const total = Math.hypot(from.lat - to.lat, from.lng - to.lng) || 1;
    const f = THREE.MathUtils.clamp(1 - Math.hypot(t.lat - to.lat, t.lng - to.lng) / total, 0, 1);
    target = zoneWorld(from.id).lerp(zoneWorld(to.id), f);
  }
  v.truckTarget = target.add(new THREE.Vector3(0.9, 0, -0.9));

  // Readings leaving the city: one glowing dot per area each time a batch goes out.
  v.route = s.pipeline.route;
  const sentNow = s.pipeline.readingsSent;
  if (s.running && v.lastSent >= 0 && sentNow > v.lastSent) {
    const apiPos = toWorld(API_XY).setY(7);
    Object.keys(ZONE_XY).forEach((id, k) => {
      const mat = new THREE.MeshBasicMaterial({ color: s.pipeline.route === 'cloud' ? '#7FD3FF' : '#A5B4FC' });
      const mesh = new THREE.Mesh(v.packetGeo, mat);
      const start = zoneWorld(id).add(new THREE.Vector3(-1.7, 4.4, -1.4));
      mesh.position.copy(start);
      v.scene.add(mesh);
      v.packets.push({
        from: start,
        via: s.pipeline.route === 'cloud' ? CLOUD_POS.clone() : null,
        to: apiPos,
        t: -k * 0.06,
        dur: s.pipeline.route === 'cloud' ? 3.2 : 1.6,
        mesh,
      });
    });
  }
  v.lastSent = sentNow;
  v.lastTicks = s.ticks;

  // Labels for the areas and drains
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
      const d = s.drains.find((x) => x.id === drainId);
      if (!d) return;
      el.dataset.state = d.state;
      el.textContent = `${d.name.split(/[ ,]/)[0]} drain ${Math.round(d.levelPct)}%`;
    }
  });
}

export function City3D({ state, selected, onSelect }: Props): React.ReactElement {
  const hostRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;
  const failed = useRef(false);

  useEffect(() => {
    const host = hostRef.current;
    const labels = labelsRef.current;
    if (!host || !labels) return undefined;
    let v: Scene;
    try {
      v = buildScene(host, labels, (id) => selectRef.current(id));
    } catch {
      failed.current = true;
      host.textContent = 'This browser cannot draw 3D (WebGL is off). Use the flat map instead.';
      return undefined;
    }
    sceneRef.current = v;

    const resize = (): void => {
      const w = host.clientWidth;
      const narrow = w < 640;
      const h = narrow ? Math.round(w * 0.8) : Math.max(320, Math.round(w * 0.56));
      v.renderer.setSize(w, h);
      // Phones: names only on the area labels, and a slightly wider lens so the whole city fits.
      labels.classList.toggle('city3d-compact', narrow);
      v.camera.fov = narrow ? 52 : 42;
      if (v.controls.autoRotate) {
        // Until someone moves the camera, frame the whole city for this width.
        v.controls.target.set(narrow ? -2 : 4, 0, 0);
        v.camera.position.copy(v.controls.target).add(narrow ? new THREE.Vector3(-6, 62, 74) : new THREE.Vector3(-8, 46, 58));
        v.controls.update();
      }
      v.camera.aspect = w / h;
      v.camera.updateProjectionMatrix();
      labels.style.height = `${h}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const tmp = new THREE.Vector3();
    const clock = new THREE.Clock();
    let raf = 0;
    const loop = (): void => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, clock.getDelta());
      const time = clock.elapsedTime;
      v.controls.update();

      // Cars: as many as the road's load, moving at its speed, on their own side.
      ROADS.forEach(([a, b], road) => {
        const pa = zoneWorld(a);
        const pb = zoneWorld(b);
        const dir = pb.clone().sub(pa);
        const len = dir.length();
        dir.normalize();
        const side = new THREE.Vector3(dir.z, 0, -dir.x).multiplyScalar(0.5);
        const shown = Math.round(2 + v.roadLoad[road] * 12);
        let n = 0;
        v.cars.forEach((c, i) => {
          if (c.road !== road) return;
          n++;
          if (n > shown) {
            m4.makeScale(0, 0, 0);
            v.carMesh.setMatrixAt(i, m4);
            return;
          }
          c.t += (c.dir * (v.roadSpeed[road] / 3.6) * dt * 0.35) / len;
          if (c.t > 1) c.t -= 1;
          if (c.t < 0) c.t += 1;
          tmp.copy(pa).addScaledVector(dir, c.t * len).addScaledVector(side, c.lane);
          tmp.y = 0.32;
          q.setFromAxisAngle(up, Math.atan2(dir.x * c.dir, dir.z * c.dir));
          m4.compose(tmp, q, new THREE.Vector3(1, 1, 1));
          v.carMesh.setMatrixAt(i, m4);
        });
      });
      v.carMesh.instanceMatrix.needsUpdate = true;

      // Alert beacons pulse; a feeder that loses readings flickers.
      v.beacon.forEach((b) => {
        const mat = b.material as THREE.MeshBasicMaterial;
        mat.opacity = b.userData.on ? 0.18 + 0.14 * Math.sin(time * 5) : 0;
      });
      v.pole.forEach((lamp, id) => {
        const gap = v.poleGap.get(id) ?? 0;
        const mat = lamp.material as THREE.MeshStandardMaterial;
        const bad = gap > 0.2;
        mat.color.copy(bad ? ACT : gap > 0.1 ? WATCH : new THREE.Color('#7FD3FF'));
        mat.emissive.copy(mat.color);
        mat.emissiveIntensity = bad ? (Math.random() < 0.3 ? 0.1 : 1.8) : 1.2;
      });

      // Rain falls
      if (v.rain.visible) {
        const pos = v.rain.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = pos.array as Float32Array;
        const fall = (30 + 30 * v.rainAmount) * dt;
        for (let i = 0; i < arr.length; i += 6) {
          arr[i + 1] -= fall;
          arr[i + 4] -= fall;
          if (arr[i + 4] < 0) {
            arr[i + 1] += 40;
            arr[i + 4] += 40;
          }
        }
        pos.needsUpdate = true;
      }

      // The truck eases toward where it should be
      if (v.truck.position.distanceTo(v.truckTarget) > 0.05) {
        const before = v.truck.position.clone();
        v.truck.position.lerp(v.truckTarget, Math.min(1, dt * 1.5));
        const d = v.truck.position.clone().sub(before);
        if (d.lengthSq() > 1e-6) v.truck.rotation.y = Math.atan2(d.x, d.z);
      }

      // Readings in flight: up to the cloud and down to the API, or straight to the API.
      v.packets = v.packets.filter((p) => {
        p.t += dt / p.dur;
        if (p.t < 0) {
          p.mesh.visible = false;
          return true;
        }
        p.mesh.visible = true;
        if (p.t >= 1) {
          v.scene.remove(p.mesh);
          (p.mesh.material as THREE.Material).dispose();
          return false;
        }
        if (p.via) {
          const half = p.t < 0.5;
          const k = half ? p.t * 2 : (p.t - 0.5) * 2;
          const a = half ? p.from : p.via;
          const b = half ? p.via : p.to;
          tmp.copy(a).lerp(b, k);
          tmp.y += Math.sin(k * Math.PI) * 6;
        } else {
          tmp.copy(p.from).lerp(p.to, p.t);
          tmp.y += Math.sin(p.t * Math.PI) * 8;
        }
        p.mesh.position.copy(tmp);
        return true;
      });
      v.hub.visible = v.route === 'cloud';

      v.renderer.render(v.scene, v.camera);

      // HTML labels follow their places; hidden when behind the camera.
      const w = v.renderer.domElement.clientWidth;
      const h = v.renderer.domElement.clientHeight;
      v.labelEls.forEach(({ el, pos }) => {
        if (el.classList.contains('city3d-truck')) pos.copy(v.truck.position).setY(2.6);
        if (el.classList.contains('city3d-cloud')) el.style.display = v.route === 'cloud' ? '' : 'none';
        tmp.copy(pos).project(v.camera);
        const visible = tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1;
        el.style.visibility = visible ? 'visible' : 'hidden';
        el.style.transform = `translate(-50%, -100%) translate(${((tmp.x + 1) / 2) * w}px, ${((1 - tmp.y) / 2) * h}px)`;
      });
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      v.packets.forEach((p) => v.scene.remove(p.mesh));
      v.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (sceneRef.current) applyState(sceneRef.current, state, selected);
  }, [state, selected]);

  return (
    <div className="city3d relative w-full overflow-hidden bg-[#0B1430]">
      <div ref={hostRef} className="w-full" aria-label="3D model of the simulated city" role="img" />
      <div ref={labelsRef} className="pointer-events-none absolute inset-x-0 top-0" />
    </div>
  );
}
