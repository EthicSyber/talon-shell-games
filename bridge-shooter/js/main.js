import * as T from './three.module.min.js';
import * as bridge from './bridge.js';
import {glow,digits} from './bridge.js';
import * as laptop from './laptop.js';
import * as Talon from './talon.js';
import {ACTS,SRC_W,SRC_H} from './talon.js';
import {Foe,KINDS,load as loadFoes,setup as setupFoes,need,ready,keep} from './foes.js';
import {make as spiderLegs} from './legs.js';
import * as fx from './fx.js';
import {Nexus,Node,load as loadNexus} from './nexus.js';
import * as props from './props.js';
import {STAGES,BOSSES,ARENA,ARENA_STAGE,ABIL,SHOTS,TIERS,RANGES,DISRUPT,NTERM} from './stages.js';
import {S as snd,wake,mute} from './sound.js';

const $=s=>document.querySelector(s),clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,rnd=(a,b)=>a+Math.random()*(b-a),damp=(a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt));
const cw=$('#world'),co=$('#over'),g=co.getContext('2d');
const R=new T.WebGLRenderer({canvas:cw,antialias:true});R.setPixelRatio(Math.min(1.75,devicePixelRatio));
const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.1,700),scenery=bridge.update;bridge.init(scene);props.init(scene);
let W=1,H=1,D=1;
setupFoes(R);
function size(){W=innerWidth;H=innerHeight;D=Math.min(2,devicePixelRatio);R.setSize(W,H,false);co.width=W*D;co.height=H*D;cam.aspect=W/H;cam.updateProjectionMatrix()}
addEventListener('resize',size);size();

const TEAL=new T.Color('#54e6ea'),RED=new T.Color('#ff3a2c'),WHITE=new T.Color('#ffffff');
const BLUE=new T.Color('#3f8dff'),PI=Math.PI,RANGE=21;      // RANGE: how close a helicopter must be before she can hack it
const P={},keys={},mouse={x:0,y:0,l:false,r:false};
let timers=[],foes=[],shots=[],bits=[],queue=[],mode='menu',paused=false,stage=0,wi=0,phase='walk',rest=0,round=0,wave=null,time=0,score=0,shake=0,viewPref='fp',fp=1,follow=.5,followNow=.5,best=0;
const opt={god:false,calm:false,inf:false,lock:true,tier:0};let range=0,picks=[],flying=[],ally=null,fade=0,fadeTo=null;let speed=1;
function reset(){Object.assign(P,{x:0,z:0,y:0,vy:0,yaw:0,pitch:0,turn:0,lv:1,ab:{},cd:{push:0,shock:0,bolt:0,lift:0},link:null,chg:0,slow:0,crawl:0,hp:100,hk:60,ammo:15,nades:3,gun:'pistol',act:null,at:0,acts:null,duck:0,duckWas:false,cool:0,recent:0,hurtT:9,moving:0,running:false,side:0,sideT:0,bob:0,hold:false,down:false,next:null,kick:0,pun:0,blockT:0,lift:null,lap:null,sh:0,pw:{over:0,rapid:0,slow:0}});if(ally){ally.f.free(scene);ally=null}picks.forEach(p=>scene.remove(p.m));picks=[];flying=[];fade=0;fadeTo=null;foes.forEach(f=>f.free(scene));foes=[];shots.forEach(s=>scene.remove(s.m));shots=[];bits.forEach(b=>scene.remove(b.m));bits=[];queue=[];timers=[];wave=null;phase='walk';wi=0;rest=0;round=0;shake=0;fx.clear();$('#boss').hidden=true}
reset();

// ---------- actions ----------
const NEEDS_FP=new Set(['hack','nade','block','shove','toFists','toGun','punchL','punchR','pickup','push','shock','bolt','link','unlink','lift','toss']);
const busy=()=>P.act&&P.act!=='shot'&&P.act!=='unlink',mult=()=>STAGES[stage];
// every fight is in first person; third person is only for walking while the bridge is quiet
const fighting=()=>foes.length>0||queue.length>0||mode==='boss'||(mode==='waves'&&(phase==='fight'||phase==='boss'||!!STAGES[stage].arena));
const ahead=()=>({x:-Math.sin(P.yaw),z:-Math.cos(P.yaw)}),far=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const wantFP=()=>true;      // first person only; the third-person clips stay in the art for later scenes
function start(act,force){if(P.down||(P.act&&!force))return false;P.act=act;P.at=0;P.fired=false;if(act!=='reloadtp')P.recent=Math.max(P.recent,.9);return true}
function fire(big){
  if(fp<.7){if(mode==='free')P.recent=2.2;return}      // no shots in third person
  if(P.down||P.cool>0||P.lift||(P.act&&!['shot','raise','unlink'].includes(P.act)))return;
  if(P.gun==='fists'){P.pun^=1;if(start(P.pun?'punchR':'punchL',true)){P.cool=.3;snd.swing()}return}
  const need=big?4:1,S=SHOTS[P.lv],fast=P.pw.rapid>0;if(!opt.inf&&!fast&&P.ammo<need){snd.empty();P.cool=.25;reload();return}
  if(!opt.inf&&!fast)P.ammo-=need;P.recent=2.2;P.cool=(big?.62:.17)*(fast?.5:1);P.act=big?'kick':'shot';P.at=0;P.kick=big?1:.45;shake=Math.max(shake,big?.3+P.chg*.5:.1);(big?snd.big:snd.shot)();const r=ray(),from=muzzle();
  // split binary sends three shots side by side, heavy shots stay single and go through everything in line
  for(const k of!big&&S.fan?[0,-1,1]:[0]){const q={o:r.o,d:r.d.clone().applyAxisAngle(UP,k*.045)},hs=aimAll(q),stop=Math.min(90,props.wall(q.o,q.d)),hit=big?hs:hs.slice(0,1),end=big?stop:hit[0]?.t??stop,to=q.o.clone().addScaledVector(q.d,end),n=(big?45+75*P.chg:S.n)*(big?1+.12*Math.max(0,P.lv-3):1);beam(from,to,S,big);
    for(const h of hit)later(from.distanceTo(h.p)/190,()=>{damage(h.foe,n,h.part,h.p,big);if(S.chain&&!h.foe.up)chain(h.foe,n*.5,S.chain+(big?2:0))});
    const ob=props.wallHit(q.o,q.d).o;if(ob?.barrel&&(big||!hit.length))later(stop/190,()=>barrel(ob));
    if(big||!hit.length){if(stop<90)spark(to,BLUE,big?14:5);else if(q.d.y<0){const t=-q.o.y/q.d.y;if(t<70)spark(q.o.clone().addScaledVector(q.d,t),BLUE,5)}}}
  for(const s of shots)if(s.foe&&s.soft&&s.m.position.distanceTo(closest(r,s.m.position))<(big?.9:.5)){s.dead=true;boom(s.m.position,1.2,RED,false)}
}
const UP=new T.Vector3(0,1,0);
// chain binary: the shot jumps on to the RATs standing near
function chain(f,n,k){const seen=[f];while(k-->0){const q=seen[seen.length-1],o=foes.filter(o=>o.alive&&!o.up&&!seen.includes(o)&&far(o,q)<6.5).sort((a,b)=>far(a,q)-far(b,q))[0];if(!o)return;zap(q.at(.5,.4),o.at(.5,.4),.03);damage(o,n,'bolt',o.at(.5,.4));seen.push(o);n*=.8}}
function reload(){if(P.gun==='pistol'&&(P.ammo<15||opt.inf)&&(!P.act||P.act==='shot')){const a=fp<.5&&!fighting()?'reloadtp':'reload';if(start(a,true))snd.mag()}}
const quiet=()=>mode==='waves'&&fp<.5&&!fighting();
// ---------- terminals and helicopters: hold the hack key until the link is full ----------
function linkable(){let b=null,bs=9;const see=(x,z,r,o)=>{const d=Math.hypot(x-P.x,z-P.z);if(d<r&&d<bs&&(d<1.6||inFront({x,z},.25))){bs=d;b=o}};
  for(const t of props.terms)if(t.st==='on'&&Math.hypot(t.pos.x-P.x,t.pos.z-P.z)<2.9){bs=Math.hypot(t.pos.x-P.x,t.pos.z-P.z);b={t}}
  for(const f of foes)if(f.kind==='node'&&f.alive&&f.up)see(f.x,f.z,4,{n:f});for(const l of props.laps)if(l.cd<=0)see(l.x,l.z,2.5,{l});if(b)return b;
  bs=.75;for(const f of foes)if(f.alive&&f.k.rotor&&far(f,P)<=RANGE){const p=f.at(.5,.6).project(cam),s=Math.hypot((p.x-mouse.x)*.8,p.y-mouse.y)+(p.z>1?9:0);if(s<bs){bs=s;b=f}}return b&&{f:b}}
function linking(dt){const want=(keys.KeyE||keys.hack)&&!P.down&&!P.lift&&(!P.act||['shot','link','unlink'].includes(P.act));let k=want?linkable():null;const off=()=>{keys.KeyE=keys.hack=false};
  for(const f of foes)if(f.ramp>0&&(k?.f||k?.n)!==f)f.ramp=Math.max(0,f.ramp-dt*.5);for(const l of props.laps)if(k?.l!==l)l.p=Math.max(0,l.p-dt);
  if(k&&P.act!=='link'){if(!start('link',true))k=null;else snd.hack()}P.link=k;
  if(!k){if(P.act==='link'&&!want)start('unlink',true);return}      // the armpad stays up as long as she holds the key, even if the signal drops for a moment
  P.linkT=(P.linkT||0)-dt;if(P.linkT<0){P.linkT=.16;snd.tick(k.t?k.t.p:k.l?k.l.p:(k.f||k.n).ramp||0)}
  if(k.t){k.t.p+=dt/2.4;if(k.t.p>=1){k.t.p=1;k.t.st='done';off();termDone(k.t)}}
  else if(k.l){k.l.p+=dt/.7;if(k.l.p>=1){k.l.p=0;off();openLap(k.l)}}
  else if(k.n){const f=k.n;f.ramp=(f.ramp||0)+dt/2;if(Math.random()<dt*14)spark(f.at(rnd(0,1),rnd(.2,.8)),TEAL,2);if(f.ramp>=1){f.ramp=0;f.up=false;f.open=f.tier>2?15:f.tier>1?22:1e9;off();snd.clear();boomRing(v3(f.x,.1,f.z),5,.6,TEAL);spark(f.at(.5,.5),TEAL,14);say('Shield down. Shoot the hourglass!',2.2)}}
  else{const f=k.f;f.ramp=(f.ramp||0)+dt/(f.kind==='gunship'?2.1:1.3);if(Math.random()<dt*16)spark(f.at(rnd(.3,.7),rnd(.4,.8)),TEAL,2);if(f.ramp>=1){pop(f.at(.5,.4),'DED-HACKed','#54e6ea');for(let i=0;i<10;i++)spark(f.at(rnd(.2,.8),rnd(.3,.9)),TEAL,2);kill(f);off()}}}
function termDone(t){snd.clear();spark(t.pos,TEAL,16);boomRing(v3(t.pos.x,.1,t.pos.z),5,.6,TEAL);
  if(t.id[0]==='n'){const f=foes.find(f=>f.kind==='nexus'&&f.alive);if(f)shieldDown(f);return}
  if(mode==='free'){P.hp=100;P.nades=3;P.ammo=15;say('Terminal hacked. Health and grenades refilled');later(8,()=>{if(mode==='free')props.setTerm(t.id,'on')});return}
}
function give(o){if(!o)return;if(o.lv)P.lv=Math.max(P.lv,o.lv);for(const a of o.ab||[])P.ab[a]=true}
// ---------- Talon's abilities ----------
function ability(a){const A=ABIL[a];if(P.down||quiet()||mode==='menu')return;if(!P.ab[a]){say(`${A.name} is still locked`,1.2);return}if(P.cd[a]>0){snd.empty();return}if(busy())return;
  if(a==='lift')return liftUp();if(!start(a,true))return;P.palm=1;P.cd[a]=opt.inf?.6:A.cd;snd.charge();later(a==='bolt'?.13:.16,()=>({push,shock,bolt:lightning})[a]())}
// ---------- kinetic levitation: an open hand lifts a RAT, a widow, a barrel or a barricade, and letting go throws it where she looks ----------
const canLift=f=>f.alive&&!f.k.boss&&!f.k.rotor&&!f.k.fixed&&!f.k.big&&!(f.kind==='heavy'&&f.shield>0)&&!['arrive','drop','blink','held','thrown'].includes(f.st);
function liftUp(){let b=null,bs=.5;const look=(p,o,w=0)=>{p.project(cam);const q=Math.hypot((p.x-mouse.x)*.9,(p.y-mouse.y)*.7)+w;if(p.z<1&&q<bs){bs=q;b=o}};
  for(const f of foes)if(canLift(f)&&far(f,P)<19)look(f.at(.5,.45),{f});for(const o of props.obs)if(o.g&&!o.gone&&!o.fly&&!o.air&&(o.barrel||o.low)&&far(o,P)<15)look(v3(o.x,.6,o.z),{o},.06);
  if(!b){say('Nothing light enough to lift there',1.1);snd.empty();return}if(!start('lift',true))return;P.lift={...b,t:0};snd.lift();if(b.f){b.f.st='held';b.f.t=0;b.f.hot=0;b.f.u.uFade.value=1}else{b.o.air=true;b.o.gone=true}}
function lifting(dt){const L=P.lift;P.autoLift=Math.max(0,(P.autoLift||0)-dt);if(!L)return;L.t+=dt;if(L.f&&!L.f.alive||P.down){if(L.o)dropProp(L.o,v3(0,0,0));P.lift=null;if(P.act==='lift')P.act=null;return}
  const r=ray(),t=r.o.clone().addScaledVector(r.d,6.2);t.y=Math.max(P.y+1,t.y-.5);P.palm=1;
  if(L.f){const f=L.f;f.x=damp(f.x,t.x,6,dt);f.z=damp(f.z,t.z,6,dt);f.y=damp(f.y,t.y-f.k.tall*.35,6,dt)}else{const p=L.o.g.position;p.set(damp(p.x,t.x,6,dt),damp(p.y,t.y-.4,6,dt),damp(p.z,t.z,6,dt));L.o.g.rotation.y+=dt*1.6}
  const c=L.f?L.f.at(.5,.5):L.o.g.position.clone().add(v3(0,.5,0));if(Math.random()<dt*26){const q=rnd(0,6.3),m=sprite(digits,BLUE,c.clone().add(v3(Math.cos(q)*.9,rnd(-.7,.7),Math.sin(q)*.5)),.5);m.scale.y=.13;bit(m,.5,{v:v3(0,rnd(.6,1.6),0)})}if(Math.random()<dt*9)zap(palm(),c,.018);
  if(L.t>.4&&(!(keys.KeyT||P.autoLift>0)||mouse.l)||L.t>6)toss()}
function toss(){const L=P.lift,r=ray(),h=aimAll(r).find(h=>h.foe!==L.f),from=L.f?v3(L.f.x,L.f.y+.6,L.f.z):L.o.g.position.clone(),to=h?h.p:r.o.clone().addScaledVector(r.d,Math.min(26,r.d.y<-.02?-r.o.y/r.d.y:26)),v=to.sub(from).normalize().multiplyScalar(25);v.y+=1.2;P.lift=null;P.cd.lift=opt.inf?.5:ABIL.lift.cd;start('toss',true);snd.toss();shake=Math.max(shake,.45);mouse.l=false;
  if(L.f){L.f.st='thrown';L.f.t=0;L.f.v=v;L.f.bumped=[]}else dropProp(L.o,v)}
const dropProp=(o,v)=>flying.push({o,v,t:0});
function aloft(f,dt){if(f.st==='held'){if(P.lift?.f!==f){f.st='thrown';f.t=0;f.v=v3(0,0,0);f.bumped=[]}f.part('hurt',.35+.2*Math.sin(f.t*5));f.roll=Math.sin(f.t*2.3)*.22;f.flash=.25+.1*Math.sin(f.t*9);f.u.uTint.value.copy(BLUE);return true}
  f.v.y-=11*dt;f.x+=f.v.x*dt;f.y+=f.v.y*dt;f.z+=f.v.z*dt;f.roll+=dt*(f.v.x>0?-9:9);f.part('hurt',.5);const over=Math.abs(f.x)>6.6;
  if(!over){if(f.x*f.v.x>0&&Math.abs(f.x)>6.3&&f.y<1.1)f.v.x*=-.3;for(const o of foes)if(o!==f&&o.alive&&!f.bumped.includes(o)&&Math.hypot(o.x-f.x,o.z-f.z)<(o.k.fixed?2:1.5)&&Math.abs(o.y-f.y)<(o.k.rotor?4:2)){f.bumped.push(o);snd.boom();shake=Math.max(shake,.4);boomRing(v3(o.x,Math.max(.2,f.y),o.z),3,.4,BLUE);if(o.shield>0)breakShield(o,o.at(.84,.4));damage(o,o.k.rotor?60:52,'bolt',o.at(.5,.4));stagger(o,1.1);f.v.multiplyScalar(.5)}
    for(const o of props.obs)if(o.barrel&&!o.gone&&Math.hypot(o.x-f.x,o.z-f.z)<1&&f.y<1.2)barrel(o)}
  if(over&&f.y<-9){f.y=0;f.gone=1;if(f.alive){pop(v3(clamp(f.x,-6,6),1.5,f.z),'Off the bridge','#8fc0ff');f.x=clamp(f.x,-6,6);kill(f)}return false}
  if(!over&&f.y<=0){f.y=0;f.roll=0;f.st='run';f.t=0;f.v=null;boomRing(v3(f.x,.08,f.z),2.6,.4,BLUE);snd.land();spark(v3(f.x,.3,f.z),BLUE,8);stagger(f,1.2);damage(f,58,'bolt',f.at(.5,.4))}return true}
// barrels and barricades in the air
function flyProps(dt){flying=flying.filter(q=>{const p=q.o.g.position;q.t+=dt;q.v.y-=11*dt;p.addScaledVector(q.v,dt);q.o.g.rotation.x+=dt*7;const hit=foes.find(f=>f.alive&&Math.hypot(f.x-p.x,f.z-p.z)<(f.k.fixed?2:1.5)&&Math.abs(f.at(.5,.5).y-p.y)<(f.k.rotor?3.4:1.9));
  if(hit||p.y<=0||q.t>3){p.y=Math.max(0,p.y);q.o.air=false;if(Math.abs(p.x)>7.4&&p.y<=.1&&!hit){q.o.g.visible=false;return false}if(q.o.barrel){q.o.gone=false;barrel(q.o)}else{q.o.g.visible=false;q.o.x=p.x;q.o.z=p.z;props.smash(q.o);snd.boom();shake=Math.max(shake,.5);boomRing(v3(p.x,.1,p.z),4,.4,BLUE);for(const f of foes)if(f.alive&&Math.hypot(f.x-p.x,f.z-p.z)<2.6){if(f.shield>0)breakShield(f,f.at(.84,.4));damage(f,70,'bolt',f.at(.5,.45));stagger(f,1.2)}}return false}return true})}
