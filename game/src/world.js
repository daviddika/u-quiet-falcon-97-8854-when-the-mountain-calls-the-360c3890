// The pass itself: nine generated regions, one @ adventurer, one turn per keypress.
// Every rule lives here; rendering only reads this state, and input only calls these
// functions, so the screenshot scenes drive the same code a player does.
import { MAP_W, MAP_H, REGIONS, GEAR, UPGRADES, QUESTS, QUEST_BOSS, ENEMIES, MODES, PLAYER_BASE, TILE } from './config.js';
import { createRandom, randInt, pick, shuffled } from './random.js';

const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];

function key(x, y) { return `${x},${y}`; }

/** Fresh run state for a seed and mode. The quest is picked from the seed alone. */
export function createGame(seed, modeName) {
  const rng = createRandom(seed);
  const questKeys = Object.keys(QUESTS);
  const questId = questKeys[Math.floor(rng() * questKeys.length)];
  const mode = MODES[modeName] || MODES.classic;
  const game = {
    seed, modeName, mode, questId, quest: QUESTS[questId],
    rng, turn: 0, regionIndex: 0, maxRegion: 0,
    player: {
      x: 2, y: 2, hp: PLAYER_BASE.hp, maxHp: PLAYER_BASE.maxHp,
      stamina: PLAYER_BASE.stamina, maxStamina: PLAYER_BASE.stamina,
      warmth: PLAYER_BASE.warmth, maxWarmth: PLAYER_BASE.warmth,
      attack: PLAYER_BASE.attack,
      rations: mode.rations, torches: mode.torches,
      gear: [], upgrades: [], relic: false,
    },
    regions: [], // generated lazily, one per index
    encounter: null, // { enemy, choice } while a tactical menu is open
    questDone: false, over: false, won: false, cause: '',
    visited: [0], log: [], changedNote: '',
    screen: 'title', // title | play | help | over
    helpOpen: false,
  };
  log(game, 'You shoulder your pack at the Pine Gate. The mountain calls.');
  log(game, `Quest: ${game.quest.name} — ${game.quest.clue}`);
  ensureRegion(game, 0);
  placePlayerAtEnter(game);
  return game;
}

export function log(game, msg) {
  game.log.push(msg);
  if (game.log.length > 40) game.log.shift();
}

