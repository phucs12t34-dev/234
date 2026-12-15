import * as THREE from 'three';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context for procedural texture.');
  }
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function makeRng(seedInit: number): () => number {
  let s = seedInit;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Monocrystalline solar cell grid with busbars, silicon micro-texture & chamfered wafers */
export function createSolarPanelTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 384);

  ctx.fillStyle = '#141d28';
  ctx.fillRect(0, 0, 512, 384);

  const pad = 16;
  const cols = 4;
  const rows = 3;
  const cellW = (512 - pad * 2) / cols;
  const cellH = (384 - pad * 2) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = pad + c * cellW + 3;
      const y = pad + r * cellH + 3;
      const w = cellW - 6;
      const h = cellH - 6;

      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, '#0a1f3d');
      grad.addColorStop(0.45, '#12345e');
      grad.addColorStop(1, '#07172e');
      ctx.fillStyle = grad;

      const ch = 8;
      ctx.beginPath();
      ctx.moveTo(x + ch, y);
      ctx.lineTo(x + w - ch, y);
      ctx.lineTo(x + w, y + ch);
      ctx.lineTo(x + w, y + h - ch);
      ctx.lineTo(x + w - ch, y + h);
      ctx.lineTo(x + ch, y + h);
      ctx.lineTo(x, y + h - ch);
      ctx.lineTo(x, y + ch);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(186, 214, 245, 0.24)';
      ctx.lineWidth = 1;
      for (let fy = y + 5; fy < y + h - 4; fy += 5) {
        ctx.beginPath();
        ctx.moveTo(x + 2, fy);
        ctx.lineTo(x + w - 2, fy);
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(220, 232, 245, 0.85)';
      ctx.fillRect(x + w * 0.28, y, 2.5, h);
      ctx.fillRect(x + w * 0.72, y, 2.5, h);
    }
  }

  ctx.fillStyle = '#cbd5e1';
  for (let r = 1; r < rows; r++) {
    for (let c = 1; c < cols; c++) {
      const cx = pad + c * cellW;
      const cy = pad + r * cellH;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 6);
      ctx.lineTo(cx + 6, cy);
      ctx.lineTo(cx, cy + 6);
      ctx.lineTo(cx - 6, cy);
      ctx.closePath();
      ctx.fill();
    }
  }

  return finalizeTexture(canvas, anisotropy, true);
}

