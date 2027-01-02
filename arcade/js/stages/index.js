import Defense from './defense.js';
import Specter from './specter.js';
import Overdrive from './overdrive.js';
import Riot from './riot.js';
import Quantum from './quantum.js';
import Ghost from './ghost.js';
import Deck from './deck.js';
import Swarm from './swarm.js';
import Purge from './purge.js';

const BREACH = [
  { id: 'defense', figure: [['t_aim', 2]], name: 'Talon Shell', mode: 'Cyber defense', Play: Defense, accent: '#8fd8ff', goal: 5, unit: 'Wave', endless: true,
    brief: 'Black widow payloads are climbing down to your firewall. Shoot them before they land. Pass wave 5 to open the next stage, then see how long you can hold.',
    how: ['Move to aim. Hold to fire. Spend tokens between waves.', 'The waves never end, and each is harder than the last. A matriarch leads every fifth one.', 'EMP stuns and wounds every widow. Overdrive costs 1 token and doubles your damage for 5 seconds.'], lost: 'Core breached', need: 'b' },
  { id: 'specter', figure: [['t_laptop']], name: 'Neon Specter', mode: 'Decryption hack', Play: Specter, accent: '#c79bff', goal: 6, unit: 'Key',
    brief: 'Each key is hidden in the falling code. Catch its glyphs in order before the trace finds you.',
    how: ['Tap the glyph that is lit in the key at the top.', 'A wrong glyph costs 2.5 seconds. A run of right ones scores more.', 'Scan lights up the glyph you need. Freeze stops the code and the trace.'], lost: 'Trace located' },
  { id: 'overdrive', figure: [['t_run', 16]], name: 'Overdrive Core', mode: 'Node capture', Play: Overdrive, accent: '#ff7ac8', goal: 5, unit: 'Sector',
    brief: 'Link to every node in the sector while security drones chase you. Trojans take nodes back and eat your firewall.',
    how: ['Move near a node and hold to link. Keep moving while it fills.', 'Hold on a red node to purge its trojan.', 'Decoy draws the drones away. Overclock links 2.5 times as fast.'], lost: 'Link severed' },
  { id: 'riot', figure: [['t_shield']], name: 'Riot Protocol', mode: 'Buffer overflow', Play: Riot, accent: '#ff6b86', goal: 5, unit: 'Surge',
    brief: 'Overflowing code is falling on the memory core from every side. Swing your shield to bat it back.',
    how: ['Point where you want the shield.', 'Packets you bat away smash any others they hit.', 'Catch supply pods on the shield. Shockwave clears everything close.'], lost: 'Buffer overflow' },
  { id: 'quantum', figure: [['t_finish', 5]], name: 'Quantum Entity', mode: 'Singularity', Play: Quantum, accent: '#ff8a4d', goal: 3, unit: 'Phase',
    brief: 'The intelligence behind all of it is awake, and it is looking at you.',
    how: ['Hold to fire at the eye. Its shield blocks you, so move to a gap.', 'In phase two, fly through the kill code in order and stay out of the beams.', 'EMP clears its shots. Proxy shield protects you for 3 seconds.'], lost: 'Operator lost' },
];