/** Generate region `index` (or return the cached one). Rooms + corridors, then theme. */
export function ensureRegion(game, index) {
  if (game.regions[index]) return game.regions[index];
  const rng = game.rng;
  const def = REGIONS[index];
  const tiles = [];
  for (let y = 0; y < MAP_H; y += 1) {
    tiles.push(new Array(MAP_W).fill(TILE.WALL));
  }
  // Rooms: 7-9 rectangles, connected in order by L corridors.
  const rooms = [];
  const count = 7 + Math.floor(rng() * 3);
  for (let i = 0; i < count; i += 1) {
    const w = randInt(rng, 8, 14);
    const h = randInt(rng, 4, 7);
    const x = randInt(rng, 1, MAP_W - w - 2);
    const y = randInt(rng, 1, MAP_H - h - 2);
    rooms.push({ x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2) });
    for (let yy = y; yy < y + h; yy += 1) {
      for (let xx = x; xx < x + w; xx += 1) tiles[yy][xx] = TILE.FLOOR;
    }
  }
  for (let i = 1; i < rooms.length; i += 1) carveCorridor(tiles, rooms[i - 1], rooms[i]);
  // Theme scatter: pines, snow, scree, stream, ice.
  scatterTheme(tiles, def.theme, rng);
  // Chasm band across region 3: a river of air with two crossing stones.
  if (def.hazard === 'chasm') {
    const bandY = randInt(rng, 8, 11);
    for (let x = 1; x < MAP_W - 1; x += 1) {
      if (tiles[bandY][x] !== TILE.WALL) tiles[bandY][x] = TILE.CHASM;
    }
    const cross1 = randInt(rng, 6, 20);
    const cross2 = randInt(rng, 34, 50);
    tiles[bandY][cross1] = TILE.FLOOR;
    tiles[bandY][cross2] = TILE.FLOOR;
  }
  const region = {
    index, def, tiles, rooms,
    enter: { x: rooms[0].cx, y: rooms[0].cy },
    exit: { x: rooms[rooms.length - 1].cx, y: rooms[rooms.length - 1].cy },
    oldExit: null, newExit: null, changed: false, changeLabel: '',
    enemies: [], items: [], boss: null, object: null,
  };
  tiles[region.enter.y][region.enter.x] = TILE.ENTER;
  if (index < 8) tiles[region.exit.y][region.exit.x] = TILE.EXIT;
  // Gear for this region, if any, in a far room.
  if (def.gear) {
    const spot = farFloor(game, region, rng);
    region.items.push({ x: spot.x, y: spot.y, kind: 'gear', gear: def.gear, glyph: GEAR[def.gear].glyph, taken: false });
  }
  if (def.upgrade) {
    const spot = farFloor(game, region, rng);
    region.items.push({ x: spot.x, y: spot.y, kind: 'upgrade', upgrade: def.upgrade, glyph: '!', taken: false });
  }
  // Rations and torches scattered through the pass.
  const pickups = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < pickups; i += 1) {
    const spot = farFloor(game, region, rng);
    const kind = rng() < 0.6 ? 'ration' : 'torch';
    region.items.push({ x: spot.x, y: spot.y, kind, glyph: kind === 'ration' ? 'o' : 't', taken: false });
  }
  // Enemies: 3-5, more in the high regions.
  const foeCount = 3 + Math.floor(rng() * 2) + (index >= 5 ? 1 : 0);
  for (let i = 0; i < foeCount; i += 1) {
    const spot = farFloor(game, region, rng);
    region.enemies.push(makeEnemy(game, pick(rng, def.enemies), spot.x, spot.y));
  }
  // The quest's target: relic in the Vault, altar in the Hollow, boss in the Roost.
  if (index === game.quest.target) {
    if (game.questId === 'relic') {
      const spot = farFloor(game, region, rng);
      region.object = { x: spot.x, y: spot.y, kind: 'relic', glyph: '$' };
    } else if (game.questId === 'curse') {
      const spot = farFloor(game, region, rng);
      region.object = { x: spot.x, y: spot.y, kind: 'altar', glyph: TILE.ALTAR };
      tiles[spot.y][spot.x] = TILE.ALTAR;
    }
    const bossType = QUEST_BOSS[game.questId];
    const spot = farFloor(game, region, rng);
    region.boss = makeEnemy(game, bossType, spot.x, spot.y);
    region.enemies.push(region.boss);
  }
  game.regions[index] = region;
  return region;
}

function carveCorridor(tiles, a, b) {
  let x = a.cx;
  let y = a.cy;
  while (x !== b.cx) {
    tiles[y][x] = TILE.FLOOR;
    x += x < b.cx ? 1 : -1;
  }
  while (y !== b.cy) {
    tiles[y][x] = TILE.FLOOR;
    y += y < b.cy ? 1 : -1;
  }
  tiles[y][x] = TILE.FLOOR;
}

function scatterTheme(tiles, theme, rng) {
  const count = theme === 'pine' ? 26 : theme === 'mist' ? 14 : theme === 'ice' ? 22 : theme === 'vault' ? 10 : 12;
  for (let i = 0; i < count; i += 1) {
    const x = randInt(rng, 1, MAP_W - 2);
    const y = randInt(rng, 1, MAP_H - 2);
    if (tiles[y][x] !== TILE.FLOOR) continue;
    if (theme === 'pine') tiles[y][x] = TILE.PINE;
    else if (theme === 'mist') tiles[y][x] = TILE.STREAM;
    else if (theme === 'ice') tiles[y][x] = TILE.ICE;
    else if (theme === 'vault') tiles[y][x] = TILE.SNOW;
    else if (theme === 'scree') tiles[y][x] = TILE.TRAIL;
    else tiles[y][x] = TILE.SNOW;
  }
}