/** Detailed FR-4 emerald PCB texture with copper traces, gold pads, SMD silkscreen */
export function createPcbTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 384);

  ctx.fillStyle = '#093f2a';
  ctx.fillRect(0, 0, 512, 384);

  ctx.strokeStyle = '#126344';
  ctx.lineWidth = 3;
  for (let i = 24; i < 490; i += 20) {
    ctx.beginPath();
    ctx.moveTo(i, 20);
    ctx.lineTo(i, 120);
    ctx.lineTo(i + 16, 136);
    ctx.lineTo(i + 16, 360);
    ctx.stroke();
  }

  ctx.strokeStyle = '#1d8a5e';
  ctx.lineWidth = 4;
  const traces: [number, number, number, number, number, number][] = [
    [60, 100, 180, 100, 210, 130],
    [60, 114, 174, 114, 204, 144],
    [60, 128, 168, 128, 198, 158],
    [280, 200, 380, 200, 415, 235],
    [280, 216, 372, 216, 408, 252],
    [130, 290, 260, 290, 290, 260],
  ];
  traces.forEach(([x1, y1, x2, y2, x3, y3]) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();
  });

  ctx.strokeStyle = 'rgba(241, 245, 249, 0.88)';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, 488, 360);
  ctx.strokeRect(36, 42, 150, 115);
  ctx.strokeRect(210, 42, 112, 100);
  ctx.strokeRect(344, 42, 130, 100);
  ctx.strokeRect(36, 190, 185, 152);
  ctx.strokeRect(245, 190, 110, 152);
  ctx.strokeRect(374, 190, 100, 152);

  const holes = [
    [26, 26],
    [486, 26],
    [26, 358],
    [486, 358],
  ];
  holes.forEach(([hx, hy]) => {
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.arc(hx, hy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#071c14';
    ctx.beginPath();
    ctx.arc(hx, hy, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = '#eab308';
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.arc(392 + (i % 2) * 18, 212 + Math.floor(i / 2) * 20, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('EMBERROOT V2.1 CORE PCB', 150, 32);
  ctx.font = 'bold 12px monospace';
  ctx.fillText('ESP32-WROOM-32U', 46, 174);
  ctx.fillText('SX1278 LoRa', 222, 160);
  ctx.fillText('SCD41 / CO', 362, 160);
  ctx.fillText('TP4056 + AO3401', 246, 356);
  ctx.fillText('1-WIRE / M8', 382, 356);

  return finalizeTexture(canvas, anisotropy, true);
}

/** Photorealistic peeling papery Melaleuca (cây tràm U Minh) bark with mossy wet base */
export function createMelaleucaBarkTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const W = 512;
  const H = 1024;
  const [cColor, ctx] = createCanvas(W, H);
  const [cBump, bCtx] = createCanvas(W, H);

  // Warm fibrous brownish-grey underbark base
  const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
  baseGrad.addColorStop(0, '#726552');
  baseGrad.addColorStop(0.75, '#645643');
  baseGrad.addColorStop(1, '#393224'); // damp mossy lower trunk
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  bCtx.fillStyle = '#686868';
  bCtx.fillRect(0, 0, W, H);

  const rand = makeRng(4219);

  // Deep vertical bark crevices
  for (let i = 0; i < 140; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const w = 2 + rand() * 5;
    const h = 80 + rand() * 260;
    ctx.fillStyle = `rgba(26, 20, 14, ${0.35 + rand() * 0.4})`;
    ctx.fillRect(x, y, w, h);
    bCtx.fillStyle = `rgb(${20 + Math.floor(rand() * 30)},${20 + Math.floor(rand() * 30)},${20 + Math.floor(rand() * 30)})`;
    bCtx.fillRect(x, y, w, h);
  }

  // Layered ragged peeling paper-bark flakes (iconic Melaleuca cajuputi)
  for (let i = 0; i < 420; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const w = 8 + rand() * 26;
    const h = 45 + rand() * 190;
    const wetFactor = Math.max(0, (y - H * 0.72) / (H * 0.28));
    const lum = (118 + rand() * 68) * (1 - wetFactor * 0.45);
    const r = Math.floor(lum);
    const g = Math.floor(lum * (0.91 - rand() * 0.04));
    const b = Math.floor(lum * (0.76 - rand() * 0.06));

    // Drop shadow under peeling flake
    ctx.fillStyle = 'rgba(22, 16, 11, 0.42)';
    ctx.fillRect(x + 2, y + 3, w, h);

    // Paper flake body with vertical fibrous grain
    const fg = ctx.createLinearGradient(x, y, x + w, y);
    fg.addColorStop(0, `rgb(${Math.max(20, r - 18)}, ${Math.max(18, g - 18)}, ${Math.max(14, b - 16)})`);
    fg.addColorStop(0.35, `rgb(${r}, ${g}, ${b})`);
    fg.addColorStop(0.85, `rgb(${Math.min(220, r + 14)}, ${Math.min(210, g + 12)}, ${Math.min(190, b + 8)})`);
    fg.addColorStop(1, `rgb(${Math.max(20, r - 35)}, ${Math.max(18, g - 35)}, ${Math.max(14, b - 30)})`);
    ctx.fillStyle = fg;
    ctx.fillRect(x, y, w, h);

    // Fine vertical fibers inside flake
    ctx.strokeStyle = 'rgba(55, 42, 30, 0.22)';
    ctx.lineWidth = 1;
    for (let fx = x + 3; fx < x + w - 2; fx += 4) {
      ctx.beginPath();
      ctx.moveTo(fx, y);
      ctx.lineTo(fx + (rand() - 0.5) * 3, y + h);
      ctx.stroke();
    }

    const bVal = Math.floor(120 + rand() * 115);
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fillRect(x, y, w, h);
    bCtx.fillStyle = '#181818';
    bCtx.fillRect(x + w - 2.5, y, 2.5, h);
  }

  // Subtle green lichen & wetland moss splotches near bottom 28% of trunk
  for (let i = 0; i < 120; i++) {
    const x = rand() * W;
    const y = H * 0.68 + rand() * (H * 0.32);
    const rx = 6 + rand() * 24;
    const ry = 10 + rand() * 38;
    ctx.fillStyle = `rgba(${34 + Math.floor(rand() * 26)}, ${58 + Math.floor(rand() * 32)}, ${24 + Math.floor(rand() * 16)}, ${0.28 + rand() * 0.35})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: finalizeTexture(cColor, anisotropy, true, 1, 1),
    bumpMap: finalizeTexture(cBump, anisotropy, false, 1, 1),
  };
}

/** Photorealistic alpha-cutout Melaleuca (lá tràm) canopy branchlet foliage cluster (512x512 RGBA) */
export function createMelaleucaFoliageTexture(anisotropy: number): THREE.CanvasTexture {
  const S = 512;
  const [canvas, ctx] = createCanvas(S, S);
  ctx.clearRect(0, 0, S, S);

  const rand = makeRng(7717);

  // Woody dark-brown twigs fanning out from center
  ctx.strokeStyle = '#3b2c1e';
  ctx.lineCap = 'round';
  const branches: [number, number, number, number][] = [];
  for (let i = 0; i < 11; i++) {
    const ang = (i / 11) * Math.PI * 2 + (rand() - 0.5) * 0.32;
    const len = 145 + rand() * 75;
    const x1 = S / 2 + Math.cos(ang) * 16;
    const y1 = S / 2 + Math.sin(ang) * 16;
    const x2 = S / 2 + Math.cos(ang) * len;
    const y2 = S / 2 + Math.sin(ang) * len;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2 + (rand() - 0.5) * 28, (y1 + y2) / 2 + (rand() - 0.5) * 28, x2, y2);
    ctx.stroke();
    branches.push([x1, y1, x2, y2]);
  }

  // Draw 290 overlapping narrow lanceolate Melaleuca leaves (deep shadow inner -> sunlit olive outer)
  const drawLeaf = (cx: number, cy: number, ang: number, len: number, wid: number, depth: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);

    // Botanical shading: inner shadow deep forest green, outer sunlit olive-emerald
    const r = Math.floor(22 + depth * 42 + rand() * 14);
    const g = Math.floor(48 + depth * 64 + rand() * 18);
    const b = Math.floor(20 + depth * 22 + rand() * 10);

    const grad = ctx.createLinearGradient(-len * 0.5, 0, len * 0.5, 0);
    grad.addColorStop(0, `rgb(${Math.max(10, r - 12)}, ${Math.max(22, g - 18)}, ${Math.max(8, b - 8)})`);
    grad.addColorStop(0.55, `rgb(${r}, ${g}, ${b})`);
    grad.addColorStop(1, `rgb(${Math.min(180, r + 24)}, ${Math.min(205, g + 28)}, ${Math.min(110, b + 12)})`);
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0);
    ctx.quadraticCurveTo(0, -wid, len * 0.5, 0);
    ctx.quadraticCurveTo(0, wid, -len * 0.5, 0);
    ctx.closePath();
    ctx.fill();

    // Fine central leaf midrib vein
    ctx.strokeStyle = `rgba(${Math.min(220, r + 40)}, ${Math.min(235, g + 45)}, ${Math.min(140, b + 20)}, 0.45)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-len * 0.45, 0);
    ctx.lineTo(len * 0.45, 0);
    ctx.stroke();

    ctx.restore();
  };

  for (let pass = 0; pass < 3; pass++) {
    const count = pass === 0 ? 110 : pass === 1 ? 105 : 85;
    for (let i = 0; i < count; i++) {
      const br = branches[Math.floor(rand() * branches.length)];
      const t = 0.1 + rand() * 0.92;
      const bx = br[0] + (br[2] - br[0]) * t + (rand() - 0.5) * 46;
      const by = br[1] + (br[3] - br[1]) * t + (rand() - 0.5) * 46;
      const dist = Math.hypot(bx - S / 2, by - S / 2);
      if (dist > S * 0.46) continue;
      const ang = Math.atan2(by - S / 2, bx - S / 2) + (rand() - 0.5) * 1.45;
      const len = 34 + rand() * 34;
      const wid = 6.5 + rand() * 5.5;
      const depth = pass * 0.35 + (dist / (S * 0.48)) * 0.25;
      drawLeaf(bx, by, ang, len, wid, Math.min(1, depth));
    }
  }

  return finalizeTexture(canvas, anisotropy, true);
}

/** Photorealistic alpha-cutout pinnate wetland fern frond (dương xỉ rừng tràm, 512x512 RGBA) */
export function createFernFrondTexture(anisotropy: number): THREE.CanvasTexture {
  const W = 256;
  const H = 512;
  const [canvas, ctx] = createCanvas(W, H);
  ctx.clearRect(0, 0, W, H);

  const rand = makeRng(3109);

  // Central arching green-brown rachis stem
  ctx.strokeStyle = '#365424';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(W / 2, H - 6);
  ctx.quadraticCurveTo(W / 2 + 8, H * 0.48, W / 2 - 4, 18);
  ctx.stroke();

  // 20 pairs of finely serrated fern pinnae (leaflets) tapering toward tip
  const pairs = 20;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = H - 36 - t * (H - 64);
    const stemX = W / 2 + Math.sin(t * Math.PI) * 5;
    // Natural lanceolate silhouette (widest near lower-mid frond, tapering cleanly to tip)
    const span = Math.sin(Math.pow(t, 0.72) * Math.PI) * 106 + (1 - t) * 18;
    const wid = 7.5 + (1 - t) * 5.5;

    for (const side of [-1, 1]) {
      const ang = side * (0.28 + t * 0.32) + (rand() - 0.5) * 0.06;
      ctx.save();
      ctx.translate(stemX, y);
      ctx.rotate(side > 0 ? -ang : Math.PI + ang);

      const shade = 0.72 + t * 0.32 + (rand() - 0.5) * 0.1;
      const gGrad = ctx.createLinearGradient(0, 0, span, 0);
      gGrad.addColorStop(0, `rgb(${Math.floor(28 * shade)}, ${Math.floor(66 * shade)}, ${Math.floor(22 * shade)})`);
      gGrad.addColorStop(0.6, `rgb(${Math.floor(48 * shade)}, ${Math.floor(98 * shade)}, ${Math.floor(32 * shade)})`);
      gGrad.addColorStop(1, `rgb(${Math.floor(78 * shade)}, ${Math.floor(126 * shade)}, ${Math.floor(42 * shade)})`);
      ctx.fillStyle = gGrad;

      // Sub-lobes along each pinna for botanical realism
      ctx.beginPath();
      ctx.moveTo(0, 0);
      const steps = 6;
      for (let s = 1; s <= steps; s++) {
        const st = s / steps;
        const px = st * span;
        const pw = wid * (1 - st * 0.82);
        ctx.quadraticCurveTo(px - span / (steps * 2), -pw * 1.15, px, -pw * 0.45);
      }
      ctx.lineTo(span + 4, 0);
      for (let s = steps; s >= 1; s--) {
        const st = s / steps;
        const px = st * span;
        const pw = wid * (1 - st * 0.82);
        ctx.quadraticCurveTo(px - span / (steps * 2), pw * 1.15, px, pw * 0.45);
      }
      ctx.closePath();
      ctx.fill();

      // Pinna vein
      ctx.strokeStyle = 'rgba(130, 175, 76, 0.38)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(span * 0.88, 0);
      ctx.stroke();

      ctx.restore();
    }
  }

  return finalizeTexture(canvas, anisotropy, true);
}

/** High-resolution organic U Minh wetland forest floor (1024x1024 Albedo + Bump) */
export function createForestFloorTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const S = 1024;
  const [cColor, ctx] = createCanvas(S, S);
  const [cBump, bCtx] = createCanvas(S, S);

  ctx.fillStyle = '#252a19';
  ctx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#6c6c6c';
  bCtx.fillRect(0, 0, S, S);

  const rand = makeRng(9187);

  // Soft multi-scale damp humic peat, dark loam, and velvet moss gradients
  for (let i = 0; i < 420; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 24 + rand() * 88;
    const type = rand();
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    if (type > 0.55) {
      // Rich dark forest moss
      const mg = 44 + Math.floor(rand() * 34);
      grad.addColorStop(0, `rgba(${Math.floor(mg * 0.65)}, ${mg}, ${Math.floor(mg * 0.38)}, 0.42)`);
      grad.addColorStop(1, 'rgba(30, 48, 22, 0)');
    } else if (type > 0.22) {
      // Damp dark peat soil
      const br = 36 + Math.floor(rand() * 26);
      grad.addColorStop(0, `rgba(${br}, ${Math.floor(br * 0.72)}, ${Math.floor(br * 0.48)}, 0.55)`);
      grad.addColorStop(1, 'rgba(32, 22, 14, 0)');
    } else {
      // Decaying leaf litter warm umber
      grad.addColorStop(0, 'rgba(72, 50, 28, 0.38)');
      grad.addColorStop(1, 'rgba(52, 34, 18, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = Math.floor(60 + rand() * 95);
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.75, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Scattered fine twigs & rootlets
  ctx.lineCap = 'round';
  for (let i = 0; i < 240; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const ang = rand() * Math.PI * 2;
    const len = 18 + rand() * 52;
    ctx.strokeStyle = `rgba(${56 + Math.floor(rand() * 32)}, ${42 + Math.floor(rand() * 24)}, ${26 + Math.floor(rand() * 14)}, 0.65)`;
    ctx.lineWidth = 1.5 + rand() * 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();

    bCtx.strokeStyle = '#c0c0c0';
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bCtx.stroke();
  }

  // 2,200 crisp fallen narrow Melaleuca leaves (realistic dense forest duff!)
  for (let i = 0; i < 2200; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const ang = rand() * Math.PI * 2;
    const len = 8 + rand() * 16;
    const wid = 1.6 + rand() * 1.8;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    const kind = rand();
    if (kind > 0.45) {
      // Dry golden-brown fallen tràm leaf
      ctx.fillStyle = `rgba(${98 + Math.floor(rand() * 48)}, ${68 + Math.floor(rand() * 32)}, ${34 + Math.floor(rand() * 18)}, 0.75)`;
    } else if (kind > 0.18) {
      // Dark decaying reddish-brown leaf
      ctx.fillStyle = `rgba(${64 + Math.floor(rand() * 30)}, ${38 + Math.floor(rand() * 18)}, ${22 + Math.floor(rand() * 12)}, 0.78)`;
    } else {
      // Fresh fallen olive-green leaf
      ctx.fillStyle = `rgba(${52 + Math.floor(rand() * 28)}, ${76 + Math.floor(rand() * 30)}, ${32 + Math.floor(rand() * 16)}, 0.68)`;
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, len * 0.5, wid, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    bCtx.save();
    bCtx.translate(x, y);
    bCtx.rotate(ang);
    bCtx.fillStyle = '#d4d4d4';
    bCtx.fillRect(-len * 0.4, -1, len * 0.8, 2);
    bCtx.restore();
  }

  return {
    map: finalizeTexture(cColor, anisotropy, true, 8, 8),
    bumpMap: finalizeTexture(cBump, anisotropy, false, 8, 8),
  };
}

/** 3-layer U Minh Ha (Ca Mau) geological cutaway texture mapped 1:1 to 0..-1.50m (1024x1024 Albedo + Bump) */
export function createGeologicalStrataTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const S = 1024;
  const [cColor, ctx] = createCanvas(S, S);
  const [cBump, bCtx] = createCanvas(S, S);

  // Exact metric mapping over 1.50m pit depth:
  // 0 .. -0.10m (0..68px): Duff / Melaleuca dry leaf litter + surface roots
  // -0.10 .. -1.20m (68..819px): Organic U Minh peat (40-60% carbon, pH 3.5-4.5)
  // -1.20 .. -1.50m (819..1024px): Basal grey-blue ancient marine clay (non-combustible)
  const duffEnd = 68;
  const peatEnd = 819;

  const duffGrad = ctx.createLinearGradient(0, 0, 0, duffEnd);
  duffGrad.addColorStop(0, '#503922');
  duffGrad.addColorStop(1, '#342314');
  ctx.fillStyle = duffGrad;
  ctx.fillRect(0, 0, S, duffEnd);

  const peatGrad = ctx.createLinearGradient(0, duffEnd, 0, peatEnd);
  peatGrad.addColorStop(0, '#291a11');
  peatGrad.addColorStop(0.45, '#1e130c');
  peatGrad.addColorStop(1, '#150d09');
  ctx.fillStyle = peatGrad;
  ctx.fillRect(0, duffEnd, S, peatEnd - duffEnd);

  const clayGrad = ctx.createLinearGradient(0, peatEnd, 0, S);
  clayGrad.addColorStop(0, '#465866');
  clayGrad.addColorStop(0.4, '#3a4a57');
  clayGrad.addColorStop(1, '#2b3742');
  ctx.fillStyle = clayGrad;
  ctx.fillRect(0, peatEnd, S, S - peatEnd);

  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, S, S);

  const rand = makeRng(1337);

  // Dense dry Melaleuca leaves & roots compressed in 0..10 cm duff layer
  for (let i = 0; i < 320; i++) {
    const x = rand() * S;
    const y = rand() * duffEnd;
    const w = 10 + rand() * 34;
    const h = 2 + rand() * 4;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(130, 92, 48, 0.55)' : 'rgba(65, 44, 24, 0.65)';
    ctx.fillRect(x, y, w, h);
    bCtx.fillStyle = '#c8c8c8';
    bCtx.fillRect(x, y, w, h);
  }

  // Rich fibrous organic roots, woody carbon fragments & capillary pores in 10..120 cm peat
  for (let i = 0; i < 1850; i++) {
    const x = rand() * S;
    const y = duffEnd + rand() * (peatEnd - duffEnd - 6);
    const w = 14 + rand() * 72;
    const h = 2 + rand() * 5.5;
    ctx.fillStyle = rand() > 0.48 ? 'rgba(98, 66, 40, 0.46)' : 'rgba(12, 7, 4, 0.6)';
    ctx.fillRect(x, y, w, h);

    const bVal = rand() > 0.5 ? 190 : 38;
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fillRect(x, y, w, h);
  }

  // Smooth dense mottled blue-grey marine clay veins (>120 cm)
  for (let i = 0; i < 240; i++) {
    const x = rand() * S;
    const y = peatEnd + 4 + rand() * (S - peatEnd - 8);
    const rx = 18 + rand() * 65;
    const ry = 4 + rand() * 14;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(92, 114, 130, 0.24)' : 'rgba(34, 46, 56, 0.32)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hanging roots inside duff & upper peat
  ctx.strokeStyle = 'rgba(122, 90, 58, 0.58)';
  for (let i = 0; i < 95; i++) {
    const rx = rand() * S;
    const ry = 12 + rand() * 260;
    ctx.lineWidth = 1.5 + rand() * 3;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.bezierCurveTo(
      rx + (rand() - 0.5) * 45,
      ry + 35,
      rx + (rand() - 0.5) * 65,
      ry + 75,
      rx + (rand() - 0.5) * 40,
      ry + 120
    );
    ctx.stroke();
  }

  // Organic wavy strata transition seams at -10cm and -120cm
  const drawWavySeam = (baseY: number, strokeCol: string) => {
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let x = 0; x <= S; x += 24) {
      const y = baseY + Math.sin(x * 0.018) * 5 + Math.cos(x * 0.042) * 2.5;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  drawWavySeam(duffEnd, 'rgba(214, 180, 140, 0.38)');
  drawWavySeam(peatEnd, 'rgba(148, 178, 200, 0.48)');

  return {
    map: finalizeTexture(cColor, anisotropy, true),
    bumpMap: finalizeTexture(cBump, anisotropy, false),
  };
}

/** Depth scale ruler mounted beside the U Minh Ha (Ca Mau) 1.50m geological cutaway */
export function createDepthRulerTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(320, 640);
  ctx.fillStyle = 'rgba(10, 17, 25, 0.92)';
  ctx.fillRect(0, 0, 320, 640);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, 316, 636);

  // Header band
  ctx.fillStyle = '#182636';
  ctx.fillRect(3, 3, 314, 44);
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('ĐỊA TẦNG VQG U MINH HẠ · CÀ MAU', 16, 23);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px monospace';
  ctx.fillText('Đất phèn pH 3.5–4.5 · C hữu cơ 40–60%', 16, 40);

  // Scale maps 0..-150 cm into y: 62..612 (550px)
  const cmToY = (cm: number) => 62 + (cm / 150) * 550;

  // Color-coded strata bar along left edge
  ctx.fillStyle = '#78522d';
  ctx.fillRect(10, cmToY(0), 8, cmToY(10) - cmToY(0));
  ctx.fillStyle = '#4a2c18';
  ctx.fillRect(10, cmToY(10), 8, cmToY(120) - cmToY(10));
  ctx.fillStyle = '#5c768a';
  ctx.fillRect(10, cmToY(120), 8, cmToY(150) - cmToY(120));

  const marks: { cm: number; label: string; sub: string; color: string }[] = [
    { cm: 0, label: '0 cm', sub: 'Thảm mục lá tràm & rễ nổi', color: '#a3e635' },
    { cm: 10, label: '-10 cm', sub: 'T1 DS18B20 · Đỉnh than bùn', color: '#38bdf8' },
    { cm: 40, label: '-40 cm', sub: 'T2 + Type K · Ngưỡng WTD', color: '#f59e0b' },
    { cm: 80, label: '-80 cm', sub: 'T3 DS18B20 · Lõi than bùn sâu', color: '#fb923c' },
    { cm: 120, label: '-120 cm', sub: 'Ranh giới sét ngập mặn cổ', color: '#94a3b8' },
    { cm: 148, label: '-150 cm', sub: 'Sét xám xanh (không cháy)', color: '#64748b' },
  ];

  marks.forEach((m) => {
    const y = cmToY(m.cm);
    ctx.strokeStyle = m.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(44, y);
    ctx.stroke();

    ctx.fillStyle = m.color;
    ctx.font = 'bold 18px monospace';
    ctx.fillText(m.label, 52, y + 5);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText(m.sub, 52, y + 22);
  });

  return finalizeTexture(canvas, anisotropy, true);
}

/** 360-degree misty dark-emerald distant U Minh Ha Melaleuca forest silhouette horizon wall */
export function createDistantForestBackdropTexture(anisotropy: number): THREE.CanvasTexture {
  const W = 1024;
  const H = 256;
  const [canvas, ctx] = createCanvas(W, H);
  ctx.clearRect(0, 0, W, H);

  const rand = makeRng(8088);

  // Far hazy blue-green treeline silhouette
  ctx.fillStyle = '#1b3124';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 12) {
    const crownH = 84 + Math.sin(x * 0.04) * 20 + Math.cos(x * 0.11) * 14 + rand() * 18;
    ctx.lineTo(x, H - crownH);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  // Closer dense crowded U Minh Melaleuca vertical trunks & overlapping crowns
  for (let i = 0; i < 110; i++) {
    const x = rand() * W;
    const h = 95 + rand() * 115;
    const w = 3 + rand() * 5;
    // Pale-brown ghostly distant Melaleuca paperbark trunk
    ctx.fillStyle = `rgba(${78 + Math.floor(rand() * 34)}, ${76 + Math.floor(rand() * 28)}, ${58 + Math.floor(rand() * 20)}, 0.55)`;
    ctx.fillRect(x, H - h * 0.85, w, h * 0.85);

    // Dense dark-olive canopy tuft at top
    const rad = 18 + rand() * 26;
    const g = 34 + Math.floor(rand() * 28);
    ctx.fillStyle = `rgba(${Math.floor(g * 0.55)}, ${g}, ${Math.floor(g * 0.48)}, 0.92)`;
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, H - h, rad * 1.1, rad * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deep shadowy dense wetland undergrowth along the ground line
  const botGrad = ctx.createLinearGradient(0, H * 0.58, 0, H);
  botGrad.addColorStop(0, 'rgba(16, 30, 18, 0)');
  botGrad.addColorStop(0.55, 'rgba(16, 30, 18, 0.72)');
  botGrad.addColorStop(1, 'rgba(12, 22, 14, 0.98)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, H * 0.58, W, H * 0.42);

  return finalizeTexture(canvas, anisotropy, true, 3, 1);
}

/** Sensirion SCD41 Photoacoustic CO2 Breakout PCB texture (purple/emerald with silkscreen & gold I2C pads) */
export function createScd41BreakoutTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#3b155e'; // Iconic Sensirion/SparkFun purple breakout PCB
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#6b2fa0';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 240, 240);

  // Copper routing traces
  ctx.strokeStyle = '#5a2287';
  ctx.lineWidth = 5;
  for (let i = 0; i < 4; i++) {
    const px = 44 + i * 54;
    ctx.beginPath();
    ctx.moveTo(px, 215);
    ctx.lineTo(px, 165);
    ctx.lineTo(128 + (i - 1.5) * 26, 130);
    ctx.stroke();
  }

  // 4 Gold I2C through-hole solder pads (GND, 3V3, SDA, SCL)
  const padLabels = ['GND', '3V3', 'SDA', 'SCL'];
  padLabels.forEach((lbl, idx) => {
    const px = 44 + idx * 54;
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(px, 218, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#140821';
    ctx.beginPath();
    ctx.arc(px, 218, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(lbl, px - 17, 192);
  });

  // Silkscreen title
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('SCD41 CO2', 58, 42);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('SENSIRION NDIR · I2C', 42, 62);

  return finalizeTexture(canvas, anisotropy, true);
}

/** Winsen ME3-CO Electrochemical CO Sensor wrap label texture */
export function createMe3CoLabelTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 192);
  ctx.fillStyle = '#e8edf2';
  ctx.fillRect(0, 0, 512, 192);

  // Industrial navy-blue top & bottom registration stripes
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(0, 14, 512, 28);
  ctx.fillRect(0, 154, 512, 16);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('WINSEN ELECTROCHEMICAL CELL   ·   WINSEN', 22, 34);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText('ME3-CO', 24, 96);
  ctx.fillText('ME3-CO', 280, 96);

  ctx.fillStyle = '#b45309';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('0–1000 ppm CO', 24, 130);
  ctx.fillText('0–1000 ppm CO', 280, 130);

  // Serial barcode ticks
  ctx.fillStyle = '#334155';
  for (let bx = 198; bx < 258; bx += 5) {
    ctx.fillRect(bx, 60, bx % 10 === 0 ? 3 : 1.5, 72);
  }

  return finalizeTexture(canvas, anisotropy, true);
}

/** Fine sintered stainless-steel gas diffusion mesh texture (ME3-CO bottom face & ePTFE protective mesh) */
export function createSinteredMeshTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#7c8794';
  ctx.fillRect(0, 0, 256, 256);

  // Fine hexagonal micro-perforation grid
  for (let y = 8; y < 256; y += 12) {
    for (let x = 8; x < 256; x += 12) {
      const ox = (Math.floor(y / 12) % 2) * 6;
      ctx.fillStyle = '#1e2630';
      ctx.beginPath();
      ctx.arc(x + ox, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  return finalizeTexture(canvas, anisotropy, true);
}

/** Hydrophobic Gore-Tex ePTFE breathable micro-porous membrane texture */
export function createEptfeMembraneTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#f4f7fb';
  ctx.fillRect(0, 0, 256, 256);

  const rand = makeRng(6113);
  ctx.strokeStyle = 'rgba(180, 196, 214, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 360; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const len = 10 + rand() * 28;
    const ang = rand() * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Concentric pressure ring indentation
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(128, 128, 86, 0, Math.PI * 2);
  ctx.stroke();

  return finalizeTexture(canvas, anisotropy, true);
}

/** Capacitive Soil Moisture v1.2 anti-acid epoxy blade texture with gold interdigitated comb electrodes */
export function createCapacitiveMoistureTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 224);
  // Matte black corrosion-proof solder mask (resists U Minh acid sulfate pH 3.5-4.5)
  ctx.fillStyle = '#11161d';
  ctx.fillRect(0, 0, 512, 224);

  // Subtle metallic border
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 216);

  // Interdigitated gold-copper capacitive comb electrodes spanning sensing zone (x: 150..492)
  ctx.fillStyle = '#d4a33b';
  // Left & right longitudinal busbars
  ctx.fillRect(156, 26, 324, 14);
  ctx.fillRect(156, 184, 324, 14);
  // Alternating interdigitated sensing fingers
  for (let fx = 172; fx <= 466; fx += 24) {
    ctx.fillRect(fx, 40, 10, 114);
    ctx.fillRect(fx + 12, 70, 10, 114);
  }
  // Thin translucent epoxy overcoat tint over comb electrodes
  ctx.fillStyle = 'rgba(15, 23, 34, 0.34)';
  ctx.fillRect(150, 20, 340, 184);

  // White calibration MAX DEPTH warning line & silkscreen
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(142, 16);
  ctx.lineTo(142, 208);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('CAPACITIVE v2.1', 16, 42);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('ANTI-ACID pH3.5', 16, 64);

  // TLC555 SMD oscillator & conditioning circuitry pads on head side
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(28, 86, 52, 42);
  ctx.fillStyle = '#e2e8f0';
  for (let p = 0; p < 4; p++) {
    ctx.fillRect(20, 90 + p * 10, 8, 5);
    ctx.fillRect(80, 90 + p * 10, 8, 5);
  }
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('TLC555', 32, 112);

  // Vertical "MAX DEPTH" label
  ctx.save();
  ctx.translate(132, 178);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('MAX DEPTH ▲', 0, 0);
  ctx.restore();

  return finalizeTexture(canvas, anisotropy, true);
}

/** ANSI Standard Yellow Type-K Thermocouple Connector silkscreen texture */
export function createTypeKConnectorTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 128);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 256, 128);

  ctx.strokeStyle = '#854d0e';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = '#1c1917';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText('K', 26, 66);

  ctx.font = 'bold 20px monospace';
  ctx.fillText('TYPE K · 1200°C', 74, 48);
  ctx.font = 'bold 16px monospace';
  ctx.fillText('Cr(+)   Al(-)', 74, 86);
  ctx.fillText('ANSI THERMOCOUPLE', 26, 112);

  return finalizeTexture(canvas, anisotropy, true);
}

