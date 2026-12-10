// Paints the whole game into one monospace <pre>: the map on the left, a panel naming
// the seed, the region, the quest, the clue and the gear on the right, the message log
// and the credits line below. Screens (title, encounter choice, help, run end) are
// boxes drawn over the map area, so the panel stays visible in every screenshot.
import { MAP_W, MAP_H, SCREEN_W, REGIONS, GEAR, UPGRADES, PALETTE, CREDITS, MODES, TILE } from './config.js';

const PANEL_W = 38;
const MAP_COLS = MAP_W + 2; // map + two spaces before the panel

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function span(cls, text) {
  return `<span class="${cls}">${esc(text)}</span>`;
}

function bar(current, max, width) {
  const filled = Math.max(0, Math.min(width, Math.round((current / max) * width)));
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}

function wrap(text, width) {
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > width) {
      lines.push(line.trim());
      line = w;
    } else line += ' ' + w;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

function pad(s, width) {
  const str = String(s);
  return str.length >= width ? str.slice(0, width) : str + ' '.repeat(width - str.length);
}

// Colour class for one map tile (or item / foe / player standing on it).
function tileClass(game, region, x, y, ch) {
  const p = game.player;
  if (p.x === x && p.y === y) return 'c-player';
  const foe = region.enemies.find((e) => e.x === x && e.y === y && e.hp > 0 && !e.fled);
  if (foe) return foe === region.boss ? 'c-boss' : 'c-enemy';
  const item = region.items.find((it) => it.x === x && it.y === y && !it.taken);
  if (item) return 'c-gear';
  const obj = region.object;
  if (obj && obj.x === x && obj.y === y) return 'c-quest';
  if (ch === TILE.WALL) return 'c-wall';
  if (ch === TILE.ROCKFALL) return 'c-bad';
  if (ch === TILE.PINE) return 'c-pine';
  if (ch === TILE.STREAM) return 'c-stream';
  if (ch === TILE.CHASM) return 'c-chasm';
  if (ch === TILE.ICE) return 'c-ice';
  if (ch === TILE.SNOW) return 'c-snow';
  if (ch === TILE.EXIT || ch === TILE.ENTER) return 'c-exit';
  if (ch === TILE.ALTAR) return 'c-quest';
  return 'c-floor';
}

// One map row as coloured spans. In the dark shrine without a lantern, only the
// ground near the adventurer is visible at all.
function mapRow(game, region, y) {
  const p = game.player;
  const dark = region.def.hazard === 'dark' && !game.player.gear.includes('lantern');
  let out = '';
  for (let x = 0; x < MAP_W; x += 1) {
    let ch = region.tiles[y][x];
    const foe = region.enemies.find((e) => e.x === x && e.y === y && e.hp > 0 && !e.fled);
    const item = region.items.find((it) => it.x === x && it.y === y && !it.taken);
    const obj = region.object;
    if (p.x === x && p.y === y) ch = '@';
    else if (foe) ch = foe.glyph;
    else if (item) ch = item.glyph;
    else if (obj && obj.x === x && obj.y === y) ch = obj.glyph;
    if (dark && Math.abs(x - p.x) + Math.abs(y - p.y) > 3 && !(p.x === x && p.y === y)) {
      out += ' ';
      continue;
    }
    out += span(tileClass(game, region, x, y, ch), ch);
  }
  return out;
}

// The right-hand panel: seed, region, quest, clue, gear, vitals, inventory.
function panelLines(game) {
  const p = game.player;
  const region = game.regions[game.regionIndex];
  const lines = [];
  lines.push(`SEED ${game.seed}   MODE ${game.mode.name.toUpperCase()}`);
  lines.push(`REGION ${game.regionIndex + 1}/9  ${REGIONS[game.regionIndex].name.toUpperCase()}`);
  if (region && region.changed) lines.push('PASS: CHANGED — see map + log');
  lines.push(`QUEST: ${game.quest.name}`);
  lines.push(game.questDone ? 'STATUS: DONE — descend to Pine Gate!' : 'STATUS: not yet done');
  lines.push('CLUE:');
  for (const l of wrap(game.quest.clue, PANEL_W - 2)) lines.push('  ' + l);
  lines.push('');
  const gear = p.gear.length ? p.gear.map((g) => GEAR[g].name).join(', ') : 'none yet';
  for (const l of wrap('GEAR: ' + gear, PANEL_W)) lines.push(l);
  const ups = p.upgrades.length ? p.upgrades.map((u) => UPGRADES[u].name).join(', ') : 'none';
  for (const l of wrap('UPGRADES: ' + ups, PANEL_W)) lines.push(l);
  if (p.relic) lines.push('CARRYING: the Sun-King\'s relic');
  lines.push('');
  lines.push(`HP      ${Math.max(0, p.hp)}/${p.maxHp} ${bar(Math.max(0, p.hp), p.maxHp, 12)}`);
  lines.push(`STAMINA ${p.stamina}/${p.maxStamina} ${bar(p.stamina, p.maxStamina, 12)}`);
  lines.push(`WARMTH  ${p.warmth}/${p.maxWarmth} ${bar(p.warmth, p.maxWarmth, 12)}`);
  lines.push(`ATTACK ${p.attack}   RATIONS ${p.rations}   TORCHES ${p.torches}`);
  lines.push('');
  lines.push(`TURN ${game.turn}   VISITED ${game.visited.length}/9 REGIONS`);
  const near = region ? region.enemies.filter((e) => e.hp > 0 && !e.fled && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= 6) : [];
  if (near.length) {
    lines.push('NEARBY:');
    for (const e of near.slice(0, 3)) lines.push(`  ${e.glyph} ${e.name} — HP ${e.hp}/${e.maxHp}`);
  }
  if (region && region.def.hazard === 'dark' && !p.gear.includes('lantern')) lines.push('DARK: find a Lantern to see.');
  if (region && region.def.hazard === 'chasm' && !p.gear.includes('rope')) lines.push('CHASM: a Rope crosses it.');
  if (region && region.def.hazard === 'ice' && !p.gear.includes('crampons')) lines.push('ICE: Crampons would grip.');
  return lines.map((l) => pad(l, PANEL_W));
}

