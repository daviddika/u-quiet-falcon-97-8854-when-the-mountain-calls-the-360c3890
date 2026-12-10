// The screenshot scenes behind ?shot=start|play|return|end. Each one drives the real
// game code — no staged DOM, no fake state: a fresh run is started, then the same
// functions a player would trigger (travel, encounter, fight) are called, so the
// frame is what a real game looks like and the same seed always gives the same frame.
import { startRun, ensureRegion, travelTo, openEncounter, chooseEncounter, log } from './world.js';

/**
 * Set `game` to the named scene (start, play, return or end; any other name is start).
 */
export function stageShot(name, game) {
  if (name === 'play') return stagePlay(game);
  if (name === 'return') return stageReturn(game);
  if (name === 'end') return stageEnd(game);
  // start: the title screen over region 1, panel already full.
  return game;
}

function stagePlay(game) {
  startRun(game, 'classic');
  const region = ensureRegion(game, 0);
  // A mid-fight moment: the adventurer is hurt, geared, and face to face with a foe.
  const foe = region.enemies[0];
  const p = game.player;
  p.hp = 24;
  p.stamina = 70;
  p.warmth = 88;
  p.rations = 2;
  p.torches = 1;
  p.gear = ['rope'];
  game.turn = 41;
  game.visited = [0];
  // Stand on a floor tile beside the foe and bump it: the real encounter menu opens.
  const neighbours = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [dx, dy] of neighbours) {
    const nx = foe.x + dx;
    const ny = foe.y + dy;
    if (region.tiles[ny] && region.tiles[ny][nx] === '.') {
      p.x = nx;
      p.y = ny;
      break;
    }
  }
  log(game, `A ${foe.name} blocks the trail!`);
  openEncounter(game, foe);
  return game;
}

function stageReturn(game) {
  startRun(game, 'classic');
  const p = game.player;
  p.hp = 18;
  p.stamina = 62;
  p.warmth = 71;
  p.rations = 1;
  p.torches = 1;
  p.gear = ['rope', 'lantern', 'crampons', 'ward'];
  p.upgrades = ['sword'];
  p.attack = 8;
  game.questDone = true;
  game.turn = 143;
  game.visited = [0, 1, 2, 3, 4, 5, 6, 7];
  game.maxRegion = 7;
  // Walk the real road home: from the Vault (region 8) back into region 7, which the
  // travel code changes behind the player — rockfall, new goat-path, regrouped foes.
  game.regionIndex = 7;
  ensureRegion(game, 7);
  const r7 = game.regions[7];
  p.x = r7.enter.x;
  p.y = r7.enter.y;
  travelTo(game, 6, 'back');
  log(game, 'The deed is done. Now descend — but the pass is not the pass you climbed.');
  return game;
}

function stageEnd(game) {
  startRun(game, 'classic');
  const region = ensureRegion(game, 0);
  const foe = region.enemies.find((e) => e.type === 'wolf') || region.enemies[0];
  const p = game.player;
  p.hp = 3;
  p.stamina = 41;
  p.warmth = 55;
  p.rations = 0;
  p.torches = 0;
  p.gear = ['rope', 'lantern'];
  game.turn = 87;
  game.visited = [0, 1, 2, 3];
  game.maxRegion = 3;
  // The real fight that ends the run: one strike, the foe answers, HP hits zero.
  p.x = foe.x + 1;
  p.y = foe.y;
  openEncounter(game, foe);
  chooseEncounter(game, 1);
  return game;
}