/** JSN-SR04T Waterproof Ultrasonic Transducer brushed-aluminum concentric acoustic face */
export function createUltrasonicFaceTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
  grad.addColorStop(0, '#eef4f9');
  grad.addColorStop(0.55, '#cbd5e1');
  grad.addColorStop(0.85, '#64748b');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Concentric acoustic impedance matching grooves
  const radii = [26, 52, 78, 102, 118];
  radii.forEach((r, idx) => {
    ctx.strokeStyle = idx % 2 === 0 ? 'rgba(30, 41, 59, 0.72)' : 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = idx === radii.length - 1 ? 8 : 3.5;
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('40kHz', 102, 134);

  return finalizeTexture(canvas, anisotropy, true);
}

/** Laser-etched stainless depth collar band (T1 -10cm, T2 -40cm, T3 -80cm) */
export function createDepthCollarTexture(
  anisotropy: number,
  depthLabel: string,
  accentHex: string
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 96);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 512, 96);

  // Machined metallic sheen lines
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, 512, 12);
  ctx.fillRect(0, 84, 512, 12);

  // High-contrast engraved band
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 20, 512, 56);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 20, 512, 6);
  ctx.fillRect(0, 70, 512, 6);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 28px monospace';
  ctx.fillText(depthLabel, 24, 58);
  ctx.fillText(depthLabel, 276, 58);

  return finalizeTexture(canvas, anisotropy, true);
}

