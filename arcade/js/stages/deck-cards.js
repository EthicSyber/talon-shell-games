// Talon's cards and the Shadow Widow horde, as data. `pose` is the figure on the card.
// A card may set: hit, times, all, shield, draw, energy, heal, expose, weak, pierce (ignores shield), stun (the foe loses its move), dodge (the next hit misses), power (lasts the fight), once (gone after one use).
// `go` is how she gets there: run, air or stay (the default, from range).
export const CARDS = {
  jab: { name: 'Shell Strike', cost: 1, hit: 6, pose: ['t_jab', 3], go: 'run', colour: '#4fd8ff' },
  guard: { name: 'Firewall', cost: 1, shield: 6, pose: ['t_block', 2, 0.64], colour: '#5a9bff' },
  shot: { name: 'Binary Shot', cost: 1, hit: 5, draw: 1, pose: ['t_aim', 2], colour: '#4fd8ff' },
  palm: { name: 'Force Palm', cost: 1, hit: 5, expose: 2, pose: ['t_force', 1], colour: '#d8dfff' },
  kick: { name: 'High Kick', cost: 2, hit: 15, pose: ['t_high', 2], go: 'run', colour: '#4fd8ff' },
  flurry: { name: 'Flurry', cost: 1, hit: 3, times: 3, pose: ['t_spin', 3], go: 'run', colour: '#4fd8ff' },
  wave: { name: 'Data Wave', cost: 2, hit: 9, all: true, pose: ['t_finish', 4], colour: '#5affe0' },
  phase: { name: 'Phase Step', cost: 1, shield: 5, draw: 2, pose: ['t_phase', 1], colour: '#5a9bff' },
  bulwark: { name: 'Spider Shield', cost: 2, shield: 16, pose: ['t_shield', 3], colour: '#5a9bff' },
  emp: { name: 'EMP', cost: 1, weak: 2, all: true, shield: 3, pose: ['t_finish', 1], colour: '#5affe0' },
  finish: { name: 'Overload', cost: 3, hit: 30, pose: ['t_finish', 5], colour: '#5affe0' },
  counter: { name: 'Counter Hack', cost: 1, hit: 7, shield: 5, pose: ['t_side', 2], go: 'run', colour: '#4fd8ff' },
  drop: { name: 'Drop Kick', cost: 1, hit: 8, pierce: true, pose: ['t_air', 2], go: 'air', colour: '#4fd8ff' },
  sweep: { name: 'Low Sweep', cost: 1, hit: 5, weak: 2, pose: ['t_low', 3, 0.64], go: 'run', colour: '#4fd8ff' },
  upper: { name: 'Uppercut', cost: 2, hit: 10, stun: true, once: true, pose: ['t_upper', 3], go: 'run', colour: '#ffd76a' },
  grenade: { name: 'Grenade Toss', cost: 2, hit: 7, all: true, expose: 1, pose: ['t_grenade', 3], lob: true, colour: '#5affe0' },
  hop: { name: 'Step Back', cost: 1, dodge: 1, draw: 1, pose: ['t_hop', 3, 0.86], colour: '#5a9bff' },
  drone: { name: 'Spider Drone', cost: 1, power: 'drone', n: 4, pose: ['t_drone', 3], colour: '#ff7ae0' },
  script: { name: 'Combat Script', cost: 1, power: 'force', n: 2, pose: ['t_laptop', 3], colour: '#ff7ae0' },
  shell: { name: 'Hardened Shell', cost: 1, power: 'plate', n: 3, pose: ['t_win', 2], colour: '#ff7ae0' },
  overclock: { name: 'Overclock', cost: 0, energy: 2, draw: 1, once: true, pose: ['t_run', 7], colour: '#ffd76a' },
  repair: { name: 'Recompile', cost: 1, heal: 10, once: true, pose: ['t_laptop', 5], colour: '#7dffab' },
  virus: { name: 'Virus', cost: 1, once: true, junk: true, pose: ['b_topr', 0, 0.36], colour: '#ff3b46' },
};
export const START = ['jab', 'jab', 'jab', 'jab', 'guard', 'guard', 'guard', 'guard', 'shot', 'palm'];
/** Fair decks for anyone who opens a later stage without playing the earlier ones. */
export const EXTRA = ['drone', 'kick', 'bulwark', 'drop', 'sweep', 'grenade', 'script', 'counter', 'upper', 'emp', 'overclock', 'hop'];
/** Cards that can turn up after a won fight. */
export const OFFERS = Object.keys(CARDS).filter(k => !['jab', 'guard', 'virus'].includes(k));
export function describe(k, force = 0) {
  const o = [], n = k.hit + force; if (k.hit) o.push(k.times ? `Deal ${n}, ${k.times} times` : `Deal ${n}${k.all ? ' to all' : ''}`); if (k.shield) o.push(`Gain ${k.shield} shield`); if (k.expose) o.push(`Expose ${k.expose}`); if (k.weak) o.push(`Weaken${k.all ? ' all' : ''} ${k.weak}`); if (k.pierce) o.push('Goes through shields'); if (k.stun) o.push('The foe loses its move'); if (k.dodge) o.push('The next hit misses you'); if (k.junk) return ['Play it to purge it', 'Held at turn end: lose 2'];
  if (k.power === 'drone') o.push(`Each turn, deal ${k.n} to a random foe`); if (k.power === 'force') o.push(`Your hits deal ${k.n} more`); if (k.power === 'plate') o.push(`Gain ${k.n} shield each turn`); if (k.energy) o.push(`Gain ${k.energy} energy`); if (k.heal) o.push(`Restore ${k.heal}`); if (k.draw) o.push(`Draw ${k.draw}`); if (k.once) o.push('Once a fight'); return o;
}
// moves: h hit, s shield, b hit and shield, r rage (hits harder from then on), x a hit several times, i infect (Virus cards), c call a crawler, e expose Talon (she takes half as much again)
export const HORDE = {
  crawler: { name: 'Crawler', hp: 20, size: 24, look: 'r', colour: '#ff3b46', moves: ['h7', 'h9'] },
  spitter: { name: 'Spitter', hp: 24, size: 28, look: 's', colour: '#a564ff', moves: ['x4,2', 'i1', 'h7', 's8'] },
  brood: { name: 'Brood mother', hp: 94, size: 50, look: 'r', colour: '#ff3b46', moves: ['x5,3', 'c1', 'h18', 's14'] },
  agent: { name: 'Widow agent', hp: 48, set: 'agent', moves: ['h12', 'i1', 'x5,3', 'b9,9'] },
  blade: { name: 'Blade agent', hp: 66, set: 'blade', moves: ['r2', 'h17', 's12', 'x8,2'] },
  rat: { name: 'Widow Rat', hp: 130, set: 'rat', moves: ['e2', 'h18', 'b10,14', 'i2', 'x7,3'] },
  captain: { name: 'Horde captain', hp: 140, set: 'blade', big: 1.18, moves: ['e2', 'h17', 'b11,14', 'x7,3', 'r3'] },
  widow: { name: 'Red Widow', hp: 145, set: 'widow', big: 1.1, moves: ['h15', 'i2', 'x6,3', 'b11,12', 'r2', 'h19'] },
  ultimate: { name: 'Red Widow, unbound', hp: 190, set: 'ultimate', big: 1.25, moves: ['x5,4', 'e2', 'h20', 'b13,14', 'i2', 'r2', 'x7,3'] },
};
export const FIGHTS = {
  crawl: [['crawler', 'crawler'], ['crawler', 'spitter'], ['agent']],
  nest: [['spitter', 'spitter'], ['crawler', 'crawler', 'crawler'], ['brood']],
  agents: [['agent', 'crawler'], ['agent', 'agent'], ['blade', 'spitter']],
  captain: [['blade', 'agent'], ['rat'], ['captain']],
  widow: [['agent', 'blade'], ['widow'], ['ultimate']],
};