// ---------- the field laptop: a code lock, then she flies the helicopter and shoots from it ----------
function openLap(l){const f=foes.filter(f=>f.alive&&f.k.rotor).sort((a,b)=>far(a,P)-far(b,P))[0];P.act=null;P.chg=0;letGo();P.lap={l,st:'crack',f,call:!f,name:f?f.k.name:'Helicopter',q:0,dir:1,n:0,at:rnd(.25,.75),wide:.24,bad:0,hurt:0,yaw:0,pitch:-.35,mis:0,gun:0,left:17};snd.hack()}
function closeLap(){const L=P.lap;if(!L)return;P.lap=null;letGo();if(L.st==='fly'){L.l.cd=opt.inf?3:40;if(ally){ally.auto=true;ally.t=0}say(`${L.name} keeps fighting for you`,2)}}
function lapPress(){const L=P.lap;if(!L||L.st!=='crack'||L.bad>0)return;if(Math.abs(L.q-L.at)<L.wide/2+.012){L.n++;snd.ok();L.at=rnd(.15,.85);L.wide*=.84;if(L.n>2)takeOver(L)}else{L.bad=.4;L.n=Math.max(0,L.n-1);snd.bad()}}
function takeOver(L){let f=L.f?.alive&&foes.includes(L.f)?L.f:foes.find(f=>f.alive&&f.k.rotor);if(!f){if(!ready('heli')){need('heli');say('No helicopter in reach yet',1.5);P.lap=null;return}f=new Foe('heli',0,P.z-26);f.y=14;scene.add(f.mesh);f.st='fly'}else foes.splice(foes.indexOf(f),1);
  if(ally)ally.f.free(scene);f.hk=true;f.hot=0;f.ramp=0;f.lean=0;f.y=Math.max(f.y,6);ally={f,auto:false,t:0,cool:0};L.st='fly';L.name=f.k.name;snd.clear();say('');msgT=0;
  const t=foes.filter(f=>f.alive&&!f.up).sort((a,b)=>far(a,P)-far(b,P))[0];L.yaw=t?Math.atan2(-(t.x-P.x),-(t.z-P.z)):0}
function lapRun(dt){const L=P.lap;if(!L)return;L.hurt=Math.max(0,L.hurt-dt*1.2);if(L.st==='crack'){L.bad=Math.max(0,L.bad-dt);L.q+=L.dir*dt*(.62+.16*L.n);if(L.q>1){L.q=1;L.dir=-1}if(L.q<0){L.q=0;L.dir=1}return}
  L.left-=dt;L.mis=Math.max(0,L.mis-dt);L.gun-=dt;if(!ally||L.left<=0){closeLap();return}
  if(mouse.l&&L.gun<=0){L.gun=.1;L.side=-(L.side||1);const r=ray(),h=aimAll(r)[0],w=props.wallHit(r.o,r.d),t=h?h.t:Math.min(w.t,r.d.y<-.01?-r.o.y/r.d.y:90,90),to=r.o.clone().addScaledVector(r.d,t);beam(cam.localToWorld(v3(L.side*1.1,-.9,-1.6)),to,SHOTS[1]);snd.gun();shake=Math.max(shake,.12);if(h)later(.06,()=>damage(h.foe,13,h.part==='dome'?'dome':'bolt',h.p));else{spark(to,TEAL,4);if(w.o?.barrel&&w.t<=t+.1)barrel(w.o)}}}
function lapMissile(){const L=P.lap;if(!L||L.st!=='fly'||L.mis>0)return;L.mis=1.5;const r=ray(),h=aimAll(r)[0],to=h?h.p.clone():r.o.clone().addScaledVector(r.d,r.d.y<-.02?Math.min(60,-r.o.y/r.d.y):50),air=h?.foe.k.rotor;snd.swing();const m=sprite(glow,TEAL,cam.localToWorld(v3(0,-1,-2)),.9);shots.push({kind:'nade',m,a:m.position.clone(),b:to,t:0,d:.55,n:110});if(air)later(.55,()=>{damage(h.foe,190,'bolt',h.p);boom(h.p,3,TEAL)})}
// the camera under the helicopter while she flies it
function lapCam(dt){const L=P.lap;if(L?.st!=='fly'||!ally)return;const f=ally.f,t=time;f.x=damp(f.x,Math.sin(t*.35)*3.2,2,dt);f.z=damp(f.z,P.z+7+Math.sin(t*.23)*2,2,dt);f.y=damp(f.y,9+Math.sin(t*.8)*.4,2,dt);const sh=shake*shake*.02;cam.position.set(f.x,f.y-.4,f.z);cam.rotation.set(L.pitch+rnd(-1,1)*sh,L.yaw+rnd(-1,1)*sh,Math.sin(t*.6)*.025,'YXZ');if(Math.abs(cam.fov-62)>.1){cam.fov=62;cam.updateProjectionMatrix()}cam.updateMatrixWorld()}
function lapPaint(){const L=P.lap;g.textAlign='left';if(L.st==='crack')laptop.crack(g,W,H,L,time);else laptop.fly(g,W,H,L,time,!!aimAt(ray()));g.textAlign='left'}
// left alone it keeps shooting for her, then flies off
function allyRun(dt){if(!ally)return;const f=ally.f;f.age+=dt;f.t+=dt;f.flash=0;f.loop(f.A.a.light&&ally.auto?'light':'idle',10,dt);ally.t+=dt;if(!ally.auto)return;
  if(ally.t>15){f.y+=dt*(ally.t-15)*6;f.z-=dt*12;if(ally.t>18.5){f.free(scene);ally=null}return}
  f.x=damp(f.x,Math.sin(f.age*.4)*6.5,1,dt);f.y=damp(f.y,7,1,dt);f.z=damp(f.z,P.z-11+Math.sin(f.age*.27)*5,1,dt);if((ally.cool-=dt)<0){const t=foes.filter(o=>o.alive&&!o.up&&Math.hypot(o.x-f.x,o.z-f.z)<36).sort((a,b)=>(b.k.rotor?1:0)-(a.k.rotor?1:0)||far(a,f)-far(b,f))[0];ally.cool=t?.3:.6;if(t){beam(f.at(rnd(.4,.6),.72),t.at(.5,.45),SHOTS[1]);snd.gun();later(.08,()=>damage(t,11,'bolt',t.at(rnd(.3,.7),rnd(.3,.6))))}}}
// ---------- power-ups ----------
const PICK={hp:{name:'Repair',c:'#5dffb0',s:'+',say:'Shell repaired'},shield:{name:'Shell shield',c:'#54e6ea',s:'shield',say:'Shell shield: takes the next 60 damage'},over:{name:'Overclock',c:'#8f6bff',s:'2x',say:'Overclock: double damage'},rapid:{name:'Rapid fire',c:'#4aa4ff',s:'>>',say:'Rapid fire, no reloading'},slow:{name:'Slow time',c:'#ffd27a',s:'glass',say:'The hourglass slows them down'},cell:{name:'Power cell',c:'#e9f0f4',s:'bolt',say:'All abilities, hack and grenades are full'}};
const face2=(c,f)=>{const k=document.createElement('canvas');k.width=k.height=128;const g=k.getContext('2d');g.strokeStyle=g.fillStyle=c;g.shadowColor=c;g.shadowBlur=14;g.lineWidth=7;g.lineJoin='round';f(g);const t=new T.CanvasTexture(k);t.colorSpace=T.SRGBColorSpace;return t};
for(const k in PICK){const p=PICK[k];p.map=face2(p.c,g=>{g.beginPath();g.moveTo(64,8);g.lineTo(120,64);g.lineTo(64,120);g.lineTo(8,64);g.closePath();g.globalAlpha=.3;g.fill();g.globalAlpha=1;g.stroke();g.fillStyle='#fff';g.strokeStyle='#fff';g.beginPath();if(p.s==='shield'){g.moveTo(64,36);g.lineTo(88,46);g.lineTo(84,76);g.lineTo(64,92);g.lineTo(44,76);g.lineTo(40,46);g.closePath();g.stroke()}else if(p.s==='glass'){g.moveTo(44,38);g.lineTo(84,38);g.lineTo(44,90);g.lineTo(84,90);g.closePath();g.fill()}else if(p.s==='bolt'){g.moveTo(70,32);g.lineTo(44,70);g.lineTo(62,70);g.lineTo(56,98);g.lineTo(84,58);g.lineTo(66,58);g.closePath();g.fill()}else{g.font='700 46px BC,sans-serif';g.textAlign='center';g.fillText(p.s,64,80)}})}
function drop(kind,x,z,life=16){const p=PICK[kind],G=new T.Group();x=clamp(x,-3.9,3.9);G.position.set(x,0,z);const s=new T.Sprite(new T.SpriteMaterial({map:p.map,transparent:true,depthWrite:false,fog:false}));s.scale.setScalar(.95);s.position.y=1.05;G.add(s);const mk=(w,h,y,o)=>{const a=new T.Sprite(new T.SpriteMaterial({map:glow,color:p.c,transparent:true,opacity:o,depthWrite:false,fog:false,blending:T.AdditiveBlending}));a.scale.set(w,h,1);a.position.y=y;G.add(a);return a};mk(2.2,2.2,1.05,.45);mk(.55,6.5,2.6,.5);scene.add(G);picks.push({kind,x,z,m:G,s,t:0,life})}
function take(k){const p=PICK[k];snd.pick();say(p.say,1.8);if(k==='hp')P.hp=Math.min(100,P.hp+60);else if(k==='shield')P.sh=60;else if(k==='cell'){for(const a in P.cd)P.cd[a]=0;P.hk=100;P.nades=3;P.ammo=15}else P.pw[k]=k==='slow'?8:12}
function picking(dt){picks=picks.filter(p=>{p.t+=dt;p.s.position.y=1.05+Math.sin(p.t*2.4)*.12;p.s.material.rotation=Math.sin(p.t*1.3)*.16;if(p.life-p.t<4)p.m.visible=Math.sin(p.t*14)>-.4;const got=Math.hypot(p.x-P.x,p.z-P.z)<1.35&&!P.down&&!P.lap;if(got){take(p.kind);spark(v3(p.x,1,p.z),new T.Color(PICK[p.kind].c),14)}if(got||p.t>p.life){scene.remove(p.m);p.m.traverse(o=>o.material?.dispose());return false}return true})}

const inFront=(f,cos)=>{const a=aimDir(),d=far(f,P)||1;return((f.x-P.x)*a.x+(f.z-P.z)*a.z)/d>cos};
const aimDir=()=>{const d=ray().d,l=Math.hypot(d.x,d.z)||1;return{x:d.x/l,z:d.z/l}};
function push(){const a=aimDir(),o=v3(P.x+a.x,1.3+P.y,P.z+a.z);snd.push();shake=Math.max(shake,.7);for(let i=0;i<4;i++)later(i*.05,()=>{const m=new T.Mesh(ringG,ringM(BLUE,.95-i*.15));m.position.copy(o);m.rotation.y=Math.atan2(a.x,a.z);scene.add(m);m.scale.setScalar(.5);bit(m,.5,{grow:9,v:v3(a.x*24,0,a.z*24)})});
  for(const f of foes)if(f.alive&&far(f,P)<14&&inFront(f,.5)&&!f.k.rotor&&!f.k.fixed){f.push=f.k.boss?9:f.kind==='heavy'?11:24;f.vy=f.k.boss?0:f.kind==='heavy'?1.5:4.5;if(f.k.boss&&f.st==='wind'){f.st='run';f.t=0;f.hot=0;f.cool=1}stagger(f,1.3);damage(f,14,'body',f.at(.5,.45))}
  for(const s of shots)if(s.kind==='bolt'&&s.foe&&!s.back){const d=Math.hypot(s.m.position.x-P.x,s.m.position.z-P.z);if(d<14&&((s.m.position.x-P.x)*a.x+(s.m.position.z-P.z)*a.z)/d>.4){s.back=true;s.v.multiplyScalar(-1.5);s.n=30;s.t=0;s.m.material.color.copy(BLUE)}}
  for(const o of props.obs)if(o.barrel&&!o.gone&&!o.fly&&far(o,P)<12&&((o.x-P.x)*a.x+(o.z-P.z)*a.z)/(far(o,P)||1)>.5){o.fly={x:a.x*19,y:3.4,z:a.z*19};later(.55,()=>barrel(o))}      // the push throws barrels like bombs
  disrupt('push')}
function shock(){const o=v3(P.x,.12,P.z);snd.boom();shake=1;for(let i=0;i<3;i++)later(i*.08,()=>boomRing(o,11-i*2,.6,i?TEAL:BLUE));fx.blast(v3(P.x,.6,P.z),2.4,{color:new T.Color('#2f7dff'),life:.7});
  for(let i=0;i<26;i++){const q=i/26*PI*2,m=sprite(digits,BLUE,v3(P.x+Math.cos(q),.5,P.z+Math.sin(q)),.9);m.scale.y=.24;bit(m,.7,{v:v3(Math.cos(q)*12,rnd(1,3),Math.sin(q)*12),grav:5})}
  for(const f of foes){const d=far(f,P);if(f.alive&&d<10.5&&!f.k.rotor&&!f.k.fixed){f.vy=f.k.boss?0:f.kind==='heavy'?2:6;f.push=f.k.boss?4:7;if(f.shield>0)f.shield-=40;stagger(f,1.4);damage(f,46*(1-d/10.5*.5),'body',f.at(.5,.5))}}
  for(const s of shots)if(s.foe&&s.kind==='bolt'&&Math.hypot(s.m.position.x-P.x,s.m.position.z-P.z)<9)s.dead=true;near(P,9,.1);props.burn(P,8);disrupt('shock')}
function zap(a,b,w=.05){for(const[c,k]of[[BLUE,3],[WHITE,1]]){let p=a.clone();const n=Math.max(4,Math.ceil(a.distanceTo(b)/1.1));for(let i=1;i<=n;i++){const q=a.clone().lerp(b,i/n);if(i<n)q.add(v3(rnd(-.35,.35),rnd(-.35,.35),rnd(-.35,.35)));const m=new T.Mesh(geo,new T.MeshBasicMaterial({color:c,transparent:true,opacity:k>1?.55:1,fog:false,blending:T.AdditiveBlending,depthWrite:false}));m.position.copy(p).add(q).multiplyScalar(.5);m.lookAt(q);{const e=w*k*clamp(m.position.distanceTo(cam.position)/9,.12,1);m.scale.set(e,e,p.distanceTo(q))}scene.add(m);bit(m,.16);p=q}}}
const palm=()=>cam.localToWorld(v3(.42,-.2,-1.9));
function lightning(){snd.zap();shake=Math.max(shake,.5);const r=ray(),seen=[];let f=aimAt(r)?.foe||target()||foes.filter(f=>f.alive&&!(f.kind==='node'&&f.up)&&far(f,P)<26&&inFront(f,.4)).sort((a,b)=>far(a,P)-far(b,P))[0];
  if(!f||f.up){const to=f?aimAt(r)?.p||f.at(.5,.5):r.o.clone().addScaledVector(r.d,Math.min(22,props.wall(r.o,r.d)));for(let i=0;i<3;i++)later(i*.07,()=>zap(palm(),to));if(f)f.ripple?.(to);disrupt('bolt');return}
  let n=f.k.boss?110:70;while(f&&seen.length<7){seen.push(f);n*=.88;const q=f;near(q,2.4,.15);later(seen.length*.05,()=>{if(q.k.armor)q.jam=1.5;damage(q,q.k.rotor?50:n,'bolt',q.at(.5,.4));stagger(q,1)});f=foes.filter(o=>o.alive&&!o.up&&!seen.includes(o)&&far(o,q)<10).sort((a,b)=>far(a,q)-far(b,q))[0]}
  for(let k=0;k<4;k++)later(k*.07,()=>{let a=palm();for(const q of seen){const b=q.at(rnd(.4,.6),rnd(.3,.5));zap(a,b);if(!k)for(let i=0;i<3;i++)spark(b,BLUE,2);a=b}});disrupt('bolt')}
// ---------- the RAT Nexus: shield, terminals, disruption ----------
function shieldUp(f){f.up=true;f.dis=false;props.setTerm('n'+f.ph,'on');say(f.ph?'Shield is back. Find the next terminal':'Hack the lit terminal to drop the shield',3)}
function shieldDown(f){f.up=false;f.dis=false;f.open=24;f.cool=.3;const a=DISRUPT[f.ph];P.ab[a]=true;P.cd[a]=0;boom(f.at(.5,.5),3,RED,false);say(`Shield down! Disrupt it with ${ABIL[a].name.toLowerCase()} (${ABIL[a].key})`,4)}
function disrupt(a){const f=foes.find(f=>f.kind==='nexus'&&f.alive);if(!f||!(a==='shock'||inFront(f,.5)))return;if(f.up){f.ripple(f.at(.5,.55));return}if(f.dis||DISRUPT[f.ph]!==a)return;
  f.dis=true;f.jam=2.2;f.kickT=0;f.open+=8;f.flash=1;hitNexus(f,260);pop(f.at(.5,.3),'Disrupted','#8fc0ff');say('Core exposed. Shoot the hourglass!',2.4);for(let i=0;i<14;i++)later(i*.13,()=>{if(!f.alive)return;zap(f.at(rnd(.2,.8),rnd(.05,.9)),f.at(rnd(.2,.8),rnd(.05,.9)),.06);spark(f.at(rnd(.3,.7),rnd(.1,.9)),BLUE,4)})}
