import { SceneController } from "./scene.js";
import { UI } from "./ui.js";
import { Game } from "./game.js";

const canvas = document.getElementById("game-canvas");
const scene = new SceneController(canvas);
const ui = new UI();
const game = new Game(scene, ui);

game.start().catch((err) => {
  console.error(err);
  ui.log("A dramatic production error interrupted the game.", true);
});
