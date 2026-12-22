const BIOMES = [
  { id: 'city', name: 'Metro Harbor City', x: 0, z: 0, radius: 75 },
  { id: 'village', name: 'Greenleaf Village', x: -165, z: -125, radius: 55 },
  { id: 'forest', name: 'Whispering Woods', x: -160, z: 140, radius: 95 },
  { id: 'mountains', name: 'Frostpeak Mountains', x: 175, z: -160, radius: 105 },
  { id: 'sea', name: 'Azure Sea & Island', x: 185, z: 185, radius: 110 },
];

const SECRETS = [
  { id: 'secret_shrine', name: 'Mountain Peak Shrine', x: 220, z: -210, radius: 16, rewardCoins: 250, rewardXp: 120 },
  { id: 'secret_cave', name: 'Hidden Forest Cave', x: -235, z: 195, radius: 16, rewardCoins: 200, rewardXp: 100 },
  { id: 'secret_temple', name: 'Sunken Island Temple', x: 245, z: 235, radius: 18, rewardCoins: 300, rewardXp: 150 },
  { id: 'secret_vault', name: 'Old Lighthouse Vault', x: 115, z: 125, radius: 14, rewardCoins: 180, rewardXp: 90 },
];

const RESOURCE_NODES = [
  { id: 'res_wood_1', type: 'wood', name: 'Ancient Oak', x: -130, z: 105, cooldownMs: 15000, rewardXp: 15 },
  { id: 'res_wood_2', type: 'wood', name: 'Pine Timber', x: -185, z: 155, cooldownMs: 15000, rewardXp: 15 },
  { id: 'res_wood_3', type: 'wood', name: 'Cedar Tree', x: -140, z: 190, cooldownMs: 15000, rewardXp: 15 },
  { id: 'res_stone_1', type: 'iron', name: 'Iron Vein', x: 140, z: -120, cooldownMs: 20000, rewardXp: 25 },
  { id: 'res_stone_2', type: 'iron', name: 'Silver Ore', x: 195, z: -155, cooldownMs: 20000, rewardXp: 25 },
  { id: 'res_crystal_1', type: 'crystal', name: 'Sky Crystal', x: 215, z: -195, cooldownMs: 30000, rewardXp: 45 },
  { id: 'res_pearl_1', type: 'pearl', name: 'Sea Pearl', x: 170, z: 170, cooldownMs: 25000, rewardXp: 35 },
  { id: 'res_pearl_2', type: 'pearl', name: 'Deep Pearl', x: 225, z: 215, cooldownMs: 25000, rewardXp: 35 },
  { id: 'res_crate_1', type: 'supply', name: 'Harbor Crate', x: 35, z: 45, cooldownMs: 18000, rewardXp: 20 },
  { id: 'res_crate_2', type: 'supply', name: 'Village Barrel', x: -150, z: -110, cooldownMs: 18000, rewardXp: 20 },
];

const INITIAL_VEHICLES = [
  { id: 'veh_car_1', type: 'car', name: 'Metro Cruiser', x: 18, y: 0, z: 14, yaw: 0, maxSpeed: 32, color: '#ef4444' },
  { id: 'veh_car_2', type: 'car', name: 'Cobalt Coupe', x: -24, y: 0, z: 22, yaw: 1.57, maxSpeed: 34, color: '#3b82f6' },
  { id: 'veh_buggy_1', type: 'buggy', name: 'Forest Buggy', x: -145, y: 0, z: -105, yaw: 0.6, maxSpeed: 28, color: '#f59e0b' },
  { id: 'veh_jeep_1', type: 'jeep', name: 'Summit 4x4', x: 110, y: 0, z: -95, yaw: -0.7, maxSpeed: 27, color: '#10b981' },
  { id: 'veh_boat_1', type: 'boat', name: 'Harbor Speedboat', x: 120, y: 0, z: 135, yaw: 0.78, maxSpeed: 30, color: '#ec4899' },
];

const ITEMS = {
  wood: { id: 'wood', name: 'Timber Wood', buyPrice: 25, sellPrice: 15 },
  iron: { id: 'iron', name: 'Iron Ore', buyPrice: 45, sellPrice: 28 },
  crystal: { id: 'crystal', name: 'Sky Crystal', buyPrice: 120, sellPrice: 75 },
  pearl: { id: 'pearl', name: 'Sea Pearl', buyPrice: 90, sellPrice: 55 },
  supply: { id: 'supply', name: 'Supply Kit', buyPrice: 40, sellPrice: 24 },
  speed_potion: { id: 'speed_potion', name: 'Sprint Tonic', buyPrice: 60, sellPrice: 30 },
  compass: { id: 'compass', name: 'Explorer Compass', buyPrice: 150, sellPrice: 75 },
  golden_aura: { id: 'golden_aura', name: 'Golden Badge', buyPrice: 500, sellPrice: 250 },
};

const QUESTS = [
  {
    id: 'q_gather_wood',
    title: 'Lumberjack Start',
    description: 'Gather 3 Timber Wood from Whispering Woods',
    type: 'gather',
    targetItem: 'wood',
    requiredCount: 3,
    rewardCoins: 120,
    rewardXp: 60,
  },
  {
    id: 'q_visit_village',
    title: 'Village Courier',
    description: 'Travel to Greenleaf Village (-165, -125)',
    type: 'visit',
    targetX: -165,
    targetZ: -125,
    radius: 35,
    rewardCoins: 100,
    rewardXp: 50,
  },
  {
    id: 'q_crystal_hunter',
    title: 'Mountain Crystal',
    description: 'Collect 1 Sky Crystal from Frostpeak Mountains',
    type: 'gather',
    targetItem: 'crystal',
    requiredCount: 1,
    rewardCoins: 200,
    rewardXp: 100,
  },
  {
    id: 'q_sea_explorer',
    title: 'Island Expedition',
    description: 'Discover the Sunken Island Temple in Azure Sea',
    type: 'secret',
    targetSecret: 'secret_temple',
    rewardCoins: 250,
    rewardXp: 120,
  },
];

const COOP_ACTIVITIES = [
  {
    id: 'coop_rally',
    name: 'Grand Open-World Checkpoint Rally',
    checkpoints: [
      { x: 0, z: 45 },
      { x: -120, z: -80 },
      { x: -150, z: 120 },
      { x: 130, z: -110 },
      { x: 0, z: 0 },
    ],
    rewardCoins: 180,
    rewardXp: 90,
  },
];

module.exports = {
  BIOMES,
  SECRETS,
  RESOURCE_NODES,
  INITIAL_VEHICLES,
  ITEMS,
  QUESTS,
  COOP_ACTIVITIES,
};
