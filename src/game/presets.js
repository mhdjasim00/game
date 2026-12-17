/**
 * Pre-built House Blueprints (relative to active plot center!)
 */

export const SAMPLE_BLUEPRINTS = {
  cozy_cottage: {
    name: 'Lakeside Cozy Cottage',
    plotId: 'lakeside',
    plotSize: { w: 16, d: 16 },
    items: [
      // 8x8 Floor Deck
      { itemId: 'floor_large', x: -2, z: -2, floor: 1, rotY: 0, color: '#b9834f', pattern: 'wood' },
      { itemId: 'floor_large', x: 2, z: -2, floor: 1, rotY: 0, color: '#b9834f', pattern: 'wood' },
      { itemId: 'floor_large', x: -2, z: 2, floor: 1, rotY: 0, color: '#b9834f', pattern: 'wood' },
      { itemId: 'floor_large', x: 2, z: 2, floor: 1, rotY: 0, color: '#b9834f', pattern: 'wood' },
      // Back & Side Walls
      { itemId: 'wall_wide', x: -2, z: -4, floor: 1, rotY: 0, color: '#f2ece1', pattern: 'plaster' },
      { itemId: 'window_double', x: 2, z: -4, floor: 1, rotY: 0, color: '#f2ece1', pattern: 'plaster' },
      { itemId: 'window_double', x: -4, z: -2, floor: 1, rotY: Math.PI / 2, color: '#f2ece1', pattern: 'plaster' },
      { itemId: 'wall_wide', x: -4, z: 2, floor: 1, rotY: Math.PI / 2, color: '#f2ece1', pattern: 'plaster' },
      { itemId: 'wall_wide', x: 4, z: -2, floor: 1, rotY: Math.PI / 2, color: '#f2ece1', pattern: 'plaster' },
      { itemId: 'window_double', x: 4, z: 2, floor: 1, rotY: Math.PI / 2, color: '#f2ece1', pattern: 'plaster' },
      // Front Walls + Door + Window
      { itemId: 'window_picture', x: -3, z: 4, floor: 1, rotY: 0, color: '#f2ece1', pattern: 'plaster' },
      { itemId: 'door_modern', x: -1, z: 4, floor: 1, rotY: 0, color: '#6d4930', pattern: 'wood' },
      { itemId: 'window_double', x: 2, z: 4, floor: 1, rotY: 0, color: '#f2ece1', pattern: 'plaster' },
      // Roofs
      { itemId: 'roof_gable', x: -2, z: -2, floor: 1, rotY: 0, color: '#373e48', pattern: 'shingle' },
      { itemId: 'roof_gable', x: 2, z: -2, floor: 1, rotY: 0, color: '#373e48', pattern: 'shingle' },
      { itemId: 'roof_gable', x: -2, z: 2, floor: 1, rotY: 0, color: '#373e48', pattern: 'shingle' },
      { itemId: 'roof_gable', x: 2, z: 2, floor: 1, rotY: 0, color: '#373e48', pattern: 'shingle' },
      // Interior Living & Bedroom & Kitchen
      { itemId: 'sofa_sectional', x: -2.2, z: 0.4, floor: 1, rotY: Math.PI / 2, color: '#324d6e' },
      { itemId: 'coffee_table', x: -0.6, z: 0.6, floor: 1, rotY: 0, color: '#6d4930' },
      { itemId: 'tv_unit', x: 1.0, z: 0.6, floor: 1, rotY: -Math.PI / 2, color: '#343a42' },
      { itemId: 'bed_king', x: -2.2, z: -2.4, floor: 1, rotY: 0, color: '#6f9475' },
      { itemId: 'kitchen_counter', x: 2.2, z: -3.2, floor: 1, rotY: 0, color: '#ebe6dc' },
      { itemId: 'kitchen_stove', x: 0.6, z: -3.2, floor: 1, rotY: 0, color: '#343a42' },
      { itemId: 'kitchen_fridge', x: 3.3, z: -2.3, floor: 1, rotY: -Math.PI / 2, color: '#cfd5dd' },
      { itemId: 'dining_set', x: 2.2, z: 2.0, floor: 1, rotY: 0, color: '#b8834d' },
      { itemId: 'floor_lamp', x: -3.3, z: -0.8, floor: 1, rotY: 0, color: '#cfa24a' },
      { itemId: 'indoor_plant', x: 3.3, z: 3.3, floor: 1, rotY: 0, color: '#ebe6dc' },
      // Yard
      { itemId: 'garden_flowerbed', x: -2.8, z: 5.2, floor: 1, rotY: 0, color: '#bf6249' },
      { itemId: 'garden_flowerbed', x: 2.5, z: 5.2, floor: 1, rotY: 0, color: '#cfa24a' },
      { itemId: 'garden_lantern', x: -0.2, z: 5.4, floor: 1, rotY: 0, color: '#343a42' },
      { itemId: 'garden_tree', x: -6.0, z: -5.5, floor: 1, rotY: 0, color: '#4c9442' },
    ],
  },

  modern_villa: {
    name: 'Sunset Double-Storey Villa',
    plotId: 'sunset',
    plotSize: { w: 20, d: 18 },
    items: [
      // 1st Floor Slab (8x8 main house)
      { itemId: 'floor_large', x: -4, z: -2, floor: 1, rotY: 0, color: '#eceef2', pattern: 'tile' },
      { itemId: 'floor_large', x: 0, z: -2, floor: 1, rotY: 0, color: '#eceef2', pattern: 'tile' },
      { itemId: 'floor_large', x: -4, z: 2, floor: 1, rotY: 0, color: '#eceef2', pattern: 'tile' },
      { itemId: 'floor_large', x: 0, z: 2, floor: 1, rotY: 0, color: '#eceef2', pattern: 'tile' },
      // 1st Floor Walls
      { itemId: 'window_double', x: -4, z: -4, floor: 1, rotY: 0, color: '#f7f9fc', pattern: 'plaster' },
      { itemId: 'wall_wide', x: 0, z: -4, floor: 1, rotY: 0, color: '#454d59', pattern: 'plaster' },
      { itemId: 'window_double', x: -6, z: -2, floor: 1, rotY: Math.PI / 2, color: '#f7f9fc', pattern: 'plaster' },
      { itemId: 'wall_wide', x: -6, z: 2, floor: 1, rotY: Math.PI / 2, color: '#f7f9fc', pattern: 'plaster' },
      { itemId: 'wall_wide', x: 2, z: -2, floor: 1, rotY: Math.PI / 2, color: '#f7f9fc', pattern: 'plaster' },
      { itemId: 'door_glass', x: 2, z: 1, floor: 1, rotY: Math.PI / 2, color: '#343a42', pattern: 'metal' },
      { itemId: 'wall_solid', x: 2, z: 3, floor: 1, rotY: Math.PI / 2, color: '#f7f9fc', pattern: 'plaster' },
      { itemId: 'window_double', x: -4, z: 4, floor: 1, rotY: 0, color: '#f7f9fc', pattern: 'plaster' },
      { itemId: 'door_modern', x: -1, z: 4, floor: 1, rotY: 0, color: '#6d4930', pattern: 'wood' },
      { itemId: 'window_picture', x: 1, z: 4, floor: 1, rotY: 0, color: '#f7f9fc', pattern: 'plaster' },
      // Stairs to 2nd Floor
      { itemId: 'stairs_wood', x: -4.8, z: -0.5, floor: 1, rotY: 0, color: '#b8834d' },
      // 2nd Floor Slab
      { itemId: 'floor_large', x: -4, z: -2, floor: 2, rotY: 0, color: '#61412b', pattern: 'wood' },
      { itemId: 'floor_large', x: 0, z: -2, floor: 2, rotY: 0, color: '#61412b', pattern: 'wood' },
      { itemId: 'floor_large', x: 0, z: 2, floor: 2, rotY: 0, color: '#61412b', pattern: 'wood' },
      // 2nd Floor Balcony + Walls
      { itemId: 'wall_wide', x: -4, z: -4, floor: 2, rotY: 0, color: '#f7f9fc', pattern: 'plaster' },
      { itemId: 'window_double', x: 0, z: -4, floor: 2, rotY: 0, color: '#f7f9fc', pattern: 'plaster' },
      { itemId: 'wall_wide', x: -6, z: -2, floor: 2, rotY: Math.PI / 2, color: '#f7f9fc', pattern: 'plaster' },
      { itemId: 'window_double', x: 2, z: -2, floor: 2, rotY: Math.PI / 2, color: '#f7f9fc', pattern: 'plaster' },
      { itemId: 'wall_half', x: 2, z: 1, floor: 2, rotY: Math.PI / 2, color: '#ebe6dc' },
      { itemId: 'wall_half', x: 2, z: 3, floor: 2, rotY: Math.PI / 2, color: '#ebe6dc' },
      { itemId: 'wall_half', x: 1, z: 4, floor: 2, rotY: 0, color: '#ebe6dc' },
      { itemId: 'wall_half', x: -1, z: 4, floor: 2, rotY: 0, color: '#ebe6dc' },
      { itemId: 'door_glass', x: -3, z: 0, floor: 2, rotY: 0, color: '#343a42' },
      // Flat Roofs on 2nd Floor
      { itemId: 'roof_flat', x: -4, z: -2, floor: 2, rotY: 0, color: '#373e48', pattern: 'metal' },
      { itemId: 'roof_flat', x: 0, z: -2, floor: 2, rotY: 0, color: '#373e48', pattern: 'metal' },
      { itemId: 'roof_flat', x: 0, z: 2, floor: 2, rotY: 0, color: '#373e48', pattern: 'metal' },
      // Furniture Ground Floor
      { itemId: 'sofa_sectional', x: -2.2, z: 1.8, floor: 1, rotY: Math.PI, color: '#ebe6dc' },
      { itemId: 'tv_unit', x: -2.2, z: -1.6, floor: 1, rotY: 0, color: '#343a42' },
      { itemId: 'kitchen_island', x: 0.2, z: -1.2, floor: 1, rotY: 0, color: '#324d6e' },
      { itemId: 'kitchen_counter', x: 0.2, z: -3.2, floor: 1, rotY: 0, color: '#ebe6dc' },
      { itemId: 'kitchen_fridge', x: 1.4, z: -3.2, floor: 1, rotY: 0, color: '#cfd5dd' },
      // Furniture 2nd Floor
      { itemId: 'bed_king', x: 0, z: -2.3, floor: 2, rotY: 0, color: '#324d6e' },
      { itemId: 'study_desk', x: -3.5, z: -2.8, floor: 2, rotY: 0, color: '#343a42' },
      { itemId: 'chair_accent', x: 0.5, z: 2.2, floor: 2, rotY: -Math.PI * 0.75, color: '#bf6249' },
      // Luxury Yard: Pool, Garage, Pergola, Fountain
      { itemId: 'swimming_pool', x: 6.2, z: 1.0, floor: 1, rotY: Math.PI / 2, color: '#2596be' },
      { itemId: 'garage_unit', x: 6.5, z: -5.2, floor: 1, rotY: 0, color: '#f7f9fc', pattern: 'plaster' },
      { itemId: 'patio_gazebo', x: -6.5, z: 5.8, floor: 1, rotY: 0, color: '#b8834d' },
      { itemId: 'garden_fountain', x: -1.5, z: 6.8, floor: 1, rotY: 0, color: '#d0d3d8' },
      { itemId: 'garden_tree', x: -8.2, z: -6.8, floor: 1, rotY: 0, color: '#4c9442' },
    ],
  },
};
