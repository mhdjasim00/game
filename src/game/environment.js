import * as THREE from 'three';
import { getGrassTexture, getRoadTexture } from './textures.js';
import { PLOTS } from './catalog.js';

export class WorldEnvironment {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.timeOfDay = 10.5; // Hours 0..24 (10:30 AM default)
    this.autoCycle = false;
    this.weather = 'clear'; // 'clear' | 'rain' | 'storm' | 'snow'
    this.lightningTimer = 0;

    this.clouds = [];
    this.trees = [];
    this.streetLamps = [];
    this.plotVisuals = new Map();
    this.activePlotId = 'lakeside';
    this.activePlotSize = { w: 16, d: 16 };

    this._initLights();
    this._initSkyAndStars();
    this._initTerrainAndRoads();
    this._initMountains();
    this._initLake();
    this._initNeighborhoodTrees();
    this._initClouds();
    this._initPlotMarkers();
    this._initWeatherParticles();

    this.updateLighting(0);
  }

  _initLights() {
    this.hemiLight = new THREE.HemisphereLight(0xbbe2ff, 0x4b703d, 0.75);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5e4, 1.85);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 160;
    const d = 34;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.lightningLight = new THREE.DirectionalLight(0xdce8ff, 0);
    this.lightningLight.position.set(20, 60, -20);
    this.scene.add(this.lightningLight);
  }

  _initSkyAndStars() {
    // Sun & Moon visible spheres
    const sunGeo = new THREE.SphereGeometry(4.2, 24, 24);
    const sunMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });
    this.sunMesh = new THREE.Mesh(sunGeo, sunMat);
    this.scene.add(this.sunMesh);

    const moonGeo = new THREE.SphereGeometry(2.6, 20, 20);
    const moonMat = new THREE.MeshBasicMaterial({ color: 0xe6eeff });
    this.moonMesh = new THREE.Mesh(moonGeo, moonMat);
    this.scene.add(this.moonMesh);

    // Starfield dome
    const starCount = 600;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const r = 210;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi) + 10;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 1.15,
      transparent: true,
      opacity: 0,
      fog: false,
    });
    this.stars = new THREE.Points(starGeo, this.starMat);
    this.scene.add(this.stars);
  }

  _initTerrainAndRoads() {
    // Ground plane
    const groundGeo = new THREE.PlaneGeometry(420, 420, 64, 64);
    groundGeo.rotateX(-Math.PI / 2);

    // Gentle rolling hills far outside the neighborhood grid (|x|>55 or |z|>55)
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const distEdge = Math.max(Math.abs(x), Math.abs(z));
      if (distEdge > 58) {
        const factor = Math.min(1, (distEdge - 58) / 50);
        const h =
          (Math.sin(x * 0.045) * Math.cos(z * 0.045) * 4.5 +
            Math.sin(x * 0.1 + z * 0.08) * 1.4) *
          factor;
        pos.setY(i, Math.max(-0.4, h));
      }
    }
    groundGeo.computeVertexNormals();

    this.groundMat = new THREE.MeshStandardMaterial({
      map: getGrassTexture(46),
      roughness: 0.92,
      metalness: 0.02,
    });
    this.ground = new THREE.Mesh(groundGeo, this.groundMat);
    this.ground.receiveShadow = true;
    this.group.add(this.ground);

    // Main North-South Road & East-West Avenue
    const roadTexNS = getRoadTexture(1, 16);
    const roadNS = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 190),
      new THREE.MeshStandardMaterial({ map: roadTexNS, roughness: 0.85 })
    );
    roadNS.rotation.x = -Math.PI / 2;
    roadNS.position.y = 0.025;
    roadNS.receiveShadow = true;
    this.group.add(roadNS);

    const roadTexEW = getRoadTexture(1, 16);
    const roadEW = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 190),
      new THREE.MeshStandardMaterial({ map: roadTexEW, roughness: 0.85 })
    );
    roadEW.rotation.x = -Math.PI / 2;
    roadEW.rotation.z = Math.PI / 2;
    roadEW.position.y = 0.028;
    roadEW.receiveShadow = true;
    this.group.add(roadEW);

    // Intersection asphalt pad
    const inter = new THREE.Mesh(
      new THREE.PlaneGeometry(8.8, 8.8),
      new THREE.MeshStandardMaterial({ color: 0x363b42, roughness: 0.85 })
    );
    inter.rotation.x = -Math.PI / 2;
    inter.position.y = 0.032;
    inter.receiveShadow = true;
    this.group.add(inter);

    // Crosswalk stripes around intersection
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe6eaef, roughness: 0.7 });
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      const s1 = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 2.0), stripeMat);
      s1.rotation.x = -Math.PI / 2;
      s1.position.set(i * 0.9, 0.036, 5.2);
      this.group.add(s1);

      const s2 = s1.clone();
      s2.position.set(i * 0.9, 0.036, -5.2);
      this.group.add(s2);

      const s3 = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.45), stripeMat);
      s3.rotation.x = -Math.PI / 2;
      s3.position.set(5.2, 0.036, i * 0.9);
      this.group.add(s3);

      const s4 = s3.clone();
      s4.position.set(-5.2, 0.036, i * 0.9);
      this.group.add(s4);
    }

    // Streetlamps along roads
    const lampCoords = [
      [-5.2, -16], [5.2, -16], [-5.2, 16], [5.2, 16],
      [-5.2, -38], [5.2, -38], [-5.2, 38], [5.2, 38],
      [-20, -5.2], [20, 5.2], [-42, 5.2], [42, -5.2],
    ];
    for (const [lx, lz] of lampCoords) {
      this._addStreetLamp(lx, lz);
    }
  }

  _addStreetLamp(x, z) {
    const lamp = new THREE.Group();
    lamp.position.set(x, 0, z);

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2f36, metalness: 0.6, roughness: 0.4 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.4, 10), poleMat);
    pole.position.y = 2.2;
    pole.castShadow = true;
    lamp.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.09, 0.09), poleMat);
    const dir = x < 0 ? 1 : -1;
    arm.position.set(dir * 0.4, 4.35, 0);
    lamp.add(arm);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d1,
      emissive: 0xffc163,
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), bulbMat);
    bulb.position.set(dir * 0.78, 4.22, 0);
    lamp.add(bulb);

    // Light attached only to select lamps to keep GPU shader budget fast & crisp
    let pointLight = null;
    if (this.streetLamps.length % 2 === 0) {
      pointLight = new THREE.PointLight(0xffcb77, 0, 18, 1.8);
      pointLight.position.set(dir * 0.78, 4.0, 0);
      lamp.add(pointLight);
    }

    this.group.add(lamp);
    this.streetLamps.push({ bulbMat, pointLight });
  }

  _initMountains() {
    const mountainMat1 = new THREE.MeshStandardMaterial({ color: 0x4b6476, roughness: 0.95, flatShading: true });
    const mountainMat2 = new THREE.MeshStandardMaterial({ color: 0x5d7688, roughness: 0.95, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xeef4fa, roughness: 0.85, flatShading: true });

    const ringCount = 26;
    for (let i = 0; i < ringCount; i++) {
      const angle = (i / ringCount) * Math.PI * 2;
      const dist = 148 + (i % 3) * 18;
      const h = 24 + ((i * 19) % 28);
      const r = 20 + ((i * 11) % 16);

      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(r, h, 7),
        i % 2 === 0 ? mountainMat1 : mountainMat2
      );
      cone.position.set(Math.cos(angle) * dist, h * 0.45, Math.sin(angle) * dist);
      cone.rotation.y = i * 0.7;
      this.group.add(cone);

      if (h > 34) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.34, h * 0.34, 7), snowMat);
        cap.position.set(cone.position.x, cone.position.y + h * 0.33, cone.position.z);
        cap.rotation.y = cone.rotation.y;
        this.group.add(cap);
      }
    }
  }

  _initLake() {
    // Scenic pond near (-48, -36)
    const waterGeo = new THREE.CircleGeometry(15, 32);
    waterGeo.rotateX(-Math.PI / 2);
    this.lakeMat = new THREE.MeshPhysicalMaterial({
      color: 0x2a8ab5,
      roughness: 0.12,
      metalness: 0.1,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.88,
    });
    const lake = new THREE.Mesh(waterGeo, this.lakeMat);
    lake.position.set(-54, 0.04, -40);
    lake.scale.set(1.3, 1, 0.9);
    lake.receiveShadow = true;
    this.group.add(lake);

    // Sandy/pebble shore ring
    const shore = new THREE.Mesh(
      new THREE.RingGeometry(14.5, 16.5, 32),
      new THREE.MeshStandardMaterial({ color: 0xb9ab8c, roughness: 0.95 })
    );
    shore.rotation.x = -Math.PI / 2;
    shore.position.set(-54, 0.03, -40);
    shore.scale.set(1.3, 0.9, 1);
    this.group.add(shore);
  }

  _createTree(type = 'pine', scale = 1) {
    const tree = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.9 });
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * scale, 0.28 * scale, 2.2 * scale, 8),
      trunkMat
    );
    trunk.position.y = 1.1 * scale;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    if (type === 'pine') {
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d6b38, roughness: 0.88, flatShading: true });
      const tiers = [
        [1.8, 2.4, 2.2],
        [1.4, 2.1, 3.4],
        [0.95, 1.8, 4.5],
      ];
      for (const [r, h, y] of tiers) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(r * scale, h * scale, 8), leafMat);
        cone.position.y = y * scale;
        cone.castShadow = true;
        cone.receiveShadow = true;
        tree.add(cone);
      }
    } else {
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x458b3d, roughness: 0.86, flatShading: true });
      const offsets = [
        [0, 3.2, 0, 1.55],
        [-0.8, 2.7, 0.5, 1.1],
        [0.85, 2.8, -0.4, 1.15],
        [0.2, 3.8, 0.4, 1.05],
      ];
      for (const [ox, oy, oz, rad] of offsets) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(rad * scale, 1), leafMat);
        puff.position.set(ox * scale, oy * scale, oz * scale);
        puff.castShadow = true;
        puff.receiveShadow = true;
        tree.add(puff);
      }
    }

    return tree;
  }

  _initNeighborhoodTrees() {
    // Place trees strictly outside the 4 buildable plot footprints and roads
    const isClear = (x, z) => {
      if (Math.abs(x) < 7.5 || Math.abs(z) < 7.5) return false; // Roads
      if (Math.hypot(x + 54, z + 40) < 22) return false; // Lake
      for (const p of PLOTS) {
        if (Math.abs(x - p.center.x) < 16 && Math.abs(z - p.center.z) < 16) return false;
      }
      return true;
    };

    for (let i = 0; i < 110; i++) {
      const angle = i * 2.39996; // Golden angle distribution
      const radius = 14 + Math.sqrt(i) * 9.2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      if (!isClear(x, z)) continue;

      const type = i % 3 === 0 ? 'oak' : 'pine';
      const scale = 0.85 + ((i * 17) % 10) * 0.055;
      const tree = this._createTree(type, scale);
      tree.position.set(x, 0, z);
      tree.rotation.y = (i * 1.7) % (Math.PI * 2);
      this.group.add(tree);
      this.trees.push({ mesh: tree, phase: i * 0.6 });
    }
  }

  _initClouds() {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      transparent: true,
      opacity: 0.9,
    });
    this.cloudMat = cloudMat;

    for (let i = 0; i < 14; i++) {
      const cloud = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const geo = new THREE.DodecahedronGeometry(3.5 + (p % 2) * 1.4, 1);
        const mesh = new THREE.Mesh(geo, cloudMat);
        mesh.position.set((p - puffs / 2) * 3.8, (p % 2) * 0.9, ((p * 2) % 3) * 1.1);
        mesh.scale.set(1.4, 0.72, 1.0);
        cloud.add(mesh);
      }
      cloud.position.set((i - 7) * 28, 44 + (i % 4) * 6, ((i * 37) % 140) - 70);
      this.group.add(cloud);
      this.clouds.push({ mesh: cloud, speed: 0.6 + (i % 4) * 0.22 });
    }
  }

  _initPlotMarkers() {
    for (const plot of PLOTS) {
      const plotGroup = new THREE.Group();
      plotGroup.position.set(plot.center.x, 0, plot.center.z);

      // Subtle grass lawn pad
      const lawnGeo = new THREE.PlaneGeometry(1, 1);
      lawnGeo.rotateX(-Math.PI / 2);
      const lawnMat = new THREE.MeshStandardMaterial({
        color: plot.grassTint,
        map: getGrassTexture(6),
        roughness: 0.9,
      });
      const lawn = new THREE.Mesh(lawnGeo, lawnMat);
      lawn.position.y = 0.015;
      lawn.receiveShadow = true;
      plotGroup.add(lawn);

      // Border frame
      const borderMat = new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85 });
      const borderGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-0.5, 0.04, -0.5),
        new THREE.Vector3(0.5, 0.04, -0.5),
        new THREE.Vector3(0.5, 0.04, 0.5),
        new THREE.Vector3(-0.5, 0.04, 0.5),
        new THREE.Vector3(-0.5, 0.04, -0.5),
      ]);
      const border = new THREE.Line(borderGeo, borderMat);
      plotGroup.add(border);

      // Subtle grid helper (shown on active plot in build mode)
      const grid = new THREE.GridHelper(1, 16, 0xffffff, 0xffffff);
      grid.position.y = 0.025;
      grid.material.transparent = true;
      grid.material.opacity = 0.16;
      plotGroup.add(grid);

      // Driveway apron connecting toward nearest road
      const dirToRoadZ = plot.center.z > 0 ? -1 : 1;
      const apron = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 3.2),
        new THREE.MeshStandardMaterial({ color: 0x858b94, roughness: 0.88 })
      );
      apron.rotation.x = -Math.PI / 2;
      apron.position.set(0, 0.02, dirToRoadZ * (plot.defaultSize.d / 2 + 1.5));
      apron.receiveShadow = true;
      plotGroup.add(apron);

      this.group.add(plotGroup);
      this.plotVisuals.set(plot.id, { group: plotGroup, lawn, border, borderMat, grid, apron, plot });
    }

    this.setActivePlot('lakeside', { w: 16, d: 16 });
  }

  setActivePlot(plotId, size) {
    this.activePlotId = plotId;
    this.activePlotSize = { ...size };

    for (const [id, vis] of this.plotVisuals.entries()) {
      const isActive = id === plotId;
      const s = isActive ? size : vis.plot.defaultSize;
      vis.lawn.scale.set(s.w, 1, s.d);
      vis.border.scale.set(s.w, 1, s.d);
      vis.grid.scale.set(s.w, 1, s.d);
      vis.grid.visible = isActive;
      vis.borderMat.color.setHex(isActive ? 0x38bdf8 : 0x94a3b8);
      vis.borderMat.opacity = isActive ? 0.9 : 0.35;

      const dirToRoadZ = vis.plot.center.z > 0 ? -1 : 1;
      vis.apron.position.z = dirToRoadZ * (s.d / 2 + 1.5);
    }

    // Center directional shadow camera around active plot
    const active = this.plotVisuals.get(plotId);
    if (active) {
      const cx = active.plot.center.x;
      const cz = active.plot.center.z;
      this.sunLight.target.position.set(cx, 0, cz);
      this.sunLight.target.updateMatrixWorld();
    }
  }

  setGridVisible(visible) {
    const active = this.plotVisuals.get(this.activePlotId);
    if (active) {
      active.grid.visible = visible;
    }
  }

  _initWeatherParticles() {
    const count = 1600;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = Math.random() * 42;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    this.rainMat = new THREE.PointsMaterial({
      color: 0xaed4f5,
      size: 0.24,
      transparent: true,
      opacity: 0.65,
    });
    this.snowMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.36,
      transparent: true,
      opacity: 0.85,
    });

    this.weatherParticles = new THREE.Points(geo, this.rainMat);
    this.weatherParticles.visible = false;
    this.scene.add(this.weatherParticles);
  }

  setWeather(weather) {
    this.weather = weather;
    if (weather === 'clear') {
      this.weatherParticles.visible = false;
      this.groundMat.roughness = 0.92;
    } else if (weather === 'snow') {
      this.weatherParticles.material = this.snowMat;
      this.weatherParticles.visible = true;
      this.groundMat.roughness = 0.88;
    } else {
      // rain or storm
      this.weatherParticles.material = this.rainMat;
      this.weatherParticles.visible = true;
      this.groundMat.roughness = 0.38; // Wet reflective grass
    }
    this.updateLighting(0);
  }

  setTimeOfDay(hours) {
    this.timeOfDay = ((hours % 24) + 24) % 24;
    this.updateLighting(0);
  }

  getActivePlotCenter() {
    const vis = this.plotVisuals.get(this.activePlotId);
    return vis ? vis.plot.center : { x: 0, z: 0 };
  }

  getNightFactor() {
    // 0 = full day, 1 = deep night
    const t = this.timeOfDay;
    if (t >= 7 && t <= 17.5) return 0;
    if (t > 17.5 && t < 20) return (t - 17.5) / 2.5;
    if (t > 5 && t < 7) return 1 - (t - 5) / 2;
    return 1;
  }

  updateLighting(dt) {
    if (this.autoCycle) {
      this.timeOfDay = (this.timeOfDay + dt * 0.25) % 24; // ~96s full day-night cycle
    }

    const t = this.timeOfDay;
    const sunAngle = ((t - 6) / 24) * Math.PI * 2;
    const sunHeight = Math.sin(sunAngle);
    const sunHoriz = Math.cos(sunAngle);

    const center = this.getActivePlotCenter();
    const orbitR = 95;
    const sx = center.x + sunHoriz * orbitR;
    const sy = sunHeight * orbitR;
    const sz = center.z - 35;

    this.sunMesh.position.set(sx, sy, sz);
    this.sunMesh.visible = sy > -8;
    this.moonMesh.position.set(center.x - sunHoriz * orbitR, -sy, center.z + 35);
    this.moonMesh.visible = -sy > -8;

    // Position directional light from sun during day, moon during night
    if (sunHeight >= 0.05) {
      this.sunLight.position.set(center.x + sunHoriz * 55, Math.max(8, sunHeight * 65), center.z - 25);
    } else {
      this.sunLight.position.set(center.x - sunHoriz * 55, Math.max(12, -sunHeight * 55), center.z + 25);
    }

    const nightFactor = this.getNightFactor();
    const sunsetFactor =
      Math.max(0, 1 - Math.abs(t - 18.2) / 1.6) + Math.max(0, 1 - Math.abs(t - 6.0) / 1.5);

    // Sky & fog color blending
    const daySky = new THREE.Color(0x6db9f2);
    const sunsetSky = new THREE.Color(0xf08c55);
    const nightSky = new THREE.Color(0x0b1426);
    const overcastSky = new THREE.Color(0x526170);

    const skyColor = daySky.clone().lerp(nightSky, nightFactor);
    skyColor.lerp(sunsetSky, Math.min(0.65, sunsetFactor * (1 - nightFactor * 0.5)));

    if (this.weather === 'rain' || this.weather === 'storm') {
      skyColor.lerp(overcastSky, this.weather === 'storm' ? 0.72 : 0.48);
    } else if (this.weather === 'snow') {
      skyColor.lerp(new THREE.Color(0xc4d4e3), 0.55);
    }

    this.scene.background = skyColor;
    if (!this.scene.fog) {
      this.scene.fog = new THREE.FogExp2(skyColor.getHex(), 0.0042);
    } else {
      this.scene.fog.color.copy(skyColor);
      this.scene.fog.density = this.weather === 'clear' ? 0.0038 : 0.0068;
    }

    // Light colors and intensities
    const weatherDim = this.weather === 'storm' ? 0.48 : this.weather === 'rain' ? 0.68 : this.weather === 'snow' ? 0.8 : 1.0;

    if (nightFactor < 0.85) {
      const dayColor = new THREE.Color(0xfff5e4).lerp(new THREE.Color(0xff9c59), Math.min(1, sunsetFactor));
      this.sunLight.color.copy(dayColor);
      this.sunLight.intensity = THREE.MathUtils.lerp(1.9, 0.25, nightFactor) * weatherDim;
    } else {
      this.sunLight.color.setHex(0x88aadd);
      this.sunLight.intensity = 0.42 * weatherDim;
    }

    this.hemiLight.intensity = THREE.MathUtils.lerp(0.82, 0.24, nightFactor) * weatherDim;
    this.hemiLight.color.setHex(nightFactor > 0.6 ? 0x3b5280 : 0xc7e6ff);
    this.starMat.opacity = Math.max(0, (nightFactor - 0.35) / 0.65) * (this.weather === 'clear' ? 0.95 : 0.2);

    this.cloudMat.color.setHex(
      this.weather === 'storm' ? 0x47515e : this.weather === 'rain' ? 0x8b98a8 : nightFactor > 0.5 ? 0x384660 : 0xffffff
    );

    // Streetlamps turn on at dusk/night
    const lampGlow = nightFactor > 0.35 ? (nightFactor - 0.35) / 0.65 : 0;
    for (const lamp of this.streetLamps) {
      lamp.bulbMat.emissiveIntensity = lampGlow * 2.2;
      if (lamp.pointLight) {
        lamp.pointLight.intensity = lampGlow * 1.4;
      }
    }
  }

  update(dt, elapsed, focusPos) {
    if (this.autoCycle) {
      this.updateLighting(dt);
    }

    // Drift clouds
    for (const c of this.clouds) {
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 165) c.mesh.position.x = -165;
    }

    // Subtle tree wind sway
    const windAmp = this.weather === 'storm' ? 0.045 : this.weather === 'rain' ? 0.025 : 0.012;
    for (let i = 0; i < this.trees.length; i++) {
      const t = this.trees[i];
      t.mesh.rotation.z = Math.sin(elapsed * 1.4 + t.phase) * windAmp;
    }

    // Weather particles centered around camera focus
    if (this.weatherParticles.visible) {
      const fx = focusPos ? focusPos.x : 0;
      const fz = focusPos ? focusPos.z : 0;
      this.weatherParticles.position.set(fx, 0, fz);

      const pos = this.weatherParticles.geometry.attributes.position;
      const fallSpeed = this.weather === 'snow' ? 4.5 : this.weather === 'storm' ? 28 : 20;
      const windX = this.weather === 'storm' ? 7.5 : this.weather === 'snow' ? 1.5 : 2.0;

      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i) + windX * dt;
        let y = pos.getY(i) - fallSpeed * dt;
        if (y < 0) y = 40 + Math.random() * 4;
        if (x > 45) x = -45;
        pos.setXY(i, x, y);
      }
      pos.needsUpdate = true;
    }

    // Occasional lightning flash in storm
    if (this.weather === 'storm') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningLight.intensity = 4.5;
        this.lightningTimer = 3.5 + Math.random() * 6.5;
      } else {
        this.lightningLight.intensity = Math.max(0, this.lightningLight.intensity - dt * 16);
      }
    } else {
      this.lightningLight.intensity = 0;
    }
  }
}
