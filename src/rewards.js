// The star jar: every game keeps the most stars anyone has earned in it (up to three), and the
// total unlocks new extras in the hero creator. Trying every game pays more than grinding one.
const q = new URLSearchParams(location.search);
export const UNLOCKS = [
  { id: 'streamers', need: 4, name: 'Streamers' },
  { id: 'wings', need: 10, name: 'Wings' },
  { id: 'crown', need: 18, name: 'Crown' },
  { id: 'comet', need: 28, name: 'Comet tail' },
];
const get = (k) => { try { return +localStorage.getItem(k) || 0; } catch (e) { return 0; } };
export function bestStars(id) { return get('ww-stars-' + id); }
export function totalStars() {
  if (q.has('stars')) return +q.get('stars') || 0; // ?stars=N to look at the unlocks
  let n = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('ww-stars-')) n += Math.min(3, +localStorage.getItem(k) || 0); } } catch (e) { /* fine */ }
  return n;
}
export function needFor(extra) { return UNLOCKS.find(u => u.id === extra)?.need || 0; }
export function isUnlocked(extra) { return totalStars() >= needFor(extra); }
export function nextUnlock() { const t = totalStars(); return UNLOCKS.find(u => u.need > t) || null; }
// Keep a round's stars; says what (if anything) just opened up.
export function recordStars(id, stars) {
  const before = totalStars(), had = bestStars(id);
  if (stars > had) { try { localStorage.setItem('ww-stars-' + id, Math.min(3, stars)); } catch (e) { /* fine */ } }
  const after = q.has('stars') ? before : totalStars();
  return { before, after, gained: after - before, opened: UNLOCKS.filter(u => u.need > before && u.need <= after) };
}
