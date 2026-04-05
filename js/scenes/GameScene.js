// js/scenes/GameScene.js
import { CONST } from "../utils/Constants.js";
import { RagdollDummy } from "../prefabs/RagdollDummy.js";
import { VehicleManager } from "../prefabs/VehicleManager.js";
import { ExplosionFX } from "../prefabs/ExplosionFX.js";

export class GameScene extends Phaser.Scene {
  constructor() {
    super("GameScene");
  }

  create() {
    this.isGameOver = false;

    // --- Generate textures (dummy parts, vehicles, background, particles)
    this._createProceduralTextures();

    // --- Background
    this._buildBackground();

    // --- Road (scrolling tilesprite)
    // Moved down and given depth so vehicles look like they sit on it
    this.road = this.add
      .tileSprite(0, CONST.GROUND_Y + 95, CONST.W, 180, "road")
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(1);

    // --- Ground collider (Matter)
    // Big static ground under the road. If dummy touches it: run ends.
    this.ground = this.matter.add.rectangle(0, CONST.GROUND_Y + 55, 999999, 80, {
      isStatic: true,
      label: "ground"
    });

    // --- Dummy ragdoll
    this.dummy = new RagdollDummy(this, 180, 220);

    // --- Vehicle manager
    this.vehicles = new VehicleManager(this);

    // --- Explosion FX helper
    this.fx = new ExplosionFX(this);

    // --- Camera follow (X only)
    this.cameras.main.startFollow(this.dummy.followTarget, true, 0.08, 0);
    this.cameras.main.setDeadzone(220, 200);

    // --- UI
    this.startX = this.dummy.followTarget.x;

    // Load best score from registry (persists across scene restarts)
    this.bestMeters = this.registry.get("bestMeters") ?? 0;


    this.distanceText = this.add
      .text(12, 10, "Distance: 0 m", {
        fontFamily: "Arial",
        fontSize: "20px",
        color: "#ffffff",
        stroke: "#000000",
        strokeThickness: 4
      })
      .setScrollFactor(0)
      .setDepth(10000);

    this.helpText = this.add
      .text(12, 36, "WASD to steer • Hit vehicles to explode-launch • Touch ground = fail • R to restart", {
        fontFamily: "Arial",
        fontSize: "14px",
        color: "#d6e4ff",
        stroke: "#000000",
        strokeThickness: 3
      })
      .setScrollFactor(0)
      .setDepth(10000);

    // --- Input
    this.keys = this.input.keyboard.addKeys("W,A,S,D,R");

    // --- Collision handling (SAFE: defer destroy)
    this._setupCollisions();

    // --- Spawn vehicles visible immediately relative to current camera view
    const cam = this.cameras.main;
    this.vehicles.seedInitial(cam.scrollX);

    // Restart on click when game over
    this.input.on("pointerdown", () => {
      if (this.isGameOver) this.scene.restart();
    });
  }

  update() {
    // Keep camera vertical fixed (X-only game)
    this.cameras.main.scrollY = 0;

    if (this.isGameOver) {
      if (Phaser.Input.Keyboard.JustDown(this.keys.R)) this.scene.restart();
      return;
    }

    // Scroll road based on camera movement
    const cam = this.cameras.main;
    this.road.tilePositionX = cam.scrollX * 0.6;

    // Controls: apply gentle forces to torso to “steer” the ragdoll
    this.dummy.applySteer(this.keys);

    // Vehicles: keep spawning ahead of camera/player
    this.vehicles.update(this.dummy.followTarget.x);

    // Distance (meters)
    const dx = Math.max(0, this.dummy.followTarget.x - this.startX);
    const meters = Math.floor(dx / CONST.PIXELS_PER_METER);
    // Only update best if this run beats it
    if (meters > this.bestMeters) {
      this.bestMeters = meters;
      this.registry.set("bestMeters", this.bestMeters);
    }

    this.distanceText.setText(`Distance: ${meters} m   Best: ${this.bestMeters} m`);
  }

