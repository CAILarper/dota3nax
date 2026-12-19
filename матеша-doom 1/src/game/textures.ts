import * as THREE from 'three';
import {
  ARENA_GROUND_SIZE,
  DIRE_ANCIENT_POS,
  HIGH_GROUND_PLATEAUS,
  NEUTRAL_CAMPS,
  RADIANT_ANCIENT_POS,
} from './constants';

export interface ProceduralTextureSet {
  groundAlbedo: THREE.CanvasTexture;
  groundRoughness: THREE.CanvasTexture;
  waterTexture: THREE.CanvasTexture;
  radiantStone: THREE.CanvasTexture;
  direObsidian: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

// Deterministic pseudo-random helper for repeatable procedural textures
function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Ground albedo canvas (2048x2048 mapped over ARENA_GROUND_SIZE for crisp detail on 3x map)
  const gSize = 2048;
  const gCanvas = document.createElement('canvas');
  gCanvas.width = gSize;
  gCanvas.height = gSize;
  const gCtx = gCanvas.getContext('2d')!;

  const worldToPx = (wx: number, wz: number) => ({
    px: ((wx + ARENA_GROUND_SIZE / 2) / ARENA_GROUND_SIZE) * gSize,
    py: ((wz + ARENA_GROUND_SIZE / 2) / ARENA_GROUND_SIZE) * gSize,
  });
  const scalePx = gSize / ARENA_GROUND_SIZE;

