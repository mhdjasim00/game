import * as THREE from 'three';
import { getPatternTexture } from './textures.js';
import { CATALOG_MAP } from './catalog.js';

function makeStdMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.65,
    metalness: opts.metalness ?? 0.05,
    map: opts.map ?? null,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
  });
}

function makeGlassMat(opacity = 0.35, tint = 0xaad8f5) {
  return new THREE.MeshPhysicalMaterial({
    color: tint,
    roughness: 0.08,
    metalness: 0.1,
    transmission: 0.25,
    transparent: true,
    opacity,
    reflectivity: 0.9,
  });
}

function addBox(parent, w, h, d, x, y, z, mat, paintRole = null) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (paintRole) mesh.userData.paintRole = paintRole;
  parent.add(mesh);
  return mesh;
}

function buildWallWithTrim(group, w, h, d, primaryMat, trimMat) {
  addBox(group, w, h, d, 0, h / 2, 0, primaryMat, 'primary');
  // Baseboard & crown trim
  addBox(group, w + 0.01, 0.12, d + 0.04, 0, 0.06, 0, trimMat);
  addBox(group, w + 0.01, 0.08, d + 0.03, 0, h - 0.04, 0, trimMat);
}

/**
 * Creates a detailed 3D Three.js Group for any catalog itemId.
 */
