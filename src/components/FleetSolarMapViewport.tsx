import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Camera, ChevronDown, ChevronUp, Crosshair, Radar, Scan } from 'lucide-react';
import { MEDIA_ASSETS } from '../constants/mediaAssets';
import { TACTICAL_SOLAR_CONTACTS } from '../core/fleetSolarMap';
import { computeSafeViewportCanvasSize } from '../core/viewportSizing';
import type {
  FleetAsset,
  FleetState,
  SolarPlanet,
  TacticalSolarContact,
} from '../types/transmission';

export type FleetCameraPreset =
  | 'system'
  | 'inner'
  | 'ship-mitek-1'
  | 'orbital_station'
  | 'lucy_01'
  | 'hostiles'
  | 'unknowns'
  | 'outer';
export type FleetRenderMode = 'holo-ue5' | 'nanite-wireframe';
export type TacticalIffFilter = 'all' | 'friendly' | 'hostile' | 'unknown';

interface FleetSolarMapViewportProps {
  fleet: FleetState;
  doubleVpnActive: boolean;
  scanPulseNonce: number;
  scanPulseScope: 'single' | 'system';
  scanning: boolean;
  tacticalFilter?: TacticalIffFilter;
  selectedTacticalContactId?: string;
  onChangeTacticalFilter?: (filter: TacticalIffFilter) => void;
  onSelectAsset: (assetId: string) => void;
  onSelectTacticalContact?: (contactId: string) => void;
  onScanSelected: () => void;
  onScanSystem: () => void;
  onCaptureSnapshot?: (dataUrl: string, label?: string) => Promise<boolean>;
}

const _camGoal = new THREE.Vector3();
const _targetGoal = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _dummyMatrix = new THREE.Object3D();

let cachedSoftwareGl: boolean | null = null;

function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

function createPlanetTexture(planet: SolarPlanet, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = planet.colorHex;
    ctx.fillRect(0, 0, 256, 128);

    for (let i = 0; i < 16; i += 1) {
      const y = (i / 16) * 128;
      const h = 4 + ((i * 7) % 10);
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(6,12,24,0.18)';
      ctx.fillRect(0, y, 256, h);
    }

    if (planet.id === 'earth') {
      ctx.fillStyle = '#246c49';
      ctx.beginPath();
      ctx.ellipse(76, 52, 26, 16, 0.2, 0, Math.PI * 2);
      ctx.ellipse(166, 60, 32, 20, -0.3, 0, Math.PI * 2);
      ctx.ellipse(214, 42, 18, 12, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.fillRect(0, 0, 256, 11);
      ctx.fillRect(0, 117, 256, 11);
    } else if (planet.id === 'jupiter') {
      ctx.fillStyle = '#b4532a';
      ctx.beginPath();
      ctx.ellipse(150, 76, 18, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (planet.id === 'mars') {
      ctx.fillStyle = 'rgba(248,250,252,0.55)';
      ctx.fillRect(0, 0, 256, 7);
      ctx.fillRect(0, 121, 256, 7);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSaturnRingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0.0, 'rgba(210,185,135,0.0)');
    grad.addColorStop(0.18, 'rgba(222,196,140,0.68)');
    grad.addColorStop(0.45, 'rgba(245,222,175,0.82)');
    grad.addColorStop(0.56, 'rgba(15,23,42,0.12)');
    grad.addColorStop(0.68, 'rgba(218,192,145,0.62)');
    grad.addColorStop(1.0, 'rgba(210,185,135,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 16);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildOrbitRing(radius: number, color: number, opacity: number): THREE.LineLoop {
  const segments = 128;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < segments; i += 1) {
    const theta = (i / segments) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(theta) * radius, 0, Math.sin(theta) * radius));
  }
  const geom = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
  });
  return new THREE.LineLoop(geom, mat);
}

function buildCompositeFleetMesh(
  asset: FleetAsset,
  hullMat: THREE.MeshStandardMaterial,
  darkMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  glowMat: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();

  if (asset.kind === 'station') {
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 1.5, 8), hullMat);
    group.add(core);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.14, 10, 28), accentMat);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);

    const wingGeo = new THREE.BoxGeometry(2.8, 0.06, 0.55);
    const wingL = new THREE.Mesh(wingGeo, darkMat);
    wingL.position.set(-1.9, 0.2, 0);
    group.add(wingL);

    const wingR = new THREE.Mesh(wingGeo, darkMat);
    wingR.position.set(1.9, 0.2, 0);
    group.add(wingR);

    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), glowMat);
    beacon.position.y = 1.05;
    group.add(beacon);
  } else if (
    asset.id === 'lucy_01' ||
    asset.id === 'vessel-lucy-01' ||
    asset.id === 'ship-mitek-1'
  ) {
    const fuselage = new THREE.Mesh(new THREE.ConeGeometry(0.46, 2.5, 6), hullMat);
    fuselage.rotation.x = Math.PI / 2;
    group.add(fuselage);

    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.24, 0.95), darkMat);
    cockpit.position.set(0, 0.2, 0.25);
    group.add(cockpit);

    const wingGeo = new THREE.BoxGeometry(2.4, 0.09, 0.56);
    const wings = new THREE.Mesh(wingGeo, accentMat);
    wings.position.set(0, 0, -0.35);
    group.add(wings);

    const nacelleGeo = new THREE.CylinderGeometry(0.15, 0.19, 1.0, 8);
    const nacL = new THREE.Mesh(nacelleGeo, darkMat);
    nacL.rotation.x = Math.PI / 2;
    nacL.position.set(-1.0, 0.04, -0.52);
    group.add(nacL);

    const nacR = new THREE.Mesh(nacelleGeo, darkMat);
    nacR.rotation.x = Math.PI / 2;
    nacR.position.set(1.0, 0.04, -0.52);
    group.add(nacR);

    const thrusterGeo = new THREE.SphereGeometry(0.16, 10, 10);
    const thL = new THREE.Mesh(thrusterGeo, glowMat);
    thL.position.set(-1.0, 0.04, -1.04);
    group.add(thL);

    const thR = new THREE.Mesh(thrusterGeo, glowMat);
    thR.position.set(1.0, 0.04, -1.04);
    group.add(thR);
  } else if (asset.kind === 'ship') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.34, 1.9), hullMat);
    group.add(body);
    const prow = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.85, 4), accentMat);
    prow.rotation.x = Math.PI / 2;
    prow.position.z = 1.25;
    group.add(prow);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.55), darkMat);
    bridge.position.set(0, 0.26, -0.2);
    group.add(bridge);
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.25, 10), glowMat);
    engine.rotation.x = Math.PI / 2;
    engine.position.z = -1.02;
    group.add(engine);
  } else if (asset.kind === 'relay') {
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.2, 8), hullMat);
    group.add(spire);
    const gyroOuter = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.09, 10, 24), accentMat);
    group.add(gyroOuter);
    const gyroInner = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.07, 10, 20), glowMat);
    gyroInner.rotation.y = Math.PI / 2;
    group.add(gyroInner);
  } else {
    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.65, 0.32, 12, 1, true), accentMat);
    dish.rotation.x = -Math.PI / 2;
    dish.position.z = 0.25;
    group.add(dish);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), hullMat);
    group.add(core);
    const emitter = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), glowMat);
    emitter.position.z = -0.45;
    group.add(emitter);
  }

  const isFlagship =
    asset.id === 'ship-mitek-1' || asset.id === 'lucy_01' || asset.id === 'vessel-lucy-01';
  const holoRing = new THREE.Mesh(
    new THREE.RingGeometry(1.18, 1.38, 28),
    new THREE.MeshBasicMaterial({
      color: isFlagship ? 0xf59e0b : asset.kind === 'station' ? 0x22d3ee : 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    })
  );
  holoRing.rotation.x = -Math.PI / 2;
  holoRing.position.y = -0.35;
  group.add(holoRing);

  return group;
}

