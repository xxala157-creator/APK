const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const WebSocket = require('ws');
const { OpenWorldServer } = require('../src/gameServer');

function connectClient(port) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`);
    const queue = [];
    const waiters = [];

    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (waiters.length > 0) {
        const idx = waiters.findIndex((w) => w.predicate(msg));
        if (idx !== -1) {
          const [waiter] = waiters.splice(idx, 1);
          waiter.resolve(msg);
          return;
        }
      }
      queue.push(msg);
    });

    ws.waitFor = (predicate, timeoutMs = 3000) => {
      const qIdx = queue.findIndex(predicate);
      if (qIdx !== -1) {
        return Promise.resolve(queue.splice(qIdx, 1)[0]);
      }
      return new Promise((res, rej) => {
        const timer = setTimeout(() => {
          const i = waiters.findIndex((w) => w.resolve === res);
          if (i !== -1) waiters.splice(i, 1);
          rej(new Error('Timeout waiting for message'));
        }, timeoutMs);
        waiters.push({
          predicate,
          resolve: (m) => {
            clearTimeout(timer);
            res(m);
          },
        });
      });
    };

    ws.sendJson = (obj) => ws.send(JSON.stringify(obj));
    ws.on('open', () => resolve(ws));
    ws.on('error', reject);
  });
}

test('OpenWorld Multiplayer Server: auth, sync, anti-cheat, economy, quests, vehicles, persistence', async (t) => {
  const tmpDb = path.join(__dirname, `test-${Date.now()}.db`);
  const server = new OpenWorldServer({ port: 0, dbPath: tmpDb, tickRateMs: 30 });
  const port = await server.start();

  t.after(async () => {
    await server.stop();
    if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
  });

  // 1. Two real players join and sync positions
  const c1 = await connectClient(port);
  const c2 = await connectClient(port);

  c1.sendJson({ type: 'auth', username: 'Alice', password: '123', avatarColor: '#ff0000' });
  const auth1 = await c1.waitFor((m) => m.type === 'auth_ok');
  assert.equal(auth1.player.username, 'Alice');
  assert.equal(auth1.player.coins, 100);

  c2.sendJson({ type: 'auth', username: 'Bob', password: '456', avatarColor: '#00ff00' });
  const auth2 = await c2.waitFor((m) => m.type === 'auth_ok');
  assert.equal(auth2.player.username, 'Bob');

  // Alice moves legitimately
  c1.sendJson({ type: 'move', x: 3, y: 0, z: 16, yaw: 0.5, anim: 'walk' });
  const snapForBob = await c2.waitFor(
    (m) => m.type === 'world_snapshot' && m.players.some((p) => p.username === 'Alice' && p.x === 3)
  );
  assert.ok(snapForBob.players.find((p) => p.username === 'Alice' && p.x === 3));

  // 2. Anti-cheat rejects teleport/speed hack
  c1.sendJson({ type: 'move', x: 300, y: 0, z: 300, yaw: 0 });
  const correction = await c1.waitFor((m) => m.type === 'position_correction');
  assert.equal(correction.reason, 'speed_hack_detected');
  assert.equal(correction.x, 3);

  // 3. Chat broadcast
  c1.sendJson({ type: 'chat', text: 'Hello Bob!' });
  const chatMsg = await c2.waitFor((m) => m.type === 'chat' && m.username === 'Alice');
  assert.equal(chatMsg.text, 'Hello Bob!');

  // 4. Shop buy & sell (server-authoritative economy)
  c1.sendJson({ type: 'shop_buy', itemId: 'speed_potion', qty: 1 });
  const buyOk = await c1.waitFor((m) => m.type === 'shop_ok');
  assert.equal(buyOk.player.coins, 40);
  assert.equal(buyOk.player.inventory.speed_potion, 1);

  c1.sendJson({ type: 'shop_sell', itemId: 'speed_potion', qty: 1 });
  const sellOk = await c1.waitFor((m) => m.type === 'shop_ok' && m.action === 'sell');
  assert.equal(sellOk.player.coins, 70);

  // 5. Vehicle enter & exit
  // Alice walks near Harbor Cruiser (18, 14) in realistic steps
  for (const [nx, nz] of [[7, 15], [11, 15], [15, 14], [17, 14]]) {
    c1.sendJson({ type: 'move', x: nx, y: 0, z: nz, yaw: 0 });
    await new Promise((r) => setTimeout(r, 120));
  }

  c1.sendJson({ type: 'vehicle_enter', vehicleId: 'veh_car_1' });
  const vehOk = await c1.waitFor((m) => m.type === 'vehicle_state');
  assert.equal(vehOk.driving, true);
  assert.equal(vehOk.vehicleId, 'veh_car_1');

  // Bob cannot steal occupied vehicle
  c2.sendJson({ type: 'vehicle_enter', vehicleId: 'veh_car_1' });
  const errMsg = await c2.waitFor((m) => m.type === 'error');
  assert.equal(errMsg.error, 'Vehicle is already occupied');

  c1.sendJson({ type: 'vehicle_exit' });
  const exitOk = await c1.waitFor((m) => m.type === 'vehicle_state' && m.driving === false);
  assert.equal(exitOk.vehicleId, null);

  // 6. Co-op rally join & invite
  c1.sendJson({ type: 'coop_join' });
  const coopUpd = await c2.waitFor((m) => m.type === 'coop_update');
  assert.equal(coopUpd.active, true);
  assert.ok(coopUpd.participants.some((p) => p.username === 'Alice'));

  // 7. Friends add, Co-op invite, Use item, Profile update
  c1.sendJson({ type: 'friend_add', username: 'Bob' });
  const fUpd1 = await c1.waitFor((m) => m.type === 'friends_updated');
  assert.ok(fUpd1.player.friends.includes('Bob'));
  const fUpd2 = await c2.waitFor((m) => m.type === 'friends_updated');
  assert.ok(fUpd2.player.friends.includes('Alice'));

  c1.sendJson({ type: 'coop_invite', username: 'Bob' });
  const inviteMsg = await c2.waitFor((m) => m.type === 'coop_invite');
  assert.equal(inviteMsg.from, 'Alice');

  c1.sendJson({ type: 'shop_buy', itemId: 'speed_potion', qty: 1 });
  await c1.waitFor((m) => m.type === 'shop_ok' && m.action === 'buy');
  c1.sendJson({ type: 'use_item', itemId: 'speed_potion' });
  const usedMsg = await c1.waitFor((m) => m.type === 'item_used');
  assert.equal(usedMsg.itemId, 'speed_potion');
  assert.equal(usedMsg.player.coins, 10);

  c1.sendJson({ type: 'update_profile', avatarColor: '#22c55e' });
  const profMsg = await c1.waitFor((m) => m.type === 'profile_updated');
  assert.equal(profMsg.player.avatarColor, '#22c55e');

  // 8. Persistence: Alice reconnects and keeps her coins (10), friends, and avatarColor
  c1.close();
  c2.close();
  await new Promise((r) => setTimeout(r, 100));

  const c1Again = await connectClient(port);
  c1Again.sendJson({ type: 'auth', username: 'Alice', password: '123' });
  const relogin = await c1Again.waitFor((m) => m.type === 'auth_ok');
  assert.equal(relogin.isNew, false);
  assert.equal(relogin.player.coins, 10);
  assert.equal(relogin.player.avatarColor, '#22c55e');
  assert.ok(relogin.player.friends.includes('Bob'));
  c1Again.close();
});