function hitNexus(f,n){const fl=f.k.hp*(1-(f.ph+1)/3);f.hp=Math.max(fl,f.hp-n);if(f.hp>fl)return;if(f.ph===2){f.hp=0;kill(f);return}f.ph++;boom(f.at(.5,.5),4,TEAL);shieldUp(f)}
function hack(){if(quiet())return;if(busy())return;if(linkable())return;const h=foes.find(f=>f.alive&&f.k.rotor);if(h&&!foes.some(f=>f.alive&&!f.k.rotor)){say('Out of hack range. Wait for it to come closer',1.4);return}if(!opt.inf&&P.hk<50){say('Hack is still charging');return}const f=target();if(start('hack',true)){P.tgt=f;snd.hack();if(f)f.mark=true}}
function nade(){if(quiet())return;if(busy())return;if(!opt.inf&&P.nades<1){say('No grenades left');return}if(start('nade',true)&&!opt.inf)P.nades--}
function swap(to){if(quiet())return;if(P.gun===to||busy())return;if(start(to==='fists'?'toFists':'toGun',true))P.to=to}
function play(a){if(a==='shot')fire();else if(a==='kick'){P.chg=1;fire(true)}else if(a==='lift'){P.autoLift=1.4;ability('lift')}else if(ABIL[a])ability(a);else if(a==='jump')jump();else if(a==='turn')pivot(true),pivot(false);else if(a==='crawl')P.autoCrawl=2.5;else if(a==='reload')reload();else if(a==='hack')hack();else if(a==='nade')nade();else if(a==='fists')swap('fists');else if(a==='pistol')swap('pistol');else if(a==='block'){if(start('block',true)){P.hold=true;P.auto=.8}}else if(a==='duck'){P.autoDuck=1.2}else if(a==='left'||a==='right')step(a==='left'?-1:1);else if(a==='punch'){if(P.gun==='fists')fire();else{swap('fists');P.then='punch'}}else if(a==='pickup'){if(P.gun==='pistol')start('pickup',true)}}
// pivot: a tap turns her round for good, holding it looks behind and swings back on release
let pivT=0;function pivot(down){if(down){if(P.down||P.turn)return;pivT=performance.now();P.turn=PI;snd.swing()}else if(pivT){if(performance.now()-pivT>420)P.turn-=PI;pivT=0}}
function jump(){if(P.down||P.vy||P.duck>.5&&props.under(P.x,P.z))return;if(P.y<=props.ground(P.x,P.z,P.y)+.02){P.vy=6.3;snd.swing()}}
function step(d){P.dash=.32;P.dashD=d}
// what each finished action does
function done(a){P.act=null;
  if(a==='reload'||a==='reloadtp')P.ammo=15;
  if(a==='toFists'||a==='toGun'){P.gun=P.to;if(P.then){const t=P.then;P.then=null;play(t)}}
  if(a==='nade'&&P.gun==='fists')P.gun='pistol';
}
function onFrame(a,anim,i){
  if(a==='hack'&&!P.fired&&anim==='hack'&&i>=14){P.fired=true;if(!opt.inf)P.hk-=50;const f=P.tgt?.alive?P.tgt:target();if(f)hackFoe(f);else say('Nothing to hack')}
  if(a==='nade'&&!P.fired&&anim==='nade'&&i>=35){P.fired=true;throwNade()}
  if((a==='punchL'&&i>=3||a==='punchR'&&i>=3)&&!P.fired){P.fired=true;const r=ray();let b=null;for(const f of foes)if(f.alive){const d=Math.hypot(f.x-P.x,f.z-P.z);if(d<3.9&&(!b||d<b.d)){b={f,d}}}
    if(b){const p=b.f.at(.5,.3);damage(b.f,15,'body',p,true);snd.punch();shake=Math.max(shake,.25)}}
  if(a==='shove'&&!P.fired){P.fired=true;snd.swing();for(const f of foes)if(f.alive&&!f.k.boss&&f.kind!=='heli'&&Math.hypot(f.x-P.x,f.z-P.z)<4.2){f.push=f.kind==='heavy'?4:11;stagger(f,1);damage(f,4,'body',f.at(.5,.35))}}
}
// ---------- aiming ----------
const v3=(x,y,z)=>new T.Vector3(x,y,z);
function ray(){const v=v3(mouse.x,mouse.y,.5).unproject(cam),o=cam.position.clone();return{o,d:v.sub(o).normalize()}}
const closest=(r,p)=>r.o.clone().addScaledVector(r.d,Math.max(0,p.clone().sub(r.o).dot(r.d)));
function aimAll(r){const w=props.wall(r.o,r.d),l=[];for(const f of foes)if(f.alive){const h=f.hit(r.o,r.d);if(h&&(h.t<w||f.k.rotor)){h.foe=f;l.push(h)}}return l.sort((a,b)=>a.t-b.t)}
const aimAt=r=>aimAll(r)[0]||null;
function target(){let b=null,bs=.5;for(const f of foes)if(f.alive){const p=f.at(.5,.35).project(cam),s=Math.hypot((p.x-mouse.x)*.8,p.y-mouse.y)+(p.z>1?9:0);if(s<bs){bs=s;b=f}}return b}
let muz={x:0,y:0};
function muzzle(){return v3(muz.x/W*2-1,1-muz.y/H*2,.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(1.4).add(cam.position)}
// ---------- effects ----------
function sprite(map,c,p,s,o=1,add=true){const m=new T.Sprite(new T.SpriteMaterial({map,color:c,transparent:true,opacity:o,depthWrite:false,fog:false,blending:add?T.AdditiveBlending:T.NormalBlending}));m.position.copy(p);m.scale.set(s,s,1);scene.add(m);return m}
const geo=new T.BoxGeometry(1,1,1);
const ringG=new T.RingGeometry(.84,1,56),ringM=(c,o=1)=>new T.MeshBasicMaterial({color:c,transparent:true,opacity:o,side:T.DoubleSide,fog:false,blending:T.AdditiveBlending,depthWrite:false});
function boomRing(p,r,life,c){const m=new T.Mesh(ringG,ringM(c));m.rotation.x=-PI/2;m.position.copy(p);m.scale.setScalar(.6);scene.add(m);bit(m,life,{grow:r/.6})}
// a binary shot: a bright core, a coloured sheath and ones and zeros left hanging along its path
function beam(a,b,S,big){const d=a.distanceTo(b),mk=(c,o)=>{const m=new T.Mesh(geo,new T.MeshBasicMaterial({color:c,transparent:true,opacity:o,fog:false,blending:T.AdditiveBlending,depthWrite:false}));scene.add(m);return m},m=mk(S.core,1),h=mk(S.c,.75);h.scale.set(big?2.6:3,big?2.6:3,1.05);scene.remove(h);m.add(h);shots.push({kind:'beam',m,a,b,t:0,d,big,w:big?.1+.12*P.chg:S.w});
  const n=big?16:P.lv+1;for(let i=0;i<n;i++){const q=a.clone().lerp(b,Math.min(.95,(i+rnd(.4,1))*(big?2.2:3.5)/d));q.add(v3(rnd(-.12,.12),rnd(-.12,.12),0).multiplyScalar(big?2.5:1));const s=sprite(digits,S.c,q,big?.9:.5);s.scale.y=s.scale.x*.25;bit(s,rnd(.25,big?.7:.45),{v:v3(rnd(-.3,.3),rnd(.1,.6),0)})}}
function bit(m,life,o={}){bits.push({m,life,t:0,o0:m.material.opacity,s0:m.scale.x,...o})}
function spark(p,c,n=8,s=.12){bit(sprite(glow,c,p,.9,.9),.16,{grow:1.5});for(let i=0;i<n;i++){const m=sprite(i%3?glow:digits,c,p,i%3?s:.34);if(i%3===0)m.scale.y=.1;bit(m,rnd(.25,.6),{v:v3(rnd(-3,3),rnd(0,4),rnd(-1,3)),grav:8})}}
function boom(p,r,c,own=true){bit(sprite(glow,c,p,r*1.6,1),.35,{grow:2.2});bit(sprite(glow,WHITE,p,r,1),.14,{grow:2});for(let i=0;i<14;i++){const m=sprite(own?digits:glow,c,p,own?1:.4);if(own)m.scale.y=.26;const a=rnd(0,6.3);bit(m,rnd(.5,1),{v:v3(Math.cos(a)*r*rnd(.8,2),rnd(1,5),Math.sin(a)*r),grav:5})}
  fx.blast(p.clone().add(v3(0,r*.25,0)),r*.95,own?{color:new T.Color(c),life:1.1}:{life:1.7});if(!own&&r>1.5)for(let i=0;i<3;i++)fx.blast(p.clone().add(v3(rnd(-.7,.7)*r,rnd(0,.7)*r,.1)),r*rnd(.4,.65),{life:rnd(1.1,2)});snd.boom();shake=Math.max(shake,.6*clamp(12/p.distanceTo(cam.position),.2,1))}
const pops=[];function pop(p,t,c){pops.push({p:p.clone(),t:0,s:t,c})}
let msgT=0;function say(t,s=1.8){$('#msg').textContent=t;$('#msg').classList.add('on');msgT=s}
// ---------- damage ----------
function damage(f,n,part,p,big){if(!f.alive||!foes.includes(f))return;if(P.pw.over>0)n*=2;
  if(part==='dome'||f.up){f.ripple?.(p);snd.clang();spark(p,RED,big?10:4);return}
  if(f.k.armor&&part!=='bolt'){if(part!=='head'){n*=f.k.armor;snd.clang();spark(p,RED,4);if(!f.told){f.told=true;say('Armored. Hack it when it comes into range',2.4)}}else n*=.55}
  if(f.st==='deflect'&&part!=='bolt'&&!big&&inFront(f,.3)){snd.clang();spark(p,RED,7);if(Math.random()<.5)pop(p,'Deflected','#ffb0a6');return}
  if(f.st==='hot'||f.st==='open')n*=1.6;
  if(part==='shield'&&!big){snd.clang();spark(p,RED,4);f.shield-=n*.4;f.flash=.25;if(f.shield<=0)breakShield(f,p);else if(f.st==='run'&&!f.grd){f.grd=1.2;later(1.2,()=>f.grd=0);f.st='hurt';f.how2='guard';f.t=0;f.dur=.45}return}
  if(part==='shield'){f.shield-=n;if(f.shield<=0)breakShield(f,p);else{snd.clang();spark(p,RED,9);stagger(f,.5);f.how2='guard'}n*=.3}
  if(f.kind==='nexus')n*=(part==='head'?1.3:.25)*(f.dis?1.5:.35);else if(f.kind==='node')n*=part==='body'?.3:1;else if(part==='head')n*=f.k.rotor||f.k.boss||f.k.big?1.3:2.2;
  if(f.kind==='nexus')hitNexus(f,n);else f.hp-=n;f.flash=.8;f.u.uTint.value.copy(WHITE);spark(p,BLUE,big?12:6);snd.hit();hitT=.16;hitHead=part==='head';P.hk=Math.min(100,P.hk+n*.28);if(part==='head'&&!f.k.boss&&!f.k.rotor&&!f.k.fixed&&!f.k.big)pop(p,f.k.bug?'Hourglass':'Head shot','#fff');
  if(f.hp<=0&&f.alive)kill(f);else if(f.k.widow){if(big&&f.st==='run'&&!f.grd){f.grd=1;later(3,()=>f.grd=0);f.st='hurt';f.how2=null;f.t=0;f.dur=.7;snd.warn()}}else if(f.tier>1&&!f.bl&&!f.k.bug&&f.st==='run'&&Math.random()<.3)blink(f);else if(!f.k.boss&&!f.k.rotor&&!f.k.fixed&&(big||part==='head'||Math.random()<.35)&&f.kind!=='heavy'&&!(f.k.big&&!big))stagger(f,big?.7:.35);else f.sway=rnd(-.12,.12)}
let hitT=0,hitHead=false;
function breakShield(f,p){f.shield=0;f.u.uDim.value=0;snd.clang();pop(f.at(.84,.3),'Shield broken','#ffb0a6');spark(p,RED,18);stagger(f,1);f.how2='break'}
// red barrels: shots, bolts, missiles, grenades, Heavy RATs and her abilities all set them off, and one sets off the next
function barrel(o){if(o.gone)return;o.gone=true;o.g.visible=false;const p=v3(o.g.position.x,.9,o.g.position.z);boom(p,4.4,'#ff8a3a',false);boomRing(v3(p.x,.08,p.z),6,.45,new T.Color('#ff7a30'));fx.blast(p.clone().add(v3(0,1.2,0)),2.6,{smoky:1,life:2.6,rise:2});
  for(let i=0;i<3;i++)later(.25+i*.3,()=>fx.blast(p.clone().add(v3(rnd(-.8,.8),0,rnd(-.8,.8))),rnd(.8,1.3),{life:1.3,rise:1.4}));
  blast(p,6,110);props.burn(p,3);const d=far(p,P);if(d<4.6)hurt(34*(1-d/4.6)+6,null,{heavy:true,ranged:true});near(p,5,.14)}
const near=(p,r,wait=0)=>{for(const o of props.obs)if(o.barrel&&!o.gone&&!o.fly&&Math.hypot(o.g.position.x-p.x,o.g.position.z-p.z)<r){if(wait)later(wait+rnd(0,.1),()=>barrel(o));else barrel(o)}};
function stagger(f,t){if(f.k.boss||f.k.rotor||f.k.fixed||!f.alive||['drop','arrive','held','thrown','blink'].includes(f.st))return;if(f.kind==='heavy'&&f.shield<=0&&f.how2==='break'&&f.st==='hurt')return;if(f.st==='open'||f.st==='regen'){f.flash=1;return}f.st='hurt';f.how2=null;f.t=0;f.dur=Math.max(.3,t);f.hot=0}
function kill(f){if(f.kind==='widow'&&mode==='waves'){f.hp=1;f.st='turn';f.t=0;f.hot=0;say('Red Widow is changing',3);snd.charge();for(const o of foes)if(o!==f&&o.alive)hackFoe(o);return}f.hacked=f.ramp>=1;f.bare=f.kind==='heavy'&&f.shield<=0&&f.st!=='regen'&&f.an!=='break';f.st='dead';f.t=0;f.roll=0;score+=f.k.score;snd.down();if(!f.k.fixed&&!f.k.boss&&mode!=='free'&&Math.random()<(f.k.rotor||f.k.big?.8:.11))drop(pickOf(['hp','shield','over','rapid','slow','cell']),f.x,f.z);P.hk=Math.min(100,P.hk+8);f.u.uTint.value.copy(RED);if(f.kind==='nexus'){say('RAT Nexus shut down',4);f.hk=true}if(f.kind==='node'){f.ob.gone=true;snd.clear();pop(f.at(.5,.2),'Nexus offline','#54e6ea');for(const o of foes)if(o.nd===f&&o.alive)hackFoe(o);drop(pickOf(['hp','shield','over','rapid','cell']),f.x+(f.x>0?-1.6:1.6),f.z)}}
function hackFoe(f){pop(f.at(.5,.2),'DED-HACKed','#54e6ea');for(let i=0;i<12;i++)spark(f.at(rnd(.3,.7),rnd(.1,.8)),TEAL,1);if(f.up){f.ripple(f.at(.5,.5));return}if(f.k.boss||f.k.rotor||f.k.fixed||f.k.big){f.hk=true;f.hkT=2.5;if(f.kind==='nexus'){hitNexus(f,60);return}f.hp-=90;f.flash=1;f.u.uTint.value.copy(TEAL);if(f.hp<=0)kill(f)}else{f.st='hacked';f.t=0;f.u.uTint.value.copy(TEAL);score+=f.k.score}}
function hurt(n,from,o={}){if(P.down||mode==='menu'||fadeTo)return false;if(mode==='waves')n*=mult().dmg;if(P.lap){n*=.35;P.lap.hurt=1}
  if((P.act==='block'||P.act==='shove')&&!o.heavy){snd.clang();shake=Math.max(shake,.35);spark(cam.position.clone().addScaledVector(v3(0,0,-1).applyQuaternion(cam.quaternion),1.6),TEAL,8);if(from&&!o.ranged&&P.blockT<.35){stagger(from,1.3);if(from.kind==='blade'&&from.st==='hurt'){from.how2='parry';from.dur=.9}pop(from.at(.5,.1),'Perfect block','#54e6ea')}P.hk=Math.min(100,P.hk+6);return false}
  if(P.act==='block')n*=.4;snd.hurt();shake=Math.max(shake,.7);P.hurtT=0;if(P.sh>0){P.sh-=n;spark(cam.localToWorld(v3(0,0,-1.6)),TEAL,8);if(P.sh>0)return true;n=-P.sh;P.sh=0;say('Shell shield is gone',1.2)}hurtA=1;if(opt.god)return true;P.hp-=n;if(P.hp<=0){P.hp=0;P.down=true;closeLap();later(1.1,()=>finish(false))}return true}
let hurtA=0;
const later=(t,f)=>timers.push({t,f});
function runTimers(dt){const due=[];timers=timers.filter(x=>(x.t-=dt)>0||(due.push(x.f),false));due.forEach(f=>f())}
// ---------- enemy projectiles ----------
function bolt(from,sp,n,o={}){const to=v3(P.x+(o.off||0),o.y??(P.duck>.5?1.45:1.4)+P.y*.6,P.z),d=to.sub(from).normalize();const m=sprite(glow,o.c||'#ff3a2c',from,o.s||.75);const c=sprite(glow,WHITE,v3(0,0,0),.4);scene.remove(c);m.add(c);c.scale.set(.4,.4,1);shots.push({kind:'bolt',foe:true,m,v:d.multiplyScalar(sp),n,t:0,...o});snd.foe()}
function missile(f,tx,tz){const a=f.at(Math.random()<.5?.33:.7,.74),m=sprite(glow,'#ff6a30',a,.9);shots.push({kind:'missile',foe:true,soft:true,m,a,b:v3(tx,.1,tz),t:0,d:1.9,puff:0});const r=new T.Mesh(new T.RingGeometry(1.35,1.6,32),new T.MeshBasicMaterial({color:'#ff3a2c',transparent:true,opacity:.8,depthWrite:false}));r.rotation.x=-Math.PI/2;r.position.set(tx,.05,tz);scene.add(r);bit(r,1.9,{keep:true})}
function throwNade(){const r=ray(),h=aimAt(r);let to;if(h)to=v3(h.foe.x,.4,h.foe.z+.4);else if(r.d.y<-.02){const t=Math.min(26,-r.o.y/r.d.y,Math.max(4,props.wall(r.o,r.d)+1.4));to=r.o.clone().addScaledVector(r.d,t);to.y=.1}else{to=r.o.clone().addScaledVector(r.d,18);to.y=.1}
  const m=sprite(glow,TEAL,muzzle(),.55);shots.push({kind:'nade',m,a:m.position.clone(),b:to,t:0,d:.8});snd.swing()}
function blast(p,r,n){for(const f of foes)if(f.alive){const d=Math.hypot(f.x-p.x,f.z-p.z);if(d<r){if(f.shield>0)breakShield(f,f.at(.84,.4));damage(f,n*(1-d/r*.5),'body',f.at(.5,.5),true)}}}
function moveShots(dt){for(const s of shots){s.t+=dt;
  if(s.kind==='beam'){const L=s.big?5:2.6,q=s.t*190,a=Math.min(s.d,q),b=Math.max(0,q-L);if(b>=s.d||s.d<.2){s.dead=true;continue}const A=s.a.clone().lerp(s.b,a/s.d),B=s.a.clone().lerp(s.b,b/s.d);s.m.position.copy(A).add(B).multiplyScalar(.5);s.m.lookAt(s.b);const w=s.w;s.m.scale.set(w,w,Math.max(.05,A.distanceTo(B)))}
  else if(s.kind==='nade'){const k=Math.min(1,s.t/s.d);s.m.position.lerpVectors(s.a,s.b,k);s.m.position.y+=Math.sin(k*Math.PI)*1.9;if(k>=1){s.dead=true;s.b.y=.9;boom(s.b,4.2,TEAL);blast(s.b,5.2,s.n||70);props.burn(s.b,2.5);near(s.b,4.5)}}
  else if(s.kind==='mine'){const k=Math.min(1,s.t/s.d);if(k<1){s.m.position.lerpVectors(s.a,s.b,k);s.m.position.y+=Math.sin(k*Math.PI)*1.7;s.m.rotation.y+=dt*6}else{if(!s.set){s.set=true;snd.land();const r=new T.Mesh(new T.RingGeometry(1.7,1.9,36),new T.MeshBasicMaterial({color:'#ff3a2c',transparent:true,opacity:.8,depthWrite:false}));r.rotation.x=-PI/2;r.position.set(s.b.x,.05,s.b.z);scene.add(r);bit(r,1.3,{keep:true})}s.e.material.opacity=.5+.5*Math.sin(s.t*s.t*14);if(s.t>s.d+1.3){s.dead=true;boom(s.b,2.1,'#ff5a30',false);near(s.b,2.4);if(Math.hypot(s.b.x-P.x,s.b.z-P.z)<1.9)hurt(14,null,{heavy:true,ranged:true})}}}
  else if(s.kind==='missile'){const k=Math.min(1,s.t/s.d);s.m.position.lerpVectors(s.a,s.b,k*k);s.m.position.y+=Math.sin(k*Math.PI)*2.4;if((s.puff-=dt)<0){s.puff=.05;fx.blast(s.m.position,.42,{smoky:1,life:.9,rise:.3})}if(k>=1){s.dead=true;boom(s.b,2,'#ff7a30',false);near(s.b,2.6);if(Math.hypot(s.b.x-P.x,s.b.z-P.z)<1.7)hurt(16,null,{heavy:true,ranged:true})}}
  else{const a=s.m.position.clone();s.m.position.addScaledVector(s.v,dt);const p=s.m.position,c=props.hitsCover(p);if(c){s.dead=true;spark(p,RED,6);if(c.barrel)barrel(c);continue}
    if(s.back){for(const f of foes)if(f.alive&&!f.up&&p.distanceTo(f.at(.5,.4))<1.5){s.dead=true;damage(f,s.n,'body',p,true);break}}
    else{const dx=p.x-a.x,dz=p.z-a.z,l=dx*dx+dz*dz||1,q=clamp(((P.x-a.x)*dx+(P.z-a.z)*dz)/l,0,1),y=mix(a.y,p.y,q);if(Math.hypot(a.x+dx*q-P.x,a.z+dz*q-P.z)<(s.wide||.5)&&y<P.y+1.8-.5*P.duck-.4*P.crawl&&y>P.y-.1){s.dead=true;hurt(s.n,null,{ranged:true});if(s.slow)P.slow=2.2}}
    if(s.t>4||p.y<0)s.dead=true}}
  shots=shots.filter(s=>{if(s.dead){scene.remove(s.m);s.m.material.dispose()}return!s.dead})}
function moveBits(dt){bits=bits.filter(b=>{b.t+=dt;const k=b.t/b.life;if(k>=1){scene.remove(b.m);b.m.material.dispose();return false}if(b.v){b.m.position.addScaledVector(b.v,dt);if(b.grav)b.v.y-=b.grav*dt}if(b.grow){const s=b.s0*(1+b.grow*k);b.m.scale.set(s,s,1)}if(b.spin){const s=b.s0*Math.min(1,k*5,(1-k)*4);b.m.scale.set(s*Math.cos(b.t*b.spin),s*1.25,1);b.m.material.opacity=b.o0*Math.min(1,(1-k)*3);return true}b.m.material.opacity=b.keep?.5+.4*Math.sin(b.t*16):b.o0*(1-k);return true})}
// ---------- enemies ----------
// side: 0 in front, 1 behind her, 2 dropping from the cables
const SMOKE=new T.Color('#7a2018'),GHOST=new T.Color('#ff2014');
// the hourglass that opens where a wraith leaves and where it steps out
const glassMap=(()=>{const k=document.createElement('canvas');k.width=128;k.height=160;const g=k.getContext('2d');g.shadowColor='#ff2a1c';g.shadowBlur=18;g.lineWidth=7;g.lineJoin='round';g.strokeStyle='#ff5a48';g.fillStyle='#ff2a1c88';g.beginPath();g.moveTo(24,20);g.lineTo(104,20);g.lineTo(24,140);g.lineTo(104,140);g.closePath();g.fill();g.stroke();g.fillStyle='#ffe2d6';g.font='700 17px monospace';for(const[x,y,t]of[[36,40,'01011'],[46,58,'101'],[58,76,'1'],[58,98,'0'],[46,118,'010'],[36,134,'11010']])g.fillText(t,x,y);const t=new T.CanvasTexture(k);t.colorSpace=T.SRGBColorSpace;return t})();
function hourglass(x,z,h=1.9){bit(sprite(glassMap,WHITE,v3(x,h*.55,z),h),.85,{spin:7});boomRing(v3(x,.06,z),1.7,.6,RED);for(let i=0;i<8;i++){const q=i/8*6.28,m=sprite(digits,RED,v3(x+Math.cos(q)*.7,rnd(.2,h),z+Math.sin(q)*.4),.5);m.scale.y=.13;bit(m,.7,{v:v3(-Math.cos(q)*.8,rnd(.4,1.4),0)})}snd.glass()}
// a wraith slips away and comes back somewhere better; ghosts like to come back behind her
function blink(f){const a=ahead(),b=f.tier>2&&Math.random()<.35?-1:1,w=rnd(-.9,.9),c=Math.cos(w),s=Math.sin(w),q=f.kind==='gunner'?rnd(9,15):rnd(6,9),[lo,hi]=zone();let x=clamp(P.x+(a.x*c-a.z*s)*q*b,-4.3,4.3),z=clamp(P.z+(a.z*c+a.x*s)*q*b,lo-14,hi+12);if(Math.hypot(x-P.x,z-P.z)<4)z=P.z-Math.sign(-a.z||1)*-5*b;
  f.to={x,z};f.bl=f.tier>2?rnd(3,5):rnd(5,8);f.st='blink';f.t=0;f.hot=0;f.lp=null;hourglass(f.x,f.z,f.k.tall);hourglass(x,z,f.k.tall)}
function addNode(x,z,tier){const f=new Node(x,z),S=mult();f.tier=tier;f.more=(mode==='waves'?S.hp:1)*(1+.12*tier);f.hp*=f.more;f.ob={x,z,hw:.75,hd:.75,h:3.6,lo:0,term:true};props.obs.push(f.ob);foes.push(f);scene.add(f.mesh);return f}
function spawn(kind,x,z,side=0,how){if(kind==='nexus'){if(mode==='free'&&range!==5){range=5;document.querySelectorAll('#ranges button').forEach((b,i)=>b.classList.toggle('on',i===5));for(const f of foes)f.free(scene);foes=[];place(5)}const f=new Nexus(0,-196);f.ph=0;f.st='core';foes.push(f);scene.add(f.mesh);NTERM.forEach((_,i)=>props.setTerm('n'+i,'off'));if(mode==='free'){P.x=0;P.z=-172;P.yaw=P.turn=0}shieldUp(f);return f}
  if(!ready(kind)){need(kind).then(()=>{if(mode!=='menu'&&mode!=='over')spawn(kind,x,z,side,how)});return null}
  const k=KINDS[kind],s=(mode==='free'&&Math.cos(P.yaw)<0?-1:1)*(side===1?-1:1),big=k.widow,rot=k.rotor,d=side===2?rnd(7,13):rot?30:big?15:kind==='gunner'?rnd(17,24):rnd(13,21);
  const tier=mode==='waves'?mult().tier:mode==='boss'?Math.min(3,1+Math.floor(round/2)):opt.tier,f=new Foe(kind,x??(rot||big?0:rnd(-4,4)),z??Math.max(-191,P.z-s*d));
  if(rot){f.y=17;f.st='fly';f.th=s>0?0:PI;f.R=34}else if(side===2||big){f.y=k.bug?9.5:11;f.st='drop';if(k.bug){f.line=new T.Mesh(geo,lineM);scene.add(f.line);f.x=x??rnd(-3.6,3.6)}}f.gone=0;
  if(!rot&&!big)f.haunt(k.bug?Math.max(tier>1?1:0,tier-1):tier);
  if(f.st==='run'){f.st='arrive';f.how=how||(tier>1?pickOf(['glass','smoke','glass']):Math.random()<.55?'smoke':'warp');if(k.bug&&f.how!=='glass')f.how='warp';f.u.uFade.value=0;if(f.how==='glass')hourglass(f.x,f.z,Math.max(1.6,k.tall));else snd[f.how]()}
  f.more=mode==='waves'?mult().hp:mode==='boss'&&round>=BOSSES.length?1+.4*Math.floor(round/BOSSES.length):1;f.hp*=f.more;foes.push(f);scene.add(f.mesh);return f}
const lineM=new T.MeshBasicMaterial({color:'#ffc8c0',transparent:true,opacity:.8,fog:false});
const pickOf=(l,was)=>{let m;do m=l[Math.random()*l.length|0];while(l.length>1&&m===was);return m};
const mineM=new T.MeshLambertMaterial({color:'#2a2d35',emissive:'#1a0504'});
// the Gunner's spider mine: lobbed at her feet, it lands on its legs and goes off
function mine(from){const G=new T.Group(),b=new T.Mesh(new T.SphereGeometry(.16,12,8),mineM),l=spiderLegs();b.scale.y=.6;G.add(b);l.G.scale.setScalar(.2);l.G.position.y=-.3;l.update(0,0,0);G.add(l.G);const e=new T.Sprite(new T.SpriteMaterial({map:glow,color:'#ff3a2c',transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false}));e.scale.setScalar(.8);G.add(e);G.position.copy(from);scene.add(G);G.material={dispose(){G.traverse(o=>{if(o.geometry&&o!==e)o.geometry.dispose()})}};
  const a=ahead(),to=v3(clamp(P.x+rnd(-.6,.6)+a.x*.6,-5,5),.16,P.z+rnd(-.6,.6)+a.z*.6);shots.push({kind:'mine',foe:true,soft:true,m:G,a:from.clone(),b:to,t:0,d:.95,e});snd.foe()}
function think(f,dt){f.t+=dt;f.age+=dt;f.flash=Math.max(0,f.flash-dt*6);f.sway=damp(f.sway,0,7,dt);const k=f.k,dx=P.x-f.x,dz=P.z-f.z,d=Math.hypot(dx,dz)||.01,ux=dx/d,uz=dz/d,calm=opt.calm||P.down;const away=s=>{f.x-=ux*s*dt;f.z-=uz*s*dt};if(f.push){away(f.push);f.push=Math.max(0,f.push-dt*22)}
  if(f.kind==='node')return nodeThink(f,dt,d,calm);if(f.st==='held'||f.st==='thrown')return aloft(f,dt);if(f.line&&f.st!=='drop'){scene.remove(f.line);f.line=null}
  if(!k.rotor&&!f.k.fixed){f.x=clamp(f.x,-5.6,5.6);f.stab=Math.max(0,(f.stab||0)-dt*1.6);const o=f.st==='leap'||f.st==='drop'||f.st==='turn'?null:props.obs.find(o=>!o.gone&&!o.term&&!o.barrel&&Math.abs(f.x-o.x)<o.hw+.25&&Math.abs(f.z-o.z)<o.hd+.55);
    if(f.kind==='heavy'&&(f.st==='strike'||f.st==='rush')&&!f.did)near(f,1.8,.1);if(o&&o.low&&f.kind==='heavy'){props.smash(o);snd.boom();shake=Math.max(shake,.3)}
    if(f.vy){f.y+=f.vy*dt;f.vy-=17*dt;if(f.y<=0){f.y=0;f.vy=0}}else if(!['leap','drop','turn'].includes(f.st))f.y=f.y>(o?o.h:0)+.01?Math.max(o?o.h:0,f.y-dt*6):damp(f.y,o?o.h+.05:0,14,dt)}f.hkT=Math.max(0,(f.hkT||0)-dt);if(f.hk&&f.hkT<=0&&f.st!=='dead')f.hk=false;
  const go=(s,a='run')=>{f.x+=dx/d*s*dt;f.z+=dz/d*s*dt;walk(s,a)},walk=(s,a='run')=>f.loop(a,({blade:5.4,gunner:4.2,heavy:5.6,widow:3.4,dark:2.8}[f.kind])*s*(a==='rush'?.45:1),dt),wait=()=>f.loop('idle',3,dt);
  const set=(s)=>{f.st=s;f.t=0;f.did=false;f.lp=null};f.bl=Math.max(0,(f.bl||0)-dt);
  if(f.st!=='dead'&&f.st!=='hacked'&&f.gone>0)f.gone=Math.max(0,f.gone-dt*1.6);
  if(f.st==='dead'){
    if(k.rotor){const heli=f.kind==='heli',s=f.hk?0:.25;f.y=Math.max(-9,f.y-dt*(heli?f.t*3.2:1+f.t*7));if(heli)f.show('die',f.t*15);else{f.loop(f.hacked&&f.t<.9?'hack':'fire',12,dt);f.lean=Math.sin(f.t*6)*.35;f.x+=dt*4}
      if((f.trail=(f.trail||0)-dt)<0&&f.t<1.6){f.trail=.07;fx.blast(f.at(rnd(.4,.6),rnd(.35,.6)),rnd(1.2,2),{smoky:rnd(0,1),life:1.5,rise:1.6})}if(!f.did&&(f.y<1||f.t>1.5)){f.did=true;boom(f.at(.5,.6),6,'#ff8a3a',false)}if(f.t>1.55)f.gone=(f.t-1.55)*2.4}
    else if(f.kind==='nexus'){if(Math.random()<dt*9&&f.t<3)spark(f.at(rnd(.2,.8),rnd(.05,.9)),TEAL,8);if(f.t>3.2&&!f.did){f.did=true;boom(f.at(.5,.5),4,TEAL)}f.gone=Math.max(0,(f.t-3.4)*.5)}
    else{const L={blade:1.15,gunner:1.5,heavy:1.9,widow:1.6,dark:1.6,spider:.75,brood:1}[f.kind],q=Math.min(1,f.t/L);if(f.bare){f.show('open',0);f.fall=q*q}else f.part(k.widow?'kneel':'die',q);f.lean=0;const e=f.t-L-.1;if(e>0){f.u.uBlack.value=clamp(e*2.2,0,1);f.u.uFade.value=clamp(1.15-e,0,1);if((f.trail=(f.trail||0)-dt)<0&&e<.9){f.trail=.08;fx.blast(v3(f.x+rnd(-.7,.7)*k.tall/1.95,rnd(.1,.5),f.z+rnd(-.3,.3)),rnd(.5,.9),{cold:true,life:1.2,rise:.9,color:new T.Color('#ff2014')})}}return e<1.15&&f.gone<1}return f.gone<1}
  if(f.st==='hacked'){const own=f.kind==='blade',L=own?1.7:1.5;f.lean=0;if(own)f.part('hack',f.t/L);else{const h=.55;if(f.t<h){f.show('idle',0);f.sway=Math.sin(f.t*46)*.12*(1-f.t/h)}else f.part('die',(f.t-h)/(L-h))}if(Math.random()<dt*14)spark(f.at(rnd(.3,.7),rnd(.2,.8)),TEAL,1);f.gone=Math.max(0,(f.t-L-.1)*1.5);return f.gone<1}
  if(f.st==='hurt'){const a=f.how2||'hurt';f.part(a,Math.min(.999,f.t/f.dur));f.lean=a==='hurt'?Math.sin(Math.min(1,f.t/f.dur)*Math.PI)*.07*f.dir:0;if(f.t<.15)away(4);if(f.t>=f.dur){f.lean=0;f.how2=null;if(f.kind==='heavy'&&f.shield<=0)set('open');else set('run')}return true}
  f.lean=damp(f.lean,0,8,dt);
  // wraiths leave smoke behind and jump through an hourglass; ghosts do it more, and behind her back
  if(f.tier>0&&!k.boss&&!k.rotor&&f.st!=='arrive'&&f.st!=='drop'&&(f.puff=(f.puff??rnd(0,.4))-dt)<0){f.puff=.5-.1*f.tier;if(fx.busy()<46&&d<32)fx.blast(v3(f.x-ux*.35+rnd(-.3,.3),rnd(.2,k.tall*.55),f.z-uz*.35),rnd(.45,.8)*Math.min(1.5,k.tall/1.95+.3),{cold:true,life:rnd(.8,1.3),rise:rnd(.3,.9),order:-1,red:f.tier>2?.9:f.tier>1?.25:0,color:f.tier>2?GHOST:SMOKE})}
  if(f.st==='blink'){const q=Math.min(1,f.t/.38);f.u.uFade.value=1-q;f.u.uWarp.value=q*q*.7;wait();if(q>=1){f.x=f.to.x;f.z=f.to.z;f.y=0;f.how='glass';f.u.uWarp.value=0;set('arrive')}return true}
  if(f.tier>1&&!calm&&f.st==='run'&&!f.bl&&!k.bug&&!k.boss&&!k.rotor&&d>4.5&&Math.random()<dt*(f.tier>2?.34:.15)){blink(f);return true}
  if(f.st==='turn'){      // beaten: she drops to a knee, hunches, then screams as the change takes her
    f.y=f.t<1.5?0:Math.sin(Math.min(1,(f.t-1.5)/.8)*PI/2)*.8;if(f.t<.9)f.part('kneel',f.t/.9);else f.part('rage',Math.min(.999,(f.t-.9)/1.9));if(f.t>1.4)f.sway=Math.sin(f.t*50)*.04;f.u.uDark.value=clamp((f.t-.8)/2,0,1);f.hot=Math.max(0,f.t-1)*.3;if((f.trail=(f.trail||0)-dt)<0&&f.t>.8){f.trail=.1;fx.blast(f.at(rnd(-.2,1.2),rnd(0,1)).add(v3(-ux*.7,0,-uz*.7)),rnd(.6,1.2),{color:new T.Color('#ff1a10'),life:.9,order:-1});shake=Math.max(shake,.25)}if(f.t>3.2){boom(f.at(.5,.5),5,RED,false);boomRing(v3(f.x,.1,f.z),14,.8,RED);score+=k.score;f.st='dead';f.t=9;f.gone=1;return false}return true}
  if(f.st==='arrive'){const u=f.u,p=()=>v3(f.x+rnd(-.55,.55),rnd(.15,k.tall*.95),f.z);
    if(f.how==='smoke'){const q=Math.min(1,f.t/1.25);if((f.trail=(f.trail||0)-dt)<0&&f.t<1){f.trail=.055;const s=rnd(.7,1.25)*k.tall/1.95;const bk=f.t>.35||Math.random()<.4;fx.blast(p().add(bk?v3(-ux*.5,0,-uz*.5):v3(ux*.3,0,uz*.3)),s*(bk?1:.8),{cold:true,life:bk?rnd(1,1.6):rnd(.6,.85),rise:rnd(.3,1),color:new T.Color('#ff2014'),order:bk?-1:2})}
      u.uFade.value=clamp((q-.25)*2.2,0,1);u.uBlack.value=1-clamp((q-.45)*2.2,0,1);f.hot=clamp(1.6-Math.abs(q-.75)*5,0,1.6);if(k.widow)wait();else f.part('turn',Math.min(.999,Math.max(0,f.t-.3)/1.15))}      // comes out of the smoke turning round to face her
    else if(f.how==='glass'){const q=Math.min(1,f.t/.55);wait();u.uFade.value=q;u.uBlack.value=0;u.uWarp.value=(1-q)**2*.6;f.flash=(1-q);u.uTint.value.copy(RED)}
    else{const q=Math.min(1,f.t/.8);if(!f.did){f.did=true;boomRing(v3(f.x,.06,f.z),2.2,.5,RED);zapRed(v3(f.x,0,f.z),v3(f.x,k.tall*1.9,f.z))}if(Math.random()<dt*40){const m=sprite(digits,RED,p(),.7);m.scale.y=.17;bit(m,.4,{v:v3(rnd(-2,2),rnd(0,1),0)})}if(Math.random()<dt*14)zapRed(v3(f.x+rnd(-.1,.1),0,f.z),v3(f.x+rnd(-.1,.1),k.tall*rnd(1,1.7),f.z));wait();
      u.uFade.value=clamp(q*3,0,1);u.uBlack.value=0;u.uWarp.value=(1-q)**1.6;f.flash=(1-q)*1.2;u.uTint.value.copy(RED)}
    if(f.t>=(f.how==='smoke'?1.45:f.how==='glass'?.55:.8)){u.uFade.value=1;u.uBlack.value=u.uWarp.value=0;f.hot=0;set('run')}return true}
  if(k.bug)return spiderThink(f,dt,d,ux,uz,calm,set,away);
  if(f.st==='drop'){const A=k.widow?['back',10,12]:f.kind==='blade'?['leap',9,1]:['idle',0,0];if(!f.landed){f.vd=(f.vd||0)+dt*26;f.y-=f.vd*dt;f.show(A[0],A[1]);if(f.y<=0){f.y=0;f.landed=true;f.t=0;spark(v3(f.x,.1,f.z),RED,10);boomRing(v3(f.x,.08,f.z),k.boss?6:2.4,.4,RED);shake=Math.max(shake,k.boss?.8:.2);snd.land()}}
    else if(k.widow){f.show('back',12+f.t*9);if(f.t>1)set('run')}else if(f.kind==='blade'){if(f.once('drop',18))set('run')}else set('run');return true}
  if(calm&&!k.rotor&&!f.k.fixed){f.hot=0;if(f.shield<=0&&f.kind==='heavy')f.loop('open',8,dt);else if(d>9)go(k.speed*.8);else{const t=f.A.a.taunt?'taunt':f.A.a.signal?'signal':'pound',c=(f.age+f.seed)%7,n=f.n(t);if(c<n/8){f.lp=null;f.show(t,c*8)}else wait()}return true}
  if(f.kind==='blade'||f.kind==='heavy'){const hv=f.kind==='heavy',reach=hv?3.3:2.7;f.cd=Math.max(0,(f.cd||0)-dt);
    if(f.st==='run'){if(d>reach){const t=Math.random();go(k.speed*(d<8&&!hv?1.15:1)*(f.haste?1.3:1));
          if(!hv&&!f.cd){if(d<10&&d>7&&!f.leapt&&t<dt*1.1){f.leapt=true;f.lz=f.z;f.lx=f.x;set('leap');snd.warn()}else if(d>5&&d<15&&t<dt*.28){f.cd=3;set('dodge');f.dir=f.x>2.6?-1:f.x<-2.6?1:Math.random()<.5?-1:1;snd.swing()}else if(d>7&&d<18&&t>1-dt*(.1+.05*stage)){f.cd=4;set('deflect');snd.swing()}}
          if(hv&&!f.cd&&d>6&&d<12&&t<dt*.45){f.cd=7;set('rush');snd.warn()}}
      else{f.atk=Math.random()<.5?'A':'B';set('wind');snd.warn()}
      for(const o of foes)if(o!==f&&o.alive&&Math.abs(o.z-f.z)<1.4&&Math.abs(o.x-f.x)<1.3&&f.seed>o.seed)f.x=clamp(f.x+(f.x>o.x?1:-1)*dt*2.4,-5,5)}
    else if(f.st==='dodge'){f.show('dodge',f.t*20);if(f.t>.12&&f.t<.5)f.x=clamp(f.x+f.dir*6.5*dt,-5.2,5.2);if(f.t*20>=f.n('dodge'))set('run')}
    else if(f.st==='deflect'){f.show('deflect',f.t*18);if(f.t>.15)away(-k.speed*.25);if(f.t*18>=f.n('deflect'))set('run')}      // the blade spins and turns plain shots away
    else if(f.st==='leap'){const q=Math.min(1,Math.max(0,f.t-.14)/.75);f.y=Math.sin(q*Math.PI)*1.5;f.x=mix(f.lx,P.x-ux*2.3,q);f.z=mix(f.lz,P.z-uz*2.3,q);f.part('leap',f.t/.9);f.hot=q*.7;if(f.t>=.9){f.y=0;f.atk='L';set('strike')}}
    else if(f.st==='rush'){if(d>2.3&&f.t<2.6)go(6.2,'rush');else{f.atk='S';set('strike')}f.hot=.5}
    else if(f.st==='wind'){const q=Math.min(1,f.t/(hv?f.atk==='A'?1.05:.7:.55));f.part('wind'+f.atk,Math.min(.999,q));f.hot=q*.5;if(d>reach+1.4){set('run');f.hot=0}else if(q>=1)set('strike')}
    else if(f.st==='strike'){const S=hv?{A:['hitA',17,.3],B:['hitB',20,.22],S:['bash',20,.18]}[f.atk]:{A:['hitA',22,.2],B:['hitB',22,.27],L:['land',20,.08]}[f.atk],over=f.once(S[0],S[1]);f.hot=Math.max(0,f.hot-dt*3);
      if(f.t>=S[2]&&!f.did){f.did=true;snd.swing();const slam=hv&&f.atk==='A'||f.atk==='L';if(slam){shake=Math.max(shake,hv?.5:.3);snd.boom();spark(v3(f.x+ux*1.2,.1,f.z+uz*1.2),RED,10)}
        if(Math.hypot(P.x-f.x,P.z-f.z)<reach+.75&&!(hv&&f.atk==='A'&&P.y>.5)&&!(hv&&f.atk==='B'&&P.duck+P.crawl>.6)){hurt(hv?{A:26,B:20,S:18}[f.atk]:12,f,{heavy:hv})}}      // jump the slam, duck the wide swing
      if(over&&f.st==='strike'){if(!hv&&f.atk==='A'&&d<reach+.3&&Math.random()<.4){f.atk='B';set('wind');f.t=.25}else set('rest')}}
    else if(f.st==='open'){f.loop('open',8,dt);if(f.t>3.2){set('regen');snd.charge()}}      // no shield: he stands still until it grows back
    else if(f.st==='regen'){f.part('regen',Math.min(.999,f.t/.9));f.hot=f.t;if(f.t>.9){f.hot=0;f.shield=35;f.broke=(f.broke||0)+1;set('run')}}
    else{wait();if(d<reach-.5)away(2.5);if(f.t>(hv?.9:.4))set('run')}}
  else if(f.kind==='gunner'){f.range??=rnd(11,17);
    if(f.st==='run'){if(d>f.range)go(k.speed);else{if(Math.abs(f.x)>4.6)f.dir=-Math.sign(f.x);f.x+=f.dir*dt*1.7;walk(2.6);if(Math.random()<dt*.4)f.dir*=-1;if(d<7)away(3);
        if((f.cool-=dt)<0&&foes.filter(o=>o.kind==='gunner'&&o.st==='wind').length<2){const l=['burst','burst','kneel'];if(f.vol)l.push('charge');if(d<15&&f.vol)l.push('mine');if(!f.sig&&foes.some(o=>o.alive&&o.kind==='blade'&&!o.haste))l.push('signal');f.mv=pickOf(l,f.was);f.was=f.mv;f.n0=0;set('wind');snd.warn()}}}
    else if(f.st==='wind'){const spit=(x,y,sp,n,o)=>{bolt(f.px(x,y),sp,n,o);f.hot=0},end=()=>{f.cool=rnd(1.3,2.6);f.vol=(f.vol||0)+1;f.hot=0;if(f.vol%3===0){set('hot');snd.empty()}else set('run')};
      if(f.mv==='burst'){if(f.t<.6){f.part('aim',Math.min(.999,f.t/.5));f.hot=f.t}else{const q=(f.t-.6)/.36,i=Math.floor(q);if(i<3){f.show('fire',(q-i)*8);if(i>=f.n0){f.n0=i+1;spit(585,185,17,6)}}else if(f.t<1.98)f.part('lower',(f.t-1.68)/.3);else end()}}
      else if(f.mv==='kneel'){if(f.t<.6){f.part('kneel',Math.min(.999,f.t/.55));f.hot=f.t}else if(f.t<2.1){f.show('kneel',99);const i=Math.floor((f.t-.75)/.42);if(f.t>.75&&i>=f.n0&&i<3){f.n0=i+1;f.flash=.35;f.u.uTint.value.copy(RED);spark(f.px(588,302),RED,4);spit(588,302,20,8)}}else if(f.t<2.5)f.part('rise',(f.t-2.1)/.4);else end()}
      else if(f.mv==='charge'){if(f.t<1.5){f.part('charge',Math.min(.999,f.t/1.45));if(f.t>.7&&Math.random()<dt*30)spark(f.px(600,205),RED,1)}else{f.show('bigshot',(f.t-1.5)*18);if(!f.n0){f.n0=1;spit(555,207,21,15,{s:1.9,wide:.75});shake=Math.max(shake,.25)}if(f.t>2)end()}}
      else if(f.mv==='mine'){f.part('mine',Math.min(.999,f.t/1));if(f.t>.98&&!f.n0){f.n0=1;mine(f.px(790,130))}if(f.t>1.15)end()}
      else{f.part('signal',Math.min(.999,f.t/1.5));if(f.t>.6&&!f.n0){f.n0=1;f.sig=true;for(const o of foes)if(o.alive&&o.kind==='blade'){o.haste=true;o.hot=1}}if(f.t>1.5){f.cool=.8;f.hot=0;set('run')}}}
    else if(f.st==='hot'){f.show('hot',f.t*11);if(Math.random()<dt*6)fx.blast(f.px(570,200),.3,{cold:true,life:.8,rise:1});if(f.t*11>=f.n('hot'))set('run')}}      // the cannon is red hot: he cannot shoot and takes more damage
  else if(k.rotor){f.jam=Math.max(0,(f.jam||0)-dt);const gs=f.kind==='gunship',sl=1-.75*Math.min(1,f.ramp||0);if(gs)f.th+=dt*.17*f.dir*sl;else f.th=Math.sin(f.age*.3)*.5+(f.th0??=f.th);f.orb=(f.orb||0)+dt*sl;const R=(gs?24:23)+(gs?9:8)*Math.cos(f.orb*.42),ox=f.x,oz=f.z;f.x=damp(f.x,P.x*.3+Math.sin(f.th)*R,1.1,dt);f.z=damp(f.z,P.z-Math.cos(f.th)*R,1.1,dt);f.y=damp(f.y,(f.st==='dip'?4.4:6.4)+Math.sin(f.age*.9)*.5,1.5,dt);f.sway=f.ramp>0||f.jam>0?Math.sin(f.age*44)*.02:f.sway;
    // sideways speed as she sees it, for the banking clips; the bank holds a moment so it does not flicker
    const side=((f.x-ox)*-uz+(f.z-oz)*ux)/dt*-1;f.side=damp(f.side||0,side,2,dt);f.lean=clamp(-f.side*.012,-.1,.1);const bk=Math.abs(f.side)>4.2;f.bk=bk?Math.sign(f.side):Math.abs(f.side)<3?0:f.bk||0;const low=f.hp/k.hp;
    if(f.ramp>.05&&gs)f.loop('hack',12,dt);else if(f.st==='dip'&&f.t>.35)f.loop('rocket',13,dt);else if(f.bk)f.loop(f.bk<0!==gs?'bankL':'bankR',13,dt);else if(low<.3)f.loop('fire',12,dt);else if(low<.6)f.loop('smoke',12,dt);else if(d<=RANGE+2&&f.st==='fly')f.loop('light',6,dt);else f.loop('idle',13,dt);
    if(!calm&&!f.hk&&!f.jam){if(f.st==='fly'&&(f.cool-=dt)<-1.5){set('dip');snd.warn();f.n1=0}if(f.st==='dip'&&f.t>.8+f.n1*.3){f.n1++;missile(f,clamp(P.x+rnd(-2.6,2.6)*(f.n1>1),-5,5),P.z+rnd(-.8,.4));if(f.n1>=(gs?6:4)){f.cool=gs?2.2:2.8;set('fly')}}}}
  else if(k.widow){const dk=f.kind==='dark',low=f.hp<k.hp*.5;if(f.hk){f.sway=Math.sin(f.t*40)*.03;f.part('hurt',Math.min(.999,1-f.hkT/2.5));f.hot=0;if(f.st!=='run')set('run');return true}
    if(low&&!f.raged){f.raged=true;set('rage');snd.charge();say(dk?'The Dark Red Widow is enraged':'Red Widow is enraged',1.8)}
    if(f.st==='run'){const want=11;if(d>want+3)go(k.speed);else{if(d<want-4)away(4);if(Math.abs(f.x)>4)f.dir=-Math.sign(f.x);f.x+=f.dir*dt*(dk?3:2.3);f.loop('whip',8,dt);if((f.cool-=dt)<0){f.mv=pickOf(dk?['blast','rush','stab','stab','vanish','call','snare']:['blast','blast','rush','call','snare',...(f.taunted?[]:['taunt'])],f.was);f.was=f.mv;set('wind');snd.warn()}}}
    else if(f.st==='rage'){f.part('rage',Math.min(.999,f.t/1.7));f.hot=f.t>.9?.35:.15;if(f.t>.95&&!f.did){f.did=true;boomRing(v3(f.x,.1,f.z),9,.7,RED);shake=Math.max(shake,.6);snd.boom()}if(f.t>1.7){f.hot=0;f.cool=.4;set('run')}}
    else if(f.st==='wind'){if(f.mv==='taunt'){f.taunted=true;f.show('taunt',f.t*9);if(f.t*9>=f.n('taunt')){f.cool=.3;set('run')}return true}
      const W={blast:.95,snare:.9,call:1.1,rush:.4,stab:.55,vanish:.45}[f.mv]*(dk?.8:1),q=Math.min(1,f.t/W);f.part('wind'+({stab:'call',vanish:'snare'}[f.mv]||f.mv),Math.min(.999,q));f.hot=q*.4;if(f.mv==='stab')f.stab=q;
      if(q>=1){f.hot=0;f.cool=rnd(.8,1.8)*(low?.6:1);
        if(f.mv==='blast'){const o=dk?[-3.2,-1.6,0,1.6,3.2]:[-1.7,0,1.7];later(.12,()=>{if(!f.alive)return;o.forEach((o,i)=>bolt(f.px(i%2?797:542,226),dk?17:15,13,{off:o,s:1.25,wide:.6}))});set('cast')}
        else if(f.mv==='snare'){later(.16,()=>{if(f.alive)bolt(f.px(664,240),12,6,{s:2,wide:.9,slow:true,c:'#ff8a80'})});set('cast')}
        else if(f.mv==='call'){f.cool=3;if(foes.filter(o=>o.alive).length<4){spawn('blade',null,null,2);spawn(dk?'heavy':'blade',null,null,1);say(dk?'The dark swarm answers her':'Red Widow calls the swarm',1.6)}set('cast')}
        else if(f.mv==='stab'){for(let i=0;i<(low?4:3);i++)later(i*.42,()=>{if(!f.alive)return;const x=P.x,z=P.z,m=new T.Mesh(ringG,ringM(RED,.9));m.rotation.x=-PI/2;m.position.set(x,.06,z);m.scale.setScalar(1.45);scene.add(m);bit(m,.75,{keep:true});later(.72,()=>{f.stab=1;snd.boom();shake=Math.max(shake,.5);fx.blast(v3(x,.5,z),1.3,{color:new T.Color('#ff1a10'),life:.6});zapRed(f.at(.5,.1),v3(x,0,z));if(Math.hypot(P.x-x,P.z-z)<1.5)hurt(18,null,{heavy:true})})});f.cool+=1.4;f.mv='call';set('cast')}
        else if(f.mv==='vanish'){const a=ahead();hourglass(f.x,f.z,2.2);for(let i=0;i<5;i++)fx.blast(f.at(rnd(.2,.8),rnd(.1,.9)),1.3,{cold:true,color:new T.Color('#ff1a10'),life:1.3});f.x=clamp(P.x-a.x*8,-4,4);f.z=clamp(P.z-a.z*8,-190,mode==='free'?60:-146);hourglass(f.x,f.z,2.2);f.cool=.5;f.was='vanish';f.how='smoke';f.u.uFade.value=0;snd.smoke();set('arrive')}
        else set('rush')}}
    else if(f.st==='cast'){if(f.once(f.mv,18))set('run')}
    else if(f.st==='rush'){if(d>2.6)go(dk?18:15,'rush');else{set('hit');f.n1=0}if(f.t>2.5)set('run')}
    else if(f.st==='hit'){if(f.n1===0&&f.t===0)f.stab=.8;const H=[.1,.5,1.05];f.show('combo',f.t<.42?f.t*15:f.t<.85?6+(f.t-.42)*16:f.t<1.45?15+(f.t-.85)*15:24+(f.t-1.45)*20);if(d>2.9)away(-5);      // two punches, then the kick
      if(f.n1<3&&f.t>H[f.n1]){f.n1++;f.stab=.8;snd.swing();if(d<3.6)hurt(dk?15:11,f)}if(f.t>1.8){f.hot=0;f.cool=1;set('back')}}
    else{if(f.t>.16&&f.t<.7&&d<14)away(17);f.show('back',f.t<.75?f.t*17:12+(f.t-.75)*16);if(f.t>1.3)set('run')}}      // springs away with a backflip
  else if(f.kind==='nexus'){f.kickT+=dt;f.jam=Math.max(0,(f.jam||0)-dt);f.hot=.25+.25*Math.sin(f.age*3);if(!f.up&&(f.open-=dt)<=0){shieldUp(f);const t=props.setTerm('n'+f.ph,'on');t.p=.45;say('The shield closed again. Hack the terminal once more',2.6)}
    if(!calm&&!f.hk&&!f.jam&&(f.cool-=dt)<0&&f.age>1.5){const c=foes.filter(o=>o.alive).length;f.cool=f.up?4.2-f.ph*.5:1.7-f.ph*.2;if(c<(f.up?4:7)){f.wake();f.kickT=0;const q=Math.random(),gs=foes.filter(o=>o.alive&&o.kind==='gunner').length,kd=q<.62||gs>1&&q<.9?'blade':q<.9||f.ph<1?'gunner':'heavy',i=kd==='heavy'?1:kd==='blade'?0:f.pf[0]>f.pf[1]?1:0,p=f.release(i);later(.75,()=>{if(f.alive)spawn(kd,p.x,p.z,0,'smoke')})}}}
  return true}
// ---------- the small nexus: wakes RATs while it runs ----------
function nodeThink(f,dt,d,calm){if(f.st==='dead'){if(Math.random()<dt*16&&f.t<1.1)spark(f.at(rnd(0,1),rnd(.1,.8)),TEAL,5);if(f.t>1.1&&!f.did){f.did=true;boom(f.at(.5,.55),3,TEAL)}f.gone=Math.max(0,(f.t-1.3)*.9);return f.gone<1}
  if(!f.up&&f.open<99&&(f.open-=dt)<=0){f.up=true;f.ramp=.35;say('The nexus closed its shield again',1.8);snd.warn()}
  if(calm||d>25||mode==='waves'&&phase==='exit'||fadeTo||(f.cool-=dt)>0)return true;const mine=foes.filter(o=>o.nd===f&&o.alive).length,cap=1+Math.min(2,f.tier);f.cool=(f.up?8.5:5.5)-f.tier*.9;if(mine>=cap||foes.filter(o=>o.alive&&!o.k.fixed).length>6)return true;
  const web=STAGES[mode==='free'?range:stage].type==='web',q=Math.random(),kind=web&&q<.55&&ready('spider')?'spider':q<.82?'blade':'gunner',a=Math.atan2(P.x-f.x,P.z-f.z);f.flash=1;f.ripple();const o=spawn(kind,clamp(f.x+Math.sin(a)*2.3,-4.4,4.4),f.z+Math.cos(a)*2.3,0,f.tier>1?'glass':'smoke');if(o)o.nd=f;return true}
// ---------- red binary widows: they scuttle from side to side, rear up, then pounce belly first ----------
function spiderThink(f,dt,d,ux,uz,calm,set,away){const k=f.k,big=k.big,web=props.inWeb(f.x,f.z),sp=k.speed*(web?1.35:1);f.cool-=dt;f.wr=Math.max([0,.38,.82,1][f.tier],web?.7:0);
  const side=(fw,la,an='walk')=>{const px=uz,pz=-ux,vx=ux*fw+px*la,vz=uz*fw+pz*la;f.x+=vx*dt;f.z+=vz*dt;const a=Math.atan2(cam.position.x-f.x,cam.position.z-f.z),r=vx*Math.cos(a)-vz*Math.sin(a);if(Math.abs(r)>.5)f.flip=r>0?1:-1;f.loop(an,Math.min(34,8+Math.hypot(fw,la)*3.4/(big?1.8:1)),dt);if((f.tick=(f.tick||0)-dt)<0&&d<14){f.tick=rnd(.5,.9);snd.skitter()}};
  if(f.st==='drop'){f.loop('hang',7,dt);f.sway=Math.sin(f.age*2)*.03;if(f.y>0)f.y=Math.max(0,f.y-dt*(f.y>2?5.5:8));if(f.line){const h=k.tall*1.5,y0=f.y+h,L=Math.max(.1,13-y0);f.line.position.set(f.x,y0+L/2,f.z);f.line.scale.set(.022,L,.022)}if(f.y<=0){snd.land();boomRing(v3(f.x,.07,f.z),big?4:2,.4,RED);f.cool=rnd(.3,1);set('run')}return true}
  if(calm){if(d>8)side(sp*.5,0);else f.loop('walk',5,dt);return true}
  if(f.st==='run'){if(Math.abs(f.x)>(big?3.2:4.3))f.dir=(f.x>0?1:-1)*(uz>0?-1:1);else if(Math.random()<dt*.7)f.dir*=-1;const near=big?8.5:4.4;side(d>near?sp*.72:d<near-1.6?-sp*.5:0,f.dir*sp*(d>near?.72:.9));
    if(f.cool<0&&d<(big?16:7.5)){f.mv=big?pickOf(foes.filter(o=>o.alive&&o.kind==='spider').length<3?['spit','spit','brood','pounce']:['spit','pounce'],f.was):'pounce';f.was=f.mv;if(f.mv==='pounce'&&d>11)f.mv='spit';set('wind');snd.warn()}}
  else if(f.st==='wind'){const L=big?.8:.5,q=Math.min(1,f.t/L);f.part('wind',Math.min(.999,q));f.hot=q*.5;f.sway=Math.sin(f.t*50)*.015;if(q>=1){f.hot=0;if(f.mv==='pounce'){f.lx=f.x;f.lz=f.z;f.gx=P.x-ux*.9;f.gz=P.z-uz*.9;set('pounce');snd.swing()}
      else if(f.mv==='spit'){bolt(f.at(.25,.6),14,8,{slow:true,s:1.7,wide:.8,c:'#ffb0a8'});later(.25,()=>{if(f.alive)bolt(f.at(.25,.6),14,8,{slow:true,s:1.7,wide:.8,c:'#ffb0a8',off:rnd(-1.5,1.5)})});f.cool=rnd(1.4,2.4);set('run')}
      else{say('The brood mother calls her young',1.5);for(const q of[-1.8,1.8]){const o=spawn('spider',clamp(f.x+q,-4,4),f.z+1,0,'warp');if(o&&f.nd)o.nd=f.nd}f.cool=3;set('run')}}}
  else if(f.st==='pounce'){const L=big?.75:.56,q=Math.min(1,f.t/L);f.x=mix(f.lx,f.gx,q);f.z=mix(f.lz,f.gz,q);f.y=Math.sin(q*PI)*(big?2:1.3)+q*.25;f.loop('belly',20,dt);f.hot=.5*q;if(q>=1){f.y=0;f.hot=0;snd.land();if(big){shake=Math.max(shake,.5);boomRing(v3(f.x,.1,f.z),4,.4,RED)}if(Math.hypot(P.x-f.x,P.z-f.z)<(big?2.5:1.6)&&P.y<1)if(hurt(big?20:9,f,{heavy:big}))P.slow=Math.max(P.slow,big?1.4:.6);f.cool=rnd(1.3,2.6);if(f.st==='pounce')set('back')}}
  else if(f.st==='back'){side(-sp*1.1,f.dir*sp*.6);if(f.t>.6)set('run')}
  else set('run');return true}
const zapRed=(a,b)=>{const m=new T.Mesh(geo,new T.MeshBasicMaterial({color:'#ff3a30',transparent:true,opacity:.9,fog:false,blending:T.AdditiveBlending,depthWrite:false}));m.position.copy(a).add(b).multiplyScalar(.5);m.lookAt(b);m.scale.set(.09,.09,a.distanceTo(b));scene.add(m);bit(m,.22)};
// ---------- waves ----------
// only the enemies of this stage and the next stay on the graphics card
const kindsOf=i=>STAGES[i]?[...STAGES[i].waves.flatMap(w=>w.foes.map(f=>f[0])),...(STAGES[i].laps?['heli']:[]),...(STAGES[i].boss?[STAGES[i].boss,'blade','gunner','heavy']:[])]:[];let artFor=-1;
function artNow(){if(opt.all)return;const k=mode==='waves'?stage:mode==='menu'?-1:99;if(k===artFor)return;artFor=k;keep(k<0?['blade','gunner']:k===99?Object.keys(KINDS).filter(k=>k!=='nexus'):['blade','gunner',...kindsOf(k),...kindsOf(k+1)]).catch(()=>{artFor=-2})}
function begin(m,from=0){wake();reset();mode=m;score=0;stage=m==='waves'?from:0;$('#start').hidden=true;$('#end').hidden=true;$('#hud').hidden=false;$('#panelBtn').hidden=$('#menuBtn').hidden=false;$('#pause').hidden=true;$('#stage').classList.add('playing');$('#touch').hidden=!matchMedia('(pointer:coarse)').matches;$('#modeBtn').textContent=m==='free'?'Back to the start screen':'Go to free practice';panel(m==='free'&&W>900);paused=false;fadeTo=null;mouse.x=mouse.y=0;
  if(m==='waves'){for(let i=0;i<from;i++)give(STAGES[i].gives);place(from);if(!from)start('pickup')}
  else{give({lv:5,ab:['push','shock','bolt','lift']});if(m==='boss'){place(ARENA_STAGE);P.z=-170;rest=2;phase='walk';say('Boss waves',2)}else{P.lv=3;place(range);spawn('blade',-2,P.z-14);spawn('gunner',2,P.z-20);say('Free practice')}}
  lvUi()}
// put up one stage: its bridge, what stands on the road, its small nexuses and its power-ups. Talon goes to its start.
function place(i){const S=STAGES[i],free=mode==='free',boss=mode==='boss';if(free)range=i;else stage=i;bridge.set(S.type);P.lift=null;flying=[];props.layout(S);for(const p of picks)scene.remove(p.m);picks=[];foes=foes.filter(f=>{if(f.k.fixed){f.free(scene);return false}return true});wi=0;phase='walk';wave=null;queue=[];
  Object.assign(P,{x:0,y:0,vy:0,z:free&&S.boss?-150:S.from,yaw:0,turn:0,pitch:0,webbed:0});for(const[k,x,z]of S.power||[])drop(k,x,z,1e9);if(!boss)for(const[x,z]of S.nodes||[])addNode(x,z,free?opt.tier:S.tier);if(free&&props.gate)props.gate.open=true;
  if(!free&&!boss)say(`Stage ${i+1}: ${S.name}`,3)}
function clear(){const S=STAGES[stage],was=P.lv;give(S.gives);props.gate.open=true;phase='exit';P.hp=100;P.nades=3;P.ammo=15;score+=500;snd.clear();for(const f of foes)if(f.alive)hackFoe(f);say(`Stage clear. ${S.got}`,4.5);if(P.lv>was)P.palm=0}
function goTo(i){fadeTo=()=>{for(const f of foes)f.free(scene);foes=[];place(i);P.hp=100}}
const paintFade=()=>{if(fade>0){g.globalAlpha=1;g.fillStyle=`rgba(4,8,13,${fade})`;g.fillRect(0,0,W,H)}};
const feed=(dt,cap)=>{for(const q of queue)q.t-=dt;if(foes.filter(f=>f.alive&&!f.k.fixed).length<cap){const q=queue.find(q=>q.t<=0&&ready(q.k));if(q){queue.splice(queue.indexOf(q),1);spawn(q.k,null,null,q.s)}}};
const line=l=>l.map(([k,t,s=0])=>({k,t,s}));
function director(dt){if(P.down)return;
  if(mode==='boss'){const B=BOSSES[round%BOSSES.length];if(phase==='walk'){if((rest-=dt)<0){phase='fight';queue=line(B.foes);if(round%BOSSES.length!==3)say(`Boss ${round+1}: ${B.name}`,2.4)}}else{feed(dt,6);if(!queue.length&&!foes.some(f=>f.alive&&f.kind!=='blade'&&f.kind!=='gunner')){for(const f of foes)if(f.alive)hackFoe(f);if(!foes.length){round++;phase='walk';rest=3.5;P.hp=100;P.nades=3;P.ammo=15;score+=1000;snd.clear();say('Boss down. Get ready',2)}}}return}
  if(mode!=='waves'||fadeTo)return;const S=STAGES[stage],W=S.waves[wi],nodes=foes.filter(f=>f.kind==='node'&&f.alive);
  if(phase==='walk'){if((rest-=dt)>0)return;if(W){if(S.arena||P.z<=W.z+1.5){phase='fight';wave=W;queue=line(W.foes);say(wi?`Wave ${wi+1} of ${S.waves.length}`:`${S.name}: wave 1 of ${S.waves.length}`);if(W.foes[0][2]===1)later(.6,()=>say('Behind you!',1.4))}}
    else if(S.boss){if(S.boss==='nexus'&&P.z>-158||!ready(S.boss))return;phase='boss';wave=null;if(S.boss!=='nexus'){const back=S.boss==='widow';spawn(S.boss,0,clamp(P.z+(back?14:-13),-189,-146));say(back?'Red Widow. Behind you!':'Dark Red Widow',2.6);if(!back)snd.boom()}else spawn('nexus')}
    else if(nodes.length){phase='nodes';say(nodes.length>1?`${nodes.length} nexuses are still running`:'One nexus is still running',2.6)}else clear()}
  else if(phase==='fight'){feed(dt,7);if(!queue.length&&!foes.some(f=>!f.k.fixed&&!f.nd)){wi++;wave=null;phase='walk';rest=S.arena?2:0;snd.clear();P.hp=Math.min(100,P.hp+30);P.nades=Math.min(3,P.nades+1);P.ammo=15;if(S.waves[wi])say('Wave clear. Move up!',2)}}
  else if(phase==='nodes'){if(!nodes.length)clear()}
  else if(phase==='exit'){if(P.z<S.gate-1)goTo(stage+1)}
  else if(phase==='boss'){const b=foes.some(f=>f.kind===S.boss);if(!b||!foes.some(f=>f.kind===S.boss&&f.alive||f.st==='turn'))for(const f of foes)if(f.alive&&f.kind!==S.boss)hackFoe(f);
    if(!b&&!foes.length){if(stage===STAGES.length-1)return finish(true);stage++;const at={x:P.x,z:P.z,yaw:P.yaw,pitch:P.pitch};place(stage);Object.assign(P,at);rest=3;P.hp=100;P.nades=3;P.ammo=15;snd.clear()}}}
function finish(win){if(mode==='menu')return;if(mode==='free'){P.hp=100;P.down=false;return}const bm=mode==='boss';$('#end').dataset.mode=mode;mode='over';free();$('#menuBtn').hidden=true;$('#end').hidden=false;$('#end h2').textContent=win?'The bridge is clear':'Talon is down';$('#end p').textContent=win?`The RAT Nexus is dark and the Dark Red Widow is beaten. Score ${score}.`:bm?`She beat ${round} ${round===1?'boss':'bosses'}. Score ${score}.`:`She reached stage ${stage+1}, ${STAGES[stage].name}. Score ${score}.`;$('#again').textContent=win?'Play again':bm?'Fight the bosses again':'Try this stage again';$('#end').dataset.win=win?1:'';$('#stage').classList.remove('playing');mouse.l=mouse.r=false}
function retry(){const s=stage,sc=score;if($('#end').dataset.mode==='boss')return begin('boss');if($('#end').dataset.win)return begin('waves');begin('waves',s);score=sc}
function zone(){const S=STAGES[mode==='free'?range:stage],W=S.waves[wi];if(mode==='boss')return ARENA;if(mode==='free')return S.boss?[-186,-100]:[S.gate-30,40];if(S.arena||phase==='boss')return[ARENA[0],phase==='walk'?-146:ARENA[1]];
  return[phase==='fight'?Math.max(W.z-9,S.gate?S.gate+1.5:-999):phase==='exit'?S.gate-4:W?W.z:S.gate?S.gate+1.5:-159,S.from+4]}
function menu(){free();reset();mode='menu';paused=false;fadeTo=null;say('');msgT=0;$('#hurt').style.opacity=0;$('#pause').hidden=$('#menuBtn').hidden=true;bridge.set('cable');props.layout(STAGES[0]);$('#start').hidden=false;$('#end').hidden=true;$('#hud').hidden=true;$('#panelBtn').hidden=true;$('#touch').hidden=true;panel(false);$('#stage').classList.remove('playing')}
// ---------- the frame ----------
function update(dt){time+=dt;artNow();const ready=mode==='waves'||mode==='free'||mode==='boss';
  let mx=0,mz=0;if(ready&&!P.down&&!P.lap&&!fadeTo){mx=(keys.KeyD?1:0)-(keys.KeyA?1:0);mz=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp||keys.walk?1:0)}
  const wantCrawl=ready&&!P.down&&!P.lap&&(keys.KeyZ||P.autoCrawl>0||props.under(P.x,P.z)&&P.y<.3);P.autoCrawl=Math.max(0,(P.autoCrawl||0)-dt);P.crawl=damp(P.crawl,wantCrawl?1:0,12,dt);
  const wantDuck=wantCrawl||ready&&!P.down&&(keys.KeyC||keys.duck||P.autoDuck>0);P.autoDuck=Math.max(0,(P.autoDuck||0)-dt);
  if(wantDuck&&!P.duckWas){P.dt=0}if(!wantDuck&&P.duckWas)P.dt=0;P.duckWas=wantDuck;P.dt=(P.dt??9)+dt;P.duck=damp(P.duck,wantDuck?1:0,14,dt);P.slow=Math.max(0,P.slow-dt);
  // turning: the mouse turns her only while it moves; the arrow keys turn too, and the pivot key swings her round
  const edge=0,ak=(keys.ArrowLeft?1:0)-(keys.ArrowRight?1:0);P.yaw+=dt*(ak*2.3-edge);if(P.turn){const q=Math.sign(P.turn)*Math.min(Math.abs(P.turn),dt*10);P.yaw+=q;P.turn-=q}
  P.running=(keys.ShiftLeft||keys.ShiftRight||keys.walk&&!fighting())&&mz<0&&!wantDuck&&!P.act;const sp=(wantCrawl?1.5:wantDuck?1.9:P.running?7.5:P.act==='block'||P.act==='link'?1.6:3.7)*(P.slow>0?.45:1)*(P.webbed>0?.38:1);
  {const w=P.y<.5&&props.inWeb(P.x,P.z);if(w&&!P.webbed&&ready){snd.smoke();if((P.wsay||0)<2){P.wsay=(P.wsay||0)+1;say('Caught in the web. Shockwave, grenades and barrels burn it',2.4)}}P.webbed=w?.3:Math.max(0,(P.webbed||0)-dt)}
  if(P.dash>0){P.dash-=dt;mx=P.dashD*2.2;if(P.dash<=0)P.dash=0}
  {const cy=Math.cos(P.yaw),sy=Math.sin(P.yaw),sx=mx*(P.running?.5:1),vx=(cy*sx+sy*mz)*sp*dt,vz=(cy*mz-sy*sx)*sp*dt,low=P.duck>.55||P.crawl>.5,stuck=props.blocked(P.x,P.z,P.y,low),[lo,hi]=zone(),nx=clamp(P.x+vx,-4.3,4.3),nz=clamp(P.z+vz,Math.min(lo,P.z),Math.max(hi,P.z));
    P.bump=false;if(stuck||!props.blocked(nx,P.z,P.y,low))P.x=nx;else P.bump=true;if(stuck&&!stuck.lo||!props.blocked(P.x,nz,P.y,low)||stuck&&stuck.lo)P.z=nz;else P.bump=true}
  {const gy=props.ground(P.x,P.z,P.y);if(P.vy||P.y>gy+.01){P.y+=P.vy*dt;P.vy-=15.5*dt;if(P.y<=gy&&P.vy<=0){P.y=gy;if(P.vy<-3){snd.land();shake=Math.max(shake,.12)}P.vy=0}}else P.y=gy}
  P.moving=damp(P.moving,Math.abs(mz)||Math.abs(mx)?1:0,10,dt);if(mx){if(P.side!==Math.sign(mx)){P.side=Math.sign(mx);P.sideT=0}P.sideT+=dt}else P.side=0;P.fwd=mz;P.bob+=dt*sp*(Math.abs(mz)||Math.abs(mx)?1:0)*(P.running?1.3:1.75);
  for(const a in P.cd)P.cd[a]=Math.max(0,P.cd[a]-dt);P.cool-=dt;P.recent-=dt;P.hurtT+=dt;if(P.hurtT>4)P.hp=Math.min(100,P.hp+dt*7);P.hk=Math.min(100,P.hk+dt*2);P.kick=damp(P.kick,0,9,dt);
  // actions
  if(ready&&mouse.l&&!P.lap&&!P.lift&&!P.act?.startsWith?.('punch'))fire();
  if(ready&&!P.lap&&keys.KeyQ&&P.lv>2&&P.gun==='pistol'&&fp>.7&&!P.down&&(P.ammo>3||opt.inf)&&(!P.act||P.act==='shot')&&P.cool<=0){if(!P.chg)snd.charge();P.chg=Math.min(1,P.chg+dt/.85);P.recent=1}else if(P.chg>0){if(P.chg>.2&&!keys.KeyQ)fire(true);P.chg=0}
  if(ready&&!P.lap)linking(dt);lifting(dt);lapRun(dt);allyRun(dt);picking(dt);flyProps(dt);if(fadeTo!==null||fade>0){fade=clamp(fade+(fadeTo?dt*2.6:-dt*1.6),0,1);if(fade>=1&&fadeTo){const f=fadeTo;fadeTo=null;f()}}for(const k in P.pw)P.pw[k]=Math.max(0,P.pw[k]-dt);P.palm=Math.max(0,(P.palm||0)-dt*1.6);
  const wantBlock=keys.KeyF||keys.block;if(P.auto>0){P.auto-=dt;if(P.auto<=0)P.hold=false}
  if(ready&&!P.lap&&wantBlock&&!quiet()&&!P.hold&&!busy()&&P.gun==='pistol'){if(start('block',true)){P.hold=true;P.blockT=0}}if(!wantBlock&&!(P.auto>0))P.hold=false;P.blockT+=dt;
  if(P.act){P.at+=dt;const[a,i,end]=Talon.frameOf(P.act,P.at);onFrame(P.act,a,i);if(end){if(P.act==='block'){if(!P.hold){P.act=null;start('shove',true)}}else if(P.act!=='link'&&P.act!=='lift')done(P.act)}}
  runTimers(dt);director(dt);props.update(time,dt);foes=foes.filter(f=>{const keep=think(f,P.pw.slow>0&&!f.k.fixed?dt*.4:dt);if(!keep)f.free(scene);return keep});moveShots(dt);moveBits(dt);
  fp=damp(fp,wantFP()?1:0,13,dt);
  // camera: looks where the pointer is, a little
  const yaw=P.yaw-mouse.x*.3,pitch=P.pitch+mouse.y*.17,sh=shake*shake;shake=Math.max(0,shake-dt*2.2);const b=P.moving*(1-P.duck*.6)*(P.y>.05&&P.vy?0:1),bobY=Math.sin(P.bob*2)*.035*b*(P.running?1.7:1),bobX=Math.cos(P.bob)*.03*b,sx=bobX+(1-fp)*.6,sb=(1-fp)*.9,cy=Math.cos(P.yaw),sy=Math.sin(P.yaw);
  cam.position.set(P.x+cy*sx+sy*sb,P.y+mix(mix(1.66,.98,P.duck),.58,P.crawl)+(1-fp)*.18+bobY+(P.down?-.7*Math.min(1,P.hurtT*2):0),P.z-sy*sx+cy*sb);cam.rotation.set(pitch+rnd(-1,1)*sh*.03+P.kick*.022,yaw+rnd(-1,1)*sh*.03,(P.down?.35*Math.min(1,P.hurtT*2):0)+rnd(-1,1)*sh*.015-P.side*.012,'YXZ');
  const fov=(W<H?74:60)-(mouse.r&&fp>.5?9:0);if(Math.abs(cam.fov-fov)>.05){cam.fov=damp(cam.fov,fov,12,dt);cam.updateProjectionMatrix()}cam.updateMatrixWorld();
  lapCam(dt);for(const f of foes)f.sync(cam.position);if(ally){ally.f.mesh.visible=P.lap?.st!=='fly';ally.f.sync(cam.position)}scenery(time,dt,cam.position)}