  // -------------------------
  // Collisions
  // -------------------------
  _setupCollisions() {
    this.matter.world.on("collisionstart", (event) => {
      if (this.isGameOver) return;

      for (const pair of event.pairs) {
        const a = pair.bodyA;
        const b = pair.bodyB;

        const aLabel = a.label || "";
        const bLabel = b.label || "";

        // Must involve the dummy
        const involvesDummy = aLabel.startsWith("dummy") || bLabel.startsWith("dummy");
        if (!involvesDummy) continue;

        // Ground hit => end run
        if (aLabel === "ground" || bLabel === "ground") {
          this._gameOver();
          return;
        }

        // Vehicle hit (robust: check gameObject data, not just labels)
        const aGO = a.gameObject;
        const bGO = b.gameObject;

        const vehicleGO =
          (aGO && aGO.getData && aGO.getData("isVehicle")) ? aGO :
            (bGO && bGO.getData && bGO.getData("isVehicle")) ? bGO :
              null;

        if (vehicleGO && vehicleGO.active && !vehicleGO.getData("exploded")) {
          vehicleGO.setData("exploded", true);

          // Disable collisions immediately so it can't trigger again this step
          if (vehicleGO.body) {
            vehicleGO.body.collisionFilter.mask = 0;
            vehicleGO.body.collisionFilter.category = 0;
          }

          // Hide instantly so it "vanishes" on explosion
          vehicleGO.setVisible(false);

          // Boom + launch
          this.fx.boom(vehicleGO.x, vehicleGO.y - 10, vehicleGO.getData("sizeTag"));
          this.dummy.applyVehicleLaunchImpulse();

          // IMPORTANT: Defer destroying to avoid freezing/crashing Matter mid-step
          this.time.delayedCall(0, () => {
            this.vehicles.destroyVehicle(vehicleGO);
          });

          continue;
        }
      }
    });
  }

