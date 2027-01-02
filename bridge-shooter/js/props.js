// Everything on the road that Talon can hide behind, jump, crawl under, hack or open.
import * as T from './three.module.min.js';
import {glow,webTex} from './bridge.js';
import * as fx from './fx.js';
import {portal} from './powers.js';
import {NTERM} from './stages.js';
const V=(x,y,z)=>new T.Vector3(x,y,z),rnd=(a,b)=>a+Math.random()*(b-a);
const cv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');f(g,w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.g=g;return t};
const grime=(g,w,h,a,b)=>{g.fillStyle=a;g.fillRect(0,0,w,h);for(let i=0;i<1400;i++){g.fillStyle=Math.random()<.5?b:'#0c1118';g.globalAlpha=rnd(.05,.25);g.fillRect(rnd(0,w),rnd(0,h),rnd(1,7),rnd(1,4))}g.globalAlpha=1;g.strokeStyle='#0b1016';g.lineWidth=2;for(let i=0;i<5;i++){let x=rnd(0,w),y=0;g.beginPath();g.moveTo(x,y);while(y<h)g.lineTo(x+=rnd(-12,12),y+=rnd(6,20));g.stroke()}};
const hourglass=(g,x,y,s)=>{g.beginPath();g.moveTo(x-s,y-s*1.3);g.lineTo(x+s,y-s*1.3);g.lineTo(x-s,y+s*1.3);g.lineTo(x+s,y+s*1.3);g.closePath();g.fill()};
const concrete=cv(512,256,(g,w,h)=>{grime(g,w,h,'#59636d','#7d8994');g.save();g.beginPath();g.rect(0,150,w,58);g.clip();g.fillStyle='#14181d';g.fillRect(0,150,w,58);g.fillStyle='#c99a22';for(let x=-60;x<w+60;x+=84){g.beginPath();g.moveTo(x,208);g.lineTo(x+42,208);g.lineTo(x+84,150);g.lineTo(x+42,150);g.fill()}g.restore();g.fillStyle='#8f1d16';hourglass(g,w/2,76,26)});
const steel=cv(512,256,(g,w,h)=>{grime(g,w,h,'#343c47','#56616e');g.strokeStyle='#10151b';g.lineWidth=5;for(let x=0;x<=w;x+=128)g.strokeRect(x,6,128,h-12);g.fillStyle='#a8b5c0';for(let x=14;x<w;x+=50)for(const y of[18,h-18]){g.beginPath();g.arc(x,y,4,0,7);g.fill()}g.fillStyle='#c5271c';hourglass(g,w/2,h/2,46);g.fillStyle='#ff6a52';g.fillRect(28,h/2-5,120,10);g.fillRect(w-148,h/2-5,120,10)});
// three shared screens, redrawn a few times a second
const SW=256,SH=176,none=()=>{},scr={off:cv(SW,SH,none),on:cv(SW,SH,none),done:cv(SW,SH,none)};let scrT=-1;
const hg=cv(128,128,(g)=>{g.fillStyle='#d8261b';hourglass(g,64,64,36)});
const lapTex=cv(256,160,none);
function screens(t){if(scrT>=0&&Math.abs(t-scrT)<.12)return;scrT=t;
  for(const k in scr){const g=scr[k].g,c=k==='off'?'#ff3a2c':'#54e6ea',bg=k==='off'?'#1b0505':'#03161c';g.fillStyle=bg;g.fillRect(0,0,SW,SH);g.globalAlpha=.3;g.fillStyle=c;g.font='600 15px monospace';for(let y=0;y<11;y++)g.fillText([...Array(28)].map(()=>Math.random()<.5?0:1).join(''),4,16+y*16);g.globalAlpha=1;
    g.fillStyle=bg;g.fillRect(44,38,168,100);g.strokeStyle=c;g.lineWidth=4;g.strokeRect(44,38,168,100);g.fillStyle=c;if(k==='off')hourglass(g,128,88,24);else{g.textAlign='center';g.font='700 42px BC,sans-serif';g.fillText(k==='on'?'HACK':'OPEN',128,102);g.textAlign='left'}scr[k].needsUpdate=true}
  const g=lapTex.g;g.fillStyle='#03161c';g.fillRect(0,0,256,160);g.strokeStyle='#54e6ea';g.lineWidth=3;g.strokeRect(5,5,246,150);g.fillStyle='#54e6ea';g.globalAlpha=.35;g.font='600 13px monospace';for(let y=0;y<9;y++)g.fillText([...Array(28)].map(()=>Math.random()<.5?0:1).join(''),12,24+y*16);g.globalAlpha=1;g.fillStyle='#03161cdd';g.fillRect(40,46,176,66);g.fillStyle='#8df3f4';g.textAlign='center';g.font='700 34px BC,sans-serif';g.fillText('TAKE OVER',128,90);g.textAlign='left';lapTex.needsUpdate=true}