const SIGHT=[659,302];   // top of the pistol in the first-person clips
function hands(){const a=P.act&&Talon.view(Talon.frameOf(P.act,0)[0])==='fp'?P.act:null,base=P.gun==='fists'?'fists':'aim';let n,i;
  if((a==='shot'||a==='kick')&&P.at<.05){n='aim';i=0}else if(a){[n,i]=Talon.frameOf(a,P.at)}else{n=base;i=Talon.loop(base,time,5,true)}
  const free=['aim','shot','kick'].includes(n);followNow=mix(followNow,free?follow:.05,.2);
  const k=Math.max(W/SRC_W,H/SRC_H)*1.02,cx=(mouse.x+1)/2*W,cy=(1-mouse.y)/2*H,low=H*.1*(1-fp)*6,b=P.moving;
  const ax=W/2+(cx-W/2)*followNow*1.1+Math.cos(P.bob)*9*b,ay=H*.5+Math.max(free?-H*.075:0,(cy-H/2)*followNow*.9)+H*.022+Math.abs(Math.sin(P.bob))*9*b+low+P.kick*H*.03;
  const open=ACTS[a]?.palm;g.save();g.globalAlpha=clamp(fp*1.6-.3,0,1);if(open)g.translate(W*.1,H*.1);g.translate(ax,ay+H*.5);g.rotate((cx-W/2)/W*.22*followNow*2);const ox=-SIGHT[0]*k,oy=-SIGHT[1]*k-H*.5;const nf=!free;Talon.draw(g,n,i,nf?-SRC_W/2*k*1.02:ox,nf?H*.5-ay-SRC_H*k*1.02+H*.03+low:oy,k*(nf?1.02:1));
  if((a==='shot'||a==='kick')&&P.at<.05)flash(0,-H*.5+4,(a==='kick'?.24:.1)*H,SHOTS[P.lv]);if(P.chg>.05){g.globalAlpha=.55+.45*P.chg;flash(rnd(-2,2),-H*.5+4,(.03+.09*P.chg)*H,SHOTS[P.lv])}if(free&&P.lv>1)gunLights(k);if(open)palmLight(k,i,a);g.restore();muz.x=ax;muz.y=ay+6}
