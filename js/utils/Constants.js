export const CONST = {
  W: 1000,
  H: 600,

  // World / physics
  GRAVITY_Y: 1.1,            // Matter uses “scale-ish” gravity, not pixels/s^2
  PIXELS_PER_METER: 40,      // distance conversion
  GROUND_Y: 520,

  // Vehicles
  MIN_GAP: 220,
  MAX_GAP: 520,
  SPAWN_AHEAD: 1200,
  VEHICLE_Y: 445,

  // Launch tuning
  HIT_IMPULSE_MIN: 0.025,
  HIT_IMPULSE_MAX: 0.055,

  // Controls
  STEER_FORCE: 0.0008,
  UP_FORCE: 0.0010,
  DOWN_FORCE: 0.0007
};
