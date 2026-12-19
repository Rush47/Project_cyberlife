import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Camera, ChevronDown, ChevronUp, Layers, Monitor, Orbit } from 'lucide-react';
import { MEDIA_ASSETS } from '../constants/mediaAssets';
import { computeSafeViewportCanvasSize } from '../core/viewportSizing';
import { getProfileSpec } from '../core/vmEngine';
import type { Ue5CameraPreset, Ue5RenderMode, VmTransmissionState } from '../types/transmission';

interface UnrealEngineViewportProps {
  state: VmTransmissionState;
  renderMode: Ue5RenderMode;
  cameraPreset: Ue5CameraPreset;
  onRenderModeChange: (mode: Ue5RenderMode) => void;
  onCameraPresetChange: (preset: Ue5CameraPreset) => void;
  onCaptureDataUrl?: (dataUrl: string) => void;
}

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

const CAMERA_PRESETS: Record<
  Ue5CameraPreset,
  { pos: [number, number, number]; look: [number, number, number]; label: string }
> = {
  orbital: { pos: [4.8, 2.75, 7.9], look: [0, 0.35, 0], label: 'Orbitalna' },
  'vm-rack': { pos: [0.1, 0.95, 4.35], look: [0, 0.72, 1.4], label: 'Moduł VM' },
  'lucy-relay': { pos: [5.4, 2.2, -5.2], look: [2.8, 0.7, -2.5], label: 'Lucy_01' },
};

let cachedSoftwareGl: boolean | null = null;

function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) {
    return cachedSoftwareGl;
  }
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

function drawHoloscreenTexture(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: VmTransmissionState
): void {
  ctx.fillStyle = '#060c17';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, width - 16, height - 16);

  ctx.fillStyle = '#0f1c30';
  ctx.fillRect(10, 10, width - 20, 44);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 17px "JetBrains Mono", monospace';
  ctx.fillText(`UE 5.6 APEX :: ${state.endpoint.vmName}`, 24, 38);

  const isAirGap = Boolean(state.localLockdown?.active);
  ctx.fillStyle = isAirGap
    ? '#fbbf24'
    : state.doubleVpn.tunnelActive
      ? '#34d399'
      : '#fb7185';
  ctx.textAlign = 'right';
  ctx.fillText(
    isAirGap
      ? 'AIR-GAP LOKALNY'
      : state.doubleVpn.tunnelActive
        ? 'DOUBLE VPN OK'
        : 'KILL SWITCH',
    width - 24,
    38
  );
  ctx.textAlign = 'left';

  const r = state.resources;
  const m = state.metrics;

  const lines = [
    `HOST:  ${state.endpoint.stationName} (${state.endpoint.ipAddress})`,
    `vLLM:  ${state.vllmHybrid.telemetry.model}`,
    `NODE:  ${state.vllmHybrid.telemetry.activeNodeId ?? 'offline'} (${state.vllmHybrid.telemetry.usedFallback ? 'FALLBACK' : 'PRIMARY'})`,
    `CPU:   ${m.cpuPercent.toFixed(1)}% · ${r.allocatedVcpu}/${r.hostTotalVcpu} vCPU (${r.mode.toUpperCase()})`,
    `RAM:   ${m.memUsedGb.toFixed(1)} / ${r.allocatedRamGb} GiB · VRAM ${r.allocatedVramGb}/${r.hostTotalVramGb} GiB`,
    `FPS:   ${m.fps} FPS · BITRATE ${m.bitrateMbps.toFixed(2)} Mbps · FRAME #${m.frameSeq}`,
  ];

  ctx.font = '500 15px "JetBrains Mono", monospace';
  let y = 84;
  for (const line of lines) {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(line, 24, y);
    y += 28;
  }

  // Recent console tail
  ctx.fillStyle = '#0b1322';
  ctx.fillRect(22, 256, width - 44, height - 278);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(22, 256, width - 44, height - 278);

  ctx.font = '400 13px "JetBrains Mono", monospace';
  let cy = 280;
  for (const entry of state.consoleLines.slice(-4)) {
    ctx.fillStyle =
      entry.stream === 'input'
        ? '#22d3ee'
        : entry.stream === 'vllm'
          ? '#a5b4fc'
          : entry.stream === 'stderr'
            ? '#fb7185'
            : '#cbd5e1';
    ctx.fillText(entry.text.slice(0, 62), 34, cy);
    cy += 22;
  }
}