export function createItemModel(itemId, colorOverride = null, patternOverride = null) {
  const item = CATALOG_MAP[itemId];
  if (!item) return new THREE.Group();

  const color = colorOverride || item.defaultColor;
  const pattern = patternOverride || item.defaultPattern || null;
  const group = new THREE.Group();
  group.userData.itemId = itemId;
  group.userData.color = color;
  group.userData.pattern = pattern;

  const primaryTex = pattern ? getPatternTexture(pattern, color, Math.max(1, Math.round(item.size.w / 2)), 1) : null;
  const primaryMat = makeStdMat(primaryTex ? 0xffffff : color, {
    map: primaryTex,
    roughness: pattern === 'metal' ? 0.35 : pattern === 'tile' ? 0.32 : 0.72,
    metalness: pattern === 'metal' ? 0.45 : 0.05,
  });

  const trimMat = makeStdMat(0xeae6de, { roughness: 0.55 });
  const darkWoodMat = makeStdMat(0x5b3c26, { map: getPatternTexture('wood', '#5b3c26', 1, 1), roughness: 0.65 });
  const oakMat = makeStdMat(0xb8834d, { map: getPatternTexture('wood', '#b8834d', 1, 1), roughness: 0.6 });
  const metalMat = makeStdMat(0xadb5bd, { roughness: 0.25, metalness: 0.85 });
  const darkMetalMat = makeStdMat(0x2a2e35, { roughness: 0.35, metalness: 0.75 });
  const glassMat = makeGlassMat();

  switch (itemId) {
    // ==================== FLOORS ====================
    case 'floor_tile':
    case 'floor_large': {
      const { w, h, d } = item.size;
      const tex = getPatternTexture(pattern || 'wood', color, w / 2, d / 2);
      const floorMat = makeStdMat(0xffffff, {
        map: tex,
        roughness: pattern === 'tile' ? 0.28 : pattern === 'carpet' ? 0.92 : 0.6,
      });
      addBox(group, w, h, d, 0, h / 2, 0, floorMat, 'primary');
      break;
    }

    // ==================== WALLS ====================
    case 'wall_solid':
    case 'wall_wide': {
      const { w, h, d } = item.size;
      buildWallWithTrim(group, w, h, d, primaryMat, trimMat);
      break;
    }

    case 'wall_half': {
      const { w, h, d } = item.size;
      addBox(group, w, 0.14, d + 0.04, 0, 0.07, 0, trimMat);
      addBox(group, w, 0.07, d + 0.04, 0, h - 0.035, 0, primaryMat, 'primary');
      addBox(group, 0.08, h, 0.1, -w / 2 + 0.04, h / 2, 0, darkMetalMat);
      addBox(group, 0.08, h, 0.1, w / 2 - 0.04, h / 2, 0, darkMetalMat);
      const glassPanel = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, h - 0.24, 0.04), glassMat);
      glassPanel.position.set(0, h / 2, 0);
      group.add(glassPanel);
      break;
    }

    // ==================== DOORS ====================
    case 'door_modern':
    case 'door_glass': {
      const { w, h, d } = item.size;
      const wallSurroundingMat = makeStdMat(0xf2ece1, { map: getPatternTexture('plaster', '#f2ece1', 1, 1) });
      // Left, right, and header wall around a 1.05m x 2.25m opening
      const doorW = 1.05;
      const doorH = 2.25;
      const sideW = (w - doorW) / 2;
      addBox(group, sideW, h, d, -w / 2 + sideW / 2, h / 2, 0, wallSurroundingMat);
      addBox(group, sideW, h, d, w / 2 - sideW / 2, h / 2, 0, wallSurroundingMat);
      addBox(group, doorW, h - doorH, d, 0, doorH + (h - doorH) / 2, 0, wallSurroundingMat);
      // Door frame
      addBox(group, 0.07, doorH, d + 0.05, -doorW / 2 + 0.035, doorH / 2, 0, trimMat);
      addBox(group, 0.07, doorH, d + 0.05, doorW / 2 - 0.035, doorH / 2, 0, trimMat);
      addBox(group, doorW, 0.07, d + 0.05, 0, doorH - 0.035, 0, trimMat);

      // Hinged leaf pivot
      const pivot = new THREE.Group();
      pivot.position.set(-doorW / 2 + 0.06, 0, 0);
      const leafW = doorW - 0.12;
      if (itemId === 'door_modern') {
        addBox(pivot, leafW, doorH - 0.06, 0.06, leafW / 2, (doorH - 0.06) / 2, 0, primaryMat, 'primary');
        // Decorative glass slit
        const slit = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.075), glassMat);
        slit.position.set(leafW * 0.7, 1.25, 0);
        pivot.add(slit);
      } else {
        addBox(pivot, leafW, 0.1, 0.06, leafW / 2, 0.05, 0, primaryMat, 'primary');
        addBox(pivot, leafW, 0.1, 0.06, leafW / 2, doorH - 0.1, 0, primaryMat, 'primary');
        addBox(pivot, 0.08, doorH - 0.06, 0.06, 0.04, (doorH - 0.06) / 2, 0, primaryMat, 'primary');
        addBox(pivot, 0.08, doorH - 0.06, 0.06, leafW - 0.04, (doorH - 0.06) / 2, 0, primaryMat, 'primary');
        const pane = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.16, doorH - 0.25, 0.03), glassMat);
        pane.position.set(leafW / 2, doorH / 2 - 0.02, 0);
        pivot.add(pane);
      }
      // Door handle
      addBox(pivot, 0.12, 0.03, 0.12, leafW - 0.12, 1.05, 0, metalMat);
      group.add(pivot);

      group.userData.interactiveType = 'door';
      group.userData.isOpen = false;
      group.userData.doorPivot = pivot;
      break;
    }

    // ==================== WINDOWS ====================
    case 'window_picture':
    case 'window_double': {
      const { w, h, d } = item.size;
      const numPanes = itemId === 'window_double' ? 2 : 1;
      const paneW = numPanes === 2 ? 1.35 : 1.3;
      const winH = 1.45;
      const sillY = 0.85;

      // Bottom & top wall bands
      addBox(group, w, sillY, d, 0, sillY / 2, 0, primaryMat, 'primary');
      addBox(group, w, h - (sillY + winH), d, 0, sillY + winH + (h - sillY - winH) / 2, 0, primaryMat, 'primary');

      if (numPanes === 1) {
        const sideW = (w - paneW) / 2;
        addBox(group, sideW, winH, d, -w / 2 + sideW / 2, sillY + winH / 2, 0, primaryMat, 'primary');
        addBox(group, sideW, winH, d, w / 2 - sideW / 2, sillY + winH / 2, 0, primaryMat, 'primary');
        // Frame & sill
        addBox(group, paneW + 0.12, 0.07, d + 0.12, 0, sillY + 0.02, 0, trimMat);
        addBox(group, 0.05, winH, 0.08, 0, sillY + winH / 2, 0, darkMetalMat);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(paneW - 0.04, winH - 0.06, 0.04), glassMat.clone());
        glass.position.set(0, sillY + winH / 2, 0);
        glass.userData.windowGlass = true;
        group.add(glass);
      } else {
        // 3 pillars for twin windows
        addBox(group, 0.42, winH, d, -w / 2 + 0.21, sillY + winH / 2, 0, primaryMat, 'primary');
        addBox(group, 0.46, winH, d, 0, sillY + winH / 2, 0, primaryMat, 'primary');
        addBox(group, 0.42, winH, d, w / 2 - 0.21, sillY + winH / 2, 0, primaryMat, 'primary');
        for (const cx of [-0.9, 0.9]) {
          addBox(group, paneW + 0.1, 0.07, d + 0.12, cx, sillY + 0.02, 0, trimMat);
          const glass = new THREE.Mesh(new THREE.BoxGeometry(paneW - 0.04, winH - 0.06, 0.04), glassMat.clone());
          glass.position.set(cx, sillY + winH / 2, 0);
          glass.userData.windowGlass = true;
          group.add(glass);
        }
      }
      break;
    }

    // ==================== STAIRS & PILLARS ====================
    case 'stairs_wood': {
      const steps = 12;
      const totalH = 3.16;
      const totalD = 3.8;
      const stepH = totalH / steps;
      const stepD = totalD / steps;
      for (let i = 0; i < steps; i++) {
        addBox(
          group,
          1.75,
          0.12,
          stepD + 0.04,
          0,
          (i + 0.5) * stepH,
          totalD / 2 - (i + 0.5) * stepD,
          primaryMat,
          'primary'
        );
      }
      // Side stringers & handrail
      const len = Math.hypot(totalH, totalD);
      const angle = Math.atan2(totalH, totalD);
      for (const sx of [-0.92, 0.92]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, len), darkMetalMat);
        rail.position.set(sx, totalH / 2 + 0.95, 0);
        rail.rotation.x = angle;
        rail.castShadow = true;
        group.add(rail);

        const post1 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 8), darkMetalMat);
        post1.position.set(sx, 0.48, totalD / 2 - 0.1);
        group.add(post1);

        const post2 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 8), darkMetalMat);
        post2.position.set(sx, totalH + 0.45, -totalD / 2 + 0.1);
        group.add(post2);
      }
      break;
    }

    case 'pillar_column': {
      addBox(group, 0.46, 0.18, 0.46, 0, 0.09, 0, trimMat);
      addBox(group, 0.34, 2.64, 0.34, 0, 1.5, 0, primaryMat, 'primary');
      addBox(group, 0.46, 0.18, 0.46, 0, 2.91, 0, trimMat);
      break;
    }

    // ==================== ROOFS ====================
    case 'roof_gable': {
      const { w, h, d } = item.size;
      const shape = new THREE.Shape();
      shape.moveTo(-w / 2 - 0.25, 0);
      shape.lineTo(w / 2 + 0.25, 0);
      shape.lineTo(0, h);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: d + 0.3, bevelEnabled: false });
      geo.translate(0, 0, -(d + 0.3) / 2);
      const mesh = new THREE.Mesh(geo, primaryMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.paintRole = 'primary';
      group.add(mesh);
      // Gable fascia trim
      addBox(group, w + 0.5, 0.12, d + 0.36, 0, 0.06, 0, trimMat);
      break;
    }

    case 'roof_flat': {
      const { w, h, d } = item.size;
      addBox(group, w + 0.4, h, d + 0.4, 0, h / 2, 0, primaryMat, 'primary');
      addBox(group, w + 0.5, 0.1, d + 0.5, 0, h - 0.05, 0, trimMat);
      break;
    }

    case 'roof_pyramid': {
      const { w, h } = item.size;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(w * 0.76, h, 4), primaryMat);
      cone.position.y = h / 2 + 0.08;
      cone.rotation.y = Math.PI / 4;
      cone.castShadow = true;
      cone.receiveShadow = true;
      cone.userData.paintRole = 'primary';
      group.add(cone);
      addBox(group, w + 0.4, 0.12, w + 0.4, 0, 0.06, 0, trimMat);
      break;
    }

    // ==================== BEDROOM ====================
    case 'bed_king':
    case 'bed_single': {
      const isKing = itemId === 'bed_king';
      const bw = isKing ? 2.0 : 1.15;
      const bd = 2.1;
      // Frame & headboard
      addBox(group, bw, 0.28, bd, 0, 0.22, 0, darkWoodMat);
      addBox(group, bw + 0.08, 1.12, 0.14, 0, 0.56, -bd / 2 + 0.05, primaryMat, 'primary');
      // Mattress
      addBox(group, bw - 0.1, 0.26, bd - 0.14, 0, 0.46, 0.02, makeStdMat(0xf5f5f5));
      // Duvet
      addBox(group, bw - 0.06, 0.28, bd * 0.64, 0, 0.48, bd * 0.16, primaryMat, 'primary');
      // Pillows
      const pCount = isKing ? 2 : 1;
      for (let i = 0; i < pCount; i++) {
        const px = isKing ? (i === 0 ? -0.46 : 0.46) : 0;
        addBox(group, 0.65, 0.14, 0.42, px, 0.64, -bd / 2 + 0.38, makeStdMat(0xffffff));
      }
      break;
    }

    case 'wardrobe': {
      addBox(group, 1.55, 2.05, 0.6, 0, 1.025, 0, primaryMat, 'primary');
      addBox(group, 0.74, 1.9, 0.04, -0.38, 1.02, 0.31, oakMat);
      addBox(group, 0.74, 1.9, 0.04, 0.38, 1.02, 0.31, oakMat);
      addBox(group, 0.03, 0.28, 0.04, -0.08, 1.05, 0.34, metalMat);
      addBox(group, 0.03, 0.28, 0.04, 0.08, 1.05, 0.34, metalMat);
      break;
    }

    // ==================== LIVING ROOM ====================
    case 'sofa_sectional': {
      // Main sofa + L-chaise
      addBox(group, 2.7, 0.34, 0.9, 0, 0.25, -0.45, primaryMat, 'primary');
      addBox(group, 0.95, 0.34, 1.85, -0.875, 0.25, 0.025, primaryMat, 'primary');
      addBox(group, 2.7, 0.56, 0.22, 0, 0.58, -0.8, primaryMat, 'primary');
      addBox(group, 0.2, 0.5, 0.9, 1.25, 0.36, -0.45, primaryMat, 'primary');
      // Accent throw cushions
      addBox(group, 0.38, 0.35, 0.16, -1.0, 0.56, -0.58, makeStdMat(0xcfa24a));
      addBox(group, 0.38, 0.35, 0.16, 0.85, 0.56, -0.58, makeStdMat(0xbf6249));
      break;
    }

    case 'sofa_modern': {
      addBox(group, 2.15, 0.32, 0.9, 0, 0.26, 0, primaryMat, 'primary');
      addBox(group, 2.15, 0.54, 0.2, 0, 0.56, -0.35, primaryMat, 'primary');
      addBox(group, 0.18, 0.45, 0.9, -0.985, 0.38, 0, primaryMat, 'primary');
      addBox(group, 0.18, 0.45, 0.9, 0.985, 0.38, 0, primaryMat, 'primary');
      for (const lx of [-0.95, 0.95]) {
        for (const lz of [-0.35, 0.35]) {
          addBox(group, 0.06, 0.14, 0.06, lx, 0.07, lz, darkWoodMat);
        }
      }
      break;
    }

    case 'tv_unit': {
      addBox(group, 1.95, 0.42, 0.46, 0, 0.24, 0, primaryMat, 'primary');
      addBox(group, 1.5, 0.88, 0.06, 0, 1.0, -0.05, darkMetalMat);
      addBox(group, 0.12, 0.18, 0.08, 0, 0.52, -0.05, darkMetalMat);
      const screenMat = makeStdMat(0x141b29, {
        roughness: 0.15,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.75,
      });
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.78), screenMat);
      screen.position.set(0, 1.0, -0.015);
      group.add(screen);

      group.userData.interactiveType = 'tv';
      group.userData.isOn = true;
      group.userData.tvScreenMat = screenMat;
      break;
    }

    case 'coffee_table': {
      // Woven rug underneath
      addBox(group, 2.2, 0.02, 1.5, 0, 0.01, 0, makeStdMat(0xd6cfc2, { roughness: 0.95 }));
      addBox(group, 1.35, 0.07, 0.8, 0, 0.4, 0, primaryMat, 'primary');
      for (const lx of [-0.58, 0.58]) {
        for (const lz of [-0.32, 0.32]) {
          addBox(group, 0.05, 0.38, 0.05, lx, 0.19, lz, darkMetalMat);
        }
      }
      // Vase decor
      const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.2, 12), makeStdMat(0x4b8ca8, { roughness: 0.25 }));
      vase.position.set(0.2, 0.53, 0);
      group.add(vase);
      break;
    }

    case 'bookshelf': {
      addBox(group, 1.2, 1.9, 0.38, 0, 0.95, 0, primaryMat, 'primary');
      const bookColors = [0xc0392b, 0x2980b9, 0x27ae60, 0xe67e22, 0x8e44ad];
      for (let s = 0; s < 4; s++) {
        const sy = 0.25 + s * 0.42;
        addBox(group, 1.12, 0.04, 0.36, 0, sy, 0.02, oakMat);
        for (let b = 0; b < 5; b++) {
          const bh = 0.22 + ((s + b) % 3) * 0.04;
          addBox(group, 0.08, bh, 0.24, -0.4 + b * 0.14, sy + bh / 2 + 0.02, 0.04, makeStdMat(bookColors[(s + b) % bookColors.length]));
        }
      }
      break;
    }

    // ==================== DINING & STUDY ====================
    case 'dining_set': {
      addBox(group, 1.9, 0.07, 1.0, 0, 0.76, 0, primaryMat, 'primary');
      for (const lx of [-0.82, 0.82]) {
        for (const lz of [-0.4, 0.4]) {
          addBox(group, 0.07, 0.74, 0.07, lx, 0.37, lz, darkWoodMat);
        }
      }
      const chairPos = [
        [-0.5, -0.68, 0], [0.5, -0.68, 0],
        [-0.5, 0.68, Math.PI], [0.5, 0.68, Math.PI],
      ];
      for (const [cx, cz, ry] of chairPos) {
        const chair = new THREE.Group();
        chair.position.set(cx, 0, cz);
        chair.rotation.y = ry;
        addBox(chair, 0.44, 0.06, 0.44, 0, 0.45, 0, trimMat);
        addBox(chair, 0.44, 0.45, 0.06, 0, 0.7, -0.19, trimMat);
        addBox(chair, 0.05, 0.44, 0.05, -0.18, 0.22, -0.18, darkWoodMat);
        addBox(chair, 0.05, 0.44, 0.05, 0.18, 0.22, -0.18, darkWoodMat);
        addBox(chair, 0.05, 0.44, 0.05, -0.18, 0.22, 0.18, darkWoodMat);
        addBox(chair, 0.05, 0.44, 0.05, 0.18, 0.22, 0.18, darkWoodMat);
        group.add(chair);
      }
      break;
    }

    case 'study_desk': {
      addBox(group, 1.45, 0.06, 0.72, 0, 0.75, -0.05, oakMat);
      addBox(group, 0.06, 0.74, 0.66, -0.66, 0.37, -0.05, primaryMat, 'primary');
      addBox(group, 0.38, 0.74, 0.66, 0.5, 0.37, -0.05, primaryMat, 'primary');
      // Monitor
      addBox(group, 0.72, 0.42, 0.04, 0, 1.06, -0.22, darkMetalMat);
      addBox(group, 0.08, 0.14, 0.06, 0, 0.84, -0.22, darkMetalMat);
      const monScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.66, 0.36),
        makeStdMat(0x1e3a5f, { emissive: 0x38bdf8, emissiveIntensity: 0.45 })
      );
      monScreen.position.set(0, 1.06, -0.195);
      group.add(monScreen);
      // Office Chair
      addBox(group, 0.46, 0.08, 0.46, 0, 0.46, 0.42, darkMetalMat);
      addBox(group, 0.44, 0.5, 0.07, 0, 0.74, 0.62, darkMetalMat);
      addBox(group, 0.08, 0.44, 0.08, 0, 0.22, 0.42, metalMat);
      break;
    }

    case 'chair_accent': {
      addBox(group, 0.74, 0.28, 0.74, 0, 0.28, 0, primaryMat, 'primary');
      addBox(group, 0.74, 0.48, 0.16, 0, 0.62, -0.29, primaryMat, 'primary');
      addBox(group, 0.12, 0.34, 0.68, -0.31, 0.45, 0, primaryMat, 'primary');
      addBox(group, 0.12, 0.34, 0.68, 0.31, 0.45, 0, primaryMat, 'primary');
      for (const lx of [-0.3, 0.3]) {
        for (const lz of [-0.3, 0.3]) {
          addBox(group, 0.05, 0.14, 0.05, lx, 0.07, lz, darkWoodMat);
        }
      }
      break;
    }

    // ==================== KITCHEN & BATH ====================
    case 'kitchen_counter': {
      addBox(group, 1.78, 0.85, 0.65, 0, 0.425, 0, primaryMat, 'primary');
      addBox(group, 1.82, 0.06, 0.7, 0, 0.88, 0, makeStdMat(0xf2f4f7, { roughness: 0.2 }));
      // Sink basin & faucet
      addBox(group, 0.62, 0.04, 0.42, 0, 0.9, 0.02, metalMat);
      addBox(group, 0.05, 0.26, 0.05, 0, 1.04, -0.2, metalMat);
      addBox(group, 0.05, 0.05, 0.16, 0, 1.15, -0.14, metalMat);
      break;
    }

    case 'kitchen_stove': {
      addBox(group, 0.92, 0.88, 0.66, 0, 0.44, 0, primaryMat, 'primary');
      addBox(group, 0.74, 0.46, 0.04, 0, 0.42, 0.33, makeStdMat(0x16191f, { roughness: 0.15 }));
      // 4 burners
      for (const bx of [-0.22, 0.22]) {
        for (const bz of [-0.14, 0.14]) {
          const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 14), darkMetalMat);
          burner.position.set(bx, 0.9, bz);
          group.add(burner);
        }
      }
      // Range hood overhead
      addBox(group, 0.9, 0.12, 0.56, 0, 1.88, -0.04, metalMat);
      addBox(group, 0.32, 0.42, 0.28, 0, 2.12, -0.12, metalMat);
      break;
    }

    case 'kitchen_fridge': {
      addBox(group, 0.9, 1.96, 0.76, 0, 0.98, 0, primaryMat, 'primary');
      addBox(group, 0.03, 0.55, 0.05, -0.06, 1.38, 0.4, metalMat);
      addBox(group, 0.03, 0.55, 0.05, 0.06, 1.38, 0.4, metalMat);
      addBox(group, 0.55, 0.03, 0.05, 0, 0.64, 0.4, metalMat);
      addBox(group, 0.22, 0.32, 0.03, -0.22, 1.38, 0.38, darkMetalMat);
      break;
    }

    case 'kitchen_island': {
      addBox(group, 2.0, 0.88, 0.85, 0, 0.44, -0.08, primaryMat, 'primary');
      addBox(group, 2.15, 0.07, 1.02, 0, 0.915, 0, makeStdMat(0xf4f6f9, { roughness: 0.2 }));
      // 2 Bar stools
      for (const sx of [-0.55, 0.55]) {
        const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.07, 14), darkWoodMat);
        seat.position.set(sx, 0.66, 0.45);
        group.add(seat);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.64, 8), darkMetalMat);
        leg.position.set(sx, 0.32, 0.45);
        group.add(leg);
      }
      break;
    }

    case 'bathtub': {
      addBox(group, 1.66, 0.56, 0.82, 0, 0.28, 0, primaryMat, 'primary');
      const water = new THREE.Mesh(
        new THREE.BoxGeometry(1.42, 0.04, 0.62),
        makeGlassMat(0.65, 0x67c7eb)
      );
      water.position.set(0, 0.5, 0);
      group.add(water);
      addBox(group, 0.06, 0.28, 0.06, -0.72, 0.68, 0, metalMat);
      break;
    }

    // ==================== LIGHTING ====================
    case 'floor_lamp': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.06, 16), darkMetalMat);
      base.position.y = 0.03;
      group.add(base);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.65, 10), primaryMat);
      pole.position.y = 0.85;
      pole.userData.paintRole = 'primary';
      group.add(pole);

      const shadeMat = makeStdMat(0xfff1d0, {
        emissive: 0xffc163,
        emissiveIntensity: 0.9,
        roughness: 0.4,
      });
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.32, 16, 1, true), shadeMat);
      shade.position.y = 1.72;
      group.add(shade);

      const light = new THREE.PointLight(0xffcb77, 1.2, 9, 1.8);
      light.position.set(0, 1.65, 0);
      group.add(light);

      group.userData.interactiveType = 'lamp';
      group.userData.isOn = true;
      group.userData.lampLight = light;
      group.userData.lampShadeMat = shadeMat;
      break;
    }

    // ==================== OUTDOOR / LUXURY ====================
    case 'swimming_pool': {
      // Raised stone coping rim + glowing water surface
      const rimMat = makeStdMat(0xdcd7cd, { map: getPatternTexture('stone', '#dcd7cd', 2, 2) });
      addBox(group, 6.0, 0.24, 0.45, 0, 0.12, -1.8, rimMat);
      addBox(group, 6.0, 0.24, 0.45, 0, 0.12, 1.8, rimMat);
      addBox(group, 0.45, 0.24, 3.15, -2.78, 0.12, 0, rimMat);
      addBox(group, 0.45, 0.24, 3.15, 2.78, 0.12, 0, rimMat);

      // Pool floor
      addBox(group, 5.2, 0.05, 3.2, 0, 0.03, 0, makeStdMat(0x166d96));

      // Shimmering water
      const waterMat = new THREE.MeshPhysicalMaterial({
        color: color,
        roughness: 0.08,
        metalness: 0.12,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.78,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.12,
      });
      const water = new THREE.Mesh(new THREE.PlaneGeometry(5.12, 3.16), waterMat);
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.21;
      water.userData.paintRole = 'primary';
      water.userData.poolWater = true;
      group.add(water);

      // Pool ladder
      addBox(group, 0.04, 0.42, 0.04, 2.4, 0.36, -0.3, metalMat);
      addBox(group, 0.04, 0.42, 0.04, 2.4, 0.36, 0.3, metalMat);
      addBox(group, 0.04, 0.04, 0.6, 2.4, 0.56, 0, metalMat);
      break;
    }

    case 'garage_unit': {
      const { w, h, d } = item.size;
      // Floor pad
      addBox(group, w, 0.08, d, 0, 0.04, 0, makeStdMat(0x6e737b));
      // Left, Right, Back walls
      addBox(group, 0.22, h, d, -w / 2 + 0.11, h / 2, 0, primaryMat, 'primary');
      addBox(group, 0.22, h, d, w / 2 - 0.11, h / 2, 0, primaryMat, 'primary');
      addBox(group, w, h, 0.22, 0, h / 2, -d / 2 + 0.11, primaryMat, 'primary');
      // Header above front door
      addBox(group, w, 0.6, 0.24, 0, h - 0.3, d / 2 - 0.12, primaryMat, 'primary');
      // Flat Roof overhang
      addBox(group, w + 0.35, 0.2, d + 0.35, 0, h + 0.1, 0, darkMetalMat);

      // Animated roll-up garage door
      const doorPivot = new THREE.Group();
      doorPivot.position.set(0, h - 0.6, d / 2 - 0.12);
      const garageDoor = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.5, h - 0.62, 0.08),
        makeStdMat(0xd5d9df, { map: getPatternTexture('metal', '#d5d9df', 1, 1), roughness: 0.4 })
      );
      garageDoor.position.set(0, -(h - 0.62) / 2, 0);
      garageDoor.castShadow = true;
      doorPivot.add(garageDoor);
      group.add(doorPivot);

      // Parked sleek sports car inside
      const car = new THREE.Group();
      car.position.set(0, 0.12, -0.35);
      const carPaint = makeStdMat(0xc0392b, { roughness: 0.22, metalness: 0.55 });
      addBox(car, 1.75, 0.45, 3.7, 0, 0.38, 0, carPaint);
      addBox(car, 1.5, 0.42, 1.7, 0, 0.78, -0.15, carPaint);
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.36, 1.62), makeGlassMat(0.65, 0x1e293b));
      windshield.position.set(0, 0.78, -0.15);
      car.add(windshield);
      for (const wx of [-0.85, 0.85]) {
        for (const wz of [-1.15, 1.15]) {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 14), darkMetalMat);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(wx, 0.28, wz);
          car.add(wheel);
        }
      }
      group.add(car);

      group.userData.interactiveType = 'garage';
      group.userData.isOpen = false;
      group.userData.garageDoorPivot = doorPivot;
      break;
    }

    case 'patio_gazebo': {
      const { w, h, d } = item.size;
      addBox(group, w, 0.1, d, 0, 0.05, 0, makeStdMat(0x8f897e, { map: getPatternTexture('stone', '#8f897e', 2, 2) }));
      for (const px of [-w / 2 + 0.2, w / 2 - 0.2]) {
        for (const pz of [-d / 2 + 0.2, d / 2 - 0.2]) {
          addBox(group, 0.16, h, 0.16, px, h / 2, pz, primaryMat, 'primary');
        }
      }
      // Pergola slats
      for (let i = -3; i <= 3; i++) {
        addBox(group, w + 0.2, 0.1, 0.12, 0, h, i * 0.52, primaryMat, 'primary');
      }
      // Firepit table
      const pit = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.35, 12), makeStdMat(0x4b5159));
      pit.position.set(0, 0.24, 0);
      group.add(pit);
      const ember = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), makeStdMat(0xff6b2b, { emissive: 0xff5500, emissiveIntensity: 1.4 }));
      ember.position.set(0, 0.44, 0);
      group.add(ember);
      break;
    }

    case 'garden_fountain': {
      const stoneMat = makeStdMat(color, { map: getPatternTexture('stone', color, 1, 1) });
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.12, 0.35, 16), stoneMat);
      basin.position.y = 0.18;
      basin.userData.paintRole = 'primary';
      basin.castShadow = true;
      group.add(basin);

      const water = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.06, 16), makeGlassMat(0.7, 0x38bdf8));
      water.position.y = 0.34;
      group.add(water);

      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.95, 12), stoneMat);
      pillar.position.y = 0.7;
      pillar.userData.paintRole = 'primary';
      group.add(pillar);

      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.22, 0.22, 14), stoneMat);
      bowl.position.y = 1.15;
      bowl.userData.paintRole = 'primary';
      group.add(bowl);
      break;
    }

    case 'garden_flowerbed': {
      addBox(group, 1.9, 0.28, 0.9, 0, 0.14, 0, darkWoodMat);
      addBox(group, 1.76, 0.22, 0.76, 0, 0.2, 0, makeStdMat(0x4a3525));
      const leafMat = makeStdMat(0x3f8839);
      const bloomMat = makeStdMat(color);
      for (let i = -3; i <= 3; i++) {
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), leafMat);
        bush.position.set(i * 0.24, 0.36, (i % 2) * 0.14);
        group.add(bush);
        const flower = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), bloomMat);
        flower.position.set(i * 0.24, 0.5, (i % 2) * 0.14);
        flower.userData.paintRole = 'primary';
        group.add(flower);
      }
      break;
    }

    case 'garden_hedge': {
      addBox(group, 1.95, 0.95, 0.6, 0, 0.48, 0, primaryMat, 'primary');
      break;
    }

    case 'garden_tree': {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.8, 10), darkWoodMat);
      trunk.position.y = 0.9;
      trunk.castShadow = true;
      group.add(trunk);
      const canopyOffsets = [
        [0, 2.7, 0, 1.25],
        [-0.65, 2.3, 0.4, 0.9],
        [0.65, 2.35, -0.35, 0.92],
        [0.1, 3.3, 0.25, 0.85],
      ];
      for (const [cx, cy, cz, r] of canopyOffsets) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), primaryMat);
        puff.position.set(cx, cy, cz);
        puff.castShadow = true;
        puff.userData.paintRole = 'primary';
        group.add(puff);
      }
      break;
    }

    case 'bbq_grill': {
      addBox(group, 0.9, 0.85, 0.6, 0, 0.425, 0, primaryMat, 'primary');
      addBox(group, 0.92, 0.35, 0.62, 0, 1.0, 0, metalMat);
      addBox(group, 0.32, 0.04, 0.52, -0.62, 0.8, 0, metalMat);
      addBox(group, 0.32, 0.04, 0.52, 0.62, 0.8, 0, metalMat);
      break;
    }

    case 'garden_lantern': {
      addBox(group, 0.22, 1.2, 0.22, 0, 0.6, 0, primaryMat, 'primary');
      const bulbMat = makeStdMat(0xfff4d4, { emissive: 0xffc163, emissiveIntensity: 1.2 });
      addBox(group, 0.24, 0.24, 0.24, 0, 1.32, 0, bulbMat);
      addBox(group, 0.32, 0.08, 0.32, 0, 1.46, 0, primaryMat, 'primary');
      const light = new THREE.PointLight(0xffcb77, 0.85, 7, 1.8);
      light.position.set(0, 1.32, 0);
      group.add(light);

      group.userData.interactiveType = 'lamp';
      group.userData.isOn = true;
      group.userData.lampLight = light;
      group.userData.lampShadeMat = bulbMat;
      break;
    }

    case 'indoor_plant': {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.42, 12), primaryMat);
      pot.position.y = 0.21;
      pot.userData.paintRole = 'primary';
      pot.castShadow = true;
      group.add(pot);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.9, 8), darkWoodMat);
      stem.position.y = 0.72;
      group.add(stem);
      const leafMat = makeStdMat(0x3a8442);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), leafMat);
        leaf.scale.set(1.2, 0.35, 0.8);
        leaf.position.set(Math.cos(ang) * 0.22, 0.95 + (i % 3) * 0.18, Math.sin(ang) * 0.22);
        leaf.rotation.y = ang;
        group.add(leaf);
      }
      break;
    }

    default: {
      addBox(group, 1, 1, 1, 0, 0.5, 0, primaryMat, 'primary');
    }
  }

  return group;
}

