import * as THREE from 'three';

const textureCache = new Map();

function createCanvas(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx, size };
}

function finalizeTexture(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a procedural texture by pattern and base hex color.
 */
export function getPatternTexture(pattern, hexColor = '#ffffff', repeatX = 1, repeatY = 1) {
  const key = `${pattern}_${hexColor}_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const { canvas, ctx, size } = createCanvas(256);
  const base = new THREE.Color(hexColor);
  const r = Math.round(base.r * 255);
  const g = Math.round(base.g * 255);
  const b = Math.round(base.b * 255);

  const shade = (delta) =>
    `rgb(${Math.min(255, Math.max(0, r + delta))}, ${Math.min(255, Math.max(0, g + delta))}, ${Math.min(255, Math.max(0, b + delta))})`;

  ctx.fillStyle = shade(0);
  ctx.fillRect(0, 0, size, size);

  if (pattern === 'wood') {
    const planks = 6;
    const plankH = size / planks;
    for (let i = 0; i < planks; i++) {
      const offset = ((i % 3) - 1) * 7;
      ctx.fillStyle = shade(offset);
      ctx.fillRect(0, i * plankH, size, plankH);

      // Wood grain streaks
      ctx.strokeStyle = shade(offset - 14);
      ctx.lineWidth = 1;
      for (let j = 0; j < 7; j++) {
        ctx.beginPath();
        const y = i * plankH + ((j + 0.5) * plankH) / 7;
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(size * 0.33, y + Math.sin(i + j) * 3, size * 0.66, y - Math.cos(i + j) * 3, size, y);
        ctx.stroke();
      }
      // Plank seam
      ctx.fillStyle = shade(-28);
      ctx.fillRect(0, i * plankH, size, 2);
      const jointX = ((i * 97 + 40) % (size - 30)) + 15;
      ctx.fillRect(jointX, i * plankH, 2, plankH);
    }
  } else if (pattern === 'tile') {
    const cells = 4;
    const cell = size / cells;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const delta = ((x + y) % 2 === 0 ? 4 : -4) + (((x * 7 + y * 13) % 5) - 2);
        ctx.fillStyle = shade(delta);
        ctx.fillRect(x * cell + 2, y * cell + 2, cell - 4, cell - 4);
      }
    }
    ctx.strokeStyle = shade(-26);
    ctx.lineWidth = 3;
    for (let i = 0; i <= cells; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cell, 0);
      ctx.lineTo(i * cell, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * cell);
      ctx.lineTo(size, i * cell);
      ctx.stroke();
    }
  } else if (pattern === 'brick') {
    const rows = 8;
    const cols = 4;
    const rh = size / rows;
    const cw = size / cols;
    // Mortar background
    ctx.fillStyle = 'rgb(205, 198, 188)';
    ctx.fillRect(0, 0, size, size);
    for (let row = 0; row < rows; row++) {
      const stagger = (row % 2) * (cw / 2);
      for (let col = -1; col <= cols; col++) {
        const jitter = ((row * 17 + col * 31) % 24) - 12;
        ctx.fillStyle = shade(jitter);
        ctx.fillRect(col * cw + stagger + 2, row * rh + 2, cw - 4, rh - 4);
      }
    }
  } else if (pattern === 'stone') {
    ctx.fillStyle = shade(-24);
    ctx.fillRect(0, 0, size, size);
    const stones = [
      [2, 2, 120, 60], [126, 2, 128, 60],
      [2, 66, 78, 58], [84, 66, 98, 58], [186, 66, 68, 58],
      [2, 128, 134, 60], [140, 128, 114, 60],
      [2, 192, 64, 62], [70, 192, 110, 62], [184, 192, 70, 62],
    ];
    stones.forEach(([x, y, w, h], idx) => {
      const d = ((idx * 19) % 24) - 12;
      ctx.fillStyle = shade(d);
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = shade(d + 10);
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
    });
  } else if (pattern === 'shingle') {
    const rows = 8;
    const cols = 6;
    const rh = size / rows;
    const cw = size / cols;
    for (let row = 0; row < rows; row++) {
      const stagger = (row % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const d = ((row * 13 + col * 7) % 14) - 7;
        ctx.fillStyle = shade(d);
        ctx.fillRect(col * cw + stagger, row * rh, cw - 2, rh - 2);
      }
      ctx.fillStyle = shade(-22);
      ctx.fillRect(0, (row + 1) * rh - 2, size, 2);
    }
  } else if (pattern === 'carpet' || pattern === 'plaster' || pattern === 'concrete') {
    const grain = pattern === 'carpet' ? 18 : pattern === 'concrete' ? 14 : 7;
    const step = pattern === 'carpet' ? 3 : 4;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const noise = (((x * 37 + y * 91) % 100) / 100 - 0.5) * grain;
        ctx.fillStyle = shade(Math.round(noise));
        ctx.fillRect(x, y, step, step);
      }
    }
  } else if (pattern === 'metal') {
    for (let i = 0; i < 8; i++) {
      const x = (i * size) / 8;
      ctx.fillStyle = shade(i % 2 === 0 ? 4 : -4);
      ctx.fillRect(x, 0, size / 8, size);
      ctx.fillStyle = shade(-15);
      ctx.fillRect(x, 0, 2, size);
    }
  }

  const tex = finalizeTexture(canvas, repeatX, repeatY, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates lush grass terrain texture
 */
export function getGrassTexture(repeat = 40) {
  const key = `world_grass_${repeat}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const { canvas, ctx, size } = createCanvas(256);
  ctx.fillStyle = '#4e9643';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1800; i++) {
    const x = (i * 73) % size;
    const y = (i * 137) % size;
    const tone = i % 3 === 0 ? '#5aa64d' : i % 3 === 1 ? '#428439' : '#65b357';
    ctx.fillStyle = tone;
    ctx.fillRect(x, y, 3, 5);
  }

  const tex = finalizeTexture(canvas, repeat, repeat, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates asphalt road texture with dashed center lines and curbs
 */
export function getRoadTexture(repeatX = 1, repeatY = 12) {
  const key = `world_road_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const { canvas, ctx, size } = createCanvas(256);
  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, size, size);

  // Asphalt speckle
  for (let i = 0; i < 1200; i++) {
    const x = (i * 53) % size;
    const y = (i * 97) % size;
    ctx.fillStyle = i % 2 === 0 ? '#40464e' : '#2d3138';
    ctx.fillRect(x, y, 2, 2);
  }

  // Sidewalks / road shoulders
  ctx.fillStyle = '#8b9199';
  ctx.fillRect(0, 0, 22, size);
  ctx.fillRect(size - 22, 0, 22, size);

  // White edge lines
  ctx.fillStyle = '#d8dde3';
  ctx.fillRect(26, 0, 5, size);
  ctx.fillRect(size - 31, 0, 5, size);

  // Dashed yellow center line
  ctx.fillStyle = '#e5b842';
  ctx.fillRect(size / 2 - 4, 16, 8, 96);
  ctx.fillRect(size / 2 - 4, 144, 8, 96);

  const tex = finalizeTexture(canvas, repeatX, repeatY, true);
  textureCache.set(key, tex);
  return tex;
}
