import * as THREE from 'three';
import {
  createDepthRulerTexture,
  createDistantForestBackdropTexture,
  createFernFrondTexture,
  createFlameTongueTexture,
  createForestFloorTextures,
  createGeologicalStrataTextures,
  createMelaleucaBarkTextures,
  createMelaleucaFoliageTexture,
  createRadialSpriteTexture,
  createSunbeamTexture,
} from './proceduralAssets';

export interface ForestEnvironmentBundle {
  environmentGroup: THREE.Group;
  soilCutawayGroup: THREE.Group;
  soilMaterials: THREE.MeshStandardMaterial[];
  forestFloor: THREE.Mesh;
  groundMat: THREE.MeshStandardMaterial;
  skyUniforms: {
    topColor: { value: THREE.Color };
    horizonColor: { value: THREE.Color };
  };
  sunbeamGroup: THREE.Group;
  sunbeamMat: THREE.MeshBasicMaterial;
  forestMotes: THREE.Points;
  floodWaterMesh: THREE.Mesh;
  waterTablePlane: THREE.Mesh;
  waterTableMat: THREE.MeshPhysicalMaterial;
  fourierArrows: THREE.Group;
  fourierArrowMat: THREE.MeshStandardMaterial;
  peatEmberCore: THREE.Mesh;
  peatEmberLight: THREE.PointLight;
  surfaceFireLight: THREE.PointLight;
  gasParticles: THREE.Points;
  gasVelocities: Float32Array;
  flameSprites: THREE.Sprite[];
  flameBaseData: { x: number; z: number; scale: number; phase: number; speed: number }[];
  smokeParticles: THREE.Points;
  smokeVelocities: Float32Array;
  emberSparks: THREE.Points;
  sparkVelocities: Float32Array;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

function createSeededRandom(seedInit: number): () => number {
  let s = seedInit;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Organically tapered & slightly curved Melaleuca trunk with flared buttress root base (height 0..1) */
function createOrganicTrunkGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.052, 0.118, 1.0, 10, 10, false);
  geo.translate(0, 0.5, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Flared buttress root collar at bottom 15% of trunk
    const rootFlare = y < 0.16 ? 1 + Math.pow((0.16 - y) / 0.16, 2) * 0.65 : 1.0;
    // Gentle organic S-curve typical of wetland Melaleuca trees
    const bendX = Math.sin(y * Math.PI * 1.15) * 0.042;
    const bendZ = Math.cos(y * Math.PI * 0.9) * 0.022 - 0.022;
    pos.setXYZ(i, x * rootFlare + bendX, y, z * rootFlare + bendZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/** 3 intersecting curved planes forming a lush, volumetric 3D botanical foliage cluster (zero blocky blobs!) */
function createCrossedFoliageClusterGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const angles = [
    { ry: 0, rx: 0.22, rz: 0.08, s: 1.0 },
    { ry: Math.PI / 3, rx: -0.24, rz: 0.12, s: 0.96 },
    { ry: (2 * Math.PI) / 3, rx: 0.18, rz: -0.2, s: 0.94 },
    { ry: Math.PI / 6, rx: 0.95, rz: 0.0, s: 0.88 }, // horizontal canopy umbrella layer
  ];

  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const euler = new THREE.Euler();
  let vertOffset = 0;

  for (const card of angles) {
    euler.set(card.rx, card.ry, card.rz);
    const half = 0.58 * card.s;
    const corners: [number, number, number, number][] = [
      [-half, -half, 0, 0],
      [half, -half, 1, 0],
      [-half, half, 0, 1],
      [half, half, 1, 1],
    ];
    for (const [lx, ly, u, t] of corners) {
      v.set(lx, ly, 0).applyEuler(euler);
      positions.push(v.x, v.y, v.z);
      n.set(v.x * 0.6, Math.max(0.3, v.y * 0.6 + 0.55), v.z * 0.6).normalize();
      normals.push(n.x, n.y, n.z);
      uvs.push(u, t);
    }
    indices.push(vertOffset, vertOffset + 1, vertOffset + 3, vertOffset, vertOffset + 3, vertOffset + 2);
    vertOffset += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

/** Gracefully arched botanical fern frond strip (UV mapped to alpha-cutout pinnate fern texture) */
function createArchedFernFrondGeometry(): THREE.BufferGeometry {
  const segsY = 5;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const length = 0.62;
  const width = 0.28;

  for (let i = 0; i <= segsY; i++) {
    const t = i / segsY;
    // Arch rises steeply then gracefully droops outward
    const y = Math.sin(t * Math.PI * 0.78) * length * 0.68;
    const z = Math.pow(t, 1.15) * length * 0.92;
    const w = width * (0.65 + Math.sin(t * Math.PI) * 0.45);
    const vBend = -0.025 * Math.sin(t * Math.PI);

    // Left, center-spine, right for natural V-trough frond profile
    positions.push(-w * 0.5, y + vBend, z);
    positions.push(0, y, z);
    positions.push(w * 0.5, y + vBend, z);

    normals.push(-0.22, 0.94, 0.24, 0, 0.97, 0.22, 0.22, 0.94, 0.24);
    uvs.push(0, t, 0.5, t, 1, t);
  }

  for (let i = 0; i < segsY; i++) {
    const r0 = i * 3;
    const r1 = (i + 1) * 3;
    indices.push(r0, r0 + 1, r1 + 1, r0, r1 + 1, r1);
    indices.push(r0 + 1, r0 + 2, r1 + 2, r0 + 1, r1 + 2, r1 + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

/** Slender wild sedge grass tuft (`cỏ năn`) tucked into wetland moss */
function createSedgeTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const blades = 7;

  for (let b = 0; b < blades; b++) {
    const az = (b / blades) * Math.PI * 2 + (b % 2) * 0.35;
    const cosA = Math.cos(az);
    const sinA = Math.sin(az);
    const perpX = -sinA;
    const perpZ = cosA;

    const len = 0.18 + (b % 3) * 0.055;
    const archOut = 0.13 + (b % 2) * 0.05;
    const halfW = 0.011;

    const p0 = [0, 0, 0];
    const p1 = [cosA * archOut * 0.45, len * 0.65, sinA * archOut * 0.45];
    const p2 = [cosA * archOut * 1.15, len * 0.85, sinA * archOut * 1.15];

    const pushTri = (a: number[], c: number[], d: number[]) => {
      positions.push(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
      normals.push(cosA * 0.3, 0.9, sinA * 0.3, cosA * 0.3, 0.9, sinA * 0.3, cosA * 0.3, 0.9, sinA * 0.3);
    };

    const bL = [p0[0] - perpX * halfW, p0[1], p0[2] - perpZ * halfW];
    const bR = [p0[0] + perpX * halfW, p0[1], p0[2] + perpZ * halfW];
    const mL = [p1[0] - perpX * halfW * 0.6, p1[1], p1[2] - perpZ * halfW * 0.6];
    const mR = [p1[0] + perpX * halfW * 0.6, p1[1], p1[2] + perpZ * halfW * 0.6];

    pushTri(bL, bR, mR);
    pushTri(bL, mR, mL);
    pushTri(mL, mR, p2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.computeBoundingSphere();
  return geo;
}

export function buildForestEnvironment(
  anisotropy: number,
  isSoftwareGl: boolean
): ForestEnvironmentBundle {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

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

  const environmentGroup = new THREE.Group();
  environmentGroup.name = 'UMinhPhotorealisticForest';

  // --- 1. Atmospheric Sky Dome with Sun Disc & Horizon Haze ---
  const skyUniforms = {
    topColor: { value: new THREE.Color(0x4b82b0) },
    horizonColor: { value: new THREE.Color(0xc8dcd2) },
  };
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y + 0.04, 0.0, 1.0);
          float t = pow(h, 0.58);
          vec3 col = mix(horizonColor, topColor, t);
          // Soft warm sun scattering glow filtering above the canopy
          vec3 sunDir = normalize(vec3(0.45, 0.52, -0.72));
          float sunDot = max(dot(dir, sunDir), 0.0);
          col += vec3(1.0, 0.92, 0.74) * pow(sunDot, 12.0) * 0.28;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(54, 24, 16)), skyMat);
  environmentGroup.add(skyDome);

  // 360-degree misty dark-emerald distant U Minh Ha Melaleuca forest silhouette ring (eliminates bare horizon!)
  const backdropTex = trackTex(createDistantForestBackdropTexture(anisotropy));
  const backdropMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: backdropTex,
      transparent: true,
      alphaTest: 0.12,
      side: THREE.BackSide,
      depthWrite: false,
      fog: true,
    })
  );
  const forestWall = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(25.5, 25.5, 9.6, 40, 1, true)),
    backdropMat
  );
  forestWall.position.y = 4.65;
  environmentGroup.add(forestWall);

  // --- 2. Organic Forest Floor Terrain with Subtle Peat Hummocks & Wetland Puddles ---
  const floorTextures = createForestFloorTextures(anisotropy);
  trackTex(floorTextures.map);
  trackTex(floorTextures.bumpMap);

  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTextures.map,
      bumpMap: floorTextures.bumpMap,
      bumpScale: 0.055,
      roughness: 0.9,
      metalness: 0.02,
      transparent: true,
      opacity: 1.0,
    })
  );

  // Continuous forest floor with 2.0m x 2.0m open cutaway pit
  const floorShape = new THREE.Shape();
  floorShape.absarc(0, 0, 44, 0, Math.PI * 2, false);
  const pitHole = new THREE.Path();
  const halfPit = 1.0;
  pitHole.moveTo(-halfPit, -halfPit);
  pitHole.lineTo(halfPit, -halfPit);
  pitHole.lineTo(halfPit, halfPit);
  pitHole.lineTo(-halfPit, halfPit);
  pitHole.closePath();
  floorShape.holes.push(pitHole);

  const floorGeo = trackGeo(new THREE.ShapeGeometry(floorShape, 48));
  floorGeo.rotateX(-Math.PI / 2);
  const uvAttr = floorGeo.attributes.uv;
  for (let i = 0; i < uvAttr.count; i++) {
    uvAttr.setXY(i, uvAttr.getX(i) * 0.14, uvAttr.getY(i) * 0.14);
  }
  const forestFloor = new THREE.Mesh(floorGeo, groundMat);
  forestFloor.position.y = 0;
  forestFloor.receiveShadow = true;
  environmentGroup.add(forestFloor);

  // Iconic U Minh Ha (Ca Mau) tannin-amber wetland canal & marsh pools (nước phèn màu nâu trà)
  const puddleMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x2b1d0f,
      roughness: 0.06,
      metalness: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.84,
    })
  );
  const puddleSpecs: [number, number, number, number, number][] = [
    [-2.4, 1.35, 1.25, 0.78, 0.4],
    [2.75, -0.85, 1.45, 0.88, -0.3],
    [-1.95, -2.55, 1.55, 0.85, 0.8],
    [1.85, 2.65, 1.15, 0.68, 0.25],
    [3.8, 1.6, 1.6, 0.92, -0.5],
    [-4.1, -0.9, 1.75, 1.0, 0.65],
    [0.45, -3.7, 2.35, 1.05, 0.12],
    [-3.6, -3.9, 2.6, 1.15, -0.22],
    [4.2, -3.5, 2.4, 1.05, 0.28],
  ];
  const puddleGeo = trackGeo(new THREE.CircleGeometry(1, 20));
  puddleSpecs.forEach(([px, pz, sx, sz, rot]) => {
    const p = new THREE.Mesh(puddleGeo, puddleMat);
    p.rotation.x = -Math.PI / 2;
    p.rotation.z = rot;
    p.scale.set(sx, sz, 1);
    p.position.set(px, 0.005, pz);
    environmentGroup.add(p);
  });

  // Natural dark earthen rim collar framing the geological inspection opening
  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2d2116,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  const rimSideGeo = trackGeo(new THREE.BoxGeometry(2.08, 0.036, 0.068));
  [
    [0, 0.008, -1.01, 0],
    [0, 0.008, 1.01, 0],
    [-1.01, 0.008, 0, Math.PI / 2],
    [1.01, 0.008, 0, Math.PI / 2],
  ].forEach(([rx, ry, rz, rotY]) => {
    const bar = new THREE.Mesh(rimSideGeo, rimMat);
    bar.position.set(rx, ry, rz);
    bar.rotation.y = rotY;
    environmentGroup.add(bar);
  });

  // Soft contact shadow directly under the EmberRoot stabilizer plate
  const contactTex = trackTex(
    createRadialSpriteTexture('rgba(0,0,0,0.72)', 'rgba(0,0,0,0.32)', 'rgba(0,0,0,0)')
  );
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    })
  );
  const contactShadow = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.34, 24)), contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.004;
  environmentGroup.add(contactShadow);

  // --- 3. Open-Front 3-Strata Geological Cutaway Diorama ---
  const soilCutawayGroup = new THREE.Group();
  soilCutawayGroup.name = 'UMinhGeologicalCutaway';

  const strataTextures = createGeologicalStrataTextures(anisotropy);
  trackTex(strataTextures.map);
  trackTex(strataTextures.bumpMap);

  const solidStrataMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: strataTextures.map,
      bumpMap: strataTextures.bumpMap,
      bumpScale: 0.045,
      roughness: 0.94,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );

  const cutawayVeilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: strataTextures.map,
      roughness: 0.92,
      metalness: 0.0,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const duffTopMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTextures.map,
      roughness: 0.92,
      metalness: 0.02,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    })
  );

  const soilMaterials = [cutawayVeilMat, duffTopMat];

  // Exact 1.50m U Minh Ha (Ca Mau) geological profile pit (0..10cm duff, 10..120cm peat, 120..150cm grey-blue clay)
  const pitH = 1.50;
  const wallGeo = trackGeo(new THREE.PlaneGeometry(2.0, pitH));

  const backWall = new THREE.Mesh(wallGeo, solidStrataMat);
  backWall.position.set(0, -pitH / 2, -1.0);
  soilCutawayGroup.add(backWall);

  const leftWall = new THREE.Mesh(wallGeo, solidStrataMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-1.0, -pitH / 2, 0);
  soilCutawayGroup.add(leftWall);

  const clayFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x354654,
      roughness: 0.9,
      metalness: 0.04,
    })
  );
  const pitFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.0, 2.0)), clayFloorMat);
  pitFloor.rotation.x = -Math.PI / 2;
  pitFloor.position.set(0, -pitH, 0);
  soilCutawayGroup.add(pitFloor);

  const frontVeil = new THREE.Mesh(wallGeo, cutawayVeilMat);
  frontVeil.position.set(0, -pitH / 2, 1.0);
  soilCutawayGroup.add(frontVeil);

  const rightVeil = new THREE.Mesh(wallGeo, cutawayVeilMat);
  rightVeil.rotation.y = -Math.PI / 2;
  rightVeil.position.set(1.0, -pitH / 2, 0);
  soilCutawayGroup.add(rightVeil);

  const topSoilVeil = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.98, 1.98)), duffTopMat);
  topSoilVeil.rotation.x = -Math.PI / 2;
  topSoilVeil.position.set(0, -0.005, 0);
  soilCutawayGroup.add(topSoilVeil);

  // Live 3D Subterranean Water Table (WTD) Surface inside the geological cutaway pit!
  const waterTableMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.25,
      roughness: 0.14,
      metalness: 0.12,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const waterTablePlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.94, 1.94)), waterTableMat);
  waterTablePlane.rotation.x = -Math.PI / 2;
  waterTablePlane.position.set(0, -0.32, 0);
  waterTablePlane.renderOrder = 2;
  soilCutawayGroup.add(waterTablePlane);

  // Exposed subterranean Melaleuca root filaments emerging from upper peat walls
  const rootWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b3624,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const rootOffsets: [number, number, number, number, number][] = [
    [-0.98, -0.14, -0.45, 0.25, 0.1],
    [-0.98, -0.26, 0.32, 0.22, -0.12],
    [-0.32, -0.18, -0.98, 0.08, 0.24],
    [0.52, -0.22, -0.98, -0.12, 0.25],
    [0.14, -0.12, -0.98, 0.14, 0.2],
  ];
  rootOffsets.forEach(([rx, ry, rz, dx, dz]) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(rx, ry, rz),
      new THREE.Vector3(rx + dx * 0.55, ry - 0.07, rz + dz * 0.55),
      new THREE.Vector3(rx + dx, ry - 0.16, rz + dz),
    ]);
    const rootMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 10, 0.011, 6, false)), rootWoodMat);
    soilCutawayGroup.add(rootMesh);
  });

  // Crisp 1.50m U Minh Ha (Ca Mau) geological depth ruler placard standing inside back-left corner
  const rulerTex = trackTex(createDepthRulerTexture(anisotropy));
  const rulerMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: rulerTex,
      transparent: true,
      side: THREE.DoubleSide,
    })
  );
  const rulerPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.68, 1.44)), rulerMat);
  rulerPlane.position.set(-0.78, -0.74, -0.58);
  rulerPlane.rotation.y = 0.62;
  soilCutawayGroup.add(rulerPlane);

  environmentGroup.add(soilCutawayGroup);

  // --- 4. ULTRA-DENSE PHOTOREALISTIC U MINH MELALEUCA RAINFOREST (142 TREES!) ---
  const barkTextures = createMelaleucaBarkTextures(anisotropy);
  trackTex(barkTextures.map);
  trackTex(barkTextures.bumpMap);

  const barkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: barkTextures.map,
      bumpMap: barkTextures.bumpMap,
      bumpScale: 0.048,
      roughness: 0.9,
      metalness: 0.02,
    })
  );

  const foliageTex = trackTex(createMelaleucaFoliageTexture(anisotropy));
  const foliageMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: foliageTex,
      alphaTest: 0.36,
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );

  const rand = createSeededRandom(2026);
  const trunkGeo = trackGeo(createOrganicTrunkGeometry());
  const branchGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.042, 1.0, 6));
  branchGeo.translate(0, 0.5, 0);
  const foliageClusterGeo = trackGeo(createCrossedFoliageClusterGeometry());

  interface TreeData {
    x: number;
    z: number;
    height: number;
    radiusScale: number;
    leanX: number;
    leanZ: number;
    rotY: number;
    ring: number; // 0 = inner hero, 1 = dense mid, 2 = deep backdrop
  }

  const trees: TreeData[] = [];

  // Ring 0: Hero clearing perimeter trees (24 trees framing the clearing cleanly)
  const heroAngles = 24;
  for (let i = 0; i < heroAngles; i++) {
    const baseAng = (i / heroAngles) * Math.PI * 2 + (rand() - 0.5) * 0.16;
    const r = 2.65 + rand() * 2.15;
    const x = Math.cos(baseAng) * r;
    const z = Math.sin(baseAng) * r;
    // Keep front-right camera corridor (camera around x=2.58, z=3.12) clear of close trunks
    if (x > 0.6 && x < 3.6 && z > 1.2 && z < 4.2) continue;
    trees.push({
      x,
      z,
      height: 3.1 + rand() * 1.45,
      radiusScale: 0.85 + rand() * 0.42,
      leanX: (rand() - 0.5) * 0.14,
      leanZ: (rand() - 0.5) * 0.14,
      rotY: rand() * Math.PI * 2,
      ring: 0,
    });
  }

  // Ring 1: Dense crowded U Minh Ha Melaleuca jungle wall (68 tall slender trees, radius 4.6..11.2m)
  for (let i = 0; i < 68; i++) {
    const ang = (i / 68) * Math.PI * 2 + (rand() - 0.5) * 0.12;
    const r = 4.65 + rand() * 6.55;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    if (x > 1.8 && x < 3.5 && z > 2.2 && z < 4.0) continue;
    trees.push({
      x,
      z,
      height: 4.2 + rand() * 2.4,
      radiusScale: 0.85 + rand() * 0.48,
      leanX: (rand() - 0.5) * 0.16,
      leanZ: (rand() - 0.5) * 0.16,
      rotY: rand() * Math.PI * 2,
      ring: 1,
    });
  }

  // Ring 2: Deep atmospheric U Minh Ha forest canopy horizon (76 tall trees, radius 11.2..22.5m)
  for (let i = 0; i < 76; i++) {
    const ang = (i / 76) * Math.PI * 2 + (rand() - 0.5) * 0.08;
    const r = 11.2 + rand() * 11.3;
    trees.push({
      x: Math.cos(ang) * r,
      z: Math.sin(ang) * r,
      height: 5.4 + rand() * 3.2,
      radiusScale: 1.0 + rand() * 0.62,
      leanX: (rand() - 0.5) * 0.14,
      leanZ: (rand() - 0.5) * 0.14,
      rotY: rand() * Math.PI * 2,
      ring: 2,
    });
  }

  // Build InstancedMesh for all 140+ tree trunks, branches, and 1,600+ botanical foliage clusters!
  const trunkInst = new THREE.InstancedMesh(trunkGeo, barkMat, trees.length);
  trunkInst.castShadow = !isSoftwareGl;
  trunkInst.receiveShadow = true;

  const branchTransforms: { pos: THREE.Vector3; rot: THREE.Euler; scale: THREE.Vector3 }[] = [];
  const foliageTransforms: { pos: THREE.Vector3; rot: THREE.Euler; scale: THREE.Vector3; color: THREE.Color }[] = [];

  const dummy = new THREE.Object3D();
  const trunkTint = new THREE.Color();

  trees.forEach((t, idx) => {
    dummy.position.set(t.x, -0.02, t.z);
    dummy.rotation.set(t.leanZ, t.rotY, -t.leanX);
    dummy.scale.set(t.radiusScale, t.height, t.radiusScale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    // Subtle natural bark warmth variation per tree
    const shade = 0.84 + rand() * 0.28;
    trunkTint.setRGB(shade, shade * (0.96 + rand() * 0.04), shade * (0.9 + rand() * 0.05));
    trunkInst.setColorAt(idx, trunkTint);

    const topX = t.x + Math.sin(-t.leanX) * t.height * 0.45;
    const topZ = t.z + Math.sin(t.leanZ) * t.height * 0.45;

    // 3–4 main spreading woody branches + layered leafy clusters per tree
    const branchCount = t.ring === 2 ? 2 : 4;
    for (let b = 0; b < branchCount; b++) {
      const bAng = (b / branchCount) * Math.PI * 2 + rand() * 0.9;
      const bY = t.height * (0.48 + (b / branchCount) * 0.34);
      const bLen = (0.75 + rand() * 0.65) * t.radiusScale;
      const bPitch = 0.52 + rand() * 0.36;

      const bx = t.x + Math.sin(-t.leanX) * bY * 0.45;
      const bz = t.z + Math.sin(t.leanZ) * bY * 0.45;

      branchTransforms.push({
        pos: new THREE.Vector3(bx, bY, bz),
        rot: new THREE.Euler(Math.sin(bAng) * bPitch, bAng, -Math.cos(bAng) * bPitch),
        scale: new THREE.Vector3(t.radiusScale * 0.85, bLen, t.radiusScale * 0.85),
      });

      // 2 rich overlapping botanical leaf clusters at each branch tip
      const tipX = bx + Math.cos(bAng) * bLen * 0.72;
      const tipY = bY + bLen * 0.64;
      const tipZ = bz + Math.sin(bAng) * bLen * 0.72;

      const clusterCount = t.ring === 2 ? 1 : 2;
      for (let c = 0; c < clusterCount; c++) {
        const sc = (0.95 + rand() * 0.72) * (t.ring === 2 ? 1.55 : 1.12);
        const col = new THREE.Color().setHSL(
          0.26 + (rand() - 0.5) * 0.07,
          0.34 + rand() * 0.18,
          0.56 + (c / Math.max(1, clusterCount)) * 0.24 + (rand() - 0.5) * 0.14
        );
        foliageTransforms.push({
          pos: new THREE.Vector3(
            tipX + (rand() - 0.5) * 0.5,
            tipY + (rand() - 0.35) * 0.35,
            tipZ + (rand() - 0.5) * 0.5
          ),
          rot: new THREE.Euler((rand() - 0.5) * 0.4, rand() * Math.PI * 2, (rand() - 0.5) * 0.4),
          scale: new THREE.Vector3(sc * 1.18, sc * 0.85, sc * 1.18),
          color: col,
        });
      }
    }

    // Main sunlit upper canopy crown (2 lush leaf clusters at tree summit)
    for (let top = 0; top < 2; top++) {
      const sc = (1.28 + rand() * 0.68) * (t.ring === 2 ? 1.5 : 1.12);
      const col = new THREE.Color().setHSL(
        0.25 + (rand() - 0.5) * 0.06,
        0.38 + rand() * 0.16,
        0.68 + rand() * 0.24
      );
      foliageTransforms.push({
        pos: new THREE.Vector3(
          topX + (rand() - 0.5) * 0.6,
          t.height + 0.06 + (rand() - 0.3) * 0.38,
          topZ + (rand() - 0.5) * 0.6
        ),
        rot: new THREE.Euler((rand() - 0.5) * 0.35, rand() * Math.PI * 2, (rand() - 0.5) * 0.35),
        scale: new THREE.Vector3(sc * 1.32, sc * 0.88, sc * 1.32),
        color: col,
      });
    }
  });

  // Dense mid-level & low leafy wetland jungle undergrowth (fills deep horizon gaps!)
  for (let s = 0; s < 110; s++) {
    const ang = (s / 110) * Math.PI * 2 + (rand() - 0.5) * 0.14;
    const isDeepWall = s >= 45;
    const r = isDeepWall ? 6.2 + rand() * 11.5 : 2.4 + rand() * 4.2;
    const sx = Math.cos(ang) * r;
    const sz = Math.sin(ang) * r;
    if (sx > 0.5 && sx < 3.4 && sz > 0.9 && sz < 3.8) continue;

    const sc = isDeepWall ? 1.25 + rand() * 1.15 : 0.72 + rand() * 0.55;
    const yPos = isDeepWall ? 0.65 + rand() * 1.45 : 0.28 + rand() * 0.3;
    const col = new THREE.Color().setHSL(
      0.28 + (rand() - 0.5) * 0.06,
      0.34 + rand() * 0.15,
      (isDeepWall ? 0.42 : 0.54) + rand() * 0.2
    );
    foliageTransforms.push({
      pos: new THREE.Vector3(sx, yPos, sz),
      rot: new THREE.Euler((rand() - 0.5) * 0.3, rand() * Math.PI * 2, (rand() - 0.5) * 0.3),
      scale: new THREE.Vector3(sc * 1.35, sc * 0.86, sc * 1.35),
      color: col,
    });
  }

  trunkInst.instanceMatrix.needsUpdate = true;
  if (trunkInst.instanceColor) trunkInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  environmentGroup.add(trunkInst);

  // Instanced branches
  const branchInst = new THREE.InstancedMesh(branchGeo, barkMat, branchTransforms.length);
  branchTransforms.forEach((b, i) => {
    dummy.position.copy(b.pos);
    dummy.rotation.copy(b.rot);
    dummy.scale.copy(b.scale);
    dummy.updateMatrix();
    branchInst.setMatrixAt(i, dummy.matrix);
  });
  branchInst.instanceMatrix.needsUpdate = true;
  branchInst.computeBoundingSphere();
  environmentGroup.add(branchInst);

  // Instanced photorealistic botanical foliage clusters
  const foliageInst = new THREE.InstancedMesh(foliageClusterGeo, foliageMat, foliageTransforms.length);
  foliageInst.castShadow = !isSoftwareGl;
  foliageInst.receiveShadow = true;
  foliageTransforms.forEach((f, i) => {
    dummy.position.copy(f.pos);
    dummy.rotation.copy(f.rot);
    dummy.scale.copy(f.scale);
    dummy.updateMatrix();
    foliageInst.setMatrixAt(i, dummy.matrix);
    foliageInst.setColorAt(i, f.color);
  });
  foliageInst.instanceMatrix.needsUpdate = true;
  if (foliageInst.instanceColor) foliageInst.instanceColor.needsUpdate = true;
  foliageInst.computeBoundingSphere();
  environmentGroup.add(foliageInst);

  // --- 5. Realistic Alpha-Cutout Pinnate Wetland Ferns (`dương xỉ U Minh`) & Wild Sedges ---
  const fernTex = trackTex(createFernFrondTexture(anisotropy));
  const fernFrondMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: fernTex,
      alphaTest: 0.32,
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  const fernFrondGeo = trackGeo(createArchedFernFrondGeometry());
  const fernClumps = 92;
  const frondsPerClump = 5;
  const fernInst = new THREE.InstancedMesh(fernFrondGeo, fernFrondMat, fernClumps * frondsPerClump);
  let fIdx = 0;
  let clumpCount = 0;
  const fTint = new THREE.Color();

  while (clumpCount < fernClumps) {
    const ang = rand() * Math.PI * 2;
    const r = 1.48 + rand() * 8.8;
    const cx = Math.cos(ang) * r;
    const cz = Math.sin(ang) * r;
    if (Math.abs(cx) < 1.28 && Math.abs(cz) < 1.28) continue;
    if (cx > 0.5 && cx < 2.85 && cz > 1.0 && cz < 3.45) continue;

    const clumpScale = 0.85 + rand() * 0.85; // 0.5..0.85m lush U Minh Ha wetland fern height
    const baseHue = 0.27 + (rand() - 0.5) * 0.05;
    for (let k = 0; k < frondsPerClump; k++) {
      const fAng = (k / frondsPerClump) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      dummy.position.set(cx, 0.0, cz);
      dummy.rotation.set((rand() - 0.5) * 0.16, fAng, (rand() - 0.5) * 0.14);
      const s = clumpScale * (0.82 + rand() * 0.42);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      fernInst.setMatrixAt(fIdx, dummy.matrix);

      fTint.setHSL(baseHue, 0.35 + rand() * 0.15, 0.68 + rand() * 0.26);
      fernInst.setColorAt(fIdx, fTint);
      fIdx++;
    }
    clumpCount++;
  }
  fernInst.instanceMatrix.needsUpdate = true;
  if (fernInst.instanceColor) fernInst.instanceColor.needsUpdate = true;
  fernInst.computeBoundingSphere();
  environmentGroup.add(fernInst);

  // Subtle low wetland sedge tufts (`cỏ năn`) scattered across the mossy floor
  const sedgeGeo = trackGeo(createSedgeTuftGeometry());
  const sedgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  const sedgeCount = 220;
  const sedgeInst = new THREE.InstancedMesh(sedgeGeo, sedgeMat, sedgeCount);
  let sPlaced = 0;
  while (sPlaced < sedgeCount) {
    const ang = rand() * Math.PI * 2;
    const r = 1.45 + rand() * 9.0;
    const sx = Math.cos(ang) * r;
    const sz = Math.sin(ang) * r;
    if (Math.abs(sx) < 1.25 && Math.abs(sz) < 1.25) continue;
    if (sx > 0.4 && sx < 2.9 && sz > 0.9 && sz < 3.4) continue;

    dummy.position.set(sx, 0, sz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const sc = 0.65 + rand() * 0.85;
    dummy.scale.set(sc, sc * (0.8 + rand() * 0.45), sc);
    dummy.updateMatrix();
    sedgeInst.setMatrixAt(sPlaced, dummy.matrix);

    fTint.setHSL(0.28 + (rand() - 0.5) * 0.06, 0.34 + rand() * 0.14, 0.16 + rand() * 0.11);
    sedgeInst.setColorAt(sPlaced, fTint);
    sPlaced++;
  }
  sedgeInst.instanceMatrix.needsUpdate = true;
  if (sedgeInst.instanceColor) sedgeInst.instanceColor.needsUpdate = true;
  sedgeInst.computeBoundingSphere();
  environmentGroup.add(sedgeInst);

  // 3 Fallen mossy Melaleuca logs on the forest floor for rich storytelling depth
  const logGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.115, 2.35, 12));
  logGeo.rotateZ(Math.PI / 2);
  const logConfigs: [number, number, number, number][] = [
    [-2.05, 0.075, -1.65, 0.42],
    [2.95, 0.08, -2.55, -0.68],
    [-3.45, 0.07, 1.85, 1.15],
  ];
  logConfigs.forEach(([lx, ly, lz, rotY]) => {
    const log = new THREE.Mesh(logGeo, barkMat);
    log.position.set(lx, ly, lz);
    log.rotation.y = rotY;
    log.castShadow = !isSoftwareGl;
    log.receiveShadow = true;
    environmentGroup.add(log);
  });

  // --- 6. Volumetric Sunbeams (God-Rays) & Floating Forest Mist/Pollen Motes ---
  const sunbeamGroup = new THREE.Group();
  const sunbeamTex = trackTex(createSunbeamTexture());
  const sunbeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: sunbeamTex,
      color: 0xfff0c8,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  const beamGeo = trackGeo(new THREE.PlaneGeometry(1.15, 5.2));
  const beamConfigs: [number, number, number, number, number][] = [
    [-1.4, 2.2, -1.8, 0.25, -0.34],
    [0.2, 2.3, -1.2, 0.1, -0.34],
    [1.6, 2.2, -2.2, -0.2, -0.32],
    [-2.8, 2.3, -3.2, 0.45, -0.36],
    [2.8, 2.3, -3.0, -0.4, -0.34],
    [-0.5, 2.4, -3.8, 0.0, -0.35],
  ];
  beamConfigs.forEach(([bx, by, bz, ry, rz]) => {
    const beamA = new THREE.Mesh(beamGeo, sunbeamMat);
    beamA.position.set(bx, by, bz);
    beamA.rotation.set(0.18, ry, rz);
    sunbeamGroup.add(beamA);

    const beamB = new THREE.Mesh(beamGeo, sunbeamMat);
    beamB.position.set(bx, by, bz);
    beamB.rotation.set(0.18, ry + Math.PI * 0.48, rz);
    sunbeamGroup.add(beamB);
  });
  environmentGroup.add(sunbeamGroup);

  // Floating sunlit pollen / forest mist motes
  const moteCount = 130;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (rand() - 0.5) * 9.5;
    motePos[i * 3 + 1] = 0.25 + rand() * 3.4;
    motePos[i * 3 + 2] = (rand() - 0.5) * 9.5;
  }
  const moteGeo = trackGeo(new THREE.BufferGeometry());
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteTex = trackTex(
    createRadialSpriteTexture('rgba(255,248,215,0.9)', 'rgba(255,240,190,0.4)', 'rgba(255,240,190,0)')
  );
  const moteMat = trackMat(
    new THREE.PointsMaterial({
      map: moteTex,
      size: 0.042,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const forestMotes = new THREE.Points(moteGeo, moteMat);
  environmentGroup.add(forestMotes);

  // --- 7. Flood Water Surface (Tannin-rich dark amber wetland water) ---
  const floodWaterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x322518,
      roughness: 0.12,
      metalness: 0.2,
      transparent: true,
      opacity: 0.8,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
    })
  );
  const floodWaterMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(24, 24, 16, 16)), floodWaterMat);
  floodWaterMesh.rotation.x = -Math.PI / 2;
  floodWaterMesh.position.y = -0.15;
  floodWaterMesh.visible = false;
  environmentGroup.add(floodWaterMesh);

  // --- 8. Fourier Heat Flux 3D Vector Field ---
  const fourierArrows = new THREE.Group();
  const fourierArrowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.05,
      roughness: 0.22,
      metalness: 0.25,
    })
  );
  const shaftGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.30, 12));
  const headGeo = trackGeo(new THREE.ConeGeometry(0.036, 0.088, 14));

  const arrowOffsets: [number, number, number][] = [
    [-0.28, -0.26, 0.14],
    [0.28, -0.32, 0.16],
    [-0.14, -0.58, 0.26],
  ];
  arrowOffsets.forEach(([ax, ay, az]) => {
    const single = new THREE.Group();
    const shaft = new THREE.Mesh(shaftGeo, fourierArrowMat);
    const head = new THREE.Mesh(headGeo, fourierArrowMat);
    head.position.y = 0.19;
    single.add(shaft, head);
    single.position.set(ax, ay, az);
    fourierArrows.add(single);
  });
  environmentGroup.add(fourierArrows);

  // --- 9. Subterranean Smouldering Peat Ember Core (offset to back-right peat zone beside Type K tip) ---
  const emberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc23108,
      emissive: 0xff4500,
      emissiveIntensity: 2.2,
      roughness: 0.72,
      transparent: true,
      opacity: 0.0,
    })
  );
  const peatEmberCore = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.28, 2)), emberMat);
  peatEmberCore.scale.set(1.05, 0.52, 0.92);
  peatEmberCore.position.set(0.44, -0.56, -0.26);
  environmentGroup.add(peatEmberCore);

  const peatEmberLight = new THREE.PointLight(0xff4d00, 0, 4.2, 1.5);
  peatEmberLight.position.set(0.36, -0.44, 0.14);
  environmentGroup.add(peatEmberLight);

  const surfaceFireLight = new THREE.PointLight(0xff6b1a, 0, 10.5, 1.3);
  surfaceFireLight.position.set(0.35, 1.05, 0.25);
  environmentGroup.add(surfaceFireLight);

  // --- 10. CO / CO2 Gas Diffusion Plume ---
  const gasCount = 180;
  const gasPos = new Float32Array(gasCount * 3);
  const gasVelocities = new Float32Array(gasCount);
  for (let i = 0; i < gasCount; i++) {
    gasPos[i * 3] = 0.18 + (rand() - 0.5) * 0.55;
    gasPos[i * 3 + 1] = -0.58 + rand() * 1.85;
    gasPos[i * 3 + 2] = (rand() - 0.5) * 0.52;
    gasVelocities[i] = 0.32 + rand() * 0.42;
  }
  const gasGeo = trackGeo(new THREE.BufferGeometry());
  gasGeo.setAttribute('position', new THREE.BufferAttribute(gasPos, 3));
  const gasSpriteTex = trackTex(
    createRadialSpriteTexture('rgba(255,195,95,0.95)', 'rgba(249,115,22,0.6)', 'rgba(249,115,22,0)')
  );
  const gasMat = trackMat(
    new THREE.PointsMaterial({
      map: gasSpriteTex,
      size: 0.11,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const gasParticles = new THREE.Points(gasGeo, gasMat);
  environmentGroup.add(gasParticles);

  // --- 11. Major Breakout Wildfire Flames, Sparks & Rolling Smoke ---
  const flameTex = trackTex(createFlameTongueTexture());
  const flameSprites: THREE.Sprite[] = [];
  const flameBaseData: { x: number; z: number; scale: number; phase: number; speed: number }[] = [];
  const flameCoords: [number, number, number][] = [
    [0.42, 0.18, 0.95],
    [0.72, -0.22, 1.25],
    [-0.52, -0.32, 0.95],
    [0.14, -0.58, 1.15],
    [0.95, 0.35, 1.08],
    [-0.75, 0.25, 0.92],
    [0.52, 0.62, 0.85],
    [-0.25, -0.82, 1.22],
    [1.22, -0.48, 1.35],
    [-1.12, -0.62, 1.28],
    [0.28, 0.08, 0.78],
    [-0.36, 0.14, 0.76],
    [1.55, 0.12, 1.15],
    [-1.48, 0.35, 1.12],
    [1.85, -1.25, 1.35],
    [-1.85, -1.35, 1.3],
  ];
  flameCoords.forEach(([fx, fz, sc], idx) => {
    const sMat = trackMat(
      new THREE.SpriteMaterial({
        map: flameTex,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    const sprite = new THREE.Sprite(sMat);
    sprite.position.set(fx, 0.36 * sc, fz);
    sprite.scale.set(0.74 * sc, 1.18 * sc, 1);
    environmentGroup.add(sprite);
    flameSprites.push(sprite);
    flameBaseData.push({
      x: fx,
      z: fz,
      scale: sc,
      phase: idx * 1.37,
      speed: 5.5 + (idx % 4) * 1.4,
    });
  });

  // Rising dark smoke plume
  const smokeCount = 200;
  const smokePos = new Float32Array(smokeCount * 3);
  const smokeVelocities = new Float32Array(smokeCount);
  for (let i = 0; i < smokeCount; i++) {
    smokePos[i * 3] = (rand() - 0.5) * 2.8;
    smokePos[i * 3 + 1] = 0.25 + rand() * 4.8;
    smokePos[i * 3 + 2] = (rand() - 0.5) * 2.8;
    smokeVelocities[i] = 0.55 + rand() * 0.65;
  }
  const smokeGeo = trackGeo(new THREE.BufferGeometry());
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  const smokeTex = trackTex(
    createRadialSpriteTexture('rgba(36,30,28,0.85)', 'rgba(22,20,20,0.5)', 'rgba(18,18,18,0)')
  );
  const smokeMat = trackMat(
    new THREE.PointsMaterial({
      map: smokeTex,
      size: 1.35,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    })
  );
  const smokeParticles = new THREE.Points(smokeGeo, smokeMat);
  environmentGroup.add(smokeParticles);

  // Flying wildfire ember sparks
  const sparkCount = 150;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkVelocities = new Float32Array(sparkCount);
  for (let i = 0; i < sparkCount; i++) {
    sparkPos[i * 3] = (rand() - 0.5) * 3.0;
    sparkPos[i * 3 + 1] = 0.1 + rand() * 4.2;
    sparkPos[i * 3 + 2] = (rand() - 0.5) * 3.0;
    sparkVelocities[i] = 0.85 + rand() * 1.1;
  }
  const sparkGeo = trackGeo(new THREE.BufferGeometry());
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xffa500,
      size: 0.062,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const emberSparks = new THREE.Points(sparkGeo, sparkMat);
  environmentGroup.add(emberSparks);

  return {
    environmentGroup,
    soilCutawayGroup,
    soilMaterials,
    forestFloor,
    groundMat,
    skyUniforms,
    sunbeamGroup,
    sunbeamMat,
    forestMotes,
    floodWaterMesh,
    waterTablePlane,
    waterTableMat,
    fourierArrows,
    fourierArrowMat,
    peatEmberCore,
    peatEmberLight,
    surfaceFireLight,
    gasParticles,
    gasVelocities,
    flameSprites,
    flameBaseData,
    smokeParticles,
    smokeVelocities,
    emberSparks,
    sparkVelocities,
    disposables: {
      geometries,
      materials,
      textures,
    },
  };
}
