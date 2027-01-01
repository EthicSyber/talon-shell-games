// The whole campaign as data: where each stage starts, its waves, and what the terminal at its end gives Talon.
// A wave is {z: where it starts, foes: [kind, seconds after the start, side]}; side 1 comes from behind her, 2 drops from the cables.
const w=(z,...foes)=>({z,foes});
export const ABIL={push:{name:'Kinetic push',key:'3',cd:6},shock:{name:'Shockwave',key:'4',cd:10},bolt:{name:'Binary lightning',key:'5',cd:12}};
export const SHOTS=[null,{name:'Blue binary',c:'#62c4ff',core:'#e4f6ff',n:10,w:.045},{name:'Deep blue',c:'#1f62ff',core:'#9cc2ff',n:15,w:.07},{name:'Heavy blue',c:'#3a35ff',core:'#b9b4ff',n:18,w:.085}];
export const STAGES=[
 {name:'Entry road',from:9,waves:[w(0,['blade',.3],['blade',1.8],['blade',3.2],['blade',5]),w(-16,['blade',.3],['gunner',1],['blade',2.6],['blade',4],['gunner',5.5]),w(-27,['blade',.3],['blade',1.5],['gunner',2],['blade',5,1],['blade',6.4,1])],
  term:[3.3,-40],gate:-44,gives:{lv:2,ab:['push']},got:'Deep blue shots and kinetic push'},
 {name:'Burning wrecks',from:-46,waves:[w(-50,['blade',.3,2],['blade',.9,2],['gunner',2],['gunner',3.4],['blade',5]),w(-65,['heavy',.5],['blade',2],['gunner',3],['blade',5,1]),w(-74,['blade',.2,2],['blade',.5,2],['heavy',1.5],['gunner',3],['blade',6,1],['blade',6.6,1])],
  term:[3.3,-80],gate:-86,gives:{ab:['shock']},got:'Shockwave'},
 {name:'Air raid',from:-88,waves:[w(-98,['blade',.3,2],['blade',.8,2],['blade',1.4,2],['gunner',3]),w(-112,['gunship',.5],['blade',3],['gunner',5],['blade',8,1]),w(-127,['gunship',.5],['blade',3],['heavy',5],['heli',9],['blade',11,1],['gunner',13])],
  term:[-3.3,-140],gate:-146,gives:{lv:3,ab:['bolt']},got:'Heavy blue charged shot and binary lightning'},
 {name:'RAT Nexus',from:-148,waves:[w(-152,['blade',.3],['gunner',1],['heavy',2],['blade',4,1],['blade',4.6,1]),w(-160,['gunner',.3],['gunner',1],['blade',2,2],['blade',2.5,2],['heavy',4])],boss:'nexus'},
 {name:'Red Widow',from:-172,arena:true,waves:[w(-172,['blade',.3,1],['blade',1,1],['gunner',2,1],['blade',4],['blade',4.6]),w(-172,['heavy',.3,1],['gunner',1.5,1],['blade',3],['blade',5,1])],boss:'widow'},
 {name:'Dark Red Widow',from:-172,arena:true,waves:[w(-172,['gunship',.3],['blade',2,1],['blade',3],['gunner',5]),w(-172,['heavy',.3],['heavy',1,1],['gunner',3],['gunner',4,1],['blade',6,2],['blade',6.5,2])],boss:'dark'},
];
export const BOSSES=[{name:'Shield captains',foes:[['heavy',.3],['heavy',1],['heavy',2,1]]},{name:'Armored helicopters',foes:[['gunship',.3],['gunship',4]]},{name:'Red Widow',foes:[['widow',.5,1]]},{name:'RAT Nexus',foes:[['nexus',.3]]},{name:'Dark Red Widow',foes:[['dark',.5]]}];
export const ARENA=[-186,-152];                    // the fighting ground in front of the nexus gate
export const DISRUPT=['push','shock','bolt'];       // which ability breaks the nexus open after each terminal
export const NTERM=[[3.3,-181],[-3.3,-170],[3.3,-157]];
// concrete (0) and steel (1) barricades: x, z, kind. Rows across the road have to be jumped; a fallen girder has to be crawled under.
export const COVER=[[-2.6,-8],[2.4,-12],[-1,-21],[3,-25,1],[-3,-31],
 [2.5,-54],[-2.4,-56,1],[-2.5,-68],[2.6,-70,1],[0,-77],
 [-2.7,-103],[2.8,-107,1],[0,-117],[-3,-121,1],[2.6,-131],
 [-2.2,-165],[2.2,-165,1],[0,-175],[-3.1,-178,1],[2.9,-174]];
// red barrels: shoot one when RATs are close to it
export const BARRELS=[[1.2,-9],[-3.6,-15],[3.6,-19],[-2.6,-26.5],[1.6,-32],[-3.7,-43],[3.7,-52],[-.4,-57.5],[3.5,-64],[-3.5,-73],[-2.9,-73.6],[2.2,-79],[-3.6,-97],[3.6,-102],[.9,-112],[3.4,-119],[3.9,-119.7],[-3.6,-128],[1,-139],[-3.6,-155],[.3,-161],[-3.9,-162],[3.7,-169],[-.9,-170.5],[2.2,-180],[-1.3,-184]];
export const ROWS=[-35,-91],GIRDERS=[-60.5,-136];