function buildCompositeTacticalContactMesh(
  contact: TacticalSolarContact,
  hostileHullMat: THREE.MeshStandardMaterial,
  hostileAccentMat: THREE.MeshStandardMaterial,
  hostileGlowMat: THREE.MeshStandardMaterial,
  unknownCoreMat: THREE.MeshStandardMaterial,
  unknownRingMat: THREE.MeshStandardMaterial,
  unknownGlowMat: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();

  if (contact.affiliation === 'hostile') {
    // 6-part composite hostile warship (crimson/obsidian angular dreadnought/raider)
    const mainHull = new THREE.Mesh(
      new THREE.ConeGeometry(0.62, 2.6, 4),
      hostileHullMat
    );
    mainHull.rotation.x = Math.PI / 2;
    mainHull.rotation.z = Math.PI / 4;
    group.add(mainHull);

    const armorWing = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.14, 0.85),
      hostileAccentMat
    );
    armorWing.position.set(0, -0.05, -0.25);
    group.add(armorWing);

    const dorsalSpire = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.72, 0.9),
      hostileAccentMat
    );
    dorsalSpire.position.set(0, 0.36, -0.3);
    group.add(dorsalSpire);

    const cannonGeo = new THREE.CylinderGeometry(0.08, 0.1, 1.15, 6);
    const cannonL = new THREE.Mesh(cannonGeo, hostileHullMat);
    cannonL.rotation.x = Math.PI / 2;
    cannonL.position.set(-0.72, 0.04, 0.55);
    group.add(cannonL);

    const cannonR = new THREE.Mesh(cannonGeo, hostileHullMat);
    cannonR.rotation.x = Math.PI / 2;
    cannonR.position.set(0.72, 0.04, 0.55);
    group.add(cannonR);

    const coreGlow = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      hostileGlowMat
    );
    coreGlow.position.set(0, 0.12, -0.95);
    group.add(coreGlow);

    const threatRing = new THREE.Mesh(
      new THREE.RingGeometry(1.35, 1.62, 6),
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    threatRing.rotation.x = -Math.PI / 2;
    threatRing.position.y = -0.38;
    group.add(threatRing);
  } else {
    // 5-part composite Unidentified Object (UAP / Monolith / Singularity Sphere)
    const monolithCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.68, 1),
      unknownCoreMat
    );
    group.add(monolithCore);

    const gyro1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.08, 10, 28),
      unknownRingMat
    );
    gyro1.rotation.x = Math.PI / 3;
    group.add(gyro1);

    const gyro2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.88, 0.07, 10, 24),
      unknownGlowMat
    );
    gyro2.rotation.y = Math.PI / 3;
    group.add(gyro2);

    const aura = new THREE.Mesh(
      new THREE.SphereGeometry(1.28, 16, 14),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      })
    );
    group.add(aura);

    const uapRing = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 1.64, 32),
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.82,
      })
    );
    uapRing.rotation.x = -Math.PI / 2;
    uapRing.position.y = -0.45;
    group.add(uapRing);
  }

  return group;
}

