// What Talon can improve between stages. Every track has three steps and each step costs one upgrade point.
export const UP={
  gun:{name:'Binary pistol',c:'#3f8dff',steps:['Shots hit 20% harder','Shots hit 40% harder, and the binary glows brighter','Shots hit 60% harder, and every fifth shot is a free heavy one']},
  mag:{name:'Pistol cell',c:'#62c4ff',steps:['25 cells, faster reload','35 cells, faster reload','50 cells, fastest reload']},
  nade:{name:'Binary grenade',c:'#54e6ea',steps:['The blast reaches farther: keep more distance','A bigger and stronger blast','A second burst follows the first']},
  push:{name:'Kinetic blast',ab:'push',c:'#3dff8a',steps:['The wave is wider and goes farther','A second wave follows the first','The wave hits three times as hard']},
  shock:{name:'Pulse wave',ab:'shock',c:'#ff4fd8',steps:['The burst reaches farther','A second pulse follows the first','The pulse repairs her and gives her a small shield']},
  bolt:{name:'Hex bolt',ab:'bolt',c:'#5ff2ff',steps:['Jumps to three more enemies, from farther away','Hits 40% harder','Every enemy it hits freezes, then bursts']},
  lift:{name:'Levitation',ab:'lift',c:'#8fa8ff',steps:['Lifts from farther away and throws harder','Lifts Heavy RATs and widow queens too','What she throws lands with a shockwave']},
};
export const fresh=()=>({up:Object.fromEntries(Object.keys(UP).map(k=>[k,0])),pts:0});
export const cap=k=>[15,25,35,50][k.up.mag];
