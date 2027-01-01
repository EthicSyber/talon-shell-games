// The ten areas of Ghost Network. Each is carved out of solid rock by a few calls, in tiles, with y growing downward.
// Tiles: 0 air, 1 wall, 2 platform you can jump up through, 3 phase wall (dash through it), 4 armoured block (overload shots break it),
// 5 corrupted floor, 6 sealed door (opens when every seal is taken), 7 locked door (opens when its terminal or node is hacked),
// 8 ladder, 9 cracked floor (a ground slam breaks it).
export const TILE = 48;
function area(w, h, build) {
  const t = Array.from({ length: h }, () => new Uint8Array(w).fill(1)), things = [];
  const fill = (x, y, a, b, v) => { for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) t[j][i] = v; };
  build({ room: (x, y, a, b) => fill(x, y, a, b, 0), plat: (x, y, a) => fill(x, y, a, 1, 2), phase: (x, y, b) => fill(x, y, 1, b, 3), armour: (x, y, a, b) => fill(x, y, a, b, 4), spikes: (x, y, a) => fill(x, y, a, 1, 5), seal: (x, y, a, b) => fill(x, y, a, b, 6), wall: (x, y, a, b) => fill(x, y, a, b, 1), ladder: (x, y, b) => fill(x, y, 1, b, 8), crack: (x, y, a, b) => fill(x, y, a, b, 9),
    /** Something standing in tile x, y: start, exit, station, shard, health, seal, skill, or a foe. */
    put: (kind, x, y, more) => things.push({ kind, x, y, ...more }), /** A terminal to hack. Each change is [x, y, w, h, tile]; a door given as tile 0 starts locked, a bridge as tile 2 starts missing. */
    hack: (x, y, changes, more) => { for (const [a, b, w, h, v] of changes) if (!v) fill(a, b, w, h, 7); things.push({ kind: 'terminal', x, y, changes, ...more }); }, sign: (x, y, text) => things.push({ kind: 'sign', x, y, text }) });
  return { w, h, t, things };
}

