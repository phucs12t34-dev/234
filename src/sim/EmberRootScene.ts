import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  DEVICE_COMPONENTS,
  InteractionMode,
  MODULE_ORDER,
  ModuleId,
  SCENARIO_META,
  ScenarioId,
  getModuleExplosionFactor,
} from './simulationModel';
import { EmberRootAssembly, buildEmberRootDevice } from './deviceBuilder';
import { ForestEnvironmentBundle, buildForestEnvironment } from './forestEnvironment';

export interface SceneControlState {
  scenarioId: ScenarioId;
  explodeAmount: number; // 0..1
  assemblyStepCount: number; // 1..6
  detachedModules: Partial<Record<ModuleId, boolean>>;
  enclosureOpen: boolean;
  soilOpacity: number; // 0..1
  selectedComponentId: string | null;
  interactionMode: InteractionMode;
}

export interface HoverPayload {
  componentId: string;
  screenX: number;
  screenY: number;
}

export interface SceneCallbacks {
  onSelectComponent: (componentId: string | null) => void;
  onHoverComponent: (hover: HoverPayload | null) => void;
  onWebGLError: (message: string) => void;
  onWebXRSupportChange?: (supported: boolean) => void;
}

const MODULE_EXPLODE_OFFSETS: Record<ModuleId, { x: number; y: number; z: number }> = {
  lid_solar: { x: 0, y: 0.48, z: 0 },
  head_pcb: { x: 0, y: 0.24, z: 0 },
  riser_coupler: { x: 0, y: 0.08, z: 0 },
  stabilizer_disc: { x: 0.22, y: -0.02, z: 0.14 },
  upper_probe: { x: 0, y: -0.22, z: 0 },
  lower_probe: { x: 0, y: -0.46, z: 0 },
};

function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const rendererStr = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