// A centred ASCII box drawn over the map area (56 wide). `rows` are raw HTML lines;
// padding is measured on visible characters only, so span tags are never sliced.
function box(title, rows, footer) {
  const inner = 54;
  const vis = (s) => s.replace(/<[^>]*>/g, '').length;
  const padVis = (s, width) => {
    const n = vis(s);
    return n >= width ? s : s + ' '.repeat(width - n);
  };
  // Cut a row to `width` visible characters; span-wrapped rows are cut inside the tag.
  const truncVis = (s, width) => {
    if (vis(s) <= width) return s;
    const m = s.match(/^(<span[^>]*>)(.*)(<\/span>)$/);
    if (m) return m[1] + m[2].slice(0, width) + m[3];
    return s.slice(0, width);
  };
  const out = [];
  out.push(span('c-wall', '┌' + '─'.repeat(inner) + '┐'));
  out.push(span('c-gold', '│ ' + padVis(truncVis(title, inner - 2), inner - 2) + ' │'));
  out.push(span('c-wall', '├' + '─'.repeat(inner) + '┤'));
  for (const r of rows) out.push('│ ' + padVis(truncVis(r, inner - 2), inner - 2) + ' │');
  if (footer) {
    out.push(span('c-wall', '├' + '─'.repeat(inner) + '┤'));
    out.push('│ ' + padVis(truncVis(footer, inner - 2), inner - 2) + ' │');
  }
  out.push(span('c-wall', '└' + '─'.repeat(inner) + '┘'));
  return out;
}

function titleRows(game) {
  const rows = [];
  rows.push(span('c-snow', '           /\\        /\\        /\\'));
  rows.push(span('c-snow', '          /  \\      /  \\  /\\  /  \\'));
  rows.push(span('c-wall', '         /    \\    /    \\/  \\/    \\'));
  rows.push(span('c-pine', '        /  T   \\  /  T      T  T   \\'));
  rows.push(span('c-gold', '   WHEN THE MOUNTAIN CALLS'));
  rows.push(`   Seed ${game.seed} — quest: ${game.quest.name}`);
  rows.push('   CHOOSE YOUR CLIMB:');
  rows.push('   [1] Classic — the pass as the mountain made it');
  rows.push('   [2] Hard    — fewer rations, tougher foes');
  rows.push('   [3] Storm   — the cold bites twice as hard');
  rows.push('   Arrows / WASD move, one turn per step.');
  rows.push('   Bump a foe to choose: fight, lure, sneak,');
  rows.push(span('c-dim', '   Art: original ASCII — no third-party assets'));
  return rows;
}

function encounterRows(game) {
  const enc = game.encounter;
  const e = enc.enemy;
  const p = game.player;
  const rows = [];
  rows.push('');
  rows.push(span('c-enemy', `   ${e.glyph} ${e.name.toUpperCase()} — HP ${e.hp}/${e.maxHp} — attacks for ${e.attack}`));
  rows.push(`   ${enc.note}`);
  rows.push('');
  rows.push(`   You: HP ${p.hp}/${p.maxHp}  STAMINA ${p.stamina}  ATK ${p.attack}`);
  rows.push(`   Rations ${p.rations}   Torches ${p.torches}`);
  rows.push('');
  rows.push('   CHOOSE — a real choice, with a cost:');
  rows.push('   [1] FIGHT  — strike now; it answers if it stands.');
  rows.push(`   [2] LURE   — spend 1 ration (${e.type === 'rockrat' || e.type === 'goat' || e.type === 'wolf' ? 'it follows the food' : 'it will not follow food'}).`);
  rows.push('   [3] SNEAK  — spend 10 stamina, 65% to slip past.');
  rows.push(`   [4] TORCH  — spend 1 torch (${e.type === 'goat' || e.type === 'wolf' || e.type === 'wraith' ? 'it flees the flame' : 'it ignores the flame'}).`);
  rows.push('   [5] STEP BACK — no blow, but it gets a free step.');
  rows.push('');
  rows.push(span('c-dim', '   Press 1-5, or click a line.'));
  return rows;
}

