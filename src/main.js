import { DreamHouseEngine } from './game/engine.js';
import {
  CATALOG,
  CATALOG_MAP,
  PLOTS,
  PLOT_SIZES,
  WALL_FINISHES,
  FLOOR_FINISHES,
  ROOF_FINISHES,
  ACCENT_COLORS,
} from './game/catalog.js';
import { CAREER_MISSIONS } from './game/missions.js';
import { SAMPLE_BLUEPRINTS } from './game/presets.js';
import { sound } from './game/audio.js';

const STORAGE_KEY = 'dream_house_builder_3d_saves_v1';

// DOM references
const canvas = document.getElementById('game-canvas');
const welcomeOverlay = document.getElementById('welcome-overlay');
const hud = document.getElementById('hud');
const startCreativeBtn = document.getElementById('start-creative-btn');
const startCareerBtn = document.getElementById('start-career-btn');
const loadStarterCheckbox = document.getElementById('load-starter-checkbox');
const enterWorldBtn = document.getElementById('enter-world-btn');

const catalogPanel = document.getElementById('catalog-panel');
const catalogTitle = document.getElementById('catalog-title');
const catalogSearch = document.getElementById('catalog-search');
const categoryPills = document.getElementById('category-pills');
const catalogGrid = document.getElementById('catalog-grid');
const customizerLabel = document.getElementById('customizer-label');
const customizerSwatches = document.getElementById('customizer-swatches');

const hudPlotLabel = document.getElementById('hud-plot-label');
const hudModeBadge = document.getElementById('hud-mode-badge');
const hudMoney = document.getElementById('hud-money');
const missionsCard = document.getElementById('missions-card');
const missionsList = document.getElementById('missions-list');
const missionProgressCount = document.getElementById('mission-progress-count');

const statValue = document.getElementById('stat-value');
const statCount = document.getElementById('stat-count');
const btnSnapToggle = document.getElementById('btn-snap-toggle');

const btnUndo = document.getElementById('btn-undo');
const btnRedo = document.getElementById('btn-redo');
const btnRotate = document.getElementById('btn-rotate');
const btnMove = document.getElementById('btn-move');
const btnDelete = document.getElementById('btn-delete');
const btnCancel = document.getElementById('btn-cancel');
const controlsHint = document.getElementById('controls-hint');

const sliderTime = document.getElementById('slider-time');
const timeDisplay = document.getElementById('time-display');
const chkAutoCycle = document.getElementById('chk-auto-cycle');
const cameraModeLabel = document.getElementById('camera-mode-label');
const fpsCrosshair = document.getElementById('fps-crosshair');

const toastContainer = document.getElementById('toast-container');

let selectedStartMode = 'creative';
let selectedCategory = 'All';

// Initialize 3D Engine
const engine = new DreamHouseEngine(canvas, {
  onStateChange: () => syncUI(),
  onToast: (msg, type = 'info') => showToast(msg, type),
});

function showToast(msg, type = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 2800);
}

// ==================== WELCOME SCREEN ====================
startCreativeBtn.addEventListener('click', () => {
  selectedStartMode = 'creative';
  startCreativeBtn.classList.add('active');
  startCareerBtn.classList.remove('active');
});

startCareerBtn.addEventListener('click', () => {
  selectedStartMode = 'career';
  startCareerBtn.classList.add('active');
  startCreativeBtn.classList.remove('active');
});

enterWorldBtn.addEventListener('click', () => {
  sound.select();
  welcomeOverlay.classList.add('hidden');
  hud.classList.remove('hidden');

  if (loadStarterCheckbox.checked) {
    engine.loadBlueprint(SAMPLE_BLUEPRINTS.cozy_cottage);
  }
  engine.setGameMode(selectedStartMode);
  if (selectedStartMode === 'career') {
    engine.money = 18000;
  }
  syncUI();
});

// ==================== PRIMARY NAV TABS ====================
document.querySelectorAll('.nav-btn[data-tab]').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.select();
    const tab = btn.dataset.tab;
    selectedCategory = 'All';
    catalogSearch.value = '';
    engine.setActiveTab(tab);
  });
});

