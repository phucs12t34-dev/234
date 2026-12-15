import * as THREE from 'three';
import { ModuleId } from './simulationModel';
import {
  createCapacitiveMoistureTexture,
  createDepthCollarTexture,
  createEnclosureFaceplateTexture,
  createEptfeMembraneTexture,
  createKnurledBumpTexture,
  createMe3CoLabelTexture,
  createPcbTexture,
  createPolymerMicroGrainTexture,
  createScd41BreakoutTexture,
  createSinteredMeshTexture,
  createSolarPanelTexture,
  createTypeKConnectorTexture,
  createUltrasonicFaceTexture,
} from './proceduralAssets';

export interface EmberRootAssembly {
  root: THREE.Group;
  modules: Record<ModuleId, THREE.Group>;
  interactables: THREE.Object3D[];
  componentGroups: Map<string, THREE.Object3D[]>;
  loraRings: THREE.Mesh[];
  ultrasonicRings: THREE.Mesh[];
  divingBellBubble: THREE.Mesh;
  microHeaterMat: THREE.MeshStandardMaterial;
  statusLedMat: THREE.MeshStandardMaterial;
  typeKTipMat: THREE.MeshStandardMaterial;
  guideLines: THREE.LineSegments;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

/** Build a precision-threaded pipe coupler profile via LatheGeometry */
function createThreadedCouplerGeometry(outerR: number, height: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const halfH = height / 2;
  pts.push(new THREE.Vector2(outerR * 0.72, -halfH));
  pts.push(new THREE.Vector2(outerR * 0.94, -halfH));
  pts.push(new THREE.Vector2(outerR, -halfH + 0.005));

  // Fine machined thread ribs + 2 O-ring grooves
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = -halfH + 0.006 + t * (height - 0.012);
    const isGroove = i === 3 || i === 11;
    const r = isGroove ? outerR * 0.87 : outerR + (i % 2 === 0 ? 0.0025 : -0.0012);
    pts.push(new THREE.Vector2(r, y));
  }

  pts.push(new THREE.Vector2(outerR, halfH - 0.005));
  pts.push(new THREE.Vector2(outerR * 0.94, halfH));
  pts.push(new THREE.Vector2(outerR * 0.72, halfH));
  return new THREE.LatheGeometry(pts, 28);
}

/** Build the helical coiled internal cable inside the modular pole */
function createCoiledCableGeometry(
  yStart: number,
  yEnd: number,
  coilRadius: number,
  turns: number
): THREE.TubeGeometry {
  const points: THREE.Vector3[] = [];
  const samples = turns * 14;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const angle = t * turns * Math.PI * 2;
    const y = yStart + t * (yEnd - yStart);
    points.push(new THREE.Vector3(Math.cos(angle) * coilRadius, y, Math.sin(angle) * coilRadius));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, samples, 0.0032, 8, false);
}

/** Build ribbed ground penetrating cone tip via LatheGeometry */
function createPenetratingTipGeometry(baseR: number, length: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.002, -length),
    new THREE.Vector2(baseR * 0.42, -length * 0.55),
    new THREE.Vector2(baseR * 0.85, -length * 0.2),
    new THREE.Vector2(baseR * 1.06, -length * 0.06),
    new THREE.Vector2(baseR * 1.06, 0),
    new THREE.Vector2(baseR * 0.82, 0),
  ];
  return new THREE.LatheGeometry(pts, 24);
}

/** Machined 304 stainless steel DS18B20 thermal probe capsule with 3 heat-exchange fin grooves & rounded tip */
function createDs18b20CapsuleGeometry(length: number, radius: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0005, 0), // rounded sensing nose
    new THREE.Vector2(radius * 0.72, length * 0.03),
    new THREE.Vector2(radius, length * 0.08),
    new THREE.Vector2(radius, length * 0.24),
    // Thermal contact fin groove 1
    new THREE.Vector2(radius * 0.82, length * 0.27),
    new THREE.Vector2(radius * 1.12, length * 0.31),
    new THREE.Vector2(radius * 1.12, length * 0.36),
    new THREE.Vector2(radius * 0.82, length * 0.40),
    // Thermal contact fin groove 2
    new THREE.Vector2(radius * 1.12, length * 0.44),
    new THREE.Vector2(radius * 1.12, length * 0.49),
    new THREE.Vector2(radius * 0.82, length * 0.53),
    // Thermal contact fin groove 3
    new THREE.Vector2(radius * 1.12, length * 0.57),
    new THREE.Vector2(radius * 1.12, length * 0.62),
    new THREE.Vector2(radius * 0.94, length * 0.66),
    // Crimped rear barrel sleeve
    new THREE.Vector2(radius * 0.94, length * 0.92),
    new THREE.Vector2(radius * 1.08, length * 0.96),
    new THREE.Vector2(radius * 1.08, length),
    new THREE.Vector2(0.001, length),
  ];
  return new THREE.LatheGeometry(pts, 20);
}

