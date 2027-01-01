// The bridges: six types, each built from boxes, beams and painted textures made here. No picture files.
import * as T from './three.module.min.js';
import * as fx from './fx.js';
const cv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t};
const rnd=(a,b)=>a+Math.random()*(b-a),PI=Math.PI;
export const glow=cv(128,128,(g)=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'#fff');r.addColorStop(.25,'#ffffffb0');r.addColorStop(1,'#fff0');g.fillStyle=r;g.fillRect(0,0,128,128)});
export const digits=cv(256,64,(g)=>{g.font='700 40px monospace';g.fillStyle='#fff';g.shadowColor='#fff';g.shadowBlur=8;g.fillText('0110101',8,46)});
// sky: top, middle, horizon. far: the light on the horizon. wx: what falls through the air.
export const TYPES={
  cable:{name:'Suspension bridge',fog:'#16283a',near:22,hemi:['#7e9dbd','#15181f',2.1],sun:['#9fc4e8',1.7],sky:['#0a1420','#1a2f44','#39556b'],far:'#ff6a2b',hill:['#1b3040','#111f2c'],sea:['#24405a','#0c1826'],wx:'rain'},
  arch:{name:'Steel arch, on fire',fog:'#3c1d16',near:18,hemi:['#c98a68','#24130f',2],sun:['#ffb37a',1.9],sky:['#160b10','#5a2318','#d2662c'],far:'#ffb04a',hill:['#3a1a18','#200f12'],sea:['#6a2f1e','#1c0d10'],wx:'ash'},
  stay:{name:'Open skyway',fog:'#2a4650',near:30,hemi:['#a5cdd0','#1b2428',2.3],sun:['#d6f3ee',1.9],sky:['#0e1f29','#2d5a63','#8fb5b2'],far:'#d8fff0',hill:['#2b4b54','#1b343d'],sea:['#3a636c','#12272e'],wx:'rain',storm:true},
  web:{name:'Stone viaduct in webs',fog:'#260c16',near:13,hemi:['#b0808c','#1c0a10',1.9],sun:['#ff8d86',1.5],sky:['#08040a','#2a0a18','#6d1824'],far:'#ff2f2a',hill:['#2a0d17','#16070e'],sea:['#3a101b','#10060a'],wx:'motes',moon:'#ff5a48'},
  rail:{name:'Railway in the snow',fog:'#37424f',near:20,hemi:['#c8d6e4','#30363e',2.2],sun:['#eef5ff',1.5],sky:['#151b27','#465468','#9fabb9'],far:'#ffd9b0',hill:['#4a5867','#323d4a'],sea:['#55626f','#232b35'],wx:'snow',moon:'#eef4ff'},
};TYPES.gate={...TYPES.cable,name:'The RAT Nexus gate'};
const hazeG={value:new T.Color()};export const haze=hazeG;           // the enemies fade into the same fog
const cache={};const keepTex=(k,f)=>cache[k]??=f();
function roadTex(type){return keepTex('road'+(type==='gate'?'cable':type),()=>{const t=cv(1024,1024,(g,w,h)=>{
  const base={cable:['#232c35','#2d3842','#1a222a'],arch:['#2b2422','#3a2f2b','#1b1615'],stay:['#36424a','#414e57','#2b363d'],web:['#33272d','#43343b','#21171c'],rail:['#39404a','#4b545f','#262c34']}[type]||['#232c35','#2d3842','#1a222a'];
  g.fillStyle=base[0];g.fillRect(0,0,w,h);for(let i=0;i<9000;i++){g.fillStyle=Math.random()<.5?base[1]:base[2];g.fillRect(rnd(0,w),rnd(0,h),rnd(1,4),rnd(1,3))}
  if(type==='web'){for(let r=0;r<16;r++)for(let c=0;c<14;c++){const x=c*74-(r%2)*37+rnd(-3,3),y=r*64+rnd(-3,3);g.fillStyle=`rgba(${Math.random()<.5?'110,84,94':'22,12,17'},${rnd(.08,.3)})`;g.beginPath();g.roundRect(x+4,y+4,66,56,9);g.fill();g.strokeStyle='#14090e';g.lineWidth=5;g.stroke()}
    for(let i=0;i<9;i++){const x=rnd(0,w),y=rnd(90,h-90);g.fillStyle='#5a101c55';g.beginPath();g.ellipse(x,y,rnd(40,120),rnd(14,46),0,0,7);g.fill()}return}
  if(type==='rail'){for(let y=10;y<h;y+=73){for(const q of[.29,.71]){g.fillStyle='#1d1512';g.fillRect(w*q-165,y+4,330,34);g.fillStyle='#3a2a22';g.fillRect(w*q-165,y,330,30);g.strokeStyle='#241914';g.lineWidth=2;for(let k=0;k<4;k++){g.beginPath();g.moveTo(w*q-165,y+rnd(3,28));g.lineTo(w*q+165,y+rnd(3,28));g.stroke()}}}
    for(const q of[.29,.71])for(const s of[-1,1]){const x=w*q+s*105;g.fillStyle='#12161b';g.fillRect(x-12,0,26,h);g.fillStyle='#8c9aa8';g.fillRect(x-7,0,14,h);g.fillStyle='#dfe9f2';g.fillRect(x-3,0,5,h)}
    for(let i=0;i<420;i++){const x=rnd(0,w),y=rnd(0,h);g.fillStyle=`rgba(226,236,245,${rnd(.08,.5)})`;g.beginPath();g.ellipse(x,y,rnd(8,46),rnd(4,16),0,0,7);g.fill()}return}
  for(let i=0;i<15;i++){const x=rnd(0,w),y=rnd(90,h-90),a=rnd(40,170),b=rnd(14,50);g.fillStyle=type==='arch'?'#120c0bAA':'#5f86a33a';g.beginPath();g.ellipse(x,y,a,b,0,0,7);g.fill();g.strokeStyle=type==='arch'?'#ff6a2a55':'#a8cbe033';g.lineWidth=2;g.stroke()}
  g.strokeStyle=type==='arch'?'#ff7a2c':'#11161b';g.lineWidth=3;for(let i=0;i<(type==='stay'?3:9);i++){let x=rnd(0,w),y=rnd(0,h);g.globalAlpha=type==='arch'?.55:1;g.beginPath();g.moveTo(x,y);for(let j=0;j<8;j++)g.lineTo(x+=rnd(-46,46),y+=rnd(4,40));g.stroke()}g.globalAlpha=1;
  if(type==='stay'){g.fillStyle='#e9f4f2';g.fillRect(44,0,10,h);g.fillRect(w-54,0,10,h);for(let y=0;y<h;y+=256)for(const x of[w*.35,w*.65]){g.fillRect(x-5,y+30,10,130)}g.fillStyle='#57f0e6';g.fillRect(20,0,7,h);g.fillRect(w-27,0,7,h)}
  else{g.fillStyle='#d9a629';g.globalAlpha=.85;g.fillRect(w/2-15,0,9,h);g.fillRect(w/2+6,0,9,h);g.globalAlpha=.6;g.fillStyle='#c9d3da';g.fillRect(50,0,9,h);g.fillRect(w-59,0,9,h)}
  g.globalAlpha=1;g.fillStyle='#10161c';g.fillRect(0,0,w,14);g.fillStyle='#46545f';g.fillRect(0,14,w,4)});t.wrapT=T.RepeatWrapping;t.repeat.set(1,35);t.anisotropy=8;return t})}
