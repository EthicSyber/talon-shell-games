// The whole campaign as data. Every stage is its own bridge with its own road, webs, laptops, power-ups and small nexuses.
// A wave is {z: where it starts, foes: [kind, seconds after the start, side]}; side 1 comes from behind her, 2 drops from above.
// tier is the look and the tricks of the RATs: 0 soldiers, 1 smoke, 2 wraiths, 3 red binary ghosts. hp and dmg make them tougher.
const w=(z,...foes)=>({z,foes});
export const ABIL={push:{name:'Kinetic push',key:'3',cd:6},shock:{name:'Shockwave',key:'4',cd:10},bolt:{name:'Binary lightning',key:'5',cd:12},lift:{name:'Levitation (hold)',key:'T',cd:3.5}};
export const SHOTS=[null,
 {name:'Blue binary',c:'#62c4ff',core:'#e4f6ff',n:10,w:.045},
 {name:'Deep blue',c:'#1f62ff',core:'#9cc2ff',n:15,w:.07},
 {name:'Heavy blue',c:'#3a35ff',core:'#b9b4ff',n:18,w:.085,heavy:1},
 {name:'Split binary',c:'#2fa0ff',core:'#dff2ff',n:13,w:.06,heavy:1,fan:3},
 {name:'Chain binary',c:'#7a3cff',core:'#eaddff',n:20,w:.09,heavy:1,chain:3}];
