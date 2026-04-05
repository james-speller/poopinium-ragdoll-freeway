import { CONST } from "../utils/Constants.js";

export class VehicleManager {
  constructor(scene) {
    this.scene = scene;
    this.active = new Set();
    this.nextSpawnX = 0;
  }

  seedInitial(startX) {
    // Put the spawn cursor just a bit ahead of the player,
    // so the first few vehicles are on-screen immediately.
    this.nextSpawnX = startX + 200;

    for (let i = 0; i < 10; i++) this._spawnOne();
  }

  update(playerX) {
    const cam = this.scene.cameras.main;
    const spawnLine = Math.max(playerX, cam.scrollX) + CONST.SPAWN_AHEAD;

    while (this.nextSpawnX < spawnLine) this._spawnOne();

    for (const v of this.active) {
      if (!v.active) {
        this.active.delete(v);
        continue;
      }
      if (v.x < cam.scrollX - 600) this.destroyVehicle(v);
    }
  }

  destroyVehicle(v) {
    if (!v || !v.active) return;
    this.active.delete(v);

    // Guard: body can already be removed/invalid
    if (v.body) {
      // Phaser will clean up Matter body on destroy, but this keeps it safe
      // (no-op if already removed)
    }

    v.destroy();
  }

  _spawnOne() {
    const types = [
      { key: "carSmall", w: 110, h: 50, tag: "car", minV: -3.2, maxV: -5.2 },
      { key: "carVan", w: 140, h: 60, tag: "van", minV: -2.6, maxV: -4.3 },
      { key: "truck", w: 170, h: 70, tag: "truck", minV: -2.2, maxV: -3.8 },
      { key: "bus", w: 220, h: 80, tag: "bus", minV: -1.8, maxV: -3.2 }
    ];

    const t = Phaser.Utils.Array.GetRandom(types);
    const gap = Phaser.Math.Between(CONST.MIN_GAP, CONST.MAX_GAP);
    this.nextSpawnX += gap;

    const x = this.nextSpawnX;
    const y = CONST.VEHICLE_Y;

    const v = this.scene.matter.add.sprite(x, y, t.key);

    // Tag it as a vehicle (this survives body replacements)
    v.setData("isVehicle", true);
    v.setData("vehicleTag", t.tag);
    v.setData("sizeTag", t.tag);
    v.setData("exploded", false);

    // Make it stable + not affected by gravity
    v.setIgnoreGravity(true);
    v.setFixedRotation();
    v.setDepth(5);

    // IMPORTANT: setRectangle replaces the body — so set it first...
    v.setRectangle(t.w, t.h, { chamfer: 10 });

    // ...then re-apply a reliable label to the *new* body
    v.body.label = `vehicle:${t.tag}`;

    // Different speeds right->left
    const speed = Phaser.Math.FloatBetween(t.minV, t.maxV);
    v.setVelocityX(speed);

    this.active.add(v);
  }
}
