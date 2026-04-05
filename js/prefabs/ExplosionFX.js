// js/prefabs/ExplosionFX.js
export class ExplosionFX {
  constructor(scene) {
    this.scene = scene;
  }

  boom(x, y, sizeTag = "car") {
    const cam = this.scene.cameras.main;

    cam.shake(120, 0.006);

    // Flash
    const flash = this.scene.add.rectangle(x, y, 180, 120, 0xffffff, 0.7).setDepth(998);
    this.scene.tweens.add({
      targets: flash,
      alpha: 0,
      duration: 140,
      onComplete: () => flash.destroy()
    });

    const mult =
      sizeTag === "bus" ? 1.6 :
      sizeTag === "truck" ? 1.35 :
      sizeTag === "van" ? 1.15 : 1.0;

    // One-shot burst using the newer ParticleEmitter API
    const particles = this.scene.add.particles(x, y, "particle", {
      emitting: false,
      quantity: Math.floor(22 * mult),
      lifespan: { min: 250, max: 650 },
      speed: { min: 120 * mult, max: 520 * mult },
      scale: { start: 1.0, end: 0 },
      alpha: { start: 1.0, end: 0 }
    }).setDepth(999);

    // Explode all at once
    particles.explode(Math.floor(22 * mult), x, y);

    // Destroy the particles object after the burst finishes
    this.scene.time.delayedCall(700, () => {
      if (particles && particles.destroy) particles.destroy();
    });

    // “Smoke ring”
    const ring = this.scene.add.circle(x, y, 14, 0xffc04d, 0.8).setDepth(997);
    this.scene.tweens.add({
      targets: ring,
      radius: 90 * mult,
      alpha: 0,
      duration: 280,
      onComplete: () => ring.destroy()
    });
  }

  failBurst(x, y) {
    const particles = this.scene.add.particles(x, y, "particle", {
      emitting: false,
      quantity: 40,
      lifespan: { min: 250, max: 750 },
      speed: { min: 160, max: 700 },
      scale: { start: 1.1, end: 0 },
      alpha: { start: 1.0, end: 0 }
    }).setDepth(999);

    particles.explode(40, x, y);

    this.scene.time.delayedCall(800, () => {
      if (particles && particles.destroy) particles.destroy();
    });

    const splat = this.scene.add.circle(x, y, 18, 0xff4d4d, 0.9).setDepth(1000);
    this.scene.tweens.add({
      targets: splat,
      scale: 6,
      alpha: 0,
      duration: 350,
      onComplete: () => splat.destroy()
    });
  }
}
