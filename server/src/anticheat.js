const config = require('./config');

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function distance2D(x1, z1, x2, z2) {
  return Math.hypot(x2 - x1, z2 - z1);
}

function validateMovement({ prevX, prevZ, prevTimeMs, nextX, nextZ, nowMs, isDriving, vehicleMaxSpeed }) {
  if (!Number.isFinite(nextX) || !Number.isFinite(nextZ)) {
    return { valid: false, reason: 'non_finite_coords' };
  }

  const clampedX = clamp(nextX, config.WORLD_MIN, config.WORLD_MAX);
  const clampedZ = clamp(nextZ, config.WORLD_MIN, config.WORLD_MAX);

  const dtSec = Math.max(0.05, Math.min(1.5, (nowMs - prevTimeMs) / 1000));
  const maxAllowedSpeed = isDriving
    ? Math.max(config.MAX_VEHICLE_SPEED, (vehicleMaxSpeed || 34) * 1.25)
    : config.MAX_WALK_SPEED;

  const dist = distance2D(prevX, prevZ, clampedX, clampedZ);
  const maxAllowedDist = maxAllowedSpeed * dtSec + 4.0; // 4 units buffer for mobile latency spikes

  if (dist > maxAllowedDist) {
    return {
      valid: false,
      reason: 'speed_hack_detected',
      dist,
      maxAllowedDist,
      correctedX: prevX,
      correctedZ: prevZ,
    };
  }

  return {
    valid: true,
    x: clampedX,
    z: clampedZ,
  };
}

function sanitizeChatMessage(rawText) {
  if (typeof rawText !== 'string') return '';
  return rawText.replace(/[\r\n\t]/g, ' ').trim().slice(0, config.MAX_CHAT_LENGTH);
}

module.exports = {
  clamp,
  distance2D,
  validateMovement,
  sanitizeChatMessage,
};