export class EmberRootScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private stereoLeftCam!: THREE.PerspectiveCamera;
  private stereoRightCam!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private pmremGenerator!: THREE.PMREMGenerator;
  private envRT!: THREE.WebGLRenderTarget;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private fog!: THREE.FogExp2;

  private device!: EmberRootAssembly;
  private forest!: ForestEnvironmentBundle;

  private isSoftwareGl = false;
  private disposed = false;
  private rafId = 0;
  private timerId = 0;
  private lastFrameTimeMs = 0;
  private elapsed = 0;

  private state: SceneControlState;

  // Camera glide state (canceled immediately on user drag)
  private camGlideActive = false;
  private camGoalPos = new THREE.Vector3(...CAMERA_PRESETS.overview.position);
  private camGoalTarget = new THREE.Vector3(...CAMERA_PRESETS.overview.target);

  // FPV walkthrough state
  private fpvPos = new THREE.Vector3(1.85, 1.24, 2.35);
  private fpvYaw = Math.atan2(-1.85, -2.35);
  private fpvPitch = -0.22;
  private keysPressed = new Set<string>();
  private fpvDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Pointer picking & highlight state
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private lastHoverCheckMs = 0;
  private hoveredComponentId: string | null = null;
  private originalEmissives = new WeakMap<THREE.MeshStandardMaterial, { hex: number; intensity: number }>();

  // Smooth animated scalars
  private currentEmberIntensity = 0;
  private currentFireIntensity = 0;
  private currentFloodLevel = -0.18;
  private currentWaterTableY = -0.32;
  private currentGasOpacity = 0;
  private currentArrowPitch = Math.PI; // PI = downward (sun), 0 = upward (peat fire)

  // Scratch vectors/colors (zero allocations inside render loop)
  private tmpColorA = new THREE.Color();
  private tmpColorB = new THREE.Color();
  private tmpVecA = new THREE.Vector3();
  private tmpVecB = new THREE.Vector3();
  private tmpRight = new THREE.Vector3();
  private tmpUp = new THREE.Vector3(0, 1, 0);

  // Bound listeners
  private boundResize: () => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundPointerLeave: () => void;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundContextLost: (e: Event) => void;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, initialState: SceneControlState, callbacks: SceneCallbacks) {
    this.container = container;
    this.state = { ...initialState };
    this.callbacks = callbacks;

    this.boundResize = this.handleResize.bind(this);
    this.boundPointerDown = this.handlePointerDown.bind(this);
    this.boundPointerMove = this.handlePointerMove.bind(this);
    this.boundPointerUp = this.handlePointerUp.bind(this);
    this.boundPointerLeave = this.handlePointerLeave.bind(this);
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundContextLost = this.handleContextLost.bind(this);

    try {
      this.initRendererAndScene();
      this.bindEvents();
      this.checkWebXRSupport();
      this.startLoop();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể khởi tạo ngữ cảnh đồ họa 3D WebGL.';
      this.callbacks.onWebGLError(msg);
    }
  }

  private initRendererAndScene(): void {
    // Probe context first to detect software WebGL (SwiftShader / llvmpipe)
    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!probeGl) {
      throw new Error('Trình duyệt không hỗ trợ WebGL để hiển thị mô phỏng 3D.');
    }
    this.isSoftwareGl = detectSoftwareWebGL(probeGl);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.xr.enabled = true;

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const meta = SCENARIO_META[this.state.scenarioId];
    this.fog = new THREE.FogExp2(meta.fogHex, meta.fogDensity);
    this.scene.fog = this.fog;

    // RoomEnvironment IBL keeps metallic stainless probes, gold M8 pins & solar cells crisp
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.68;

    // Primary camera + dual stereoscopic VR cameras
    const aspect = width / height;
    this.camera = new THREE.PerspectiveCamera(44, aspect, 0.05, 85);
    this.camera.position.set(...CAMERA_PRESETS.overview.position);

    this.stereoLeftCam = new THREE.PerspectiveCamera(50, Math.max(0.5, aspect * 0.5), 0.05, 85);
    this.stereoRightCam = new THREE.PerspectiveCamera(50, Math.max(0.5, aspect * 0.5), 0.05, 85);

    // Damped OrbitControls with unrestricted Free Cam & Deep Underground access
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 0.05;
    this.controls.maxDistance = 22.0;
    this.controls.minPolarAngle = 0.01;
    this.controls.maxPolarAngle = Math.PI * 0.98;
    this.controls.target.set(...CAMERA_PRESETS.overview.target);
    this.controls.addEventListener('start', () => {
      this.camGlideActive = false;
    });
    this.controls.update();

    // 3-point outdoor lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xdceefa, 0x3b482e, 0.82);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(meta.sunColorHex, meta.sunIntensity);
    this.sunLight.position.set(5.5, 9.2, 4.4);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 1;
      this.sunLight.shadow.camera.far = 22;
      const d = 6;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
    }
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x8ec5e8, 0.55);
    this.rimLight.position.set(-4.8, 3.6, -5.2);
    this.scene.add(this.rimLight);

    // Subtle underground inspection fill light so soil cutaway & T1/T2/T3 probes stay clearly legible
    const cutawayFill = new THREE.DirectionalLight(0xdbeafe, 0.42);
    cutawayFill.position.set(2.5, -1.2, 3.8);
    this.scene.add(cutawayFill);

    // Build U Minh forest environment & EmberRoot V2.1 device
    const maxAniso = this.isSoftwareGl ? 1 : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.forest = buildForestEnvironment(maxAniso, this.isSoftwareGl);
    this.scene.add(this.forest.environmentGroup);

    this.device = buildEmberRootDevice(maxAniso, this.isSoftwareGl);
    this.scene.add(this.device.root);

    // Capture original emissives for clean hover/selection highlights
    this.device.interactables.forEach((obj) => {
      const mesh = obj as THREE.Mesh;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat && 'emissive' in mat && !this.originalEmissives.has(mat)) {
        this.originalEmissives.set(mat, {
          hex: mat.emissive.getHex(),
          intensity: mat.emissiveIntensity,
        });
      }
    });

    // Apply initial atmosphere & kinematics immediately so first frame is crisp
    this.applyImmediateScenarioVisuals();
    this.updateModuleKinematics(1.0);
    this.updateComponentHighlights();
  }

  private applyImmediateScenarioVisuals(): void {
    const meta = SCENARIO_META[this.state.scenarioId];
    this.forest.skyUniforms.topColor.value.setHex(meta.skyTopHex);
    this.forest.skyUniforms.horizonColor.value.setHex(meta.skyHorizonHex);
    this.fog.color.setHex(meta.fogHex);
    this.fog.density = meta.fogDensity;
    this.sunLight.color.setHex(meta.sunColorHex);
    this.sunLight.intensity = meta.sunIntensity;
    this.currentArrowPitch = this.state.scenarioId === 'normal' ? Math.PI : 0;
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.boundPointerDown);
    dom.addEventListener('pointermove', this.boundPointerMove);
    dom.addEventListener('pointerup', this.boundPointerUp);
    dom.addEventListener('pointerleave', this.boundPointerLeave);
    dom.addEventListener('webglcontextlost', this.boundContextLost, false);

    window.addEventListener('resize', this.boundResize);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  private checkWebXRSupport(): void {
    const nav = navigator as Navigator & {
      xr?: { isSessionSupported: (mode: string) => Promise<boolean> };
    };
    if (nav.xr && typeof nav.xr.isSessionSupported === 'function') {
      nav.xr
        .isSessionSupported('immersive-vr')
        .then((supported) => this.callbacks.onWebXRSupportChange?.(supported))
        .catch(() => this.callbacks.onWebXRSupportChange?.(false));
    } else {
      this.callbacks.onWebXRSupportChange?.(false);
    }
  }

  public async requestWebXRSession(): Promise<boolean> {
    const nav = navigator as Navigator & {
      xr?: { requestSession: (mode: string, opts?: unknown) => Promise<XRSession> };
    };
    if (!nav.xr) return false;
    try {
      const session = await nav.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor'],
      });
      await this.renderer.xr.setSession(session);
      return true;
    } catch {
      return false;
    }
  }

  public setState(next: Partial<SceneControlState>): void {
    const prevMode = this.state.interactionMode;
    this.state = { ...this.state, ...next };

    if (next.interactionMode && next.interactionMode !== prevMode) {
      this.applyInteractionMode(next.interactionMode);
    }

    if (next.selectedComponentId !== undefined) {
      this.updateComponentHighlights();
    }
  }

  private applyInteractionMode(mode: InteractionMode): void {
    this.camGlideActive = false;
    if (mode === 'fpv') {
      this.controls.enabled = false;
      this.fpvPos.set(1.75, 1.24, 2.25);
      this.fpvYaw = Math.atan2(-this.fpvPos.x, -this.fpvPos.z);
      this.fpvPitch = -0.22;
      this.camera.position.copy(this.fpvPos);
      this.applyFpvOrientation();
    } else {
      this.controls.enabled = true;
      if (mode === 'orbit') {
        this.focusCameraPreset('overview');
      }
    }
  }

  private applyFpvOrientation(): void {
    this.camera.position.copy(this.fpvPos);
    this.tmpVecA.set(
      this.fpvPos.x + Math.sin(this.fpvYaw) * Math.cos(this.fpvPitch),
      this.fpvPos.y + Math.sin(this.fpvPitch),
      this.fpvPos.z + Math.cos(this.fpvYaw) * Math.cos(this.fpvPitch)
    );
    this.camera.lookAt(this.tmpVecA);
  }

  public focusCameraPreset(presetId: CameraPresetId): void {
    const preset = CAMERA_PRESETS[presetId];
    if (!preset) return;
    if (this.state.interactionMode === 'fpv') {
      this.fpvPos.set(preset.position[0], Math.max(0.65, preset.position[1]), preset.position[2]);
      const dx = preset.target[0] - this.fpvPos.x;
      const dy = preset.target[1] - this.fpvPos.y;
      const dz = preset.target[2] - this.fpvPos.z;
      this.fpvYaw = Math.atan2(dx, dz);
      this.fpvPitch = Math.max(-1.05, Math.min(0.85, Math.atan2(dy, Math.hypot(dx, dz))));
      this.applyFpvOrientation();
      return;
    }
    this.camGoalPos.set(...preset.position);
    this.camGoalTarget.set(...preset.target);
    this.camGlideActive = true;
  }

  public focusComponent(componentId: string): void {
    const spec = DEVICE_COMPONENTS.find((c) => c.id === componentId);
    if (!spec) return;

    // Offset camera goal dynamically if the module is currently exploded
    const factor = getModuleExplosionFactor(
      spec.moduleId,
      this.state.explodeAmount,
      this.state.detachedModules,
      this.state.assemblyStepCount
    );
    const modOff = MODULE_EXPLODE_OFFSETS[spec.moduleId];

    const tx = spec.cameraTarget[0] + modOff.x * factor;
    const ty = spec.cameraTarget[1] + modOff.y * factor;
    const tz = spec.cameraTarget[2] + modOff.z * factor;

    const px = spec.cameraPosition[0] + modOff.x * factor;
    const py = spec.cameraPosition[1] + modOff.y * factor;
    const pz = spec.cameraPosition[2] + modOff.z * factor;

    if (this.state.interactionMode === 'fpv') {
      this.fpvPos.set(px, Math.max(0.6, py), pz);
      const dx = tx - this.fpvPos.x;
      const dy = ty - this.fpvPos.y;
      const dz = tz - this.fpvPos.z;
      this.fpvYaw = Math.atan2(dx, dz);
      this.fpvPitch = Math.max(-1.05, Math.min(0.85, Math.atan2(dy, Math.hypot(dx, dz))));
      this.applyFpvOrientation();
      return;
    }

    this.camGoalPos.set(px, py, pz);
    this.camGoalTarget.set(tx, ty, tz);
    this.camGlideActive = true;
  }

  public resetCamera(): void {
    this.focusCameraPreset('overview');
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(width, height, false);
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    const stereoAspect = Math.max(0.5, (width * 0.5) / height);
    this.stereoLeftCam.aspect = stereoAspect;
    this.stereoLeftCam.updateProjectionMatrix();
    this.stereoRightCam.aspect = stereoAspect;
    this.stereoRightCam.updateProjectionMatrix();

    if (this.scene && this.device) {
      this.renderFrame();
    }
  }

  private handleContextLost(e: Event): void {
    e.preventDefault();
    this.callbacks.onWebGLError('Ngữ cảnh đồ họa 3D WebGL bị gián đoạn. Vui lòng tải lại trang.');
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    this.keysPressed.add(e.code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keysPressed.delete(e.code);
  }

  private handlePointerDown(e: PointerEvent): void {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (this.state.interactionMode === 'fpv') {
      this.fpvDragging = true;
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    if (this.state.interactionMode === 'fpv' && this.fpvDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.fpvYaw -= dx * 0.0042;
      this.fpvPitch = Math.max(-1.12, Math.min(0.92, this.fpvPitch - dy * 0.0038));
      this.applyFpvOrientation();
      return;
    }

    const now = performance.now();
    if (now - this.lastHoverCheckMs < 48) return;
    this.lastHoverCheckMs = now;

    const hitId = this.pickComponentAtClientPoint(e.clientX, e.clientY);
    if (hitId !== this.hoveredComponentId) {
      this.hoveredComponentId = hitId;
      this.renderer.domElement.style.cursor = hitId ? 'pointer' : this.state.interactionMode === 'fpv' ? 'crosshair' : 'grab';
      this.updateComponentHighlights();
    }
    if (hitId) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.callbacks.onHoverComponent({
        componentId: hitId,
        screenX: e.clientX - rect.left,
        screenY: e.clientY - rect.top,
      });
    } else {
      this.callbacks.onHoverComponent(null);
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    this.fpvDragging = false;
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 6) return; // Dragged camera, not a component click

    let hitId: string | null = null;
    if (this.state.interactionMode === 'fpv') {
      // Pick from center reticle in FPV mode
      const rect = this.renderer.domElement.getBoundingClientRect();
      hitId = this.pickComponentAtClientPoint(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5);
    } else {
      hitId = this.pickComponentAtClientPoint(e.clientX, e.clientY);
    }

    if (hitId) {
      this.callbacks.onSelectComponent(hitId);
    }
  }

  private handlePointerLeave(): void {
    this.fpvDragging = false;
    if (this.hoveredComponentId) {
      this.hoveredComponentId = null;
      this.updateComponentHighlights();
      this.callbacks.onHoverComponent(null);
    }
  }

  private pickComponentAtClientPoint(clientX: number, clientY: number): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    let nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((clientY - rect.top) / rect.height) * 2 + 1;

    // In stereoscopic VR split-screen mode, map either eye half to [-1..1]
    if (this.state.interactionMode === 'vr_stereo') {
      const localX = clientX - rect.left;
      const halfW = rect.width * 0.5;
      nx = localX < halfW ? (localX / halfW) * 2 - 1 : ((localX - halfW) / halfW) * 2 - 1;
    }

    this.pointerNdc.set(nx, ny);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.device.interactables, false);
    for (const hit of hits) {
      const compId = hit.object.userData.componentId as string | undefined;
      if (compId) return compId;
    }
    return null;
  }

  private updateComponentHighlights(): void {
    // Reset all interactables to baseline emissive first
    this.device.interactables.forEach((obj) => {
      const mat = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (!mat || !('emissive' in mat)) return;
      if (
        mat === this.device.statusLedMat ||
        mat === this.device.typeKTipMat ||
        mat === this.device.microHeaterMat
      ) {
        return;
      }
      const orig = this.originalEmissives.get(mat);
      if (orig) {
        mat.emissive.setHex(orig.hex);
        mat.emissiveIntensity = orig.intensity;
      }
    });

    const applyTint = (compId: string, hex: number, intensity: number) => {
      const objs = this.device.componentGroups.get(compId);
      if (!objs) return;
      objs.forEach((group) => {
        group.traverse((child) => {
          const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (!mat || !('emissive' in mat)) return;
          if (
            mat === this.device.statusLedMat ||
            mat === this.device.typeKTipMat ||
            mat === this.device.microHeaterMat
          ) {
            return;
          }
          mat.emissive.setHex(hex);
          mat.emissiveIntensity = intensity;
        });
      });
    };

    if (this.hoveredComponentId && this.hoveredComponentId !== this.state.selectedComponentId) {
      applyTint(this.hoveredComponentId, 0x38bdf8, 0.24);
    }
    if (this.state.selectedComponentId) {
      applyTint(this.state.selectedComponentId, 0xf59e0b, 0.36);
    }
  }

  private updateModuleKinematics(dt: number): void {
    const lambda = dt >= 0.99 ? 100 : 12.0;
    let maxFactor = 0;

    for (const modId of MODULE_ORDER) {
      const group = this.device.modules[modId];
      const factor = getModuleExplosionFactor(
        modId,
        this.state.explodeAmount,
        this.state.detachedModules,
        this.state.assemblyStepCount
      );
      if (factor > maxFactor) maxFactor = factor;

      const off = MODULE_EXPLODE_OFFSETS[modId];
      let targetX = off.x * factor;
      let targetY = off.y * factor;
      let targetZ = off.z * factor;
      let targetRotX = 0;

      // Opening the ABS lid swings & lifts `lid_solar` cleanly to rear-up so internal PCB is unobstructed
      if (modId === 'lid_solar' && this.state.enclosureOpen) {
        targetY = Math.max(targetY, 0.26);
        targetZ -= 0.24;
        targetRotX = -0.34;
      }

      group.position.x = THREE.MathUtils.damp(group.position.x, targetX, lambda, dt);
      group.position.y = THREE.MathUtils.damp(group.position.y, targetY, lambda, dt);
      group.position.z = THREE.MathUtils.damp(group.position.z, targetZ, lambda, dt);
      group.rotation.x = THREE.MathUtils.damp(group.rotation.x, targetRotX, lambda, dt);
    }

    // Show crisp amber alignment axis guidelines while exploded
    const guideMat = this.device.guideLines.material as THREE.LineBasicMaterial;
    const targetGuideOpacity = maxFactor > 0.06 ? Math.min(0.68, maxFactor * 0.75) : 0;
    guideMat.opacity = THREE.MathUtils.damp(guideMat.opacity, targetGuideOpacity, 10, dt);
    this.device.guideLines.visible = guideMat.opacity > 0.01;
  }

  private updateScenarioAndParticles(dt: number): void {
    const scenario = this.state.scenarioId;
    const meta = SCENARIO_META[scenario];
    const atmoLerp = Math.min(1, dt * 7.5);
    const particleDt = Math.min(0.06, dt);

    // 1. Atmosphere, Sky Dome, Fog, Sunlight
    this.tmpColorA.setHex(meta.skyTopHex);
    this.forest.skyUniforms.topColor.value.lerp(this.tmpColorA, atmoLerp);

    this.tmpColorB.setHex(meta.skyHorizonHex);
    this.forest.skyUniforms.horizonColor.value.lerp(this.tmpColorB, atmoLerp);

    this.tmpColorA.setHex(meta.fogHex);
    this.fog.color.lerp(this.tmpColorA, atmoLerp);
    this.fog.density = THREE.MathUtils.damp(this.fog.density, meta.fogDensity, 7.5, dt);

    this.tmpColorB.setHex(meta.sunColorHex);
    this.sunLight.color.lerp(this.tmpColorB, atmoLerp);
    this.sunLight.intensity = THREE.MathUtils.damp(this.sunLight.intensity, meta.sunIntensity, 7.5, dt);

    // 1b. Volumetric Sunbeams (God-Rays) & Drifting Forest Pollen Motes
    const targetBeamOp =
      scenario === 'normal' ? 0.24 : scenario === 'peat_fire' ? 0.18 : scenario === 'flood' ? 0.05 : 0.08;
    const beamHex =
      scenario === 'normal'
        ? 0xfff0c8
        : scenario === 'peat_fire'
        ? 0xffb870
        : scenario === 'major_fire'
        ? 0xff6b2b
        : 0xcce0ec;
    this.tmpColorA.setHex(beamHex);
    this.forest.sunbeamMat.color.lerp(this.tmpColorA, atmoLerp);
    this.forest.sunbeamMat.opacity = THREE.MathUtils.damp(this.forest.sunbeamMat.opacity, targetBeamOp, 6, dt);
    this.forest.sunbeamGroup.visible = this.forest.sunbeamMat.opacity > 0.01;
    this.forest.forestMotes.rotation.y = this.elapsed * 0.025;
    this.forest.forestMotes.position.y = Math.sin(this.elapsed * 0.45) * 0.08;

    // 2. Soil cutaway front veil opacity (back/left solid strata stay visible for depth clarity)
    const undergroundSelected =
      this.state.selectedComponentId === 'temp_array' ||
      this.state.selectedComponentId === 'hydro_sensors' ||
      this.state.selectedComponentId === 'ground_tip';
    const rawSoil = this.state.soilOpacity * 0.58;
    const targetSoilOp = undergroundSelected ? Math.min(rawSoil, 0.16) : rawSoil;
    this.forest.soilMaterials.forEach((mat) => {
      mat.opacity = THREE.MathUtils.damp(mat.opacity, targetSoilOp, 9, dt);
    });

    // Camera-driven ground fadeout: when rotating down slightly (polar < ~1.35 rad), ground in front disappears so device is clearly visible
    const polarAngle = this.controls.getPolarAngle();
    const targetFloorOp = polarAngle < 1.35 ? 0.0 : 1.0;
    this.forest.groundMat.opacity = THREE.MathUtils.damp(this.forest.groundMat.opacity, targetFloorOp, 12, dt);
    this.forest.forestFloor.visible = this.forest.groundMat.opacity > 0.02;

    // 3. Fourier Heat Flux 3D Arrows (Blue Downward = Sun, Orange Upward = Peat Fire, Dim in Flood)
    const showArrows = scenario !== 'flood';
    this.forest.fourierArrows.visible = showArrows;
    if (showArrows) {
      const targetPitch = scenario === 'normal' ? Math.PI : 0;
      this.currentArrowPitch = THREE.MathUtils.damp(this.currentArrowPitch, targetPitch, 9.0, dt);

      const isFire = scenario === 'peat_fire' || scenario === 'major_fire';
      this.tmpColorA.setHex(isFire ? 0xf97316 : 0x38bdf8);
      this.tmpColorB.setHex(isFire ? 0xea580c : 0x0284c7);
      this.forest.fourierArrowMat.color.lerp(this.tmpColorA, Math.min(1, dt * 9));
      this.forest.fourierArrowMat.emissive.lerp(this.tmpColorB, Math.min(1, dt * 9));

      this.forest.fourierArrows.children.forEach((arrow, idx) => {
        arrow.rotation.z = this.currentArrowPitch;
        const bobDir = scenario === 'normal' ? -1 : 1;
        const cycle = ((this.elapsed * 0.75 + idx * 0.33) % 1) - 0.5;
        arrow.position.y = [-0.26, -0.32, -0.58][idx] + bobDir * cycle * 0.14;
      });
    }

    // 4. Subterranean Smouldering Peat Ember Core & Type K Hot Glow
    const targetEmber = scenario === 'peat_fire' ? 1.15 : scenario === 'major_fire' ? 1.45 : 0.0;
    this.currentEmberIntensity = THREE.MathUtils.damp(this.currentEmberIntensity, targetEmber, 8.5, dt);
    const emberMat = this.forest.peatEmberCore.material as THREE.MeshStandardMaterial;
    const pulse = 0.88 + Math.sin(this.elapsed * 4.2) * 0.12;
    emberMat.opacity = Math.min(0.96, this.currentEmberIntensity * 0.92);
    emberMat.emissiveIntensity = this.currentEmberIntensity * 2.8 * pulse;
    this.forest.peatEmberCore.visible = this.currentEmberIntensity > 0.02;
    this.forest.peatEmberLight.intensity = this.currentEmberIntensity * 4.5 * pulse;

    // Type K armored probe tip glows red-orange in fires
    this.device.typeKTipMat.emissive.setHex(0xff3b00);
    this.device.typeKTipMat.emissiveIntensity = this.currentEmberIntensity * 2.0 * pulse;

    // 5. CO / CO2 Rising Gas Diffusion Plume (reaches Diving Bell chamber)
    const targetGasOp = scenario === 'peat_fire' ? 0.84 : scenario === 'major_fire' ? 0.92 : 0.0;
    this.currentGasOpacity = THREE.MathUtils.damp(this.currentGasOpacity, targetGasOp, 8.0, dt);
    const gasMat = this.forest.gasParticles.material as THREE.PointsMaterial;
    gasMat.opacity = this.currentGasOpacity;
    this.forest.gasParticles.visible = this.currentGasOpacity > 0.02;
    if (this.forest.gasParticles.visible) {
      const posAttr = this.forest.gasParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const vels = this.forest.gasVelocities;
      for (let i = 0; i < vels.length; i++) {
        let y = arr[i * 3 + 1] + vels[i] * particleDt;
        if (y > 0.05) {
          arr[i * 3] += (0.20 - arr[i * 3]) * particleDt * 0.95;
          arr[i * 3 + 2] += (0 - arr[i * 3 + 2]) * particleDt * 0.95;
        }
        if (y > 1.06) {
          y = -0.58;
          const angle = i * 2.39996 + this.elapsed;
          const r = (i % 7) * 0.045;
          arr[i * 3] = 0.2 + Math.cos(angle) * r;
          arr[i * 3 + 2] = 0.06 + Math.sin(angle) * r;
        }
        arr[i * 3 + 1] = y;
      }
      posAttr.needsUpdate = true;
    }

    // 6. Major Breakout Wildfire Flames, Sparks & Rolling Smoke
    const targetFire = scenario === 'major_fire' ? 1.0 : 0.0;
    this.currentFireIntensity = THREE.MathUtils.damp(this.currentFireIntensity, targetFire, 8.5, dt);
    const flicker = 0.84 + Math.sin(this.elapsed * 14.5) * 0.11 + Math.cos(this.elapsed * 9.3) * 0.05;
    this.forest.surfaceFireLight.intensity = this.currentFireIntensity * 6.8 * flicker;

    this.forest.flameSprites.forEach((sprite, idx) => {
      const base = this.forest.flameBaseData[idx];
      const mat = sprite.material as THREE.SpriteMaterial;
      if (this.currentFireIntensity > 0.02) {
        sprite.visible = true;
        const wave = Math.sin(this.elapsed * base.speed + base.phase);
        const wave2 = Math.cos(this.elapsed * (base.speed * 0.7) + base.phase * 1.4);
        mat.opacity = this.currentFireIntensity * (0.85 + wave * 0.12);
        sprite.position.set(
          base.x + wave2 * 0.045,
          0.44 * base.scale + wave * 0.08,
          base.z + wave * 0.035
        );
        sprite.scale.set(
          0.68 * base.scale * (0.94 + wave2 * 0.1),
          1.28 * base.scale * (0.92 + wave * 0.16),
          1
        );
      } else {
        sprite.visible = false;
        mat.opacity = 0;
      }
    });

    // Smoke plume (light wisp in peat_fire, dense rolling plume in major_fire)
    const smokeTargetOp = scenario === 'major_fire' ? 0.68 : scenario === 'peat_fire' ? 0.22 : 0.0;
    const smokeMat = this.forest.smokeParticles.material as THREE.PointsMaterial;
    smokeMat.opacity = THREE.MathUtils.damp(smokeMat.opacity, smokeTargetOp, 7.5, dt);
    this.forest.smokeParticles.visible = smokeMat.opacity > 0.015;
    if (this.forest.smokeParticles.visible) {
      const posAttr = this.forest.smokeParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const vels = this.forest.smokeVelocities;
      for (let i = 0; i < vels.length; i++) {
        let y = arr[i * 3 + 1] + vels[i] * particleDt * (scenario === 'major_fire' ? 1.2 : 0.55);
        arr[i * 3] += Math.sin(this.elapsed * 0.7 + i) * particleDt * 0.18;
        if (y > 4.2) {
          y = 0.22;
          arr[i * 3] = ((i * 37) % 100) / 100 * 1.6 - 0.8;
          arr[i * 3 + 2] = ((i * 53) % 100) / 100 * 1.6 - 0.8;
        }
        arr[i * 3 + 1] = y;
      }
      posAttr.needsUpdate = true;
    }

    // Flying sparks in major fire
    const sparkMat = this.forest.emberSparks.material as THREE.PointsMaterial;
    sparkMat.opacity = THREE.MathUtils.damp(sparkMat.opacity, this.currentFireIntensity * 0.95, 8.5, dt);
    this.forest.emberSparks.visible = sparkMat.opacity > 0.02;
    if (this.forest.emberSparks.visible) {
      const posAttr = this.forest.emberSparks.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const vels = this.forest.sparkVelocities;
      for (let i = 0; i < vels.length; i++) {
        let y = arr[i * 3 + 1] + vels[i] * particleDt * 1.35;
        arr[i * 3] += Math.cos(this.elapsed * 2.2 + i) * particleDt * 0.32;
        if (y > 3.6) {
          y = 0.08;
          arr[i * 3] = ((i * 29) % 100) / 100 * 1.8 - 0.9;
          arr[i * 3 + 2] = ((i * 61) % 100) / 100 * 1.8 - 0.9;
        }
        arr[i * 3 + 1] = y;
      }
      posAttr.needsUpdate = true;
    }

    // 7. Flood Water Rise, Live Subterranean Water Table (WTD) & Diving Bell Air Cushion
    const targetFloodY = scenario === 'flood' ? 0.28 : -0.18;
    this.currentFloodLevel = THREE.MathUtils.damp(this.currentFloodLevel, targetFloodY, 8.0, dt);
    this.forest.floodWaterMesh.position.y = this.currentFloodLevel + Math.sin(this.elapsed * 1.8) * 0.006;
    this.forest.floodWaterMesh.visible = this.currentFloodLevel > -0.02;

    // Live Water Table depth plane inside 1.50m geological cutaway (-32cm normal, -68cm peat_fire, -94cm major_fire)
    const targetWtdY =
      scenario === 'normal' ? -0.32 : scenario === 'peat_fire' ? -0.68 : scenario === 'major_fire' ? -0.94 : -0.02;
    this.currentWaterTableY = THREE.MathUtils.damp(this.currentWaterTableY, targetWtdY, 7.5, dt);
    this.forest.waterTablePlane.position.y = this.currentWaterTableY;
    this.forest.waterTablePlane.visible = scenario !== 'flood';
    const wtdHex = scenario === 'normal' ? 0x0ea5e9 : 0xb45309;
    this.tmpColorA.setHex(wtdHex);
    this.forest.waterTableMat.color.lerp(this.tmpColorA, atmoLerp);
    this.forest.waterTableMat.emissive.lerp(this.tmpColorA, atmoLerp);

    // 7b. JSN-SR04T 40kHz Ultrasonic Ping Rings descending toward live Water Table
    const travelSpan = Math.max(0.14, Math.min(0.68, Math.abs(this.currentWaterTableY + 0.17)));
    this.device.ultrasonicRings.forEach((ring, idx) => {
      const mat = ring.material as THREE.MeshBasicMaterial;
      const phase = (this.elapsed * 1.15 + idx / this.device.ultrasonicRings.length) % 1;
      ring.position.y = -0.025 - phase * travelSpan;
      const sc = 0.85 + phase * 1.9;
      ring.scale.set(sc, sc, 1);
      mat.opacity = scenario === 'flood' ? 0 : (1 - phase) * 0.62;
      ring.visible = mat.opacity > 0.02;
    });

    // 7c. ePTFE Anti-Condensation Micro-Heater subtle thermal pulse & Diving Bell Air Cushion
    this.device.microHeaterMat.emissiveIntensity =
      scenario === 'peat_fire' || scenario === 'major_fire'
        ? 0.95 + Math.sin(this.elapsed * 5.0) * 0.25
        : 0.35 + Math.sin(this.elapsed * 2.4) * 0.15;

    const bubbleMat = this.device.divingBellBubble.material as THREE.MeshStandardMaterial;
    const targetBubbleOp = scenario === 'flood' ? 0.65 : 0.0;
    bubbleMat.opacity = THREE.MathUtils.damp(bubbleMat.opacity, targetBubbleOp, 8.5, dt);
    this.device.divingBellBubble.visible = bubbleMat.opacity > 0.02;

    // 8. LoRa 15km Expanding Radio Signal Rings & Status LED
    const ringRate = scenario === 'major_fire' ? 1.55 : scenario === 'peat_fire' ? 1.05 : 0.35;
    const ringColor =
      scenario === 'major_fire'
        ? 0xef4444
        : scenario === 'peat_fire'
        ? 0xf97316
        : scenario === 'flood'
        ? 0x38bdf8
        : 0x22c55e;
    const ringMaxOp = scenario === 'major_fire' ? 0.85 : scenario === 'peat_fire' ? 0.72 : 0.34;

    this.device.loraRings.forEach((ring, idx) => {
      const mat = ring.material as THREE.MeshBasicMaterial;
      const phase = (this.elapsed * ringRate + idx / this.device.loraRings.length) % 1;
      const sc = 1 + phase * 11;
      ring.scale.set(sc, sc, 1);
      mat.color.setHex(ringColor);
      mat.opacity = (1 - phase) * ringMaxOp;
    });

    this.device.statusLedMat.color.setHex(ringColor);
    this.device.statusLedMat.emissive.setHex(ringColor);
  }

  private updateCameraAndNavigation(dt: number): void {
    if (this.state.interactionMode === 'fpv') {
      const moveSpeed = 2.4 * dt;
      const forwardX = Math.sin(this.fpvYaw);
      const forwardZ = Math.cos(this.fpvYaw);
      const rightX = -forwardZ;
      const rightZ = forwardX;

      let moved = false;
      if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) {
        this.fpvPos.x += forwardX * moveSpeed;
        this.fpvPos.z += forwardZ * moveSpeed;
        moved = true;
      }
      if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) {
        this.fpvPos.x -= forwardX * moveSpeed;
        this.fpvPos.z -= forwardZ * moveSpeed;
        moved = true;
      }
      if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) {
        this.fpvPos.x += rightX * moveSpeed;
        this.fpvPos.z += rightZ * moveSpeed;
        moved = true;
      }
      if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) {
        this.fpvPos.x -= rightX * moveSpeed;
        this.fpvPos.z -= rightZ * moveSpeed;
        moved = true;
      }
      if (this.keysPressed.has('KeyE')) {
        this.fpvPos.y = Math.min(2.6, this.fpvPos.y + 1.4 * dt);
        moved = true;
      }
      if (this.keysPressed.has('KeyQ')) {
        this.fpvPos.y = Math.max(0.35, this.fpvPos.y - 1.4 * dt);
        moved = true;
      }

      if (moved) {
        // Keep walker within forest clearing bounds
        const r = Math.hypot(this.fpvPos.x, this.fpvPos.z);
        if (r > 9.5) {
          this.fpvPos.x = (this.fpvPos.x / r) * 9.5;
          this.fpvPos.z = (this.fpvPos.z / r) * 9.5;
        }
        this.applyFpvOrientation();
      }
      return;
    }

    if (this.camGlideActive) {
      const glideLambda = 9.2;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.camGoalPos.x, glideLambda, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.camGoalPos.y, glideLambda, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.camGoalPos.z, glideLambda, dt);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.camGoalTarget.x, glideLambda, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.camGoalTarget.y, glideLambda, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.camGoalTarget.z, glideLambda, dt);

      if (
        this.camera.position.distanceTo(this.camGoalPos) < 0.012 &&
        this.controls.target.distanceTo(this.camGoalTarget) < 0.012
      ) {
        this.camGlideActive = false;
      }
    }

    this.controls.update();
  }

  private renderFrame(): void {
    const now = performance.now();
    const rawDt = this.lastFrameTimeMs > 0 ? (now - this.lastFrameTimeMs) / 1000 : 0.016;
    this.lastFrameTimeMs = now;
    const dt = Math.min(0.22, Math.max(0.004, rawDt));
    this.elapsed += Math.min(0.08, dt);

    this.updateCameraAndNavigation(dt);
    this.updateModuleKinematics(dt);
    this.updateScenarioAndParticles(dt);

    if (this.state.interactionMode === 'vr_stereo' && !this.renderer.xr.isPresenting) {
      this.renderStereoscopicVR();
    } else {
      this.renderer.setScissorTest(false);
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      this.renderer.setViewport(0, 0, w, h);
      this.renderer.render(this.scene, this.camera);
    }
  }

  private renderStereoscopicVR(): void {
    const w = Math.max(2, this.container.clientWidth);
    const h = Math.max(2, this.container.clientHeight);
    const halfW = Math.floor(w / 2);
    const ipdHalf = 0.032; // Standard 64mm interpupillary distance

    // Compute camera right vector
    this.camera.getWorldDirection(this.tmpVecA);
    this.tmpRight.crossVectors(this.tmpVecA, this.tmpUp).normalize();

    const lookTarget = this.tmpVecB
      .copy(this.camera.position)
      .addScaledVector(this.tmpVecA, 2.2);

    this.stereoLeftCam.position.copy(this.camera.position).addScaledVector(this.tmpRight, -ipdHalf);
    this.stereoLeftCam.lookAt(lookTarget);

    this.stereoRightCam.position.copy(this.camera.position).addScaledVector(this.tmpRight, ipdHalf);
    this.stereoRightCam.lookAt(lookTarget);

    this.renderer.setScissorTest(true);

    // Left Eye
    this.renderer.setViewport(0, 0, halfW, h);
    this.renderer.setScissor(0, 0, halfW, h);
    this.renderer.render(this.scene, this.stereoLeftCam);

    // Right Eye
    this.renderer.setViewport(halfW, 0, w - halfW, h);
    this.renderer.setScissor(halfW, 0, w - halfW, h);
    this.renderer.render(this.scene, this.stereoRightCam);

    this.renderer.setScissorTest(false);
  }

  /** Paced frame scheduler for SwiftShader / software WebGL so Chromium main thread stays responsive */
  private afterDraw(fn: () => void): void {
    const scheduleNext = () => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(fn);
    };
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        if (sync && gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) {
          this.timerId = window.setTimeout(poll, 4);
        } else {
          if (sync) gl.deleteSync(sync);
          this.timerId = window.setTimeout(scheduleNext, 80);
        }
      };
      this.timerId = window.setTimeout(poll, 1);
    } else {
      this.timerId = window.setTimeout(scheduleNext, 80);
    }
  }

  private startLoop(): void {
    this.lastFrameTimeMs = performance.now();

    if (this.isSoftwareGl) {
      const tickSw = () => {
        if (this.disposed) return;
        this.renderFrame();
        this.afterDraw(tickSw);
      };
      this.rafId = requestAnimationFrame(tickSw);
    } else {
      this.renderer.setAnimationLoop(() => {
        if (this.disposed) return;
        this.renderFrame();
      });
    }
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this.timerId) clearTimeout(this.timerId);
    if (this.renderer) {
      this.renderer.setAnimationLoop(null);
    }

    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    if (this.renderer?.domElement) {
      const dom = this.renderer.domElement;
      dom.removeEventListener('pointerdown', this.boundPointerDown);
      dom.removeEventListener('pointermove', this.boundPointerMove);
      dom.removeEventListener('pointerup', this.boundPointerUp);
      dom.removeEventListener('pointerleave', this.boundPointerLeave);
      dom.removeEventListener('webglcontextlost', this.boundContextLost);
      if (dom.parentElement === this.container) {
        this.container.removeChild(dom);
      }
    }

    this.controls?.dispose();
    this.envRT?.dispose();
    this.pmremGenerator?.dispose();

    const disposeBundle = (d?: {
      geometries: THREE.BufferGeometry[];
      materials: THREE.Material[];
      textures: THREE.Texture[];
    }) => {
      if (!d) return;
      d.geometries.forEach((g) => g.dispose());
      d.materials.forEach((m) => m.dispose());
      d.textures.forEach((t) => t.dispose());
    };
    disposeBundle(this.device?.disposables);
    disposeBundle(this.forest?.disposables);

    this.renderer?.dispose();
  }
}