function farFloor(game, region, rng) {
  for (let tries = 0; tries < 200; tries += 1) {
    const x = randInt(rng, 1, MAP_W - 2);
    const y = randInt(rng, 1, MAP_H - 2);
    if (region.tiles[y][x] !== TILE.FLOOR) continue;
    if (Math.abs(x - region.enter.x) + Math.abs(y - region.enter.y) < 6) continue;
    if (region.enemies.some((e) => e.x === x && e.y === y)) continue;
    if (region.items.some((it) => it.x === x && it.y === y)) continue;
    return { x, y };
  }
  return { x: region.enter.x + 2, y: region.enter.y };
}

function makeEnemy(game, type, x, y) {
  const def = ENEMIES[type];
  return {
    type, name: def.name, glyph: def.glyph, x, y,
    hp: def.hp + game.mode.enemyHp, maxHp: def.hp + game.mode.enemyHp,
    attack: def.attack, calm: 0, fled: false,
  };
}

export function currentRegion(game) {
  return game.regions[game.regionIndex];
}

function placePlayerAtEnter(game) {
  const r = currentRegion(game);
  game.player.x = r.enter.x;
  game.player.y = r.enter.y;
}

function placePlayerAtExit(game) {
  const r = currentRegion(game);
  game.player.x = r.exit.x;
  game.player.y = r.exit.y;
}

function tileAt(game, x, y) {
  const r = currentRegion(game);
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return TILE.WALL;
  return r.tiles[y][x];
}

function enemyAt(game, x, y) {
  return currentRegion(game).enemies.find((e) => e.x === x && e.y === y && e.hp > 0 && !e.fled);
}

function itemAt(game, x, y) {
  return currentRegion(game).items.find((it) => it.x === x && it.y === y && !it.taken);
}

function hasGear(game, g) {
  return game.player.gear.includes(g);
}

/** Can the player step onto this tile? Gear gates the hazards. */
export function canEnter(game, x, y) {
  const t = tileAt(game, x, y);
  if (t === TILE.WALL || t === TILE.ROCKFALL || t === TILE.PINE) return { ok: false, why: 'solid rock blocks the way.' };
  if (t === TILE.CHASM && !hasGear(game, 'rope')) {
    return { ok: false, why: 'A black chasm. You need a ROPE to cross.' };
  }
  return { ok: true };
}

/** One turn: try to step (dx, dy). Bumping a foe opens the tactical choice instead. */
export function movePlayer(game, dx, dy) {
  if (game.over || game.encounter || game.screen !== 'play') return;
  const p = game.player;
  const nx = p.x + dx;
  const ny = p.y + dy;
  const foe = enemyAt(game, nx, ny);
  if (foe) {
    openEncounter(game, foe);
    return;
  }
  const check = canEnter(game, nx, ny);
  if (!check.ok) {
    log(game, check.why);
    return;
  }
  p.x = nx;
  p.y = ny;
  const t = tileAt(game, nx, ny);
  // Ice without crampons: you may slip to a neighbouring tile.
  if (t === TILE.ICE && !hasGear(game, 'crampons') && game.rng() < 0.5) {
    const slide = pick(game.rng, DIRS);
    const sx = nx + slide[0];
    const sy = ny + slide[1];
    if (canEnter(game, sx, sy).ok && !enemyAt(game, sx, sy)) {
      p.x = sx;
      p.y = sy;
      p.stamina = Math.max(0, p.stamina - 2);
      log(game, 'You slip on the ice! (Crampons would hold you.)');
    }
  }
  // Pick up what lies here.
  const item = itemAt(game, nx, ny);
  if (item) takeItem(game, item);
  const obj = currentRegion(game).object;
  if (obj && obj.x === nx && obj.y === ny) useObject(game, obj);
  // Region travel.
  if (t === TILE.EXIT && game.regionIndex < 8) {
    travelTo(game, game.regionIndex + 1, 'forward');
    return;
  }
  if (t === TILE.ENTER && game.regionIndex > 0) {
    travelTo(game, game.regionIndex - 1, 'back');
    return;
  }
  // Quest end: back at the Pine Gate with the deed done.
  if (t === TILE.ENTER && game.regionIndex === 0 && game.questDone) {
    endRun(game, true, 'You carried the deed home to the Pine Gate.');
    return;
  }
  endTurn(game);
}