// each pistol upgrade shows on the pistol: side lights, a charge ring, two split emitters, then a turning ring of binary
function gunLights(k){const S=SHOTS[P.lv],y=-H*.5,p=.7+.3*Math.sin(time*5);g.save();g.globalCompositeOperation='lighter';g.strokeStyle=S.c;g.shadowColor=S.c;g.shadowBlur=9*k;g.lineCap='round';g.globalAlpha*=p;
  g.lineWidth=3.4*k;for(const s of[-1,1]){g.beginPath();g.moveTo(s*13*k,y+18*k);g.lineTo(s*14*k,y+62*k);g.stroke()}
  if(P.lv>2){g.lineWidth=2.6*k;g.beginPath();g.ellipse(0,y+2*k,(17+5*P.chg)*k,(7+3*P.chg)*k,0,0,7);g.stroke()}
  if(P.lv===4||P.lv===5)for(const s of[-1,1]){const x=s*(33+2*Math.sin(time*3))*k,q=y+22*k;g.beginPath();g.moveTo(x,q-11*k);g.lineTo(x+6*k,q);g.lineTo(x,q+11*k);g.lineTo(x-6*k,q);g.closePath();g.stroke()}
  if(P.lv>4){g.fillStyle=S.core;g.font=`700 ${11*k}px monospace`;g.textAlign='center';for(let i=0;i<10;i++){const a=time*2.2+i*.628;g.globalAlpha=p*(.35+.65*(.5+.5*Math.sin(a)));g.fillText(i%3?'1':'0',Math.cos(a)*46*k,y+26*k+Math.sin(a)*15*k)}}g.restore()}
