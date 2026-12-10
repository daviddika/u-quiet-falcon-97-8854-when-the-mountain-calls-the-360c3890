// Every tuning number, name and colour for When the Mountain Calls, in one place.
// The map is a fixed 56 x 20 grid; the screen is one monospace column of text 96 wide,
// so no rule below depends on the browser window size.
export const MAP_W = 56;
export const MAP_H = 20;
export const SCREEN_W = 96;

export const TILE = {
  WALL: '#', FLOOR: '.', TRAIL: ',', PINE: 'T', SNOW: '*', STREAM: '~',
  CHASM: '≈', ICE: 'i', ROCKFALL: 'X', EXIT: '>', ENTER: '<', ALTAR: 'A',
};

export const PLAYER_BASE = { hp: 30, maxHp: 30, stamina: 100, warmth: 100, attack: 5 };

export const CREDITS = 'Art: original ASCII by @dika-david\'s agent — no third-party assets';

// The nine connected regions of the pass, in climbing order. Each region has its own
// terrain flavour, its own hazard, its own enemy table, and (for regions 2, 4, 5, 6)
// the one piece of gear the climb ahead demands.
export const REGIONS = [
  { name: 'Pine Gate', flavor: 'Pine-scented trailhead. The mountain waits.', theme: 'pine', hazard: null, enemies: ['rockrat'], gear: null, upgrade: null },
  { name: 'Switchback', flavor: 'Zig-zag trail cut into loose scree.', theme: 'scree', hazard: null, enemies: ['rockrat', 'goat'], gear: 'rope', upgrade: null },
  { name: 'Crumbling Stair', flavor: 'A stair of cracked stone over a black chasm.', theme: 'chasm', hazard: 'chasm', enemies: ['goat', 'bandit'], gear: null, upgrade: 'sword' },
  { name: 'Mist Hollow', flavor: 'Cold mist. A stream mutters under the stones.', theme: 'mist', hazard: null, enemies: ['wolf', 'bandit'], gear: 'lantern', upgrade: null },
  { name: 'Lantern Shrine', flavor: 'An old shrine. No light burns here but yours.', theme: 'dark', hazard: 'dark', enemies: ['wraith', 'wolf'], gear: 'crampons', upgrade: null },
  { name: 'Icefall Ledge', flavor: 'Blue ice underfoot. One slip is a long fall.', theme: 'ice', hazard: 'ice', enemies: ['wraith', 'goat'], gear: 'ward', upgrade: 'cloak' },
  { name: 'Hollow Altar', flavor: 'A stone altar hums with an old curse.', theme: 'altar', hazard: null, enemies: ['wraith', 'bandit'], gear: null, upgrade: null },
  { name: 'Sunken Vault', flavor: 'A vault sunk into the rock, gold winking in the dark.', theme: 'vault', hazard: null, enemies: ['wraith', 'bandit', 'wolf'], gear: null, upgrade: 'boots' },
  { name: "Beast's Roost", flavor: 'Bones. A nest of broken pine. Something huge breathes.', theme: 'roost', hazard: null, enemies: ['wraith', 'wolf'], gear: null, upgrade: null },
];

// Gear: the pass's locked doors. Each hazard names the gear it needs.
export const GEAR = {
  rope: { name: 'Rope', glyph: 'R', desc: 'lets you cross the chasm' },
  lantern: { name: 'Lantern', glyph: 'L', desc: 'lights the dark shrine' },
  crampons: { name: 'Crampons', glyph: 'C', desc: 'grip the icefall' },
  ward: { name: 'Ward-charm', glyph: 'W', desc: 'wounds the beast, breaks the curse' },
};

export const UPGRADES = {
  sword: { name: 'Iron Sword', desc: '+3 attack' },
  cloak: { name: 'Warm Cloak', desc: '+30 max warmth' },
  boots: { name: 'Sturdy Boots', desc: '+30 max stamina' },
};

// The seed picks exactly one quest; its target region and object are fixed by the quest.
export const QUESTS = {
  relic: {
    name: 'Recover the Relic',
    target: 7, // region index 7 = Sunken Vault (region 8)
    object: 'relic',
    clue: "Carved sign: 'The Sun-King's relic sleeps in the SUNKEN VAULT — region 8, past the ice.'",
    done: 'Relic recovered!',
  },
  curse: {
    name: 'Break the Curse',
    target: 6, // Hollow Altar (region 7)
    object: 'altar',
    clue: "A pilgrim's note: 'The curse sits on the HOLLOW ALTAR — region 7. Bring a ward-charm.'",
    done: 'Curse broken!',
  },
  beast: {
    name: 'Drive Out the Beast',
    target: 8, // Beast's Roost (region 9)
    object: 'beast',
    clue: "A hunter's warning: 'The beast nests at the BEAST'S ROOST — region 9. No blade bites it without a ward-charm.'",
    done: 'Beast driven out!',
  },
};

export const ENEMIES = {
  rockrat: { name: 'Rockrat', glyph: 'r', hp: 6, attack: 2, lure: true, torch: false, desc: 'a fat grey rat' },
  goat: { name: 'Mountain Goat', glyph: 'g', hp: 9, attack: 3, lure: true, torch: true, desc: 'horns lowered, it charges' },
  wolf: { name: 'Grey Wolf', glyph: 'w', hp: 11, attack: 4, lure: true, torch: true, desc: 'eyes like cold coals' },
  bandit: { name: 'Trail Bandit', glyph: 'b', hp: 13, attack: 4, lure: false, torch: false, desc: 'a ragged thief' },
  wraith: { name: 'Snow Wraith', glyph: 's', hp: 15, attack: 5, lure: false, torch: true, desc: 'a cold shape' },
  beast: { name: 'The Beast', glyph: 'B', hp: 42, attack: 7, lure: false, torch: false, desc: 'the mountain\'s hunger' },
  guardian: { name: 'Vault Guardian', glyph: 'G', hp: 36, attack: 6, lure: false, torch: false, desc: 'stone that hates thieves' },
  curselord: { name: 'Curse-Lord', glyph: 'W', hp: 38, attack: 6, lure: false, torch: false, desc: 'the curse, wearing a king' },
};

// Boss per quest, waiting in the quest's target region.
export const QUEST_BOSS = { relic: 'guardian', curse: 'curselord', beast: 'beast' };

export const MODES = {
  classic: { name: 'Classic', rations: 3, torches: 2, enemyHp: 0, cold: 1, desc: 'the pass as the mountain made it' },
  hard: { name: 'Hard', rations: 2, torches: 1, enemyHp: 4, cold: 1, desc: 'fewer rations, tougher foes' },
  storm: { name: 'Storm', rations: 3, torches: 2, enemyHp: 0, cold: 2, desc: 'the cold bites twice as hard' },
};

export const PALETTE = {
  bg: '#0d0f14',
  panel: '#151a24',
  text: '#e8e4d8',
  dim: '#8b93a3',
  wall: '#6b7280',
  floor: '#3a3f4a',
  trail: '#7a6a4f',
  player: '#ffd94c',
  enemy: '#ff6b5e',
  boss: '#ff2e63',
  gear: '#4fc3f7',
  item: '#9ece6a',
  hazard: '#7aa2f7',
  exit: '#e0af68',
  quest: '#c0caf5',
  good: '#9ece6a',
  bad: '#ff6b5e',
  gold: '#f2c94c',
};
