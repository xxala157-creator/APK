const http = require('node:http');
const { WebSocketServer } = require('ws');
const config = require('./config');
const worldData = require('./worldData');
const { GameDatabase } = require('./db');
const { validateMovement, distance2D, sanitizeChatMessage } = require('./anticheat');

class OpenWorldServer {
  constructor(options = {}) {
    this.port = options.port ?? config.PORT;
    this.dbPath = options.dbPath ?? config.DB_PATH;
    this.tickRateMs = options.tickRateMs ?? config.TICK_RATE_MS;
    this.db = new GameDatabase(this.dbPath);

    this.clients = new Map(); // ws -> session
    this.playersByUsername = new Map(); // username -> session
    this.vehicles = new Map();
    this.resourceCooldowns = new Map(); // nodeId -> readyAtMs
    this.coopState = {
      active: false,
      activityId: 'coop_rally',
      participants: new Map(), // username -> { checkpointIndex, finished }
    };

    for (const v of worldData.INITIAL_VEHICLES) {
      this.vehicles.set(v.id, { ...v, driver: null });
    }

    this.startTimeMs = Date.now();
    this.httpServer = null;
    this.wss = null;
    this.tickTimer = null;
    this.autosaveTimer = null;
  }

  getDayTime() {
    const elapsedSec = (Date.now() - this.startTimeMs) / 1000;
    return (elapsedSec % config.DAY_CYCLE_SECONDS) / config.DAY_CYCLE_SECONDS;
  }

  grantXp(player, amount) {
    player.xp += amount;
    let leveledUp = false;
    while (player.xp >= player.level * 100) {
      player.xp -= player.level * 100;
      player.level += 1;
      leveledUp = true;
    }
    return leveledUp;
  }

