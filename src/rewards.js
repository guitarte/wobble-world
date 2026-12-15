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
export function recordStars(id, stars, before = totalStars()) {
  const had = bestStars(id);
  if (stars > had) { try { localStorage.setItem('ww-stars-' + id, Math.min(3, stars)); } catch (e) { /* fine */ } }
  const after = q.has('stars') ? before : totalStars();
  return { before, after, gained: after - before, opened: UNLOCKS.filter(u => u.need > before && u.need <= after) };
}

// One game a day is the daily pick: two stars in it puts a bonus star in the jar.
const day = () => { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
export function dailyId(ids) { const k = day(); let h = 0; for (const c of k) h = (h * 31 + c.charCodeAt(0)) % 9973; return ids[h % ids.length]; }
export function dailyDone() { return get('ww-stars-day-' + day()) > 0; }
export function recordDaily(id, ids, stars) {
  if (id !== dailyId(ids) || stars < 2 || dailyDone()) return false;
  try { localStorage.setItem('ww-stars-day-' + day(), 1); } catch (e) { return false; }
  return true;
}
