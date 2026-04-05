import { CONST } from "./utils/Constants.js";
import { GameScene } from "./scenes/GameScene.js";

const config = {
  type: Phaser.AUTO,
  width: CONST.W,
  height: CONST.H,
  backgroundColor: "#0b1020",
  parent: document.body,

  physics: {
    default: "matter",
    matter: {
      gravity: { y: CONST.GRAVITY_Y },
      debug: false
    }
  },

  scene: [GameScene]
};

new Phaser.Game(config);
