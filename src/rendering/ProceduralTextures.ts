import * as THREE from 'three';
import type { RoadTextureType } from '../data/worlds';

const roadCache = new Map<string, THREE.CanvasTexture>();
const skyCache = new Map<string, THREE.CanvasTexture>();
const glowPoolCache = new Map<string, THREE.CanvasTexture>();
const oceanCache = new Map<string, THREE.CanvasTexture>();
let cachedShadowBlob: THREE.CanvasTexture | null = null;
let cachedMuzzleFlash: THREE.CanvasTexture | null = null;
let cachedWoodCrate: THREE.CanvasTexture | null = null;
let cachedSpeedChevron: THREE.CanvasTexture | null = null;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function getRoadTexture(type: RoadTextureType): THREE.CanvasTexture {
  const existing = roadCache.get(type);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const drawEdgeAO = (edgeColor = 'rgba(30, 41, 59, 0.24)') => {
    const l = ctx.createLinearGradient(0, 0, 56, 0);
    l.addColorStop(0, edgeColor);
    l.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = l;
    ctx.fillRect(0, 0, 56, 512);
    const r = ctx.createLinearGradient(512, 0, 456, 0);
    r.addColorStop(0, edgeColor);
    r.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = r;
    ctx.fillRect(456, 0, 56, 512);
  };

  const drawCleanBridgeTiles = (base: string, alt: string, seam: string, stripColor: string) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) {
      ctx.fillStyle = (y / 64) % 2 === 0 ? base : alt;
      ctx.fillRect(0, y, 512, 62);
      ctx.fillStyle = seam;
      ctx.fillRect(0, y + 62, 512, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(0, y, 512, 2);
    }
    ctx.fillStyle = stripColor;
    ctx.fillRect(10, 0, 14, 512);
    ctx.fillRect(488, 0, 14, 512);
    // Subtle center seam
    ctx.fillStyle = 'rgba(148,163,184,0.28)';
    ctx.fillRect(253, 0, 6, 512);
    drawEdgeAO('rgba(15,23,42,0.18)');
  };

  switch (type) {
    case 'medieval_stone':
      drawCleanBridgeTiles('#eef2f7', '#e2e8f0', '#cbd5e1', '#d8b4fe');
      break;
    case 'roman_tile':
      drawCleanBridgeTiles('#fbf5e6', '#f2e6c9', '#d8c59e', '#ef4444');
      break;
    case 'fantasy_marble':
      drawCleanBridgeTiles('#ede9fe', '#ddd6fe', '#c4b5fd', '#a855f7');
      break;
    case 'cyber_asphalt':
      drawCleanBridgeTiles('#2a364d', '#222e42', '#38bdf8', '#22d3ee');
      break;
    case 'space_deck':
      drawCleanBridgeTiles('#cbd5e1', '#b7c5d6', '#64748b', '#38bdf8');
      break;
    case 'desert_sandstone':
      drawCleanBridgeTiles('#f6dfb0', '#ecd09a', '#d4a66a', '#f59e0b');
      break;
    case 'jungle_ruin':
      drawCleanBridgeTiles('#dce8ce', '#ccdcba', '#98b482', '#84cc16');
      break;
    case 'ice_glacier':
      drawCleanBridgeTiles('#e0f2fe', '#c7e8fd', '#7dd3fc', '#0ea5e9');
      break;
    case 'volcanic_basalt':
      drawCleanBridgeTiles('#574e49', '#49413d', '#f97316', '#fb923c');
      break;
    case 'wasteland_highway':
      drawCleanBridgeTiles('#9ca3af', '#8b929d', '#6b7280', '#facc15');
      break;
    case 'underwater_coral':
      drawCleanBridgeTiles('#a5f3fc', '#84e5f5', '#22d3ee', '#14b8a6');
      break;
    case 'mech_steel':
      drawCleanBridgeTiles('#cbd5e1', '#b3becc', '#64748b', '#f59e0b');
      break;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.anisotropy = 4;
  roadCache.set(type, tex);
  return tex;
}

export function getSkyTexture(topHex: string, bottomHex: string): THREE.CanvasTexture {
  const key = `${topHex}_${bottomHex}`;
  const existing = skyCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.55, bottomHex);
  grad.addColorStop(0.85, '#e0f2fe');
  grad.addColorStop(1, bottomHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  skyCache.set(key, tex);
  return tex;
}

export function createOceanTexture(baseHex = '#0ea5e9', crestHex = '#bae6fd'): THREE.CanvasTexture {
  const key = `${baseHex}_${crestHex}`;
  const existing = oceanCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Soft stylized wave ripples
  for (let i = 0; i < 42; i++) {
    const x = (i * 97) % 512;
    const y = (i * 61) % 512;
    const w = 54 + (i % 5) * 18;
    ctx.fillStyle = i % 3 === 0 ? crestHex : 'rgba(255,255,255,0.16)';
    ctx.globalAlpha = i % 3 === 0 ? 0.3 : 0.22;
    drawRoundedRect(ctx, x, y, w, 10, 5);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 22);
  oceanCache.set(key, tex);
  return tex;
}