/** Travel between regions; backtracking through a changed pass is the return journey. */
export function travelTo(game, next, dir) {
  game.regionIndex = next;
  game.maxRegion = Math.max(game.maxRegion, next);
  ensureRegion(game, next);
  if (dir === 'forward') placePlayerAtEnter(game);
  else placePlayerAtExit(game);
  const region = currentRegion(game);
  if (!game.visited.includes(next)) game.visited.push(next);
  log(game, `— ${REGIONS[next].name} (region ${next + 1} of 9) — ${REGIONS[next].flavor}`);
  if (dir === 'back' && game.questDone && !region.changed) applyReturnChange(game, region);
  else if (dir === 'back' && region.changed) {
    log(game, 'The pass here is still changed: rockfall where the old trail ran.');
  }
  endTurn(game);
}

/**
 * The return journey: the pass has changed. The old exit is sealed by rockfall, a new
 * goat-path exit opens elsewhere, and the foes have regrouped. Labelled on screen.
 */
function applyReturnChange(game, region) {
  region.changed = true;
  const old = { x: region.exit.x, y: region.exit.y };
  region.oldExit = old;
  region.tiles[old.y][old.x] = TILE.ROCKFALL;
  // New exit: a far floor tile, marked as the goat-path.
  const spot = farFloor(game, region, game.rng);
  region.newExit = spot;
  region.tiles[spot.y][spot.x] = TILE.EXIT;
  region.exit = spot;
  region.changeLabel = 'PASS CHANGED: rockfall seals the old trail — a goat-path opens elsewhere';
  // Foes regroup: two more arrive.
  for (let i = 0; i < 2; i += 1) {
    const at = farFloor(game, region, game.rng);
    region.enemies.push(makeEnemy(game, pick(game.rng, region.def.enemies), at.x, at.y));
  }
  game.changedNote = `${REGIONS[region.index].name}: the pass has CHANGED — old trail sealed, new goat-path open, foes regrouped.`;
  log(game, `THE PASS HAS CHANGED in ${REGIONS[region.index].name}: rockfall seals the old trail; a goat-path opens; foes regroup.`);
}

function takeItem(game, item) {
  item.taken = true;
  const p = game.player;
  if (item.kind === 'gear') {
    p.gear.push(item.gear);
    log(game, `You found the ${GEAR[item.gear].name}! It ${GEAR[item.gear].desc}.`);
  } else if (item.kind === 'upgrade') {
    const up = UPGRADES[item.upgrade];
    p.upgrades.push(item.upgrade);
    if (item.upgrade === 'sword') p.attack += 3;
    if (item.upgrade === 'cloak') { p.maxWarmth += 30; p.warmth += 30; }
    if (item.upgrade === 'boots') { p.maxStamina += 30; p.stamina += 30; }
    log(game, `You found the ${up.name} (${up.desc}).`);
  } else if (item.kind === 'ration') {
    p.rations += 1;
    log(game, 'You pocket a ration. (Press E to eat one.)');
  } else if (item.kind === 'torch') {
    p.torches += 1;
    log(game, 'You pocket a torch.');
  }
}

function useObject(game, obj) {
  const p = game.player;
  if (obj.kind === 'relic') {
    p.relic = true;
    currentRegion(game).object = null;
    game.questDone = true;
    log(game, 'You lift the Sun-King\'s relic from the dust. QUEST DONE — now descend to the Pine Gate!');
  } else if (obj.kind === 'altar') {
    if (!hasGear(game, 'ward')) {
      p.hp -= 6;
      log(game, 'The altar burns cold without a ward-charm! (-6 HP) Bring the ward-charm.');
      if (p.hp <= 0) endRun(game, false, 'The curse drank your warmth at the Hollow Altar.');
    } else {
      currentRegion(game).object = null;
      game.questDone = true;
      log(game, 'You raise the ward-charm. The curse shatters like ice. QUEST DONE — now descend!');
    }
  }
}