// binary light gathered in her open hand
function palmLight(k,i,a){const q=clamp(P.palm||0,0,1);if(q<=0)return;const x=(800-SRC_W/2)*k,y=(305-SRC_H)*k,r=(90+14*Math.sin(time*14))*k*(.6+.5*q);g.save();g.globalCompositeOperation='lighter';g.globalAlpha*=q;const c=g.createRadialGradient(x,y,0,x,y,r*1.7);c.addColorStop(0,'#dff0ffcc');c.addColorStop(.3,'#4a9cff88');c.addColorStop(1,'#1f62ff00');g.fillStyle=c;g.fillRect(x-r*1.7,y-r*1.7,r*3.4,r*3.4);
  g.strokeStyle='#8fc8ff';g.lineWidth=2.4*k;for(let j=0;j<2;j++){g.beginPath();g.ellipse(x,y,r*(.8+.25*j),r*(.3+.1*j),time*(j?1.7:-1.3),0,7);g.stroke()}g.fillStyle='#e4f6ff';g.font=`700 ${20*k}px monospace`;g.textAlign='center';for(let j=0;j<9;j++){const b=time*3+j*.7;g.globalAlpha=q*(.5+.5*Math.sin(b*2));g.fillText(j%2?'1':'0',x+Math.cos(b)*r*1.05,y+Math.sin(b*1.3)*r*.7)}g.restore()}
