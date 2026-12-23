(function (global) {
  const WORLD_META = {
    biomes: [
      { id: 'city', name: 'Metro Harbor City', x: 0, z: 0, radius: 75 },
      { id: 'village', name: 'Greenleaf Village', x: -165, z: -125, radius: 55 },
      { id: 'forest', name: 'Whispering Woods', x: -160, z: 140, radius: 95 },
      { id: 'mountains', name: 'Frostpeak Mountains', x: 175, z: -160, radius: 105 },
      { id: 'sea', name: 'Azure Sea & Island', x: 185, z: 185, radius: 110 },
    ],
    secrets: [
      { id: 'secret_shrine', name: 'Mountain Peak Shrine', x: 220, z: -210, radius: 16, rewardCoins: 250, rewardXp: 120 },
      { id: 'secret_cave', name: 'Hidden Forest Cave', x: -235, z: 195, radius: 16, rewardCoins: 200, rewardXp: 100 },
      { id: 'secret_temple', name: 'Sunken Island Temple', x: 245, z: 235, radius: 18, rewardCoins: 300, rewardXp: 150 },
      { id: 'secret_vault', name: 'Old Lighthouse Vault', x: 115, z: 125, radius: 14, rewardCoins: 180, rewardXp: 90 },
    ],
    resources: [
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
    ],
    items: {
      wood: { id: 'wood', name: 'Timber Wood', buyPrice: 25, sellPrice: 15 },
      iron: { id: 'iron', name: 'Iron Ore', buyPrice: 45, sellPrice: 28 },
      crystal: { id: 'crystal', name: 'Sky Crystal', buyPrice: 120, sellPrice: 75 },
      pearl: { id: 'pearl', name: 'Sea Pearl', buyPrice: 90, sellPrice: 55 },
      supply: { id: 'supply', name: 'Supply Kit', buyPrice: 40, sellPrice: 24 },
      speed_potion: { id: 'speed_potion', name: 'Sprint Tonic', buyPrice: 60, sellPrice: 30 },
      compass: { id: 'compass', name: 'Explorer Compass', buyPrice: 150, sellPrice: 75 },
      golden_aura: { id: 'golden_aura', name: 'Golden Badge', buyPrice: 500, sellPrice: 250 },
    },
    quests: [
      { id: 'q_gather_wood', title: 'Lumberjack Start', description: 'Gather 3 Timber Wood from Whispering Woods', type: 'gather', targetItem: 'wood', requiredCount: 3, rewardCoins: 120, rewardXp: 60 },
      { id: 'q_visit_village', title: 'Village Courier', description: 'Travel to Greenleaf Village (-165, -125)', type: 'visit', targetX: -165, targetZ: -125, radius: 35, rewardCoins: 100, rewardXp: 50 },
      { id: 'q_crystal_hunter', title: 'Mountain Crystal', description: 'Collect 1 Sky Crystal from Frostpeak Mountains', type: 'gather', targetItem: 'crystal', requiredCount: 1, rewardCoins: 200, rewardXp: 100 },
      { id: 'q_sea_explorer', title: 'Island Expedition', description: 'Discover the Sunken Island Temple in Azure Sea', type: 'secret', targetSecret: 'secret_temple', rewardCoins: 250, rewardXp: 120 },
    ],
    coopActivities: [
      {
        id: 'coop_rally',
        name: 'Grand Open-World Checkpoint Rally',
        checkpoints: [{ x: 0, z: 45 }, { x: -120, z: -80 }, { x: -150, z: 120 }, { x: 130, z: -110 }, { x: 0, z: 0 }],
        rewardCoins: 180,
        rewardXp: 90,
      },
    ],
  };

  const INITIAL_VEHICLES = [
    { id: 'veh_car_1', type: 'car', name: 'Metro Cruiser', x: 18, y: 0, z: 14, yaw: 0, maxSpeed: 32, color: '#ef4444', driver: null },
    { id: 'veh_car_2', type: 'car', name: 'Cobalt Coupe', x: -24, y: 0, z: 22, yaw: 1.57, maxSpeed: 34, color: '#3b82f6', driver: null },
    { id: 'veh_buggy_1', type: 'buggy', name: 'Forest Buggy', x: -145, y: 0, z: -105, yaw: 0.6, maxSpeed: 28, color: '#f59e0b', driver: null },
    { id: 'veh_jeep_1', type: 'jeep', name: 'Summit 4x4', x: 110, y: 0, z: -95, yaw: -0.7, maxSpeed: 27, color: '#10b981', driver: null },
    { id: 'veh_boat_1', type: 'boat', name: 'Harbor Speedboat', x: 120, y: 0, z: 135, yaw: 0.78, maxSpeed: 30, color: '#ec4899', driver: null },
  ];

  class OfflineGameEngine {
    constructor(onMessage) {
      this.onMessage = onMessage;
      this.player = null;
      this.vehicles = INITIAL_VEHICLES.map((v) => ({ ...v }));
      this.resourceCooldowns = new Map();
      this.drivingVehicleId = null;
      this.coopActive = false;
      this.coopCheckpoint = 0;
      this.coopFinished = false;
      this.startTime = Date.now();
      this.tickTimer = null;
    }

    start(authPayload) {
      const name = String(authPayload.username || 'Explorer').trim().slice(0, 20) || 'Explorer';
      const saveKey = `openworld_sp_save_${name}`;
      let saved = null;
      try {
        const raw = localStorage.getItem(saveKey);
        if (raw) saved = JSON.parse(raw);
      } catch (_) {}

      const isNew = !saved;
      this.player = saved || {
        id: 1,
        username: name,
        avatarColor: authPayload.avatarColor || '#38bdf8',
        x: 0,
        y: 0,
        z: 15,
        yaw: 0,
        coins: 100,
        xp: 0,
        level: 1,
        hp: 100,
        stamina: 100,
        inventory: {},
        discoveredSecrets: [],
        quests: {},
        friends: [],
      };
      if (this.player.hp === undefined) this.player.hp = 100;
      if (this.player.stamina === undefined) this.player.stamina = 100;
      if (!this.player.friends) this.player.friends = [];
      if (authPayload.avatarColor) this.player.avatarColor = authPayload.avatarColor;
      this.saveKey = saveKey;
      this.save();

      this.onMessage({
        type: 'auth_ok',
        isNew,
        player: { ...this.player },
        worldMeta: WORLD_META,
        dayTime: this.getDayTime(),
      });
      this.onMessage({ type: 'system_chat', text: 'Offline Solo Mode active (progress saved locally)' });

      clearInterval(this.tickTimer);
      this.tickTimer = setInterval(() => this.emitSnapshot(), 100);
    }

    stop() {
      clearInterval(this.tickTimer);
      this.save();
    }

    save() {
      if (!this.player || !this.saveKey) return;
      try {
        localStorage.setItem(this.saveKey, JSON.stringify(this.player));
      } catch (_) {}
    }

    getDayTime() {
      const elapsedSec = (Date.now() - this.startTime) / 1000;
      return ((elapsedSec + 120) % 300) / 300;
    }

    grantXp(amount) {
      this.player.xp += amount;
      let leveledUp = false;
      while (this.player.xp >= this.player.level * 100) {
        this.player.xp -= this.player.level * 100;
        this.player.level += 1;
        leveledUp = true;
      }
      return leveledUp;
    }

    emitSnapshot() {
      const now = Date.now();
      const depletedNodes = [];
      for (const [id, readyAt] of this.resourceCooldowns.entries()) {
        if (now < readyAt) depletedNodes.push(id);
      }
      this.onMessage({
        type: 'world_snapshot',
        dayTime: this.getDayTime(),
        players: [],
        vehicles: this.vehicles,
        depletedNodes,
      });
    }

    handleClientMessage(msg) {
      if (!this.player) return;
      switch (msg.type) {
        case 'move': {
          this.player.x = msg.x;
          this.player.y = msg.y;
          this.player.z = msg.z;
          this.player.yaw = msg.yaw;
          if (Number.isFinite(Number(msg.hp))) this.player.hp = Math.max(0, Math.min(100, Math.round(Number(msg.hp))));
          if (Number.isFinite(Number(msg.stamina))) this.player.stamina = Math.max(0, Math.min(100, Math.round(Number(msg.stamina))));
          if (this.drivingVehicleId) {
            const v = this.vehicles.find((x) => x.id === this.drivingVehicleId);
            if (v) {
              v.x = msg.x; v.y = msg.y; v.z = msg.z; v.yaw = msg.yaw;
            }
          }
          this.checkSecretsAndQuests();
          break;
        }
        case 'use_item': {
          const itemId = String(msg.itemId || '');
          const owned = this.player.inventory[itemId] || 0;
          if (owned <= 0) return;
          if (itemId === 'speed_potion') {
            this.player.stamina = Math.min(100, (this.player.stamina ?? 100) + 50);
          } else if (itemId === 'supply') {
            this.player.hp = Math.min(100, (this.player.hp ?? 100) + 40);
          } else {
            this.onMessage({ type: 'error', error: 'This item cannot be consumed' });
            return;
          }
          this.player.inventory[itemId] = owned - 1;
          if (this.player.inventory[itemId] <= 0) delete this.player.inventory[itemId];
          this.save();
          this.onMessage({ type: 'item_used', itemId, player: { ...this.player } });
          break;
        }
        case 'update_profile': {
          if (typeof msg.avatarColor === 'string') {
            this.player.avatarColor = msg.avatarColor;
            this.save();
            this.onMessage({ type: 'profile_updated', player: { ...this.player } });
          }
          break;
        }
        case 'chat':
          this.onMessage({
            type: 'chat',
            username: this.player.username,
            avatarColor: this.player.avatarColor,
            text: String(msg.text || '').slice(0, 140),
          });
          break;
        case 'gather': {
          const node = WORLD_META.resources.find((n) => n.id === msg.nodeId);
          if (!node) return;
          const now = Date.now();
          if ((this.resourceCooldowns.get(node.id) || 0) > now) return;
          this.resourceCooldowns.set(node.id, now + node.cooldownMs);
          this.player.inventory[node.type] = (this.player.inventory[node.type] || 0) + 1;
          const leveledUp = this.grantXp(node.rewardXp);
          for (const q of WORLD_META.quests) {
            const st = this.player.quests[q.id];
            if (st && st.status === 'active' && q.type === 'gather' && q.targetItem === node.type) {
              st.progress = Math.min(q.requiredCount, (st.progress || 0) + 1);
              if (st.progress >= q.requiredCount) st.status = 'ready';
            }
          }
          this.save();
          this.onMessage({ type: 'gather_ok', nodeId: node.id, item: node.type, rewardXp: node.rewardXp, leveledUp, player: { ...this.player } });
          break;
        }
        case 'shop_buy': {
          const item = WORLD_META.items[msg.itemId];
          const qty = Math.floor(Number(msg.qty || 1));
          if (!item || qty <= 0) return;
          const cost = item.buyPrice * qty;
          if (this.player.coins < cost) {
            this.onMessage({ type: 'error', error: 'Not enough coins' });
            return;
          }
          this.player.coins -= cost;
          this.player.inventory[item.id] = (this.player.inventory[item.id] || 0) + qty;
          this.save();
          this.onMessage({ type: 'shop_ok', action: 'buy', itemId: item.id, qty, player: { ...this.player } });
          break;
        }
        case 'shop_sell': {
          const item = WORLD_META.items[msg.itemId];
          const qty = Math.floor(Number(msg.qty || 1));
          if (!item || qty <= 0) return;
          const owned = this.player.inventory[item.id] || 0;
          if (owned < qty) {
            this.onMessage({ type: 'error', error: 'Not enough items to sell' });
            return;
          }
          this.player.inventory[item.id] = owned - qty;
          if (this.player.inventory[item.id] <= 0) delete this.player.inventory[item.id];
          this.player.coins += item.sellPrice * qty;
          this.save();
          this.onMessage({ type: 'shop_ok', action: 'sell', itemId: item.id, qty, player: { ...this.player } });
          break;
        }
        case 'quest_accept': {
          const q = WORLD_META.quests.find((x) => x.id === msg.questId);
          if (!q || this.player.quests[q.id]) return;
          const ready = q.type === 'secret' && this.player.discoveredSecrets.includes(q.targetSecret);
          this.player.quests[q.id] = { status: ready ? 'ready' : 'active', progress: ready ? 1 : 0 };
          this.save();
          this.onMessage({ type: 'quest_updated', questId: q.id, state: this.player.quests[q.id], player: { ...this.player } });
          break;
        }
        case 'quest_claim': {
          const q = WORLD_META.quests.find((x) => x.id === msg.questId);
          const st = this.player.quests[q?.id];
          if (!q || !st || st.status !== 'ready') return;
          st.status = 'completed';
          this.player.coins += q.rewardCoins;
          const leveledUp = this.grantXp(q.rewardXp);
          this.save();
          this.onMessage({ type: 'quest_claimed', questId: q.id, rewardCoins: q.rewardCoins, rewardXp: q.rewardXp, leveledUp, player: { ...this.player } });
          break;
        }
        case 'vehicle_enter': {
          const v = this.vehicles.find((x) => x.id === msg.vehicleId);
          if (!v) return;
          v.driver = this.player.username;
          this.drivingVehicleId = v.id;
          this.onMessage({ type: 'vehicle_state', vehicleId: v.id, driving: true });
          break;
        }
        case 'vehicle_exit': {
          if (this.drivingVehicleId) {
            const v = this.vehicles.find((x) => x.id === this.drivingVehicleId);
            if (v) v.driver = null;
          }
          this.drivingVehicleId = null;
          this.onMessage({ type: 'vehicle_state', vehicleId: null, driving: false });
          break;
        }
        case 'coop_join': {
          this.coopActive = true;
          this.coopCheckpoint = 0;
          this.coopFinished = false;
          this.onMessage({
            type: 'coop_update',
            active: true,
            activityId: 'coop_rally',
            participants: [{ username: this.player.username, checkpointIndex: 0, finished: false }],
          });
          break;
        }
        case 'coop_checkpoint': {
          if (!this.coopActive || this.coopFinished) return;
          const act = WORLD_META.coopActivities[0];
          this.coopCheckpoint += 1;
          if (this.coopCheckpoint >= act.checkpoints.length) {
            this.coopFinished = true;
            this.player.coins += act.rewardCoins;
            this.grantXp(act.rewardXp);
            this.save();
            this.onMessage({ type: 'coop_finished', rewardCoins: act.rewardCoins, rewardXp: act.rewardXp, player: { ...this.player } });
          } else {
            this.onMessage({
              type: 'coop_update',
              active: true,
              activityId: 'coop_rally',
              participants: [{ username: this.player.username, checkpointIndex: this.coopCheckpoint, finished: false }],
            });
          }
          break;
        }
        default:
          break;
      }
    }

    checkSecretsAndQuests() {
      for (const s of WORLD_META.secrets) {
        if (this.player.discoveredSecrets.includes(s.id)) continue;
        if (Math.hypot(this.player.x - s.x, this.player.z - s.z) <= s.radius) {
          this.player.discoveredSecrets.push(s.id);
          this.player.coins += s.rewardCoins;
          const leveledUp = this.grantXp(s.rewardXp);
          this.save();
          this.onMessage({
            type: 'secret_discovered',
            secretId: s.id,
            name: s.name,
            rewardCoins: s.rewardCoins,
            rewardXp: s.rewardXp,
            leveledUp,
            player: { ...this.player },
          });
        }
      }
      for (const q of WORLD_META.quests) {
        const st = this.player.quests[q.id];
        if (!st || st.status !== 'active') continue;
        if (q.type === 'visit' && Math.hypot(this.player.x - q.targetX, this.player.z - q.targetZ) <= q.radius) {
          st.progress = 1;
          st.status = 'ready';
          this.save();
          this.onMessage({ type: 'quest_updated', questId: q.id, state: st, player: { ...this.player } });
        } else if (q.type === 'secret' && this.player.discoveredSecrets.includes(q.targetSecret)) {
          st.progress = 1;
          st.status = 'ready';
          this.save();
          this.onMessage({ type: 'quest_updated', questId: q.id, state: st, player: { ...this.player } });
        }
      }
    }
  }

  global.OpenWorld = global.OpenWorld || {};
  global.OpenWorld.OfflineGameEngine = OfflineGameEngine;
})(window);
