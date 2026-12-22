import * as THREE from 'three';
import type { RoadTextureType } from '../data/worlds';

const roadCache = new Map<string, THREE.CanvasTexture>();
const skyCache = new Map<string, THREE.CanvasTexture>();

export function getRoadTexture(type: RoadTextureType): THREE.CanvasTexture {
  const existing = roadCache.get(type);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const drawLanes = (color: string, alpha = 0.25) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 6;
    ctx.setLineDash([28, 28]);
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 0);
    ctx.lineTo(canvas.width / 2, canvas.height);
    ctx.stroke();
    ctx.restore();
  };

  switch (type) {
    case 'medieval_stone':
      ctx.fillStyle = '#9ca3af';
      ctx.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 64) {
        for (let x = 0; x < 512; x += 96) {
          const offset = (y / 64) % 2 === 0 ? 0 : 48;
          ctx.fillStyle = (x + y) % 128 === 0 ? '#a8a29e' : '#8b8e93';
          ctx.fillRect((x + offset) % 512, y + 3, 90, 58);
          ctx.strokeStyle = '#57534e';
          ctx.lineWidth = 3;
          ctx.strokeRect((x + offset) % 512, y + 3, 90, 58);
        }
      }
      drawLanes('#fef08a', 0.3);
      break;
    case 'roman_tile':
      ctx.fillStyle = '#efe6d0';
      ctx.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 64) {
        for (let x = 0; x < 512; x += 64) {
          ctx.fillStyle = (x / 64 + y / 64) % 2 === 0 ? '#f5eedc' : '#e2d5b8';
          ctx.fillRect(x + 2, y + 2, 60, 60);
        }
      }
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(16, 0, 14, 512);
      ctx.fillRect(482, 0, 14, 512);
      drawLanes('#d97706', 0.32);
      break;
    case 'fantasy_marble':
      ctx.fillStyle = '#3b2c68';
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 4;
      for (let y = 0; y < 512; y += 128) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
      }
      drawLanes('#38bdf8', 0.45);
      break;
    case 'cyber_asphalt':
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect((i * 73) % 512, (i * 137) % 512, 4, 4);
      }
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(12, 0, 10, 512);
      ctx.fillRect(490, 0, 10, 512);
      drawLanes('#22d3ee', 0.5);
      break;
    case 'space_deck':
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 6;
      for (let y = 0; y < 512; y += 128) {
        ctx.strokeRect(24, y + 6, 464, 116);
      }
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(10, 0, 8, 512);
      ctx.fillRect(494, 0, 8, 512);
      drawLanes('#38bdf8', 0.35);
      break;
    case 'desert_sandstone':
      ctx.fillStyle = '#eab366';
      ctx.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 64) {
        ctx.fillStyle = y % 128 === 0 ? '#e3a552' : '#f1bf79';
        ctx.fillRect(0, y, 512, 62);
      }
      drawLanes('#92400e', 0.25);
      break;
    case 'jungle_ruin':
      ctx.fillStyle = '#6f8f69';
      ctx.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 64) {
        for (let x = 0; x < 512; x += 64) {
          ctx.fillStyle = (x + y) % 128 === 0 ? '#789872' : '#63825d';
          ctx.fillRect(x + 2, y + 2, 60, 60);
        }
      }
      drawLanes('#bef264', 0.32);
      break;
    case 'ice_glacier':
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(40, 0);
      ctx.lineTo(180, 220);
      ctx.lineTo(110, 512);
      ctx.moveTo(390, 0);
      ctx.lineTo(310, 290);
      ctx.lineTo(440, 512);
      ctx.stroke();
      drawLanes('#0284c7', 0.35);
      break;
    case 'volcanic_basalt':
      ctx.fillStyle = '#3f3a36';
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 120);
      ctx.lineTo(150, 210);
      ctx.lineTo(90, 512);
      ctx.moveTo(512, 300);
      ctx.lineTo(360, 380);
      ctx.lineTo(420, 512);
      ctx.stroke();
      drawLanes('#fb923c', 0.38);
      break;
    case 'wasteland_highway':
      ctx.fillStyle = '#57534e';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(14, 0, 12, 512);
      ctx.fillRect(486, 0, 12, 512);
      drawLanes('#facc15', 0.45);
      break;
    case 'underwater_coral':
      ctx.fillStyle = '#0e7490';
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 60; i++) {
        ctx.fillStyle = 'rgba(153, 246, 228, 0.14)';
        ctx.beginPath();
        ctx.arc((i * 89) % 512, (i * 151) % 512, 16 + (i % 12), 0, Math.PI * 2);
        ctx.fill();
      }
      drawLanes('#5eead4', 0.4);
      break;
    case 'mech_steel':
      ctx.fillStyle = '#374151';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#f59e0b';
      for (let y = 0; y < 512; y += 64) {
        ctx.fillRect(0, y, 22, 32);
        ctx.fillRect(490, y + 32, 22, 32);
      }
      ctx.strokeStyle = '#6b7280';
      ctx.lineWidth = 4;
      for (let y = 0; y < 512; y += 128) {
        ctx.beginPath();
        ctx.moveTo(22, y);
        ctx.lineTo(490, y);
        ctx.stroke();
      }
      drawLanes('#fbbf24', 0.45);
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
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.68, bottomHex);
  grad.addColorStop(1, bottomHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  skyCache.set(key, tex);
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

  // Rounded backdrop
  const pad = 12;
  const r = 28;
  ctx.fillStyle = bgColor;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.lineTo(canvas.width - pad - r, pad);
  ctx.quadraticCurveTo(canvas.width - pad, pad, canvas.width - pad, pad + r);
  ctx.lineTo(canvas.width - pad, canvas.height - pad - r);
  ctx.quadraticCurveTo(canvas.width - pad, canvas.height - pad, canvas.width - pad - r, canvas.height - pad);
  ctx.lineTo(pad + r, canvas.height - pad);
  ctx.quadraticCurveTo(pad, canvas.height - pad, pad, canvas.height - pad - r);
  ctx.lineTo(pad, pad + r);
  ctx.quadraticCurveTo(pad, pad, pad + r, pad);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 8;

  if (subText) {
    ctx.font = '900 72px system-ui, -apple-system, sans-serif';
    ctx.fillText(mainText, canvas.width / 2, canvas.height / 2 - 20);
    ctx.font = '800 28px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(subText, canvas.width / 2, canvas.height / 2 + 44);
  } else {
    ctx.font = '900 94px system-ui, -apple-system, sans-serif';
    ctx.fillText(mainText, canvas.width / 2, canvas.height / 2 + 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createGateTexture(
  label: string,
  subLabel: string,
  positive: boolean,
  risky = false,
  shootable = false
): THREE.CanvasTexture {
  const bg = risky
    ? 'rgba(180, 83, 9, 0.82)'
    : positive
      ? 'rgba(14, 165, 233, 0.78)'
      : 'rgba(220, 38, 38, 0.8)';
  const border = risky
    ? '#fde047'
    : positive
      ? shootable
        ? '#4ade80'
        : '#bae6fd'
      : '#fca5a5';
  return createLabelTexture(label, subLabel, bg, border, '#ffffff');
}