export const UnrealEngineViewport: React.FC<UnrealEngineViewportProps> = ({
  state,
  renderMode,
  cameraPreset,
  onRenderModeChange,
  onCameraPresetChange,
  onCaptureDataUrl,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(state);
  const renderModeRef = useRef(renderMode);
  const cameraPresetRef = useRef(cameraPreset);
  const transitionActiveRef = useRef(false);
  const captureFnRef = useRef<(() => string | null) | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);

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
  const [dockOpen, setDockOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );
  const [webglLost, setWebglLost] = useState(false);

  stateRef.current = state;
  renderModeRef.current = renderMode;

  useEffect(() => {
    const controls = controlsRef.current;
    const dom = canvasDomRef.current;
    if (!controls || !dom) return;
    const active = !isTouchDevice || touch3dEnabled;
    controls.enabled = active;
    dom.style.touchAction = active ? 'none' : 'pan-x pan-y pinch-zoom';
  }, [isTouchDevice, touch3dEnabled]);

  useEffect(() => {
    cameraPresetRef.current = cameraPreset;
    transitionActiveRef.current = true;
    requestRenderRef.current?.();
  }, [cameraPreset]);

  useEffect(() => {
    requestRenderRef.current?.();
  }, [
    renderMode,
    state.powerState,
    state.consoleLines.length,
    state.vllmHybrid.telemetry.usedFallback,
  ]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const isMobileGpu =
      window.innerWidth < 768 ||
      (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
    let renderer: THREE.WebGLRenderer;
    let envTex: THREE.Texture;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl && !isMobileGpu,
        powerPreference: isMobileGpu ? 'default' : 'high-performance',
        preserveDrawingBuffer: isMobileGpu,
      });
      if (!renderer.getContext()) {
        renderer.dispose();
        setWebglLost(true);
        return;
      }
      const initSizeTest = computeSafeViewportCanvasSize(
        container.clientWidth,
        container.clientHeight,
        window.devicePixelRatio || 1,
        isSoftwareGl,
        2,
        isMobileGpu
      );
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.setPixelRatio(initSizeTest.pixelRatio);
      renderer.shadowMap.enabled = !isSoftwareGl && !isMobileGpu;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(initSizeTest.width, initSizeTest.height, false);

      const pmrem = new THREE.PMREMGenerator(renderer);
      envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    } catch {
      setWebglLost(true);
      return;
    }

    const initSize = computeSafeViewportCanvasSize(
      container.clientWidth,
      container.clientHeight,
      window.devicePixelRatio || 1,
      isSoftwareGl,
      2,
      isMobileGpu
    );

    container.innerHTML = '';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.maxWidth = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    let contextLost = false;
    let stopLoopsForContextLoss: (() => void) | null = null;
    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      contextLost = true;
      stopLoopsForContextLoss?.();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      contextLost = false;
      setWebglLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050810);
    scene.fog = new THREE.FogExp2(0x050810, 0.024);
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(42, initSize.aspect, 0.1, 140);
    const initialPreset = CAMERA_PRESETS[cameraPresetRef.current];
    camera.position.set(...initialPreset.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initialPreset.look);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.autoRotate = false;
    controls.minDistance = 2.8;
    controls.maxDistance = 19;
    controls.maxPolarAngle = Math.PI * 0.72;
    const initialInteractive = !isTouchDevice || touch3dEnabled;
    controls.enabled = initialInteractive;
    renderer.domElement.style.touchAction = initialInteractive ? 'none' : 'pan-x pan-y pinch-zoom';
    controls.update();
    controlsRef.current = controls;
    canvasDomRef.current = renderer.domElement;

    // Three-point warm/cool aerospace lighting rig
    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
    keyLight.position.set(8, 11, 7);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -8;
      keyLight.shadow.camera.right = 8;
      keyLight.shadow.camera.top = 8;
      keyLight.shadow.camera.bottom = -8;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x0b1220, 0.85);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 1.35);
    rimLight.position.set(-9, 4, -8);
    scene.add(rimLight);

    // Materials library (distinct metalness & roughness contrast)
    const hullTitaniumMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.85,
      roughness: 0.26,
    });
    const darkCarbonMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      metalness: 0.35,
      roughness: 0.62,
    });
    const solarPanelMat = new THREE.MeshStandardMaterial({
      color: 0x0c2440,
      metalness: 0.65,
      roughness: 0.22,
    });
    const cyanBusMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.5,
      metalness: 0.2,
      roughness: 0.3,
    });
    const lucyBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      metalness: 0.2,
      roughness: 0.25,
    });

    const wireframeMaterials: THREE.MeshStandardMaterial[] = [
      hullTitaniumMat,
      darkCarbonMat,
      solarPanelMat,
    ];

    // === Composite Model 1: orbital_station Linux_Shadow_SI_VM Core ===
    const stationGroup = new THREE.Group();
    scene.add(stationGroup);

    // 1. Primary octagonal compute chassis
    const coreHull = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.65, 2.3, 8), hullTitaniumMat);
    coreHull.position.y = 0.45;
    coreHull.castShadow = !isSoftwareGl;
    coreHull.receiveShadow = !isSoftwareGl;
    stationGroup.add(coreHull);

    // 2. Upper command dome & comms mast
    const upperCap = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.32, 0.55, 8), darkCarbonMat);
    upperCap.position.y = 1.85;
    stationGroup.add(upperCap);

    const commsMast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.15, 8), hullTitaniumMat);
    commsMast.position.y = 2.65;
    stationGroup.add(commsMast);

    const beaconTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), cyanBusMat);
    beaconTip.position.y = 3.28;
    stationGroup.add(beaconTip);

    // 3. Lower docking bay ring
    const lowerDock = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.72, 0.75, 8), darkCarbonMat);
    lowerDock.position.y = -1.05;
    stationGroup.add(lowerDock);

    // 4. Articulated twin solar / thermal radiator wings (left & right)
    for (const side of [-1, 1]) {
      const truss = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.16), hullTitaniumMat);
      truss.position.set(side * 2.3, 0.45, 0);
      stationGroup.add(truss);

      const panelA = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.06, 1.05), solarPanelMat);
      panelA.position.set(side * 3.45, 0.45, 0.62);
      stationGroup.add(panelA);

      const panelB = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.06, 1.05), solarPanelMat);
      panelB.position.set(side * 3.45, 0.45, -0.62);
      stationGroup.add(panelB);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.08, 0.06), cyanBusMat);
      strip.position.set(side * 3.45, 0.45, 0);
      stationGroup.add(strip);
    }

    // 5. Rotating centrifuge telemetry ring + InstancedMesh nodes (below holoscreen)
    const ringGroup = new THREE.Group();
    ringGroup.position.y = -0.35;
    stationGroup.add(ringGroup);

    const torus = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.075, 12, 48), hullTitaniumMat);
    torus.rotation.x = Math.PI / 2;
    ringGroup.add(torus);

    const nodeCount = 24;
    const nodeGeo = new THREE.BoxGeometry(0.12, 0.12, 0.18);
    const ringNodes = new THREE.InstancedMesh(nodeGeo, cyanBusMat, nodeCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < nodeCount; i += 1) {
      const a = (i / nodeCount) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 2.45, 0, Math.sin(a) * 2.45);
      dummy.rotation.set(0, -a, 0);
      dummy.updateMatrix();
      ringNodes.setMatrixAt(i, dummy.matrix);
    }
    ringNodes.instanceMatrix.needsUpdate = true;
    ringNodes.computeBoundingSphere();
    ringGroup.add(ringNodes);

    // 6. Live VM Telemetry Holographic Screen mounted cleanly above centrifuge ring
    const holoCanvas = document.createElement('canvas');
    holoCanvas.width = 768;
    holoCanvas.height = 420;
    const holoCtx = holoCanvas.getContext('2d');
    if (holoCtx) {
      drawHoloscreenTexture(holoCtx, holoCanvas.width, holoCanvas.height, stateRef.current);
    }
    const holoTexture = new THREE.CanvasTexture(holoCanvas);
    holoTexture.colorSpace = THREE.SRGBColorSpace;
    holoTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const holoScreenMat = new THREE.MeshBasicMaterial({
      map: holoTexture,
    });
    const holoFrame = new THREE.Mesh(new THREE.BoxGeometry(2.36, 1.32, 0.08), darkCarbonMat);
    holoFrame.position.set(0, 0.72, 1.72);
    stationGroup.add(holoFrame);

    const holoPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.26, 1.22), holoScreenMat);
    holoPlane.position.set(0, 0.72, 1.77);
    stationGroup.add(holoPlane);

    // === Composite Model 2: Lucy_01 Fallback Relay Vessel ===
    const lucyGroup = new THREE.Group();
    lucyGroup.position.set(3.2, 0.9, -2.9);
    lucyGroup.rotation.y = -Math.PI * 0.35;
    scene.add(lucyGroup);

    const lucyBody = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.45, 6), hullTitaniumMat);
    lucyBody.rotation.x = Math.PI / 2;
    lucyGroup.add(lucyBody);

    const lucyWings = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.06, 0.45), darkCarbonMat);
    lucyWings.position.set(0, -0.02, -0.18);
    lucyGroup.add(lucyWings);

    const lucyThruster = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.28, 8), lucyBeaconMat);
    lucyThruster.rotation.x = Math.PI / 2;
    lucyThruster.position.set(0, 0, -0.78);
    lucyGroup.add(lucyThruster);

    // === Grounded Orbital Reference Grid + Planetary Horizon Arc ===
    const grid = new THREE.GridHelper(26, 26, 0x0e7490, 0x111c2e);
    grid.position.y = -1.65;
    scene.add(grid);

    const planetRim = new THREE.Mesh(
      new THREE.SphereGeometry(24, 36, 24),
      new THREE.MeshStandardMaterial({
        color: 0x0b1f3a,
        roughness: 0.85,
        metalness: 0.1,
      })
    );
    planetRim.position.set(0, -26.2, -7);
    scene.add(planetRim);

    // Instanced orbital starfield
    const starCount = 120;
    const starMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xcbd5e1 }),
      starCount
    );
    for (let i = 0; i < starCount; i += 1) {
      const theta = ((i * 137.5) % 360) * (Math.PI / 180);
      const radius = 18 + (i % 9) * 2.2;
      const sy = -1 + ((i * 17) % 16);
      dummy.position.set(Math.cos(theta) * radius, sy, Math.sin(theta) * radius);
      dummy.rotation.set(0, 0, 0);
      const s = 0.6 + (i % 3) * 0.4;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      starMesh.setMatrixAt(i, dummy.matrix);
    }
    starMesh.instanceMatrix.needsUpdate = true;
    starMesh.computeBoundingSphere();
    scene.add(starMesh);

    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        setWebglLost(true);
      }
    }

    let lastHoloKey = '';
    let lastHoloDrawMs = 0;
    let rafId = 0;
    let pollTimerId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let isUpdatingControls = false;
    let viewportVisible = true;
    let lastTickMs = performance.now();
    let elapsedSec = 0;

    function cancelPendingFrames(): void {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (pollTimerId) {
        window.clearTimeout(pollTimerId);
        pollTimerId = 0;
      }
    }
    stopLoopsForContextLoss = cancelPendingFrames;

    function isRenderActive(): boolean {
      return !disposed && !contextLost && viewportVisible && !document.hidden;
    }

    function nextDeltaSec(maxDt: number): number {
      const now = performance.now();
      const dt = Math.min(maxDt, Math.max(0, (now - lastTickMs) / 1000));
      lastTickMs = now;
      elapsedSec += dt;
      return dt;
    }

    function syncSceneFromState(dt: number): void {
      const curState = stateRef.current;
      const curMode = renderModeRef.current;

      // Wireframe toggle for Nanite inspection mode
      const isWire = curMode === 'nanite-wireframe';
      for (const mat of wireframeMaterials) {
        if (mat.wireframe !== isWire) {
          mat.wireframe = isWire;
        }
      }

      // Update live telemetry texture at most once per 1000ms (or immediately on power/console changes)
      const nowPerf = performance.now();
      const stateTriggerKey = `${curState.powerState}:${curState.consoleLines.length}:${curState.resources.allocatedVcpu}`;
      const holoKey = `${curState.metrics.frameSeq}:${stateTriggerKey}`;
      if (
        holoCtx &&
        holoKey !== lastHoloKey &&
        (!lastHoloKey.endsWith(`:${stateTriggerKey}`) || nowPerf - lastHoloDrawMs >= 1000)
      ) {
        lastHoloKey = holoKey;
        lastHoloDrawMs = nowPerf;
        drawHoloscreenTexture(holoCtx, holoCanvas.width, holoCanvas.height, curState);
        holoTexture.needsUpdate = true;
      }

      // Highlight Lucy_01 beacon when fallback is active
      lucyBeaconMat.emissiveIntensity = curState.vllmHybrid.telemetry.usedFallback ? 3.0 : 1.1;

      // Smooth orbital motion when not stopped/paused
      const linkAllowed = curState.doubleVpn.tunnelActive || Boolean(curState.localLockdown?.active);
      if (curState.powerState === 'RUNNING' && linkAllowed) {
        ringGroup.rotation.y += dt * 0.35;
        lucyGroup.position.y = 0.9 + Math.sin(elapsedSec * 1.4) * 0.14;
      }

      // Smooth damped camera preset transitions
      if (transitionActiveRef.current) {
        const preset = CAMERA_PRESETS[cameraPresetRef.current];
        _targetPos.set(...preset.pos);
        _targetLook.set(...preset.look);
        if (isSoftwareGl) {
          camera.position.copy(_targetPos);
          controls.target.copy(_targetLook);
          transitionActiveRef.current = false;
        } else {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 6, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 6, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 6, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 6, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 6, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 6, dt);
          if (camera.position.distanceTo(_targetPos) < 0.04) {
            transitionActiveRef.current = false;
          }
        }
      }

      isUpdatingControls = true;
      try {
        controls.update();
      } finally {
        isUpdatingControls = false;
      }
    }

    function afterDraw(cb: () => void): void {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (!isRenderActive()) {
          if (sync) gl.deleteSync(sync);
          renderBusy = false;
          return;
        }
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) {
          pollTimerId = window.setTimeout(poll, 12);
        } else {
          if (sync) gl.deleteSync(sync);
          pollTimerId = window.setTimeout(cb, 120);
        }
      };
      pollTimerId = window.setTimeout(poll, 12);
    }

    function requestRender(): void {
      if (!isRenderActive()) return;
      if (!isSoftwareGl) {
        // GPU path drives its own single paced tickGpu loop; avoid spawning overlapping loops.
        if (!rafId) {
          lastTickMs = performance.now();
          rafId = window.requestAnimationFrame(tickGpu);
        }
        return;
      }
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        if (!isRenderActive()) {
          renderBusy = false;
          return;
        }
        renderDirty = false;
        const dt = nextDeltaSec(0.1);
        syncSceneFromState(dt);
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty && isRenderActive()) {
            requestRender();
          }
        };
        afterDraw(done);
      });
    }

    requestRenderRef.current = requestRender;

    controls.addEventListener('start', () => {
      transitionActiveRef.current = false;
    });
    controls.addEventListener('change', () => {
      if (isUpdatingControls) return;
      if (isSoftwareGl) {
        requestRender();
      }
    });

    // Single paced GPU loop (~30 FPS active, ~8 FPS paused/stopped, 0 FPS hidden/offscreen)
    let lastGpuRenderMs = 0;
    function tickGpu(nowMs = performance.now()): void {
      rafId = 0;
      if (!isRenderActive()) return;
      const curState = stateRef.current;
      const activeMotion =
        curState.powerState === 'RUNNING' &&
        (curState.doubleVpn.tunnelActive || Boolean(curState.localLockdown?.active));
      const minIntervalMs = activeMotion ? (isMobileGpu ? 100 : 33) : 200;
      if (nowMs - lastGpuRenderMs >= minIntervalMs) {
        lastGpuRenderMs = nowMs;
        const dt = nextDeltaSec(0.08);
        syncSceneFromState(dt);
        renderer.render(scene, camera);
      }
      if (isRenderActive()) {
        rafId = window.requestAnimationFrame(tickGpu);
      }
    }

    const resumeRenderIfVisible = () => {
      if (isRenderActive()) {
        lastTickMs = performance.now();
        if (isSoftwareGl) {
          requestRender();
        } else if (!rafId) {
          rafId = window.requestAnimationFrame(tickGpu);
        }
      } else {
        cancelPendingFrames();
      }
    };

    const onVisibilityChange = () => {
      resumeRenderIfVisible();
    };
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

    if (isSoftwareGl) {
      requestRender();
    } else {
      rafId = window.requestAnimationFrame(tickGpu);
    }

    captureFnRef.current = () => {
      if (disposed || contextLost) return null;
      syncSceneFromState(0.016);
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL('image/png');
    };

    let lastWidth = initSize.width;
    let lastHeight = initSize.height;
    let lastPixelRatio = initSize.pixelRatio;
    const resizeObserver = new ResizeObserver(() => {
      if (disposed || contextLost || !mountRef.current) return;
      if (isMobileGpu && window.visualViewport && window.visualViewport.scale > 1.04) {
        return;
      }
      const next = computeSafeViewportCanvasSize(
        mountRef.current.clientWidth,
        mountRef.current.clientHeight,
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
      if (isSoftwareGl) {
        requestRender();
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      controlsRef.current = null;
      canvasDomRef.current = null;
      requestRenderRef.current = null;
      captureFnRef.current = null;
      cancelPendingFrames();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      intersectionObserver?.disconnect();
      resizeObserver.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      holoTexture.dispose();
      envTex.dispose();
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
    };
  }, []);

  const handleCapture = useCallback(() => {
    const dataUrl = captureFnRef.current?.();
    if (dataUrl && onCaptureDataUrl) {
      onCaptureDataUrl(dataUrl);
    }
  }, [onCaptureDataUrl]);

  if (webglLost) {
    return (
      <div className="relative aspect-video w-full overflow-hidden bg-[#050810]">
        <img
          src={MEDIA_ASSETS.ue5_orbital_bay}
          alt="Podgląd zatoki obliczeniowej Unreal Engine 5.6 Enterprise Apex orbital_station"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-85"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent p-4 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-slate-200">
          <span>
            Unreal Engine 5.6 Enterprise Apex · podgląd awaryjny (WebGL niedostępny w tej przeglądarce)
          </span>
          <button
            type="button"
            onClick={() => onRenderModeChange('vm-2d-overlay')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-400 text-slate-950 font-semibold hover:bg-cyan-300 cursor-pointer"
          >
            <Monitor className="w-3.5 h-3.5" />
            Przełącz na Ekran VM 2D
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative aspect-[4/3] sm:aspect-video w-full bg-[#050810] overflow-hidden"
      data-testid="ue5-viewport"
    >
      {/* Isolated WebGL canvas mount */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Minimal Top-Left Unreal Engine Spec Label */}
      <div
        data-testid="ue5-viewport-hud"
        className="pointer-events-none absolute top-3 left-3 z-10 rounded-lg bg-[#080d16]/90 border border-slate-800/90 px-3 py-1.5 text-[11px] font-mono text-slate-200 flex items-center gap-2 max-w-[calc(100%-24px)] truncate"
      >
        <span className="text-cyan-400 font-semibold shrink-0">UE 5.6 APEX</span>
        <span className="text-slate-600">·</span>
        <span className="truncate">
          {renderMode === 'nanite-wireframe' ? 'Nanite Siatka' : 'Lumen GI 3D'}
        </span>
        <span className="text-slate-600 hidden sm:inline">·</span>
        <span className="tabular-nums text-emerald-400 hidden sm:inline">
          {getProfileSpec(state.endpoint.quality).width}×{getProfileSpec(state.endpoint.quality).height} · {state.metrics.fps} FPS ·{' '}
          {getProfileSpec(state.endpoint.quality).refreshRateHz ?? getProfileSpec(state.endpoint.quality).targetFps}Hz
        </span>
      </div>

      {/* Compact Collapsible Bottom Control Bar */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center w-max max-w-[96%]">
        <div className="flex items-center gap-1.5">
          {isTouchDevice && (
            <button
              type="button"
              onClick={() => setTouch3dEnabled((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-t-lg text-[10px] font-mono border border-b-0 cursor-pointer transition-colors ${
                touch3dEnabled
                  ? 'bg-cyan-500/20 border-cyan-500/70 text-cyan-200'
                  : 'bg-[#0b101b]/95 border-slate-700/80 text-slate-300'
              }`}
            >
              <Orbit className="w-3 h-3" />
              {touch3dEnabled ? 'Obrót 3D: WŁ.' : 'Zoom strony'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-t-lg text-[10px] font-mono bg-[#0b101b]/95 border border-b-0 border-slate-700/80 text-slate-400 hover:text-cyan-300 cursor-pointer transition-colors"
          >
            {dockOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
            {dockOpen ? 'Ukryj sterowanie 3D' : 'Sterowanie 3D'}
          </button>
        </div>

        {dockOpen && (
          <div className="rounded-xl rounded-t-lg bg-[#0b101b]/95 border border-slate-700/80 px-2.5 py-1.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] font-mono shadow-lg max-w-full">
            {/* Camera Presets */}
            <div className="flex items-center gap-1">
              <Orbit className="w-3.5 h-3.5 text-slate-500 mr-0.5 hidden sm:block" />
              {(Object.keys(CAMERA_PRESETS) as Ue5CameraPreset[]).map((presetId) => (
                <button
                  key={presetId}
                  type="button"
                  onClick={() => onCameraPresetChange(presetId)}
                  className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    cameraPreset === presetId
                      ? 'bg-cyan-400 text-slate-950 font-semibold'
                      : 'bg-[#131a27] text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {CAMERA_PRESETS[presetId].label}
                </button>
              ))}
            </div>

            <span className="hidden sm:inline-block h-4 w-px bg-slate-800" aria-hidden="true" />

            {/* UE5 Render Modes */}
            <div className="flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-slate-500 mr-0.5 hidden sm:block" />
              <button
                type="button"
                onClick={() => onRenderModeChange('lumen-3d')}
                className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  renderMode === 'lumen-3d'
                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                    : 'bg-[#131a27] text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                Lumen 3D
              </button>
              <button
                type="button"
                onClick={() => onRenderModeChange('nanite-wireframe')}
                className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  renderMode === 'nanite-wireframe'
                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                    : 'bg-[#131a27] text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                Nanite Siatka
              </button>
              <button
                type="button"
                onClick={() => onRenderModeChange('vm-2d-overlay')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#131a27] text-slate-300 hover:text-cyan-300 hover:bg-slate-800 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Monitor className="w-3 h-3" />
                Ekran VM 2D
              </button>
            </div>

            {onCaptureDataUrl && (
              <>
                <span className="hidden sm:inline-block h-4 w-px bg-slate-800" aria-hidden="true" />
                <button
                  type="button"
                  onClick={handleCapture}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#131a27] border border-slate-700/80 text-slate-200 hover:border-cyan-500/70 hover:text-cyan-300 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Camera className="w-3 h-3" />
                  Zrzut UE5
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