const GHOST = [
  { id: 'ghost-bridge', name: 'Broken Bridge', mode: 'Area one', map: 'bridge', accent: '#8fd8ff', art: 'art-ghost', figure: [['g_run', 10, 0.62, 1.08], ['z_run', 15, 0.36]], song: 'specter', need: 'zhgrbqy',
    brief: 'The bridge is out and something cold is walking on it. Find a way through the phase walls, then face what guards the far side.' },
  { id: 'ghost-server', name: 'Server Depths', mode: 'Area two', map: 'server', accent: '#5affe0', art: 'art-ghost', figure: [['g_ronin']], song: 'overdrive', need: 'zhgrbqy',
    brief: 'A shaft drops through the old server floors. The way on is too high for one jump, so search the bottom first.' },
  { id: 'ghost-vault', name: 'The Vault', mode: 'Area three', map: 'vault', accent: '#b9a4ff', art: 'art-ghost', figure: [['g_slash', 5]], song: 'defense', need: 'zhgrbqy',
    brief: 'Armoured blocks seal the vault from the inside. Climb the shaft above the hub to find a shot that can break them.' },
  { id: 'ghost-core', name: 'Ghost Core', mode: 'Area four', map: 'core', accent: '#d58bff', art: 'art-ghost', figure: [['g_boss']], song: 'quantum', need: 'zhgrbqy',
    brief: 'Three seals hold the red door shut, one down each wing. Behind it is the ghost that all the others came from.' },
  { id: 'ghost-grid', name: 'Blackout Grid', mode: 'Area five', map: 'grid', accent: '#ffd76a', art: 'art-server', figure: [['z_hack']], song: 'riot', need: 'zhgrbqy',
    brief: 'Every door here is locked by code. Hack the terminals to get through, and find a way to reach the nodes you cannot touch.' },
  { id: 'ghost-spire', name: 'Shadow Spire', mode: 'Area six', map: 'spire', accent: '#7fa8ff', art: 'art-ghost', figure: [['g_thrust', 2]], song: 'overdrive', need: 'zhgrbqy',
    brief: 'Climb the tower floor by floor. The bridges are switched off, and the ghosts know which way you have to come.' },
  { id: 'ghost-throne', name: 'Red Throne', mode: 'Area seven', map: 'throne', accent: '#ff5a60', art: 'art-red', figure: [['x_idle']], song: 'quantum', need: 'zhgrwxbqy',
    brief: 'The Red Widow raised these ghosts, and this is where she waits. Her shield will not break to a gun, so hack it.' },
  { id: 'ghost-vents', name: 'Vent Works', mode: 'Area eight', map: 'vents', accent: '#9be8a0', art: 'art-server', figure: [['z_slide', 2, 0.42, 1.55]], song: 'riot', need: 'zhgrsbqyu',
    brief: 'Red Widow fell, but her machine is still running somewhere below. The doors down there are sealed. The vents are not, and something dark has made its home there.' },
  { id: 'ghost-climb', name: 'Dead Drop', mode: 'Area nine', map: 'climb', accent: '#ffb46b', art: 'art-bridge', figure: [['z_wall', 0, 0.47, 1.35]], song: 'defense', need: 'zhgrkbqy',
    brief: 'The lifts are gone and the shafts are bare. Find something to hold on with, then climb. Red Widow\'s shadow is waiting at the top.' },
  { id: 'ghost-heart', name: 'Machine Heart', mode: 'Area ten', map: 'heart', accent: '#ff7ac0', art: 'art-red', figure: [['z_slam', 3, 0.47, 1.6]], song: 'quantum', need: 'zhgrpbqy',
    brief: 'This is what infects the streams. Break through the floors to reach it, take both seals, and put her ghost to rest.' },
].map(s => ({ ...s, Play: Ghost, goal: 1, unit: 'Area', lost: 'Signal lost', how: ['A and D or the arrows move, Space jumps, and J, F or a click fires. Hold S or the down arrow to crouch under shots and hit low targets, or press it on the run to slide. K kicks, W climbs ladders. Cloak, grenades and the detonator are found along the way. On a phone, use the buttons on screen.', 'Hold H at a terminal to hack it. That opens yellow doors and switches bridges on. New abilities open other paths, so go back to what stopped you.', 'Stations save your place and mend you. You have three lives. Gold shards raise your rank.'] }));
const DECK = [
  { id: 'deck-crawl', name: 'First Threads', mode: 'Fights 1 to 3', map: 'crawl', scene: 'bridge', accent: '#ff8a4d', art: 'art-blaze', figure: [['t_aim', 2]], song: 'specter', brief: 'The Shadow Widow horde sends its crawlers first. Learn the cards you have and pick up new ones.' },
  { id: 'deck-nest', name: 'The Nest', mode: 'Fights 4 to 6', map: 'nest', scene: 'server', accent: '#ff7ac8', art: 'art-server', figure: [['t_drone', 3]], song: 'overdrive', brief: 'They are breeding in the server hall, and a brood mother is behind it.' },
  { id: 'deck-agents', name: 'Widow Agents', mode: 'Fights 7 to 9', map: 'agents', scene: 'vault', accent: '#c79bff', art: 'art-bridge', figure: [['r_slash', 5]], song: 'riot', brief: 'Masked agents hold the vault. They hit harder than anything that crawls.' },
  { id: 'deck-captain', name: 'Horde Captain', mode: 'Fights 10 to 12', map: 'captain', scene: 'bridge', accent: '#ff6b86', art: 'art-blaze', figure: [['r_ronin']], song: 'riot', brief: 'A Widow Rat guards the captain who leads the last of the horde. Past them there is only her.' },
  { id: 'deck-widow', name: 'Red Widow', mode: 'The last fights', map: 'widow', scene: 'core', accent: '#ff3b46', art: 'art-red', figure: [['x_idle']], song: 'quantum', brief: 'She was a sister to you once, inside DED-HACK. Now she leads Shadow Widow, and her machine is infecting every binary stream.' },
].map((s, n) => ({ ...s, n, Play: Deck, goal: 3, unit: 'Fight', loops: false, lost: 'Deck broken', need: n === 4 ? 'trqwxb' : n === 3 ? 'trqbm' : 'trqb', how: ['You have 3 energy a turn. Click a card to play it, or tap it twice on a phone. Click a foe to aim at it.', 'The sign above a foe shows what it does next. Shield stops damage, but only until your next turn. Long fights get worse: from turn 9, every foe gains rage.', 'An infection puts Virus cards in your deck. Each one left in your hand costs you 2 when you end your turn, so spend energy to purge it.', 'Take a new card after each fight. Your deck carries on to the next stage.'] }));
const SWARM = [
  { id: 'swarm-bridge', name: 'Bridge Ambush', mode: 'Runners', scene: 'bridge', accent: '#ff8a4d', art: 'art-bridge', figure: [['t_kick', 3]], song: 'defense', brief: 'They are dropping from the helicopters on both sides of you. Hold the middle of the bridge.' },
  { id: 'swarm-server', name: 'Server Hall', mode: 'Throwers', scene: 'server', accent: '#5ab8ff', art: 'art-server', figure: [['t_spin', 3]], song: 'overdrive', brief: 'Some of them hang back and throw. Strike as the blade arrives and it goes back the way it came.' },
  { id: 'swarm-vault', name: 'Vault Doors', mode: 'Leapers', scene: 'vault', accent: '#c79bff', art: 'art-blaze', figure: [['t_side', 2]], song: 'riot', brief: 'Leapers jump over you each time you hit them. Watch which side they land on.' },
  { id: 'swarm-core', name: 'Widow Rat', mode: 'Final stand', scene: 'core', accent: '#ff3b46', art: 'art-blaze', figure: [['s_boss']], song: 'quantum', boss: true, brief: 'Shadow RAT has let the widow out. Get through his fighters and he comes himself.' },
  { id: 'swarm-night', name: 'Endless Night', mode: 'No last wave', scene: 'bridge', accent: '#a98bff', art: 'art-bridge', figure: [['s_run', 16, 0.68, 1.02], ['t_high', 2, 0.36]], song: 'riot', endless: true, goal: 8, brief: 'The shadows never stop, and every wave is bigger than the last. Pass wave 8 to clear it, then see how long you can hold.' },
].map((s, map) => ({ goal: 4, ...s, map, Play: Swarm, unit: 'Wave', lost: 'Overrun', need: 'tsb', how: ['Click or tap the side a fighter comes from, or use the left and right arrows.', 'Strike when they step onto the lit floor. Hitting nothing leaves you open and ends your chain.', 'Each wave you clear lets you pick a new power. Data Wave hits everyone, Spider Shield blocks everything, and hits charge Overclock, which slows time.'] }));
const PURGE = [
  { id: 'purge-tap', name: 'First Relay', mode: 'Three relays', accent: '#8fffd0', art: 'art-server', figure: [['t_laptop']], song: 'specter', brief: 'The infection has reached the outer streams. Join the relays before it spreads.' },
  { id: 'purge-lock', name: 'Locked Lines', mode: 'Bolted pieces', accent: '#7fd6ff', art: 'art-server', figure: [['t_drone', 2]], song: 'defense', brief: 'Some pieces are bolted down here. They already point the right way, so work outward from them.' },
  { id: 'purge-twin', name: 'Twin Nests', mode: 'Two infections', accent: '#ffb45e', art: 'art-red', figure: [['w_idle']], song: 'overdrive', brief: 'It is coming from two corners at once. Keep the pieces beside your signal clean.' },
  { id: 'purge-root', name: 'Root Stream', mode: 'The full board', accent: '#ff5a60', art: 'art-red', figure: [['w_bolt', 2]], song: 'riot', brief: 'This is the stream her machine feeds on. Take it back and the infection has nowhere left to go.' },
].map((s, map) => ({ ...s, map, Play: Purge, goal: 3, unit: 'Grid', lost: 'Stream infected', need: 'twx', how: ['Goal: light every numbered relay. Turn pieces so the green signal runs from the white diamond to each one. You do not have to fill the whole board.', 'When all the relays are lit, that grid is done. Three grids finish the stage.', 'Red pieces are infected and cut the signal. Press one twice to clean it. You lose if half the board is infected, or the diamond is.'] }));

