/**
 * Career Mode Missions & Dynamic House Inspector
 */

export const CAREER_MISSIONS = [
  {
    id: 'starter_shell',
    title: '1. Lay the Foundation',
    desc: 'Build a basic shelter: place at least 4 floor tiles, 6 walls, 1 door, and 2 windows.',
    reward: 3500,
    requirements: [
      { label: 'Floor Tiles / Decks', check: (s) => s.floors >= 4, progress: (s) => `${Math.min(s.floors, 4)}/4` },
      { label: 'Walls', check: (s) => s.walls >= 6, progress: (s) => `${Math.min(s.walls, 6)}/6` },
      { label: 'Entry or Patio Door', check: (s) => s.doors >= 1, progress: (s) => `${Math.min(s.doors, 1)}/1` },
      { label: 'Windows', check: (s) => s.windows >= 2, progress: (s) => `${Math.min(s.windows, 2)}/2` },
    ],
  },
  {
    id: 'roof_and_living',
    title: '2. Raise the Roof & Furnish',
    desc: 'Protect your home with 2+ roof sections and furnish a cozy living & sleeping space.',
    reward: 5000,
    requirements: [
      { label: 'Roof Sections', check: (s) => s.roofs >= 2, progress: (s) => `${Math.min(s.roofs, 2)}/2` },
      { label: 'Sofa or Sectional', check: (s) => s.sofas >= 1, progress: (s) => `${Math.min(s.sofas, 1)}/1` },
      { label: 'Smart TV or Table', check: (s) => s.tvs + s.tables >= 1, progress: (s) => `${Math.min(s.tvs + s.tables, 1)}/1` },
      { label: 'Bed', check: (s) => s.beds >= 1, progress: (s) => `${Math.min(s.beds, 1)}/1` },
    ],
  },
  {
    id: 'chefs_kitchen',
    title: "3. Chef's Dream Kitchen",
    desc: 'Outfit a functional culinary and dining area with appliances and seating.',
    reward: 6500,
    requirements: [
      { label: 'Kitchen Counter / Island', check: (s) => s.counters >= 1, progress: (s) => `${Math.min(s.counters, 1)}/1` },
      { label: 'Stove & Refrigerator', check: (s) => s.stoves >= 1 && s.fridges >= 1, progress: (s) => `${Math.min(s.stoves, 1) + Math.min(s.fridges, 1)}/2` },
      { label: 'Dining Set', check: (s) => s.dining >= 1, progress: (s) => `${Math.min(s.dining, 1)}/1` },
    ],
  },
  {
    id: 'second_storey',
    title: '4. Double-Storey Expansion',
    desc: 'Expand upwards! Build a staircase and place at least 4 structural or furniture items on the 2nd Floor.',
    reward: 9000,
    requirements: [
      { label: 'Oak Staircase', check: (s) => s.stairs >= 1, progress: (s) => `${Math.min(s.stairs, 1)}/1` },
      { label: '2nd Storey Floors', check: (s) => s.secondFloorFloors >= 2, progress: (s) => `${Math.min(s.secondFloorFloors, 2)}/2` },
      { label: '2nd Storey Items (Any)', check: (s) => s.secondFloorItems >= 4, progress: (s) => `${Math.min(s.secondFloorItems, 4)}/4` },
    ],
  },
  {
    id: 'outdoor_oasis',
    title: '5. Curb Appeal & Poolside',
    desc: 'Transform the yard with landscaping, a swimming pool, and a garage.',
    reward: 14000,
    requirements: [
      { label: 'Garden / Tree / Fountain', check: (s) => s.gardens >= 3, progress: (s) => `${Math.min(s.gardens, 3)}/3` },
      { label: 'Swimming Pool', check: (s) => s.pools >= 1, progress: (s) => `${Math.min(s.pools, 1)}/1` },
      { label: 'Modern Garage', check: (s) => s.garages >= 1, progress: (s) => `${Math.min(s.garages, 1)}/1` },
    ],
  },
];

export function computeHouseStats(placedObjects) {
  const stats = {
    total: placedObjects.length,
    value: 0,
    floors: 0,
    walls: 0,
    doors: 0,
    windows: 0,
    roofs: 0,
    stairs: 0,
    beds: 0,
    sofas: 0,
    tvs: 0,
    tables: 0,
    counters: 0,
    stoves: 0,
    fridges: 0,
    dining: 0,
    pools: 0,
    garages: 0,
    gardens: 0,
    secondFloorFloors: 0,
    secondFloorItems: 0,
  };

  for (const obj of placedObjects) {
    const id = obj.itemId;
    stats.value += obj.price || 0;

    if (obj.floor === 2) {
      stats.secondFloorItems++;
      if (id.startsWith('floor_')) stats.secondFloorFloors++;
    }

    if (id.startsWith('floor_')) stats.floors++;
    else if (id.startsWith('wall_')) stats.walls++;
    else if (id.startsWith('door_')) stats.doors++;
    else if (id.startsWith('window_')) stats.windows++;
    else if (id.startsWith('roof_')) stats.roofs++;
    else if (id === 'stairs_wood') stats.stairs++;
    else if (id.startsWith('bed_')) stats.beds++;
    else if (id.startsWith('sofa_')) stats.sofas++;
    else if (id === 'tv_unit') stats.tvs++;
    else if (id === 'coffee_table' || id === 'study_desk') stats.tables++;
    else if (id === 'kitchen_counter' || id === 'kitchen_island') stats.counters++;
    else if (id === 'kitchen_stove') stats.stoves++;
    else if (id === 'kitchen_fridge') stats.fridges++;
    else if (id === 'dining_set') stats.dining++;
    else if (id === 'swimming_pool') stats.pools++;
    else if (id === 'garage_unit') stats.garages++;
    else if (
      id.startsWith('garden_') ||
      id === 'patio_gazebo' ||
      id === 'bbq_grill'
    ) {
      stats.gardens++;
    }
  }

  return stats;
}
