// Talon's cards and the Shadow Widow horde, as data. `pose` is the figure on the card.
// A card may set: hit, times, all, shield, draw, energy, heal, expose, weak, power (lasts the fight), once (gone after one use).
export const CARDS = {
  jab: { name: 'Shell Strike', cost: 1, hit: 6, pose: ['t_jab', 3], colour: '#4fd8ff' },
  guard: { name: 'Firewall', cost: 1, shield: 6, pose: ['t_shield', 1], colour: '#5a9bff' },
  shot: { name: 'Binary Shot', cost: 1, hit: 5, draw: 1, pose: ['t_aim', 2], colour: '#4fd8ff' },
  palm: { name: 'Force Palm', cost: 1, hit: 5, expose: 2, pose: ['t_force', 1], colour: '#d8dfff' },
  kick: { name: 'High Kick', cost: 2, hit: 15, pose: ['t_high', 2], colour: '#4fd8ff' },
  flurry: { name: 'Flurry', cost: 1, hit: 3, times: 3, pose: ['t_spin', 3], colour: '#4fd8ff' },
  wave: { name: 'Data Wave', cost: 2, hit: 9, all: true, pose: ['t_finish', 4], colour: '#5affe0' },
  phase: { name: 'Phase Step', cost: 1, shield: 5, draw: 2, pose: ['t_phase', 1], colour: '#5a9bff' },
  bulwark: { name: 'Spider Shield', cost: 2, shield: 16, pose: ['t_shield', 3], colour: '#5a9bff' },
  emp: { name: 'EMP', cost: 1, weak: 2, allWeak: true, shield: 3, pose: ['t_finish', 1], colour: '#5affe0' },
  finish: { name: 'Overload', cost: 3, hit: 30, pose: ['t_finish', 5], colour: '#5affe0' },
  counter: { name: 'Counter Hack', cost: 1, hit: 7, shield: 5, pose: ['t_side', 2], colour: '#4fd8ff' },
  drone: { name: 'Spider Drone', cost: 1, power: 'drone', n: 4, pose: ['t_drone', 3], colour: '#ff7ae0' },
  script: { name: 'Combat Script', cost: 1, power: 'force', n: 2, pose: ['t_laptop', 3], colour: '#ff7ae0' },
  shell: { name: 'Hardened Shell', cost: 1, power: 'plate', n: 3, pose: ['t_win', 2], colour: '#ff7ae0' },
  overclock: { name: 'Overclock', cost: 0, energy: 2, draw: 1, once: true, pose: ['t_run', 7], colour: '#ffd76a' },
  repair: { name: 'Recompile', cost: 1, heal: 12, once: true, pose: ['t_laptop', 5], colour: '#7dffab' },
};
export const START = ['jab', 'jab', 'jab', 'jab', 'guard', 'guard', 'guard', 'guard', 'shot', 'palm'];
/** Fair decks for anyone who opens a later stage without playing the earlier ones. */
export const EXTRA = ['drone', 'kick', 'bulwark', 'flurry', 'phase', 'wave', 'script', 'counter', 'finish', 'emp', 'overclock', 'repair'];
export function describe(k, force = 0) {
  const o = [], n = k.hit + force; if (k.hit) o.push(k.times ? `Deal ${n}, ${k.times} times` : `Deal ${n}${k.all ? ' to all' : ''}`); if (k.shield) o.push(`Gain ${k.shield} shield`); if (k.expose) o.push(`Expose ${k.expose}`); if (k.weak) o.push(`Weaken all ${k.weak}`);
  if (k.power === 'drone') o.push(`Each turn, deal ${k.n} to a random foe`); if (k.power === 'force') o.push(`Your hits deal ${k.n} more`); if (k.power === 'plate') o.push(`Gain ${k.n} shield each turn`); if (k.energy) o.push(`Gain ${k.energy} energy`); if (k.heal) o.push(`Restore ${k.heal}`); if (k.draw) o.push(`Draw ${k.draw}`); if (k.once) o.push('Once a fight'); return o;
}
// moves: h hit, s shield, b both, r rage (hits harder from then on), x a hit several times
export const HORDE = {
  crawler: { name: 'Crawler', hp: 15, size: 24, look: 'r', colour: '#ff3b46', moves: ['h5', 'h7'] },
  spitter: { name: 'Spitter', hp: 20, size: 28, look: 's', colour: '#a564ff', moves: ['h4', 'x3,2', 's5'] },
  brood: { name: 'Brood mother', hp: 62, size: 50, look: 'r', colour: '#ff3b46', moves: ['x3,3', 's9', 'h13'] },
  agent: { name: 'Widow agent', hp: 32, set: 'agent', moves: ['h8', 'b5,5', 'h10'] },
  blade: { name: 'Blade agent', hp: 46, set: 'blade', moves: ['r2', 'h13', 'x5,2'] },
  captain: { name: 'Horde captain', hp: 88, set: 'blade', big: 1.18, moves: ['h11', 'b9,9', 'x5,3', 'r2'] },
  widow: { name: 'Red Widow', hp: 115, set: 'widow', big: 1.1, moves: ['h11', 'x5,3', 'b9,8', 'r2', 'h15'] },
  ultimate: { name: 'Red Widow, unbound', hp: 150, set: 'ultimate', big: 1.25, moves: ['x4,4', 'h18', 'b12,10', 'r2', 'x7,3'] },
};
export const FIGHTS = {
  crawl: [['crawler', 'crawler'], ['crawler', 'spitter'], ['agent']],
  nest: [['spitter', 'spitter'], ['crawler', 'crawler', 'crawler'], ['brood']],
  agents: [['agent', 'crawler'], ['agent', 'agent'], ['blade', 'spitter']],
  captain: [['blade', 'agent'], ['brood', 'spitter'], ['captain']],
  widow: [['agent', 'blade'], ['widow'], ['ultimate']],
};