function flash(x,y,r,S){g.globalCompositeOperation='lighter';const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'#fff');q.addColorStop(.22,S.core+'dd');q.addColorStop(.5,S.c+'88');q.addColorStop(1,S.c+'00');g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2);g.font=`700 ${r*.3}px BC,monospace`;g.fillStyle=S.core;for(let i=0;i<5;i++)g.fillText(Math.random()<.5?'0':'1',x+rnd(-r,r)*.7,y+rnd(-r,r)*.7)}
function body(){let n,i;
  if(P.act==='reloadtp')[n,i]=Talon.frameOf('reloadtp',P.at);
  else if(P.duckWas){const[a,j,e]=Talon.frameOf('duck',P.dt);[n,i]=e?['crouch',Talon.loop('crouch',time,5,true)]:[a,j]}
  else if(P.dt<.28)[n,i]=Talon.frameOf('rise',P.dt);
  else if(P.running||P.y>.1&&P.vy){n='run';i=Talon.loop('run',time,25)}
  else if(P.fwd){n='walk';i=Talon.loop('walk',P.fwd>0?1e3-time:time,18)}
  else if(P.side){n=P.side<0?'left':'right';const L=Talon.len(n);i=Math.min(L-3,Math.floor(P.sideT*26));if(P.sideT>.25)i=3+Math.floor(Math.abs(((P.sideT*5)%2)-1)*(L-5))}
  else{n='idle';i=Talon.loop('idle',time,4,true)}
  const k=H/SRC_H*mix(.99,1.5,fp),x=W*(W<H?.24:.27)-362*k+mouse.x*-W*.03-fp*W*.22,y=H-SRC_H*k+Math.abs(Math.sin(P.bob))*6*P.moving+H*.02+fp*H*.1;
  g.save();g.globalAlpha=clamp(1.25-fp*1.9,0,1);Talon.draw(g,n,i,x,y,k);g.restore()}
function paint(){g.setTransform(D,0,0,D,0,0);g.clearRect(0,0,W,H);if(mode==='menu')return;
  for(const p of pops){const q=p.p.clone().project(cam);if(q.z<1){g.globalAlpha=clamp(2-p.t*2,0,1);g.font='700 24px BC,sans-serif';g.textAlign='center';g.lineWidth=4;g.strokeStyle='#08111b';const x=(q.x+1)/2*W,y=(1-q.y)/2*H-p.t*46;g.strokeText(p.s,x,y);g.fillStyle=p.c;g.fillText(p.s,x,y)}}g.globalAlpha=1;
  const t=P.act==='hack'?P.tgt:null;if(t?.alive){const a=t.at(.5,.35).project(cam),x=(a.x+1)/2*W,y=(1-a.y)/2*H,r=40+10*Math.sin(time*12);g.strokeStyle='#54e6ea';g.lineWidth=3;g.beginPath();g.moveTo(x,y-r);g.lineTo(x+r,y);g.lineTo(x,y+r);g.lineTo(x-r,y);g.closePath();g.stroke()}
  $('#hud').classList.toggle('lap',!!P.lap);if(P.lap){lapPaint();paintFade();return}if(fp<.72)body();if(fp>.2)hands();markers();paintFade();
  if(mode!=='over'&&!paused&&fp>.5){const x=(mouse.x+1)/2*W,y=(1-mouse.y)/2*H,hot=aimAt(ray()),s=6+P.kick*16+(P.moving*3);g.lineWidth=2.5;for(const[c,w]of[['#08111bcc',5],[hot?'#ff5a4c':'#e9f0f4',2.4]]){g.strokeStyle=c;g.lineWidth=w;g.beginPath();for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){g.moveTo(x+a*s,y+b*s);g.lineTo(x+a*(s+9),y+b*(s+9))}g.stroke()}
    if(hitT>0){g.strokeStyle=hitHead?'#ff5a4c':'#fff';g.lineWidth=3;g.beginPath();for(const[a,b]of[[1,1],[-1,1],[1,-1],[-1,-1]]){g.moveTo(x+a*9,y+b*9);g.lineTo(x+a*17,y+b*17)}g.stroke()}}
}
const label=(t,x,y,c,s=18)=>{g.font=`700 ${s}px BC,sans-serif`;g.textAlign='center';g.lineWidth=4;g.strokeStyle='#08111b';g.strokeText(t,x,y);g.fillStyle=c;g.fillText(t,x,y)};
// what is off the screen, lit terminals, and how far away each helicopter is
function markers(){if(mode==='over')return;const off=(x,z)=>{let a=Math.atan2(-(x-cam.position.x),-(z-cam.position.z))-cam.rotation.y;return-Math.atan2(Math.sin(a),Math.cos(a))},half=Math.atan(Math.tan(cam.fov*PI/360)*cam.aspect),chev=(a,c,s)=>{const R=Math.min(W,H)*.36,x=W/2+Math.sin(a)*R*1.25,y=H/2-Math.cos(a)*R*.8;g.save();g.translate(x,y);g.rotate(a);g.beginPath();g.moveTo(0,-s);g.lineTo(s*.95,s*.7);g.lineTo(0,s*.25);g.lineTo(-s*.95,s*.7);g.closePath();g.lineWidth=4;g.strokeStyle='#08111bcc';g.stroke();g.fillStyle=c;g.fill();g.restore();return[x,y]};
  for(const f of foes)if(f.alive&&f.kind!=='node'){const a=off(f.x,f.z);if(Math.abs(a)>half*.96&&fp>.3){const hot=['wind','strike','leap','dip','rush','pounce'].includes(f.st);chev(a,hot&&Math.sin(time*26)>0?'#fff':'#ff4338',(f.k.boss||f.k.rotor?17:12)*(hot?1.25:1))}
    else if(f.k.rotor){const p=f.at(.5,.62).project(cam);if(p.z<1){const x=(p.x+1)/2*W,y=(1-p.y)/2*H,d=far(f,P),ok=d<=RANGE,c=ok?'#54e6ea':'#ff7a6e',r=clamp(900/d,26,60);g.strokeStyle=c;g.lineWidth=3;for(const[i,j]of[[1,1],[-1,1],[1,-1],[-1,-1]]){g.beginPath();g.moveTo(x+i*r*1.5,y+j*r*.5);g.lineTo(x+i*r*1.5,y+j*r);g.lineTo(x+i*r,y+j*r);g.stroke()}
      if(f.ramp>0){g.lineWidth=7;g.beginPath();g.arc(x,y,r*.8,-PI/2,-PI/2+PI*2*Math.min(1,f.ramp));g.stroke()}label(f.ramp>0?'Hacking':ok?'In range: hold E':`${Math.round(d)} m, out of hack range`,x,y+r+24,c)}}}
  if(foes.some(f=>f.alive&&!f.k.rotor&&!f.k.fixed&&f.st!=='arrive'&&far(f,P)<16&&Math.abs(off(f.x,f.z))>2.2)&&!P.turn)label('V: look behind',W/2,H/2+Math.min(W,H)*.36*.8+34,'#ff8a80',19);
  spots(off,half,chev);
  for(const t of props.terms)if(t.st==='on'){const a=off(t.x,t.z),d=Math.hypot(t.pos.x-P.x,t.pos.z-P.z);if(mode==='free'&&t.id[0]==='s'&&(d>14||Math.abs(a)>half*.94))continue;if(Math.abs(a)>half*.94){const[x,y]=chev(a,'#54e6ea',15);label('Terminal',x,y+(Math.cos(a)<0?-20:36),'#54e6ea',17);continue}const p=t.pos.clone().setY(2.35).project(cam),x=(p.x+1)/2*W,y=clamp((1-p.y)/2*H,50,H-120);if(d>2.9){g.fillStyle='#54e6ea';g.beginPath();g.moveTo(x,y-11);g.lineTo(x+9,y);g.lineTo(x,y+11);g.lineTo(x-9,y);g.fill();label(`${Math.round(d)} m`,x,y-18,'#54e6ea')}else{label(t.p>0?`Hacking ${Math.round(t.p*100)}%`:'Hold E to hack',x,y-18,'#54e6ea',24);g.fillStyle='#08111bcc';g.fillRect(x-70,y-8,140,10);g.fillStyle='#54e6ea';g.fillRect(x-70,y-8,140*Math.min(1,t.p),10)}}}