// Floor / Storey Switch
document.getElementById('btn-floor-1').addEventListener('click', () => {
  sound.select();
  engine.setFloor(1);
});
document.getElementById('btn-floor-2').addEventListener('click', () => {
  sound.select();
  engine.setFloor(2);
});

// Search & Category Filtering
catalogSearch.addEventListener('input', () => renderCatalog());

function renderCatalog() {
  const tab = engine.activeTab;
  if (tab === 'play') {
    catalogPanel.classList.add('hidden');
    return;
  }
  catalogPanel.classList.remove('hidden');

  const titles = {
    build: 'Build Structure',
    buy: 'Buy Furniture',
    decorate: 'Decorate & Yard',
  };
  catalogTitle.textContent = titles[tab] || 'Catalog';

  const tabItems = CATALOG.filter((i) => i.tab === tab);
  const categories = ['All', ...new Set(tabItems.map((i) => i.category))];

  categoryPills.innerHTML = '';
  for (const cat of categories) {
    const pill = document.createElement('button');
    pill.className = `cat-pill ${selectedCategory === cat ? 'active' : ''}`;
    pill.textContent = cat;
    pill.addEventListener('click', () => {
      selectedCategory = cat;
      renderCatalog();
    });
    categoryPills.appendChild(pill);
  }

  const query = catalogSearch.value.trim().toLowerCase();
  const filtered = tabItems.filter((item) => {
    if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
    if (query && !item.name.toLowerCase().includes(query) && !item.desc.toLowerCase().includes(query)) return false;
    return true;
  });

  catalogGrid.innerHTML = '';
  for (const item of filtered) {
    const canAfford = engine.gameMode === 'creative' || engine.money >= item.price;
    const isActive = engine.placingItemId === item.id;
    const card = document.createElement('button');
    card.className = `item-card ${isActive ? 'active' : ''} ${!canAfford ? 'disabled' : ''}`;
    card.title = item.desc;
    card.innerHTML = `
      <div class="item-ico">${item.icon}</div>
      <div class="item-name">${item.name}</div>
      <div class="item-price">${engine.gameMode === 'creative' ? 'Free' : `$${item.price.toLocaleString()}`}</div>
    `;
    card.addEventListener('click', () => {
      if (!canAfford) {
        sound.error();
        showToast(`Need $${item.price.toLocaleString()} to buy ${item.name}`, 'error');
        return;
      }
      sound.select();
      engine.startPlacing(item.id);
    });
    catalogGrid.appendChild(card);
  }

  renderCustomizer();
}

function renderCustomizer() {
  const activeItemId = engine.placingItemId || engine.selectedRecord?.itemId || null;
  const item = activeItemId ? CATALOG_MAP[activeItemId] : null;
  customizerSwatches.innerHTML = '';

  let finishes = ACCENT_COLORS.map((c) => ({ name: c.name, color: c.hex, pattern: null }));
  let label = 'Customize Color / Material';

  if (item?.finishType === 'wall') {
    finishes = WALL_FINISHES;
    label = 'Wall Paint & Siding';
  } else if (item?.finishType === 'floor') {
    finishes = FLOOR_FINISHES;
    label = 'Flooring Material';
  } else if (item?.finishType === 'roof') {
    finishes = ROOF_FINISHES;
    label = 'Roof Shingle / Tile';
  } else if (item) {
    label = `Customize ${item.name}`;
  } else {
    label = 'Select or Place an Item to Paint';
  }

  customizerLabel.textContent = label;

  for (const f of finishes) {
    const sw = document.createElement('button');
    sw.className = 'swatch-btn';
    sw.style.background = f.color;
    sw.title = f.name;
    sw.addEventListener('click', () => {
      engine.recolorSelectedOrActive(f.color, f.pattern || null);
      showToast(`Applied ${f.name}`);
    });
    customizerSwatches.appendChild(sw);
  }
}

