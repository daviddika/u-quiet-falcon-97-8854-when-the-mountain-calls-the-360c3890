// Keyboard (and click) input: one keypress is one turn. Arrows and WASD move, E eats,
// . waits, H opens the legend, R restarts, and 1-5 answer an open encounter menu.
// Movement keys are the only ones that advance the turn counter.
export const KEY_UP = ['ArrowUp', 'w', 'W'];
export const KEY_DOWN = ['ArrowDown', 's', 'S'];
export const KEY_LEFT = ['ArrowLeft', 'a', 'A'];
export const KEY_RIGHT = ['ArrowRight', 'd', 'D'];

/**
 * Read one keydown event and call the matching handler. Returns true when the key
 * was one of the game's keys (so the page can swallow it and stop scrolling).
 * `h` is { move(dx, dy), eat(), wait(), help(), restart(), mode(n), choose(n) }.
 */
export function handleKey(event, h, game) {
  const k = event.key;
  if (game.encounter) {
    if (k >= '1' && k <= '5') {
      h.choose(Number(k));
      return true;
    }
    if (k === 'Escape') {
      h.choose(5);
      return true;
    }
    return false;
  }
  if (game.screen === 'title') {
    if (k === '1' || k === '2' || k === '3') {
      h.mode(k === '1' ? 'classic' : k === '2' ? 'hard' : 'storm');
      return true;
    }
    if (k === 'Enter' || k === ' ') {
      h.mode('classic');
      return true;
    }
    return false;
  }
  if (game.screen === 'over') {
    if (k === 'r' || k === 'R' || k === 'Enter' || k === ' ') {
      h.restart();
      return true;
    }
    return false;
  }
  if (KEY_UP.includes(k)) { h.move(0, -1); return true; }
  if (KEY_DOWN.includes(k)) { h.move(0, 1); return true; }
  if (KEY_LEFT.includes(k)) { h.move(-1, 0); return true; }
  if (KEY_RIGHT.includes(k)) { h.move(1, 0); return true; }
  if (k === 'e' || k === 'E') { h.eat(); return true; }
  if (k === '.' || k === ' ') { h.wait(); return true; }
  if (k === 'h' || k === 'H') { h.help(); return true; }
  if (k === 'r' || k === 'R') { h.restart(); return true; }
  return false;
}