/** Knurled stainless bump texture for M8 aviation connectors & SMA bulkheads */
export function createKnurledBumpTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  ctx.fillStyle = '#666666';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#dfdfdf';
  ctx.lineWidth = 2;
  for (let i = -128; i < 256; i += 10) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + 128, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
  }
  return finalizeTexture(canvas, anisotropy, false, 3, 2);
}

/** Subtle micro-textured industrial polymer bump texture for ABS IP67 enclosure */
export function createPolymerMicroGrainTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const rand = makeRng(5521);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2600; i++) {
    const v = 104 + Math.floor(rand() * 48);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * 128, rand() * 128, 2, 2);
  }
  return finalizeTexture(canvas, anisotropy, false, 4, 4);
}

/** Soft volumetric god-ray light shaft texture piercing through dense forest canopy */
export function createSunbeamTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 256);
  ctx.clearRect(0, 0, 128, 256);

  const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0, 'rgba(255, 246, 214, 0)');
  vGrad.addColorStop(0.18, 'rgba(255, 244, 206, 0.22)');
  vGrad.addColorStop(0.75, 'rgba(255, 236, 185, 0.12)');
  vGrad.addColorStop(1, 'rgba(255, 230, 175, 0)');

  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 128, 256);

  // Soft horizontal feathering so beam edges fade smoothly
  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  hGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
  hGrad.addColorStop(0.65, 'rgba(255,255,255,0.85)');
  hGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 128, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Soft radial glow texture for fire, smoke, gas particles, and contact shadows */