export function createWoodCrateTexture(): THREE.CanvasTexture {
  if (cachedWoodCrate) return cachedWoodCrate;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c27b38';
  ctx.fillRect(0, 0, 256, 256);

  // Planks
  for (let y = 0; y < 256; y += 42) {
    ctx.fillStyle = y % 84 === 0 ? '#b96f2d' : '#cb8441';
    ctx.fillRect(18, y, 220, 40);
    ctx.fillStyle = '#7c4316';
    ctx.fillRect(18, y + 39, 220, 3);
  }

  // Diagonal brace
  ctx.strokeStyle = '#9a5420';
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(28, 228);
  ctx.lineTo(228, 28);
  ctx.stroke();

  // Outer bevel frame
  ctx.strokeStyle = '#8b4a1b';
  ctx.lineWidth = 28;
  ctx.strokeRect(14, 14, 228, 228);
  ctx.strokeStyle = '#e5a463';
  ctx.lineWidth = 4;
  ctx.strokeRect(26, 26, 204, 204);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedWoodCrate = tex;
  return tex;
}

export function createSpeedChevronTexture(): THREE.CanvasTexture {
  if (cachedSpeedChevron) return cachedSpeedChevron;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#4ade80');
  grad.addColorStop(1, '#15803d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Bright edge strips
  ctx.fillStyle = '#bbf7d0';
  ctx.fillRect(0, 0, 14, 256);
  ctx.fillRect(242, 0, 14, 256);

  // Two crisp white glowing chevrons
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 30;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const cy of [95, 195]) {
    ctx.beginPath();
    ctx.moveTo(56, cy);
    ctx.lineTo(128, cy - 58);
    ctx.lineTo(200, cy);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedSpeedChevron = tex;
  return tex;
}

export function createShadowBlobTexture(): THREE.CanvasTexture {
  if (cachedShadowBlob) return cachedShadowBlob;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.56)');
  grad.addColorStop(0.6, 'rgba(15, 23, 42, 0.24)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  cachedShadowBlob = tex;
  return tex;
}

export function createFloorGlowTexture(hexColor: string): THREE.CanvasTexture {
  const existing = glowPoolCache.get(hexColor);
  if (existing) return existing;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 122);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.28, hexColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  glowPoolCache.set(hexColor, tex);
  return tex;
}

export function createMuzzleFlashTexture(): THREE.CanvasTexture {
  if (cachedMuzzleFlash) return cachedMuzzleFlash;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Soft outer orange halo
  const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 120);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.22, 'rgba(254,240,138,0.95)');
  grad.addColorStop(0.5, 'rgba(249,115,22,0.55)');
  grad.addColorStop(1, 'rgba(249,115,22,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Crisp starburst spikes
  ctx.save();
  ctx.translate(128, 128);
  ctx.fillStyle = '#fffbeb';
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(i % 2 === 0 ? 116 : 74, 0);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedMuzzleFlash = tex;
  return tex;
}