/** Open the tactical menu when the player bumps into a foe. */
export function openEncounter(game, enemy) {
  game.encounter = { enemy, note: `${enemy.name} blocks the trail — ${ENEMIES[enemy.type].desc}.` };
  log(game, `${enemy.name} blocks the trail! Choose: fight, lure, sneak, torch, or step back.`);
}

/** Resolve one menu choice (1-5). Every choice has a visible cost and consequence. */
export function chooseEncounter(game, n) {
  const enc = game.encounter;
  if (!enc) return;
  const p = game.player;
  const e = enc.enemy;
  if (n === 1) {
    // Fight: strike, then the foe answers if it still stands. The Beast cannot be
    // wounded at all without a ward-charm — the clue says so, and the gate is real.
    let dmg = p.attack + Math.floor(game.rng() * 3);
    if (e.type === 'beast' && !hasGear(game, 'ward')) {
      dmg = 0;
      log(game, 'Your blade passes through shadow — no ward-charm, no wound.');
    }
    e.hp -= dmg;
    if (dmg > 0) log(game, `You strike the ${e.name} for ${dmg}.`);
    if (e.hp <= 0) {
      log(game, `The ${e.name} falls.`);
      game.encounter = null;
      if (e === currentRegion(game).boss) bossSlain(game, e);
      endTurn(game);
      return;
    }
    foeHits(game, e);
    game.encounter = null;
  } else if (n === 2) {
    // Lure: spend a ration; only hungry foes follow it.
    if (p.rations < 1) { log(game, 'No rations to lure with.'); return; }
    if (!ENEMIES[e.type].lure) {
      log(game, `The ${e.name} is too clever (or too cold) to be lured.`);
      return;
    }
    p.rations -= 1;
    e.calm = 4;
    e.x = Math.max(1, Math.min(MAP_W - 2, e.x + (e.x >= p.x ? 4 : -4)));
    log(game, `You toss a ration aside. The ${e.name} wanders off after it.`);
    game.encounter = null;
  } else if (n === 3) {
    // Sneak: stamina for a chance to slip past.
    if (p.stamina < 10) { log(game, 'Too weary to sneak (needs 10 stamina).'); return; }
    p.stamina -= 10;
    if (game.rng() < 0.65) {
      e.calm = 3;
      log(game, 'You slip past, quiet as snowfall. The foe does not stir.');
      game.encounter = null;
    } else {
      log(game, `A stone turns underfoot — the ${e.name} spots you!`);
      foeHits(game, e);
      game.encounter = null;
    }
  } else if (n === 4) {
    // Torch: light and flame drive some foes off.
    if (p.torches < 1) { log(game, 'No torches left.'); return; }
    if (!ENEMIES[e.type].torch) {
      log(game, `The ${e.name} is unimpressed by fire.`);
      return;
    }
    p.torches -= 1;
    e.fled = true;
    log(game, `You thrust the torch forward — the ${e.name} flees into the dark!`);
    game.encounter = null;
  } else if (n === 5) {
    // Step back: no blow struck, but the foe gets a free step.
    log(game, 'You step back. The foe presses forward.');
    game.encounter = null;
    stepEnemyToward(game, e);
  }
  if (!game.over) endTurn(game);
}

function foeHits(game, e) {
  const p = game.player;
  let atk = e.attack;
  if (e.type === 'beast' && hasGear(game, 'ward')) atk -= 2;
  p.hp -= atk;
  log(game, `The ${e.name} hits you for ${atk}. (HP ${Math.max(0, p.hp)}/${p.maxHp})`);
  if (p.hp <= 0) endRun(game, false, `Slain by ${e.name} in ${REGIONS[game.regionIndex].name}.`);
}

function bossSlain(game, boss) {
  if (game.questId === 'beast' && boss.type === 'beast') {
    game.questDone = true;
    log(game, 'The Beast breaks and flees down the mountain! QUEST DONE — now descend to the Pine Gate!');
  } else if (game.questId === 'relic' && boss.type === 'guardian') {
    log(game, 'The Vault Guardian crumbles. The relic lies unguarded.');
  } else if (game.questId === 'curse' && boss.type === 'curselord') {
    log(game, 'The Curse-Lord dissolves. The altar stands open.');
  }
}