function skyTex(type){const Y=TYPES[type];return keepTex('sky'+(type==='gate'?'cable':type),()=>cv(2048,512,(g,w,h)=>{g.scale(.5,.5);w*=2;h*=2;
  const hz=h*.62,s=g.createLinearGradient(0,0,0,hz);s.addColorStop(0,Y.sky[0]);s.addColorStop(.6,Y.sky[1]);s.addColorStop(1,Y.sky[2]);g.fillStyle=s;g.fillRect(0,0,w,hz);
  const dk=new T.Color(Y.sky[0]).getStyle().replace('rgb(','').replace(')',''),lt=new T.Color(Y.sky[2]).getStyle().replace('rgb(','').replace(')','');
  // straight ahead is u = .75
  if(Y.moon){const x=w*.765,y=hz*.5,r=type==='web'?120:62,k=g.createRadialGradient(x,y,r*.6,x,y,r*4);k.addColorStop(0,Y.moon+'77');k.addColorStop(1,Y.moon+'00');g.fillStyle=k;g.fillRect(x-r*4,y-r*4,r*8,r*8);g.fillStyle=Y.moon;g.beginPath();g.arc(x,y,r,0,7);g.fill();for(let i=0;i<16;i++){const a=rnd(0,7),q=rnd(0,r*.8);g.fillStyle=Y.sky[1]+'44';g.beginPath();g.arc(x+Math.cos(a)*q,y+Math.sin(a)*q,rnd(4,r*.22),0,7);g.fill()}}
  for(let i=0;i<170;i++){const x=rnd(0,w),y=rnd(0,hz*.85),rw=rnd(90,420),rh=rnd(14,54);g.fillStyle=`rgba(${Math.random()<.6?dk:lt},${rnd(.06,.22)})`;for(const o of[-w,0,w]){g.beginPath();g.ellipse(x+o,y,rw,rh,0,0,7);g.fill()}}
  const k=g.createRadialGradient(w*.75,hz,0,w*.75,hz,720);k.addColorStop(0,Y.far+'66');k.addColorStop(1,Y.far+'00');g.fillStyle=k;g.fillRect(0,0,w,hz);
  for(const[c,b,a]of[[Y.hill[0],46,34],[Y.hill[1],16,26]]){g.fillStyle=c;g.beginPath();g.moveTo(0,hz);for(let x=0;x<=w;x+=8){const q=x/w*PI*2;g.lineTo(x,hz-b-a*(Math.sin(q*3+b)+.5*Math.sin(q*7)+.3*Math.sin(q*17)))}g.lineTo(w,hz);g.fill()}
  if(type==='stay')for(let i=0;i<90;i++){const x=rnd(0,w),H=rnd(20,110);g.fillStyle=Y.hill[1];g.fillRect(x,hz-H,rnd(14,40),H);g.fillStyle='#ffe9b0aa';for(let j=0;j<5;j++)g.fillRect(x+rnd(2,26),hz-rnd(6,H),3,3)}
  if(type!=='web')for(let i=0;i<430;i++){const x=(i%3?rnd(.02,.3):rnd(.5,1))*w;g.fillStyle=Math.random()<.8?'#ffd28aaa':'#a8dfffaa';g.fillRect(x,hz-rnd(1,26),rnd(2,4),rnd(2,4))}
  const e=g.createLinearGradient(0,hz,0,h);e.addColorStop(0,Y.sea[0]);e.addColorStop(1,Y.sea[1]);g.fillStyle=e;g.fillRect(0,hz,w,h-hz);
  for(let i=0;i<1300;i++){const y=hz+Math.pow(Math.random(),2)*(h-hz);g.fillStyle=`rgba(${lt},${rnd(.04,.2)})`;g.fillRect(rnd(0,w),y,rnd(20,120),1.6)}}))}
