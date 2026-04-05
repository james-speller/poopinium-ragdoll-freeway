// js/prefabs/RagdollDummy.js
import { CONST } from "../utils/Constants.js";

export class RagdollDummy {
  constructor(scene, x, y) {
    this.scene = scene;

    // Treat these as "initial launch velocity" in Matter units (tweak if desired)
    this.initialLaunchVel = { x: 6.0, y: -4.0 };

    // Scale factor (40% of original size = 60% reduction)
    this.SCALE = 0.4;

    // Big, guaranteed vehicle pop (tuned for your 600px tall screen)
    this.vehicleLaunchVel = { x: 6.5, y: -13.5 };  // y negative = upwards

    // Spin tuning (bigger = more chaotic spin)
    this.initialSpinRange = 0.22;   // start launch spin
    this.vehicleSpinRange = 0.45;   // vehicle-hit spin

    // Launch tuning
    this.LAUNCH_SCALE = 0.1; // current "10% of what it was"

    const s = this.SCALE;

    const M = scene.matter;

    const part = (key, px, py, options = {}) => {
      const sp = scene.matter.add.sprite(px, py, key, null, {
        label: `dummy:${key}`,
        friction: 0.2,
        frictionAir: 0.02,
        restitution: 0.2,
        ...options
      });

      sp.setScale(s);
      sp.setDepth(10);
      return sp;
    };

    // ======================
    // Create scaled body
    // ======================
    this.head = part("dummyHead", x, y - 40 * s, { restitution: 0.25 });
    this.torso = part("dummyTorso", x, y);

    this.uArmL = part("dummyUpperArm", x - 48 * s, y - 10 * s);
    this.lArmL = part("dummyLowerArm", x - 78 * s, y - 6 * s);
    this.handL = part("dummyHand", x - 98 * s, y - 4 * s, { restitution: 0.3 });

    this.uArmR = part("dummyUpperArm", x + 48 * s, y - 10 * s);
    this.lArmR = part("dummyLowerArm", x + 78 * s, y - 6 * s);
    this.handR = part("dummyHand", x + 98 * s, y - 4 * s, { restitution: 0.3 });

    this.uLegL = part("dummyUpperLeg", x - 18 * s, y + 36 * s);
    this.lLegL = part("dummyLowerLeg", x - 22 * s, y + 66 * s);
    this.footL = part("dummyFoot", x - 24 * s, y + 86 * s, { restitution: 0.35 });

    this.uLegR = part("dummyUpperLeg", x + 18 * s, y + 36 * s);
    this.lLegR = part("dummyLowerLeg", x + 22 * s, y + 66 * s);
    this.footR = part("dummyFoot", x + 24 * s, y + 86 * s, { restitution: 0.35 });

    this.parts = [
      this.head, this.torso,
      this.uArmL, this.lArmL, this.handL,
      this.uArmR, this.lArmR, this.handR,
      this.uLegL, this.lLegL, this.footL,
      this.uLegR, this.lLegR, this.footR
    ];

    // ======================
    // Constraints (scaled)
    // ======================
    const stiff = 0.9;
    const damp = 0.12;

    const link = (a, b, ax, ay, bx, by, len = 10) => {
      return M.add.constraint(a.body, b.body, len * s, stiff, {
        damping: damp,
        pointA: { x: ax * s, y: ay * s },
        pointB: { x: bx * s, y: by * s }
      });
    };

    // Head
    link(this.head, this.torso, 0, 18, 0, -10, 6);

    // Left arm
    link(this.torso, this.uArmL, -28, -4, 16, 0, 8);
    link(this.uArmL, this.lArmL, -16, 0, 16, 0, 8);
    link(this.lArmL, this.handL, -16, 0, 0, 0, 8);

    // Right arm
    link(this.torso, this.uArmR, 28, -4, -16, 0, 8);
    link(this.uArmR, this.lArmR, 16, 0, -16, 0, 8);
    link(this.lArmR, this.handR, 16, 0, 0, 0, 8);

    // Left leg
    link(this.torso, this.uLegL, -10, 10, 16, -2, 10);
    link(this.uLegL, this.lLegL, -16, 0, 16, 0, 10);
    link(this.lLegL, this.footL, -16, 0, 8, 0, 10);

    // Right leg
    link(this.torso, this.uLegR, 10, 10, -16, -2, 10);
    link(this.uLegR, this.lLegR, 16, 0, -16, 0, 10);
    link(this.lLegR, this.footR, 16, 0, -8, 0, 10);

    // Follow target (not physics)
    this.followTarget = scene.add.rectangle(x, y, 2, 2, 0xffffff, 0);
    this.followTarget.setDepth(0);

    // ======================
    // Update handler (MUST be removable on restart)
    // ======================
    this._onUpdate = () => {
      // Guard: if scene is restarting/destroyed, bodies can vanish
      if (!this.torso || !this.head || !this.followTarget) return;
      if (!this.torso.body || !this.head.body) return;

      const fx =
        (this.torso.x * 0.6) +
        (this.head.x * 0.2) +
        ((this.uLegL?.x ?? this.torso.x) * 0.1) +
        ((this.uLegR?.x ?? this.torso.x) * 0.1);

      const fy = (this.torso.y * 0.7) + (this.head.y * 0.3);

      this.followTarget.x = fx;
      this.followTarget.y = fy;
    };

    scene.events.on("update", this._onUpdate);

    // Remove handlers cleanly on scene shutdown / destroy
    this._onShutdown = () => this.destroy();
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this._onShutdown);
    scene.events.once(Phaser.Scenes.Events.DESTROY, this._onShutdown);