  // Base gradient: Radiant bottom-left calm forest green <-> Dire top-right muted volcanic umber
  const grad = gCtx.createLinearGradient(0, gSize, gSize, 0);
  grad.addColorStop(0.0, '#244225');
  grad.addColorStop(0.28, '#2b4a2a');
  grad.addColorStop(0.47, '#384c2f');
  grad.addColorStop(0.51, '#362e2a');
  grad.addColorStop(0.68, '#2c2220');
  grad.addColorStop(1.0, '#1f1817');
  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, gSize, gSize);

  // Subtle organic mossy / grass / basalt dappling patches
  for (let i = 0; i < 2800; i++) {
    const wx = (hash2(i, 1.3) - 0.5) * ARENA_GROUND_SIZE;
    const wz = (hash2(i, 4.7) - 0.5) * ARENA_GROUND_SIZE;
    const { px, py } = worldToPx(wx, wz);
    const r = (4 + hash2(i, 8.1) * 18) * scalePx;
    const isRad = wx - wz < 0;
    const tone = hash2(i, 2.9);
    if (isRad) {
      if (tone > 0.66) gCtx.fillStyle = 'rgba(72, 102, 48, 0.16)';
      else if (tone > 0.33) gCtx.fillStyle = 'rgba(46, 76, 38, 0.2)';
      else gCtx.fillStyle = 'rgba(22, 42, 22, 0.24)';
    } else {
      if (tone > 0.72) gCtx.fillStyle = 'rgba(76, 54, 44, 0.18)';
      else if (tone > 0.35) gCtx.fillStyle = 'rgba(52, 38, 34, 0.22)';
      else gCtx.fillStyle = 'rgba(24, 18, 18, 0.28)';
    }
    gCtx.beginPath();
    gCtx.arc(px, py, r, 0, Math.PI * 2);
    gCtx.fill();
  }

  // Paint river valley pebbles, wet shoals & deep bed (along x - z = 0)
  const rStart = worldToPx(-180, -180);
  const rEnd = worldToPx(180, 180);
  gCtx.lineCap = 'round';
  gCtx.strokeStyle = 'rgba(86, 82, 66, 0.65)';
  gCtx.lineWidth = 30 * scalePx;
  gCtx.beginPath();
  gCtx.moveTo(rStart.px, rStart.py);
  gCtx.lineTo(rEnd.px, rEnd.py);
  gCtx.stroke();

  gCtx.strokeStyle = '#3a4a44';
  gCtx.lineWidth = 23 * scalePx;
  gCtx.beginPath();
  gCtx.moveTo(rStart.px, rStart.py);
  gCtx.lineTo(rEnd.px, rEnd.py);
  gCtx.stroke();

  gCtx.strokeStyle = '#1b4150';
  gCtx.lineWidth = 16.5 * scalePx;
  gCtx.beginPath();
  gCtx.moveTo(rStart.px, rStart.py);
  gCtx.lineTo(rEnd.px, rEnd.py);
  gCtx.stroke();

  // Soft pebble speckles along the riverbanks
  for (let i = 0; i < 420; i++) {
    const t = -165 + hash2(i, 11.4) * 330;
    const side = i % 2 === 0 ? 1 : -1;
    const off = 9.5 + hash2(i, 7.3) * 5.2;
    const p = worldToPx(t + side * off * 0.707, t - side * off * 0.707);
    const pr = (0.7 + hash2(i, 3.3) * 1.4) * scalePx;
    gCtx.fillStyle = hash2(i, 2.1) > 0.5 ? 'rgba(138, 140, 122, 0.45)' : 'rgba(66, 74, 68, 0.5)';
    gCtx.beginPath();
    gCtx.arc(p.px, p.py, pr, 0, Math.PI * 2);
    gCtx.fill();
  }

  // Paint worn jungle dirt footpaths linking neutral camps
  const paintTrail = (pts: [number, number][], widthWorld: number) => {
    gCtx.lineJoin = 'round';
    gCtx.lineCap = 'round';
    gCtx.beginPath();
    pts.forEach(([x, z], idx) => {
      const p = worldToPx(x, z);
      if (idx === 0) gCtx.moveTo(p.px, p.py);
      else gCtx.lineTo(p.px, p.py);
    });
    gCtx.strokeStyle = 'rgba(116, 94, 64, 0.32)';
    gCtx.lineWidth = widthWorld * scalePx;
    gCtx.stroke();
  };
  // Radiant camp footpaths
  paintTrail([[-48, 108], [-48, 84], [-18, 78], [12, 108]], 5.5);
  paintTrail([[-108, 48], [-78, 32], [-78, -22], [-108, -12]], 5.5);
  // Dire camp footpaths
  paintTrail([[48, -108], [48, -84], [18, -78], [-12, -108]], 5.5);
  paintTrail([[108, -48], [78, -32], [78, 22], [108, 12]], 5.5);

  // Paint sculpted high-ground cliff plateaus (rocky sloped apron + sunlit/charred crest)
  for (const plat of HIGH_GROUND_PLATEAUS) {
    const pp = worldToPx(plat.x, plat.z);
    const pr = (plat.radius + 5.2) * scalePx;
    const isRad = plat.side === 'radiant';

    // Outer rocky cliff slope shadow & stone apron
    const cliffGrad = gCtx.createRadialGradient(pp.px, pp.py, pr * 0.4, pp.px, pp.py, pr);
    if (isRad) {
      cliffGrad.addColorStop(0.0, 'rgba(118, 146, 82, 0.96)');
      cliffGrad.addColorStop(0.54, 'rgba(84, 118, 62, 0.9)');
      cliffGrad.addColorStop(0.74, 'rgba(104, 98, 82, 0.85)');
      cliffGrad.addColorStop(0.9, 'rgba(66, 62, 52, 0.45)');
      cliffGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    } else {
      cliffGrad.addColorStop(0.0, 'rgba(84, 62, 54, 0.96)');
      cliffGrad.addColorStop(0.54, 'rgba(64, 48, 44, 0.92)');
      cliffGrad.addColorStop(0.74, 'rgba(54, 44, 44, 0.88)');
      cliffGrad.addColorStop(0.9, 'rgba(32, 24, 24, 0.5)');
      cliffGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    }
    gCtx.fillStyle = cliffGrad;
    gCtx.beginPath();
    gCtx.arc(pp.px, pp.py, pr, 0, Math.PI * 2);
    gCtx.fill();

    // Crisp rim highlight ring along plateau crest
    gCtx.strokeStyle = isRad ? 'rgba(202, 224, 148, 0.28)' : 'rgba(249, 115, 22, 0.24)';
    gCtx.lineWidth = 3.2;
    gCtx.beginPath();
    gCtx.arc(pp.px, pp.py, plat.radius * 0.68 * scalePx, 0, Math.PI * 2);
    gCtx.stroke();
  }

  // Helper to paint dirt/cobblestone lane with rich borders
  const paintLane = (pts: [number, number][], widthWorld: number) => {
    gCtx.lineJoin = 'round';
    gCtx.lineCap = 'round';

    // Deep soft outer shoulder shadow
    gCtx.beginPath();
    pts.forEach(([x, z], idx) => {
      const p = worldToPx(x, z);
      if (idx === 0) gCtx.moveTo(p.px, p.py);
      else gCtx.lineTo(p.px, p.py);
    });
    gCtx.strokeStyle = 'rgba(42, 34, 24, 0.42)';
    gCtx.lineWidth = (widthWorld + 4.4) * scalePx;
    gCtx.stroke();

    // Warm worn gravel verge
    gCtx.strokeStyle = 'rgba(130, 110, 78, 0.55)';
    gCtx.lineWidth = (widthWorld + 2.2) * scalePx;
    gCtx.stroke();

    // Main worn cobblestone lane surface (muted warm earth & slate)
    const laneGrad = gCtx.createLinearGradient(0, gSize, gSize, 0);
    laneGrad.addColorStop(0.0, '#857a60');
    laneGrad.addColorStop(0.45, '#736850');
    laneGrad.addColorStop(0.55, '#594e43');
    laneGrad.addColorStop(1.0, '#4a3d37');
    gCtx.strokeStyle = laneGrad;
    gCtx.lineWidth = widthWorld * scalePx;
    gCtx.stroke();

    // Soft cobblestone flagstones center strip
    gCtx.strokeStyle = 'rgba(188, 178, 154, 0.1)';
    gCtx.lineWidth = widthWorld * 0.58 * scalePx;
    gCtx.setLineDash([7, 10]);
    gCtx.stroke();
    gCtx.setLineDash([]);

    gCtx.strokeStyle = 'rgba(24, 20, 18, 0.12)';
    gCtx.lineWidth = widthWorld * 0.86 * scalePx;
    gCtx.setLineDash([3, 18]);
    gCtx.stroke();
    gCtx.setLineDash([]);
  };

  // Three lanes across 3x map
  paintLane([[-108, 108], [108, -108]], 14.5); // Mid
  paintLane([[-108, 108], [-108, -102], [-102, -108], [108, -108]], 13.0); // Top
  paintLane([[-108, 108], [102, 108], [108, 102], [108, -108]], 13.0); // Bot

  // Radiant base terrace grand stone plaza (raised +2.55 high ground!)
  const radP = worldToPx(RADIANT_ANCIENT_POS.x, RADIANT_ANCIENT_POS.z);
  const baseR = 46 * scalePx;
  const radGrad = gCtx.createRadialGradient(radP.px, radP.py, baseR * 0.08, radP.px, radP.py, baseR);
  radGrad.addColorStop(0, '#858f78');
  radGrad.addColorStop(0.45, '#6b7560');
  radGrad.addColorStop(0.68, '#555e4c');
  radGrad.addColorStop(0.84, '#414a39');
  radGrad.addColorStop(1, 'rgba(43, 74, 42, 0)');
  gCtx.fillStyle = radGrad;
  gCtx.beginPath();
  gCtx.arc(radP.px, radP.py, baseR, 0, Math.PI * 2);
  gCtx.fill();

  // Muted bronze inlaid rings in Radiant fortress
  gCtx.strokeStyle = 'rgba(196, 170, 102, 0.4)';
  gCtx.lineWidth = 5;
  gCtx.beginPath();
  gCtx.arc(radP.px, radP.py, 15 * scalePx, 0, Math.PI * 2);
  gCtx.stroke();
  gCtx.lineWidth = 3.5;
  gCtx.beginPath();
  gCtx.arc(radP.px, radP.py, 26 * scalePx, 0, Math.PI * 2);
  gCtx.stroke();
  gCtx.strokeStyle = 'rgba(90, 168, 138, 0.22)';
  gCtx.lineWidth = 2.5;
  gCtx.beginPath();
  gCtx.arc(radP.px, radP.py, 32 * scalePx, 0, Math.PI * 2);
  gCtx.stroke();

  // Dire base terrace obsidian fortress plaza + glowing magma fissures
  const dirP = worldToPx(DIRE_ANCIENT_POS.x, DIRE_ANCIENT_POS.z);
  const dirGrad = gCtx.createRadialGradient(dirP.px, dirP.py, baseR * 0.08, dirP.px, dirP.py, baseR);
  dirGrad.addColorStop(0, '#543c3c');
  dirGrad.addColorStop(0.45, '#3b2b2b');
  dirGrad.addColorStop(0.7, '#2d2020');
  dirGrad.addColorStop(0.86, '#231818');
  dirGrad.addColorStop(1, 'rgba(37, 28, 27, 0)');
  gCtx.fillStyle = dirGrad;
  gCtx.beginPath();
  gCtx.arc(dirP.px, dirP.py, baseR, 0, Math.PI * 2);
  gCtx.fill();

  gCtx.strokeStyle = 'rgba(249, 92, 46, 0.58)';
  gCtx.lineWidth = 6;
  gCtx.beginPath();
  gCtx.arc(dirP.px, dirP.py, 15 * scalePx, 0, Math.PI * 2);
  gCtx.stroke();
  gCtx.lineWidth = 4;
  gCtx.beginPath();
  gCtx.arc(dirP.px, dirP.py, 26 * scalePx, 0, Math.PI * 2);
  gCtx.stroke();
  gCtx.strokeStyle = 'rgba(239, 68, 68, 0.32)';
  gCtx.lineWidth = 3;
  gCtx.beginPath();
  gCtx.arc(dirP.px, dirP.py, 32 * scalePx, 0, Math.PI * 2);
  gCtx.stroke();

  // Radiant / Dire glowing radial magma / rune veins
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    gCtx.strokeStyle = 'rgba(249, 94, 42, 0.45)';
    gCtx.lineWidth = 4;
    gCtx.beginPath();
    gCtx.moveTo(dirP.px + Math.cos(a) * 8 * scalePx, dirP.py + Math.sin(a) * 8 * scalePx);
    gCtx.lineTo(dirP.px + Math.cos(a + 0.14) * 26 * scalePx, dirP.py + Math.sin(a + 0.14) * 26 * scalePx);
    gCtx.stroke();

    gCtx.strokeStyle = 'rgba(110, 231, 183, 0.35)';
    gCtx.beginPath();
    gCtx.moveTo(radP.px + Math.cos(a) * 8 * scalePx, radP.py + Math.sin(a) * 8 * scalePx);
    gCtx.lineTo(radP.px + Math.cos(a) * 26 * scalePx, radP.py + Math.sin(a) * 26 * scalePx);
    gCtx.stroke();
  }

  // Neutral jungle camp earthy clearings
  for (const camp of NEUTRAL_CAMPS) {
    const cp = worldToPx(camp.pos.x, camp.pos.z);
    const cr = camp.clearingRadius * scalePx;
    const isAncient = camp.tier === 'ancient';
    const isRad = camp.side === 'radiant';
    const campGrad = gCtx.createRadialGradient(cp.px, cp.py, cr * 0.12, cp.px, cp.py, cr);
    if (isAncient) {
      campGrad.addColorStop(0, isRad ? 'rgba(132, 114, 82, 0.9)' : 'rgba(98, 72, 58, 0.9)');
      campGrad.addColorStop(0.62, isRad ? 'rgba(96, 84, 58, 0.65)' : 'rgba(68, 50, 42, 0.65)');
    } else {
      campGrad.addColorStop(0, isRad ? 'rgba(122, 108, 76, 0.85)' : 'rgba(84, 65, 55, 0.85)');
      campGrad.addColorStop(0.6, isRad ? 'rgba(86, 80, 52, 0.55)' : 'rgba(58, 44, 38, 0.55)');
    }
    campGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    gCtx.fillStyle = campGrad;
    gCtx.beginPath();
    gCtx.arc(cp.px, cp.py, cr, 0, Math.PI * 2);
    gCtx.fill();

    // Subtle camp spawn-box ring
    gCtx.strokeStyle = isAncient ? 'rgba(245, 158, 11, 0.34)' : 'rgba(217, 174, 102, 0.24)';
    gCtx.lineWidth = isAncient ? 4 : 2.5;
    gCtx.setLineDash(isAncient ? [10, 6] : [6, 8]);
    gCtx.beginPath();
    gCtx.arc(cp.px, cp.py, cr * 0.64, 0, Math.PI * 2);
    gCtx.stroke();
    gCtx.setLineDash([]);
  }

  // Darken outer cliff boundary for dramatic arena framing
  const edgeGrad = gCtx.createRadialGradient(gSize / 2, gSize / 2, gSize * 0.31, gSize / 2, gSize / 2, gSize * 0.56);
  edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
  edgeGrad.addColorStop(1, 'rgba(18, 22, 24, 0.72)');
  gCtx.fillStyle = edgeGrad;
  gCtx.fillRect(0, 0, gSize, gSize);

  const groundAlbedo = new THREE.CanvasTexture(gCanvas);
  groundAlbedo.colorSpace = THREE.SRGBColorSpace;
  groundAlbedo.anisotropy = maxAnisotropy;

  // 2. Ground roughness map (linear) — matte foliage/grass, slightly smoother stone lanes & wet riverbanks
  const rCanvas = document.createElement('canvas');
  rCanvas.width = 512;
  rCanvas.height = 512;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#e0e0e0';
  rCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 520; i++) {
    const x = hash2(i, 9.1) * 512;
    const y = hash2(i, 3.7) * 512;
    const v = 175 + Math.floor(hash2(i, 6.4) * 65);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.beginPath();
    rCtx.arc(x, y, 4 + hash2(i, 2.2) * 16, 0, Math.PI * 2);
    rCtx.fill();
  }
  // Smooth wet river trough
  rCtx.strokeStyle = '#5a5a5a';
  rCtx.lineWidth = (24 / ARENA_GROUND_SIZE) * 512;
  rCtx.beginPath();
  rCtx.moveTo((( -180 + ARENA_GROUND_SIZE / 2) / ARENA_GROUND_SIZE) * 512, ((-180 + ARENA_GROUND_SIZE / 2) / ARENA_GROUND_SIZE) * 512);
  rCtx.lineTo((( 180 + ARENA_GROUND_SIZE / 2) / ARENA_GROUND_SIZE) * 512, ((180 + ARENA_GROUND_SIZE / 2) / ARENA_GROUND_SIZE) * 512);
  rCtx.stroke();

  const groundRoughness = new THREE.CanvasTexture(rCanvas);
  groundRoughness.anisotropy = maxAnisotropy;

  // 3. Water caustic / ripple texture (calm deep slate-teal, zero eye glare)
  const wCanvas = document.createElement('canvas');
  wCanvas.width = 256;
  wCanvas.height = 256;
  const wCtx = wCanvas.getContext('2d')!;
  const wGrad = wCtx.createLinearGradient(0, 0, 256, 256);
  wGrad.addColorStop(0, '#183f4d');
  wGrad.addColorStop(0.5, '#215463');
  wGrad.addColorStop(1, '#153642');
  wCtx.fillStyle = wGrad;
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 95; i++) {
    const x = hash2(i, 5.2) * 256;
    const y = hash2(i, 7.8) * 256;
    const w = 16 + hash2(i, 1.9) * 58;
    wCtx.strokeStyle = hash2(i, 4.4) > 0.45 ? 'rgba(148, 198, 210, 0.16)' : 'rgba(92, 152, 168, 0.11)';
    wCtx.lineWidth = hash2(i, 2.7) > 0.7 ? 2.2 : 1.4;
    wCtx.beginPath();
    wCtx.ellipse(x, y, w, 3.5 + hash2(i, 3.1) * 5.5, 0.18, 0, Math.PI * 2);
    wCtx.stroke();
  }
  const waterTexture = new THREE.CanvasTexture(wCanvas);
  waterTexture.colorSpace = THREE.SRGBColorSpace;
  waterTexture.wrapS = THREE.RepeatWrapping;
  waterTexture.wrapT = THREE.RepeatWrapping;
  waterTexture.repeat.set(16, 3);
  waterTexture.anisotropy = maxAnisotropy;

  // 4. Radiant carved stone masonry texture
  const sCanvas = document.createElement('canvas');
  sCanvas.width = 256;
  sCanvas.height = 256;
  const sCtx = sCanvas.getContext('2d')!;
  sCtx.fillStyle = '#9e9b8f';
  sCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const offset = row % 2 === 0 ? 0 : 32;
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + offset;
      const shade = 140 + Math.floor(hash2(row * 10 + col, 1.7) * 26);
      sCtx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 14})`;
      sCtx.fillRect(x + 2, y + 2, 60, 28);
    }
  }
  const radiantStone = new THREE.CanvasTexture(sCanvas);
  radiantStone.colorSpace = THREE.SRGBColorSpace;
  radiantStone.wrapS = THREE.RepeatWrapping;
  radiantStone.wrapT = THREE.RepeatWrapping;
  radiantStone.anisotropy = maxAnisotropy;

  // 5. Dire obsidian stone with ember veins
  const oCanvas = document.createElement('canvas');
  oCanvas.width = 256;
  oCanvas.height = 256;
  const oCtx = oCanvas.getContext('2d')!;
  oCtx.fillStyle = '#262022';
  oCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const offset = row % 2 === 0 ? 0 : 32;
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + offset;
      const shade = 40 + Math.floor(hash2(row * 10 + col, 4.3) * 26);
      oCtx.fillStyle = `rgb(${shade + 8}, ${shade}, ${shade + 4})`;
      oCtx.fillRect(x + 2, y + 2, 60, 28);
    }
  }
  // Glowing lava mortar accents
  oCtx.strokeStyle = 'rgba(235, 78, 36, 0.45)';
  oCtx.lineWidth = 2;
  oCtx.beginPath();
  oCtx.moveTo(0, 64);
  oCtx.lineTo(128, 64);
  oCtx.lineTo(192, 128);
  oCtx.lineTo(256, 128);
  oCtx.stroke();
  const direObsidian = new THREE.CanvasTexture(oCanvas);
  direObsidian.colorSpace = THREE.SRGBColorSpace;
  direObsidian.wrapS = THREE.RepeatWrapping;
  direObsidian.wrapT = THREE.RepeatWrapping;
  direObsidian.anisotropy = maxAnisotropy;

  // 6. Soft radial contact shadow sprite
  const cCanvas = document.createElement('canvas');
  cCanvas.width = 128;
  cCanvas.height = 128;
  const cCtx = cCanvas.getContext('2d')!;
  const cGrad = cCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  cGrad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  cGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
  cGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  cCtx.fillStyle = cGrad;
  cCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(cCanvas);

  return {
    groundAlbedo,
    groundRoughness,
    waterTexture,
    radiantStone,
    direObsidian,
    contactShadow,
    dispose: () => {
      groundAlbedo.dispose();
      groundRoughness.dispose();
      waterTexture.dispose();
      radiantStone.dispose();
      direObsidian.dispose();
      contactShadow.dispose();
    },
  };
}
