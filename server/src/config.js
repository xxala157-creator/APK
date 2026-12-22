module.exports = {
  PORT: Number(process.env.PORT || 8080),
  DB_PATH: process.env.DB_PATH || './openworld.db',
  TICK_RATE_MS: 50, // 20 Hz world snapshot sync
  DAY_CYCLE_SECONDS: 300, // 5 minutes per full 24h in-game cycle
  WORLD_MIN: -380,
  WORLD_MAX: 380,
  MAX_WALK_SPEED: 16, // units/sec (with sprint + small network jitter tolerance)
  MAX_VEHICLE_SPEED: 42, // units/sec
  INTERACT_RANGE: 12,
  CHAT_COOLDOWN_MS: 800,
  MAX_CHAT_LENGTH: 140,
  AUTOSAVE_INTERVAL_MS: 15000,
};
