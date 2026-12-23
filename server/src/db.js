const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');

class GameDatabase {
  constructor(dbPath) {
    this.db = new DatabaseSync(dbPath);
    this.initSchema();
  }

  initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS players (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        avatar_color TEXT NOT NULL DEFAULT '#38bdf8',
        x REAL NOT NULL DEFAULT 0,
        y REAL NOT NULL DEFAULT 0,
        z REAL NOT NULL DEFAULT 15,
        yaw REAL NOT NULL DEFAULT 0,
        coins INTEGER NOT NULL DEFAULT 100,
        xp INTEGER NOT NULL DEFAULT 0,
        level INTEGER NOT NULL DEFAULT 1,
        hp INTEGER NOT NULL DEFAULT 100,
        stamina INTEGER NOT NULL DEFAULT 100,
        inventory_json TEXT NOT NULL DEFAULT '{}',
        discovered_secrets_json TEXT NOT NULL DEFAULT '[]',
        quests_json TEXT NOT NULL DEFAULT '{}',
        friends_json TEXT NOT NULL DEFAULT '[]',
        updated_at INTEGER NOT NULL DEFAULT (unixepoch())
      );
    `);

    const cols = this.db.prepare('PRAGMA table_info(players)').all().map((c) => c.name);
    if (!cols.includes('hp')) this.db.exec('ALTER TABLE players ADD COLUMN hp INTEGER NOT NULL DEFAULT 100');
    if (!cols.includes('stamina')) this.db.exec('ALTER TABLE players ADD COLUMN stamina INTEGER NOT NULL DEFAULT 100');
    if (!cols.includes('friends_json')) this.db.exec("ALTER TABLE players ADD COLUMN friends_json TEXT NOT NULL DEFAULT '[]'");
  }

  hashPassword(password, salt = null) {
    const useSalt = salt || crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, useSalt, 32).toString('hex');
    return `${useSalt}:${derived}`;
  }

  verifyPassword(password, storedHash) {
    const [salt, original] = String(storedHash).split(':');
    if (!salt || !original) return false;
    const derived = crypto.scryptSync(password, salt, 32).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(original, 'hex'), Buffer.from(derived, 'hex'));
  }

  rowToPlayer(row) {
    if (!row) return null;
    return {
      id: row.id,
      username: row.username,
      avatarColor: row.avatar_color,
      x: row.x,
      y: row.y,
      z: row.z,
      yaw: row.yaw,
      coins: row.coins,
      xp: row.xp,
      level: row.level,
      hp: row.hp ?? 100,
      stamina: row.stamina ?? 100,
      inventory: JSON.parse(row.inventory_json || '{}'),
      discoveredSecrets: JSON.parse(row.discovered_secrets_json || '[]'),
      quests: JSON.parse(row.quests_json || '{}'),
      friends: JSON.parse(row.friends_json || '[]'),
    };
  }

  registerOrLogin({ username, password, avatarColor = '#38bdf8' }) {
    const cleanName = String(username || '').trim().slice(0, 20);
    const cleanPass = String(password || '');
    if (!/^[a-zA-Z0-9_\u0E00-\u0E7F-]{2,20}$/.test(cleanName)) {
      return { ok: false, error: 'Username must be 2-20 characters (letters, numbers, Thai, _ or -)' };
    }
    if (cleanPass.length < 3) {
      return { ok: false, error: 'Password/PIN must be at least 3 characters' };
    }

    const existing = this.db.prepare('SELECT * FROM players WHERE username = ?').get(cleanName);
    if (existing) {
      if (!this.verifyPassword(cleanPass, existing.password_hash)) {
        return { ok: false, error: 'Invalid password for existing character' };
      }
      return { ok: true, isNew: false, player: this.rowToPlayer(existing) };
    }

    const safeColor = /^#[0-9a-fA-F]{6}$/.test(avatarColor) ? avatarColor : '#38bdf8';
    const passwordHash = this.hashPassword(cleanPass);
    const info = this.db.prepare(`
      INSERT INTO players (username, password_hash, avatar_color, x, y, z, yaw, coins, xp, level, hp, stamina, inventory_json, discovered_secrets_json, quests_json, friends_json)
      VALUES (?, ?, ?, 0, 0, 15, 0, 100, 0, 1, 100, 100, '{}', '[]', '{}', '[]')
    `).run(cleanName, passwordHash, safeColor);

    const created = this.db.prepare('SELECT * FROM players WHERE id = ?').get(info.lastInsertRowid);
    return { ok: true, isNew: true, player: this.rowToPlayer(created) };
  }

  savePlayer(player) {
    if (!player || !player.id) return;
    this.db.prepare(`
      UPDATE players
      SET avatar_color = ?,
          x = ?,
          y = ?,
          z = ?,
          yaw = ?,
          coins = ?,
          xp = ?,
          level = ?,
          hp = ?,
          stamina = ?,
          inventory_json = ?,
          discovered_secrets_json = ?,
          quests_json = ?,
          friends_json = ?,
          updated_at = unixepoch()
      WHERE id = ?
    `).run(
      player.avatarColor,
      player.x,
      player.y,
      player.z,
      player.yaw,
      Math.max(0, Math.floor(player.coins)),
      Math.max(0, Math.floor(player.xp)),
      Math.max(1, Math.floor(player.level)),
      Math.max(0, Math.min(100, Math.floor(player.hp ?? 100))),
      Math.max(0, Math.min(100, Math.floor(player.stamina ?? 100))),
      JSON.stringify(player.inventory || {}),
      JSON.stringify(player.discoveredSecrets || []),
      JSON.stringify(player.quests || {}),
      JSON.stringify(player.friends || []),
      player.id
    );
  }

  getPlayerByUsername(username) {
    const row = this.db.prepare('SELECT * FROM players WHERE username = ?').get(username);
    return this.rowToPlayer(row);
  }

  close() {
    this.db.close();
  }
}

module.exports = { GameDatabase };
