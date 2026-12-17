import * as THREE from 'three';
import { WorldEnvironment } from './environment.js';
import {
  createItemModel,
  applyItemAppearance,
  toggleItemInteractive,
  animateModels,
} from './models.js';
import { CATALOG_MAP, PLOTS } from './catalog.js';
import { CAREER_MISSIONS, computeHouseStats } from './missions.js';
import { sound } from './audio.js';

export const FLOOR_HEIGHT = 3.16;

export class DreamHouseEngine {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.cb = callbacks;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.15, 420);

    // Environment
    this.env = new WorldEnvironment(this.scene);

    // Game State
    this.gameMode = 'creative'; // 'creative' | 'career'
    this.money = 18000;
    this.activeTab = 'build'; // 'build' | 'buy' | 'decorate' | 'play'
    this.cameraMode = 'third'; // 'third' | 'first'
    this.currentFloor = 1; // 1 | 2
    this.gridSnap = 1.0; // 1.0 | 0.5 | 0
    this.activePlotId = 'lakeside';
    this.activePlotSize = { w: 16, d: 16 };
    this.completedMissions = new Set();

    // Placed Objects
    this.houseGroup = new THREE.Group();
    this.scene.add(this.houseGroup);
    this.placedObjects = []; // Array of { uid, itemId, x, z, floor, rotY, color, pattern, price, mesh }
    this.nextUid = 1;

    // Placement & Selection State
    this.placingItemId = null;
    this.placingColor = null;
    this.placingPattern = null;
    this.placingRotY = 0;
    this.ghostMesh = null;
    this.ghostValid = true;
    this.movingRecord = null; // If moving an existing object
    this.selectedRecord = null;
    this.selectionHelper = null;

    // Undo / Redo Stacks
    this.undoStack = [];
    this.redoStack = [];

    // Camera Orbit (3rd-person) & FPS (1st-person) state
    const center = this.env.getActivePlotCenter();
    this.orbitTarget = new THREE.Vector3(center.x, 0.8, center.z);
    this.orbitYaw = Math.PI * 0.25;
    this.orbitPitch = 0.58;
    this.orbitRadius = 23;

    this.fpsPos = new THREE.Vector3(center.x, 1.68, center.z + 10);
    this.fpsYaw = 0;
    this.fpsPitch = -0.05;
    this.fpsVelY = 0;
    this.fpsOnGround = true;

    // Input State
    this.keys = new Set();
    this.raycaster = new THREE.Raycaster();
    this.mouseNDC = new THREE.Vector2();
    this.pointerDownPos = null;
    this.isDraggingOrbit = false;
    this.dragMoved = false;
    this.lastPointer = { x: 0, y: 0 };

    // Graphics settings
    this.shadowsEnabled = true;

    this._initSelectionHelper();
    this._bindEvents();
    this._updateCameraTransform();

    this.clock = new THREE.Clock();
    this._loop();
  }

  _initSelectionHelper() {
    const box = new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5));
    this.selectionHelper = new THREE.Box3Helper(box, 0x38bdf8);
    this.selectionHelper.visible = false;
    this.scene.add(this.selectionHelper);
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.dragMoved = false;

      if (this.cameraMode === 'first') {
        this.isDraggingOrbit = true;
      } else {
        // Right/Middle always orbit; Left drags orbit if moved, or clicks if stationary
        if (e.button === 1 || e.button === 2 || e.button === 0) {
          this.isDraggingOrbit = true;
        }
      }
      this._updateMouseNDC(e);
    });

    window.addEventListener('pointermove', (e) => {
      this._updateMouseNDC(e);

      if (this.cameraMode === 'first' && document.pointerLockElement === this.canvas) {
        this.fpsYaw -= e.movementX * 0.0022;
        this.fpsPitch = THREE.MathUtils.clamp(this.fpsPitch - e.movementY * 0.0022, -1.35, 1.35);
        return;
      }

      if (this.isDraggingOrbit && this.pointerDownPos) {
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        const totalDist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);

        if (totalDist > 5) {
          this.dragMoved = true;
          if (this.cameraMode === 'third') {
            this.orbitYaw -= dx * 0.0065;
            this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.0055, 0.12, 1.42);
          } else {
            this.fpsYaw -= dx * 0.0045;
            this.fpsPitch = THREE.MathUtils.clamp(this.fpsPitch - dy * 0.0045, -1.35, 1.35);
          }
        }
        this.lastPointer = { x: e.clientX, y: e.clientY };
      }

      if (this.ghostMesh && !this.dragMoved) {
        this._updateGhostPosition();
      }
    });

    window.addEventListener('pointerup', (e) => {
      const wasDrag = this.dragMoved;
      this.isDraggingOrbit = false;
      this.pointerDownPos = null;

      if (e.target !== this.canvas) return;
      if (wasDrag) return;

      if (e.button === 2) {
        // Right click cancels placement or deselects
        if (this.placingItemId || this.movingRecord) {
          this.cancelPlacement();
        } else {
          this.selectObject(null);
        }
        return;
      }

      if (e.button === 0) {
        this._handleCanvasClick();
      }
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (this.cameraMode === 'third') {
          this.orbitRadius = THREE.MathUtils.clamp(this.orbitRadius + e.deltaY * 0.02, 5.5, 68);
        } else {
          this.camera.fov = THREE.MathUtils.clamp(this.camera.fov + e.deltaY * 0.03, 35, 82);
          this.camera.updateProjectionMatrix();
        }
      },
      { passive: false }
    );

    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
      const key = e.key.toLowerCase();
      this.keys.add(key);

      if (key === 'r') {
        this.rotateActive();
      } else if (key === 'delete' || key === 'backspace') {
        if (this.selectedRecord) {
          e.preventDefault();
          this.deleteSelected();
        }
      } else if ((e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        this.undo();
      } else if ((e.ctrlKey || e.metaKey) && key === 'y') {
        e.preventDefault();
        this.redo();
      } else if (key === 'escape') {
        if (this.placingItemId || this.movingRecord) this.cancelPlacement();
        else this.selectObject(null);
      } else if (key === 'v') {
        this.toggleCameraMode();
      } else if (key === '1') {
        this.setFloor(1);
      } else if (key === '2') {
        this.setFloor(2);
      } else if (key === ' ' && this.cameraMode === 'first' && this.fpsOnGround) {
        e.preventDefault();
        this.fpsVelY = 5.4;
        this.fpsOnGround = false;
      } else if (key === 'e' && this.cameraMode === 'first') {
        this._interactCenterRay();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
  }

  _updateMouseNDC(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  // ==================== CAMERA MODES ====================
  setCameraMode(mode) {
    this.cameraMode = mode;
    if (mode === 'first') {
      const center = this.env.getActivePlotCenter();
      // Place player just in front of active plot facing house
      const dirZ = center.z > 0 ? -1 : 1;
      const baseH = (this.currentFloor - 1) * FLOOR_HEIGHT;
      this.fpsPos.set(center.x, baseH + 1.68, center.z + dirZ * (this.activePlotSize.d / 2 + 1.5));
      this.fpsYaw = dirZ > 0 ? 0 : Math.PI;
      this.fpsPitch = 0;
      this.camera.fov = 64;
      this.camera.updateProjectionMatrix();
      this.cancelPlacement();
      this.selectObject(null);
    } else {
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock();
      }
      this.camera.fov = 58;
      this.camera.updateProjectionMatrix();
    }
    this.cb.onStateChange?.();
  }

  toggleCameraMode() {
    this.setCameraMode(this.cameraMode === 'third' ? 'first' : 'third');
  }

  focusPlot(plotId = this.activePlotId) {
    const plot = PLOTS.find((p) => p.id === plotId);
    if (!plot) return;
    this.orbitTarget.set(plot.center.x, (this.currentFloor - 1) * FLOOR_HEIGHT + 0.8, plot.center.z);
    if (this.cameraMode === 'first') {
      const dirZ = plot.center.z > 0 ? -1 : 1;
      this.fpsPos.set(plot.center.x, 1.68, plot.center.z + dirZ * (this.activePlotSize.d / 2 + 2));
    }
  }

  _updateCameraMovement(dt) {
    if (this.cameraMode === 'third') {
      const speed = (this.keys.has('shift') ? 28 : 16) * dt;
      const forward = new THREE.Vector3(-Math.sin(this.orbitYaw), 0, -Math.cos(this.orbitYaw));
      const right = new THREE.Vector3(Math.cos(this.orbitYaw), 0, -Math.sin(this.orbitYaw));

      if (this.keys.has('w') || this.keys.has('arrowup')) this.orbitTarget.addScaledVector(forward, speed);
      if (this.keys.has('s') || this.keys.has('arrowdown')) this.orbitTarget.addScaledVector(forward, -speed);
      if (this.keys.has('d') || this.keys.has('arrowright')) this.orbitTarget.addScaledVector(right, speed);
      if (this.keys.has('a') || this.keys.has('arrowleft')) this.orbitTarget.addScaledVector(right, -speed);

      // Keep within world bounds
      this.orbitTarget.x = THREE.MathUtils.clamp(this.orbitTarget.x, -85, 85);
      this.orbitTarget.z = THREE.MathUtils.clamp(this.orbitTarget.z, -85, 85);
      this.orbitTarget.y = THREE.MathUtils.lerp(
        this.orbitTarget.y,
        (this.currentFloor - 1) * FLOOR_HEIGHT + 0.8,
        Math.min(1, dt * 8)
      );
    } else {
      // First-person walking
      const speed = (this.keys.has('shift') ? 9.5 : 5.2) * dt;
      const forward = new THREE.Vector3(-Math.sin(this.fpsYaw), 0, -Math.cos(this.fpsYaw));
      const right = new THREE.Vector3(Math.cos(this.fpsYaw), 0, -Math.sin(this.fpsYaw));

      if (this.keys.has('w') || this.keys.has('arrowup')) this.fpsPos.addScaledVector(forward, speed);
      if (this.keys.has('s') || this.keys.has('arrowdown')) this.fpsPos.addScaledVector(forward, -speed);
      if (this.keys.has('d') || this.keys.has('arrowright')) this.fpsPos.addScaledVector(right, speed);
      if (this.keys.has('a') || this.keys.has('arrowleft')) this.fpsPos.addScaledVector(right, -speed);

      // Floor elevation & gravity
      const groundEye = (this.currentFloor - 1) * FLOOR_HEIGHT + 1.68;
      if (!this.fpsOnGround || this.fpsPos.y > groundEye + 0.05) {
        this.fpsVelY -= 15 * dt;
        this.fpsPos.y += this.fpsVelY * dt;
        if (this.fpsPos.y <= groundEye) {
          this.fpsPos.y = groundEye;
          this.fpsVelY = 0;
          this.fpsOnGround = true;
        }
      } else {
        this.fpsPos.y = THREE.MathUtils.lerp(this.fpsPos.y, groundEye, Math.min(1, dt * 10));
      }

      this.fpsPos.x = THREE.MathUtils.clamp(this.fpsPos.x, -95, 95);
      this.fpsPos.z = THREE.MathUtils.clamp(this.fpsPos.z, -95, 95);
    }

    this._updateCameraTransform();
  }

  _updateCameraTransform() {
    if (this.cameraMode === 'third') {
      const horiz = Math.cos(this.orbitPitch) * this.orbitRadius;
      const vert = Math.sin(this.orbitPitch) * this.orbitRadius;
      this.camera.position.set(
        this.orbitTarget.x + Math.sin(this.orbitYaw) * horiz,
        this.orbitTarget.y + vert,
        this.orbitTarget.z + Math.cos(this.orbitYaw) * horiz
      );
      this.camera.lookAt(this.orbitTarget);
    } else {
      this.camera.position.copy(this.fpsPos);
      const euler = new THREE.Euler(this.fpsPitch, this.fpsYaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(euler);
    }
  }

  // ==================== FLOOR / PLOT / MODE ====================
  setFloor(floor) {
    this.currentFloor = floor === 2 ? 2 : 1;
    if (this.ghostMesh) this._updateGhostPosition();
    this.cb.onToast?.(`Switched to ${this.currentFloor === 1 ? 'Ground Floor (1st Storey)' : 'Upper Floor (2nd Storey)'}`);
    this.cb.onStateChange?.();
  }

  setPlot(plotId, size = null) {
    const plot = PLOTS.find((p) => p.id === plotId);
    if (!plot) return;

    const oldCenter = this.env.getActivePlotCenter();
    this.activePlotId = plotId;
    this.activePlotSize = size ? { ...size } : { ...plot.defaultSize };
    this.env.setActivePlot(plotId, this.activePlotSize);

    // Move existing built house objects relative to new plot center so player keeps their build!
    const dx = plot.center.x - oldCenter.x;
    const dz = plot.center.z - oldCenter.z;
    for (const rec of this.placedObjects) {
      rec.mesh.position.x += dx;
      rec.mesh.position.z += dz;
    }
    this._updateSelectionHelper();
    this.focusPlot(plotId);
    this.cb.onToast?.(`Selected Plot: ${plot.name}`);
    this.cb.onStateChange?.();
  }

  setPlotSize(w, d) {
    this.activePlotSize = { w, d };
    this.env.setActivePlot(this.activePlotId, this.activePlotSize);
    this.cb.onToast?.(`Plot resized to ${w}m × ${d}m`);
    this.cb.onStateChange?.();
  }

  setGameMode(mode) {
    this.gameMode = mode;
    if (mode === 'career' && this.money < 0) {
      this.money = 18000;
    }
    this.cb.onToast?.(mode === 'creative' ? 'Creative Mode: Unlimited Funds' : 'Career Mode: Complete Missions & Earn Cash!');
    this.cb.onStateChange?.();
  }

  setActiveTab(tab) {
    this.activeTab = tab;
    if (tab === 'play') {
      this.cancelPlacement();
      this.selectObject(null);
      this.env.setGridVisible(false);
    } else {
      this.env.setGridVisible(true);
    }
    this.cb.onStateChange?.();
  }

  // ==================== PLACEMENT & BUILDING ====================
  startPlacing(itemId) {
    const item = CATALOG_MAP[itemId];
    if (!item) return;

    if (this.cameraMode === 'first') {
      this.setCameraMode('third');
    }

    if (this.currentFloor === 2 && !item.allowSecondFloor) {
      this.setFloor(1);
    }

    this._clearGhost();
    this.selectObject(null);
    this.movingRecord = null;
    this.placingItemId = itemId;
    this.placingColor = item.defaultColor;
    this.placingPattern = item.defaultPattern || null;
    this.placingRotY = 0;

    this._createGhostMesh(itemId, this.placingColor, this.placingPattern);
    this._updateGhostPosition();
    this.cb.onStateChange?.();
  }

  startMovingSelected() {
    if (!this.selectedRecord) return;
    const rec = this.selectedRecord;
    this.movingRecord = {
      record: rec,
      origX: rec.x,
      origZ: rec.z,
      origFloor: rec.floor,
      origRotY: rec.rotY,
    };
    rec.mesh.visible = false;
    this.selectObject(null);

    this.placingItemId = rec.itemId;
    this.placingColor = rec.color;
    this.placingPattern = rec.pattern;
    this.placingRotY = rec.rotY;
    this.currentFloor = rec.floor;

    this._createGhostMesh(rec.itemId, rec.color, rec.pattern);
    this._updateGhostPosition();
    this.cb.onToast?.('Click to place in new position (Right-click or Esc to cancel)');
    this.cb.onStateChange?.();
  }

  cancelPlacement() {
    if (this.movingRecord) {
      this.movingRecord.record.mesh.visible = true;
      this.movingRecord = null;
    }
    this.placingItemId = null;
    this._clearGhost();
    this.cb.onStateChange?.();
  }

  _createGhostMesh(itemId, color, pattern) {
    this.ghostMesh = createItemModel(itemId, color, pattern);
    this.ghostMesh.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = false;
        c.receiveShadow = false;
        c.material = c.material.clone();
        c.material.transparent = true;
        c.material.opacity = 0.62;
      }
    });
    this.scene.add(this.ghostMesh);
  }

  _clearGhost() {
    if (this.ghostMesh) {
      this.scene.remove(this.ghostMesh);
      this.ghostMesh = null;
    }
  }

  _getGroundPointOnFloorPlane(floor) {
    const item = this.placingItemId ? CATALOG_MAP[this.placingItemId] : null;
    let planeY = (floor - 1) * FLOOR_HEIGHT;
    if (item?.isRoof) {
      planeY = (floor - 1) * FLOOR_HEIGHT + 3.0;
    }
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
    this.raycaster.setFromCamera(this.mouseNDC, this.camera);
    const hit = new THREE.Vector3();
    const ok = this.raycaster.ray.intersectPlane(plane, hit);
    return ok ? hit : null;
  }

  _hasFloorUnderneath(relX, relZ, floor) {
    for (const rec of this.placedObjects) {
      if (rec.floor !== floor) continue;
      if (!rec.itemId.startsWith('floor_')) continue;
      const item = CATALOG_MAP[rec.itemId];
      const hw = item.size.w / 2 + 0.1;
      const hd = item.size.d / 2 + 0.1;
      if (Math.abs(relX - rec.x) <= hw && Math.abs(relZ - rec.z) <= hd) {
        return true;
      }
    }
    return false;
  }

  _computeWorldY(itemId, relX, relZ, floor) {
    const item = CATALOG_MAP[itemId];
    const base = (floor - 1) * FLOOR_HEIGHT;
    if (item.isRoof) {
      return base + 3.0;
    }
    if (
      itemId.startsWith('floor_') ||
      itemId.startsWith('wall_') ||
      itemId.startsWith('door_') ||
      itemId.startsWith('window_') ||
      itemId === 'stairs_wood' ||
      itemId === 'pillar_column' ||
      itemId === 'swimming_pool' ||
      itemId === 'garage_unit'
    ) {
      return base;
    }
    // Furniture & indoor items sit cleanly atop floor slabs (0.16m)
    return this._hasFloorUnderneath(relX, relZ, floor) ? base + 0.16 : base;
  }

  _isWithinPlot(relX, relZ, itemId, rotY) {
    const item = CATALOG_MAP[itemId];
    const cos = Math.abs(Math.cos(rotY));
    const sin = Math.abs(Math.sin(rotY));
    const spanW = item.size.w * cos + item.size.d * sin;
    const spanD = item.size.w * sin + item.size.d * cos;

    const maxX = this.activePlotSize.w / 2 - spanW / 2 + 0.25;
    const maxZ = this.activePlotSize.d / 2 - spanD / 2 + 0.25;
    return Math.abs(relX) <= maxX && Math.abs(relZ) <= maxZ;
  }

  _updateGhostPosition() {
    if (!this.ghostMesh || !this.placingItemId) return;
    const hit = this._getGroundPointOnFloorPlane(this.currentFloor);
    if (!hit) return;

    const center = this.env.getActivePlotCenter();
    let relX = hit.x - center.x;
    let relZ = hit.z - center.z;

    if (this.gridSnap > 0) {
      relX = Math.round(relX / this.gridSnap) * this.gridSnap;
      relZ = Math.round(relZ / this.gridSnap) * this.gridSnap;
    }

    const worldY = this._computeWorldY(this.placingItemId, relX, relZ, this.currentFloor);
    this.ghostMesh.position.set(center.x + relX, worldY, center.z + relZ);
    this.ghostMesh.rotation.y = this.placingRotY;

    const inBounds = this._isWithinPlot(relX, relZ, this.placingItemId, this.placingRotY);
    const item = CATALOG_MAP[this.placingItemId];
    const canAfford = this.movingRecord || this.gameMode === 'creative' || this.money >= item.price;

    this.ghostValid = inBounds && canAfford;
    this.ghostMesh.traverse((c) => {
      if (c.isMesh) {
        c.material.emissive.setHex(this.ghostValid ? 0x10b981 : 0xef4444);
        c.material.emissiveIntensity = this.ghostValid ? 0.22 : 0.45;
      }
    });
  }

  _handleCanvasClick() {
    // First-person or Play mode: interact with clicked object!
    if (this.activeTab === 'play' || this.cameraMode === 'first') {
      this.raycaster.setFromCamera(this.mouseNDC, this.camera);
      const hits = this.raycaster.intersectObjects(this.houseGroup.children, true);
      if (hits.length > 0) {
        const rec = this._findRecordFromMesh(hits[0].object);
        if (rec) {
          const msg = toggleItemInteractive(rec.mesh);
          if (msg) {
            sound.door();
            this.cb.onToast?.(msg);
          }
        }
      }
      return;
    }

    // Placing or Moving mode
    if (this.placingItemId && this.ghostMesh) {
      this._updateGhostPosition();
      const item = CATALOG_MAP[this.placingItemId];
      const center = this.env.getActivePlotCenter();
      const relX = this.ghostMesh.position.x - center.x;
      const relZ = this.ghostMesh.position.z - center.z;

      if (!this._isWithinPlot(relX, relZ, this.placingItemId, this.placingRotY)) {
        sound.error();
        this.cb.onToast?.('Place inside the highlighted plot boundary!', 'error');
        return;
      }

      if (this.movingRecord) {
        // Finish moving
        const { record, origX, origZ, origFloor, origRotY } = this.movingRecord;
        record.x = relX;
        record.z = relZ;
        record.floor = this.currentFloor;
        record.rotY = this.placingRotY;
        record.mesh.position.set(
          center.x + relX,
          this._computeWorldY(record.itemId, relX, relZ, record.floor),
          center.z + relZ
        );
        record.mesh.rotation.y = this.placingRotY;
        record.mesh.visible = true;

        this._pushUndo({
          type: 'move',
          uid: record.uid,
          from: { x: origX, z: origZ, floor: origFloor, rotY: origRotY },
          to: { x: relX, z: relZ, floor: this.currentFloor, rotY: this.placingRotY },
        });

        this.movingRecord = null;
        this.placingItemId = null;
        this._clearGhost();
        this.selectObject(record);
        sound.place();
        this._checkMissions();
        this.cb.onStateChange?.();
        return;
      }

      // Place brand new item
      if (this.gameMode === 'career' && this.money < item.price) {
        sound.error();
        this.cb.onToast?.(`Not enough funds! Need $${item.price.toLocaleString()}`, 'error');
        return;
      }

      if (this.gameMode === 'career') {
        this.money -= item.price;
      }

      const record = this._spawnRecord({
        itemId: this.placingItemId,
        x: relX,
        z: relZ,
        floor: this.currentFloor,
        rotY: this.placingRotY,
        color: this.placingColor,
        pattern: this.placingPattern,
      });

      this._pushUndo({
        type: 'place',
        snapshot: this._serializeRecord(record),
        spent: this.gameMode === 'career' ? item.price : 0,
      });

      sound.place();
      this._checkMissions();
      this.cb.onStateChange?.();
      return;
    }

    // Selection Mode
    this.raycaster.setFromCamera(this.mouseNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.houseGroup.children, true);
    if (hits.length > 0) {
      const rec = this._findRecordFromMesh(hits[0].object);
      if (rec) {
        this.selectObject(rec);
        sound.select();
        return;
      }
    }
    this.selectObject(null);
  }

  _interactCenterRay() {
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const hits = this.raycaster.intersectObjects(this.houseGroup.children, true);
    if (hits.length > 0 && hits[0].distance < 6) {
      const rec = this._findRecordFromMesh(hits[0].object);
      if (rec) {
        const msg = toggleItemInteractive(rec.mesh);
        if (msg) {
          sound.door();
          this.cb.onToast?.(msg);
        }
      }
    }
  }

  _findRecordFromMesh(obj) {
    let curr = obj;
    while (curr && curr.parent !== this.houseGroup) {
      curr = curr.parent;
    }
    if (!curr) return null;
    return this.placedObjects.find((r) => r.mesh === curr) || null;
  }

  _spawnRecord(data, forcedUid = null) {
    const item = CATALOG_MAP[data.itemId];
    if (!item) return null;
    const center = this.env.getActivePlotCenter();
    const mesh = createItemModel(data.itemId, data.color, data.pattern);
    const worldY = this._computeWorldY(data.itemId, data.x, data.z, data.floor || 1);
    mesh.position.set(center.x + data.x, worldY, center.z + data.z);
    mesh.rotation.y = data.rotY || 0;

    // Pop-in animation scale
    mesh.scale.set(0.85, 0.85, 0.85);
    mesh.userData.popScale = 0.85;

    this.houseGroup.add(mesh);
    const uid = forcedUid ?? this.nextUid++;
    if (uid >= this.nextUid) this.nextUid = uid + 1;

    const record = {
      uid,
      itemId: data.itemId,
      x: data.x,
      z: data.z,
      floor: data.floor || 1,
      rotY: data.rotY || 0,
      color: data.color || item.defaultColor,
      pattern: data.pattern || item.defaultPattern || null,
      price: item.price,
      mesh,
    };
    this.placedObjects.push(record);
    return record;
  }

  selectObject(record) {
    this.selectedRecord = record;
    this._updateSelectionHelper();
    this.cb.onStateChange?.();
  }

  _updateSelectionHelper() {
    if (!this.selectedRecord) {
      this.selectionHelper.visible = false;
      return;
    }
    const box = new THREE.Box3().setFromObject(this.selectedRecord.mesh);
    box.expandByScalar(0.08);
    this.selectionHelper.box.copy(box);
    this.selectionHelper.visible = true;
  }

  rotateActive(angle = Math.PI / 2) {
    if (this.ghostMesh) {
      this.placingRotY = (this.placingRotY + angle) % (Math.PI * 2);
      this._updateGhostPosition();
      sound.rotate();
    } else if (this.selectedRecord) {
      const prev = this.selectedRecord.rotY;
      const next = (prev + angle) % (Math.PI * 2);
      this.selectedRecord.rotY = next;
      this.selectedRecord.mesh.rotation.y = next;
      this._updateSelectionHelper();
      this._pushUndo({
        type: 'move',
        uid: this.selectedRecord.uid,
        from: { x: this.selectedRecord.x, z: this.selectedRecord.z, floor: this.selectedRecord.floor, rotY: prev },
        to: { x: this.selectedRecord.x, z: this.selectedRecord.z, floor: this.selectedRecord.floor, rotY: next },
      });
      sound.rotate();
    }
  }

  recolorSelectedOrActive(color, pattern = null) {
    if (this.ghostMesh && this.placingItemId) {
      this.placingColor = color;
      if (pattern) this.placingPattern = pattern;
      applyItemAppearance(this.ghostMesh, color, pattern);
      return;
    }
    if (this.selectedRecord) {
      const prevColor = this.selectedRecord.color;
      const prevPattern = this.selectedRecord.pattern;
      this.selectedRecord.color = color;
      if (pattern) this.selectedRecord.pattern = pattern;
      applyItemAppearance(this.selectedRecord.mesh, color, pattern);
      this._pushUndo({
        type: 'recolor',
        uid: this.selectedRecord.uid,
        from: { color: prevColor, pattern: prevPattern },
        to: { color, pattern: this.selectedRecord.pattern },
      });
      sound.select();
      this.cb.onStateChange?.();
    }
  }

  deleteSelected() {
    if (!this.selectedRecord) return;
    const rec = this.selectedRecord;
    const snapshot = this._serializeRecord(rec);
    const refund = this.gameMode === 'career' ? rec.price : 0;

    this.houseGroup.remove(rec.mesh);
    this.placedObjects = this.placedObjects.filter((r) => r.uid !== rec.uid);
    if (refund > 0) this.money += refund;

    this._pushUndo({ type: 'delete', snapshot, refund });
    this.selectObject(null);
    sound.delete();
    this._checkMissions();
    this.cb.onStateChange?.();
  }

  // ==================== UNDO / REDO ====================
  _pushUndo(action) {
    this.undoStack.push(action);
    if (this.undoStack.length > 60) this.undoStack.shift();
    this.redoStack.length = 0;
  }

  undo() {
    const action = this.undoStack.pop();
    if (!action) return;

    if (action.type === 'place') {
      const rec = this.placedObjects.find((r) => r.uid === action.snapshot.uid);
      if (rec) {
        this.houseGroup.remove(rec.mesh);
        this.placedObjects = this.placedObjects.filter((r) => r.uid !== rec.uid);
        if (this.selectedRecord?.uid === rec.uid) this.selectObject(null);
      }
      if (action.spent && this.gameMode === 'career') this.money += action.spent;
    } else if (action.type === 'delete') {
      this._spawnRecord(action.snapshot, action.snapshot.uid);
      if (action.refund && this.gameMode === 'career') this.money = Math.max(0, this.money - action.refund);
    } else if (action.type === 'move') {
      const rec = this.placedObjects.find((r) => r.uid === action.uid);
      if (rec) {
        const center = this.env.getActivePlotCenter();
        rec.x = action.from.x;
        rec.z = action.from.z;
        rec.floor = action.from.floor;
        rec.rotY = action.from.rotY;
        rec.mesh.position.set(
          center.x + rec.x,
          this._computeWorldY(rec.itemId, rec.x, rec.z, rec.floor),
          center.z + rec.z
        );
        rec.mesh.rotation.y = rec.rotY;
        if (this.selectedRecord?.uid === rec.uid) this._updateSelectionHelper();
      }
    } else if (action.type === 'recolor') {
      const rec = this.placedObjects.find((r) => r.uid === action.uid);
      if (rec) {
        rec.color = action.from.color;
        rec.pattern = action.from.pattern;
        applyItemAppearance(rec.mesh, rec.color, rec.pattern);
      }
    }

    this.redoStack.push(action);
    sound.rotate();
    this._checkMissions();
    this.cb.onStateChange?.();
  }

  redo() {
    const action = this.redoStack.pop();
    if (!action) return;

    if (action.type === 'place') {
      this._spawnRecord(action.snapshot, action.snapshot.uid);
      if (action.spent && this.gameMode === 'career') this.money = Math.max(0, this.money - action.spent);
    } else if (action.type === 'delete') {
      const rec = this.placedObjects.find((r) => r.uid === action.snapshot.uid);
      if (rec) {
        this.houseGroup.remove(rec.mesh);
        this.placedObjects = this.placedObjects.filter((r) => r.uid !== rec.uid);
      }
      if (action.refund && this.gameMode === 'career') this.money += action.refund;
    } else if (action.type === 'move') {
      const rec = this.placedObjects.find((r) => r.uid === action.uid);
      if (rec) {
        const center = this.env.getActivePlotCenter();
        rec.x = action.to.x;
        rec.z = action.to.z;
        rec.floor = action.to.floor;
        rec.rotY = action.to.rotY;
        rec.mesh.position.set(
          center.x + rec.x,
          this._computeWorldY(rec.itemId, rec.x, rec.z, rec.floor),
          center.z + rec.z
        );
        rec.mesh.rotation.y = rec.rotY;
      }
    } else if (action.type === 'recolor') {
      const rec = this.placedObjects.find((r) => r.uid === action.uid);
      if (rec) {
        rec.color = action.to.color;
        rec.pattern = action.to.pattern;
        applyItemAppearance(rec.mesh, rec.color, rec.pattern);
      }
    }

    this.undoStack.push(action);
    sound.rotate();
    this._checkMissions();
    this.cb.onStateChange?.();
  }

  // ==================== MISSIONS & STATS ====================
  getHouseStats() {
    return computeHouseStats(this.placedObjects);
  }

  _checkMissions() {
    if (this.gameMode !== 'career') return;
    const stats = this.getHouseStats();
    for (const mission of CAREER_MISSIONS) {
      if (this.completedMissions.has(mission.id)) continue;
      const allDone = mission.requirements.every((r) => r.check(stats));
      if (allDone) {
        this.completedMissions.add(mission.id);
        this.money += mission.reward;
        sound.missionComplete();
        this.cb.onToast?.(
          `Mission Complete: ${mission.title}! +$${mission.reward.toLocaleString()}`,
          'mission'
        );
      }
    }
  }

  // ==================== SAVE / LOAD / CLEAR ====================
  _serializeRecord(rec) {
    return {
      uid: rec.uid,
      itemId: rec.itemId,
      x: Number(rec.x.toFixed(3)),
      z: Number(rec.z.toFixed(3)),
      floor: rec.floor,
      rotY: Number(rec.rotY.toFixed(4)),
      color: rec.color,
      pattern: rec.pattern,
    };
  }

  exportBlueprint(name = 'My Dream House') {
    return {
      version: 1,
      name,
      savedAt: new Date().toISOString(),
      plotId: this.activePlotId,
      plotSize: this.activePlotSize,
      gameMode: this.gameMode,
      money: this.money,
      completedMissions: Array.from(this.completedMissions),
      items: this.placedObjects.map((r) => this._serializeRecord(r)),
    };
  }

  loadBlueprint(bp) {
    if (!bp || !Array.isArray(bp.items)) return;
    this.clearHouse(false);

    if (bp.plotId) {
      this.activePlotId = bp.plotId;
      this.activePlotSize = bp.plotSize || { w: 16, d: 16 };
      this.env.setActivePlot(this.activePlotId, this.activePlotSize);
    }
    if (bp.gameMode) this.gameMode = bp.gameMode;
    if (typeof bp.money === 'number') this.money = bp.money;
    if (Array.isArray(bp.completedMissions)) {
      this.completedMissions = new Set(bp.completedMissions);
    }

    // Spawn floors first so furniture elevation detects floor slabs cleanly!
    const floorsFirst = [...bp.items].sort((a, b) => {
      const af = a.itemId.startsWith('floor_') ? 0 : 1;
      const bf = b.itemId.startsWith('floor_') ? 0 : 1;
      return af - bf;
    });

    for (const item of floorsFirst) {
      this._spawnRecord(item);
    }

    this.undoStack.length = 0;
    this.redoStack.length = 0;
    this.focusPlot(this.activePlotId);
    this._checkMissions();
    this.cb.onStateChange?.();
  }

  clearHouse(resetUndo = true) {
    for (const rec of this.placedObjects) {
      this.houseGroup.remove(rec.mesh);
    }
    this.placedObjects = [];
    this.selectObject(null);
    this.cancelPlacement();
    if (resetUndo) {
      this.undoStack.length = 0;
      this.redoStack.length = 0;
    }
    this.cb.onStateChange?.();
  }

  setShadowsEnabled(enabled) {
    this.shadowsEnabled = enabled;
    this.renderer.shadowMap.enabled = enabled;
    this.sunLightStateDirty = true;
    this.env.sunLight.castShadow = enabled;
  }

  // ==================== MAIN LOOP ====================
  _loop() {
    requestAnimationFrame(() => this._loop());
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    this._updateCameraMovement(dt);

    const focus = this.cameraMode === 'third' ? this.orbitTarget : this.fpsPos;
    this.env.update(dt, elapsed, focus);

    // Pop-in animation on newly placed items
    for (const rec of this.placedObjects) {
      if (rec.mesh.userData.popScale !== undefined && rec.mesh.userData.popScale < 1) {
        rec.mesh.userData.popScale = Math.min(1, rec.mesh.userData.popScale + dt * 2.4);
        const s = rec.mesh.userData.popScale;
        rec.mesh.scale.set(s, s, s);
      }
    }

    animateModels(
      this.placedObjects.map((r) => r.mesh),
      dt,
      this.env.getNightFactor()
    );

    this.renderer.render(this.scene, this.camera);
  }
}