// ==================== BOTTOM ACTION BAR ====================
btnUndo.addEventListener('click', () => engine.undo());
btnRedo.addEventListener('click', () => engine.redo());
btnRotate.addEventListener('click', () => engine.rotateActive());
btnMove.addEventListener('click', () => engine.startMovingSelected());
btnDelete.addEventListener('click', () => engine.deleteSelected());
btnCancel.addEventListener('click', () => engine.cancelPlacement());

btnSnapToggle.addEventListener('click', () => {
  const cycle = [1.0, 0.5, 0];
  const idx = (cycle.indexOf(engine.gridSnap) + 1) % cycle.length;
  engine.gridSnap = cycle[idx];
  btnSnapToggle.textContent = engine.gridSnap === 0 ? 'Free' : `${engine.gridSnap.toFixed(1)}m`;
  showToast(`Grid Snap: ${btnSnapToggle.textContent}`);
});

// ==================== CAMERA, TIME & WEATHER ====================
document.getElementById('btn-camera-toggle').addEventListener('click', () => {
  sound.select();
  engine.toggleCameraMode();
});

document.getElementById('btn-focus-plot').addEventListener('click', () => {
  sound.select();
  engine.focusPlot();
});

function formatTime(hours) {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

sliderTime.addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  engine.env.setTimeOfDay(val);
  timeDisplay.textContent = formatTime(val);
});

chkAutoCycle.addEventListener('change', (e) => {
  engine.env.autoCycle = e.target.checked;
});

document.querySelectorAll('.time-presets button').forEach((btn) => {
  btn.addEventListener('click', () => {
    const t = parseFloat(btn.dataset.time);
    engine.env.setTimeOfDay(t);
    sliderTime.value = String(t);
    timeDisplay.textContent = formatTime(t);
  });
});

document.querySelectorAll('.weather-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.weather-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    engine.env.setWeather(btn.dataset.weather);
    showToast(`Weather: ${btn.textContent.trim()}`);
  });
});

// ==================== MODE & MISSIONS ====================
document.getElementById('btn-mode-toggle').addEventListener('click', () => {
  sound.select();
  engine.setGameMode(engine.gameMode === 'creative' ? 'career' : 'creative');
});

function renderMissions() {
  if (engine.gameMode !== 'career') {
    missionsCard.classList.add('hidden');
    return;
  }
  missionsCard.classList.remove('hidden');
  missionProgressCount.textContent = `${engine.completedMissions.size}/${CAREER_MISSIONS.length}`;

  const stats = engine.getHouseStats();
  missionsList.innerHTML = '';

  for (const m of CAREER_MISSIONS) {
    const done = engine.completedMissions.has(m.id);
    const el = document.createElement('div');
    el.className = `mission-item ${done ? 'done' : ''}`;

    const reqHtml = m.requirements
      .map((r) => {
        const ok = done || r.check(stats);
        return `<div class="${ok ? 'req-done' : ''}">${ok ? '✓' : '•'} ${r.label} (${r.progress(stats)})</div>`;
      })
      .join('');

    el.innerHTML = `
      <div class="mission-head">
        <span>${done ? '✅ ' : ''}${m.title}</span>
        <span class="mission-reward">+$${m.reward.toLocaleString()}</span>
      </div>
      <div class="mission-reqs">${reqHtml}</div>
    `;
    missionsList.appendChild(el);
  }
}

// ==================== MODALS: PLOTS, SAVE, SETTINGS ====================
function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
}

function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

document.querySelectorAll('.modal-close').forEach((btn) => {
  btn.addEventListener('click', () => closeModal(btn.dataset.close));
});

document.querySelectorAll('.modal-backdrop').forEach((bd) => {
  bd.addEventListener('click', (e) => {
    if (e.target === bd) bd.classList.add('hidden');
  });
});

document.getElementById('btn-plot-modal').addEventListener('click', () => {
  renderPlotsModal();
  openModal('modal-plots');
});