export const FleetSolarMapViewport: React.FC<FleetSolarMapViewportProps> = ({
  fleet,
  doubleVpnActive,
  scanPulseNonce,
  scanPulseScope,
  scanning,
  tacticalFilter: controlledFilter,
  selectedTacticalContactId: controlledContactId,
  onChangeTacticalFilter,
  onSelectAsset,
  onSelectTacticalContact,
  onScanSelected,
  onScanSystem,
  onCaptureSnapshot,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const fleetRef = useRef<FleetState>(fleet);
  const onSelectAssetRef = useRef(onSelectAsset);
  const onSelectTacticalContactRef = useRef(onSelectTacticalContact);
  const cameraPresetRef = useRef<FleetCameraPreset>('system');
  const renderModeRef = useRef<FleetRenderMode>('holo-ue5');
  const tacticalFilterRef = useRef<TacticalIffFilter>('all');
  const showVectorsRef = useRef<boolean>(true);
  const selectedContactIdRef = useRef<string>('');
  const triggerCamTransitionRef = useRef<((preset: FleetCameraPreset, contactId?: string) => void) | null>(null);
  const triggerScanPulseRef = useRef<((scope: 'single' | 'system') => void) | null>(null);

  const controlsRef = useRef<OrbitControls | null>(null);
  const canvasDomRef = useRef<HTMLCanvasElement | null>(null);
  const [isTouchDevice] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false
  );
  const [touch3dEnabled, setTouch3dEnabled] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? !window.matchMedia('(pointer: coarse)').matches
      : true
  );
  const [cameraPreset, setCameraPreset] = useState<FleetCameraPreset>('system');
  const [renderMode, setRenderMode] = useState<FleetRenderMode>('holo-ue5');
  const [localFilter, setLocalFilter] = useState<TacticalIffFilter>('all');
  const [showVectors, setShowVectors] = useState<boolean>(true);
  const [dockCollapsed, setDockCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [webglLost, setWebglLost] = useState(false);

  const activeFilter = controlledFilter ?? localFilter;
  const activeContactId = controlledContactId ?? fleet.selectedTacticalContactId ?? '';

  fleetRef.current = fleet;
  onSelectAssetRef.current = onSelectAsset;
  onSelectTacticalContactRef.current = onSelectTacticalContact;
  cameraPresetRef.current = cameraPreset;
  renderModeRef.current = renderMode;
  tacticalFilterRef.current = activeFilter;
  showVectorsRef.current = showVectors;
  selectedContactIdRef.current = activeContactId;

  useEffect(() => {
    const controls = controlsRef.current;
    const dom = canvasDomRef.current;
    if (!controls || !dom) return;
    const active = !isTouchDevice || touch3dEnabled;
    controls.enabled = active;
    dom.style.touchAction = active ? 'none' : 'pan-x pan-y pinch-zoom';
  }, [isTouchDevice, touch3dEnabled]);

  const tacticalContacts: TacticalSolarContact[] =
    fleet.tacticalContacts && fleet.tacticalContacts.length > 0
      ? fleet.tacticalContacts
      : [...TACTICAL_SOLAR_CONTACTS];

  const hostileCount = tacticalContacts.filter((c) => c.affiliation === 'hostile').length;
  const unknownCount = tacticalContacts.filter((c) => c.affiliation === 'unknown').length;

  useEffect(() => {
    if (scanPulseNonce > 0) {
      triggerScanPulseRef.current?.(scanPulseScope);
    }
  }, [scanPulseNonce, scanPulseScope]);

  const prevSelectedRef = useRef<string>(fleet.selectedAssetId);
  useEffect(() => {
    if (prevSelectedRef.current !== fleet.selectedAssetId) {
      prevSelectedRef.current = fleet.selectedAssetId;
      if (fleet.selectedAssetId === 'ship-mitek-1') {
        setCameraPreset('ship-mitek-1');
        triggerCamTransitionRef.current?.('ship-mitek-1');
      } else if (
        fleet.selectedAssetId === 'orbital_station' ||
        fleet.selectedAssetId === 'vessel-custom-orbital-station' ||
        fleet.selectedAssetId === 'vessel-lucy-02'
      ) {
        setCameraPreset('orbital_station');
        triggerCamTransitionRef.current?.('orbital_station');
      } else if (
        fleet.selectedAssetId === 'lucy_01' ||
        fleet.selectedAssetId === 'vessel-lucy-01'
      ) {
        setCameraPreset('lucy_01');
        triggerCamTransitionRef.current?.('lucy_01');
      } else {
        triggerCamTransitionRef.current?.('system');
      }
    }
  }, [fleet.selectedAssetId]);

  const prevContactRef = useRef<string>(activeContactId);
  useEffect(() => {
    if (activeContactId && prevContactRef.current !== activeContactId) {
      prevContactRef.current = activeContactId;
      triggerCamTransitionRef.current?.('hostiles', activeContactId);
    }
  }, [activeContactId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const isMobileGpu =
      window.innerWidth < 768 ||
      (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
    const initSize = computeSafeViewportCanvasSize(
      container.clientWidth,
      container.clientHeight,
      window.devicePixelRatio || 1,
      isSoftwareGl,
      2,
      isMobileGpu
    );
    const width = initSize.width;
    const height = initSize.height;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl && !isMobileGpu,
        powerPreference: isMobileGpu ? 'default' : 'high-performance',
        preserveDrawingBuffer: isMobileGpu,
      });
    } catch {
      setWebglLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(initSize.pixelRatio);
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = false;
    rendererRef.current = renderer;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.maxWidth = '100%';
    renderer.domElement.style.cursor = 'grab';

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const handleContextRestored = () => setWebglLost(false);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030711);
    scene.fog = new THREE.FogExp2(0x030711, 0.0042);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 420);
    camera.position.set(0, 42, 68);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 6;
    controls.maxDistance = 165;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.set(0, 0, 0);
    const initialInteractive = !isTouchDevice || touch3dEnabled;
    controls.enabled = initialInteractive;
    renderer.domElement.style.touchAction = initialInteractive ? 'none' : 'pan-x pan-y pinch-zoom';
    controlsRef.current = controls;
    canvasDomRef.current = renderer.domElement;

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.85);
    scene.add(hemi);

    const sunLight = new THREE.PointLight(0xffedd5, 4.2, 260, 0.65);
    sunLight.position.set(0, 0, 0);
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rimLight.position.set(-45, 55, -35);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Starfield
    const starPositions = new Float32Array(1200 * 3);
    const starColors = new Float32Array(1200 * 3);
    for (let i = 0; i < 1200; i += 1) {
      const r = 115 + ((i * 53) % 130);
      const theta = ((i * 137.508) % 360) * (Math.PI / 180);
      const phi = Math.acos(1 - 2 * (((i * 29) % 997) / 997));
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const tint =
        i % 5 === 0
          ? [0.7, 0.88, 1.0]
          : i % 7 === 0
            ? [1.0, 0.92, 0.78]
            : [0.85, 0.9, 0.98];
      starColors[i * 3] = tint[0];
      starColors[i * 3 + 1] = tint[1];
      starColors[i * 3 + 2] = tint[2];
    }
    const starGeom = new THREE.BufferGeometry();
    starGeom.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeom.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.65,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
    });
    scene.add(new THREE.Points(starGeom, starMat));

    // Tactical Ecliptic Polar Grid
    const holoGridGroup = new THREE.Group();
    const gridRadii = [10, 20, 30, 40, 50, 60, 70];
    for (const r of gridRadii) {
      holoGridGroup.add(buildOrbitRing(r, 0x0ea5e9, r % 20 === 0 ? 0.24 : 0.11));
    }
    const spokePositions: number[] = [];
    for (let i = 0; i < 12; i += 1) {
      const ang = (i / 12) * Math.PI * 2;
      spokePositions.push(
        Math.cos(ang) * 5,
        -0.06,
        Math.sin(ang) * 5,
        Math.cos(ang) * 70,
        -0.06,
        Math.sin(ang) * 70
      );
    }
    const spokeGeom = new THREE.BufferGeometry();
    spokeGeom.setAttribute('position', new THREE.Float32BufferAttribute(spokePositions, 3));
    const spokeLines = new THREE.LineSegments(
      spokeGeom,
      new THREE.LineBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.16 })
    );
    holoGridGroup.add(spokeLines);
    scene.add(holoGridGroup);

    // The Sun (Sol)
    const sunGroup = new THREE.Group();
    const sunCoreMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.2,
      roughness: 0.2,
      metalness: 0.0,
    });
    const sunCore = new THREE.Mesh(new THREE.SphereGeometry(3.4, 28, 24), sunCoreMat);
    sunGroup.add(sunCore);

    const sunCoronaMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const sunCorona = new THREE.Mesh(new THREE.SphereGeometry(4.5, 24, 20), sunCoronaMat);
    sunGroup.add(sunCorona);

    const sunHoloRing = buildOrbitRing(5.2, 0xf59e0b, 0.45);
    sunGroup.add(sunHoloRing);
    scene.add(sunGroup);

    // Shared PBR materials for Friendly Fleet, Hostile Warships & Unidentified UAPs
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      metalness: 0.78,
      roughness: 0.26,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.55,
      roughness: 0.58,
    });
    const accentCyanMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      metalness: 0.65,
      roughness: 0.22,
      emissive: 0x0369a1,
      emissiveIntensity: 0.45,
    });
    const accentAmberMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.7,
      roughness: 0.25,
      emissive: 0x92400e,
      emissiveIntensity: 0.5,
    });
    const glowCyanMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.8,
      roughness: 0.15,
    });
    const glowAmberMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.8,
      roughness: 0.15,
    });

    // Hostile Warship PBR Materials (Crimson / Obsidian)
    const hostileHullMat = new THREE.MeshStandardMaterial({
      color: 0x27121a,
      metalness: 0.82,
      roughness: 0.32,
    });
    const hostileAccentMat = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      metalness: 0.68,
      roughness: 0.22,
      emissive: 0x881337,
      emissiveIntensity: 0.65,
    });
    const hostileGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfda4af,
      emissive: 0xf43f5e,
      emissiveIntensity: 2.2,
      roughness: 0.12,
    });

    // Unidentified Object (UAP / UFO) PBR Materials (Violet / Quantum Gold)
    const unknownCoreMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b4b,
      metalness: 0.92,
      roughness: 0.14,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.7,
    });
    const unknownRingMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      metalness: 0.75,
      roughness: 0.2,
      emissive: 0x7e22ce,
      emissiveIntensity: 0.85,
    });
    const unknownGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xa855f7,
      emissiveIntensity: 2.1,
      roughness: 0.1,
    });

    const wireframeMaterials: THREE.MeshStandardMaterial[] = [
      hullMat,
      darkMat,
      accentCyanMat,
      accentAmberMat,
      hostileHullMat,
      hostileAccentMat,
      unknownCoreMat,
      unknownRingMat,
    ];

    // Planets & Orbits
    const planetEntries = new Map<string, { group: THREE.Group; mesh: THREE.Mesh }>();
    const saturnRingTex = createSaturnRingTexture();
    const initialFleet = fleetRef.current;

    for (const planet of initialFleet.planets) {
      const orbitColor =
        planet.id === 'earth' ? 0x22d3ee : planet.id === 'mars' ? 0xf59e0b : 0x334155;
      scene.add(
        buildOrbitRing(planet.sceneRadius, orbitColor, planet.id === 'earth' ? 0.55 : 0.32)
      );

      const pGroup = new THREE.Group();
      const pTex = createPlanetTexture(planet, maxAniso);
      const pMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: pTex,
        roughness: 0.74,
        metalness: 0.08,
      });
      wireframeMaterials.push(pMat);
      const pMesh = new THREE.Mesh(
        new THREE.SphereGeometry(planet.radiusVisual, 24, 20),
        pMat
      );
      pGroup.add(pMesh);

      const atmoMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(planet.atmosphereHex),
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      });
      const atmo = new THREE.Mesh(
        new THREE.SphereGeometry(planet.radiusVisual * 1.14, 18, 16),
        atmoMat
      );
      pGroup.add(atmo);

      if (planet.hasRings) {
        const ringMesh = new THREE.Mesh(
          new THREE.RingGeometry(planet.radiusVisual * 1.35, planet.radiusVisual * 2.4, 48),
          new THREE.MeshBasicMaterial({
            map: saturnRingTex,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
          })
        );
        ringMesh.rotation.x = Math.PI * 0.42;
        pGroup.add(ringMesh);
      }

      pGroup.position.set(
        Math.cos(planet.angleRad) * planet.sceneRadius,
        0,
        Math.sin(planet.angleRad) * planet.sceneRadius
      );
      scene.add(pGroup);
      planetEntries.set(planet.id, { group: pGroup, mesh: pMesh });
    }

    // Instanced Asteroid Belt between Mars & Jupiter
    const asteroidCount = 180;
    const asteroidGeom = new THREE.DodecahedronGeometry(0.18, 0);
    const asteroidMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.88,
      metalness: 0.18,
    });
    const asteroidBelt = new THREE.InstancedMesh(asteroidGeom, asteroidMat, asteroidCount);
    const _astColor = new THREE.Color();
    for (let i = 0; i < asteroidCount; i += 1) {
      const angle = (i / asteroidCount) * Math.PI * 2 + ((i * 19) % 13) * 0.015;
      const radius = 25.4 + ((i * 37) % 100) * 0.044;
      const y = (((i * 23) % 100) / 100 - 0.5) * 1.4;
      const scale = 0.65 + ((i * 17) % 10) * 0.09;
      _dummyMatrix.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      _dummyMatrix.rotation.set(i * 0.5, i * 0.3, i * 0.2);
      _dummyMatrix.scale.set(scale, scale * 0.82, scale * 1.12);
      _dummyMatrix.updateMatrix();
      asteroidBelt.setMatrixAt(i, _dummyMatrix.matrix);
      _astColor.setHex(i % 4 === 0 ? 0x9ca3af : i % 3 === 0 ? 0x64748b : 0xb4a99a);
      asteroidBelt.setColorAt(i, _astColor);
    }
    asteroidBelt.instanceMatrix.needsUpdate = true;
    if (asteroidBelt.instanceColor) asteroidBelt.instanceColor.needsUpdate = true;
    asteroidBelt.computeBoundingSphere();
    scene.add(asteroidBelt);

    // Friendly Fleet Ships, Stations & Raycast Hit Proxies
    const assetEntries = new Map<
      string,
      { group: THREE.Group; tether: THREE.Line; hitProxy: THREE.Mesh }
    >();
    const contactEntries = new Map<
      string,
      { group: THREE.Group; tether: THREE.Line; hitProxy: THREE.Mesh }
    >();
    const raycastTargets: THREE.Object3D[] = [];
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    const proxyGeom = new THREE.SphereGeometry(2.4, 10, 10);

    const ensureAssetMeshEntry = (asset: FleetAsset) => {
      const existing = assetEntries.get(asset.id);
      if (existing) return existing;
      const isFlagship =
        asset.id === 'ship-mitek-1' || asset.id === 'lucy_01' || asset.id === 'vessel-lucy-01';
      const meshGroup = buildCompositeFleetMesh(
        asset,
        hullMat,
        darkMat,
        isFlagship ? accentAmberMat : accentCyanMat,
        isFlagship ? glowAmberMat : glowCyanMat
      );
      const px = Math.cos(asset.angleRad) * asset.sceneRadius;
      const pz = Math.sin(asset.angleRad) * asset.sceneRadius;
      meshGroup.position.set(px, asset.elevation, pz);
      scene.add(meshGroup);

      const tetherGeom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(px, 0, pz),
        new THREE.Vector3(px, asset.elevation, pz),
      ]);
      const tether = new THREE.Line(
        tetherGeom,
        new THREE.LineBasicMaterial({
          color: isFlagship ? 0xf59e0b : 0x22d3ee,
          transparent: true,
          opacity: 0.65,
        })
      );
      scene.add(tether);

      const hitProxy = new THREE.Mesh(proxyGeom, proxyMat);
      hitProxy.position.set(px, asset.elevation, pz);
      hitProxy.userData.assetId = asset.id;
      scene.add(hitProxy);
      raycastTargets.push(hitProxy);

      const entry = { group: meshGroup, tether, hitProxy };
      assetEntries.set(asset.id, entry);
      return entry;
    };

    const ensureContactMeshEntry = (contact: TacticalSolarContact) => {
      const existing = contactEntries.get(contact.id);
      if (existing) return existing;
      const meshGroup = buildCompositeTacticalContactMesh(
        contact,
        hostileHullMat,
        hostileAccentMat,
        hostileGlowMat,
        unknownCoreMat,
        unknownRingMat,
        unknownGlowMat
      );
      const px = Math.cos(contact.angleRad) * contact.sceneRadius;
      const pz = Math.sin(contact.angleRad) * contact.sceneRadius;
      meshGroup.position.set(px, contact.elevation, pz);
      scene.add(meshGroup);

      const tetherGeom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(px, 0, pz),
        new THREE.Vector3(px, contact.elevation, pz),
      ]);
      const tether = new THREE.Line(
        tetherGeom,
        new THREE.LineBasicMaterial({
          color: contact.affiliation === 'hostile' ? 0xf43f5e : 0xc084fc,
          transparent: true,
          opacity: 0.78,
        })
      );
      scene.add(tether);

      const hitProxy = new THREE.Mesh(proxyGeom, proxyMat);
      hitProxy.position.set(px, contact.elevation, pz);
      hitProxy.userData.contactId = contact.id;
      scene.add(hitProxy);
      raycastTargets.push(hitProxy);

      const entry = { group: meshGroup, tether, hitProxy };
      contactEntries.set(contact.id, entry);
      return entry;
    };

    for (const asset of initialFleet.assets) {
      ensureAssetMeshEntry(asset);
    }

    const initialContacts =
      initialFleet.tacticalContacts && initialFleet.tacticalContacts.length > 0
        ? initialFleet.tacticalContacts
        : TACTICAL_SOLAR_CONTACTS;
    for (const contact of initialContacts) {
      ensureContactMeshEntry(contact);
    }

    // 3D SSH+MCP Mesh Links (Cyan) & Tactical Sensor/Target Lock Vectors (Rose for Hostile, Violet for UAP)
    const sshMcpMeshGeom = new THREE.BufferGeometry();
    sshMcpMeshGeom.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(60 * 3), 3)
    );
    const sshMcpMeshLines = new THREE.LineSegments(
      sshMcpMeshGeom,
      new THREE.LineBasicMaterial({
        color: 0x06b6d4,
        transparent: true,
        opacity: 0.34,
      })
    );
    sshMcpMeshLines.frustumCulled = false;
    scene.add(sshMcpMeshLines);

    const hostileLockGeom = new THREE.BufferGeometry();
    hostileLockGeom.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(30 * 3), 3)
    );
    const hostileLockLines = new THREE.LineSegments(
      hostileLockGeom,
      new THREE.LineBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.68,
      })
    );
    hostileLockLines.frustumCulled = false;
    scene.add(hostileLockLines);

    const unknownProbeGeom = new THREE.BufferGeometry();
    unknownProbeGeom.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(30 * 3), 3)
    );
    const unknownProbeLines = new THREE.LineSegments(
      unknownProbeGeom,
      new THREE.LineBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.62,
      })
    );
    unknownProbeLines.frustumCulled = false;
    scene.add(unknownProbeLines);

    // Holographic Selection Reticle
    const reticleGroup = new THREE.Group();
    const reticleRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    const reticleRing = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 1.98, 32),
      reticleRingMat
    );
    reticleRing.rotation.x = -Math.PI / 2;
    reticleGroup.add(reticleRing);

    const reticleOuterMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const reticleOuter = new THREE.Mesh(
      new THREE.RingGeometry(2.45, 2.58, 4),
      reticleOuterMat
    );
    reticleOuter.rotation.x = -Math.PI / 2;
    reticleGroup.add(reticleOuter);
    scene.add(reticleGroup);

    // Expanding 3D Holographic Sensor Scan Wave Ring
    const scanWaveMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const scanWaveMesh = new THREE.Mesh(new THREE.RingGeometry(0.88, 1.0, 48), scanWaveMat);
    scanWaveMesh.rotation.x = -Math.PI / 2;
    scanWaveMesh.visible = false;
    scene.add(scanWaveMesh);

    let scanWaveProgress = 1.0;
    let scanWaveMaxScale = 18;

    const triggerScanWave = (scope: 'single' | 'system') => {
      scanWaveProgress = 0;
      scanWaveMaxScale = scope === 'system' ? 72 : 16;
      const selected = fleetRef.current.assets.find(
        (a) => a.id === fleetRef.current.selectedAssetId
      );
      if (scope === 'system' || !selected) {
        scanWaveMesh.position.set(0, 0.25, 0);
        scanWaveMat.color.setHex(0x38bdf8);
      } else {
        scanWaveMesh.position.set(
          Math.cos(selected.angleRad) * selected.sceneRadius,
          selected.elevation,
          Math.sin(selected.angleRad) * selected.sceneRadius
        );
        scanWaveMat.color.setHex(selected.id === 'ship-mitek-1' ? 0xf59e0b : 0x22d3ee);
      }
      scanWaveMesh.scale.setScalar(1);
      scanWaveMesh.visible = true;
    };
    triggerScanPulseRef.current = triggerScanWave;

    // Camera transition state
    let camTransitioning = false;
    const setCameraTargetForPreset = (preset: FleetCameraPreset, explicitContactId?: string) => {
      const f = fleetRef.current;
      const contacts =
        f.tacticalContacts && f.tacticalContacts.length > 0
          ? f.tacticalContacts
          : TACTICAL_SOLAR_CONTACTS;

      if (explicitContactId) {
        const contact = contacts.find((c) => c.id === explicitContactId);
        if (contact) {
          const cx = Math.cos(contact.angleRad) * contact.sceneRadius;
          const cz = Math.sin(contact.angleRad) * contact.sceneRadius;
          _targetGoal.set(cx, contact.elevation, cz);
          _camGoal.set(cx + 7.2, contact.elevation + 5.5, cz + 8.8);
          camTransitioning = true;
          return;
        }
      }

      if (preset === 'hostiles') {
        const firstHostile = contacts.find((c) => c.affiliation === 'hostile');
        if (firstHostile) {
          const cx = Math.cos(firstHostile.angleRad) * firstHostile.sceneRadius;
          const cz = Math.sin(firstHostile.angleRad) * firstHostile.sceneRadius;
          _targetGoal.set(cx, firstHostile.elevation, cz);
          _camGoal.set(cx + 8.0, firstHostile.elevation + 6.2, cz + 9.5);
          camTransitioning = true;
          return;
        }
      }

      if (preset === 'unknowns') {
        const firstUap = contacts.find((c) => c.affiliation === 'unknown');
        if (firstUap) {
          const cx = Math.cos(firstUap.angleRad) * firstUap.sceneRadius;
          const cz = Math.sin(firstUap.angleRad) * firstUap.sceneRadius;
          _targetGoal.set(cx, firstUap.elevation, cz);
          _camGoal.set(cx + 7.5, firstUap.elevation + 5.8, cz + 9.0);
          camTransitioning = true;
          return;
        }
      }

      if (
        preset === 'ship-mitek-1' ||
        preset === 'orbital_station' ||
        preset === 'lucy_01'
      ) {
        const asset = f.assets.find(
          (a) =>
            a.id === preset ||
            (preset === 'orbital_station' &&
              (a.id === 'vessel-custom-orbital-station' || a.id === 'vessel-lucy-02')) ||
            (preset === 'lucy_01' && a.id === 'vessel-lucy-01')
        );
        if (asset) {
          const ax = Math.cos(asset.angleRad) * asset.sceneRadius;
          const az = Math.sin(asset.angleRad) * asset.sceneRadius;
          _targetGoal.set(ax, asset.elevation, az);
          _camGoal.set(ax + 7.5, asset.elevation + 5.8, az + 9.2);
          camTransitioning = true;
          return;
        }
      }
      if (preset === 'inner') {
        _targetGoal.set(0, 0, 0);
        _camGoal.set(0, 22, 34);
      } else if (preset === 'outer') {
        _targetGoal.set(0, 0, 0);
        _camGoal.set(-24, 58, 92);
      } else {
        _targetGoal.set(0, 0, 0);
        _camGoal.set(0, 42, 68);
      }
      camTransitioning = true;
    };
    triggerCamTransitionRef.current = setCameraTargetForPreset;

    const onControlStart = () => {
      camTransitioning = false;
    };
    controls.addEventListener('start', onControlStart);

    // Raycasting click selection for Friendly Ships, Hostile Warships & Unidentified UAPs
    const raycaster = new THREE.Raycaster();
    let pointerDownX = 0;
    let pointerDownY = 0;
    const onPointerDown = (ev: PointerEvent) => {
      pointerDownX = ev.clientX;
      pointerDownY = ev.clientY;
    };
    const onPointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - pointerDownX, ev.clientY - pointerDownY);
      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      _rayMouse.y = -((ev.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);
      if (hits.length > 0) {
        const hitObj = hits[0].object;
        const contactId = hitObj.userData.contactId as string | undefined;
        const assetId = hitObj.userData.assetId as string | undefined;
        if (contactId) {
          onSelectTacticalContactRef.current?.(contactId);
          setCameraTargetForPreset('hostiles', contactId);
        } else if (assetId) {
          onSelectAssetRef.current(assetId);
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    let lastWidth = width;
    let lastHeight = height;
    let lastPixelRatio = initSize.pixelRatio;
    const resizeObserver = new ResizeObserver(() => {
      if (isMobileGpu && window.visualViewport && window.visualViewport.scale > 1.04) {
        return;
      }
      const next = computeSafeViewportCanvasSize(
        container.clientWidth,
        container.clientHeight,
        window.devicePixelRatio || 1,
        isSoftwareGl,
        2,
        isMobileGpu
      );
      if (
        Math.abs(next.width - lastWidth) < 2 &&
        Math.abs(next.height - lastHeight) < 2 &&
        Math.abs(next.pixelRatio - lastPixelRatio) < 0.05
      ) {
        return;
      }
      lastWidth = next.width;
      lastHeight = next.height;
      lastPixelRatio = next.pixelRatio;
      camera.aspect = next.aspect;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(next.pixelRatio);
      renderer.setSize(next.width, next.height, false);
    });
    resizeObserver.observe(container);

    // Render loop (Software-WebGL safe via afterDraw, paused when hidden/offscreen/contextLost)
    let disposed = false;
    let contextLost = false;
    let viewportVisible = true;
    let rafId = 0;
    let pollTimerId = 0;
    let lastTime = performance.now();
    let lastGpuRenderMs = 0;

    const isRenderActive = () =>
      !disposed &&
      !contextLost &&
      viewportVisible &&
      (typeof document === 'undefined' || !document.hidden);

    const cancelPendingFrames = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (pollTimerId) {
        window.clearTimeout(pollTimerId);
        pollTimerId = 0;
      }
    };

    const afterDraw = (cb: () => void) => {
      if (!isRenderActive()) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!isRenderActive()) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) {
          pollTimerId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          pollTimerId = window.setTimeout(cb, 85);
        }
      };
      pollTimerId = window.setTimeout(poll, 8);
    };

    const tick = (now = performance.now()) => {
      rafId = 0;
      if (!isRenderActive()) return;
      const minIntervalMs = isSoftwareGl ? 0 : isMobileGpu ? 100 : 33;
      if (!isSoftwareGl && now - lastGpuRenderMs < minIntervalMs) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      lastGpuRenderMs = now;
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const currentFleet = fleetRef.current;
      const currentContacts =
        currentFleet.tacticalContacts && currentFleet.tacticalContacts.length > 0
          ? currentFleet.tacticalContacts
          : TACTICAL_SOLAR_CONTACTS;
      const filterMode = tacticalFilterRef.current;
      const vectorsVisible = showVectorsRef.current;
      const isWire = renderModeRef.current === 'nanite-wireframe';

      for (const m of wireframeMaterials) {
        if (m.wireframe !== isWire) {
          m.wireframe = isWire;
        }
      }

      // Update planets
      for (const planet of currentFleet.planets) {
        const entry = planetEntries.get(planet.id);
        if (!entry) continue;
        entry.group.position.set(
          Math.cos(planet.angleRad) * planet.sceneRadius,
          0,
          Math.sin(planet.angleRad) * planet.sceneRadius
        );
        entry.mesh.rotation.y += dt * 0.35;
      }

      asteroidBelt.rotation.y += dt * 0.015;
      sunCore.rotation.y += dt * 0.14;

      // Update friendly fleet ships & stations
      let selectedPosX = 0;
      let selectedPosY = 0;
      let selectedPosZ = 0;
      let reticleColorHex = 0x22d3ee;

      const showFriendly = filterMode === 'all' || filterMode === 'friendly';
      const assetWorldPos = new Map<string, { x: number; y: number; z: number }>();

      for (const asset of currentFleet.assets) {
        const entry = ensureAssetMeshEntry(asset);
        const ax = Math.cos(asset.angleRad) * asset.sceneRadius;
        const az = Math.sin(asset.angleRad) * asset.sceneRadius;
        entry.group.visible = showFriendly;
        entry.tether.visible = showFriendly;
        entry.group.position.set(ax, asset.elevation, az);
        entry.group.rotation.y = -asset.angleRad + Math.PI / 2;
        entry.hitProxy.position.set(ax, asset.elevation, az);
        assetWorldPos.set(asset.id, { x: ax, y: asset.elevation, z: az });

        const posAttr = entry.tether.geometry.getAttribute('position') as THREE.BufferAttribute;
        posAttr.setXYZ(0, ax, 0, az);
        posAttr.setXYZ(1, ax, asset.elevation, az);
        posAttr.needsUpdate = true;

        if (!selectedContactIdRef.current && asset.id === currentFleet.selectedAssetId) {
          selectedPosX = ax;
          selectedPosY = asset.elevation;
          selectedPosZ = az;
          reticleColorHex = 0x22d3ee;
        }
      }

      // Update hostile warships & unidentified UAP objects
      let hostileSegIdx = 0;
      let unknownSegIdx = 0;
      const hostileAttr = hostileLockGeom.getAttribute('position') as THREE.BufferAttribute;
      const unknownAttr = unknownProbeGeom.getAttribute('position') as THREE.BufferAttribute;

      for (const contact of currentContacts) {
        const entry = ensureContactMeshEntry(contact);
        const cx = Math.cos(contact.angleRad) * contact.sceneRadius;
        const cz = Math.sin(contact.angleRad) * contact.sceneRadius;
        const isHostile = contact.affiliation === 'hostile';
        const visible =
          filterMode === 'all' ||
          (isHostile && filterMode === 'hostile') ||
          (!isHostile && filterMode === 'unknown');

        entry.group.visible = visible;
        entry.tether.visible = visible;
        entry.group.position.set(cx, contact.elevation, cz);
        if (isHostile) {
          entry.group.rotation.y = -contact.angleRad + Math.PI / 2;
        } else {
          entry.group.rotation.y += dt * 0.9;
        }
        entry.hitProxy.position.set(cx, contact.elevation, cz);

        const posAttr = entry.tether.geometry.getAttribute('position') as THREE.BufferAttribute;
        posAttr.setXYZ(0, cx, 0, cz);
        posAttr.setXYZ(1, cx, contact.elevation, cz);
        posAttr.needsUpdate = true;

        if (selectedContactIdRef.current === contact.id) {
          selectedPosX = cx;
          selectedPosY = contact.elevation;
          selectedPosZ = cz;
          reticleColorHex = isHostile ? 0xf43f5e : 0xc084fc;
        }

        // Draw 3D sensor / target lock vector from detecting/locking friendly ship
        const sourceAssetId = contact.lockedByAssetId || contact.detectedByAssetId;
        const sourcePos =
          assetWorldPos.get(sourceAssetId) ?? assetWorldPos.get('ship-mitek-1');
        if (vectorsVisible && visible && sourcePos) {
          if (isHostile && hostileSegIdx < 15) {
            hostileAttr.setXYZ(hostileSegIdx * 2, sourcePos.x, sourcePos.y, sourcePos.z);
            hostileAttr.setXYZ(hostileSegIdx * 2 + 1, cx, contact.elevation, cz);
            hostileSegIdx += 1;
          } else if (!isHostile && unknownSegIdx < 15) {
            unknownAttr.setXYZ(unknownSegIdx * 2, sourcePos.x, sourcePos.y, sourcePos.z);
            unknownAttr.setXYZ(unknownSegIdx * 2 + 1, cx, contact.elevation, cz);
            unknownSegIdx += 1;
          }
        }
      }

      hostileLockGeom.setDrawRange(0, hostileSegIdx * 2);
      hostileAttr.needsUpdate = true;
      hostileLockLines.visible = vectorsVisible && hostileSegIdx > 0;

      unknownProbeGeom.setDrawRange(0, unknownSegIdx * 2);
      unknownAttr.needsUpdate = true;
      unknownProbeLines.visible = vectorsVisible && unknownSegIdx > 0;

      // Update 3D SSH+MCP Mesh Links connecting Mitek_1 to all friendly fleet vessels
      const meshAttr = sshMcpMeshGeom.getAttribute('position') as THREE.BufferAttribute;
      let meshSegIdx = 0;
      const mitekPos =
        assetWorldPos.get('ship-mitek-1') ?? assetWorldPos.get('vessel-lucy-01');
      if (vectorsVisible && showFriendly && mitekPos) {
        for (const [assetId, pos] of assetWorldPos.entries()) {
          if (assetId === 'ship-mitek-1' || meshSegIdx >= 30) continue;
          meshAttr.setXYZ(meshSegIdx * 2, mitekPos.x, mitekPos.y, mitekPos.z);
          meshAttr.setXYZ(meshSegIdx * 2 + 1, pos.x, pos.y, pos.z);
          meshSegIdx += 1;
        }
      }
      sshMcpMeshGeom.setDrawRange(0, meshSegIdx * 2);
      meshAttr.needsUpdate = true;
      sshMcpMeshLines.visible = vectorsVisible && showFriendly && meshSegIdx > 0;

      // Lock holographic reticle onto selected friendly ship, hostile target, or UAP
      reticleRingMat.color.setHex(reticleColorHex);
      reticleGroup.position.set(selectedPosX, selectedPosY, selectedPosZ);
      reticleOuter.rotation.z += dt * 1.1;

      // Animate expanding 3D sensor scan wave
      if (scanWaveProgress < 1.0) {
        scanWaveProgress = Math.min(1.0, scanWaveProgress + dt * 0.65);
        const eased = 1 - Math.pow(1 - scanWaveProgress, 2);
        scanWaveMesh.scale.setScalar(1 + eased * scanWaveMaxScale);
        scanWaveMat.opacity = (1 - scanWaveProgress) * 0.78;
        if (scanWaveProgress >= 1.0) {
          scanWaveMesh.visible = false;
        }
      }

      if (camTransitioning) {
        const alpha = 1 - Math.exp(-4.5 * dt);
        camera.position.lerp(_camGoal, alpha);
        controls.target.lerp(_targetGoal, alpha);
        if (
          camera.position.distanceTo(_camGoal) < 0.18 &&
          controls.target.distanceTo(_targetGoal) < 0.18
        ) {
          camTransitioning = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else if (isRenderActive()) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const resumeRenderIfVisible = () => {
      if (isRenderActive()) {
        lastTime = performance.now();
        if (!rafId && !pollTimerId) {
          tick(lastTime);
        }
      } else {
        cancelPendingFrames();
      }
    };

    const onLostPause = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      cancelPendingFrames();
      setWebglLost(true);
    };
    const onRestoredResume = () => {
      contextLost = false;
      setWebglLost(false);
      resumeRenderIfVisible();
    };
    renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
    renderer.domElement.addEventListener('webglcontextlost', onLostPause);
    renderer.domElement.addEventListener('webglcontextrestored', onRestoredResume);

    const onVisibilityChange = () => resumeRenderIfVisible();
    document.addEventListener('visibilitychange', onVisibilityChange);

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver === 'function') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const anyVisible = entries.some((entry) => entry.isIntersecting);
          if (anyVisible !== viewportVisible) {
            viewportVisible = anyVisible;
            resumeRenderIfVisible();
          }
        },
        { threshold: 0.01 }
      );
      intersectionObserver.observe(container);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelPendingFrames();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      intersectionObserver?.disconnect();
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onLostPause);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestoredResume);
      envTex.dispose();
      saturnRingTex.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      canvasDomRef.current = null;
    };
  }, []);

  const handleFilterChange = (next: TacticalIffFilter) => {
    setLocalFilter(next);
    onChangeTacticalFilter?.(next);
  };

  const handlePresetClick = (preset: FleetCameraPreset) => {
    setCameraPreset(preset);
    if (preset === 'hostiles') {
      const firstHostile = tacticalContacts.find((c) => c.affiliation === 'hostile');
      if (firstHostile) {
        onSelectTacticalContact?.(firstHostile.id);
      }
    } else if (preset === 'unknowns') {
      const firstUap = tacticalContacts.find((c) => c.affiliation === 'unknown');
      if (firstUap) {
        onSelectTacticalContact?.(firstUap.id);
      }
    } else if (
      preset === 'ship-mitek-1' ||
      preset === 'orbital_station' ||
      preset === 'lucy_01'
    ) {
      const matched = fleet.assets.find(
        (a) =>
          a.id === preset ||
          (preset === 'orbital_station' &&
            (a.id === 'vessel-custom-orbital-station' || a.id === 'vessel-lucy-02')) ||
          (preset === 'lucy_01' && a.id === 'vessel-lucy-01')
      );
      onSelectAsset(matched?.id ?? preset);
    }
    triggerCamTransitionRef.current?.(preset);
  };

  const handleCapture = async () => {
    if (!onCaptureSnapshot || !rendererRef.current || !sceneRef.current || !cameraRef.current) {
      return;
    }
    rendererRef.current.render(sceneRef.current, cameraRef.current);
    const dataUrl = rendererRef.current.domElement.toDataURL('image/png');
    await onCaptureSnapshot(
      dataUrl,
      `UE5 Mapa Taktyczna · ${selectedContact ? selectedContact.callsign : selectedAsset?.callsign ?? 'Sol'}`
    );
  };

  const selectedAsset =
    fleet.assets.find((a) => a.id === fleet.selectedAssetId) ?? fleet.assets[0];
  const selectedContact = activeContactId
    ? tacticalContacts.find((c) => c.id === activeContactId) ?? null
    : null;

  return (
    <div
      className="relative w-full h-[46dvh] min-h-[280px] max-h-[420px] sm:h-[560px] sm:max-h-none bg-[#030711] border border-slate-800 overflow-hidden select-none"
      data-testid="fleet-solar-map-viewport"
      data-selected-asset={selectedAsset?.id ?? ''}
      data-selected-contact={selectedContact?.id ?? ''}
      data-tactical-filter={activeFilter}
      data-render-mode={renderMode}
    >
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* WebGL Context Lost Fallback */}
      {webglLost && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#030711] p-6 text-center">
          <img
            src={MEDIA_ASSETS.ue5_orbital_bay}
            alt="Podgląd Unreal Engine 5.6 Enterprise Apex Układu Słonecznego"
            referrerPolicy="no-referrer"
            className="max-w-md w-full border border-slate-800 opacity-75 mb-3"
          />
          <p className="text-xs font-mono text-slate-300">
            Kontekst WebGL Unreal Engine 5.6 Enterprise Apex tymczasowo niedostępny — wyświetlam widok zastępczy.
          </p>
        </div>
      )}

      {/* Top-Left Tactical SITREP & IFF Sensor Fusion Overlay (Zero Viewport Occlusion, no backdrop-filter) */}
      <div
        data-testid="tactical-map-hud-overlay"
        className="pointer-events-none absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-10 bg-[#070b14]/90 border border-slate-800 px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 text-[10px] sm:text-[11px] font-mono text-slate-300 space-y-1 sm:space-y-1.5 max-w-[calc(100%-1.25rem)]"
      >
        <div className="flex flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-0.5 sm:gap-y-1">
          <span className="text-cyan-300 font-semibold sm:hidden">
            UE 5.6 · Mapa IFF
          </span>
          <span className="text-cyan-300 font-semibold hidden sm:inline">
            Unreal Engine 5.6 Enterprise Apex (MegaLights + Lumen GI + Nanite) · Mapa Taktyczna Układu Słonecznego (IFF + SSH+MCP)
          </span>
          <span className="text-emerald-300 font-semibold">
            <span className="sm:hidden">FLOTA:</span>
            <span className="hidden sm:inline">NASZE STATKI:</span> {fleet.assets.length}
          </span>
          <span className="text-rose-400 font-semibold">
            WROGOWIE: {hostileCount}
          </span>
          <span className="text-purple-300 font-semibold">
            <span className="sm:hidden">UAP:</span>
            <span className="hidden sm:inline">NIEZIDENTYFIKOWANE (UAP):</span> {unknownCount}
          </span>
        </div>
        <div className="hidden sm:block text-slate-400 tabular-nums truncate">
          {selectedContact ? (
            <>
              Cel IFF:{' '}
              <span
                className={
                  selectedContact.affiliation === 'hostile'
                    ? 'text-rose-300 font-semibold'
                    : 'text-purple-300 font-semibold'
                }
              >
                {selectedContact.callsign} ({selectedContact.name})
              </span>{' '}
              · {selectedContact.orbitAu.toFixed(2)} AU · Termika {selectedContact.thermalSignatureK} K
              · Graw. {selectedContact.gravityAnomalyG.toFixed(4)} g · Wykrył:{' '}
              <span className="text-cyan-300">{selectedContact.detectedByCallsign} (SSH+MCP)</span>
            </>
          ) : (
            <>
              Aktywna jednostka:{' '}
              <span className="text-slate-100 font-semibold">{selectedAsset?.name}</span> ·{' '}
              {selectedAsset?.orbitAu.toFixed(2)} AU · SSH+MCP:{' '}
              <span className="text-emerald-300">
                {selectedAsset?.sshTarget ?? 'Mitek_1 + Flota'}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Unified Collapsible Bottom Tactical Control Dock (Zero Side-Panel Clutter) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(980px,96%)] flex flex-col items-center">
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {isTouchDevice && (
            <button
              type="button"
              onClick={() => setTouch3dEnabled((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono border border-b-0 cursor-pointer whitespace-nowrap ${
                touch3dEnabled
                  ? 'bg-cyan-500/20 border-cyan-500/70 text-cyan-200'
                  : 'bg-[#0b111e] border-slate-700 text-slate-300'
              }`}
            >
              {touch3dEnabled ? 'Obrót 3D: WŁ.' : 'Zoom strony'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 text-[11px] font-mono bg-[#0b111e] border border-slate-700 border-b-0 text-slate-300 hover:text-cyan-300 cursor-pointer max-w-full"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Konsola taktyczna UE5</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Ukryj konsolę UE5</span>
              </>
            )}
          </button>
        </div>

        {!dockCollapsed && (
          <div className="w-full bg-[#090e1a]/95 border border-slate-700/90 px-3 py-2.5 space-y-2 text-xs">
            {/* Row 1: Tactical IFF Filter & 3D SSH+MCP Vector Overlay Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 pb-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-mono text-slate-400 mr-1">Filtr IFF:</span>
                {(
                  [
                    {
                      id: 'all',
                      label: `Wszystkie (${fleet.assets.length + tacticalContacts.length})`,
                      activeClass: 'border-cyan-400 bg-cyan-500/20 text-cyan-200',
                    },
                    {
                      id: 'friendly',
                      label: `Nasza Flota SSH+MCP (${fleet.assets.length})`,
                      activeClass: 'border-emerald-400 bg-emerald-500/20 text-emerald-200',
                    },
                    {
                      id: 'hostile',
                      label: `Wrogowie (${hostileCount})`,
                      activeClass: 'border-rose-400 bg-rose-500/20 text-rose-200',
                    },
                    {
                      id: 'unknown',
                      label: `Niezidentyfikowane UAP (${unknownCount})`,
                      activeClass: 'border-purple-400 bg-purple-500/20 text-purple-200',
                    },
                  ] as Array<{ id: TacticalIffFilter; label: string; activeClass: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`tactical-filter-${tab.id}`}
                    onClick={() => handleFilterChange(tab.id)}
                    className={`px-2.5 py-1 font-mono text-[11px] border transition-colors cursor-pointer whitespace-nowrap ${
                      activeFilter === tab.id
                        ? tab.activeClass
                        : 'border-slate-800 bg-[#0e1525] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                data-testid="toggle-tactical-vectors-btn"
                onClick={() => setShowVectors((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-mono text-[11px] border cursor-pointer whitespace-nowrap ${
                  showVectors
                    ? 'border-cyan-500/70 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-[#0e1525] text-slate-400'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" />
                {showVectors ? 'Wektory SSH+MCP i Namierzanie: WŁ.' : 'Wektory SSH+MCP: WYŁ.'}
              </button>
            </div>

            {/* Row 2: Camera Presets, Render Mode & Sensor Scan Triggers */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'system', label: 'Cały Układ' },
                    { id: 'ship-mitek-1', label: 'Mitek_1' },
                    { id: 'lucy_01', label: 'Lucy_01' },
                    { id: 'hostiles', label: 'Cel: Wrogowie' },
                    { id: 'unknowns', label: 'Cel: Obiekty UAP' },
                    { id: 'inner', label: 'Strefa Wewn.' },
                    { id: 'outer', label: 'Rubieże' },
                  ] as Array<{ id: FleetCameraPreset; label: string }>
                ).map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => handlePresetClick(cam.id)}
                    className={`px-2.5 py-1.5 font-mono text-[11px] border transition-colors whitespace-nowrap cursor-pointer ${
                      cameraPreset === cam.id
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-800 bg-[#0e1525] text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setRenderMode((m) => (m === 'holo-ue5' ? 'nanite-wireframe' : 'holo-ue5'))
                  }
                  className={`px-2.5 py-1.5 font-mono text-[11px] border whitespace-nowrap cursor-pointer ${
                    renderMode === 'nanite-wireframe'
                      ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                      : 'border-slate-800 bg-[#0e1525] text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {renderMode === 'nanite-wireframe' ? 'Nanite Siatka' : 'Holo UE5'}
                </button>

                <button
                  type="button"
                  onClick={onScanSelected}
                  disabled={scanning || !doubleVpnActive}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 font-mono text-[11px] bg-cyan-500 text-slate-950 font-semibold hover:bg-cyan-400 disabled:opacity-45 whitespace-nowrap cursor-pointer"
                >
                  <Radar className="w-3.5 h-3.5" />
                  Skanuj wybrany
                </button>

                <button
                  type="button"
                  onClick={onScanSystem}
                  disabled={scanning || !doubleVpnActive}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 font-mono text-[11px] border border-cyan-500/60 bg-[#0e1525] text-cyan-200 hover:border-cyan-400 disabled:opacity-45 whitespace-nowrap cursor-pointer"
                >
                  <Scan className="w-3.5 h-3.5" />
                  Skan całego układu
                </button>

                {onCaptureSnapshot && (
                  <button
                    type="button"
                    onClick={handleCapture}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 font-mono text-[11px] border border-slate-700 bg-[#0e1525] text-slate-200 hover:border-cyan-500 whitespace-nowrap cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Zrzut UE5
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