// small nexuses and laptops: where they are, and what to do with them
function spots(off,half,chev){const put=(pos,x,z,c,name,act,p,show)=>{const d=Math.hypot(x-P.x,z-P.z),a=off(x,z);if(!show&&d>26)return;if(Math.abs(a)>half*.94){if(show||d<14){const[u,v]=chev(a,c,13);label(name,u,v+(Math.cos(a)<0?-20:34),c,16)}return}const q=pos.project(cam),u=(q.x+1)/2*W,v=clamp((1-q.y)/2*H,54,H-130);if(act&&d<4.2){label(act,u,v-16,c,22);if(p>0){g.fillStyle='#08111bcc';g.fillRect(u-70,v-8,140,10);g.fillStyle=c;g.fillRect(u-70,v-8,140*Math.min(1,p),10)}}else{g.strokeStyle=c;g.lineWidth=2.5;g.beginPath();g.moveTo(u-7,v-10);g.lineTo(u+7,v-10);g.lineTo(u-7,v+8);g.lineTo(u+7,v+8);g.closePath();g.stroke();label(`${name} ${Math.round(d)} m`,u,v-18,c,17)}};
  const done=phase==='nodes';for(const f of foes)if(f.kind==='node'&&f.alive){const p=v3(f.x,4.3,f.z);if(f.up)put(p,f.x,f.z,'#ff8a80','Nexus',f.ramp>0?'Breaking the link':'Hold E to drop the shield',f.ramp,done);else put(p,f.x,f.z,'#54e6ea','Hourglass open',f.open<99?`Shoot the hourglass (${Math.ceil(f.open)})`:'Shoot the hourglass',f.hp/(f.k.hp*(f.more||1)),true)}
  for(const l of props.laps)if(l.cd<=0)put(v3(l.x,2,l.z),l.x,l.z,'#54e6ea','Laptop',l.p>0?'Opening':'Hold E for the laptop',l.p,false)}
function lvUi(){document.querySelectorAll('#lvs button').forEach(b=>{const on=+b.dataset.l===P.lv;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)})}
function hud(dt){for(const a in ABIL){const e=abEl[a],c=P.cd[a];e.classList.toggle('lock',!P.ab[a]);e.classList.toggle('rdy',!!P.ab[a]&&c<=0);e.firstChild.style.height=P.ab[a]?(1-c/ABIL[a].cd)*100+'%':'0'}hitT-=dt;for(const p of pops)p.t+=dt;while(pops[0]?.t>1)pops.shift();if((msgT-=dt)<0)$('#msg').classList.remove('on');hurtA=Math.max(0,hurtA-dt*1.6);$('#hurt').style.opacity=Math.max(hurtA,P.hp<30?.35:0);
  $('.hp b').style.width=P.hp+'%';$('.hp').classList.toggle('low',P.hp<30);$('.hk b').style.width=P.hk+'%';$('#ammo').textContent=P.gun==='fists'?'':opt.inf?'∞':P.ammo;$('#gun').textContent=P.gun==='fists'?'Fists':P.chg?`Charging ${Math.round(P.chg*100)}%`:SHOTS[P.lv].name;{const q=[];if(P.sh>0)q.push(`Shell shield ${Math.ceil(P.sh)}`);for(const[k,n]of[['over','Overclock'],['rapid','Rapid fire'],['slow','Slow time']])if(P.pw[k]>0)q.push(`${n} ${Math.ceil(P.pw[k])}`);if(P.webbed>0)q.push('Webbed');const t=q.join('   ');if($('#pw').textContent!==t)$('#pw').textContent=t}$('#nades').textContent=opt.inf?'Endless grenades':P.nades===1?'1 grenade':`${P.nades} grenades`;
  const b=foes.find(f=>(f.alive||f.st==='turn')&&(f.k.boss||f.k.rotor||f.k.big));$('#boss').hidden=!b;if(b){$('#boss span').textContent=b.k.name;$('#boss b').style.width=clamp(b.hp/b.k.hp/(b.more||1),0,1)*100+'%'}
  const nl=foes.filter(f=>f.kind==='node'&&f.alive).length,nt=nl?`. ${nl} ${nl===1?'nexus':'nexuses'} running`:'',n=foes.filter(f=>f.alive&&!f.k.fixed&&!f.nd).length+queue.length,S=STAGES[stage],nx=foes.find(f=>f.kind==='nexus'&&f.alive),hd=`Stage ${stage+1}, ${S.name}`;
  $('#goal').textContent=nx?(nx.up?`RAT Nexus: hack terminal ${nx.ph+1} of 3`:nx.dis?`RAT Nexus: shoot the hourglass (${Math.ceil(nx.open)})`:`RAT Nexus: use ${ABIL[DISRUPT[nx.ph]].name.toLowerCase()} (${Math.ceil(nx.open)})`):mode==='free'?'Free practice':mode==='boss'?`Boss waves: ${round} beaten`:phase==='fight'?`${hd}. Wave ${wi+1} of ${S.waves.length}: ${n} left${nt}`:phase==='nodes'?`${hd}${nt}`:phase==='exit'?`${hd}. Go through the gate`:phase==='boss'?hd:`${hd}. Walk on (hold W)${nt}`}
const abEl={};for(const a in ABIL){const e=document.createElement('div');e.innerHTML=`<i></i><b>${ABIL[a].key}</b><span>${ABIL[a].name}</span>`;$('#abil').append(e);abEl[a]=e}
let last=0;function loop(t){requestAnimationFrame(loop);const dt=Math.min(.05,(t-last)/1000||0);last=t;if(!ok)return;if(!paused){if(mode==='menu'){time+=dt;mouse.x=Math.sin(time*.2)*.3;cam.position.set(.8+Math.sin(time*.15)*.6,1.9,-30-(time*.7)%50);cam.rotation.set(.05,-.25,0);props.update(time,dt);scenery(time,dt,cam.position)}else{update(dt);hud(dt)}}paint();R.render(scene,cam)}
// ---------- input ----------
const over=co;let lastX=null,lastY=null;
const look=(dx,dy,k)=>{if(P.down)return;if(P.lap){if(P.lap.st==='fly'){P.lap.yaw-=dx*k*speed;P.lap.pitch=clamp(P.lap.pitch-dy*k*speed,-1.35,.5)}return}P.yaw-=dx*k*speed;P.pitch=clamp(P.pitch-dy*k*speed,-.62,.8)};
const at=e=>{const lock=document.pointerLockElement===over;if(lock){look(clamp(e.movementX||0,-200,200),clamp(e.movementY||0,-200,200),.0021);return}
  if(e.target!==over||e.pointerType==='touch'&&!e.buttons){lastX=null;return}if(lastX!==null)look(e.clientX-lastX,e.clientY-lastY,e.pointerType==='touch'?.0058:3.6/Math.max(700,W));lastX=e.clientX;lastY=e.clientY};
for(const t of['pointerleave','pointerout'])over.addEventListener(t,()=>lastX=null);
addEventListener('pointermove',e=>{if(mode!=='menu'&&!paused)at(e)});
over.addEventListener('pointerdown',e=>{if(mode==='menu'||mode==='over')return;wake();e.preventDefault();document.activeElement?.blur?.();const touch=e.pointerType==='touch';if(!touch)grab();if(paused){pause(false);return}lastX=e.clientX;lastY=e.clientY;if(P.lap?.st==='crack'){lapPress();return}if(P.lap&&e.button===2){lapMissile();return}if(touch)return;if(e.button===2)mouse.r=true;else if(e.button===1)pivot(true);else if(e.button===0)mouse.l=true;try{if(!opt.lock||fails>1)over.setPointerCapture(e.pointerId)}catch{}});
addEventListener('pointerup',e=>{if(e.pointerType==='touch'){lastX=null;return}if(e.button===2)mouse.r=false;else if(e.button===1)pivot(false);else mouse.l=false});addEventListener('pointercancel',()=>{mouse.l=mouse.r=false});
over.addEventListener('contextmenu',e=>e.preventDefault());function letGo(){for(const k in keys)keys[k]=false;mouse.l=mouse.r=false;pivot(false)}addEventListener('blur',letGo);document.addEventListener('visibilitychange',()=>{if(document.hidden){letGo();if(mode!=='menu')pause(true)}});
// the mouse: held by the game where the page allows it. Otherwise it turns her as it crosses the page and stops when it stops.
let held=false,everHeld=false,fails=0;const grab=()=>{if(!opt.lock||document.pointerLockElement||fails>1&&!everHeld)return;try{const q=over.requestPointerLock?.();q?.catch?.(()=>fails++)}catch{fails++}},free=()=>{held=false;if(document.pointerLockElement)document.exitPointerLock()};
document.addEventListener('pointerlockchange',()=>{const on=document.pointerLockElement===over;if(on){held=everHeld=true;say('Esc opens the menu',1.2)}else if(held){held=false;letGo();pause(true)}});
let pausedAt=0;function pause(v){if(mode==='menu'||mode==='over')return;paused=v;$('#pause').hidden=!v;if(v){free();letGo();pausedAt=performance.now();msgT=0;$('#msg').classList.remove('on');const S=STAGES[stage];$('#pause p').textContent=mode==='waves'?`Stage ${stage+1}, ${S.name}. Score ${score}.`:mode==='boss'?`Boss waves. Score ${score}.`:'Free practice';$('#redo').textContent=mode==='waves'?'Restart this stage':'Start over';$('#goOn').focus()}else document.activeElement?.blur?.()}
$('#menuBtn').onclick=()=>pause(!paused);$('#goOn').onclick=()=>{pause(false);if(!matchMedia('(pointer:coarse)').matches)grab()};$('#redo').onclick=()=>begin(mode,stage);$('#quit').onclick=menu;
// All games: inside the site the front page is one folder up, on claude.ai it is its own page
if(/\/bridge-shooter\/[^/]*$/.test(location.pathname))document.querySelectorAll('.home').forEach(a=>{a.setAttribute('href','../');a.removeAttribute('target')});
addEventListener('keydown',e=>{if(mode==='menu'||mode==='over'||e.metaKey||e.ctrlKey||e.altKey)return;const c=e.code;if(e.target.closest?.('#panel,#panelBtn,#pause,#menuBtn')&&(c==='Space'||c==='Enter'||c.startsWith('Arrow')||c==='Tab'))return;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(c))e.preventDefault();if(e.repeat)return;keys[c]=true;
  if(c==='KeyP'||c==='Escape'){if(!paused||c==='KeyP'||performance.now()-pausedAt>300)pause(!paused);return}if(paused)return;
  if(P.lap){if(c==='KeyE')closeLap();else if(c==='Space'||c==='Enter')P.lap.st==='crack'?lapPress():lapMissile();return}
  if(c==='KeyR')reload();if(c==='KeyE'&&!linkable())hack();if(c==='Space')jump();if(c==='KeyX'||c==='KeyV')pivot(true);for(const a in ABIL)if(c==='Digit'+ABIL[a].key||c==='Key'+ABIL[a].key)ability(a);if(c==='KeyQ'&&P.lv<3)say('The heavy charged shot comes after the second stage',1.6);if(c==='KeyG')nade();if(c==='Digit1')swap('pistol');if(c==='Digit2')swap('fists');});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='KeyX'||e.code==='KeyV')pivot(false);if(e.key==='Meta'||e.key==='Control'||e.key==='Alt')letGo()});
document.querySelectorAll('#touch button').forEach(b=>{const t=b.dataset.t;b.onpointerdown=e=>{e.preventDefault();if(['walk','duck','block','KeyQ'].includes(t))keys[t]=true;else if(t==='lift'){keys.KeyT=true;ability('lift')}else if(t==='fire'){if(P.lap?.st==='crack')lapPress();else mouse.l=true}else if(t==='turn')pivot(true);else if(t==='hack'&&P.lap)closeLap();else if(t==='hack'&&linkable())keys.hack=true;else play(t)};b.onpointerup=b.onpointercancel=b.onpointerleave=()=>{keys[t]=false;if(t==='lift')keys.KeyT=false;if(t==='fire')mouse.l=false;if(t==='turn')pivot(false)}});
function panel(v){if(v)free();$('#panel').hidden=!v;$('#panelBtn').setAttribute('aria-expanded',v);$('#panelBtn').textContent=v?'Close':'Playground'}
$('#panelBtn').onclick=()=>panel($('#panel').hidden);
$('#moves').innerHTML=[['shot','Shot'],['kick','Heavy shot'],['push','Kinetic push'],['shock','Shockwave'],['bolt','Binary lightning'],['lift','Levitate, throw'],['jump','Jump'],['crawl','Crawl'],['turn','Turn around'],['reload','Reload'],['hack','Wrist hack'],['nade','Grenade'],['block','Block, shove'],['punch','Punch'],['pistol','Draw pistol'],['pickup','Pick up pistol'],['duck','Duck'],['left','Step left'],['right','Step right']].map(([a,t])=>`<button data-a="${a}">${t}</button>`).join('');
$('#moves').onclick=e=>{const a=e.target.dataset.a;if(a)play(a)};$('#spawns').onclick=e=>{const k=e.target.dataset.e;if(k&&foes.filter(f=>!f.k.fixed).length<14){if(k==='node'){addNode(clamp(P.x,-3,3),P.z-9,opt.tier);return}if(KINDS[k].boss&&foes.some(f=>f.kind===k))return;spawn(k)}};
$('#clear').onclick=()=>{queue=mode==='waves'?queue:[];for(const f of foes)if(f.alive){if(f.up)f.up=false;kill(f)}};
for(const k of['god','calm','inf','lock'])$('#'+k).onchange=e=>opt[k]=e.target.checked;$('#snd').onchange=e=>mute(e.target.checked);$('#speed').oninput=e=>{speed=e.target.value/50;try{localStorage.setItem('bridgeSpeed',e.target.value)}catch{}};try{const v=localStorage.getItem('bridgeSpeed');if(v){$('#speed').value=v;speed=v/50}}catch{}
$('#ranges').innerHTML=RANGES.map(i=>`<button data-r="${i}">${bridge.TYPES[STAGES[i].type].name}</button>`).join('');const seg=(id,v)=>document.querySelectorAll(id+' button').forEach((b,i)=>{b.classList.toggle('on',i===v);b.setAttribute('aria-pressed',i===v)});
$('#ranges').onclick=e=>{const r=e.target.dataset.r;if(r===undefined)return;range=+r;if(mode==='free')fadeTo=()=>{for(const f of foes)f.free(scene);foes=[];place(range)};seg('#ranges',range)};seg('#ranges',0);
$('#tiers').innerHTML=TIERS.map((t,i)=>`<button data-q="${i}">${t}</button>`).join('');$('#tiers').onclick=e=>{const q=e.target.dataset.q;if(q===undefined)return;opt.tier=+q;seg('#tiers',opt.tier);for(const f of foes)if(f.haunt&&!f.k.rotor&&!f.k.boss)f.haunt(opt.tier)};seg('#tiers',0);
$('#gifts').innerHTML=Object.entries(PICK).map(([k,p])=>`<button data-g="${k}">${p.name}</button>`).join('');$('#gifts').onclick=e=>{const k=e.target.dataset.g;if(k)take(k)};
$('#modeBtn').onclick=()=>mode==='free'?menu():begin('free');$('#goWaves').onclick=()=>begin('waves');$('#goBoss').onclick=()=>begin('boss');$('#goFree').onclick=()=>begin('free');$('#again').onclick=retry;$('#toMenu').onclick=menu;
$('#pick').innerHTML=STAGES.map((s,i)=>`<button data-s="${i}" disabled><b>${i+1}</b>${s.name}</button>`).join('');$('#pick').onpointerover=e=>{const b=e.target.closest('button');if(b&&mode==='menu'&&!b.disabled)bridge.set(STAGES[b.dataset.s].type)};$('#pick').onclick=e=>{const b=e.target.closest('button');if(b)begin('waves',+b.dataset.s)};$('#lvs').onclick=e=>{if(e.target.dataset.l){P.lv=+e.target.dataset.l;lvUi()}};

// the ghostly white glitch and the widow on every button but the touch controls (css/haunt.css, shared with the other games)
document.querySelectorAll('button,.btn').forEach(b=>{if(!b.closest('#touch'))b.classList.add('haunt')});
bridge.set('cable');props.layout(STAGES[0]);
let ok=false,n=0;const all=37,tick=()=>{$('#load b').textContent=Math.round(++n/all*100)+'%'};
Promise.all([Talon.load(tick),loadFoes(tick),loadNexus(tick)]).then(()=>{ok=true;$('#load').hidden=true;document.querySelectorAll('#start button').forEach(b=>b.disabled=false)}).catch(()=>{$('#load').textContent='The art did not load. Reload the page to try again.'});
requestAnimationFrame(loop);
// for the automatic play test
window.__t={bridge,info:()=>R.info.render,frame:()=>Talon.frameOf(P.act||'link',P.at),place,lapPress,lapMissile,closeLap,openLap,take,blink,get ally(){return ally},get picks(){return picks},need,KINDS,props,barrel,pivot,look,ability,kill,STAGES,get phase(){return phase},get wi(){return wi},get round(){return round},linkable,hud,P,keys,mouse,opt,play,spawn,begin,update,get foes(){return foes},get shots(){return shots},get mode(){return mode},get stage(){return stage},get fp(){return fp},get wave(){return wave},get queue(){return queue},target,fire,cam,step(s){for(let i=0;i<s*60;i++)update(1/60)},hold(v){paused=v}};
// a clicked panel button must not keep the keyboard, or Space would press it again
$('#panel').addEventListener('click',e=>{if(e.detail>0)document.activeElement?.blur?.()});$('#panelBtn').addEventListener('click',e=>{if(e.detail>0)e.currentTarget.blur()});