export function createRadialSpriteTexture(
  innerColor: string,
  midColor: string,
  outerColor: string
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.45, midColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Realistic turbulent multi-tongue wildfire flame texture (soft organic edges) */
export function createFlameTongueTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(192, 256);
  ctx.clearRect(0, 0, 192, 256);

  // Soft ambient heat glow behind tongues
  const glow = ctx.createRadialGradient(96, 175, 10, 96, 160, 88);
  glow.addColorStop(0, 'rgba(255, 140, 20, 0.55)');
  glow.addColorStop(0.55, 'rgba(220, 48, 12, 0.25)');
  glow.addColorStop(1, 'rgba(180, 20, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 192, 256);

  const drawLick = (
    cx: number,
    baseY: number,
    w: number,
    h: number,
    bendX: number,
    stops: [number, string][]
  ) => {
    const grad = ctx.createLinearGradient(cx, baseY, cx + bendX, baseY - h);
    stops.forEach(([pos, col]) => grad.addColorStop(pos, col));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.bezierCurveTo(cx - w, baseY - h * 0.16, cx - w * 0.65, baseY - h * 0.65, cx + bendX, baseY - h);
    ctx.bezierCurveTo(cx + w * 0.68, baseY - h * 0.6, cx + w, baseY - h * 0.15, cx, baseY);
    ctx.closePath();
    ctx.fill();
  };

  // Secondary flickering side licks
  drawLick(64, 238, 30, 148, -14, [
    [0, 'rgba(220, 42, 16, 0.78)'],
    [0.5, 'rgba(249, 115, 22, 0.58)'],
    [1, 'rgba(234, 88, 12, 0)'],
  ]);
  drawLick(126, 236, 28, 136, 16, [
    [0, 'rgba(220, 42, 16, 0.78)'],
    [0.5, 'rgba(249, 115, 22, 0.58)'],
    [1, 'rgba(234, 88, 12, 0)'],
  ]);

  // Main roaring flame body
  drawLick(96, 242, 54, 220, -6, [
    [0, 'rgba(234, 62, 18, 0.9)'],
    [0.42, 'rgba(249, 135, 24, 0.82)'],
    [0.78, 'rgba(234, 88, 12, 0.35)'],
    [1, 'rgba(234, 88, 12, 0)'],
  ]);

  // Bright golden-amber inner flame
  drawLick(94, 236, 36, 164, 8, [
    [0, 'rgba(255, 195, 45, 0.96)'],
    [0.55, 'rgba(253, 224, 71, 0.78)'],
    [1, 'rgba(251, 146, 60, 0)'],
  ]);

  // Incandescent white-yellow core
  drawLick(96, 230, 18, 96, -2, [
    [0, 'rgba(255, 255, 245, 0.98)'],
    [0.65, 'rgba(254, 240, 138, 0.8)'],
    [1, 'rgba(254, 240, 138, 0)'],
  ]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Crisp industrial stencil faceplate decal for the ABS IP67 front wall */
export function createEnclosureFaceplateTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(384, 192);
  ctx.fillStyle = '#18222e';
  ctx.fillRect(0, 0, 384, 192);

  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 0, 384, 26);

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 376, 184);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('PEW-NODE · IP67 WEATHERPROOF', 18, 18);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('EMBERROOT', 22, 82);

  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('V2.1  ·  FOURIER + CO/CO2', 22, 112);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '14px monospace';
  ctx.fillText('LoRa 433/915MHz  |  ESP32  |  15km', 22, 146);
  ctx.fillText('U MINH PEAT FIRE EARLY WARNING', 22, 170);

  return finalizeTexture(canvas, anisotropy, true);
}