// a spider's web, for the arches, the railings and the floor
export const webTex=cv(512,512,(g,w)=>{const c=w/2;g.lineCap='round';for(const[col,lw,bl]of[['#ff6a5c',5,14],['#ffe9e6',1.7,4]]){g.strokeStyle=col;g.shadowColor='#ff3a2c';g.shadowBlur=bl;g.lineWidth=lw;g.globalAlpha=lw>3?.35:.9;const n=16,r=i=>{let s=Math.sin(i*91.7)*.5+.5;return c*(.78+.2*s)},A=i=>i/n*PI*2+Math.sin(i*37)*.07;
  for(let i=0;i<n;i++){g.beginPath();g.moveTo(c,c);g.lineTo(c+Math.cos(A(i))*r(i),c+Math.sin(A(i))*r(i));g.stroke()}
  for(let k=1;k<11;k++){g.beginPath();for(let i=0;i<=n;i++){const q=i%n,f=k/11.3,x=c+Math.cos(A(q))*r(q)*f,y=c+Math.sin(A(q))*r(q)*f;if(!i)g.moveTo(x,y);else{const p=(i-1)%n,mx=(c+Math.cos(A(p))*r(p)*f+x)/2,my=(c+Math.sin(A(p))*r(p)*f+y)/2;g.quadraticCurveTo(mx+(c-mx)*.13,my+(c-my)*.13,x,y)}}g.stroke()}}});

