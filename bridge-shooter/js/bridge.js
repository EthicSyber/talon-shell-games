// The bridge: boxes, cables and painted textures, all made here. No picture files.
import * as T from './three.module.min.js';
import * as fx from './fx.js';
const cv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t};
const rnd=(a,b)=>a+Math.random()*(b-a);
export const glow=cv(128,128,(g)=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'#fff');r.addColorStop(.25,'#ffffffb0');r.addColorStop(1,'#fff0');g.fillStyle=r;g.fillRect(0,0,128,128)});
export const smoke=cv(128,128,(g)=>{for(let i=0;i<26;i++){const x=rnd(34,94),y=rnd(34,94),s=rnd(12,32),r=g.createRadialGradient(x,y,0,x,y,s);r.addColorStop(0,'#ffffff38');r.addColorStop(1,'#fff0');g.fillStyle=r;g.fillRect(0,0,128,128)}});
export const digits=cv(256,64,(g)=>{g.font='700 40px monospace';g.fillStyle='#fff';g.shadowColor='#fff';g.shadowBlur=8;g.fillText('0110101',8,46)});

export function build(scene){
  const fog=new T.Color('#16283a');scene.fog=new T.Fog(fog,22,120);scene.background=fog;
  scene.add(new T.HemisphereLight('#7e9dbd','#15181f',2.1));const d=new T.DirectionalLight('#9fc4e8',1.7);d.position.set(-6,14,5);scene.add(d);
  // sky, hills, far lights and water wrap around the player and follow along
  const sky=new T.Mesh(new T.CylinderGeometry(300,300,260,48,1,true),new T.MeshBasicMaterial({side:T.BackSide,fog:false,depthWrite:false,map:cv(4096,1024,(g,w,h)=>{
    const hz=h*.62,s=g.createLinearGradient(0,0,0,hz);s.addColorStop(0,'#0a1420');s.addColorStop(.6,'#1a2f44');s.addColorStop(1,'#39556b');g.fillStyle=s;g.fillRect(0,0,w,hz);
    for(let i=0;i<170;i++){const x=rnd(0,w),y=rnd(0,hz*.8),rw=rnd(90,420),rh=rnd(14,54);g.fillStyle=`rgba(${Math.random()<.6?'8,15,25':'70,98,122'},${rnd(.06,.22)})`;for(const o of[-w,0,w]){g.beginPath();g.ellipse(x+o,y,rw,rh,0,0,7);g.fill()}}
    const k=g.createRadialGradient(w*.75,hz,0,w*.75,hz,720);k.addColorStop(0,'#ff6a2b66');k.addColorStop(1,'#ff6a2b00');g.fillStyle=k;g.fillRect(0,0,w,hz);
    for(const[c,b,a]of[['#1b3040',46,34],['#111f2c',16,26]]){g.fillStyle=c;g.beginPath();g.moveTo(0,hz);for(let x=0;x<=w;x+=8){const q=x/w*Math.PI*2;g.lineTo(x,hz-b-a*(Math.sin(q*3+b)+.5*Math.sin(q*7)+.3*Math.sin(q*17)))}g.lineTo(w,hz);g.fill()}
    for(let i=0;i<430;i++){const x=(i%3?rnd(.02,.3):rnd(.5,1))*w;g.fillStyle=Math.random()<.8?'#ffd28aaa':'#a8dfffaa';g.fillRect(x,hz-rnd(1,26),rnd(2,4),rnd(2,4))}
    const e=g.createLinearGradient(0,hz,0,h);e.addColorStop(0,'#24405a');e.addColorStop(1,'#0c1826');g.fillStyle=e;g.fillRect(0,hz,w,h-hz);
    for(let i=0;i<1300;i++){const y=hz+Math.pow(Math.random(),2)*(h-hz);g.fillStyle=`rgba(150,190,215,${rnd(.03,.14)})`;g.fillRect(rnd(0,w),y,rnd(20,120),1.6)}
  })}));sky.position.y=130-260*.38+1.5;sky.renderOrder=-10;scene.add(sky);

  const road=cv(1024,1024,(g,w,h)=>{g.fillStyle='#232c35';g.fillRect(0,0,w,h);
    for(let i=0;i<9000;i++){g.fillStyle=Math.random()<.5?'#2d3842':'#1a222a';g.fillRect(rnd(0,w),rnd(0,h),rnd(1,4),rnd(1,3))}
    for(let i=0;i<15;i++){const x=rnd(0,w),y=rnd(90,h-90),a=rnd(40,170),b=rnd(14,50);g.fillStyle='#5f86a33a';g.beginPath();g.ellipse(x,y,a,b,0,0,7);g.fill();g.strokeStyle='#a8cbe033';g.lineWidth=2;g.stroke()}
    g.strokeStyle='#11161b';g.lineWidth=3;for(let i=0;i<9;i++){let x=rnd(0,w),y=rnd(0,h);g.beginPath();g.moveTo(x,y);for(let j=0;j<8;j++)g.lineTo(x+=rnd(-46,46),y+=rnd(4,40));g.stroke()}
    g.fillStyle='#d9a629';g.globalAlpha=.85;g.fillRect(w/2-15,0,9,h);g.fillRect(w/2+6,0,9,h);g.globalAlpha=.6;g.fillStyle='#c9d3da';g.fillRect(50,0,9,h);g.fillRect(w-59,0,9,h);
    g.globalAlpha=1;g.fillStyle='#10161c';g.fillRect(0,0,w,14);g.fillStyle='#46545f';g.fillRect(0,14,w,4)});
  road.wrapT=T.RepeatWrapping;road.repeat.set(1,35);road.anisotropy=8;
  const rd=new T.Mesh(new T.PlaneGeometry(14,496),new T.MeshLambertMaterial({map:road}));rd.rotation.x=-Math.PI/2;rd.position.z=-48;scene.add(rd);

  // steelwork: every beam is one instance of a unit cube, with its edges drawn lighter for the comic outline
  const B=[],M=new T.Matrix4(),q=new T.Quaternion();
  const box=(x,y,z,sx,sy,sz,c='#2b2f38',e)=>{q.setFromEuler(e||new T.Euler());B.push([new T.Matrix4().compose(new T.Vector3(x,y,z),q.clone(),new T.Vector3(sx,sy,sz)),c])};
  const beam=(a,b,t,c)=>{const v=b.clone().sub(a),m=a.clone().add(b).multiplyScalar(.5);q.setFromUnitVectors(new T.Vector3(0,0,1),v.clone().normalize());B.push([new T.Matrix4().compose(m,q.clone(),new T.Vector3(t,t,v.length())),c||'#2b2f38'])};
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  for(const s of[-1,1]){const x=s*7.3;
    box(s*6.9,.2,-48,.7,.4,496,'#343b45');box(x,1.15,-48,.16,.2,496);box(x,5,-48,.4,.45,496);box(x,.55,-48,.1,.14,496);
    for(let z=196;z>-290;z-=8){box(x,2.5,z,.34,5,.42);if((z/8&1)===0){beam(V(x,.4,z),V(x,5,z-8),.22)}else beam(V(x,5,z),V(x,.4,z-8),.22)}}
  for(let z=180;z>-290;z-=32)if(Math.abs(z+100)>10&&Math.abs(z-32)>10){box(0,7.1,z,15,.5,.5);for(const s of[-1,1]){box(s*7.3,6,z,.4,2.4,.5);beam(V(s*7.2,5.2,z),V(s*4.6,7,z),.25)}}
  for(const z of[32,-100,-232]){for(const s of[-1,1]){box(s*9,20,z,2.6,44,3.2,'#272c36');box(s*9,1,z,4,3,5,'#343b45')}
    for(const y of[11,23,35])box(0,y,z,16,1.5,2,'#272c36');for(const[y,Y]of[[12,22],[24,34]]){beam(V(-7.6,y,z),V(7.6,Y,z),.6);beam(V(7.6,y,z),V(-7.6,Y,z),.6)}}
  const pts=[];const cab=(x,z0,y0,z1,y1,sag)=>{let p;for(let i=0;i<=30;i++){const t=i/30,z=z0+(z1-z0)*t,y=y0+(y1-y0)*t-sag*4*t*(1-t);const v=V(x,y,z);if(p){beam(p,v,.3,'#1d222b')}if(i%2===0&&y>5.6)pts.push(x,y,z,x,5,z);p=v}};
  for(const x of[-8.4,8.4]){cab(x,32,41,-100,41,33);cab(x,164,41,32,41,33);cab(x,-100,41,-232,41,33);}
  // broken span dressing and barricades
  const car=(x,z,r,c)=>{const e=new T.Euler(0,r,0),o=(dx,dz)=>[x+dx*Math.cos(r)+dz*Math.sin(r),z-dx*Math.sin(r)+dz*Math.cos(r)];box(x,.72,z,1.9,.75,4.4,c,e);const[a,b]=o(0,.2);box(a,1.32,b,1.6,.6,2.2,'#131a22',e);box(a,1.66,b,1.5,.1,1.9,c,e);for(const[i,j]of[[-.9,1.4],[.9,1.4],[-.9,-1.4],[.9,-1.4]]){const[u,w]=o(i,j);box(u,.34,w,.28,.66,.66,'#0c0f13',e)}};
  car(-4.8,-9,.25,'#3d4b5c');car(4.9,-22,-.5,'#5a3030');car(-4.9,-47,1.1,'#4b4a44');car(4.6,-55,.3,'#2f4450');car(5,-66,-1.2,'#41424c');car(-4.7,-84,.5,'#54402c');car(4.8,-133,.9,'#38424c');
  for(const[a,b,c,e,f,h]of[[-7,7,-86,-3,1,-90],[6.8,8,-82,4.4,3,-88],[-6.6,5,-78,-5.6,.4,-73]])beam(V(a,b,c),V(e,f,h),.3);
  for(let i=0;i<46;i++)box(rnd(-6,6),.1,rnd(-180,-38),rnd(.15,.7),rnd(.1,.3),rnd(.15,.6),'#39424b',new T.Euler(0,rnd(0,3),rnd(-.3,.3)));
  // nexus gate
  for(const s of[-1,1]){box(s*6,5,-207,3.6,10,3,'#1a1d25');box(s*5.9,9,-205.4,1,2.4,.3,'#a01c14')}box(0,11.4,-207,16,3,3,'#1a1d25');
  const im=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial(),B.length),col=new T.Color();B.forEach(([m,c],i)=>{im.setMatrixAt(i,m);im.setColorAt(i,col.set(c))});im.frustumCulled=false;scene.add(im);
  const E=[],c8=[[0,1],[1,3],[3,2],[2,0],[4,5],[5,7],[7,6],[6,4],[0,4],[1,5],[2,6],[3,7]],P=[...Array(8)].map(()=>V(0,0,0));
  for(const[m]of B){P.forEach((p,i)=>p.set(i&1?.5:-.5,i&2?.5:-.5,i&4?.5:-.5).applyMatrix4(m));for(const[a,b]of c8)E.push(...P[a].toArray(),...P[b].toArray())}
  const lines=(a,c,o)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));const l=new T.LineSegments(g,new T.LineBasicMaterial({color:c,transparent:true,opacity:o}));l.frustumCulled=false;scene.add(l);return l};
  lines(E,'#6d8aa3',.42);lines(pts,'#39495a',.9);
  // lights and fires
  const spr=(map,c,x,y,z,sx,sy,o=1,add=true)=>{const s=new T.Sprite(new T.SpriteMaterial({map,color:c,transparent:true,opacity:o,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending,fog:!add}));s.position.set(x,y,z);s.scale.set(sx,sy,1);scene.add(s);return s};
  const beacons=[];for(const z of[32,-100,-232])for(const x of[-9,9])beacons.push(spr(glow,'#ff2a20',x,42.5,z,7,7));for(const s of[-1,1])beacons.push(spr(glow,'#ff2a20',s*5.9,9,-205,5,5));
  fx.init(scene);const fires=[];for(const[x,z,s]of[[-5.3,-9,.9],[5.3,-22.5,1.2],[-5.6,-47.5,1.9],[5.2,-56,1.5],[-5.4,-84,1.6],[5.4,-66,1.1],[5.2,-133,1.4],[-5.6,-118,1],[-5.6,-149,1.3]]){
    fx.column3(x,z,s);const hal=spr(glow,'#ff6a20',x,1.6,z,8*s,6*s,.45);const pool=new T.Mesh(new T.PlaneGeometry(7*s,7*s),new T.MeshBasicMaterial({map:glow,color:'#ff6a20',transparent:true,opacity:.35,depthWrite:false,blending:T.AdditiveBlending}));pool.rotation.x=-Math.PI/2;pool.position.set(x,.03,z);scene.add(pool);
    fires.push({hal,pool,x,z,s,r:Math.random()*9})}
  // big fires burning beyond the railings, like the background of the pictures
  for(const[x,z,s,far]of[[-19,-78,3.4,.1],[24,-112,4.2,.2],[-27,-172,5,.3],[30,-262,6.5,.45]]){fx.column3(x,z,s,{y:-3,far,fire:.24});spr(glow,'#ff6a20',x,3,z+1,15*s*.6,9*s*.6,.35)}
  fx.embers(fires);
  const rn=1200,ra=new Float32Array(rn*6),rg=new T.BufferGeometry();rg.setAttribute('position',new T.BufferAttribute(ra,3));const drops=[...Array(rn)].map(()=>[rnd(-14,14),rnd(0,12),rnd(-22,22)]);const rain=new T.LineSegments(rg,new T.LineBasicMaterial({color:'#a9cbe2',transparent:true,opacity:.3}));rain.frustumCulled=false;scene.add(rain);
  return(t,dt,cam)=>{sky.position.x=cam.x;sky.position.z=cam.z;
    beacons.forEach((b,i)=>b.material.opacity=.35+.65*Math.max(0,Math.sin(t*2.4+i)));
    for(const f of fires){const k=.8+.2*Math.sin(t*11+f.r)*Math.sin(t*5.3+f.r*2);f.hal.material.opacity=.42*k;f.pool.material.opacity=.42*k}
    fx.update(dt,cam);
    drops.forEach((p,i)=>{p[1]-=17*dt;if(p[1]<0){p[1]+=12;p[0]=rnd(-14,14)}const x=cam.x+p[0],z=cam.z+p[2],y=p[1];ra.set([x,y,z,x+.05,y+.5,z],i*6)});rg.attributes.position.needsUpdate=true}
}