export const TIERS=['Soldiers','Smoke','Wraiths','Red binary ghosts'];
// where the road is covered: x, z, kind (0 concrete, 1 steel). Nodes are the small RAT Nexuses. Webs are [x, z, width, length].
const GATE={type:'gate',cars:[[4.8,-133,.9,'#38424c']],cover:[[-2.2,-165],[2.2,-165,1],[0,-175],[-3.1,-178,1],[2.9,-174]],rows:[],girders:[],barrels:[[1,-139],[-3.6,-155],[.3,-161],[-3.9,-162],[3.7,-169],[-.9,-170.5],[2.2,-180],[-1.3,-184]]};
export const STAGES=[
 {name:'Entry road',sub:'Suspension bridge',type:'cable',tier:0,hp:1,dmg:1,from:9,gate:-50,nodes:[[0,-42]],
  waves:[w(0,['blade',.3],['blade',1.8],['blade',3.2],['blade',5]),w(-16,['blade',.3],['gunner',1],['blade',2.6],['blade',4],['gunner',5.5]),w(-27,['blade',.3],['blade',1.5],['gunner',2],['blade',5,1],['blade',6.4,1])],
  cover:[[-2.6,-8],[2.4,-12],[-1,-21],[3,-25,1],[-3,-31]],rows:[-35],girders:[],barrels:[[1.2,-9],[-3.6,-15],[3.6,-19],[-2.6,-26.5],[1.6,-32],[-3.9,-40]],cars:[[-4.8,-9,.25,'#3d4b5c'],[4.9,-22,-.5,'#5a3030'],[4.6,-46,.3,'#2f4450']],power:[['hp',2.6,-30]],
  gives:{lv:2,ab:['push']},got:'Deep blue shots and kinetic push'},
 {name:'Burning arch',sub:'Steel arch bridge on fire',type:'arch',tier:1,hp:1.05,dmg:1,from:9,gate:-68,nodes:[[-3,-24],[2.9,-58]],
  waves:[w(0,['blade',.3,2],['blade',.9,2],['gunner',2],['blade',5]),w(-16,['blade',.3],['gunner',1.4],['gunner',3.4],['blade',5,1]),w(-34,['heavy',.5],['blade',2],['gunner',3],['blade',5,1]),w(-46,['blade',.2,2],['blade',.5,2],['heavy',1.5],['gunner',3],['blade',6,1])],
  cover:[[2.5,-8],[-2.4,-14,1],[2.6,-22,1],[0,-31],[-2.5,-48],[1.6,-50,1]],rows:[-38],girders:[-28.5],barrels:[[-.4,-12],[3.7,-17],[3.5,-27],[-3.5,-33],[-2.9,-33.6],[2.2,-43],[-3.7,-53],[-.6,-57]],cars:[[-4.9,-6,1.1,'#4b4a44'],[4.6,-13,.3,'#2f4450'],[5,-36,-1.2,'#41424c'],[-4.7,-44,.5,'#54402c']],power:[['over',-2.8,-18],['hp',3,-42]],
  gives:{lv:3,ab:['lift']},got:'Heavy blue charged shots and kinetic levitation'},
 {name:'Air raid',sub:'Open skyway',type:'stay',tier:1,hp:1.1,dmg:1,from:9,gate:-76,nodes:[[3,-32],[-3,-64]],
  waves:[w(0,['blade',.3,2],['blade',.8,2],['gunner',2],['heli',4]),w(-18,['gunship',.5],['blade',3],['gunner',5],['blade',8,1]),w(-38,['heli',.5],['heli',5],['blade',3],['heavy',5],['gunner',8]),w(-54,['gunship',.5],['blade',3],['heavy',5],['heli',9],['blade',11,1],['gunner',13])],
  cover:[[-2.7,-7],[2.8,-11,1],[0,-22],[-3,-26,1],[2.6,-41],[-2.4,-47,1],[.4,-58]],rows:[-51],girders:[],barrels:[[-3.6,-4],[3.6,-20],[.9,-30],[3.4,-45],[3.9,-45.7],[-3.6,-56]],cars:[[4.8,-37,.9,'#38424c']],laps:[[-3.2,-15],[3.2,-49]],power:[['rapid',2.6,-25],['shield',-2.6,-42],['cell',0,-62]],
  gives:{lv:4,ab:['shock']},got:'Split binary shots and the shockwave'},
 {name:"Widow's viaduct",sub:'Stone viaduct under webs',type:'web',tier:2,hp:1.15,dmg:1.1,from:9,gate:-84,nodes:[[-3,-22],[3,-46],[-2.6,-72]],
  waves:[w(0,['spider',.3],['spider',1.2],['blade',2.5],['spider',4,2]),w(-18,['spider',.3,2],['spider',1,2],['blade',2],['gunner',3],['spider',5]),w(-38,['brood',.5],['blade',3],['spider',5,1],['blade',7]),w(-58,['brood',.5,2],['blade',2],['blade',3,1],['gunner',4],['spider',6,2],['spider',6.5,2],['heavy',8])],
  cover:[[2.5,-6],[-2.4,-15,1],[2.6,-27],[-2.2,-38],[0,-56,1],[2.7,-66]],rows:[],girders:[],barrels:[[3.6,-12],[-.5,-24],[-3.6,-34],[1.2,-47],[3.7,-61],[.5,-70]],cars:[],webs:[[-1.5,-10,7,5],[2,-19,6,5],[0,-32,9,6],[-2,-43,6,5],[1.5,-52,8,5],[-1,-64,9,6],[2,-76,6,5]],power:[['slow',0,-28],['hp',-3,-50],['shield',3.2,-70]],
  gives:{lv:5,ab:['bolt']},got:'Chain binary shots and binary lightning'},
 {name:'Ghost line',sub:'Railway bridge in the snow',type:'rail',tier:3,hp:1.2,dmg:1.15,from:9,gate:-92,nodes:[[3,-16],[-3,-36],[3,-56],[0,-80]],
  waves:[w(0,['blade',.3],['blade',1.4],['gunner',3],['blade',5,1]),w(-22,['blade',.3,2],['gunship',1],['gunner',4],['blade',6],['blade',8,1]),w(-44,['heavy',.5],['blade',3],['gunner',5],['brood',9,2]),w(-64,['heavy',.3],['heavy',2],['blade',4,1],['gunner',5],['blade',7],['heli',8])],
  cover:[[-2.4,-9,1],[2.4,-23],[-2.6,-26,1],[2.5,-46],[0,-61,1],[-2.8,-70]],rows:[-50],girders:[-29.5,-74],barrels:[[-3.6,-13],[3.7,-32],[.8,-40],[-3.6,-58],[3.6,-67],[-1.8,-79]],cars:[[5.3,-38,0,'#4a2a22',1],[-5.3,-52,0,'#2c3a44',1],[5.3,-71,0,'#33403a',1]],laps:[[-3.2,-20]],webs:[[-1.6,-54,5,5]],power:[['over',0,-26],['cell',-3,-45],['shield',3,-62],['hp',-3,-76]],
  gives:{},got:'The gate to the RAT Nexus is open'},
 {name:'RAT Nexus',sub:'The gate',...GATE,tier:2,hp:1.1,dmg:1,from:-140,laps:[[-3.4,-149]],power:[['over',2.8,-150],['cell',-3.9,-176],['hp',3.9,-163]],waves:[w(-152,['blade',.3],['gunner',1],['heavy',2],['blade',4,1],['blade',4.6,1]),w(-160,['gunner',.3],['spider',1],['blade',2,2],['blade',2.5,2],['heavy',4])],boss:'nexus'},
 {name:'Red Widow',sub:'The gate',...GATE,tier:2,hp:1.1,dmg:1,from:-172,arena:true,power:[['shield',3.8,-158],['hp',-3.8,-184]],waves:[w(-172,['blade',.3,1],['spider',1,1],['gunner',2,1],['blade',4],['blade',4.6]),w(-172,['heavy',.3,1],['gunner',1.5,1],['spider',3],['blade',5,1])],boss:'widow'},
 {name:'Dark Red Widow',sub:'The gate',...GATE,tier:3,hp:1.15,dmg:1,from:-172,arena:true,laps:[[3.4,-155]],power:[['over',-3.8,-158],['hp',3.8,-184]],waves:[w(-172,['gunship',.3],['blade',2,1],['blade',3],['gunner',5]),w(-172,['heavy',.3],['brood',1,1],['gunner',3],['blade',6,2],['blade',6.5,2])],boss:'dark'},
];
export const ARENA_STAGE=6;
export const BOSSES=[{name:'Shield captains',foes:[['heavy',.3],['heavy',1],['heavy',2,1]]},{name:'Brood mothers',foes:[['brood',.3],['brood',2,1],['spider',3]]},{name:'Armored helicopters',foes:[['gunship',.3],['gunship',4]]},{name:'Red Widow',foes:[['widow',.5,1]]},{name:'RAT Nexus',foes:[['nexus',.3]]},{name:'Dark Red Widow',foes:[['dark',.5]]}];
export const ARENA=[-186,-152];                    // the fighting ground in front of the nexus gate
export const DISRUPT=['push','shock','bolt'];       // which ability breaks the big nexus open after each terminal
export const NTERM=[[3.3,-181],[-3.3,-170],[3.3,-157]];
// the free practice range for each type of bridge: stage number
export const RANGES=[0,1,2,3,4,5];