/** The ways to play. Every mode is open from the start; its stages open one after another. */
export const MODES = [
  { id: 'breach', name: 'Core Breach', kind: 'Five hacks', text: 'Shoot, decrypt, link and defend, then face the eye.', art: 'art-server', focus: '58% 30%', accent: '#8fd8ff', stages: BREACH, end: 'The Quantum Entity is dark and its root is yours. DED-HACK holds the network.' },
  { id: 'ghost', name: 'Ghost Network', kind: 'Exploring', text: 'Explore haunted maps, hack doors, face the Red Widow.', art: 'art-ghost', focus: '72% 50%', accent: '#5affe0', stages: GHOST, end: 'Red Widow has fallen, her machine has stopped, and the ghosts have gone with it. The network is quiet.' },
  { id: 'deck', name: "Widow's Hand", kind: 'Card battles', text: 'Build a deck against the horde and the Red Widow.', art: 'art-red', focus: '48% 20%', accent: '#ff5a60', stages: DECK, end: 'The Red Widow is down and her machine is silent. The binary streams run clean again.' },
  { id: 'swarm', name: 'Shadow Swarm', kind: 'Fast brawl', text: 'Shadows rush in from both sides. Gain powers and hold.', art: 'art-bridge', focus: '50% 50%', accent: '#ff8a4d', stages: SWARM, end: 'The night is over.' },
  { id: 'purge', name: 'Stream Purge', kind: 'Puzzle', text: 'Join the relays before the infection spreads.', figure: [['t_laptop']], accent: '#8fffd0', stages: PURGE, end: 'Every relay is lit. The infection has no stream left to live in.' },
];
for (const m of MODES) m.stages.forEach((s, k) => { s.set = m; s.place = k; });
export const STAGES = MODES.flatMap(m => m.stages);