export function createCrowdBubbleTexture(countText: string, isEnemy: boolean, subText = ''): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 140;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 140);

  const grad = ctx.createLinearGradient(0, 12, 0, 104);
  if (isEnemy) {
    grad.addColorStop(0, '#ff4d6d');
    grad.addColorStop(1, '#c9184a');
  } else {
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(1, '#1d4ed8');
  }

  // Drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;

  // Speech bubble pill + tail
  const bx = 28;
  const by = 14;
  const bw = 200;
  const bh = 88;
  const r = 34;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(bx + r, by);
  ctx.lineTo(bx + bw - r, by);
  ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + r);
  ctx.lineTo(bx + bw, by + bh - r);
  ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - r, by + bh);
  ctx.lineTo(148, by + bh);
  ctx.lineTo(128, 128);
  ctx.lineTo(108, by + bh);
  ctx.lineTo(bx + r, by + bh);
  ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - r);
  ctx.lineTo(bx, by + r);
  ctx.quadraticCurveTo(bx, by, bx + r, by);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Crisp glossy white rim
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(bx + r, by);
  ctx.lineTo(bx + bw - r, by);
  ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + r);
  ctx.lineTo(bx + bw, by + bh - r);
  ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - r, by + bh);
  ctx.lineTo(148, by + bh);
  ctx.lineTo(128, 128);
  ctx.lineTo(108, by + bh);
  ctx.lineTo(bx + r, by + bh);
  ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - r);
  ctx.lineTo(bx, by + r);
  ctx.quadraticCurveTo(bx, by, bx + r, by);
  ctx.closePath();
  ctx.stroke();

  // Top gloss reflection
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  drawRoundedRect(ctx, bx + 18, by + 8, bw - 36, 22, 11);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = isEnemy ? '#640d14' : '#0f172a';
  ctx.fillStyle = '#ffffff';

  if (subText) {
    ctx.font = '900 46px system-ui, -apple-system, sans-serif';
    ctx.strokeText(countText, 128, 52);
    ctx.fillText(countText, 128, 52);
    ctx.font = '900 18px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(subText, 128, 84);
  } else {
    ctx.font = '900 58px system-ui, -apple-system, sans-serif';
    ctx.strokeText(countText, 128, 59);
    ctx.fillText(countText, 128, 59);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLabelTexture(
  mainText: string,
  subText: string,
  bgColor: string,
  borderColor: string,
  textColor = '#ffffff'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawRoundedRect(ctx, 14, 14, canvas.width - 28, canvas.height - 28, 34);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 10;
  ctx.stroke();

  // Gloss strip
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  drawRoundedRect(ctx, 32, 26, canvas.width - 64, 34, 16);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillStyle = textColor;

  if (subText) {
    ctx.font = '900 66px system-ui, -apple-system, sans-serif';
    ctx.strokeText(mainText, canvas.width / 2, canvas.height / 2 - 18);
    ctx.fillText(mainText, canvas.width / 2, canvas.height / 2 - 18);
    ctx.font = '900 28px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(subText, canvas.width / 2, canvas.height / 2 + 44);
  } else {
    ctx.font = '900 84px system-ui, -apple-system, sans-serif';
    ctx.strokeText(mainText, canvas.width / 2, canvas.height / 2 + 4);
    ctx.fillText(mainText, canvas.width / 2, canvas.height / 2 + 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function getGateThemeColors(op: string, value: number, risky = false): { top: string; bot: string; border: string; glow: string; post: number } {
  if (risky) return { top: 'rgba(251, 191, 36, 0.92)', bot: 'rgba(217, 119, 6, 0.85)', border: '#fef08a', glow: '#fbbf24', post: 0xf59e0b };
  if (op === 'sub' || op === 'div') return { top: 'rgba(248, 113, 113, 0.92)', bot: 'rgba(220, 38, 38, 0.84)', border: '#fecaca', glow: '#ef4444', post: 0xef4444 };
  if (op === 'mul' && value >= 5) return { top: 'rgba(74, 222, 128, 0.92)', bot: 'rgba(22, 163, 74, 0.82)', border: '#bbf7d0', glow: '#4ade80', post: 0x22c55e };
  if (op === 'mul' && value >= 3) return { top: 'rgba(192, 132, 252, 0.92)', bot: 'rgba(147, 51, 234, 0.82)', border: '#f3e8ff', glow: '#c084fc', post: 0xa855f7 };
  return { top: 'rgba(56, 189, 248, 0.92)', bot: 'rgba(2, 132, 199, 0.82)', border: '#e0f2fe', glow: '#38bdf8', post: 0x0ea5e9 };
}

export function createGateTexture(
  label: string,
  subLabel: string,
  positive: boolean,
  risky = false,
  shootable = false,
  opHint?: string,
  valHint?: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 384, 256);

  const inferredOp = opHint ?? (label.startsWith('×') ? 'mul' : label.startsWith('-') ? 'sub' : label.startsWith('÷') ? 'div' : positive ? 'add' : 'sub');
  const inferredVal = valHint ?? (parseInt(label.replace(/[^\d]/g, ''), 10) || 1);
  const theme = getGateThemeColors(inferredOp, inferredVal, risky);

  // Translucent luminous energy glass panel
  const grad = ctx.createLinearGradient(0, 10, 0, 246);
  grad.addColorStop(0, theme.top);
  grad.addColorStop(0.65, theme.bot);
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.95)');

  drawRoundedRect(ctx, 10, 10, 364, 236, 18);
  ctx.fillStyle = grad;
  ctx.fill();

  // Diagonal glossy glass highlight streak
  ctx.save();
  drawRoundedRect(ctx, 10, 10, 364, 236, 18);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(40, 0);
  ctx.lineTo(135, 0);
  ctx.lineTo(45, 260);
  ctx.lineTo(-50, 260);
  ctx.closePath();
  ctx.fill();

  // Radiant bottom energy bar
  const botGlow = ctx.createLinearGradient(0, 198, 0, 246);
  botGlow.addColorStop(0, 'rgba(255,255,255,0)');
  botGlow.addColorStop(1, 'rgba(255,255,255,0.85)');
  ctx.fillStyle = botGlow;
  ctx.fillRect(0, 198, 384, 52);
  ctx.restore();

  // Crisp glowing border
  drawRoundedRect(ctx, 10, 10, 364, 236, 18);
  ctx.strokeStyle = shootable ? '#86efac' : theme.border;
  ctx.lineWidth = 10;
  ctx.stroke();

  // Huge bold white outlined label
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 6;
  ctx.lineWidth = 16;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.fillStyle = '#ffffff';

  if (subLabel) {
    ctx.font = '900 108px system-ui, -apple-system, sans-serif';
    ctx.strokeText(label, 192, 114);
    ctx.fillText(label, 192, 114);
    ctx.shadowBlur = 4;
    ctx.lineWidth = 8;
    ctx.font = '900 32px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.strokeText(subLabel, 192, 196);
    ctx.fillText(subLabel, 192, 196);
  } else {
    ctx.font = '900 128px system-ui, -apple-system, sans-serif';
    ctx.strokeText(label, 192, 130);
    ctx.fillText(label, 192, 130);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