    // Initial shove
    this.applyLaunchImpulse(true);
  }

  applySteer(keys) {
    // Guard against restart teardown
    if (!this.torso || !this.torso.body) return;

    const b = this.torso.body;

    let fx = 0;
    let fy = 0;

    if (keys.A.isDown) fx -= CONST.STEER_FORCE;
    if (keys.D.isDown) fx += CONST.STEER_FORCE;
    if (keys.W.isDown) fy -= CONST.UP_FORCE;
    if (keys.S.isDown) fy += CONST.DOWN_FORCE;

    if (fx !== 0 || fy !== 0) {
      this.scene.matter.body.applyForce(b, b.position, { x: fx, y: fy });
    }
  }

  // Adds velocity to every body part (velocity-based launch = very noticeable)
  _applyVelocityBoost(vx, vy) {
    if (!this.parts) return;

    for (const p of this.parts) {
      if (!p || !p.body) continue;

      const cur = p.body.velocity;
      // Phaser matter sprite helper
      p.setVelocity(cur.x + vx, cur.y + vy);
    }
  }

  _applySpin(range) {
    if (!this.parts) return;

    for (const p of this.parts) {
      if (!p || !p.body) continue;

      // Add random angular velocity per part
      const add = Phaser.Math.FloatBetween(-range, range);
      const cur = p.body.angularVelocity ?? 0;
      p.setAngularVelocity(cur + add);
    }
  }


  // Initial launch (uses initialLaunchVel)
  applyLaunchImpulse(isInitial = false) {
    if (!isInitial) return;

    const vx = this.initialLaunchVel.x * Phaser.Math.FloatBetween(0.95, 1.05);
    const vy = this.initialLaunchVel.y * Phaser.Math.FloatBetween(0.95, 1.05);

    // Add initial velocity
    for (const p of this.parts) {
      if (!p || !p.body) continue;
      const cur = p.body.velocity;
      p.setVelocity(cur.x + vx, cur.y + vy);
    }

    // Add lots more spin
    this._applySpin(this.initialSpinRange);
  }


  // Vehicle collision launch: up + right, exactly 50% of initial launch velocity
  applyVehicleLaunchImpulse() {
    const vx = this.initialLaunchVel.x * 0.5;
    const vy = this.initialLaunchVel.y * 0.5;

    this._applyVelocityBoost(vx, vy);

    // optional: tiny extra spin to keep it fun
    for (const p of this.parts) {
      if (!p || !p.body) continue;
      const body = p.body;
      const torque = Phaser.Math.FloatBetween(-0.004, 0.004);
      this.scene.matter.body.setAngularVelocity(body, body.angularVelocity + torque);
    }
  }


  applyLaunchImpulse(isInitial = false) {
    if (!this.scene || !this.scene.matter) return;
    if (!this.parts || this.parts.length === 0) return;

    const impulse =
      Phaser.Math.FloatBetween(CONST.HIT_IMPULSE_MIN, CONST.HIT_IMPULSE_MAX) *
      (isInitial ? 0.85 : 1.0) *
      this.LAUNCH_SCALE;

    // initial still has a bit of randomness
    const up = Phaser.Math.FloatBetween(-impulse * 0.9, -impulse * 0.6);
    const right = Phaser.Math.FloatBetween(impulse * 0.9, impulse * 1.2);

    for (const p of this.parts) {
      if (!p || !p.body) continue;
      const body = p.body;

      this.scene.matter.body.applyForce(body, body.position, { x: right, y: up });

      const torque = Phaser.Math.FloatBetween(-0.01, 0.01);
      this.scene.matter.body.setAngularVelocity(body, body.angularVelocity + torque);
    }
  }

  // Vehicle collision launch: up + right, ~50% of initial launch strength
  // Vehicle collision launch: FORCE a strong up-right velocity so it always pops high
  applyVehicleLaunchImpulse() {
    if (!this.parts || this.parts.length === 0) return;

    const vx = this.vehicleLaunchVel.x;
    const vy = this.vehicleLaunchVel.y;

    for (const p of this.parts) {
      if (!p || !p.body) continue;

      // Instead of "adding a bit", we guarantee a strong upward velocity.
      // Keep some existing horizontal motion, but ensure at least vx to the right.
      const curVx = p.body.velocity?.x ?? 0;

      const newVx = Math.max(curVx + vx, vx); // always push right
      const newVy = Math.min(vy, -1);         // always upward; vy is negative

      // OVERRIDE vertical velocity so gravity / falling speed can't cancel it out
      p.setVelocity(newVx, newVy);

      // Optional: clamp crazy downward angular momentum so the pop reads better
      const curAV = p.body.angularVelocity ?? 0;
      //p.setAngularVelocity(Phaser.Math.Clamp(curAV, -0.25, 0.25));
    }
  }



  destroy() {
    // Make destroy idempotent
    if (this._destroyed) return;
    this._destroyed = true;

    // Remove update handler
    if (this.scene?.events && this._onUpdate) {
      this.scene.events.off("update", this._onUpdate);
    }

    // Destroy follow target
    if (this.followTarget && this.followTarget.destroy) {
      this.followTarget.destroy();
    }

    // Destroy all parts safely
    if (this.parts) {
      for (const p of this.parts) {
        if (p && p.destroy) p.destroy();
      }
    }

    // Null out references
    this.parts = [];
    this.head = this.torso = null;
    this.followTarget = null;
    this.scene = null;
  }
}