function renderPlotsModal() {
  const plotsList = document.getElementById('plots-list');
  plotsList.innerHTML = '';
  for (const p of PLOTS) {
    const card = document.createElement('button');
    card.className = `plot-card ${engine.activePlotId === p.id ? 'active' : ''}`;
    card.innerHTML = `
      <h4>${p.name}</h4>
      <p>${p.subtitle}</p>
    `;
    card.addEventListener('click', () => {
      sound.select();
      engine.setPlot(p.id);
      renderPlotsModal();
    });
    plotsList.appendChild(card);
  }

  const sizesList = document.getElementById('plot-sizes-list');
  sizesList.innerHTML = '';
  for (const sz of PLOT_SIZES) {
    const isCur = engine.activePlotSize.w === sz.w && engine.activePlotSize.d === sz.d;
    const btn = document.createElement('button');
    btn.className = isCur ? 'btn-primary' : 'btn-secondary';
    btn.textContent = sz.label;
    btn.addEventListener('click', () => {
      sound.select();
      engine.setPlotSize(sz.w, sz.d);
      renderPlotsModal();
    });
    sizesList.appendChild(btn);
  }
}

// Save & Load Modal
document.getElementById('btn-open-save').addEventListener('click', () => {
  renderSavedSlots();
  openModal('modal-save');
});

function getSavedSlots() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function setSavedSlots(slots) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(slots));
}

document.getElementById('btn-save-slot').addEventListener('click', () => {
  const input = document.getElementById('save-name-input');
  const name = input.value.trim() || `Dream House #${getSavedSlots().length + 1}`;
  const bp = engine.exportBlueprint(name);
  const slots = getSavedSlots();
  slots.unshift({ id: Date.now(), blueprint: bp });
  setSavedSlots(slots.slice(0, 15));
  input.value = '';
  sound.cash();
  showToast(`Saved "${name}"!`);
  renderSavedSlots();
});

function renderSavedSlots() {
  const list = document.getElementById('saved-slots-list');
  const slots = getSavedSlots();
  if (slots.length === 0) {
    list.innerHTML = '<p class="modal-desc">No saved houses yet. Enter a name above and click Save!</p>';
    return;
  }
  list.innerHTML = '';
  for (const slot of slots) {
    const bp = slot.blueprint;
    const row = document.createElement('div');
    row.className = 'saved-row';
    row.innerHTML = `
      <div class="saved-row-info">
        <strong>${bp.name}</strong>
        <span>${bp.items.length} objects • ${bp.plotSize.w}×${bp.plotSize.d}m • ${new Date(bp.savedAt).toLocaleDateString()}</span>
      </div>
      <div class="saved-row-actions">
        <button class="btn-primary btn-load">Load</button>
        <button class="btn-danger btn-del">✕</button>
      </div>
    `;
    row.querySelector('.btn-load').addEventListener('click', () => {
      engine.loadBlueprint(bp);
      closeModal('modal-save');
      showToast(`Loaded "${bp.name}"`);
    });
    row.querySelector('.btn-del').addEventListener('click', () => {
      const updated = getSavedSlots().filter((s) => s.id !== slot.id);
      setSavedSlots(updated);
      renderSavedSlots();
    });
    list.appendChild(row);
  }
}

document.getElementById('btn-load-cottage').addEventListener('click', () => {
  engine.loadBlueprint(SAMPLE_BLUEPRINTS.cozy_cottage);
  closeModal('modal-save');
  showToast('Loaded Lakeside Cozy Cottage!');
});

document.getElementById('btn-load-villa').addEventListener('click', () => {
  engine.loadBlueprint(SAMPLE_BLUEPRINTS.modern_villa);
  closeModal('modal-save');
  showToast('Loaded Sunset Double-Storey Villa!');
});