/** Eat a ration: restores stamina and a little warmth. */
export function eatRation(game) {
  const p = game.player;
  if (game.over || game.encounter || game.screen !== 'play') return;
  if (p.rations < 1) { log(game, 'No rations left. Search the pass.'); return; }
  p.rations -= 1;
  p.stamina = Math.min(p.maxStamina, p.stamina + 25);
  p.warmth = Math.min(p.maxWarmth, p.warmth + 10);
  log(game, 'You eat a ration. Stamina +25, warmth +10.');
  endTurn(game);
}

/** Wait a turn (rest): small stamina back, time still passes. */
export function waitTurn(game) {
  if (game.over || game.encounter || game.screen !== 'play') return;
  game.player.stamina = Math.min(game.player.maxStamina, game.player.stamina + 4);
  log(game, 'You catch your breath. (+4 stamina)');
  endTurn(game);
}

/** After the player's action: foes move, hunger and cold bite, turns count. */
function endTurn(game) {
  if (game.over) return;
  game.turn += 1;
  const p = game.player;
  // Hunger: every 5 turns.
  if (game.turn % 5 === 0) {
    p.stamina = Math.max(0, p.stamina - 2);
    if (p.stamina === 0) {
      p.hp -= 1;
      log(game, 'Starving! You press on, weaker. (-1 HP)');
    }
  }
  // Cold: high regions bite, harder in Storm mode.
  if (game.regionIndex >= 5 && game.turn % 4 === 0) {
    const bite = 3 * game.mode.cold;
    p.warmth = Math.max(0, p.warmth - bite);
    if (p.warmth === 0) {
      p.hp -= 1;
      log(game, 'The cold bites deep! (-1 HP) Find warmth or descend.');
    }
  }
  moveEnemies(game);
  if (p.hp <= 0 && !game.over) endRun(game, false, 'The mountain took you.');
}

function stepEnemyToward(game, e) {
  const p = game.player;
  const dx = Math.sign(p.x - e.x);
  const dy = Math.sign(p.y - e.y);
  const options = shuffled(game.rng, [[dx, 0], [0, dy]]);
  for (const [sx, sy] of options) {
    const nx = e.x + sx;
    const ny = e.y + sy;
    if (nx === p.x && ny === p.y) { foeHits(game, e); return; }
    if (canEnter(game, nx, ny).ok && !enemyAt(game, nx, ny) && tileAt(game, nx, ny) !== TILE.CHASM) {
      e.x = nx;
      e.y = ny;
      return;
    }
  }
}

function moveEnemies(game) {
  const p = game.player;
  for (const e of currentRegion(game).enemies) {
    if (e.hp <= 0 || e.fled) continue;
    if (e.calm > 0) { e.calm -= 1; continue; }
    const dist = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
    const boss = e === currentRegion(game).boss;
    const range = boss ? 8 : 6;
    if (dist <= range) {
      stepEnemyToward(game, e);
      if (game.over) return;
    } else if (game.rng() < 0.4) {
      const [sx, sy] = pick(game.rng, DIRS);
      const nx = e.x + sx;
      const ny = e.y + sy;
      if (canEnter(game, nx, ny).ok && !enemyAt(game, nx, ny) && !(nx === p.x && ny === p.y)) {
        e.x = nx;
        e.y = ny;
      }
    }
  }
}

export function endRun(game, won, cause) {
  game.over = true;
  game.won = won;
  game.cause = cause;
  game.screen = 'over';
  log(game, won ? 'VICTORY — the mountain lets you go.' : `THE RUN ENDS — ${cause}`);
}

export function startRun(game, modeName) {
  const fresh = createGame(game.seed, modeName);
  // Keep the same object identity for the renderer: copy fresh state over.
  for (const k of Object.keys(fresh)) game[k] = fresh[k];
  game.screen = 'play';
}