function helpRows() {
  return [
    '   LEGEND',
    '   @ you    # rock    T pine    ~ stream    * snow',
    '   ≈ chasm (needs Rope)   i ice (needs Crampons)',
    '   > pass onward    < way back    X rockfall',
    '   $ relic    A altar    o ration    t torch',
    '   R rope  L lantern  C crampons  W ward-charm  ! upg.',
    '   r rockrat  g goat  w wolf  b bandit  s wraith  B boss',
    '',
    '   THE PASS: nine regions, one quest per seed.',
    '   Gear opens dangers: rope/chasm, lantern/dark,',
    '   crampons/ice, ward-charm/beast & curse.',
    '   Finish the quest, then walk home — the pass',
    '   CHANGES behind you on the way back.',
    '   Cold and hunger bite. Eat (E).',
  ];
}

function overRows(game) {
  const rows = [];
  rows.push('');
  if (game.won) rows.push(span('c-good', '   ★ VICTORY — THE MOUNTAIN LETS YOU GO ★'));
  else rows.push(span('c-bad', '   ✕ THE RUN ENDS ✕'));
  rows.push('');
  rows.push(`   ${game.cause}`);
  rows.push('');
  rows.push(`   Quest: ${game.quest.name} — ${game.questDone ? 'COMPLETED' : 'not completed'}`);
  rows.push(`   Turns: ${game.turn}    Regions visited: ${game.visited.length}/9`);
  rows.push(`   Regions: ${game.visited.map((i) => REGIONS[i].name).join(', ').slice(0, 40)}`);
  rows.push(`   Gear found: ${game.player.gear.length ? game.player.gear.map((g) => GEAR[g].name).join(', ') : 'none'}`);
  rows.push(`   Seed: ${game.seed}   Mode: ${game.mode.name}`);
  rows.push('');
  rows.push(span('c-dim', '   Press R to climb again with a new seed.'));
  return rows;
}

/** Full screen HTML for the current game state. */
export function renderScreen(game) {
  const region = game.regions[game.regionIndex];
  const lines = [];
  // Header.
  lines.push(span('c-gold', pad('WHEN THE MOUNTAIN CALLS — an ASCII roguelike', 60)) + span('c-dim', pad(`seed ${game.seed}  ${game.mode.name}`, SCREEN_W - 60)));
  lines.push(span('c-dim', '─'.repeat(SCREEN_W)));
  // Region banner: quest + change label where they cannot be missed.
  const banner = `REGION ${game.regionIndex + 1}/9 — ${REGIONS[game.regionIndex].name}  ·  QUEST: ${game.quest.name}${game.questDone ? ' (DONE — descend!)' : ''}`;
  lines.push(span('c-quest', pad(banner, SCREEN_W)));
  if (region && region.changed) {
    lines.push(span('c-bad', pad('⚠ ' + region.changeLabel, SCREEN_W)));
  } else if (game.changedNote) {
    lines.push(span('c-dim', pad(game.changedNote, SCREEN_W)));
  } else {
    lines.push(span('c-dim', pad(REGIONS[game.regionIndex].flavor, SCREEN_W)));
  }
  // Map + panel, row by row.
  const panel = panelLines(game);
  let mapLines;
  if (game.screen === 'title') mapLines = box('THE MOUNTAIN CALLS', titleRows(game), 'Press 1, 2 or 3 to begin your climb');
  else if (game.screen === 'over') mapLines = box(game.won ? 'VICTORY' : 'THE RUN ENDS', overRows(game), 'Press R to climb again');
  else if (game.encounter) mapLines = box('ENCOUNTER — CHOOSE', encounterRows(game), 'Every choice costs something');
  else if (game.helpOpen) mapLines = box('LEGEND & HELP', helpRows(), 'Press H to close');
  else {
    mapLines = [];
    for (let y = 0; y < MAP_H; y += 1) mapLines.push(mapRow(game, region, y));
  }
  // Pad the map column to MAP_H rows so the panel lines up.
  while (mapLines.length < MAP_H) mapLines.push('');
  for (let i = 0; i < MAP_H; i += 1) {
    const left = mapLines[i] || '';
    // Strip tags to measure visible width of the map column.
    const visible = left.replace(/<[^>]*>/g, '').length;
    const gap = ' '.repeat(Math.max(0, MAP_COLS - visible));
    lines.push(left + gap + esc(panel[i] || ''));
  }
  lines.push(span('c-dim', '─'.repeat(SCREEN_W)));
  // Message log: last three messages, cut with an ellipsis rather than mid-word.
  const recent = game.log.slice(-3);
  while (recent.length < 3) recent.unshift('');
  for (const m of recent) {
    const text = '» ' + m;
    lines.push(span('c-dim', pad(text.length > SCREEN_W - 1 ? text.slice(0, SCREEN_W - 2) + '…' : text, SCREEN_W)));
  }
  lines.push(span('c-dim', pad('Move: arrows/WASD · E eat · . wait · H legend · R restart', SCREEN_W)));
  lines.push(span('c-gold', pad(CREDITS, SCREEN_W)));
  return lines.join('\n');
}