/**
 * Updates color and pattern on an already-placed 3D object
 */
export function applyItemAppearance(group, color, pattern = null) {
  const item = CATALOG_MAP[group.userData.itemId];
  if (!item) return;

  group.userData.color = color;
  if (pattern) group.userData.pattern = pattern;
  const activePattern = pattern || group.userData.pattern || item.defaultPattern;

  const repX = Math.max(1, Math.round(item.size.w / 2));
  const repY = item.finishType === 'floor' ? Math.max(1, Math.round(item.size.d / 2)) : 1;
  const tex = activePattern ? getPatternTexture(activePattern, color, repX, repY) : null;

  group.traverse((child) => {
    if (child.isMesh && child.userData.paintRole === 'primary') {
      if (child.userData.poolWater) {
        child.material.color.set(color);
        return;
      }
      child.material = child.material.clone();
      if (tex) {
        child.material.map = tex;
        child.material.color.setHex(0xffffff);
      } else {
        child.material.map = null;
        child.material.color.set(color);
      }
      child.material.needsUpdate = true;
    }
  });
}

/**
 * Toggles interactive state (door open/close, garage open/close, TV on/off, lamp on/off)
 */
export function toggleItemInteractive(group) {
  const type = group.userData.interactiveType;
  if (!type) return null;

  if (type === 'door') {
    group.userData.isOpen = !group.userData.isOpen;
    return group.userData.isOpen ? 'Door opened' : 'Door closed';
  }
  if (type === 'garage') {
    group.userData.isOpen = !group.userData.isOpen;
    return group.userData.isOpen ? 'Garage opened' : 'Garage closed';
  }
  if (type === 'tv') {
    group.userData.isOn = !group.userData.isOn;
    group.userData.tvScreenMat.emissiveIntensity = group.userData.isOn ? 0.75 : 0;
    return group.userData.isOn ? 'TV turned on' : 'TV turned off';
  }
  if (type === 'lamp') {
    group.userData.isOn = !group.userData.isOn;
    const on = group.userData.isOn;
    if (group.userData.lampLight) group.userData.lampLight.intensity = on ? 1.2 : 0;
    if (group.userData.lampShadeMat) group.userData.lampShadeMat.emissiveIntensity = on ? 0.9 : 0;
    return on ? 'Light switched on' : 'Light switched off';
  }
  return null;
}

/**
 * Smoothly animates doors, garage doors, and window night glow each frame
 */
export function animateModels(placedMeshes, dt, nightFactor) {
  for (const group of placedMeshes) {
    const type = group.userData.interactiveType;
    if (type === 'door' && group.userData.doorPivot) {
      const targetRot = group.userData.isOpen ? Math.PI * 0.48 : 0;
      group.userData.doorPivot.rotation.y = THREE.MathUtils.lerp(
        group.userData.doorPivot.rotation.y,
        targetRot,
        Math.min(1, dt * 8)
      );
    } else if (type === 'garage' && group.userData.garageDoorPivot) {
      const targetRot = group.userData.isOpen ? -Math.PI * 0.47 : 0;
      group.userData.garageDoorPivot.rotation.x = THREE.MathUtils.lerp(
        group.userData.garageDoorPivot.rotation.x,
        targetRot,
        Math.min(1, dt * 6)
      );
    }

    // Warm interior window glow at night
    group.traverse((c) => {
      if (c.isMesh && c.userData.windowGlass) {
        c.material.emissive.setHex(0xffd28a);
        c.material.emissiveIntensity = nightFactor * 0.55;
      }
    });
  }
}
