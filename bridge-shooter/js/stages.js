// The whole campaign as data: six levels, each on its own bridge, with three stages. After a level's last stage a portal takes her to the next bridge.
// Every stage has its own road, webs, laptops, power-ups and small nexuses.
// A wave is {z: where it starts, foes: [kind, seconds after the start, side]}; side 1 comes from behind her, 2 drops from above.
// tier is the look and the tricks of the RATs: 0 soldiers, 1 smoke, 2 wraiths, 3 red binary ghosts. hp and dmg make them tougher.
const w=(z,...foes)=>({z,foes});
export const ABIL={push:{name:'Kinetic blast',key:'3',cd:6},shock:{name:'Pulse wave',key:'4',cd:10},bolt:{name:'Hex bolt',key:'5',cd:12},lift:{name:'Levitation (hold)',key:'T',cd:3.5}};
export const SHOTS=[null,
 {name:'Blue binary',c:'#62c4ff',core:'#e4f6ff',n:10,w:.045},
 {name:'Deep blue',c:'#1f62ff',core:'#9cc2ff',n:15,w:.07},
 {name:'Heavy blue',c:'#3a35ff',core:'#b9b4ff',n:18,w:.085,heavy:1},
 {name:'Split binary',c:'#2fa0ff',core:'#dff2ff',n:13,w:.06,heavy:1,fan:3},
 {name:'Chain binary',c:'#7a3cff',core:'#eaddff',n:20,w:.09,heavy:1,chain:3}];