const edge=new T.LineBasicMaterial({color:'#8fa9bf',transparent:true,opacity:.5});
const lam=o=>new T.MeshLambertMaterial(o),mesh=(g,m,p,to,ol=true)=>{const a=new T.Mesh(g,m);if(p)a.position.copy(p);to.add(a);if(ol)a.add(new T.LineSegments(new T.EdgesGeometry(g,30),edge));return a};
const halo=(c,o,s)=>{const a=new T.Sprite(new T.SpriteMaterial({map:glow,color:c,transparent:true,opacity:o,depthWrite:false,blending:T.AdditiveBlending,fog:false}));a.scale.set(s,s,1);return a};
export const obs=[],terms=[],webs=[],laps=[];export let gate=null;let S=null,W=null,rubble=[];
export const init=scene=>{W=scene};
// clear the road and set it up for one stage
export function layout(L){if(S){W.remove(S);S.traverse(o=>{if(!o.isSprite)o.geometry?.dispose()})}S=new T.Group();W.add(S);for(const l of[obs,terms,webs,laps,rubble])l.length=0;gate=null;const metal=lam({color:'#39424e'}),dark=lam({color:'#1c2129'}),girder=lam({color:'#2b2f38'}),stone=lam({color:'#454e58'});
  const prof=new T.Shape();[[-.42,0],[.42,0],[.42,.16],[.2,.42],[.13,1.05],[-.13,1.05],[-.2,.42],[-.42,.16]].forEach((p,i)=>i?prof.lineTo(...p):prof.moveTo(...p));
  const jersey=new T.ExtrudeGeometry(prof,{depth:2.5,bevelEnabled:false});jersey.translate(0,0,-1.25);jersey.rotateY(Math.PI/2);{const p=jersey.attributes.position,u=jersey.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,(p.getX(i)+1.25)/2.5,p.getY(i)/1.05)}
  const conc=lam({map:concrete}),plate=lam({map:steel}),lamp=new T.MeshBasicMaterial({color:'#ff4a30'});
  const cover=(x,z,kind)=>{const g=new T.Group();g.position.set(x,0,z);g.rotation.y=rnd(-.05,.05);S.add(g);
    if(kind){mesh(new T.BoxGeometry(2.4,1,.12),plate,V(0,.58,0),g);for(const s of[-1,1]){mesh(new T.BoxGeometry(.14,1.16,.16),metal,V(s*1.16,.58,0),g);for(const q of[-1,1]){const l=mesh(new T.BoxGeometry(.1,1,.1),dark,V(s*.9,.42,q*.32),g);l.rotation.x=-q*.6}}}else mesh(jersey,conc,null,g);
    mesh(new T.BoxGeometry(.16,.12,.12),lamp,V(1,1.1,0),g,false);const s=halo('#ff3a20',.6,.9);s.position.set(1,1.12,.05);g.add(s);
    obs.push({x,z,hw:1.25,hd:.34,h:1.05,lo:0,low:true,g})};
  for(const[x,z,k]of L.cover)cover(x,z,k);for(const z of L.rows)for(let i=-2;i<3;i++)cover(i*2.55,z,(i+2)%2);
  for(const z of L.girders){const g=new T.Group();g.position.set(0,0,z);S.add(g);mesh(new T.BoxGeometry(13.4,.16,.9),girder,V(0,1.02,0),g);mesh(new T.BoxGeometry(13.4,.16,.9),girder,V(0,2.1,0),g);mesh(new T.BoxGeometry(13.4,1,.14),girder,V(0,1.56,0),g);for(let i=-5;i<=5;i++){const b=mesh(new T.BoxGeometry(.16,1.35,.8),metal,V(i*1.25,1.56,0),g);b.rotation.z=i%2?.6:-.6}
    for(const[x,h]of[[-5.9,1.6],[5.9,1.4]])mesh(new T.DodecahedronGeometry(h*.75,0),stone,V(x,.3,rnd(-.4,.4)),g);obs.push({x:0,z,hw:7,hd:.5,h:2.2,lo:.92,g})}
  const red=lam({map:cv(512,256,(g,w,h)=>{grime(g,w,h,'#b3180f','#e04a30');g.fillStyle='#e9ecee';g.fillRect(0,96,w,64);g.fillStyle='#14181d';for(let x=0;x<w;x+=128){g.beginPath();g.moveTo(x+64,102);g.lineTo(x+92,154);g.lineTo(x+36,154);g.fill()}g.fillStyle='#ffb52e';for(let x=0;x<w;x+=128)g.fillRect(x+61,118,6,20);}),emissive:'#4a0804'}),rim=lam({color:'#7c1009'}),cyl=new T.CylinderGeometry(.36,.36,1.02,20),hoop=new T.TorusGeometry(.365,.03,6,24).rotateX(Math.PI/2),lid=new T.CylinderGeometry(.33,.33,.04,20);
  for(const[x,z]of L.barrels){const g=new T.Group();g.position.set(x,0,z);g.rotation.y=rnd(0,6);S.add(g);mesh(cyl,red,V(0,.53,0),g);for(const y of[.06,.36,.7,1.02])mesh(hoop,rim,V(0,y,0),g,false);mesh(lid,rim,V(0,1.04,0),g,false);const l=halo('#ff3a20',.28,1.9);l.position.y=.6;g.add(l);obs.push({x,z,hw:.36,hd:.36,h:1.06,lo:0,barrel:true,g})}
  const tyre=lam({color:'#0c0f13'}),glass=lam({color:'#131a22'});
  for(const[x,z,a,c,wagon]of L.cars){const g=new T.Group(),m=lam({color:c});g.position.set(x,0,z);g.rotation.y=a;S.add(g);
    if(wagon){mesh(new T.BoxGeometry(2.5,2.7,9),m,V(0,2.2,0),g);mesh(new T.BoxGeometry(2.7,.2,9.2),metal,V(0,3.6,0),g);mesh(new T.BoxGeometry(2.6,.3,9.1),dark,V(0,.8,0),g);for(const q of[-1,1])for(let i=-4;i<5;i++)mesh(new T.BoxGeometry(.1,2.7,.14),metal,V(q*1.28,2.2,i*1.08),g,false);for(const d of[-3,-1.9,1.9,3])mesh(new T.CylinderGeometry(.42,.42,2.3,14).rotateZ(Math.PI/2),tyre,V(0,.42,d),g,false);const l=new T.Mesh(new T.PlaneGeometry(1.5,1.5),new T.MeshBasicMaterial({map:hg,transparent:true}));l.position.set(-Math.sign(x)*1.34,2.3,0);l.rotation.y=-Math.sign(x)*Math.PI/2;g.add(l);obs.push({x,z,hw:1.35,hd:4.6,h:3.7,lo:0,g:null});continue}
    mesh(new T.BoxGeometry(1.9,.75,4.4),m,V(0,.72,0),g);mesh(new T.BoxGeometry(1.6,.6,2.2),glass,V(0,1.32,.2),g);mesh(new T.BoxGeometry(1.5,.1,1.9),m,V(0,1.66,.2),g);for(const[i,j]of[[-.9,1.4],[.9,1.4],[-.9,-1.4],[.9,-1.4]])mesh(new T.BoxGeometry(.28,.66,.66),tyre,V(i,.34,j),g,false);obs.push({x,z,hw:1.35,hd:2.1,h:1.75,lo:0,g:null})}
  // webs: a red net over the road that holds her, with strands up to the sides. Fire, blasts and the shockwave burn it away
  for(const[x,z,w,d]of L.webs||[]){const g=new T.Group();g.position.set(x,0,z);S.add(g);const mats=[],net=(W,H,o,p,r)=>{const m=new T.MeshBasicMaterial({map:webTex,transparent:true,opacity:o,side:T.DoubleSide,depthWrite:false,fog:true});m.o=o;mats.push(m);const a=new T.Mesh(new T.PlaneGeometry(W,H),m);a.position.copy(p);a.rotation.set(...r,'YXZ');a.renderOrder=-1;g.add(a)};
    net(w*1.15,d*1.15,.95,V(0,.05,0),[-Math.PI/2,0,rnd(0,6)]);net(w*.75,d*.75,.7,V(rnd(-.8,.8),.16,rnd(-.6,.6)),[-Math.PI/2+.05,0,rnd(0,6)]);for(const s of[-1,1]){net(3.4,3.1,.75,V(s*w*.47,1.25,-d*.3),[0,s*-.9,rnd(0,6)]);net(2.6,2.4,.6,V(s*w*.5,1,d*.32),[0,s*-.6,rnd(0,6)])}
    const l=halo('#ff3026',.28,w*.9);l.position.y=.5;g.add(l);webs.push({x,z,hw:w/2,hd:d/2,g,mats,l,k:1,gone:false})}
  // a field laptop on a crate: she takes over helicopters from it
  for(const[x,z]of L.laps||[]){const g=new T.Group();g.position.set(x,0,z);g.rotation.y=-Math.sign(x)*.7;S.add(g);mesh(new T.BoxGeometry(1.25,.82,.85),lam({color:'#3b4a44'}),V(0,.41,0),g);for(const q of[-.4,.4])mesh(new T.BoxGeometry(.1,.86,.9),metal,V(q,.42,0),g,false);
    mesh(new T.BoxGeometry(.86,.05,.56),dark,V(0,.86,.06),g);const keys=new T.Mesh(new T.PlaneGeometry(.78,.34),new T.MeshBasicMaterial({map:scr.on,color:'#3a7f86'}));keys.rotation.x=-Math.PI/2;keys.position.set(0,.89,.02);g.add(keys);
    const h=new T.Group();h.position.set(0,.88,-.22);h.rotation.x=-.22;g.add(h);mesh(new T.BoxGeometry(.86,.56,.04),dark,V(0,.28,0),h);const m=new T.MeshBasicMaterial({map:lapTex,fog:false});mesh(new T.PlaneGeometry(.78,.48),m,V(0,.28,.03),h,false);
    mesh(new T.CylinderGeometry(.015,.02,1.1,6),metal,V(-.52,1.3,-.3),g,false);const b=halo('#54e6ea',.9,.9);b.position.set(-.52,1.88,-.3);g.add(b);const gl=halo('#54e6ea',.3,2);gl.position.set(0,1.2,.3);g.add(gl);laps.push({x,z,pos:V(x,1.15,z),cd:0,p:0,m,b,gl});obs.push({x,z,hw:.6,hd:.45,h:1,lo:0,term:true})}
  const term=(x,z,id)=>{const g=new T.Group(),s=Math.sign(x);g.position.set(x+s*.55,0,z);g.rotation.y=-s*.95;S.add(g);
    mesh(new T.CylinderGeometry(.42,.52,.16,8),metal,V(0,.08,0),g);mesh(new T.BoxGeometry(.5,1.1,.34),dark,V(0,.65,0),g);for(const q of[-1,1])mesh(new T.BoxGeometry(.07,1.25,.42),metal,V(q*.3,.68,0),g);
    const head=new T.Group();head.position.set(0,1.38,.06);head.rotation.x=-.34;g.add(head);mesh(new T.BoxGeometry(1.06,.74,.1),metal,null,head);const m=new T.MeshBasicMaterial({map:scr.off,fog:false});mesh(new T.PlaneGeometry(.96,.64),m,V(0,0,.056),head,false);
    const bar=mesh(new T.BoxGeometry(.96,.05,.03),new T.MeshBasicMaterial({color:'#54e6ea',fog:false}),V(0,-.42,.05),head,false);bar.scale.x=.001;
    mesh(new T.CylinderGeometry(.025,.035,1.5,6),metal,V(.42,1.9,-.1),g,false);const b=halo('#ff3a2c',1,1.3);b.position.set(.42,2.7,-.1);g.add(b);const L=halo('#ff3a2c',.4,2.4);L.position.set(0,1.4,.4);g.add(L);
    terms.push({id,x,z,st:'off',p:0,pos:V(x+s*.4,1.5,z),m,bar,b,L,g});obs.push({x:x+s*.55,z,hw:.45,hd:.45,h:2,lo:0,term:true})};
  if(L.type==='gate')NTERM.forEach((p,i)=>term(...p,'n'+i));
  const core=new T.MeshBasicMaterial({color:'#ff6a58',transparent:true,opacity:.95,depthWrite:false,blending:T.AdditiveBlending,fog:false}),sheen=new T.MeshBasicMaterial({map:glow,color:'#ff2e22',transparent:true,opacity:.4,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
  if(L.gate){const g=new T.Group();g.position.set(0,0,L.gate);S.add(g);for(const q of[-1,1]){mesh(new T.BoxGeometry(.7,4.2,.8),metal,V(q*6.3,2.1,0),g);mesh(new T.BoxGeometry(.1,3.6,.2),lamp,V(q*5.93,2.1,.1),g,false)}
    const bars=new T.Group();g.add(bars);for(let j=0;j<7;j++){mesh(new T.BoxGeometry(11.9,.05,.05),core,V(0,.35+j*.58,0),bars,false);mesh(new T.PlaneGeometry(14,.4),sheen,V(0,.35+j*.58,0),bars,false)}let po=null;if(L.end){po=portal();po.position.z=-1.2;g.add(po);const a=halo('#54e6ea',0,11);a.position.set(0,2.8,-1);g.add(a);po.glow=a;const r=new T.Mesh(new T.RingGeometry(1.9,2.3,4,1,Math.PI/4),new T.MeshBasicMaterial({color:'#54e6ea',transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,fog:false}));r.rotation.x=-Math.PI/2;r.position.set(0,.06,-1.2);g.add(r);po.ring=r}gate={L:bars,open:false,k:0,z:L.gate,po}}}
export function setTerm(id,st){const t=terms.find(t=>t.id===id);if(t&&t.st!==st){t.st=st;if(st!=='done')t.p=0}return t}
export const inWeb=(x,z)=>webs.some(w=>!w.gone&&Math.abs(x-w.x)<w.hw&&Math.abs(z-w.z)<w.hd);
// a web spat on the road by a brood mother, or burnt away by anything hot
export function burn(p,r){for(const w of webs)if(!w.gone&&Math.abs(p.x-w.x)<w.hw+r*.6&&Math.abs(p.z-w.z)<w.hd+r*.6){w.gone=true;for(let i=0;i<5;i++)fx.blast(V(w.x+rnd(-1,1)*w.hw,rnd(.2,.8),w.z+rnd(-1,1)*w.hd),rnd(.7,1.3),{life:rnd(.9,1.6),rise:1.2})}}
// a Heavy RAT walks straight through a barricade
const chunk=new T.DodecahedronGeometry(.24,0),chunkM=lam({color:'#6b7681'});
export function smash(o){o.gone=true;o.g.visible=false;for(let i=0;i<14;i++){const m=new T.Mesh(chunk,chunkM);m.position.set(o.x+rnd(-1.1,1.1),rnd(.2,1),o.z);m.scale.setScalar(rnd(.4,1.3));S.add(m);rubble.push({m,v:V(rnd(-3,3),rnd(2,6),rnd(-4,4)),t:0})}}
// the tallest thing under a point that feet at height y can stand on
export function ground(x,z,y){let h=0;for(const o of obs)if(!o.gone&&!o.lo&&Math.abs(x-o.x)<o.hw+.12&&Math.abs(z-o.z)<o.hd+.12&&y>=o.h-.3)h=Math.max(h,o.h);return h}
// what stops her here, if anything. low: she is crouching or crawling
export function blocked(x,z,y,low){for(const o of obs)if(!o.gone&&Math.abs(x-o.x)<o.hw+.34&&Math.abs(z-o.z)<o.hd+.36){if(o.lo?!low:y<o.h-.3)return o}return null}
export const under=(x,z)=>obs.some(o=>!o.gone&&o.lo&&Math.abs(z-o.z)<o.hd+.4);
// how far a shot travels before it meets a barricade, or Infinity
export function wallHit(p,d){let best=Infinity,hit=null;for(const o of obs){if(o.gone||o.term)continue;let a=0,b=best;for(const[q,v,l,h]of[[p.x,d.x,o.x-o.hw,o.x+o.hw],[p.y,d.y,o.lo,o.h],[p.z,d.z,o.z-o.hd,o.z+o.hd]]){if(Math.abs(v)<1e-6){if(q<l||q>h){b=-1;break}continue}let s=(l-q)/v,e=(h-q)/v;if(s>e)[s,e]=[e,s];a=Math.max(a,s);b=Math.min(b,e);if(a>b)break}if(a<=b&&a>.25&&a<best){best=a;hit=o}}return{t:best,o:hit}}
export const wall=(p,d)=>wallHit(p,d).t;
export const hitsCover=p=>obs.find(o=>!o.gone&&!o.term&&Math.abs(p.x-o.x)<o.hw&&Math.abs(p.z-o.z)<o.hd+.15&&p.y<o.h&&p.y>o.lo);
export function update(t,dt){screens(t);for(const o of obs)if(o.fly&&!o.gone){o.fly.y-=12*dt;const p=o.g.position;p.x+=o.fly.x*dt;p.z+=o.fly.z*dt;p.y=Math.max(0,p.y+o.fly.y*dt);o.g.rotation.x+=dt*9}for(const k of terms){const c=k.st==='off'?'#ff3a2c':'#54e6ea',on=k.st==='on',q=on?.65+.35*Math.sin(t*6):.5;k.m.map=scr[k.st];k.b.material.color.set(c);k.b.material.opacity=q;k.b.scale.setScalar(on?.7+q*.4:.5);k.L.material.color.set(c);k.L.material.opacity=on?.22*q:.14;k.bar.scale.x=Math.max(.001,k.st==='done'?1:k.p)}
  for(const w of webs){if(w.gone&&w.k>0){w.k=Math.max(0,w.k-dt*1.1);for(const m of w.mats){m.opacity=m.o*w.k;m.color.setRGB(1,.3+.7*w.k,.2+.8*w.k)}if(w.k<=0)w.g.visible=false}w.l.material.opacity=(.22+.08*Math.sin(t*2+w.x))*w.k}
  for(const l of laps){l.cd=Math.max(0,l.cd-dt);const on=l.cd<=0;l.m.color.setScalar(on?1:.25);l.b.material.opacity=on?.6+.4*Math.sin(t*5):.15;l.gl.material.opacity=on?.3:.05}
  const g=gate;if(g){g.k=Math.min(1,Math.max(0,g.k+(g.open?1:-1)*dt*1.4));g.L.visible=g.k<1&&(g.k<.05||Math.random()>g.k);g.L.scale.y=1-g.k*.9;if(g.po){const u=g.po.material.uniforms,k=g.k*g.k;g.po.visible=k>.01;u.t.value=t;u.k.value=k*.9;g.po.scale.set(4.6*(.2+.8*k),5.6*k,1);g.po.glow.material.opacity=k*(.42+.08*Math.sin(t*3));g.po.ring.material.opacity=k*.7}}
  rubble=rubble.filter(r=>{r.t+=dt;r.v.y-=14*dt;r.m.position.addScaledVector(r.v,dt);if(r.m.position.y<.1){r.m.position.y=.1;r.v.set(r.v.x*.5,-r.v.y*.25,r.v.z*.5)}r.m.rotation.x+=r.v.z*dt*2;if(r.t>7){S.remove(r.m);return false}return true})}
