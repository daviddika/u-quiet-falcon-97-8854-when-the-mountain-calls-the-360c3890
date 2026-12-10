// Playability self-test (node, no browser): drives the real game code through a full
// run — movement, turns, encounters, gear pickup, quest, return change, death and
// victory — and renders every screen to HTML to prove nothing throws.
import { createGame, movePlayer, eatRation, waitTurn, chooseEncounter, startRun, ensureRegion, travelTo, endRun } from './game/src/world.js';
import { renderScreen } from './game/src/render.js';

let failures = 0;
function check(name, cond) {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
  if (!cond) failures += 1;
}

const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];

// --- 1. Fresh run, seed 1 ---
const game = createGame(1, 'classic');
startRun(game, 'classic');
check('seed 1 quest is one of the three', ['relic', 'curse', 'beast'].includes(game.questId));
check('quest target region set', game.quest.target >= 0 && game.quest.target <= 8);
check('title screen renders', renderScreen(game).includes('WHEN THE MOUNTAIN CALLS'));
check('panel names seed/region/quest/clue/gear', (() => {
  const html = renderScreen(game);
  return html.includes('SEED 1') && html.includes('REGION 1/9') && html.includes('QUEST:') && html.includes('CLUE:') && html.includes('GEAR:');
})());

// --- 2. Movement + turns advance ---
const startX = game.player.x;
const startY = game.player.y;
let moved = false;
for (let i = 0; i < 200 && !moved; i += 1) {
  const [dx, dy] = DIRS[i % 4];
  movePlayer(game, dx, dy);
  if (game.player.x !== startX || game.player.y !== startY) moved = true;
  if (game.encounter) { chooseEncounter(game, 1); }
}
check('@ moves on keypress', moved);
check('turns advance', game.turn > 0);
check('play screen renders with map + panel', renderScreen(game).includes('@'));

// --- 3. Encounter menu opens and resolves ---
const g2 = createGame(7, 'classic');
startRun(g2, 'classic');
const region0 = ensureRegion(g2, 0);
const foe = region0.enemies[0];
for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
  const nx = foe.x + dx;
  const ny = foe.y + dy;
  if (region0.tiles[ny] && region0.tiles[ny][nx] === '.') { g2.player.x = nx; g2.player.y = ny; break; }
}
movePlayer(g2, Math.sign(foe.x - g2.player.x), Math.sign(foe.y - g2.player.y)); // bump the foe
check('bump opens encounter menu', g2.encounter !== null);
check('encounter menu renders 5 choices', renderScreen(g2).includes('[1] FIGHT') && renderScreen(g2).includes('[5] STEP BACK'));
const foeHp = foe.hp;
chooseEncounter(g2, 1);
check('fight resolves (foe damaged or dead, menu closed)', g2.encounter === null && foe.hp < foeHp);

// --- 4. Gear gating: chasm without rope blocks, with rope passes ---
const g3 = createGame(3, 'classic');
startRun(g3, 'classic');
ensureRegion(g3, 2);
const r3 = g3.regions[2];
let chasmTile = null;
for (let y = 0; y < 20 && !chasmTile; y += 1) {
  for (let x = 0; x < 56 && !chasmTile; x += 1) {
    if (r3.tiles[y][x] === '≈') chasmTile = { x, y };
  }
}
check('region 3 has a chasm', chasmTile !== null);
if (chasmTile) {
  g3.regionIndex = 2;
  g3.player.x = chasmTile.x;
  g3.player.y = chasmTile.y - 1;
  if (r3.tiles[chasmTile.y - 1][chasmTile.x] === '#') g3.player.y = chasmTile.y + 1;
  const before = { x: g3.player.x, y: g3.player.y };
  movePlayer(g3, 0, g3.player.y < chasmTile.y ? 1 : -1);
  check('chasm blocks without rope', g3.player.x === before.x && g3.player.y === before.y);
  g3.player.gear.push('rope');
  movePlayer(g3, 0, g3.player.y < chasmTile.y ? 1 : -1);
  check('rope lets you cross the chasm', g3.player.x === chasmTile.x && g3.player.y === chasmTile.y);
}

// --- 5. Quest completion + return change + victory ---
const g4 = createGame(1, 'classic');
startRun(g4, 'classic');
const target = g4.quest.target;
ensureRegion(g4, target);
g4.regionIndex = target;
g4.maxRegion = target;
g4.visited = [0, 1, 2, 3, 4, 5, 6, 7, 8].slice(0, target + 1);
const rg = g4.regions[target];
if (g4.questId === 'relic') {
  const obj = rg.object;
  g4.player.x = obj.x; g4.player.y = obj.y - 1;
  if (rg.tiles[obj.y - 1][obj.x] === '#') g4.player.y = obj.y + 1;
  movePlayer(g4, 0, g4.player.y < obj.y ? 1 : -1);
  check('relic quest completes on pickup', g4.questDone === true);
} else if (g4.questId === 'curse') {
  g4.player.gear.push('ward');
  const obj = rg.object;
  g4.player.x = obj.x; g4.player.y = obj.y - 1;
  if (rg.tiles[obj.y - 1][obj.x] === '#') g4.player.y = obj.y + 1;
  movePlayer(g4, 0, g4.player.y < obj.y ? 1 : -1);
  check('curse quest completes at altar with ward', g4.questDone === true);
} else {
  const boss = rg.boss;
  g4.player.gear.push('ward');
  g4.player.attack = 30;
  g4.player.x = boss.x + 1; g4.player.y = boss.y;
  movePlayer(g4, -1, 0);
  chooseEncounter(g4, 1);
  chooseEncounter(g4, 1);
  check('beast quest completes when boss falls', g4.questDone === true);
}
// Return journey: travel back one region, the pass must change.
const backTo = target - 1;
travelTo(g4, backTo, 'back');
check('return journey changes the pass', g4.regions[backTo].changed === true);
check('change labelled on screen', renderScreen(g4).includes('PASS CHANGED'));
// Walk home to region 0 and step on the entrance: victory.
g4.regionIndex = 0;
ensureRegion(g4, 0);
const r0 = g4.regions[0];
g4.player.x = r0.enter.x; g4.player.y = r0.enter.y - 1;
if (r0.tiles[r0.enter.y - 1][r0.enter.x] === '#') g4.player.y = r0.enter.y + 1;
movePlayer(g4, 0, g4.player.y < r0.enter.y ? 1 : -1);
check('returning home with quest done wins', g4.over === true && g4.won === true);
check('victory screen renders outcome', renderScreen(g4).includes('VICTORY') && renderScreen(g4).includes('Turns:'));

// --- 6. Death ends the run ---
const g5 = createGame(5, 'classic');
startRun(g5, 'classic');
g5.player.hp = 1;
const foe5 = g5.regions[0].enemies[0];
g5.player.x = foe5.x + 1; g5.player.y = foe5.y;
movePlayer(g5, -1, 0);
chooseEncounter(g5, 1);
check('lethal fight ends the run', g5.over === true && g5.won === false);
check('death screen renders cause + stats', renderScreen(g5).includes('THE RUN ENDS') && renderScreen(g5).includes('Turns:'));
check('credits line on every screen', renderScreen(g5).includes('original ASCII'));

// --- 7. Eating and waiting are turns too ---
const g6 = createGame(9, 'classic');
startRun(g6, 'classic');
const t0 = g6.turn;
eatRation(g6);
check('eating a ration advances a turn', g6.turn === t0 + 1);
waitTurn(g6);
check('waiting advances a turn', g6.turn === t0 + 2);

console.log(failures === 0 ? 'ALL PLAYABILITY CHECKS PASSED' : `${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