/** Procedural Web Audio synthesizer (zero external MP3 dependencies) */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = false;

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playMechanicalClick(ascending = true): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(ascending ? 420 : 540, now);
    osc.frequency.exponentialRampToValueAtTime(ascending ? 680 : 320, now + 0.08);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playScenarioCue(scenario: 'normal' | 'peat_fire' | 'major_fire' | 'flood'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const triggerTone = (freq: number, startOffset: number, dur: number, type: OscillatorType, vol = 0.07) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(vol, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + dur + 0.01);
    };

    if (scenario === 'normal') {
      triggerTone(523.25, 0, 0.14, 'sine', 0.05);
      triggerTone(659.25, 0.09, 0.18, 'sine', 0.04);
    } else if (scenario === 'peat_fire') {
      triggerTone(740, 0, 0.16, 'sawtooth', 0.06);
      triggerTone(880, 0.18, 0.22, 'sawtooth', 0.06);
    } else if (scenario === 'major_fire') {
      triggerTone(980, 0, 0.14, 'square', 0.07);
      triggerTone(780, 0.15, 0.14, 'square', 0.07);
      triggerTone(980, 0.3, 0.2, 'square', 0.07);
    } else {
      triggerTone(349.23, 0, 0.22, 'sine', 0.06);
      triggerTone(293.66, 0.16, 0.26, 'sine', 0.05);
    }
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