let S,G=null,live=null,cur=null;const lights={};
export function init(scene){S=scene;scene.fog=new T.Fog('#16283a',22,120);scene.background=new T.Color();scene.add(lights.h=new T.HemisphereLight());scene.add(lights.d=new T.DirectionalLight());lights.d.position.set(-6,14,5);fx.init(scene)}
// put up one bridge. Building the same one again does nothing.
export function set(type,at=0){const key=type+at;if(cur===key)return;cur=key;
  if(G){S.remove(G);G.traverse(o=>{if(o.geometry&&!o.isSprite)o.geometry.dispose();if(o.material)o.material.dispose();if(o.isInstancedMesh)o.dispose()})}fx.wipe();G=new T.Group();S.add(G);live=make(type,G,at);hazeG.value.set(TYPES[type].fog)}
export const update=(t,dt,cam)=>live?.(t,dt,cam);

function make(type,scene){const Y=TYPES[type],fog=new T.Color(Y.fog);S.fog.color.copy(fog);S.fog.near=Y.near;S.fog.far=type==='web'?78:120;S.background=fog;
  lights.h.color.set(Y.hemi[0]);lights.h.groundColor.set(Y.hemi[1]);lights.h.intensity=Y.hemi[2];lights.d.color.set(Y.sun[0]);lights.d.intensity=Y.sun[1];
  const sky=new T.Mesh(new T.CylinderGeometry(300,300,260,48,1,true),new T.MeshBasicMaterial({side:T.BackSide,fog:false,depthWrite:false,map:skyTex(type)}));sky.position.y=130-260*.38+1.5;sky.renderOrder=-10;scene.add(sky);
  const rd=new T.Mesh(new T.PlaneGeometry(14,496),new T.MeshLambertMaterial({map:roadTex(type)}));rd.rotation.x=-PI/2;rd.position.z=-48;scene.add(rd);
  // steelwork: every beam is one instance of a unit cube, with its edges drawn lighter for the comic outline
  const B=[],q=new T.Quaternion();
  const box=(x,y,z,sx,sy,sz,c='#2b2f38',e)=>{q.setFromEuler(e||new T.Euler());B.push([new T.Matrix4().compose(new T.Vector3(x,y,z),q.clone(),new T.Vector3(sx,sy,sz)),c])};
  const beam=(a,b,t,c)=>{const v=b.clone().sub(a),m=a.clone().add(b).multiplyScalar(.5);q.setFromUnitVectors(new T.Vector3(0,0,1),v.clone().normalize());B.push([new T.Matrix4().compose(m,q.clone(),new T.Vector3(t,t,v.length())),c||'#2b2f38'])};
  const V=(x,y,z)=>new T.Vector3(x,y,z),pts=[],E=[];
  const spr=(map,c,x,y,z,sx,sy,o=1,add=true)=>{const s=new T.Sprite(new T.SpriteMaterial({map,color:c,transparent:true,opacity:o,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending,fog:!add}));s.position.set(x,y,z);s.scale.set(sx,sy,1);scene.add(s);return s};
  const beacons=[],fires=[],webs=[];let line='#6d8aa3',lineO=.42;
  const cab=(x,z0,y0,z1,y1,sag)=>{let p;for(let i=0;i<=30;i++){const t=i/30,z=z0+(z1-z0)*t,y=y0+(y1-y0)*t-sag*4*t*(1-t);const v=V(x,y,z);if(p){beam(p,v,.3,'#1d222b')}if(i%2===0&&y>5.6)pts.push(x,y,z,x,5,z);p=v}};
  const fire=(x,z,s)=>{fx.column3(x,z,s,{to:scene});const hal=spr(glow,'#ff6a20',x,1.6,z,8*s,6*s,.45);const pool=new T.Mesh(new T.PlaneGeometry(7*s,7*s),new T.MeshBasicMaterial({map:glow,color:'#ff6a20',transparent:true,opacity:.35,depthWrite:false,blending:T.AdditiveBlending}));pool.rotation.x=-PI/2;pool.position.set(x,.03,z);scene.add(pool);fires.push({hal,pool,x,z,s,r:Math.random()*9})};
  const farFire=(x,z,s,far)=>{fx.column3(x,z,s,{y:-3,far,fire:.24,to:scene});spr(glow,'#ff6a20',x,3,z+1,15*s*.6,9*s*.6,.35)};
  const junk=(n,c)=>{for(let i=0;i<n;i++)box(rnd(-6,6),.1,rnd(-180,0),rnd(.15,.7),rnd(.1,.3),rnd(.15,.6),c,new T.Euler(0,rnd(0,3),rnd(-.3,.3)))};
  if(type==='cable'||type==='gate'){
    for(const s of[-1,1]){const x=s*7.3;box(s*6.9,.2,-48,.7,.4,496,'#343b45');box(x,1.15,-48,.16,.2,496);box(x,5,-48,.4,.45,496);box(x,.55,-48,.1,.14,496);
      for(let z=196;z>-290;z-=8){box(x,2.5,z,.34,5,.42);if((z/8&1)===0){beam(V(x,.4,z),V(x,5,z-8),.22)}else beam(V(x,5,z),V(x,.4,z-8),.22)}}
    for(let z=180;z>-290;z-=32)if(Math.abs(z+100)>10&&Math.abs(z-32)>10){box(0,7.1,z,15,.5,.5);for(const s of[-1,1]){box(s*7.3,6,z,.4,2.4,.5);beam(V(s*7.2,5.2,z),V(s*4.6,7,z),.25)}}
    for(const z of[32,-100,-232]){for(const s of[-1,1]){box(s*9,20,z,2.6,44,3.2,'#272c36');box(s*9,1,z,4,3,5,'#343b45')}
      for(const y of[11,23,35])box(0,y,z,16,1.5,2,'#272c36');for(const[y,Y]of[[12,22],[24,34]]){beam(V(-7.6,y,z),V(7.6,Y,z),.6);beam(V(7.6,y,z),V(-7.6,Y,z),.6)}}
    for(const x of[-8.4,8.4]){cab(x,32,41,-100,41,33);cab(x,164,41,32,41,33);cab(x,-100,41,-232,41,33);}
    junk(46,'#39424b');for(const z of[32,-100,-232])for(const x of[-9,9])beacons.push(spr(glow,'#ff2a20',x,42.5,z,7,7));
    if(type==='gate'){for(const s of[-1,1]){box(s*6,5,-207,3.6,10,3,'#1a1d25');box(s*5.9,9,-205.4,1,2.4,.3,'#a01c14');beacons.push(spr(glow,'#ff2a20',s*5.9,9,-205,5,5))}box(0,11.4,-207,16,3,3,'#1a1d25');for(const[x,z,s]of[[5.2,-133,1.4],[-5.6,-118,1],[-5.6,-149,1.3],[5.6,-191,1.2]])fire(x,z,s)}
    else for(const[x,z,s]of[[-5.3,-9,.9],[5.3,-22.5,1.2],[-5.6,-37.5,1.5],[5.2,-47,1.3],[5.4,-66,1.1]])fire(x,z,s);
    farFire(-19,-78,3.4,.1);farFire(24,-112,4.2,.2);farFire(-27,-172,5,.3);farFire(30,-262,6.5,.45)}
  if(type==='arch'){line='#ff9a62';lineO=.3;
    // two great ribs rise over the road; hangers hold the deck; some are torn off and hang loose
    const span=112,top=23,rib=(z0,s)=>{let p,pz;for(let i=0;i<=22;i++){const t=i/22,z=z0-t*span,y=-1+top*4*t*(1-t),v=V(s*8,y,z),u=V(s*8,y+2.4*Math.sin(t*PI)+.6,z);if(p){beam(p,v,.75,'#4a2b24');beam(pz,u,.55,'#4a2b24');beam(p,u,.22,'#3a221d')}beam(v,u,.3,'#3a221d');if(y>1.5){if((i*7+(s>0?3:0))%9)beam(V(s*7.4,.3,z),v,.14,'#2b1c1a');else beam(V(s*6.2,y-rnd(4,7),z+1),v,.12,'#2b1c1a')}
        if(s>0&&y>9&&i%2===0){box(0,y+.6,z,16,.6,.6,'#3a221d');beam(V(-8,y+.6,z),V(8,y+2.2,z-span/22),.25,'#3a221d')}p=v;pz=u}};
    for(const z of[142,30,-82,-194])for(const s of[-1,1])rib(z,s);
    for(const s of[-1,1]){box(s*6.9,.25,-48,.8,.5,496,'#3a2a26');box(s*7.3,1.1,-48,.12,.16,496,'#4a2b24');for(let z=196;z>-290;z-=4)if(Math.sin(z*3.3+s)>-.75)box(s*7.3,.7,z,.14,1,.14,'#4a2b24')}
    for(const[a,b,c,e,f,h]of[[-7,9,-26,-4.9,.4,-21],[6.8,8,-62,4.6,.4,-67],[7.2,10,-4,5.2,.3,2]])beam(V(a,b,c),V(e,f,h),.4,'#3a221d');
    junk(70,'#3c2f2a');for(const[x,z,s]of[[-5.4,-5.5,1.5],[5.3,-13.5,1.7],[-5.7,-19,1.2],[5.6,-29,2],[5.3,-36.5,1.6],[-5.4,-44.5,2],[-5.8,-52,1.1],[5.7,-64,1.8],[-5.5,-70,1.6],[5.5,-84,2],[-5.6,-96,2.1],[5.6,4,1.2]])fire(x,z,s);
    for(const[x,z,s,f]of[[-17,-40,4,.05],[18,-60,4.6,.05],[-22,-96,5.4,.1],[25,-130,6,.15],[-14,-170,6,.2],[15,-220,7,.3]])farFire(x,z,s,f)}
  if(type==='stay'){line='#dff7f4';lineO=.35;
    // a slim white skyway: two needle towers, straight cables in a fan, low glass edges and nothing overhead
    for(const s of[-1,1]){box(s*7,.3,-48,.5,.6,496,'#9fb0b3');box(s*7.1,1.15,-48,.1,.1,496,'#cfe0e0');for(let z=196;z>-290;z-=6)box(s*7.1,.7,z,.1,.9,.3,'#8fa1a5');const gl=new T.Mesh(new T.PlaneGeometry(496,.8),new T.MeshBasicMaterial({color:'#7ff0ea',transparent:true,opacity:.14,side:T.DoubleSide,depthWrite:false}));gl.rotation.y=PI/2;gl.position.set(s*7.1,.72,-48);scene.add(gl)}
    for(const z of[60,-44,-148,-252]){for(const s of[-1,1]){beam(V(s*11,-8,z),V(s*7.6,16,z),1.9,'#c3d2d2');beam(V(s*7.6,16,z),V(0,46,z),1.5,'#c3d2d2');for(let i=1;i<=9;i++)for(const d of[-1,1])pts.push(0+s*.5,45-i*1.9,z,s*7.1,1,z+d*i*5.4)}box(0,15.6,z,15.6,1,1.3,'#9fb0b3');box(0,47.5,z,.5,5,.5,'#c3d2d2');beacons.push(spr(glow,'#ff2a20',0,50,z,8,8));for(const s of[-1,1]){spr(glow,'#7ff0ea',s*7.5,14.2,z+1,3,3,.7);box(s*7.5,14.2,z+.9,.9,.24,.1,'#57f0e6')}}
    for(let z=190;z>-290;z-=26)for(const s of[-1,1]){beam(V(s*7.2,.5,z),V(s*7.2,5.6,z),.16,'#8fa1a5');beam(V(s*7.2,5.6,z),V(s*5.4,6.1,z),.12,'#8fa1a5');spr(glow,'#dffcf6',s*5.5,5.95,z,1.7,1.7,.85)}
    junk(24,'#5b6a70');for(const[x,z,s]of[[5.2,-37.5,1.2],[-5.8,-71,1]])fire(x,z,s)}
  if(type==='web'){line='#c98a90';lineO=.24;const st='#3d2c33',dk='#2a1c22';
    // old stone: parapets with teeth, pointed arches over the road, lamps with red glass, webs in every gap
    for(const s of[-1,1]){box(s*7.1,.55,-48,.9,1.1,496,st);for(let z=196;z>-290;z-=2.4)box(s*7.1,1.35,z,.95,.55,1.2,dk)}
    for(let z=168;z>-290;z-=24){for(const s of[-1,1]){box(s*7.3,4,z,1.7,8,2,st);box(s*7.3,.6,z,2.3,1.3,2.6,dk);box(s*7.3,8.2,z,2.1,.5,2.4,dk);beam(V(s*7.1,8,z),V(s*4.4,11.6,z),1,st);beam(V(s*4.4,11.6,z),V(0,14,z),1,st);beam(V(s*7.3,8.4,z),V(s*7.3,12.6,z),.7,dk)}box(0,14.3,z,1,1.6,1.2,dk);
      const w=new T.Mesh(new T.PlaneGeometry(10.5,6.6),new T.MeshBasicMaterial({map:webTex,transparent:true,opacity:.62,side:T.DoubleSide,depthWrite:false}));w.position.set(rnd(-.6,.6),9.6,z+.2);w.rotation.z=rnd(0,6);scene.add(w);webs.push(w);
      for(const s of[-1,1]){const c=new T.Mesh(new T.PlaneGeometry(6.5,5.5),new T.MeshBasicMaterial({map:webTex,transparent:true,opacity:.5,side:T.DoubleSide,depthWrite:false}));c.position.set(s*6.9,4.2,z-12+rnd(-3,3));c.rotation.set(0,PI/2-s*.25,rnd(0,6),'YXZ');scene.add(c);webs.push(c)}}
    for(let z=156;z>-290;z-=24)for(const s of[-1,1]){beam(V(s*6.9,1,z),V(s*6.9,4,z),.18,'#1a1014');box(s*6.9,4.25,z,.4,.6,.4,'#1a1014');beacons.push(spr(glow,'#ff3a28',s*6.9,4.2,z,3.4,3.4,.9))}
    for(const s of[-1,1])for(let i=0;i<9;i++){const x=s*(14+i%3*9),z=-12-i*26;box(x,6,z,3.4,rnd(26,44),3.4,'#1c0e14')}
    junk(50,'#3a2a30')}
  if(type==='rail'){line='#c6d4e0';lineO=.34;const a='#3d3a3c',b='#54433c';
    // a deep box truss with the train line through it, snow on every beam
    for(const s of[-1,1]){const x=s*7.3;box(s*6.9,.2,-48,.7,.4,496,'#4a4f56');for(const y of[.5,8.6])box(x,y,-48,.5,.6,496,b);box(x,8.95,-48,.56,.12,496,'#dfe8f0');box(x,1.5,-48,.1,.12,496,a);for(let z=196;z>-290;z-=9){box(x,4.5,z,.42,8.4,.5,b);beam(V(x,.5,z),V(x,8.6,z-9),.3,a);beam(V(x,8.6,z),V(x,.5,z-9),.3,a)}}
    for(let z=196;z>-290;z-=9){box(0,8.6,z,15,.45,.45,b);box(0,8.88,z,15,.1,.5,'#dfe8f0');if(z%18===16||z%18===-2)beam(V(-7.3,8.6,z),V(7.3,8.6,z-9),.2,a)}
    for(let z=150;z>-290;z-=36){for(const s of[-1,1]){const on=s>0;box(s*6.3,2.6,z,.16,5.2,.16,'#22262c');box(s*6.3,5,z+.1,.6,1.5,.34,'#14171c');beacons.push(spr(glow,on?'#ff2a20':'#ffb03a',s*6.3,on?5.4:4.7,z+.35,2.6,2.6,.95))}box(0,7.6,z,13,.12,.12,'#22262c')}
    for(const x of[-2.9,2.9])box(x,7.9,-48,.05,.05,496,'#14171c');junk(40,'#8f9aa6')}
  const im=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial(),B.length),col=new T.Color();B.forEach(([m,c],i)=>{im.setMatrixAt(i,m);im.setColorAt(i,col.set(c))});im.frustumCulled=false;scene.add(im);
  const c8=[[0,1],[1,3],[3,2],[2,0],[4,5],[5,7],[7,6],[6,4],[0,4],[1,5],[2,6],[3,7]],P=[...Array(8)].map(()=>V(0,0,0));
  for(const[m]of B){P.forEach((p,i)=>p.set(i&1?.5:-.5,i&2?.5:-.5,i&4?.5:-.5).applyMatrix4(m));for(const[a,b]of c8)E.push(P[a].x,P[a].y,P[a].z,P[b].x,P[b].y,P[b].z)}
  const lines=(a,c,o)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));const l=new T.LineSegments(g,new T.LineBasicMaterial({color:c,transparent:true,opacity:o}));l.frustumCulled=false;scene.add(l);return l};
  lines(E,line,lineO);if(pts.length)lines(pts,type==='stay'?'#e6f6f4':'#39495a',.9);
  fx.embers(fires,scene);
  // what falls: rain is short lines, the rest are soft points
  const wx=Y.wx,rain=wx==='rain',rn=rain?1200:wx==='snow'?900:420,ra=new Float32Array(rn*(rain?6:3)),rg=new T.BufferGeometry();rg.setAttribute('position',new T.BufferAttribute(ra,3));
  const drops=[...Array(rn)].map(()=>[rnd(-14,14),rnd(0,12),rnd(-22,22),rnd(0,7)]),fall=rain?17:wx==='snow'?1.5:wx==='ash'?.7:.25;
  const drop=rain?new T.LineSegments(rg,new T.LineBasicMaterial({color:'#a9cbe2',transparent:true,opacity:.3})):new T.Points(rg,new T.PointsMaterial({map:glow,color:{snow:'#f2f7ff',ash:'#ff9a5a',motes:'#ff4a3c'}[wx],size:{snow:.13,ash:.09,motes:.11}[wx],transparent:true,opacity:.85,depthWrite:false,blending:wx==='snow'?T.NormalBlending:T.AdditiveBlending,fog:wx==='snow'}));drop.frustumCulled=false;scene.add(drop);
  let strike=rnd(4,9),fl=0;const h0=Y.hemi[2];
  return(t,dt,cam)=>{sky.position.x=cam.x;sky.position.z=cam.z;
    beacons.forEach((b,i)=>b.material.opacity=.35+.65*Math.max(0,Math.sin(t*2.4+i)));webs.forEach((w,i)=>w.material.opacity=.5+.14*Math.sin(t*1.3+i));
    for(const f of fires){const k=.8+.2*Math.sin(t*11+f.r)*Math.sin(t*5.3+f.r*2);f.hal.material.opacity=.42*k;f.pool.material.opacity=.42*k}
    if(Y.storm){if((strike-=dt)<0){strike=rnd(5,12);fl=1}fl=Math.max(0,fl-dt*2.6);const k=fl>0?fl*(Math.sin(t*50)>-.3?1:.3):0;lights.h.intensity=h0*(1+k*1.5);sky.material.color.setScalar(1+k*.9)}
    fx.update(dt,cam);
    drops.forEach((p,i)=>{p[1]-=fall*dt;if(p[1]<0){p[1]+=12;p[0]=rnd(-14,14)}const x=cam.x+p[0]+(rain?0:Math.sin(t*.8+p[3])*.7),z=cam.z+p[2]+(rain?0:Math.cos(t*.6+p[3])*.5),y=p[1];if(rain){const j=i*6;ra[j]=x;ra[j+1]=y;ra[j+2]=z;ra[j+3]=x+.05;ra[j+4]=y+.5;ra[j+5]=z}else{const j=i*3;ra[j]=x;ra[j+1]=y;ra[j+2]=z}});rg.attributes.position.needsUpdate=true}
}