export const TIERS=['Soldiers','Smoke','Wraiths','Red binary ghosts'];
// where the road is covered: x, z, kind (0 concrete, 1 steel). Nodes are the small RAT Nexuses. Webs are [x, z, width, length].
const GATE={type:'gate',cars:[[4.8,-133,.9,'#38424c']],cover:[[-2.2,-165],[2.2,-165,1],[0,-175],[-3.1,-178,1],[2.9,-174]],rows:[],girders:[],barrels:[[1,-139],[-3.6,-155],[.3,-161],[-3.9,-162],[3.8,-165],[-3.7,-165.5],[2.2,-180],[-1.3,-184]]};
export const LEVELS=[
 {name:'Harbor crossing',sub:'Suspension bridge',type:'cable',stages:[
  {name:'Entry road',type:'cable',tier:0,hp:1,dmg:1,from:9,gate:-50,nodes:[[0,-42]],
  waves:[w(0,['blade',.3],['blade',1.8],['blade',3.2],['blade',5]),w(-16,['blade',.3],['gunner',1],['blade',2.6],['blade',4],['gunner',5.5]),w(-27,['blade',.3],['blade',1.5],['gunner',2],['blade',5,1],['blade',6.4,1])],
  cover:[[-2.6,-8],[2.4,-12],[-1,-21],[3,-25,1],[-3,-31]],rows:[-35],girders:[],barrels:[[1.2,-9],[-3.6,-15],[3.6,-19],[-2.6,-26.5],[1.6,-32],[-3.9,-40]],cars:[[-4.8,-9,.25,'#3d4b5c'],[4.9,-22,-.5,'#5a3030'],[4.6,-46,.3,'#2f4450']],power:[['hp',2.6,-30]],
  gives:{ab:['push']},got:'Kinetic blast unlocked'},
  {name:'Toll lanes',type:'cable',tier:0,hp:1,dmg:1,from:9,gate:-52,nodes:[[-3,-22],[2.8,-44]],
  waves:[w(0,['blade',.3],['gunner',1.5],['blade',3],['blade',4.5,1]),w(-16,['gunner',.3],['gunner',1.8],['blade',3],['blade',4]),w(-32,['blade',.3,1],['blade',1.2,1],['gunner',2.5],['blade',4])],
  cover:[[2.6,-6,1],[-2.5,-11],[1.4,-18,1],[-.6,-28],[2.9,-33],[-2.6,-38,1]],rows:[],girders:[],barrels:[[-3.7,-7],[3.7,-14],[-.4,-22.5],[3.6,-27],[-3.7,-33]],cars:[[4.8,-9,.15,'#3d4b5c'],[-4.8,-16,-.2,'#4b4a44'],[4.9,-37,.6,'#2f4450']],power:[['shield',-2.8,-29]],
  gives:{},got:'One upgrade point'},
  {name:'Broken span',type:'cable',tier:0,hp:1.05,dmg:1,from:9,gate:-56,nodes:[[3,-26],[-2.8,-48]],
  waves:[w(0,['blade',.3,2],['blade',.8,2],['gunner',2]),w(-17,['heavy',.5],['blade',2.5],['gunner',4]),w(-36,['blade',.3],['gunner',1],['blade',2.4,1],['heavy',4],['spider',5])],
  cover:[[0,-7],[-2.7,-14,1],[2.5,-19],[-1.2,-30],[2.8,-36,1],[-2.9,-40]],rows:[-33.5],girders:[-22],barrels:[[3.7,-5],[-3.6,-10],[-3.7,-28],[1,-41],[3.6,-46]],cars:[[-4.8,-5,.3,'#5a3030'],[4.9,-15,-.4,'#3d4b5c'],[-4.9,-35,1,'#41424c']],power:[['hp',2.8,-38],['rapid',-3,-18]],
  gives:{lv:2},got:'Deep blue shots'}]},
 {name:'Burning arch',sub:'Steel arch on fire',type:'arch',stages:[
  {name:'First flames',type:'arch',tier:0,hp:1.05,dmg:1,from:9,gate:-50,nodes:[[2.9,-40]],
  waves:[w(0,['blade',.3],['gunner',1.2],['blade',2.6,2]),w(-15,['heavy',.4],['blade',2],['blade',3.5,1]),w(-28,['gunner',.3],['gunner',1.6],['blade',3],['blade',4,2],['spider',5,2])],
  cover:[[-2.5,-7],[2.4,-12,1],[-.5,-20],[2.8,-25],[-2.8,-31,1]],rows:[],girders:[],barrels:[[3.6,-6],[-3.6,-13],[1,-16],[-3.7,-25],[.4,-34],[3.7,-33]],cars:[[4.7,-18,.5,'#4b4a44'],[-4.8,-27,-.8,'#2f4450']],power:[['over',-2.8,-35]],
  gives:{ab:['lift']},got:'Kinetic levitation unlocked'},
  {name:'Falling steel',type:'arch',tier:1,hp:1.05,dmg:1,from:9,gate:-60,nodes:[[-3,-30],[2.8,-52]],
  waves:[w(0,['blade',.3,2],['blade',1,2],['blade',2.5,2]),w(-17,['gunner',.3],['heavy',1],['blade',3],['spider',4],['spider',4.6]),w(-36,['blade',.3,1],['gunner',1],['gunner',2.5],['heavy',4])],
  cover:[[2.6,-8,1],[-2.5,-12],[0,-24],[2.9,-33,1],[-2.6,-40],[1,-45,1]],rows:[],girders:[-18.5],barrels:[[-3.6,-5],[3.7,-14],[3.6,-26],[-.6,-32],[-3.7,-45],[0,-51]],cars:[[-4.8,-9,.9,'#54402c'],[4.9,-41,-.4,'#41424c']],power:[['hp',2.8,-29]],
  gives:{},got:'One upgrade point'},
  {name:'Heart of the fire',type:'arch',tier:1,hp:1.05,dmg:1,from:9,gate:-68,nodes:[[-3,-24],[2.9,-58]],
  waves:[w(0,['blade',.3,2],['blade',.9,2],['gunner',2],['blade',5]),w(-16,['blade',.3],['gunner',1.4],['gunner',3.4],['blade',5,1]),w(-34,['heavy',.5],['blade',2],['gunner',3],['blade',5,1]),w(-46,['blade',.2,2],['blade',.5,2],['heavy',1.5],['gunner',3],['blade',6,1],['spider',4,2],['spider',4.5,2])],
  cover:[[2.5,-8],[-2.4,-14,1],[2.6,-22,1],[0,-31],[-2.5,-48],[1.6,-50,1]],rows:[-38],girders:[-28.5],barrels:[[-.4,-12],[3.7,-17],[3.5,-27],[-3.5,-33],[-2.9,-33.6],[2.2,-43],[-3.7,-53],[-.6,-57]],cars:[[-4.9,-6,1.1,'#4b4a44'],[4.6,-13,.3,'#2f4450'],[5,-36,-1.2,'#41424c'],[-4.7,-44,.5,'#54402c']],power:[['over',-2.8,-18],['hp',3,-42]],
  gives:{lv:3},got:'Heavy blue shots'}]},
 {name:'Skyway',sub:'Open skyway',type:'stay',stages:[
  {name:'High wind',type:'stay',tier:1,hp:1.1,dmg:1,from:9,gate:-52,nodes:[[-3,-42]],
  waves:[w(0,['blade',.3],['gunner',1],['heli',3]),w(-16,['gunner',.3],['gunner',1.5],['blade',3],['blade',4,1],['spider',4.5,2]),w(-30,['heli',.3],['blade',2],['blade',3],['gunner',4.5])],
  cover:[[2.6,-6],[-2.6,-12,1],[.8,-19],[-2.9,-25],[2.7,-30,1]],rows:[],girders:[],barrels:[[-3.6,-7],[3.7,-15],[-.5,-27],[3.6,-37]],cars:[[-4.8,-34,.5,'#38424c']],laps:[[3.2,-22]],power:[['rapid',-2.7,-18],['shield',-.4,-29],['hp',2.8,-35]],
  gives:{ab:['shock']},got:'Pulse wave unlocked'},
  {name:'Cross fire',type:'stay',tier:1,hp:1.1,dmg:1,from:9,gate:-62,nodes:[[3,-24],[-3,-54]],
  waves:[w(0,['blade',.3,2],['gunner',1],['gunner',2.5],['blade',4]),w(-18,['gunship',.5],['blade',3],['blade',5,1]),w(-38,['heavy',.3],['heli',2],['gunner',4],['blade',6,2],['spider',5],['spider',5.6])],
  cover:[[-2.6,-7,1],[2.7,-12],[-.8,-17],[-2.8,-29,1],[2.5,-35],[0,-44,1]],rows:[-40],girders:[],barrels:[[3.6,-6],[-3.7,-15],[1,-26],[3.7,-41],[-3.6,-46]],cars:[[4.9,-47,.3,'#2f4450']],laps:[[-3.2,-20]],power:[['cell',2.8,-31],['shield',-2.7,-37]],
  gives:{},got:'One upgrade point'},
  {name:'Air raid',type:'stay',tier:1,hp:1.1,dmg:1,from:9,gate:-76,nodes:[[3,-32],[-3,-64]],
  waves:[w(0,['blade',.3,2],['blade',.8,2],['gunner',2],['heli',4]),w(-18,['gunship',.5],['blade',3],['gunner',5],['blade',8,1]),w(-38,['heli',.5],['heli',5],['blade',3],['heavy',5],['gunner',8],['spider',6,2],['spider',6.5,2]),w(-54,['gunship',.5],['blade',3],['heavy',5],['heli',9],['blade',11,1],['gunner',13])],
  cover:[[-2.7,-7],[2.8,-11,1],[0,-22],[-3,-26,1],[2.6,-41],[-2.4,-47,1],[.4,-58]],rows:[-51],girders:[],barrels:[[-3.6,-4],[3.6,-20],[.9,-30],[3.4,-45],[3.9,-45.7],[-3.6,-56]],cars:[[4.8,-37,.9,'#38424c']],laps:[[-3.2,-15],[3.2,-49]],power:[['rapid',2.6,-25],['shield',-2.6,-42],['cell',0,-62]],
  gives:{lv:4},got:'Split binary shots'}]},
 {name:'Widow\'s viaduct',sub:'Stone viaduct under webs',type:'web',stages:[
  {name:'First threads',type:'web',tier:1,hp:1.12,dmg:1.05,from:9,gate:-54,nodes:[[3,-44]],
  waves:[w(0,['spider',.3],['spider',1.5],['blade',3]),w(-17,['spider',.3,2],['gunner',1.5],['spider',3,2],['blade',4]),w(-32,['spider',.3],['spider',1],['heavy',2.5],['gunner',4])],
  cover:[[-2.5,-7],[2.6,-13,1],[-2.7,-21],[.6,-27,1],[2.7,-34]],rows:[],girders:[],barrels:[[3.6,-5],[-3.6,-14],[-.8,-23],[-3.6,-35],[1.2,-41]],cars:[],webs:[[1.5,-10,6,5],[-1.5,-25,7,5],[1,-38,7,5]],power:[['hp',-2.9,-30]],
  gives:{ab:['bolt']},got:'Hex bolt unlocked'},
  {name:'The nest',type:'web',tier:2,hp:1.15,dmg:1.05,from:9,gate:-64,nodes:[[-3,-28],[3,-54]],
  waves:[w(0,['blade',.3],['spider',1],['spider',2],['gunner',3.5]),w(-19,['brood',.5],['blade',3],['spider',5,2]),w(-40,['spider',.3,1],['spider',.8,1],['gunner',2],['blade',3],['heavy',5])],
  cover:[[2.5,-8,1],[-2.6,-13],[2.7,-23],[-.4,-34,1],[2.6,-40],[-2.7,-46,1]],rows:[],girders:[],barrels:[[-3.6,-6],[3.6,-17],[.6,-25],[3.7,-35],[-3.6,-41],[0,-50]],cars:[],webs:[[-1.8,-17,7,5],[1.6,-30,6,5],[-1,-38,8,5],[1.2,-48,7,5]],power:[['slow',2.9,-28],['hp',-2.9,-51]],
  gives:{},got:'One upgrade point'},
  {name:'Widow\'s web',type:'web',tier:2,hp:1.15,dmg:1.1,from:9,gate:-84,nodes:[[-3,-22],[3,-46],[-2.6,-72]],
  waves:[w(0,['spider',.3],['spider',1.2],['blade',2.5],['spider',4,2]),w(-18,['spider',.3,2],['spider',1,2],['blade',2],['gunner',3],['spider',5]),w(-38,['brood',.5],['blade',3],['spider',5,1],['blade',7]),w(-58,['brood',.5,2],['blade',2],['blade',3,1],['gunner',4],['spider',6,2],['spider',6.5,2],['heavy',8])],
  cover:[[2.5,-6],[-2.4,-15,1],[2.6,-27],[-2.2,-38],[0,-56,1],[2.7,-66]],rows:[],girders:[],barrels:[[3.6,-12],[-.5,-24],[-3.6,-34],[1.2,-47],[3.7,-61],[.5,-70]],cars:[],webs:[[-1.5,-10,7,5],[2,-19,6,5],[0,-32,9,6],[-2,-43,6,5],[1.5,-52,8,5],[-1,-64,9,6],[2,-76,6,5]],power:[['slow',0,-28],['hp',-3,-50],['shield',3.2,-70]],
  gives:{lv:5},got:'Chain binary shots'}]},
 {name:'Ghost line',sub:'Railway bridge in the snow',type:'rail',stages:[
  {name:'Cold signal',type:'rail',tier:2,hp:1.18,dmg:1.1,from:9,gate:-56,nodes:[[-3,-22],[3,-46]],
  waves:[w(0,['blade',.3],['blade',1.4],['gunner',3]),w(-17,['gunner',.3],['blade',1.5],['heavy',3],['blade',5,1]),w(-33,['heli',.5],['blade',2],['gunner',4],['blade',6,2],['spider',5],['spider',5.6])],
  cover:[[2.5,-7,1],[-2.5,-12],[1.2,-20],[2.7,-28],[-2.6,-33,1],[0,-39]],rows:[],girders:[],barrels:[[-3.6,-6],[3.6,-15],[-.8,-26],[3.6,-34],[-3.6,-42]],cars:[[5.3,-18,0,'#2c3a44',1],[-5.3,-38,0,'#4a2a22',1]],power:[['rapid',2.9,-24],['hp',-2.9,-37]],
  gives:{},got:'One upgrade point'},
  {name:'Whiteout',type:'rail',tier:3,hp:1.2,dmg:1.1,from:9,gate:-66,nodes:[[3,-20],[-3,-40],[2.8,-58]],
  waves:[w(0,['blade',.3,2],['blade',1,2],['gunner',2.5]),w(-20,['gunship',.5],['blade',2.5],['gunner',5]),w(-42,['heavy',.3],['blade',2],['spider',3],['spider',4],['gunner',6],['brood',8,2])],
  cover:[[-2.5,-8],[2.6,-13,1],[-.6,-25],[2.7,-31,1],[-.4,-37],[2.5,-46],[-2.7,-50,1]],rows:[],girders:[-33.5],barrels:[[3.6,-5],[-3.6,-16],[3.6,-27],[.8,-43],[-3.6,-54]],cars:[[-5.3,-26,0,'#33403a',1],[5.3,-51,0,'#4a2a22',1]],laps:[[-3.2,-15]],power:[['over',-2.8,-28],['cell',2.9,-38],['hp',-2.9,-46]],
  gives:{},got:'One upgrade point'},
  {name:'Ghost train',type:'rail',tier:3,hp:1.2,dmg:1.15,from:9,gate:-92,nodes:[[3,-16],[-3,-36],[3,-56],[0,-80]],
  waves:[w(0,['blade',.3],['blade',1.4],['gunner',3],['blade',5,1],['spider',5.5],['spider',6]),w(-22,['blade',.3,2],['gunship',1],['gunner',4],['blade',6],['blade',8,1]),w(-44,['heavy',.5],['blade',3],['gunner',5],['brood',9,2]),w(-64,['heavy',.3],['heavy',2],['blade',4,1],['gunner',5],['blade',7],['heli',8])],
  cover:[[-2.4,-9,1],[2.4,-23],[-2.6,-26,1],[2.5,-46],[0,-61,1],[-2.8,-70]],rows:[-50],girders:[-29.5,-74],barrels:[[-3.6,-13],[3.7,-32],[.8,-40],[-3.6,-58],[3.6,-67],[-1.8,-79]],cars:[[5.3,-38,0,'#4a2a22',1],[-5.3,-52,0,'#2c3a44',1],[5.3,-71,0,'#33403a',1]],laps:[[-3.2,-20]],webs:[[-1.6,-54,5,5]],power:[['over',0,-26],['cell',-3,-45],['shield',3,-62],['hp',-3,-76]],
  gives:{},got:'The way to the RAT Nexus is open'}]},
 {name:'RAT Nexus',sub:'The gate',type:'gate',stages:[
  {name:'RAT Nexus',...GATE,tier:2,hp:1.1,dmg:1,from:-140,laps:[[-3.4,-149]],power:[['over',2.8,-150],['cell',-3.9,-176],['hp',3.9,-163]],waves:[w(-152,['blade',.3],['gunner',1],['heavy',2],['blade',4,1],['blade',4.6,1]),w(-160,['gunner',.3],['spider',1],['blade',2,2],['blade',2.5,2],['heavy',4])],boss:'nexus'},
  {name:'Red Widow',...GATE,tier:2,hp:1.1,dmg:1,from:-172,arena:true,power:[['shield',3.8,-158],['hp',-3.8,-184]],waves:[w(-172,['blade',.3,1],['spider',1,1],['gunner',2,1],['blade',4],['blade',4.6]),w(-172,['heavy',.3,1],['gunner',1.5,1],['spider',3],['blade',5,1])],boss:'widow'},
  {name:'Dark Red Widow',...GATE,tier:3,hp:1.15,dmg:1,from:-172,arena:true,laps:[[3.4,-155]],power:[['over',-3.8,-158],['hp',3.8,-184]],waves:[w(-172,['gunship',.3],['blade',2,1],['blade',3],['gunner',5]),w(-172,['heavy',.3],['brood',1,1],['gunner',3],['blade',6,2],['blade',6.5,2])],boss:'dark'}]}
];
// one list of every stage in order. lv: its level, n: its place in the level, end: a portal leads on from it
export const STAGES=LEVELS.flatMap((L,lv)=>L.stages.map((s,n)=>Object.assign(s,{lv,n,end:n===L.stages.length-1&&lv<LEVELS.length-1})));
const first=lv=>STAGES.findIndex(s=>s.lv===lv);
export const GATE_STAGE=first(5);                    // where the RAT Nexus stands
export const ARENA_STAGE=GATE_STAGE+1;
export const BOSSES=[{name:'Shield captains',foes:[['heavy',.3],['heavy',1],['heavy',2,1]]},{name:'Widow queens',foes:[['brood',.3],['brood',2,1],['spider',3]]},{name:'Armored helicopters',foes:[['gunship',.3],['gunship',4]]},{name:'Red Widow',foes:[['widow',.5,1]]},{name:'RAT Nexus',foes:[['nexus',.3]]},{name:'Dark Red Widow',foes:[['dark',.5]]}];
export const ARENA=[-186,-152];                    // the fighting ground in front of the nexus gate
export const DISRUPT=['push','shock','bolt'];       // which ability breaks the big nexus open after each terminal
export const NTERM=[[3.3,-181],[-3.3,-170],[3.3,-157]];
// the free practice range for each type of bridge: stage number
export const RANGES=LEVELS.map((L,i)=>i<5?first(i)+2:first(5));
