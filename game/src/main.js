// Boot and the one loop: there is no animation loop — the screen is re-painted after
// every keypress, because one keypress is one turn. Screens: title, play, help, over.
//
// ?seed=N fixes the pass, the quest and the encounters. ?shot=start|play|return|end
// (with &seed=N) stages that scene through the real game code instead of waiting for
// input, paints it, and sets window.__shotReady for a screenshot.
import { createGame, movePlayer, eatRation, waitTurn, chooseEncounter, startRun } from './world.js';
import { handleKey } from './input.js';
import { renderScreen } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const screen = document.getElementById('screen');
const status = document.getElementById('status');
const game = createGame(seed, 'classic');
window.__game = game;

function paint() {
  screen.innerHTML = renderScreen(game);
  const region = game.regions[game.regionIndex];
  status.textContent = game.screen === 'title'
    ? 'When the Mountain Calls. Press 1, 2 or 3 to begin.'
    : game.screen === 'over'
      ? (game.won ? 'Victory.' : 'The run ends.') + ` ${game.cause}`
      : `Region ${game.regionIndex + 1} of 9, ${region ? region.def.name : ''}. Turn ${game.turn}.`;
}

const handlers = {
  move(dx, dy) { movePlayer(game, dx, dy); paint(); },
  eat() { eatRation(game); paint(); },
  wait() { waitTurn(game); paint(); },
  help() { game.helpOpen = !game.helpOpen; paint(); },
  restart() {
    const freshSeed = Math.floor(Math.random() * 4294967296);
    const mode = game.modeName;
    const next = createGame(freshSeed, mode);
    for (const k of Object.keys(next)) game[k] = next[k];
    game.screen = 'play';
    paint();
  },
  mode(modeName) { startRun(game, modeName); paint(); },
  choose(n) { chooseEncounter(game, n); paint(); },
};

if (shot) {
  stageShot(shot, game);
  paint();
  window.__shotReady = true;
} else {
  paint();
  document.addEventListener('keydown', (event) => {
    if (handleKey(event, handlers, game)) event.preventDefault();
  });
  // Mouse: click a map tile to step toward it — one turn, like a keypress.
  screen.addEventListener('click', (event) => {
    if (game.screen !== 'play' || game.encounter) return;
    const rect = screen.getBoundingClientRect();
    const style = window.getComputedStyle(screen);
    const fontSize = Number.parseFloat(style.fontSize) || 15;
    const charW = fontSize * 0.6;
    const lineH = fontSize * 1.25;
    const col = Math.floor((event.clientX - rect.left) / charW);
    const row = Math.floor((event.clientY - rect.top) / lineH);
    // Map rows are screen lines 4..23 (header 0-3), columns 0..55.
    const tx = col;
    const ty = row - 4;
    if (tx < 0 || tx >= 56 || ty < 0 || ty >= 20) return;
    const dx = Math.sign(tx - game.player.x);
    const dy = Math.sign(ty - game.player.y);
    if (dx === 0 && dy === 0) return;
    if (Math.abs(tx - game.player.x) >= Math.abs(ty - game.player.y)) movePlayer(game, dx, 0);
    else movePlayer(game, 0, dy);
    paint();
  });
}