document.getElementById('btn-export-json').addEventListener('click', () => {
  const bp = engine.exportBlueprint('Dream House Blueprint');
  const blob = new Blob([JSON.stringify(bp, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'dream-house-blueprint.json';
  a.click();
  URL.revokeObjectURL(url);
  showToast('Exported blueprint JSON');
});

document.getElementById('input-import-json').addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const bp = JSON.parse(String(reader.result));
      engine.loadBlueprint(bp);
      closeModal('modal-save');
      showToast('Imported blueprint!');
    } catch {
      showToast('Invalid JSON blueprint file', 'error');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

document.getElementById('btn-clear-lot').addEventListener('click', () => {
  engine.clearHouse();
  closeModal('modal-save');
  showToast('Cleared active plot');
});

// Settings Modal
document.getElementById('btn-open-settings').addEventListener('click', () => {
  document.getElementById('set-gamemode').value = engine.gameMode;
  openModal('modal-settings');
});

document.getElementById('set-shadows').addEventListener('change', (e) => {
  engine.setShadowsEnabled(e.target.checked);
});

document.getElementById('set-audio').addEventListener('change', (e) => {
  sound.enabled = e.target.checked;
});

document.getElementById('set-grid').addEventListener('change', (e) => {
  engine.env.setGridVisible(e.target.checked && engine.activeTab !== 'play');
});

document.getElementById('set-gamemode').addEventListener('change', (e) => {
  engine.setGameMode(e.target.value);
});

document.getElementById('btn-pointer-lock').addEventListener('click', () => {
  closeModal('modal-settings');
  if (engine.cameraMode !== 'first') engine.setCameraMode('first');
  canvas.requestPointerLock?.();
});

// ==================== GLOBAL UI SYNC ====================
function syncUI() {
  // Active nav tab
  document.querySelectorAll('.nav-btn[data-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === engine.activeTab);
  });

  // Plot & Size label
  const plot = PLOTS.find((p) => p.id === engine.activePlotId);
  hudPlotLabel.textContent = `${plot?.name || 'Plot'} • ${engine.activePlotSize.w}×${engine.activePlotSize.d}m`;

  // Mode & Money
  hudModeBadge.textContent = engine.gameMode === 'creative' ? '🎨 Creative' : '🏆 Career';
  hudMoney.textContent = engine.gameMode === 'creative' ? '$∞' : `$${engine.money.toLocaleString()}`;

  // Floor buttons
  document.getElementById('btn-floor-1').classList.toggle('active', engine.currentFloor === 1);
  document.getElementById('btn-floor-2').classList.toggle('active', engine.currentFloor === 2);

  // Camera Mode
  const isFps = engine.cameraMode === 'first';
  cameraModeLabel.textContent = isFps ? '1st Person' : '3rd Person';
  fpsCrosshair.classList.toggle('hidden', !isFps);

  // Bottom bar buttons
  btnUndo.disabled = engine.undoStack.length === 0;
  btnRedo.disabled = engine.redoStack.length === 0;
  const hasSelection = Boolean(engine.selectedRecord);
  const isPlacing = Boolean(engine.placingItemId);
  btnRotate.disabled = !hasSelection && !isPlacing;
  btnMove.disabled = !hasSelection;
  btnDelete.disabled = !hasSelection;
  btnCancel.classList.toggle('hidden', !isPlacing);

  if (engine.activeTab === 'play') {
    controlsHint.innerHTML =
      '<span><strong>Click</strong> Open Doors / Toggle TV &amp; Lamps</span> • <span><strong>WASD</strong> Move</span> • <span><strong>V</strong> 1st/3rd Person</span>';
  } else {
    controlsHint.innerHTML =
      '<span><strong>Click</strong> Place/Select</span> • <span><strong>Drag</strong> Rotate Cam</span> • <span><strong>WASD</strong> Move</span> • <span><strong>Scroll</strong> Zoom</span> • <span><strong>R</strong> Rotate</span>';
  }

  // Stats
  const stats = engine.getHouseStats();
  statValue.textContent = `$${stats.value.toLocaleString()}`;
  statCount.textContent = String(stats.total);

  renderCatalog();
  renderMissions();
}

// Keep time slider synced during auto-cycle
setInterval(() => {
  if (engine.env.autoCycle) {
    sliderTime.value = String(engine.env.timeOfDay.toFixed(2));
    timeDisplay.textContent = formatTime(engine.env.timeOfDay);
  }
}, 500);

syncUI();