export function buildEmberRootDevice(anisotropy: number, isSoftwareGl: boolean): EmberRootAssembly {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const interactables: THREE.Object3D[] = [];
  const componentGroups = new Map<string, THREE.Object3D[]>();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const tagComponent = (obj: THREE.Object3D, componentId: string, moduleId: ModuleId) => {
    obj.userData.componentId = componentId;
    obj.userData.moduleId = moduleId;
    const list = componentGroups.get(componentId) ?? [];
    list.push(obj);
    componentGroups.set(componentId, list);
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.userData.componentId = componentId;
        child.userData.moduleId = moduleId;
        interactables.push(child);
      }
    });
  };

  // --- Shared Textures ---
  const solarTex = trackTex(createSolarPanelTexture(anisotropy));
  const pcbTex = trackTex(createPcbTexture(anisotropy));
  const knurledBump = trackTex(createKnurledBumpTexture(anisotropy));
  const polymerBump = trackTex(createPolymerMicroGrainTexture(anisotropy));

  // --- Calibrated PBR Materials (varied roughness >= 0.25 across adjacent parts) ---
  const absHousingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc5d0dc,
      roughness: 0.44,
      metalness: 0.12,
      bumpMap: polymerBump,
      bumpScale: 0.0018,
    })
  );
  const darkPolymerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.58,
      metalness: 0.16,
      bumpMap: polymerBump,
      bumpScale: 0.0022,
    })
  );
  const polycarbLidMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd8eef8,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: isSoftwareGl ? 0.36 : 0.42,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      depthWrite: false,
    })
  );
  const upvcPipeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6f7f90,
      roughness: 0.56,
      metalness: 0.12,
    })
  );
  const couplerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2b3645,
      roughness: 0.48,
      metalness: 0.24,
    })
  );
  const oRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f1318,
      roughness: 0.85,
      metalness: 0.02,
    })
  );
  const stainlessMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd5dce3,
      roughness: 0.22,
      metalness: 0.92,
      bumpMap: knurledBump,
      bumpScale: 0.002,
    })
  );
  const polishedSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6ecf2,
      roughness: 0.18,
      metalness: 0.94,
    })
  );
  const goldPinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4c542,
      roughness: 0.22,
      metalness: 0.96,
    })
  );
  const discOrangeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc84b18,
      roughness: 0.52,
      metalness: 0.1,
    })
  );
  const solarFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: solarTex,
      roughness: 0.16,
      metalness: 0.38,
    })
  );
  const pcbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pcbTex,
      roughness: 0.38,
      metalness: 0.25,
    })
  );
  const eptfeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  const batteryBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d6fb8,
      roughness: 0.28,
      metalness: 0.35,
    })
  );
  const copperCoilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.35,
      metalness: 0.78,
    })
  );
  const statusLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    })
  );
  const typeKTipMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb45309,
      emissive: 0x000000,
      emissiveIntensity: 0.0,
      roughness: 0.3,
      metalness: 0.85,
    })
  );
  const scd41PcbTex = trackTex(createScd41BreakoutTexture(anisotropy));
  const me3CoLabelTex = trackTex(createMe3CoLabelTexture(anisotropy));
  const sinteredMeshTex = trackTex(createSinteredMeshTexture(anisotropy));
  const eptfeTex = trackTex(createEptfeMembraneTexture(anisotropy));
  const capMoistTex = trackTex(createCapacitiveMoistureTexture(anisotropy));
  const typeKConnTex = trackTex(createTypeKConnectorTexture(anisotropy));
  const ultrasonicFaceTex = trackTex(createUltrasonicFaceTexture(anisotropy));

  const scd41PcbMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: scd41PcbTex,
      roughness: 0.36,
      metalness: 0.2,
    })
  );
  const me3CoWrapMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: me3CoLabelTex,
      roughness: 0.42,
      metalness: 0.08,
    })
  );
  const sinteredMeshMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: sinteredMeshTex,
      roughness: 0.36,
      metalness: 0.78,
    })
  );
  const eptfeDetailMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: eptfeTex,
      roughness: 0.9,
      metalness: 0.0,
    })
  );
  const bellGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6f6ff,
      roughness: 0.08,
      metalness: 0.04,
      transparent: true,
      opacity: isSoftwareGl ? 0.22 : 0.26,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const microHeaterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0xf97316,
      emissiveIntensity: 0.25,
      roughness: 0.28,
      metalness: 0.86,
    })
  );
  const moistureBladeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161b22,
      roughness: 0.32,
      metalness: 0.28,
    })
  );
  const moistureFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: capMoistTex,
      roughness: 0.26,
      metalness: 0.26,
    })
  );
  const typeKConnMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: typeKConnTex,
      roughness: 0.42,
      metalness: 0.08,
    })
  );
  const yellowAnsiMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.44,
      metalness: 0.06,
    })
  );
  const ultrasonicFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: ultrasonicFaceTex,
      roughness: 0.24,
      metalness: 0.85,
    })
  );
  const ceramicWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.32,
      metalness: 0.04,
    })
  );
  const wireRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 }));
  const wireSkyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.55 }));
  const wireYellowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 }));
  const afeGreenMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0d5c3e, roughness: 0.38, metalness: 0.2 }));
  const clearEpoxyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.08,
      metalness: 0.02,
      transparent: true,
      opacity: 0.44,
      clearcoat: 1.0,
      depthWrite: false,
    })
  );

  const root = new THREE.Group();
  root.name = 'EmberRootDeviceV21';

  // =========================================================================
  // MODULE 1: LID, SOLAR PANEL (15 deg) & LORA 5 dBi ANTENNA (`lid_solar`)
  // =========================================================================
  const modLidSolar = new THREE.Group();
  modLidSolar.name = 'mod_lid_solar';

  // Translucent polycarbonate inspection lid frame
  const lidShape = createRoundedRectShape(0.28, 0.21, 0.022);
  const lidGeo = trackGeo(
    new THREE.ExtrudeGeometry(lidShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 3,
    })
  );
  lidGeo.rotateX(Math.PI / 2);
  const lidMesh = new THREE.Mesh(lidGeo, polycarbLidMat);
  lidMesh.position.set(0, 1.132, 0);
  lidMesh.renderOrder = 4;
  modLidSolar.add(lidMesh);

  // Perimeter rim flange & silicone gasket around lid
  const rimOuter = createRoundedRectShape(0.292, 0.222, 0.024);
  const rimHole = createRoundedRectShape(0.242, 0.172, 0.014);
  rimOuter.holes.push(rimHole);
  const rimGeo = trackGeo(
    new THREE.ExtrudeGeometry(rimOuter, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    })
  );
  rimGeo.rotateX(Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimGeo, absHousingMat);
  rimMesh.position.set(0, 1.124, 0);
  rimMesh.castShadow = true;
  modLidSolar.add(rimMesh);

  // 4 stainless corner hex bolts
  const boltGeo = trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.014, 6));
  const boltCoords: [number, number][] = [
    [-0.125, -0.09],
    [0.125, -0.09],
    [-0.125, 0.09],
    [0.125, 0.09],
  ];
  boltCoords.forEach(([bx, bz]) => {
    const bolt = new THREE.Mesh(boltGeo, polishedSteelMat);
    bolt.position.set(bx, 1.132, bz);
    modLidSolar.add(bolt);
  });

  // Solar panel assembly (tilted 15 degrees on twin aluminum brackets)
  const solarGroup = new THREE.Group();
  solarGroup.position.set(0.015, 1.185, 0);
  solarGroup.rotation.x = 0.26; // 15° tilt

  const bracketGeo = trackGeo(new THREE.BoxGeometry(0.014, 0.055, 0.022));
  [-0.085, 0.085].forEach((bx) => {
    const b = new THREE.Mesh(bracketGeo, darkPolymerMat);
    b.position.set(bx, -0.032, 0);
    solarGroup.add(b);
  });

  const solarFrameGeo = trackGeo(new THREE.BoxGeometry(0.245, 0.014, 0.178));
  const solarFrame = new THREE.Mesh(solarFrameGeo, darkPolymerMat);
  solarFrame.castShadow = true;
  solarGroup.add(solarFrame);

  const solarPlateGeo = trackGeo(new THREE.PlaneGeometry(0.232, 0.166));
  const solarPlate = new THREE.Mesh(solarPlateGeo, solarFaceMat);
  solarPlate.rotation.x = -Math.PI / 2;
  solarPlate.position.y = 0.008;
  solarGroup.add(solarPlate);

  tagComponent(solarGroup, 'solar_power', 'lid_solar');
  modLidSolar.add(solarGroup);

  // LoRa SMA Bulkhead & 5 dBi articulated antenna
  const loraGroup = new THREE.Group();
  const smaNutGeo = trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.018, 6));
  const smaNut = new THREE.Mesh(smaNutGeo, goldPinMat);
  smaNut.position.set(-0.115, 1.14, -0.055);
  loraGroup.add(smaNut);

  const smaKnuckleGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.012, 0.036, 16));
  const smaKnuckle = new THREE.Mesh(smaKnuckleGeo, darkPolymerMat);
  smaKnuckle.position.set(-0.115, 1.17, -0.055);
  loraGroup.add(smaKnuckle);

  const antennaShaftGeo = trackGeo(new THREE.CylinderGeometry(0.0065, 0.0095, 0.36, 16));
  const antennaShaft = new THREE.Mesh(antennaShaftGeo, darkPolymerMat);
  antennaShaft.position.set(-0.115, 1.36, -0.055);
  antennaShaft.castShadow = true;
  loraGroup.add(antennaShaft);

  const antennaCapGeo = trackGeo(new THREE.SphereGeometry(0.007, 12, 12));
  const antennaCap = new THREE.Mesh(antennaCapGeo, discOrangeMat);
  antennaCap.position.set(-0.115, 1.54, -0.055);
  loraGroup.add(antennaCap);

  // Animated LoRa 15km radio pulse rings
  const loraRings: THREE.Mesh[] = [];
  const ringGeo = trackGeo(new THREE.RingGeometry(0.035, 0.052, 32));
  for (let i = 0; i < 3; i++) {
    const rMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const ring = new THREE.Mesh(ringGeo, rMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(-0.115, 1.51, -0.055);
    loraGroup.add(ring);
    loraRings.push(ring);
  }

  tagComponent(loraGroup, 'lora_module', 'lid_solar');
  modLidSolar.add(loraGroup);

  // =========================================================================
  // MODULE 2: HEAD ENCLOSURE IP67, INTERNAL PCB & DIVING BELL (`head_pcb`)
  // =========================================================================
  const modHeadPcb = new THREE.Group();
  modHeadPcb.name = 'mod_head_pcb';

  // Hollow industrial ABS enclosure base (outer wall + cavity so PCB sits inside!)
  const shellGroup = new THREE.Group();
  const basePlateShape = createRoundedRectShape(0.285, 0.215, 0.022);
  const basePlateGeo = trackGeo(
    new THREE.ExtrudeGeometry(basePlateShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    })
  );
  basePlateGeo.rotateX(Math.PI / 2);
  const basePlate = new THREE.Mesh(basePlateGeo, absHousingMat);
  basePlate.position.set(0, 0.975, 0);
  basePlate.castShadow = true;
  basePlate.receiveShadow = true;
  shellGroup.add(basePlate);

  const wallOuter = createRoundedRectShape(0.285, 0.215, 0.022);
  const wallHole = createRoundedRectShape(0.252, 0.182, 0.014);
  wallOuter.holes.push(wallHole);
  const wallGeo = trackGeo(
    new THREE.ExtrudeGeometry(wallOuter, {
      depth: 0.132,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    })
  );
  wallGeo.rotateX(Math.PI / 2);
  const wallMesh = new THREE.Mesh(wallGeo, absHousingMat);
  wallMesh.position.set(0, 1.106, 0);
  wallMesh.castShadow = true;
  shellGroup.add(wallMesh);

  // Black waterproof silicone gasket on top lip of enclosure
  const gasketOuter = createRoundedRectShape(0.273, 0.203, 0.018);
  const gasketInner = createRoundedRectShape(0.261, 0.191, 0.014);
  gasketOuter.holes.push(gasketInner);
  const gasketShapeGeo = trackGeo(new THREE.ExtrudeGeometry(gasketOuter, { depth: 0.005, bevelEnabled: false }));
  gasketShapeGeo.rotateX(Math.PI / 2);
  const gasketMesh = new THREE.Mesh(gasketShapeGeo, oRingMat);
  gasketMesh.position.set(0, 1.112, 0);
  shellGroup.add(gasketMesh);

  // Crisp industrial front nameplate decal + dark polymer corner clamping ribs
  const faceplateTex = trackTex(createEnclosureFaceplateTexture(anisotropy));
  const faceplateMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: faceplateTex,
      roughness: 0.38,
      metalness: 0.18,
    })
  );
  const faceplate = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.185, 0.092)), faceplateMat);
  faceplate.position.set(-0.015, 1.038, 0.1115);
  shellGroup.add(faceplate);

  // Twin side locking latches & vertical reinforcement ribs
  const latchGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.068, 0.018));
  [-0.095, 0.095].forEach((lx) => {
    const latch = new THREE.Mesh(latchGeo, darkPolymerMat);
    latch.position.set(lx, 1.09, -0.108);
    shellGroup.add(latch);
  });
  [-0.143, 0.143].forEach((sx) => {
    const sideLatch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, 0.072, 0.044)), darkPolymerMat);
    sideLatch.position.set(sx, 1.055, 0.02);
    shellGroup.add(sideLatch);
  });

  // Lower hub adapter collar (connects enclosure to riser pole)
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.028, 0.055, 24));
  const hubMesh = new THREE.Mesh(hubGeo, couplerMat);
  hubMesh.position.set(0, 0.93, 0);
  shellGroup.add(hubMesh);

  // External status LED bezel on front wall
  const ledBezel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.006, 14)), darkPolymerMat);
  ledBezel.rotation.x = Math.PI / 2;
  ledBezel.position.set(0.102, 1.055, 0.11);
  shellGroup.add(ledBezel);

  const ledMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.01, 12)), statusLedMat);
  ledMesh.rotation.x = Math.PI / 2;
  ledMesh.position.set(0.102, 1.055, 0.112);
  shellGroup.add(ledMesh);

  tagComponent(shellGroup, 'enclosure_shell', 'head_pcb');
  modHeadPcb.add(shellGroup);

  // --- INTERNAL CONTROL BOARD (PCB + ESP32 + LoRa + Battery Pack + TP4056) ---
  const pcbGroup = new THREE.Group();
  pcbGroup.position.set(0, 1.056, 0);

  const pcbBoardGeo = trackGeo(new THREE.BoxGeometry(0.236, 0.008, 0.168));
  const pcbBoard = new THREE.Mesh(pcbBoardGeo, pcbMat);
  pcbGroup.add(pcbBoard);

  // 4 brass PCB standoffs anchoring the mainboard to the enclosure floor
  const standoffGeo = trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.075, 8));
  [
    [-0.105, -0.072],
    [0.105, -0.072],
    [-0.105, 0.072],
    [0.105, 0.072],
  ].forEach(([sx, sz]) => {
    const post = new THREE.Mesh(standoffGeo, goldPinMat);
    post.position.set(sx, -0.04, sz);
    pcbGroup.add(post);
  });

  // ESP32-WROOM-32U RF Metallic Shield Can + PCB substrate
  const espSubstrate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.006, 0.048)), darkPolymerMat);
  espSubstrate.position.set(-0.065, 0.007, -0.042);
  pcbGroup.add(espSubstrate);

  const espCan = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.052, 0.014, 0.042)), polishedSteelMat);
  espCan.position.set(-0.071, 0.016, -0.042);
  pcbGroup.add(espCan);

  // Tiny gold U.FL coaxial connector & pigtail wire to SMA bulkhead
  const uflGeo = trackGeo(new THREE.CylinderGeometry(0.004, 0.004, 0.006, 10));
  const ufl = new THREE.Mesh(uflGeo, goldPinMat);
  ufl.position.set(-0.036, 0.012, -0.042);
  pcbGroup.add(ufl);

  const coaxCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.036, 0.014, -0.042),
    new THREE.Vector3(-0.055, 0.036, -0.052),
    new THREE.Vector3(-0.105, 0.072, -0.055),
  ]);
  const coaxTube = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(coaxCurve, 18, 0.0022, 6, false)), oRingMat);
  pcbGroup.add(coaxTube);

  // SX1278 LoRa RF Module
  const loraChip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.042, 0.012, 0.042)), polishedSteelMat);
  loraChip.position.set(0.012, 0.012, -0.044);
  pcbGroup.add(loraChip);

  const crystalOsc = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.012, 0.007, 0.008)), goldPinMat);
  crystalOsc.position.set(0.012, 0.019, -0.034);
  pcbGroup.add(crystalOsc);

  // Dual 18650 Battery Pack (2 blue lithium cells in black dual cradle)
  const cradle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.105, 0.022, 0.068)), darkPolymerMat);
  cradle.position.set(-0.048, 0.015, 0.038);
  pcbGroup.add(cradle);

  const cellGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.095, 18));
  cellGeo.rotateZ(Math.PI / 2);
  [-0.016, 0.016].forEach((cz) => {
    const cell = new THREE.Mesh(cellGeo, batteryBlueMat);
    cell.position.set(-0.048, 0.022, 0.038 + cz);
    pcbGroup.add(cell);
    // Positive metallic cap
    const cap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.005, 12)), polishedSteelMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.set(0.001, 0.022, 0.038 + cz);
    pcbGroup.add(cap);
  });

  // TP4056 Solar Charge Controller + AO3401 MOSFETs + HT7333 LDO
  const tpBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.044, 0.011, 0.032)), batteryBlueMat);
  tpBoard.position.set(0.045, 0.01, 0.038);
  pcbGroup.add(tpBoard);

  // Power MOSFETs & JST-XH white headers
  const mosfetGeo = trackGeo(new THREE.BoxGeometry(0.014, 0.008, 0.012));
  [0.02, 0.055].forEach((mz) => {
    const m = new THREE.Mesh(mosfetGeo, oRingMat);
    m.position.set(0.085, 0.009, mz);
    pcbGroup.add(m);
  });
  const jstHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 0.014, 0.032)), eptfeMat);
  jstHeader.position.set(0.095, 0.011, -0.015);
  pcbGroup.add(jstHeader);

  tagComponent(pcbGroup, 'pcb_esp32', 'head_pcb');
  modHeadPcb.add(pcbGroup);

  // --- GAS CHAMBER: ULTRA-DETAILED DIVING BELL + SENSIRION SCD41 + WINSEN ME3-CO + ePTFE + MICRO-HEATER ---
  const gasGroup = new THREE.Group();
  gasGroup.position.set(0.185, 1.005, 0);

  // Threaded stainless steel manifold bridge + PG9 waterproof cable gland connecting enclosure to Diving Bell
  const bridgeGeo = trackGeo(new THREE.CylinderGeometry(0.019, 0.019, 0.082, 20));
  bridgeGeo.rotateZ(Math.PI / 2);
  const bridgeMesh = new THREE.Mesh(bridgeGeo, couplerMat);
  bridgeMesh.position.set(-0.042, 0.036, 0);
  gasGroup.add(bridgeMesh);

  // Hexagonal PG9 gland locknuts on both ends of bridge
  const glandNutGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 6));
  glandNutGeo.rotateZ(Math.PI / 2);
  [-0.068, -0.018].forEach((gx) => {
    const nut = new THREE.Mesh(glandNutGeo, polishedSteelMat);
    nut.position.set(gx, 0.036, 0);
    gasGroup.add(nut);
  });

  // Stepped machined anodized aluminum/ABS Diving Bell top cap + 4 M3 stainless socket screws
  const bellTopCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.062, 0.065, 0.02, 32)), darkPolymerMat);
  bellTopCap.position.set(0.022, 0.062, 0);
  bellTopCap.castShadow = true;
  gasGroup.add(bellTopCap);

  const bellTopStep = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.046, 0.052, 0.012, 28)), couplerMat);
  bellTopStep.position.set(0.022, 0.076, 0);
  gasGroup.add(bellTopStep);

  const m3ScrewGeo = trackGeo(new THREE.CylinderGeometry(0.0036, 0.0036, 0.008, 6));
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const screw = new THREE.Mesh(m3ScrewGeo, polishedSteelMat);
    screw.position.set(0.022 + Math.cos(ang) * 0.054, 0.074, Math.sin(ang) * 0.054);
    gasGroup.add(screw);
  }

  // Top Viton O-ring seal under cap lip
  const bellTopORing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.059, 0.0032, 10, 32)), oRingMat);
  bellTopORing.rotation.x = Math.PI / 2;
  bellTopORing.position.set(0.022, 0.051, 0);
  gasGroup.add(bellTopORing);

  // Crystal-clear Polycarbonate Diving Bell cylinder skirt + flared bottom hydrostatic intake lip
  const bellSkirt = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.058, 0.062, 0.128, 32, 1, true)),
    bellGlassMat
  );
  bellSkirt.position.set(0.022, -0.014, 0);
  bellSkirt.renderOrder = 4;
  gasGroup.add(bellSkirt);

  const bellBottomLip = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.061, 0.0042, 10, 32)), couplerMat);
  bellBottomLip.rotation.x = Math.PI / 2;
  bellBottomLip.position.set(0.022, -0.077, 0);
  gasGroup.add(bellBottomLip);

  // --- INTERNAL SENSOR 1: SENSIRION SCD41 PHOTOACOUSTIC CO2 / TEMP / RH MODULE ---
  const scdGroup = new THREE.Group();
  scdGroup.position.set(-0.002, 0.018, 0.022);
  scdGroup.rotation.set(0.14, 0.28, 0);

  // Purple breakout PCB with silkscreen & 4 gold I2C pads
  const scdBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.0035, 0.032)), scd41PcbMat);
  scdGroup.add(scdBoard);

  // Twin brass M2 mounting posts suspending the SCD41 board from bell ceiling
  const scdPostGeo = trackGeo(new THREE.CylinderGeometry(0.0022, 0.0022, 0.032, 8));
  [
    [-0.012, -0.012],
    [0.012, -0.012],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(scdPostGeo, goldPinMat);
    post.position.set(px, 0.017, pz);
    scdGroup.add(post);
  });

  // Authentic Sensirion SCD41 SMD gold-shield photoacoustic optical-acoustic cavity package
  const scdChipBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.01, 0.018)), goldPinMat);
  scdChipBody.position.set(0, -0.0068, -0.002);
  scdGroup.add(scdChipBody);

  // Circular black micro-perforated photoacoustic gas diffusion port on SCD41 sensing face
  const scdAcousticPort = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0048, 0.0048, 0.0018, 16)), sinteredMeshMat);
  scdAcousticPort.position.set(0, -0.0122, -0.002);
  scdGroup.add(scdAcousticPort);

  // Tiny SMD decoupling capacitors & pull-up resistors beside SCD41 chip
  const smdCapGeo = trackGeo(new THREE.BoxGeometry(0.0032, 0.002, 0.0018));
  [-0.012, 0.012].forEach((cx) => {
    const cap = new THREE.Mesh(smdCapGeo, ceramicWhiteMat);
    cap.position.set(cx, -0.0026, -0.004);
    scdGroup.add(cap);
  });

  // 4 Color-coded I2C jumper leads (GND black, 3V3 red, SDA sky, SCL yellow) routing cleanly to bridge
  const i2cMats = [oRingMat, wireRedMat, wireSkyMat, wireYellowMat];
  i2cMats.forEach((wMat, idx) => {
    const wx = -0.009 + idx * 0.006;
    const wireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(wx, 0.002, 0.012),
      new THREE.Vector3(wx - 0.006, 0.022, 0.014),
      new THREE.Vector3(-0.028, 0.016, 0.016),
    ]);
    const wire = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(wireCurve, 10, 0.0012, 6, false)), wMat);
    scdGroup.add(wire);
  });
  gasGroup.add(scdGroup);

  // --- INTERNAL SENSOR 2: WINSEN ME3-CO INDUSTRIAL ELECTROCHEMICAL CO SENSOR ---
  const coGroup = new THREE.Group();
  coGroup.position.set(0.044, 0.016, -0.014);

  // Circular green Analog Front-End (AFE) signal conditioning PCB above the ME3-CO cell
  const afePcb = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.021, 0.021, 0.0032, 24)), afeGreenMat);
  afePcb.position.y = 0.024;
  coGroup.add(afePcb);

  // Precision SMD op-amp chip on AFE PCB
  const opAmp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.009, 0.0032, 0.009)), oRingMat);
  opAmp.position.set(0.004, 0.027, 0);
  coGroup.add(opAmp);

  // 3 Gold-plated electrode pins (W / R / C) bridging AFE PCB into ME3-CO cell top
  for (let p = 0; p < 3; p++) {
    const ang = (p * Math.PI * 2) / 3;
    const pin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0014, 0.0014, 0.011, 8)), goldPinMat);
    pin.position.set(Math.cos(ang) * 0.009, 0.017, Math.sin(ang) * 0.009);
    coGroup.add(pin);
  }

  // Main cylindrical ivory/white Winsen ME3-CO electrochemical cell with industrial label wrap
  const coCellBody = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0175, 0.0175, 0.028, 28, 1, true)),
    me3CoWrapMat
  );
  coCellBody.position.y = -0.001;
  coGroup.add(coCellBody);

  // Top & bottom molded ivory end-caps of ME3-CO cell
  const coTopCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0175, 0.0175, 0.003, 24)), ceramicWhiteMat);
  coTopCap.position.y = 0.013;
  coGroup.add(coTopCap);

  // Recessed stainless bezel + sintered stainless-steel gas diffusion mesh on bottom sensing face
  const coBezel = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.0165, 0.0022, 8, 24)), polishedSteelMat);
  coBezel.rotation.x = Math.PI / 2;
  coBezel.position.y = -0.0155;
  coGroup.add(coBezel);

  const coSinteredFace = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0145, 0.0145, 0.0025, 24)), sinteredMeshMat);
  coSinteredFace.position.y = -0.0158;
  coGroup.add(coSinteredFace);
  gasGroup.add(coGroup);

  // --- INTERNAL LAYER 3: HYDROPHOBIC ePTFE MEMBRANE + MICRO-HEATER RING + STAINLESS MESH GUARD ---
  const eptfeY = -0.042;
  // White micro-porous Gore-Tex ePTFE breathable membrane disc
  const eptfeDisc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.049, 0.049, 0.004, 32)), eptfeDetailMat);
  eptfeDisc.position.set(0.022, eptfeY, 0);
  gasGroup.add(eptfeDisc);

  // Copper-gold resistive anti-condensation micro-heater coil hugging upper ePTFE rim (100% RH dew remover)
  const microHeaterCoil = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.044, 0.0024, 10, 32)), microHeaterMat);
  microHeaterCoil.rotation.x = Math.PI / 2;
  microHeaterCoil.position.set(0.022, eptfeY + 0.0042, 0);
  gasGroup.add(microHeaterCoil);

  // Machined stainless threaded retaining ring + black Viton O-ring clamping the ePTFE membrane
  const retainRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.051, 0.0048, 10, 32)), polishedSteelMat);
  retainRing.rotation.x = Math.PI / 2;
  retainRing.position.set(0.022, eptfeY - 0.002, 0);
  gasGroup.add(retainRing);

  const eptfeViton = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.049, 0.0026, 8, 28)), oRingMat);
  eptfeViton.rotation.x = Math.PI / 2;
  eptfeViton.position.set(0.022, eptfeY - 0.006, 0);
  gasGroup.add(eptfeViton);

  // Perforated stainless-steel protective mesh guard beneath ePTFE membrane
  const bottomGuard = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.047, 0.047, 0.002, 28)), sinteredMeshMat);
  bottomGuard.position.set(0.022, eptfeY - 0.0085, 0);
  gasGroup.add(bottomGuard);

  // Trapped Air Cushion inside Diving Bell (illuminates cyan during flood mode showing hydrostatic air lock!)
  const bubbleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.72,
      transparent: true,
      opacity: 0.0,
      roughness: 0.12,
      depthWrite: false,
    })
  );
  const divingBellBubble = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.05, 20, 14)), bubbleMat);
  divingBellBubble.scale.set(1, 0.76, 1);
  divingBellBubble.position.set(0.022, -0.012, 0);
  gasGroup.add(divingBellBubble);

  tagComponent(gasGroup, 'gas_chamber', 'head_pcb');
  modHeadPcb.add(gasGroup);

  // =========================================================================
  // MODULE 3: ABOVE-GROUND RISER POLE, THREADED IP68 COUPLER & M8 (`riser_coupler`)
  // =========================================================================
  const modRiser = new THREE.Group();
  modRiser.name = 'mod_riser_coupler';

  const couplerGroup = new THREE.Group();
  // Main uPVC D34mm riser pipe (y: 0.07 to 0.89)
  const riserPipe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.80, 24)), upvcPipeMat);
  riserPipe.position.y = 0.48;
  riserPipe.castShadow = true;
  couplerGroup.add(riserPipe);

  // Top CNC Threaded Coupler + Dual Black NBR O-Rings
  const topCoupler = new THREE.Mesh(trackGeo(createThreadedCouplerGeometry(0.029, 0.075)), couplerMat);
  topCoupler.position.y = 0.87;
  topCoupler.castShadow = true;
  couplerGroup.add(topCoupler);

  [0.848, 0.892].forEach((oy) => {
    const oRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.0275, 0.0036, 10, 28)), oRingMat);
    oRing.rotation.x = Math.PI / 2;
    oRing.position.y = oy;
    couplerGroup.add(oRing);
  });

  // Bottom Threaded Coupler + Dual O-Rings (connects above stabilizer disc)
  const botCoupler = new THREE.Mesh(trackGeo(createThreadedCouplerGeometry(0.029, 0.072)), couplerMat);
  botCoupler.position.y = 0.11;
  couplerGroup.add(botCoupler);

  [0.09, 0.13].forEach((oy) => {
    const oRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.0275, 0.0036, 10, 28)), oRingMat);
    oRing.rotation.x = Math.PI / 2;
    oRing.position.y = oy;
    couplerGroup.add(oRing);
  });

  tagComponent(couplerGroup, 'threaded_coupler', 'riser_coupler');
  modRiser.add(couplerGroup);

  // M8 4-pin Aviation Connector & Internal Spiral Coiled Cable
  const m8Group = new THREE.Group();
  const m8Body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.052, 18)), stainlessMat);
  m8Body.position.y = 0.05;
  m8Group.add(m8Body);

  const m8Collar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.018, 12)), darkPolymerMat);
  m8Collar.position.y = 0.068;
  m8Group.add(m8Collar);

  // 4 Gold Contact Pins extending downward (clearly visible when exploded!)
  const pinGeo = trackGeo(new THREE.CylinderGeometry(0.0018, 0.0018, 0.022, 8));
  const pinOffsets: [number, number][] = [
    [-0.005, -0.005],
    [0.005, -0.005],
    [-0.005, 0.005],
    [0.005, 0.005],
  ];
  pinOffsets.forEach(([px, pz]) => {
    const pin = new THREE.Mesh(pinGeo, goldPinMat);
    pin.position.set(px, 0.016, pz);
    m8Group.add(pin);
  });

  // Helical coiled wire visible protruding slightly at top joint when exploded
  const coiledCable = new THREE.Mesh(trackGeo(createCoiledCableGeometry(0.89, 0.96, 0.011, 5)), copperCoilMat);
  m8Group.add(coiledCable);

  tagComponent(m8Group, 'm8_connector', 'riser_coupler');
  modRiser.add(m8Group);

  // =========================================================================
  // MODULE 4: GROUND STABILIZER DISC Ø20cm (4 RIBS + LOCK CLAMP) (`stabilizer_disc`)
  // =========================================================================
  const modDisc = new THREE.Group();
  modDisc.name = 'mod_stabilizer_disc';

  // Beveled Ø20cm stabilizer plate via LatheGeometry
  const discPts = [
    new THREE.Vector2(0.024, 0),
    new THREE.Vector2(0.185, 0),
    new THREE.Vector2(0.195, 0.006),
    new THREE.Vector2(0.188, 0.016),
    new THREE.Vector2(0.038, 0.022),
    new THREE.Vector2(0.024, 0.022),
  ];
  const discPlate = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(discPts, 36)), discOrangeMat);
  discPlate.position.y = 0.005;
  discPlate.castShadow = true;
  discPlate.receiveShadow = true;
  modDisc.add(discPlate);

  // 4 radial gusset ribs for bending-moment resistance against forest winds
  const ribShape = new THREE.Shape();
  ribShape.moveTo(0.028, 0.014);
  ribShape.lineTo(0.175, 0.014);
  ribShape.lineTo(0.165, 0.028);
  ribShape.lineTo(0.046, 0.056);
  ribShape.lineTo(0.028, 0.056);
  ribShape.closePath();
  const ribGeo = trackGeo(
    new THREE.ExtrudeGeometry(ribShape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 2,
    })
  );
  ribGeo.translate(0, 0, -0.004);
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(ribGeo, discOrangeMat);
    rib.rotation.y = (i * Math.PI) / 2;
    rib.castShadow = true;
    modDisc.add(rib);
  }

  // Split locking clamp collar & stainless wing bolt
  const clampCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.044, 24)), darkPolymerMat);
  clampCollar.position.y = 0.038;
  modDisc.add(clampCollar);

  const wingBolt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.034, 10)), polishedSteelMat);
  wingBolt.rotation.z = Math.PI / 2;
  wingBolt.position.set(0.044, 0.042, 0);
  modDisc.add(wingBolt);

  tagComponent(modDisc, 'stabilizer_disc', 'stabilizer_disc');

  // =========================================================================
  // MODULE 5: UPPER UNDERGROUND PROBE (-10cm T1, -40cm T2 + TYPE K, MOISTURE) (`upper_probe`)
  // =========================================================================
  const modUpper = new THREE.Group();
  modUpper.name = 'mod_upper_probe';

  // Upper underground uPVC tube (y: -0.01 to -0.50)
  const upperPipe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.49, 24)), upvcPipeMat);
  upperPipe.position.y = -0.255;
  modUpper.add(upperPipe);

  // M8 female mating receptacle at top of upper probe
  const upperM8 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.032, 16)), stainlessMat);
  upperM8.position.y = -0.005;
  modUpper.add(upperM8);

  // Shared precision DS18B20 finned capsule geometry + hex M10 bulkhead gland helper
  const dsCapsuleGeo = trackGeo(createDs18b20CapsuleGeometry(0.072, 0.0068));
  const dsHexNutGeo = trackGeo(new THREE.CylinderGeometry(0.0125, 0.0125, 0.011, 6));
  const dsClampEarGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.024, 0.014));
  const dsBoltGeo = trackGeo(new THREE.CylinderGeometry(0.0028, 0.0028, 0.022, 6));

  const buildDs18b20Station = (
    parent: THREE.Group,
    yPos: number,
    label: string,
    accentHex: string
  ) => {
    const st = new THREE.Group();
    st.position.y = yPos;

    // Laser-etched machined depth collar band around uPVC tube
    const collarTex = trackTex(createDepthCollarTexture(anisotropy, label, accentHex));
    const collarMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: collarTex,
        roughness: 0.28,
        metalness: 0.78,
      })
    );
    const collar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0275, 0.0275, 0.038, 28)), collarMat);
    st.add(collar);

    // Split clamp ear + stainless hex locking bolt on back side (+Z)
    const ear = new THREE.Mesh(dsClampEarGeo, couplerMat);
    ear.position.set(0, 0, -0.029);
    st.add(ear);
    const clampBolt = new THREE.Mesh(dsBoltGeo, polishedSteelMat);
    clampBolt.rotation.z = Math.PI / 2;
    clampBolt.position.set(0, 0, -0.032);
    st.add(clampBolt);

    // Black EPDM rubber waterproof gasket washer at probe entry (-X side)
    const epdm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0135, 0.0135, 0.004, 18)), oRingMat);
    epdm.rotation.z = Math.PI / 2;
    epdm.position.set(-0.027, 0, 0);
    st.add(epdm);

    // Hexagonal M10 stainless/brass compression gland nut
    const hexNut = new THREE.Mesh(dsHexNutGeo, goldPinMat);
    hexNut.rotation.z = Math.PI / 2;
    hexNut.position.set(-0.034, 0, 0);
    st.add(hexNut);

    // Machined 304 Stainless Steel DS18B20 finned capsule protruding radially into peat soil
    const capsule = new THREE.Mesh(dsCapsuleGeo, polishedSteelMat);
    capsule.rotation.z = -Math.PI / 2; // nose points toward -X
    capsule.position.set(-0.111, 0, 0);
    st.add(capsule);

    // Heat-shrink strain-relief boot + waterproof 3-wire braided silicone lead looping into cable port
    const boot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0058, 0.0072, 0.016, 12)), oRingMat);
    boot.rotation.z = Math.PI / 2;
    boot.position.set(-0.044, -0.012, 0.014);
    st.add(boot);

    const leadCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.036, 0, 0.003),
      new THREE.Vector3(-0.048, -0.014, 0.018),
      new THREE.Vector3(-0.026, -0.024, 0.016),
      new THREE.Vector3(-0.018, -0.026, 0.006),
    ]);
    const leadWire = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(leadCurve, 12, 0.0022, 6, false)), oRingMat);
    st.add(leadWire);

    parent.add(st);
  };

  // Temperature Sensor Group (T1 -10cm + T2 -40cm + ANSI Type K Armored Thermocouple)
  const tempGroup = new THREE.Group();

  buildDs18b20Station(tempGroup, -0.10, 'T1 -10cm', '#38bdf8');
  buildDs18b20Station(tempGroup, -0.40, 'T2 -40cm', '#f59e0b');

  // --- TYPE K ARMORED HIGH-TEMP THERMOCOUPLE (0–1200°C, mounted at -40 cm) ---
  const typeKGroup = new THREE.Group();
  typeKGroup.position.set(0, -0.40, 0);

  // Stainless mounting bracket + 1-Wire isolation diode mini-block on front-right (+X/+Z)
  const tkBracket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.024, 0.03, 0.022)), couplerMat);
  tkBracket.position.set(0.032, 0.002, 0.016);
  typeKGroup.add(tkBracket);

  // ANSI Standard Yellow Miniature Type-K Thermocouple Connector Block (+ / -)
  const tkConnector = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.036, 0.02, 0.016)),
    [yellowAnsiMat, yellowAnsiMat, yellowAnsiMat, yellowAnsiMat, typeKConnMat, typeKConnMat]
  );
  tkConnector.position.set(0.056, 0.002, 0.022);
  typeKGroup.add(tkConnector);

  // Brass compression fitting + white ceramic high-temp insulator collar exiting connector
  const tkHex = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0085, 0.0085, 0.011, 6)), goldPinMat);
  tkHex.rotation.z = Math.PI / 2;
  tkHex.position.set(0.078, 0.002, 0.022);
  typeKGroup.add(tkHex);

  const tkCeramic = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0068, 0.0068, 0.012, 14)), ceramicWhiteMat);
  tkCeramic.rotation.z = Math.PI / 2;
  tkCeramic.position.set(0.088, 0.002, 0.022);
  typeKGroup.add(tkCeramic);

  // Flexible braided stainless-steel armored sheath curving cleanly into peat core
  const typeKCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.092, 0.002, 0.022),
    new THREE.Vector3(0.125, -0.018, 0.032),
    new THREE.Vector3(0.148, -0.052, 0.024),
  ]);
  const typeKSheath = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(typeKCurve, 18, 0.0052, 12, false)), stainlessMat);
  typeKGroup.add(typeKSheath);

  // Mineral-insulated MgO steel needle tip + incandescent measuring junction bead
  const tkNeedle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0034, 0.0046, 0.028, 12)), polishedSteelMat);
  tkNeedle.position.set(0.156, -0.065, 0.022);
  tkNeedle.rotation.z = 0.42;
  typeKGroup.add(tkNeedle);

  const typeKTip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0075, 14, 14)), typeKTipMat);
  typeKTip.position.set(0.162, -0.077, 0.021);
  typeKGroup.add(typeKTip);

  tempGroup.add(typeKGroup);

  tagComponent(tempGroup, 'temp_array', 'upper_probe');
  modUpper.add(tempGroup);

  // --- HYDRO SENSORS: CAPACITIVE v1.2 ANTI-ACID BLADE & JSN-SR04T WATERPROOF ULTRASONIC ---
  const hydroGroup = new THREE.Group();

  // 1. Capacitive Soil Moisture Sensor v1.2 (mounted at -26 cm on +X side)
  const moistGroup = new THREE.Group();
  moistGroup.position.set(0, -0.26, 0);

  // Split dark-polymer clamp collar holding moisture sensor onto uPVC pipe
  const moistClamp = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0265, 0.0265, 0.028, 22)), darkPolymerMat);
  moistGroup.add(moistClamp);

  // Sealed sensor electronics head box + clear glossy epoxy potting dome over TLC555 oscillator
  const moistHead = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.034, 0.022)), darkPolymerMat);
  moistHead.position.set(0.04, 0, 0);
  moistGroup.add(moistHead);

  const epoxyDome = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.028, 0.026, 0.008)), clearEpoxyMat);
  epoxyDome.position.set(0.042, 0, 0.013);
  moistGroup.add(epoxyDome);

  // Dual stainless clamp screws on head housing
  [-0.01, 0.01].forEach((sy) => {
    const sc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0024, 0.0024, 0.025, 8)), polishedSteelMat);
    sc.rotation.x = Math.PI / 2;
    sc.position.set(0.026, sy, 0);
    moistGroup.add(sc);
  });

  // Anti-acid black epoxy FR-4 blade with crisp interdigitated gold comb electrodes (visible on front & back!)
  const moistBladeMats = [
    moistureBladeMat,
    moistureBladeMat,
    moistureBladeMat,
    moistureBladeMat,
    moistureFaceMat,
    moistureFaceMat,
  ];
  const moistBlade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.115, 0.042, 0.005)), moistBladeMats);
  moistBlade.position.set(0.114, 0, 0);
  moistGroup.add(moistBlade);

  // Tapered tip nose of moisture blade for easy insertion into peat
  const bladeTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.021, 0.022, 4)), moistureBladeMat);
  bladeTip.rotation.z = -Math.PI / 2;
  bladeTip.rotation.x = Math.PI / 4;
  bladeTip.scale.set(0.24, 1, 1);
  bladeTip.position.set(0.182, 0, 0);
  moistGroup.add(bladeTip);

  // PG7 cable gland & shielded 3-wire lead looping cleanly into uPVC shaft
  const pg7 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0065, 0.0065, 0.012, 6)), polishedSteelMat);
  pg7.position.set(0.04, 0.021, 0);
  moistGroup.add(pg7);

  const moistWireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.04, 0.026, 0),
    new THREE.Vector3(0.036, 0.042, -0.008),
    new THREE.Vector3(0.02, 0.046, -0.004),
  ]);
  const moistWire = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(moistWireCurve, 10, 0.0022, 6, false)), oRingMat);
  moistGroup.add(moistWire);
  hydroGroup.add(moistGroup);

  // 2. JSN-SR04T Waterproof Ultrasonic Water-Table Sensor (40 kHz, mounted on offset stainless arm at -15 cm)
  const ultraGroup = new THREE.Group();
  ultraGroup.position.set(0, -0.155, 0);

  // Stainless standoff arm projecting cleanly into open water-table observation corridor
  const ultraArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.012, 0.018)), polishedSteelMat);
  ultraArm.position.set(0.048, 0.012, 0.038);
  ultraArm.rotation.y = -0.35;
  ultraGroup.add(ultraArm);

  const ultraPos = new THREE.Vector3(0.082, 0, 0.052);

  // Threaded M22 anodized black transducer body + stainless locking flange nut
  const ultraBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.019, 0.019, 0.028, 24)), darkPolymerMat);
  ultraBody.position.copy(ultraPos);
  ultraGroup.add(ultraBody);

  const ultraLockNut = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.008, 6)), polishedSteelMat);
  ultraLockNut.position.set(ultraPos.x, ultraPos.y + 0.006, ultraPos.z);
  ultraGroup.add(ultraLockNut);

  // Brushed-aluminum recessed concentric piezoelectric acoustic face pointing downward!
  const ultraFace = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0155, 0.0155, 0.004, 24)),
    [polishedSteelMat, polishedSteelMat, ultrasonicFaceMat]
  );
  ultraFace.position.set(ultraPos.x, ultraPos.y - 0.015, ultraPos.z);
  ultraGroup.add(ultraFace);

  // Rubber strain-relief boot + shielded coax cable looping cleanly from top of transducer into pipe
  const ultraBoot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0055, 0.0085, 0.014, 12)), oRingMat);
  ultraBoot.position.set(ultraPos.x, ultraPos.y + 0.02, ultraPos.z);
  ultraGroup.add(ultraBoot);

  const ultraCableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(ultraPos.x, ultraPos.y + 0.026, ultraPos.z),
    new THREE.Vector3(ultraPos.x - 0.015, ultraPos.y + 0.052, ultraPos.z - 0.01),
    new THREE.Vector3(0.022, ultraPos.y + 0.044, 0.012),
  ]);
  const ultraCable = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(ultraCableCurve, 12, 0.0024, 6, false)), oRingMat);
  ultraGroup.add(ultraCable);

  // Animated translucent cyan 40kHz ultrasonic ping rings descending toward the live Water Table
  const ultrasonicRings: THREE.Mesh[] = [];
  const uRingGeo = trackGeo(new THREE.RingGeometry(0.012, 0.017, 28));
  for (let i = 0; i < 3; i++) {
    const uMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const uRing = new THREE.Mesh(uRingGeo, uMat);
    uRing.rotation.x = -Math.PI / 2;
    uRing.position.set(ultraPos.x, ultraPos.y - 0.03 - i * 0.05, ultraPos.z);
    ultraGroup.add(uRing);
    ultrasonicRings.push(uRing);
  }
  hydroGroup.add(ultraGroup);

  tagComponent(hydroGroup, 'hydro_sensors', 'upper_probe');
  modUpper.add(hydroGroup);

  // Mid-joint Threaded Coupler + Dual O-Rings at -0.50m
  const midJointGroup = new THREE.Group();
  const midCoupler = new THREE.Mesh(trackGeo(createThreadedCouplerGeometry(0.0285, 0.068)), couplerMat);
  midCoupler.position.y = -0.495;
  midJointGroup.add(midCoupler);

  [-0.478, -0.512].forEach((oy) => {
    const oRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.027, 0.0034, 10, 26)), oRingMat);
    oRing.rotation.x = Math.PI / 2;
    oRing.position.y = oy;
    midJointGroup.add(oRing);
  });
  tagComponent(midJointGroup, 'threaded_coupler', 'upper_probe');
  modUpper.add(midJointGroup);

  // =========================================================================
  // MODULE 6: LOWER UNDERGROUND PROBE (-80cm T3) & PENETRATING TIP (`lower_probe`)
  // =========================================================================
  const modLower = new THREE.Group();
  modLower.name = 'mod_lower_probe';

  // Lower uPVC tube (y: -0.53 to -0.94)
  const lowerPipe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.41, 24)), upvcPipeMat);
  lowerPipe.position.y = -0.735;
  modLower.add(lowerPipe);

  // M8 4-pin plug at top of lower probe
  const lowerM8 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.032, 16)), stainlessMat);
  lowerM8.position.y = -0.525;
  modLower.add(lowerM8);

  // T3 (-80 cm) Deep Peat Finned Stainless DS18B20 Station
  const t3Group = new THREE.Group();
  buildDs18b20Station(t3Group, -0.80, 'T3 -80cm', '#fb923c');
  tagComponent(t3Group, 'temp_array', 'lower_probe');
  modLower.add(t3Group);

  // Hydrostatic water filter slots near -88cm with stainless mesh sleeve
  for (let i = 0; i < 4; i++) {
    const slot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.048, 0.004, 0.006)), oRingMat);
    slot.position.y = -0.86 - i * 0.014;
    slot.rotation.y = (i * Math.PI) / 4;
    modLower.add(slot);
  }

  // Tapered Penetrating Cone Tip (y: -0.94 to -1.08)
  const coneTip = new THREE.Mesh(trackGeo(createPenetratingTipGeometry(0.023, 0.14)), couplerMat);
  coneTip.position.y = -0.94;
  modLower.add(coneTip);

  tagComponent(modLower, 'ground_tip', 'lower_probe');

  // --- Mechanical Alignment Guide Lines (visible during Exploded View) ---
  const guideVerts = new Float32Array([
    0, -1.55, 0, 0, 1.95, 0,
    -0.12, 0.95, -0.055, -0.12, 1.85, -0.055,
  ]);
  const guideGeo = trackGeo(new THREE.BufferGeometry());
  guideGeo.setAttribute('position', new THREE.BufferAttribute(guideVerts, 3));
  const guideMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.0,
    })
  );
  const guideLines = new THREE.LineSegments(guideGeo, guideMat);
  root.add(guideLines);

  const modules: Record<ModuleId, THREE.Group> = {
    lid_solar: modLidSolar,
    head_pcb: modHeadPcb,
    riser_coupler: modRiser,
    stabilizer_disc: modDisc,
    upper_probe: modUpper,
    lower_probe: modLower,
  };

  Object.values(modules).forEach((m) => root.add(m));

  return {
    root,
    modules,
    interactables,
    componentGroups,
    loraRings,
    ultrasonicRings,
    divingBellBubble,
    microHeaterMat,
    statusLedMat,
    typeKTipMat,
    guideLines,
    disposables: {
      geometries,
      materials,
      textures,
    },
  };
}