  _gameOver() {
    if (this.isGameOver) return;
    this.isGameOver = true;

    // Screen shake + fail burst
    this.cameras.main.shake(250, 0.01);
    this.fx.failBurst(this.dummy.followTarget.x, this.dummy.followTarget.y);

    this.add
      .text(CONST.W / 2, CONST.H / 2, "CRASH!\nClick or press R to restart", {
        fontFamily: "Arial",
        fontSize: "34px",
        align: "center",
        color: "#ffffff",
        stroke: "#000000",
        strokeThickness: 6
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(10001);

    // Tiny slow-mo pulse
    this.tweens.add({
      targets: this.matter.world.engine.timing,
      timeScale: 0.15,
      duration: 250,
      yoyo: true,
      hold: 150
    });
  }

  // -------------------------
  // Procedural art generation
  // -------------------------
  _createProceduralTextures() {
    // Avoid regenerating textures if scene restarts
    if (this.textures.exists("dummyHead")) return;

    const makeTex = (key, w, h, drawFn) => {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      drawFn(g, w, h);
      g.generateTexture(key, w, h);
      g.destroy();
    };

    // --- Dummy parts (plank-like)
    makeTex("dummyHead", 48, 48, (g, w, h) => {
      g.fillStyle(0xffd35a, 1);
      g.fillCircle(w / 2, h / 2, 20);
      g.lineStyle(4, 0x6b4b1f, 1);
      g.strokeCircle(w / 2, h / 2, 20);

      g.lineStyle(3, 0x6b4b1f, 1);
      g.beginPath();
      g.moveTo(14, 18); g.lineTo(22, 18);
      g.moveTo(26, 18); g.lineTo(34, 18);
      g.moveTo(16, 30); g.lineTo(32, 30);
      g.strokePath();
    });

    const plank = (key, w, h, fill = 0xffd35a) =>
      makeTex(key, w, h, (g) => {
        g.fillStyle(fill, 1);
        g.fillRoundedRect(2, 2, w - 4, h - 4, 8);
        g.lineStyle(4, 0x6b4b1f, 1);
        g.strokeRoundedRect(2, 2, w - 4, h - 4, 8);

        g.fillStyle(0x3a2a12, 1);
        g.fillCircle(10, h / 2, 3);
        g.fillCircle(w - 10, h / 2, 3);
      });

    plank("dummyTorso", 64, 26);
    plank("dummyUpperArm", 36, 14);
    plank("dummyLowerArm", 34, 12);
    plank("dummyHand", 16, 16, 0xffc27a);
    plank("dummyUpperLeg", 40, 16);
    plank("dummyLowerLeg", 38, 14);
    plank("dummyFoot", 26, 14, 0xffc27a);

    // --- Vehicles
    const vehicleTex = (key, w, h, bodyColor, windowColor) =>
      makeTex(key, w, h, (g) => {
        g.fillStyle(bodyColor, 1);
        g.fillRoundedRect(2, h * 0.35, w - 4, h * 0.55, 10);
        g.fillRoundedRect(w * 0.18, h * 0.18, w * 0.55, h * 0.35, 10);

        g.fillStyle(windowColor, 1);
        g.fillRoundedRect(w * 0.23, h * 0.22, w * 0.18, h * 0.22, 6);
        g.fillRoundedRect(w * 0.43, h * 0.22, w * 0.18, h * 0.22, 6);
        g.fillRoundedRect(w * 0.63, h * 0.22, w * 0.12, h * 0.22, 6);

        g.lineStyle(4, 0x0a0a0a, 0.8);
        g.strokeRoundedRect(2, h * 0.35, w - 4, h * 0.55, 10);

        g.fillStyle(0x111111, 1);
        g.fillCircle(w * 0.25, h * 0.88, h * 0.14);
        g.fillCircle(w * 0.78, h * 0.88, h * 0.14);

        g.fillStyle(0xcccccc, 1);
        g.fillCircle(w * 0.25, h * 0.88, h * 0.07);
        g.fillCircle(w * 0.78, h * 0.88, h * 0.07);
      });

    vehicleTex("carSmall", 110, 50, 0x2bd4ff, 0xb7f3ff);
    vehicleTex("carVan", 140, 60, 0xff6b6b, 0xffd6d6);
    vehicleTex("truck", 170, 70, 0x7cff6b, 0xe4ffd6);
    vehicleTex("bus", 220, 80, 0xffd84f, 0xfff2b8);

    // --- Road
    makeTex("road", 512, 128, (g, w, h) => {
      g.fillStyle(0x2b2b2b, 1);
      g.fillRect(0, 0, w, h);

      g.fillStyle(0xf5f5f5, 1);
      const y = h * 0.55;
      for (let x = 0; x < w; x += 48) {
        g.fillRect(x + 10, y, 26, 6);
      }

      g.fillStyle(0x1a1a1a, 1);
      g.fillRect(0, h - 14, w, 14);
      g.fillStyle(0x3a3a3a, 1);
      g.fillRect(0, 0, w, 10);
    });

    // --- Skyline
    makeTex("skyline", 1024, 320, (g, w, h) => {
      g.fillStyle(0x1b2a5a, 1);
      g.fillRect(0, 0, w, h);
      g.fillStyle(0x243a7a, 1);
      g.fillRect(0, 0, w, h * 0.6);

      const buildingColors = [0x0f1633, 0x121c40, 0x172455, 0x101a3a];
      for (let i = 0; i < 80; i++) {
        const bw = Phaser.Math.Between(20, 60);
        const bh = Phaser.Math.Between(60, 220);
        const x = Phaser.Math.Between(0, w - bw);
        const y = h - bh;
        g.fillStyle(buildingColors[i % buildingColors.length], 1);
        g.fillRect(x, y, bw, bh);

        g.fillStyle(0xfff2a8, 0.15);
        for (let wx = x + 6; wx < x + bw - 6; wx += 10) {
          for (let wy = y + 10; wy < y + bh - 10; wy += 12) {
            if (Math.random() < 0.35) g.fillRect(wx, wy, 4, 6);
          }
        }
      }
    });

    // --- Particle
    makeTex("particle", 16, 16, (g, w, h) => {
      g.fillStyle(0xffffff, 1);
      g.fillCircle(w / 2, h / 2, 7);
    });
  }

  _buildBackground() {
    this.add.rectangle(0, 0, CONST.W, CONST.H, 0x0b1020).setOrigin(0).setScrollFactor(0);

    this.skyline = this.add
      .tileSprite(0, 240, CONST.W, 320, "skyline")
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(0);

    this.events.on("postupdate", () => {
      const cam = this.cameras.main;
      this.skyline.tilePositionX = cam.scrollX * 0.18;
    });
  }
}