  send(ws, payload) {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify(payload));
    }
  }

  broadcast(payload, excludeWs = null) {
    const msg = JSON.stringify(payload);
    for (const ws of this.clients.keys()) {
      if (ws !== excludeWs && ws.readyState === 1) {
        ws.send(msg);
      }
    }
  }

  handleAuth(ws, msg) {
    const res = this.db.registerOrLogin({
      username: msg.username,
      password: msg.password,
      avatarColor: msg.avatarColor,
    });

    if (!res.ok) {
      this.send(ws, { type: 'auth_error', error: res.error });
      return;
    }

    const existingSession = this.playersByUsername.get(res.player.username);
    if (existingSession && existingSession.ws !== ws) {
      this.send(existingSession.ws, { type: 'kicked', reason: 'Logged in from another device' });
      existingSession.ws.close();
      this.cleanupSession(existingSession.ws);
    }

    const session = {
      ws,
      player: res.player,
      lastMoveMs: Date.now(),
      lastChatMs: 0,
      vehicleId: null,
      anim: 'idle',
    };

    this.clients.set(ws, session);
    this.playersByUsername.set(res.player.username, session);

    this.send(ws, {
      type: 'auth_ok',
      isNew: res.isNew,
      player: res.player,
      worldMeta: {
        biomes: worldData.BIOMES,
        secrets: worldData.SECRETS.map((s) => ({ id: s.id, name: s.name, x: s.x, z: s.z, radius: s.radius })),
        resources: worldData.RESOURCE_NODES,
        items: worldData.ITEMS,
        quests: worldData.QUESTS,
        coopActivities: worldData.COOP_ACTIVITIES,
      },
      dayTime: this.getDayTime(),
    });

    this.broadcast(
      {
        type: 'system_chat',
        text: `${res.player.username} joined the world`,
      },
      ws
    );
  }

  handleMove(session, msg) {
    const nowMs = Date.now();
    const { player } = session;
    const vehicle = session.vehicleId ? this.vehicles.get(session.vehicleId) : null;

    const check = validateMovement({
      prevX: player.x,
      prevZ: player.z,
      prevTimeMs: session.lastMoveMs,
      nextX: Number(msg.x),
      nextZ: Number(msg.z),
      nowMs,
      isDriving: Boolean(vehicle),
      vehicleMaxSpeed: vehicle ? vehicle.maxSpeed : 0,
    });

    if (!check.valid) {
      this.send(session.ws, {
        type: 'position_correction',
        x: player.x,
        y: player.y,
        z: player.z,
        reason: check.reason,
      });
      return;
    }

    player.x = check.x;
    player.y = Number.isFinite(Number(msg.y)) ? Math.max(-5, Math.min(80, Number(msg.y))) : player.y;
    player.z = check.z;
    player.yaw = Number.isFinite(Number(msg.yaw)) ? Number(msg.yaw) : player.yaw;
    if (Number.isFinite(Number(msg.hp))) player.hp = Math.max(0, Math.min(100, Math.round(Number(msg.hp))));
    if (Number.isFinite(Number(msg.stamina))) player.stamina = Math.max(0, Math.min(100, Math.round(Number(msg.stamina))));
    session.anim = typeof msg.anim === 'string' ? msg.anim.slice(0, 16) : 'idle';
    session.lastMoveMs = nowMs;

    if (vehicle) {
      vehicle.x = player.x;
      vehicle.y = player.y;
      vehicle.z = player.z;
      vehicle.yaw = player.yaw;
    }

    this.checkSecretsAndVisitQuests(session);
  }

  checkSecretsAndVisitQuests(session) {
    const { player } = session;

    for (const secret of worldData.SECRETS) {
      if (player.discoveredSecrets.includes(secret.id)) continue;
      if (distance2D(player.x, player.z, secret.x, secret.z) <= secret.radius) {
        player.discoveredSecrets.push(secret.id);
        player.coins += secret.rewardCoins;
        const leveledUp = this.grantXp(player, secret.rewardXp);
        this.db.savePlayer(player);

        this.send(session.ws, {
          type: 'secret_discovered',
          secretId: secret.id,
          name: secret.name,
          rewardCoins: secret.rewardCoins,
          rewardXp: secret.rewardXp,
          leveledUp,
          player,
        });
      }
    }

    // Update active visit/secret quests
    for (const q of worldData.QUESTS) {
      const qState = player.quests[q.id];
      if (!qState || qState.status !== 'active') continue;
      if (q.type === 'visit' && distance2D(player.x, player.z, q.targetX, q.targetZ) <= q.radius) {
        qState.progress = 1;
        qState.status = 'ready';
        this.send(session.ws, { type: 'quest_updated', questId: q.id, state: qState, player });
      } else if (q.type === 'secret' && player.discoveredSecrets.includes(q.targetSecret)) {
        qState.progress = 1;
        qState.status = 'ready';
        this.send(session.ws, { type: 'quest_updated', questId: q.id, state: qState, player });
      }
    }
  }

  handleChat(session, msg) {
    const now = Date.now();
    if (now - session.lastChatMs < config.CHAT_COOLDOWN_MS) {
      this.send(session.ws, { type: 'error', error: 'Chatting too fast' });
      return;
    }
    const text = sanitizeChatMessage(msg.text);
    if (!text) return;
    session.lastChatMs = now;
    this.broadcast({
      type: 'chat',
      username: session.player.username,
      avatarColor: session.player.avatarColor,
      text,
      ts: now,
    });
  }

  handleGather(session, msg) {
    const node = worldData.RESOURCE_NODES.find((n) => n.id === msg.nodeId);
    if (!node) return;
    const { player } = session;

    if (distance2D(player.x, player.z, node.x, node.z) > config.INTERACT_RANGE) {
      this.send(session.ws, { type: 'error', error: 'Too far from resource' });
      return;
    }

    const now = Date.now();
    const readyAt = this.resourceCooldowns.get(node.id) || 0;
    if (now < readyAt) {
      this.send(session.ws, { type: 'error', error: 'Resource is respawning' });
      return;
    }

    this.resourceCooldowns.set(node.id, now + node.cooldownMs);
    player.inventory[node.type] = (player.inventory[node.type] || 0) + 1;
    const leveledUp = this.grantXp(player, node.rewardXp);

    // Update gather quests
    for (const q of worldData.QUESTS) {
      const qState = player.quests[q.id];
      if (qState && qState.status === 'active' && q.type === 'gather' && q.targetItem === node.type) {
        qState.progress = Math.min(q.requiredCount, (qState.progress || 0) + 1);
        if (qState.progress >= q.requiredCount) {
          qState.status = 'ready';
        }
      }
    }

    this.db.savePlayer(player);
    this.send(session.ws, {
      type: 'gather_ok',
      nodeId: node.id,
      item: node.type,
      rewardXp: node.rewardXp,
      leveledUp,
      player,
    });
  }

  handleShopBuy(session, msg) {
    const item = worldData.ITEMS[msg.itemId];
    const qty = Math.floor(Number(msg.qty || 1));
    if (!item || qty <= 0 || qty > 50) return;

    const totalCost = item.buyPrice * qty;
    const { player } = session;
    if (player.coins < totalCost) {
      this.send(session.ws, { type: 'error', error: 'Not enough coins' });
      return;
    }

    player.coins -= totalCost;
    player.inventory[item.id] = (player.inventory[item.id] || 0) + qty;
    this.db.savePlayer(player);
    this.send(session.ws, { type: 'shop_ok', action: 'buy', itemId: item.id, qty, player });
  }

  handleShopSell(session, msg) {
    const item = worldData.ITEMS[msg.itemId];
    const qty = Math.floor(Number(msg.qty || 1));
    if (!item || qty <= 0 || qty > 50) return;

    const { player } = session;
    const owned = player.inventory[item.id] || 0;
    if (owned < qty) {
      this.send(session.ws, { type: 'error', error: 'Not enough items to sell' });
      return;
    }

    player.inventory[item.id] = owned - qty;
    if (player.inventory[item.id] <= 0) delete player.inventory[item.id];
    player.coins += item.sellPrice * qty;
    this.db.savePlayer(player);
    this.send(session.ws, { type: 'shop_ok', action: 'sell', itemId: item.id, qty, player });
  }

  handleQuestAccept(session, msg) {
    const quest = worldData.QUESTS.find((q) => q.id === msg.questId);
    if (!quest) return;
    const { player } = session;
    if (player.quests[quest.id]) return;

    let status = 'active';
    let progress = 0;
    if (quest.type === 'secret' && player.discoveredSecrets.includes(quest.targetSecret)) {
      status = 'ready';
      progress = 1;
    }
    player.quests[quest.id] = { status, progress };
    this.db.savePlayer(player);
    this.send(session.ws, { type: 'quest_updated', questId: quest.id, state: player.quests[quest.id], player });
  }

  handleQuestClaim(session, msg) {
    const quest = worldData.QUESTS.find((q) => q.id === msg.questId);
    if (!quest) return;
    const { player } = session;
    const qState = player.quests[quest.id];
    if (!qState || qState.status !== 'ready') {
      this.send(session.ws, { type: 'error', error: 'Quest not ready to claim' });
      return;
    }

    qState.status = 'completed';
    player.coins += quest.rewardCoins;
    const leveledUp = this.grantXp(player, quest.rewardXp);
    this.db.savePlayer(player);
    this.send(session.ws, {
      type: 'quest_claimed',
      questId: quest.id,
      rewardCoins: quest.rewardCoins,
      rewardXp: quest.rewardXp,
      leveledUp,
      player,
    });
  }

  handleVehicleEnter(session, msg) {
    const vehicle = this.vehicles.get(msg.vehicleId);
    if (!vehicle) return;
    if (vehicle.driver && vehicle.driver !== session.player.username) {
      this.send(session.ws, { type: 'error', error: 'Vehicle is already occupied' });
      return;
    }
    if (distance2D(session.player.x, session.player.z, vehicle.x, vehicle.z) > config.INTERACT_RANGE) {
      this.send(session.ws, { type: 'error', error: 'Too far from vehicle' });
      return;
    }
    if (session.vehicleId && this.vehicles.has(session.vehicleId)) {
      this.vehicles.get(session.vehicleId).driver = null;
    }
    vehicle.driver = session.player.username;
    session.vehicleId = vehicle.id;
    session.player.x = vehicle.x;
    session.player.z = vehicle.z;
    this.send(session.ws, { type: 'vehicle_state', vehicleId: vehicle.id, driving: true });
  }

  handleVehicleExit(session) {
    if (!session.vehicleId) return;
    const vehicle = this.vehicles.get(session.vehicleId);
    if (vehicle && vehicle.driver === session.player.username) {
      vehicle.driver = null;
    }
    session.vehicleId = null;
    this.send(session.ws, { type: 'vehicle_state', vehicleId: null, driving: false });
  }

  handleCoopJoin(session) {
    const activity = worldData.COOP_ACTIVITIES[0];
    if (!this.coopState.active) {
      this.coopState.active = true;
      this.coopState.participants.clear();
    }
    if (!this.coopState.participants.has(session.player.username)) {
      this.coopState.participants.set(session.player.username, { checkpointIndex: 0, finished: false });
    }
    this.broadcast({
      type: 'coop_update',
      active: true,
      activityId: activity.id,
      participants: Array.from(this.coopState.participants.entries()).map(([name, st]) => ({
        username: name,
        checkpointIndex: st.checkpointIndex,
        finished: st.finished,
      })),
    });
  }

  handleCoopCheckpoint(session) {
    if (!this.coopState.active) return;
    const pState = this.coopState.participants.get(session.player.username);
    if (!pState || pState.finished) return;

    const activity = worldData.COOP_ACTIVITIES[0];
    const cp = activity.checkpoints[pState.checkpointIndex];
    if (!cp) return;

    if (distance2D(session.player.x, session.player.z, cp.x, cp.z) > 18) {
      this.send(session.ws, { type: 'error', error: 'Not at checkpoint yet' });
      return;
    }

    pState.checkpointIndex += 1;
    if (pState.checkpointIndex >= activity.checkpoints.length) {
      pState.finished = true;
      session.player.coins += activity.rewardCoins;
      this.grantXp(session.player, activity.rewardXp);
      this.db.savePlayer(session.player);
      this.send(session.ws, {
        type: 'coop_finished',
        rewardCoins: activity.rewardCoins,
        rewardXp: activity.rewardXp,
        player: session.player,
      });
      this.broadcast({
        type: 'system_chat',
        text: `${session.player.username} finished the Co-op Rally!`,
      });
    }

    this.broadcast({
      type: 'coop_update',
      active: this.coopState.active,
      activityId: activity.id,
      participants: Array.from(this.coopState.participants.entries()).map(([name, st]) => ({
        username: name,
        checkpointIndex: st.checkpointIndex,
        finished: st.finished,
      })),
    });
  }

  handleUseItem(session, msg) {
    const { player } = session;
    const itemId = String(msg.itemId || '');
    const owned = player.inventory[itemId] || 0;
    if (owned <= 0) {
      this.send(session.ws, { type: 'error', error: 'Item not in inventory' });
      return;
    }

    if (itemId === 'speed_potion') {
      player.stamina = Math.min(100, (player.stamina ?? 100) + 50);
    } else if (itemId === 'supply') {
      player.hp = Math.min(100, (player.hp ?? 100) + 40);
    } else {
      this.send(session.ws, { type: 'error', error: 'This item cannot be consumed' });
      return;
    }

    player.inventory[itemId] = owned - 1;
    if (player.inventory[itemId] <= 0) delete player.inventory[itemId];
    this.db.savePlayer(player);
    this.send(session.ws, { type: 'item_used', itemId, player });
  }

  handleFriendAdd(session, msg) {
    const targetName = String(msg.username || '').trim();
    const { player } = session;
    if (!targetName || targetName === player.username) {
      this.send(session.ws, { type: 'error', error: 'Invalid friend username' });
      return;
    }
    const target = this.db.getPlayerByUsername(targetName);
    if (!target) {
      this.send(session.ws, { type: 'error', error: `Player "${targetName}" not found` });
      return;
    }
    if (!player.friends.includes(target.username)) {
      player.friends.push(target.username);
      this.db.savePlayer(player);
    }
    const targetSession = this.playersByUsername.get(target.username);
    if (targetSession) {
      if (!targetSession.player.friends.includes(player.username)) {
        targetSession.player.friends.push(player.username);
        this.db.savePlayer(targetSession.player);
      }
      this.send(targetSession.ws, {
        type: 'friends_updated',
        player: targetSession.player,
        notice: `${player.username} added you as a friend!`,
      });
    }
    this.send(session.ws, { type: 'friends_updated', player, notice: `Added ${target.username} as friend!` });
  }

  handleFriendRemove(session, msg) {
    const targetName = String(msg.username || '').trim();
    const { player } = session;
    player.friends = player.friends.filter((f) => f !== targetName);
    this.db.savePlayer(player);
    this.send(session.ws, { type: 'friends_updated', player, notice: `Removed ${targetName}` });
  }

  handleUpdateProfile(session, msg) {
    const { player } = session;
    if (typeof msg.avatarColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(msg.avatarColor)) {
      player.avatarColor = msg.avatarColor;
      this.db.savePlayer(player);
      this.send(session.ws, { type: 'profile_updated', player });
    }
  }

  handleCoopInvite(session, msg) {
    const targetName = String(msg.username || '').trim();
    const targetSession = this.playersByUsername.get(targetName);
    if (!targetSession) {
      this.send(session.ws, { type: 'error', error: `${targetName} is offline` });
      return;
    }
    this.handleCoopJoin(session);
    this.send(targetSession.ws, {
      type: 'coop_invite',
      from: session.player.username,
    });
    this.send(session.ws, { type: 'system_chat', text: `Invited ${targetName} to Co-op Rally!` });
  }

  cleanupSession(ws) {
    const session = this.clients.get(ws);
    if (!session) return;
    if (session.vehicleId && this.vehicles.has(session.vehicleId)) {
      const v = this.vehicles.get(session.vehicleId);
      if (v.driver === session.player.username) v.driver = null;
    }
    this.db.savePlayer(session.player);
    this.clients.delete(ws);
    if (this.playersByUsername.get(session.player.username) === session) {
      this.playersByUsername.delete(session.player.username);
    }
    this.broadcast({ type: 'system_chat', text: `${session.player.username} left the world` });
  }

  broadcastSnapshot() {
    if (this.clients.size === 0) return;
    const now = Date.now();
    const players = [];
    for (const s of this.clients.values()) {
      players.push({
        username: s.player.username,
        avatarColor: s.player.avatarColor,
        x: s.player.x,
        y: s.player.y,
        z: s.player.z,
        yaw: s.player.yaw,
        level: s.player.level,
        vehicleId: s.vehicleId,
        anim: s.anim,
      });
    }

    const vehicles = Array.from(this.vehicles.values());
    const depletedNodes = [];
    for (const [nodeId, readyAt] of this.resourceCooldowns.entries()) {
      if (now < readyAt) depletedNodes.push(nodeId);
    }

    this.broadcast({
      type: 'world_snapshot',
      dayTime: this.getDayTime(),
      players,
      vehicles,
      depletedNodes,
    });
  }

  start() {
    return new Promise((resolve) => {
      this.httpServer = http.createServer((req, res) => {
        if (req.url === '/health') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, players: this.clients.size, dayTime: this.getDayTime() }));
          return;
        }
        res.writeHead(404);
        res.end('Not found');
      });

      this.wss = new WebSocketServer({ server: this.httpServer });
      this.wss.on('connection', (ws) => {
        ws.on('message', (raw) => {
          let msg;
          try {
            msg = JSON.parse(raw.toString());
          } catch {
            return;
          }
          if (msg.type === 'ping') {
            this.send(ws, { type: 'pong', ts: msg.ts });
            return;
          }
          if (msg.type === 'auth') {
            this.handleAuth(ws, msg);
            return;
          }

          const session = this.clients.get(ws);
          if (!session) {
            this.send(ws, { type: 'error', error: 'Not authenticated' });
            return;
          }

          switch (msg.type) {
            case 'move':
              this.handleMove(session, msg);
              break;
            case 'chat':
              this.handleChat(session, msg);
              break;
            case 'gather':
              this.handleGather(session, msg);
              break;
            case 'shop_buy':
              this.handleShopBuy(session, msg);
              break;
            case 'shop_sell':
              this.handleShopSell(session, msg);
              break;
            case 'quest_accept':
              this.handleQuestAccept(session, msg);
              break;
            case 'quest_claim':
              this.handleQuestClaim(session, msg);
              break;
            case 'vehicle_enter':
              this.handleVehicleEnter(session, msg);
              break;
            case 'vehicle_exit':
              this.handleVehicleExit(session);
              break;
            case 'coop_join':
              this.handleCoopJoin(session);
              break;
            case 'coop_checkpoint':
              this.handleCoopCheckpoint(session);
              break;
            case 'use_item':
              this.handleUseItem(session, msg);
              break;
            case 'friend_add':
              this.handleFriendAdd(session, msg);
              break;
            case 'friend_remove':
              this.handleFriendRemove(session, msg);
              break;
            case 'update_profile':
              this.handleUpdateProfile(session, msg);
              break;
            case 'coop_invite':
              this.handleCoopInvite(session, msg);
              break;
            default:
              break;
          }
        });

        ws.on('close', () => this.cleanupSession(ws));
      });

      this.tickTimer = setInterval(() => this.broadcastSnapshot(), this.tickRateMs);
      this.autosaveTimer = setInterval(() => {
        for (const s of this.clients.values()) {
          this.db.savePlayer(s.player);
        }
      }, config.AUTOSAVE_INTERVAL_MS);

      this.httpServer.listen(this.port, () => {
        const addr = this.httpServer.address();
        this.port = typeof addr === 'object' && addr ? addr.port : this.port;
        resolve(this.port);
      });
    });
  }

  async stop() {
    clearInterval(this.tickTimer);
    clearInterval(this.autosaveTimer);
    for (const s of this.clients.values()) {
      this.db.savePlayer(s.player);
      s.ws.close();
    }
    this.clients.clear();
    this.playersByUsername.clear();
    if (this.wss) {
      await new Promise((r) => this.wss.close(r));
    }
    if (this.httpServer) {
      await new Promise((r) => this.httpServer.close(r));
    }
    this.db.close();
  }
}

module.exports = { OpenWorldServer };
