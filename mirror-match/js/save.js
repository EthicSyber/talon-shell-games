// Progress and settings, kept in this browser only.
const KEY = 'mirror-match/1';
const data = { ladder: {}, options: { sound: true, music: true, pickups: true, detail: 'auto', art: 'moving', calm: false }, last: { p1: 'talon', p2: 'rat', suit: '#35c8ff', level: 2, arena: 'vault' }, wins: 0 };
try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k of ['ladder', 'options', 'last']) Object.assign(data[k], s[k]); data.wins = s.wins || 0; } catch { /* storage is off */ }
export default data;
export const commit = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* same */ } };