export const MAPS = {
  bridge: () => ({ scene: 'bridge', skills: [], ...area(78, 26, m => {
    m.room(2, 17, 19, 7); m.room(21, 21, 2, 3); m.room(23, 14, 22, 10); m.room(28, 11, 6, 3); m.room(23, 3, 22, 8); m.room(21, 8, 2, 3); m.room(2, 5, 19, 6); m.room(10, 11, 3, 6); m.room(45, 21, 2, 3); m.room(47, 14, 29, 10); m.room(45, 8, 2, 3); m.room(47, 5, 12, 6);
    m.put('start', 4, 23); m.sign(5, 23, 'move'); m.sign(11, 23, 'jump'); m.plat(13, 21, 3); m.put('crawler', 17, 23); m.sign(16, 23, 'fire'); m.sign(21, 23, 'duck');
    m.sign(19, 23, 'hack'); m.hack(19, 23, [[21, 21, 1, 3, 0]]);
    m.put('station', 24, 23); m.plat(26, 21, 3); m.plat(30, 19, 3); m.plat(34, 17, 3); m.plat(28, 16, 3); m.plat(28, 13, 6); m.plat(28, 11, 6); m.spikes(33, 24, 3); m.put('ghost', 39, 23); m.phase(45, 21, 3); m.sign(43, 23, 'gate');
    m.put('ghost', 37, 10); m.put('floater', 26, 5); m.plat(36, 9, 2); m.plat(40, 7, 3); m.put('shard', 41, 6); m.phase(45, 8, 3);
    m.put('skill', 4, 10, { skill: 'dash' }); m.put('rat', 14, 10); m.plat(10, 11, 3);
    m.put('shard', 57, 10); m.put('health', 54, 10); m.put('crawler', 51, 10);
    m.put('station', 48, 23); m.put('skill', 54, 20, { skill: 'grenade' }); m.plat(53, 21, 3); m.plat(57, 19, 4); m.plat(63, 21, 3); m.put('shard', 59, 18); m.put('guardian', 67, 23); m.put('exit', 74, 23);
    m.put('crawler', 32, 10);
  }) }),
  server: () => ({ scene: 'server', skills: ['grenade', 'dash'], ...area(84, 34, m => {
    m.room(2, 3, 20, 7); m.room(22, 7, 2, 3); m.room(24, 3, 14, 28); m.room(22, 28, 2, 3); m.room(2, 24, 20, 7); m.room(38, 28, 2, 3); m.room(40, 16, 16, 15); m.room(56, 18, 2, 3); m.room(58, 12, 24, 9); m.room(77, 21, 4, 3); m.room(58, 24, 24, 8);
    m.put('start', 4, 9); m.sign(8, 9, 'dash'); m.phase(22, 7, 3); m.put('ghost', 15, 9);
    m.plat(24, 10, 5); m.plat(32, 13, 6); m.plat(24, 16, 5); m.plat(31, 19, 7); m.plat(24, 22, 6); m.plat(32, 25, 6); m.plat(27, 28, 4); m.put('rat', 34, 18); m.put('weaver', 27, 14); m.put('crawler', 34, 24); m.plat(31, 6, 4); m.put('shard', 32, 5);
    m.put('station', 36, 30); m.spikes(8, 31, 7); m.sign(17, 30, 'leap'); m.put('skill', 4, 30, { skill: 'double' }); m.put('floater', 12, 26); m.plat(16, 26, 4); m.put('shard', 18, 25);
    m.wall(46, 26, 10, 5); m.plat(41, 21, 4); m.put('skill', 53, 20, { skill: 'cloak' }); m.plat(48, 21, 8); m.put('ghost', 43, 30); m.put('rat', 51, 25); m.sign(44, 30, 'double'); m.hack(48, 25, [[57, 18, 1, 3, 0]]);
    m.put('ghost', 64, 20); m.put('ronin', 72, 20); m.plat(68, 16, 3); m.put('shard', 69, 15); m.plat(62, 18, 3); m.plat(77, 21, 4); m.put('weaver', 75, 14);
    m.put('station', 79, 31); m.plat(72, 29, 3); m.plat(64, 29, 3); m.put('guardian', 65, 31); m.put('exit', 60, 31);
    m.put('crawler', 27, 30); m.put('crawler', 78, 20);
  }) }),
  vault: () => ({ scene: 'vault', skills: ['grenade', 'cloak', 'dash', 'double'], ...area(90, 32, m => {
    m.room(2, 22, 16, 8); m.room(18, 27, 2, 3); m.room(20, 12, 26, 18); m.room(46, 27, 2, 3); m.room(48, 20, 20, 10); m.room(18, 15, 2, 3); m.room(2, 10, 16, 8); m.room(46, 14, 2, 3); m.room(48, 4, 20, 13); m.room(68, 6, 2, 3); m.room(70, 4, 18, 5); m.room(68, 27, 2, 3); m.room(70, 18, 18, 12);
    m.put('start', 4, 29); m.put('rat', 13, 29); m.plat(8, 26, 4);
    m.put('station', 32, 29); m.plat(22, 27, 4); m.plat(28, 24, 4); m.plat(22, 21, 4); m.plat(20, 18, 4); m.plat(36, 26, 4); m.plat(34, 21, 3); m.plat(39, 19, 3); m.plat(43, 17, 3); m.put('ghost', 40, 29); m.put('blade', 26, 29); m.put('floater', 30, 16); m.put('skill', 23, 20, { skill: 'deton' }); m.armour(46, 27, 2, 3); m.sign(44, 29, 'armour');
    m.hack(4, 17, [[47, 14, 1, 3, 0]]); m.put('shard', 6, 13); m.plat(5, 14, 3); m.put('rat', 8, 17); m.put('ronin', 12, 17); m.phase(18, 15, 3);
    m.spikes(51, 17, 14); m.plat(51, 15, 2); m.plat(55, 13, 2); m.plat(59, 11, 2); m.plat(63, 9, 5); m.put('weaver', 57, 8); m.put('floater', 63, 13); m.put('skill', 66, 8, { skill: 'overload' }); m.armour(68, 6, 2, 3); m.put('shard', 85, 8); m.put('ghost', 79, 8); m.put('health', 87, 8);
    m.put('rat', 54, 29); m.put('blade', 62, 29); m.plat(52, 26, 3); m.plat(57, 23, 4); m.put('shard', 58, 22); m.armour(68, 27, 2, 3);
    m.put('station', 71, 29); m.plat(74, 26, 3); m.plat(80, 26, 3); m.put('guardian', 80, 29); m.put('exit', 86, 29);
    m.put('crawler', 22, 29); m.put('crawler', 84, 8); m.put('crawler', 58, 29);
  }) }),
  core: () => ({ scene: 'core', skills: ['grenade', 'cloak', 'deton', 'dash', 'double', 'overload'], ...area(98, 30, m => {
    m.room(36, 12, 24, 16); m.room(34, 25, 2, 3); m.room(4, 20, 30, 8); m.room(34, 15, 2, 3); m.room(4, 6, 30, 12); m.room(60, 15, 2, 3); m.room(62, 6, 30, 12); m.room(60, 25, 2, 3); m.room(62, 19, 34, 9);
    m.put('start', 48, 27); m.sign(48, 27, 'seals'); m.put('station', 45, 27); m.plat(40, 25, 4); m.plat(36, 21, 4); m.plat(36, 18, 3); m.plat(52, 25, 4); m.plat(56, 21, 4); m.plat(57, 18, 3); m.plat(45, 22, 6); m.put('shard', 48, 14); m.plat(46, 17, 5); m.put('weaver', 41, 15); m.put('floater', 55, 15);
    m.phase(35, 25, 3); m.spikes(26, 28, 4); m.wall(20, 20, 1, 5); m.phase(20, 25, 3); m.spikes(12, 28, 6); m.put('ronin', 23, 27); m.put('ghost', 10, 27); m.put('seal', 5, 27); m.put('shard', 32, 21); m.plat(30, 22, 4);
    m.spikes(8, 18, 24); m.plat(29, 16, 3); m.plat(24, 14, 3); m.plat(18, 12, 3); m.plat(12, 11, 3); m.plat(4, 9, 5); m.put('weaver', 21, 8); m.put('floater', 14, 14); m.put('seal', 5, 8);
    m.armour(60, 15, 2, 3); m.wall(72, 6, 2, 9); m.armour(72, 15, 2, 3); m.wall(82, 6, 2, 9); m.armour(82, 15, 2, 3); m.put('rat', 68, 17); m.put('blade', 78, 17); m.put('ghost', 87, 17); m.put('seal', 90, 17); m.put('shard', 77, 9); m.plat(76, 14, 3); m.plat(76, 10, 3);
    m.seal(60, 25, 2, 3); m.put('station', 63, 27); m.plat(68, 24, 4); m.plat(86, 24, 4); m.put('boss', 84, 27);
    m.put('crawler', 64, 17); m.put('crawler', 6, 27); m.put('crawler', 34, 17);
  }) }),
  grid: () => ({ scene: 'server', skills: ['grenade', 'cloak', 'deton', 'dash', 'double', 'overload'], ...area(92, 31, m => {
    m.room(2, 20, 18, 8); m.room(20, 25, 2, 3); m.room(22, 10, 20, 18); m.room(42, 13, 2, 3); m.room(42, 25, 2, 3); m.room(44, 6, 20, 10); m.room(44, 19, 20, 9); m.room(52, 17, 3, 1); m.room(64, 25, 2, 3); m.room(66, 14, 24, 14); m.room(64, 8, 2, 3); m.room(66, 6, 16, 5);
    m.put('start', 4, 27); m.put('station', 7, 27); m.put('rat', 14, 27); m.hack(17, 27, [[20, 25, 1, 3, 0]]); m.plat(10, 24, 4);
    m.spikes(30, 28, 6); m.plat(23, 25, 4); m.plat(29, 22, 4); m.plat(23, 18, 3); m.plat(23, 14, 3); m.put('shard', 24, 13); m.plat(34, 19, 4); m.plat(38, 16, 4); m.put('sentry', 33, 12); m.put('ghost', 38, 27); m.put('weaver', 28, 16);
    m.put('ronin', 52, 15); m.put('rat', 58, 15); m.plat(51, 12, 4); m.put('shard', 52, 11); m.hack(61, 15, [[42, 25, 1, 3, 0]]); m.plat(59, 11, 5); m.armour(64, 8, 1, 3); m.put('shard', 79, 10); m.put('health', 81, 10); m.put('blade', 74, 10);
    m.put('station', 45, 27); m.put('sentry', 54, 20); m.put('ghost', 52, 27); m.put('rat', 57, 27); m.put('skill', 61, 27, { skill: 'remote' }); m.hack(53, 17, [[64, 25, 1, 3, 0]], { node: true }); m.sign(61, 27, 'node');
    m.put('station', 68, 27); m.plat(71, 24, 4); m.plat(80, 24, 4); m.put('sentry', 78, 16); m.put('guardian', 78, 27); m.put('exit', 88, 27);
    m.put('crawler', 48, 15); m.put('crawler', 79, 10); m.put('crawler', 23, 27);
  }) }),
  spire: () => ({ scene: 'vault', skills: ['grenade', 'cloak', 'deton', 'dash', 'double', 'overload', 'remote'], ...area(44, 61, m => {
    m.room(2, 50, 40, 9); m.room(34, 47, 4, 3); m.room(2, 38, 40, 9); m.room(5, 35, 4, 3); m.room(2, 26, 40, 9); m.room(34, 23, 4, 3); m.room(2, 14, 40, 9); m.room(20, 11, 4, 3); m.room(2, 3, 40, 8);
    m.put('start', 4, 58); m.put('station', 8, 58); m.put('ghost', 18, 58); m.put('rat', 26, 58); m.put('sentry', 22, 51); m.hack(39, 58, [[34, 51, 4, 1, 2]]); m.plat(33, 55, 4); m.plat(34, 47, 4); m.plat(10, 55, 4); m.plat(4, 53, 4); m.put('shard', 5, 52);
    m.put('station', 39, 46); m.put('ronin', 27, 46); m.put('ghost', 15, 46); m.put('floater', 20, 40); m.plat(22, 43, 5); m.hack(24, 42, [[5, 36, 4, 1, 0]]); m.plat(5, 43, 4); m.plat(5, 39, 4); m.plat(5, 35, 4); m.armour(31, 38, 1, 9); m.plat(35, 42, 3); m.put('shard', 36, 41);
    m.spikes(12, 35, 19); m.hack(19, 27, [[13, 33, 4, 1, 2], [20, 33, 4, 1, 2], [27, 33, 4, 1, 2]], { node: true }); m.sign(9, 34, 'node'); m.put('weaver', 24, 28); m.put('sentry', 31, 27); m.put('rat', 38, 34); m.plat(34, 31, 4); m.plat(34, 27, 4); m.plat(34, 23, 4);
    m.put('station', 31, 22); m.put('blade', 24, 22); m.put('ronin', 13, 22); m.put('sentry', 10, 15); m.hack(4, 22, [[20, 12, 4, 1, 0]]); m.plat(20, 19, 4); m.plat(20, 15, 4); m.plat(20, 11, 4); m.plat(27, 18, 3); m.plat(33, 18, 4); m.put('shard', 35, 17);
    m.put('station', 18, 10); m.put('health', 5, 10); m.put('guardian', 31, 10); m.put('exit', 39, 10);
    m.put('crawler', 38, 58); m.put('crawler', 4, 10); m.put('crawler', 4, 46);
  }) }),
  throne: () => ({ scene: 'core', skills: ['grenade', 'cloak', 'deton', 'dash', 'double', 'overload', 'remote'], ...area(96, 31, m => {
    m.room(2, 18, 20, 10); m.room(22, 25, 2, 3); m.room(24, 8, 24, 20); m.room(48, 25, 2, 3); m.room(50, 17, 44, 11);
    m.put('start', 4, 27); m.put('station', 7, 27); m.put('ghost', 15, 27); m.put('sentry', 17, 19); m.hack(19, 27, [[22, 25, 1, 3, 0]]); m.plat(10, 24, 4); m.plat(14, 21, 3); m.put('shard', 15, 20);
    m.plat(26, 25, 4); m.plat(32, 22, 4); m.plat(26, 19, 4); m.plat(32, 16, 4); m.plat(26, 13, 4); m.put('seal', 27, 12); m.put('shard', 25, 27); m.put('blade', 36, 27); m.put('rat', 43, 27); m.put('floater', 37, 12); m.put('sentry', 30, 9);
    m.wall(42, 8, 1, 8); m.wall(43, 15, 5, 1); m.room(42, 12, 1, 3); m.hack(34, 15, [[42, 12, 1, 3, 0]]); m.plat(37, 15, 5); m.put('seal', 46, 14); m.put('shard', 44, 14); m.seal(48, 25, 1, 3); m.sign(40, 27, 'pair');
    m.put('station', 52, 27); m.sign(52, 27, 'widow'); m.plat(60, 24, 5); m.plat(70, 21, 5); m.plat(80, 24, 5); m.hack(57, 27, [], { arena: true }); m.hack(89, 27, [], { arena: true }); m.put('widow', 78, 27);
    m.put('crawler', 63, 27); m.put('crawler', 25, 27);
  }) }),
  vents: () => ({ scene: 'server', skills: ['grenade', 'cloak', 'deton', 'dash', 'double', 'overload', 'remote'], ...area(106, 31, m => {
    m.room(2, 20, 20, 8); m.room(22, 27, 6, 1); m.room(28, 12, 18, 16); m.room(46, 25, 2, 3); m.room(48, 20, 30, 8); m.room(46, 17, 14, 1); m.room(60, 9, 18, 9); m.room(78, 27, 5, 1); m.room(83, 14, 21, 14); m.room(6, 14, 14, 4);
    m.put('start', 4, 27); m.put('station', 7, 27); m.sign(18, 27, 'slide'); m.put('ghost', 14, 27); m.ladder(5, 17, 11); m.sign(5, 27, 'ladder'); m.room(3, 14, 3, 3); m.plat(3, 17, 2); m.put('shard', 18, 17); m.put('crawler', 13, 17);
    m.sign(33, 27, 'kick'); m.put('ronin', 38, 27); m.ladder(31, 18, 10); m.plat(32, 18, 9); m.wall(41, 18, 5, 1); m.plat(28, 18, 3); m.put('sentry', 37, 13); m.put('rat', 38, 17); m.hack(34, 17, [[46, 25, 1, 3, 0]]); m.sign(43, 17, 'crawl'); m.plat(33, 15, 3); m.put('shard', 29, 17);
    m.put('station', 50, 27); m.put('ghost', 58, 27); m.put('rat', 66, 27); m.put('weaver', 62, 22); m.put('blade', 71, 27); m.plat(54, 24, 4);
    m.ladder(74, 18, 10); m.put('sentry', 68, 10); m.put('ronin', 67, 17); m.hack(63, 17, [[79, 27, 1, 1, 0]]); m.plat(70, 14, 5); m.put('health', 76, 17); m.put('shard', 73, 13);
    m.put('station', 85, 27); m.plat(87, 24, 4); m.plat(96, 24, 4); m.put('boss', 97, 27, { name: 'Dark Widow Rat', hp: 560, look: 's' });
    m.put('crawler', 18, 27); m.put('crawler', 62, 17);
  }) }),
  climb: () => ({ scene: 'vault', skills: ['grenade', 'cloak', 'deton', 'dash', 'double', 'overload', 'remote'], ...area(48, 64, m => {
    m.room(2, 52, 42, 10); m.room(38, 36, 4, 16); m.room(2, 28, 40, 8); m.room(42, 41, 3, 3); m.room(5, 14, 3, 14); m.room(2, 5, 42, 9);
    m.put('start', 4, 61); m.put('station', 7, 61); m.put('ghost', 16, 61); m.put('blade', 24, 61); m.wall(28, 57, 3, 5); m.plat(22, 59, 3); m.put('skill', 34, 61, { skill: 'wall' }); m.sign(36, 61, 'climb'); m.wall(37, 52, 1, 5); m.wall(42, 52, 2, 10); m.put('floater', 14, 55); m.plat(8, 57, 4); m.put('shard', 9, 56);
    m.put('shard', 43, 43); m.put('station', 35, 35); m.put('rat', 31, 35); m.spikes(15, 36, 14); m.plat(20, 34, 4); m.put('sentry', 21, 29); m.put('weaver', 26, 31); m.put('ronin', 11, 35); m.hack(12, 35, [[5, 27, 3, 1, 0]]); m.wall(8, 28, 1, 5); m.put('health', 3, 35);
    m.put('station', 11, 13); m.put('sentry', 24, 6); m.put('blade', 19, 13); m.plat(16, 10, 4); m.plat(27, 10, 4); m.put('shard', 17, 9); m.put('widow', 34, 13, { name: 'Dark Red Widow', hp: 720, look: 'k' });
    m.put('crawler', 20, 61); m.put('crawler', 4, 35); m.put('crawler', 39, 61);
  }) }),
  heart: () => ({ scene: 'core', skills: ['grenade', 'cloak', 'deton', 'dash', 'double', 'overload', 'remote', 'wall'], ...area(100, 42, m => {
    m.room(2, 4, 26, 8); m.crack(14, 12, 4, 2); m.room(14, 14, 4, 8); m.room(2, 22, 40, 9); m.room(42, 28, 2, 3); m.room(44, 8, 20, 23); m.room(64, 10, 9, 6); m.room(46, 33, 14, 5); m.room(64, 28, 2, 3); m.room(66, 19, 32, 12);
    m.put('start', 4, 11); m.put('ghost', 10, 11); m.put('ronin', 19, 11); m.put('skill', 25, 11, { skill: 'slam' }); m.sign(18, 11, 'crack');
    m.put('station', 16, 30); m.put('rat', 9, 30); m.put('blade', 30, 30); m.put('sentry', 24, 23); m.plat(7, 27, 4); m.put('shard', 8, 26); m.hack(4, 30, [[42, 28, 1, 3, 0]]); m.put('ghost', 36, 30);
    m.put('station', 46, 30); m.plat(48, 27, 4); m.put('floater', 54, 20); m.put('weaver', 50, 14); m.put('sentry', 48, 9); m.put('rat', 56, 30); m.put('seal', 70, 15); m.put('ghost', 67, 15); m.plat(44, 18, 3); m.put('shard', 45, 17); m.sign(61, 30, 'climb');
    m.crack(52, 31, 3, 2); m.sign(55, 30, 'pair'); m.put('ronin', 50, 37); m.put('seal', 47, 37); m.put('shard', 57, 37); m.ladder(59, 31, 7);
    m.seal(64, 28, 2, 3); m.put('station', 68, 30); m.plat(73, 27, 5); m.plat(86, 27, 5); m.hack(72, 30, [], { arena: true }); m.hack(95, 30, [], { arena: true }); m.sign(69, 30, 'widow'); m.put('widow', 86, 30, { name: 'Ghost of Red Widow', hp: 1000, look: 'p' });
    m.put('crawler', 26, 30); m.put('crawler', 56, 37); m.put('crawler', 4, 30);
  }) }),
};
