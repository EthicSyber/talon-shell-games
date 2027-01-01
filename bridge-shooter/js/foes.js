// Enemies play the real animation clips, cut out and packed into sheets (art/enemies.json says where each frame sits).
// Sheets are decoded only for the enemies a stage needs, and given back when a stage no longer uses them.
import * as T from './three.module.min.js';
import {make as spiderLegs} from './legs.js';
import {haze} from './bridge.js';
import {tex as noise} from './fx.js';
// head: the soft spot and aim point while standing, as [x0,y0,x1,y1]; shield and muz the same way. All are fractions of the standing picture.
// ax: the picture column (clip pixels) that stands on the enemy's spot.
export const KINDS={
  blade:{name:'Blade RAT',hp:30,tall:1.95,speed:5.2,head:[.53,0,.72,.2],ax:655,score:100},
  gunner:{name:'Gunner RAT',hp:26,tall:1.95,speed:4,head:[.33,0,.62,.17],muz:[.06,.15],ax:672,score:120},
  heavy:{name:'Heavy RAT',hp:90,tall:2.7,speed:1.9,head:[.43,0,.62,.17],shield:[.69,.02,1,.76],ax:672,score:300},
  heli:{name:'Helicopter',hp:110,tall:5.2,speed:0,rotor:.335,head:[.4,.53,.63,.8],ax:680,score:500},
  gunship:{name:'Armored helicopter',hp:420,tall:6.2,speed:0,rotor:.335,head:[.4,.53,.63,.8],ax:660,armor:.12,score:900},
  widow:{name:'Red Widow',widow:true,hp:900,tall:1.95,speed:6,head:[.3,0,.62,.2],muz:[.84,.44],ax:664,score:1000,boss:true},
  // CipherCoffee's binary black widow in Shadow Widow's red. The white hourglass under the belly is the soft spot.
  spider:{name:'Red binary widow',hp:22,tall:.98,speed:5.2,ax:660,bug:true,score:90},
  brood:{name:'Brood mother',art:'spider',hp:170,tall:1.75,speed:3,ax:660,bug:true,big:true,score:500},
  node:{name:'Small RAT Nexus',hp:300,tall:4,speed:0,ax:0,score:800,fixed:true},
  nexus:{name:'RAT Nexus',hp:2600,tall:10,speed:0,head:[.36,.4,.64,.62],ax:0,score:2000,boss:true,fixed:true},
};
KINDS.dark={...KINDS.widow,art:'widow',name:'Dark Red Widow',hp:1500,tall:2.25,speed:7.5,dark:1,score:3000};
export const artOf=k=>KINDS[k].art||k;
// ---------- sheets ----------
let atlas,R,small=false;const bank={};
const M=6;                                            // the hit masks are this many times smaller than the sheets
export function setup(renderer){R=renderer;small=matchMedia('(pointer:coarse)').matches||R.capabilities.maxTextureSize<4096}
export async function load(tick){atlas=await(await fetch('art/enemies.json')).json();
  {const a=atlas.spider.a;a.idle=a.run=a.walk;a.hurt=a.wind;a.hack=a.die}
  for(const k in KINDS){const A=atlas[artOf(k)];if(!A)continue;const b=A.box;KINDS[k].asp=(b[2]-b[0])/(b[3]-b[1])}
  for(const k in atlas)bank[k]={st:'none',files:null,pages:[],masks:[],p:null};
  await Promise.all(['blade','gunner'].map(k=>files(k,tick)));
  (async()=>{for(const k of['spider','heavy','gunship','heli','widow'])await files(k).catch(()=>{})})()}
// the files themselves are small and stay in memory; fetch them once
function files(k,tick){const B=bank[k];return B.files??=Promise.all(Array.from({length:atlas[k].n},(_,i)=>fetch(`art/${k}_${i}.webp`).then(r=>{if(!r.ok)throw 0;return r.blob()}).then(b=>{tick?.();return b}))).catch(e=>{B.files=null;throw e})}
const rest=()=>new Promise(r=>setTimeout(r,0));
export function need(kind){if(kind==='nexus'||kind==='node')return Promise.resolve();const k=artOf(kind),B=bank[k];return B.p??=(async()=>{const fs=await files(k);
  for(let i=0;i<fs.length;i++){if(B.pages[i])continue;const o={premultiplyAlpha:'none',colorSpaceConversion:'none'};let b=await createImageBitmap(fs[i],o);const w=b.width,h=b.height;
    if(!B.masks[i]){const c=document.createElement('canvas'),cw=c.width=Math.ceil(w/M),ch=c.height=Math.ceil(h/M),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(b,0,0,cw,ch);const d=g.getImageData(0,0,cw,ch).data,a=new Uint8Array(cw*ch);for(let j=0;j<a.length;j++)a[j]=d[j*4+3];B.masks[i]={w:cw,h:ch,a}}
    if(small){b.close();b=await createImageBitmap(fs[i],{...o,resizeWidth:w>>1,resizeHeight:h>>1,resizeQuality:'high'})}
    const t=new T.Texture(b);t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;t.needsUpdate=true;t.sw=w;t.sh=h;R.initTexture(t);b.close();B.pages[i]=t;await rest()}
  B.st='ready'})().catch(e=>{B.p=null;throw e})}
export const ready=k=>k==='nexus'||k==='node'||bank[artOf(k)]?.st==='ready';
// keep only these kinds on the graphics card
export function keep(kinds){const s=new Set(kinds.map(artOf));for(const k in bank){const B=bank[k];if(B.st==='ready'&&!s.has(k)){B.pages.forEach(t=>t.dispose());B.pages=[];B.st='none';B.p=null}}return Promise.all([...s].filter(k=>bank[k]).map(need))}
// ---------- drawing ----------
const VS=`uniform float uWarp,uLean,uSway,uH;uniform vec4 uQ,uF;uniform float uFlip,uRoll;varying vec2 vUv,vP;varying float vFog;
void main(){vec3 p=vec3(uQ.xy+uv*uQ.zw,0.);p.x*=uFlip;vUv=uF.xy+vec2(uv.x,1.-uv.y)*uF.zw;vP=p.xy/uH;if(uRoll!=0.){float h=uH*.5;p.y-=h;p.xy=mat2(cos(uRoll),sin(uRoll),-sin(uRoll),cos(uRoll))*p.xy;p.y+=h;}float y0=p.y;p.x+=uSway*y0*.5+uLean*y0;
 if(uWarp>0.){float r=floor(y0*9.);p.x=p.x*mix(1.,.04,uWarp)+sin(r*12.9+uWarp*40.)*.55*uWarp*(1.-uWarp);p.y*=1.+uWarp*.9;}
 vec4 mv=modelViewMatrix*vec4(p,1.);vFog=-mv.z;gl_Position=projectionMatrix*mv;}`;
const FS=`uniform sampler2D map;uniform vec3 uTint;uniform float uMix,uGone,uDim,uDark,uFade,uBlack;uniform vec4 uHot,uF;uniform vec3 uFog;uniform float uWr,uGh,uT,uSd;uniform sampler2D uN;varying vec2 vUv,vP;varying float vFog;
float n(vec2 p){return fract(sin(dot(floor(p),vec2(12.9,78.2)))*43758.5);}
// a falling column of ones and zeros
float bits(vec2 p){p.y+=uT*.55*(.6+.8*fract(sin(floor(p.x*17.)*7.7)*91.));vec2 g=p*vec2(17.,12.),f=fract(g)-.5,i=floor(g);float r=fract(sin(dot(i,vec2(41.3,17.7)))*4375.5);float one=step(abs(f.x),.09)*step(abs(f.y),.34),z=step(abs(length(f*vec2(1.5,1.))-.3),.075);return mix(one,z,step(.5,r))*step(.38,fract(r*7.3));}
void main(){vec2 uv=vUv;float mist=0.,low=smoothstep(.62,.02,vP.y);
 if(uWr>0.){mist=texture2D(uN,vec2(vP.x*.42+uSd,vP.y*.30-uT*.13)).r;float w=texture2D(uN,vec2(vP.x*.25+uSd*2.,vP.y*.35-uT*.21)).g-.5;uv+=uF.zw*vec2(w*(.07+.30*low),-abs(w)*.16*low)*uWr;uv=clamp(uv,uF.xy+uF.zw*.004,uF.xy+uF.zw*.996);}
 vec4 c=texture2D(map,uv);if(c.a<.02)discard;float d=n((vP+4.)*vec2(40.,54.));if(d<uGone)discard;
 vec3 k=c.rgb*1.25;float red=smoothstep(.12,.4,c.r-max(c.g,c.b));k=mix(k,mix(k,k.brg*vec3(.4,1.2,1.3),red),uDim);
 k=mix(k,k*vec3(.42,.2,.24)+vec3(1.,.02,.03)*(red*.55+pow(dot(c.rgb,vec3(.33)),1.6)*.35),uDark);if(uWr>0.){float L=dot(c.rgb,vec3(.3,.5,.2)),e=c.a-texture2D(map,clamp(uv+uF.zw*vec2(.012,-.014),uF.xy,uF.xy+uF.zw)).a;e=clamp(e,0.,1.);
  vec3 sm=vec3(.006,.006,.012)+L*vec3(.26,.25,.36)+vec3(1.,.05,.03)*(red*1.3+e*.55*(1.+uWr*.7)+pow(mist,3.)*.05*uWr);                                // a wraith: smoke, a red edge, burning eyes
  float b=bits(vP);float sw=texture2D(uN,vec2(vP.x*.9-uSd,vP.y*.7-uT*.3)).g;vec3 gh=vec3(.022,.001,.001)+vec3(1.,.07,.04)*(pow(L*2.1,1.5)*.9+red*1.1+e*1.3+b*.5*(.25+mist)+smoothstep(.45,.8,sw)*.16)+vec3(1.,.7,.5)*pow(red,3.)*.9;   // a ghost: red smoke full of binary
  k=mix(k,mix(sm,gh,uGh),min(1.,uWr*1.15));
  float fl=.9+.1*sin(uT*5.+vP.y*11.+uSd);c.a*=mix(1.,smoothstep(.12,.55,vP.y*1.25+(mist-.7)*1.5),min(1.,uWr*1.2))*mix(1.,mix(mix(.92,.5+.42*mist,smoothstep(.5,.8,uWr)),smoothstep(.28,.85,mist+.22*vP.y)*.55+.42,uGh)*fl,uWr);}
 k=mix(k,uTint,uMix*(.35+.65*red));k+=uHot.rgb*uHot.a*red;
 if(uGone>0.&&d<uGone+.07)k=uTint*1.6;
 k=mix(k,uFog,smoothstep(26.,125.,vFog)*.9);k=mix(k,vec3(.004,.005,.008)+uHot.rgb*uHot.a*red*.8,uBlack);gl_FragColor=vec4(k,c.a*uFade);
 #include <colorspace_fragment>
}`;
const quad=new T.PlaneGeometry(1,1,2,24);
export class Foe{
  constructor(kind,x,z){const k=this.k=KINDS[kind];Object.assign(this,{kind,x,z,y:0,hp:k.hp,st:'run',t:0,lean:0,flash:0,sway:0,gone:0,cool:1+Math.random(),dir:Math.random()<.5?-1:1,shield:kind==='heavy'?60:0,flip:1,roll:0,tier:0,seed:Math.random()*9,age:0,vy:0,hot:0,an:'idle',fi:0,af:Math.random()*9});
    this.art=artOf(kind);const A=this.A=atlas[this.art],b=A.box;this.h=k.tall;this.w=k.tall*k.asp;this.m=k.tall/(b[3]-b[1]);      // metres for one clip pixel
    this.u={uN:{value:noise},uFog:haze,uWr:{value:0},uGh:{value:0},uT:{value:0},uSd:{value:Math.random()*5},uFlip:{value:1},uRoll:{value:0},map:{value:null},uQ:{value:new T.Vector4()},uF:{value:new T.Vector4()},uDark:{value:k.dark||0},uFade:{value:1},uBlack:{value:0},uWarp:{value:0},uLean:{value:0},uSway:{value:0},uH:{value:k.tall},uTint:{value:new T.Color(1,.12,.08)},uMix:{value:0},uGone:{value:0},uDim:{value:0},uHot:{value:new T.Vector4(1,.25,.15,0)}};
    this.mesh=new T.Mesh(quad,new T.ShaderMaterial({uniforms:this.u,vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,side:T.DoubleSide}));this.mesh.rotation.order='YXZ';this.mesh.frustumCulled=false;
    if(kind==='dark'){this.legs=spiderLegs();this.legs.G.scale.setScalar(k.tall/1.95);this.mesh.add(this.legs.G)}this.stab=0;this.sync({x:0,z:z+10})}
  // how far this one has gone from soldier to ghost
  haunt(t){this.tier=t;this.wr=[0,.38,.82,1][t]||0;this.u.uGh.value=t>2?1:0;this.u.uWr.value=this.wr;return this}
  get alive(){return this.st!=='dead'&&this.st!=='hacked'&&this.st!=='turn'}
  // ---------- which picture to show ----------
  n(name){return this.A.a[name].length}
  show(name,i){this.an=name;this.fi=Math.max(0,Math.min(this.n(name)-1,Math.floor(i)))}                  // one frame by number
  part(name,q){this.show(name,q*this.n(name))}                                                          // by how far along, 0 to 1
  once(name,fps){this.show(name,this.t*fps);return this.t*fps>=this.n(name)}                            // along with the time in this state
  loop(name,fps,dt){if(this.an!==name&&this.lp!==name)this.af=0;this.lp=name;this.af+=dt*fps;const n=this.n(name);this.an=name;this.fi=Math.floor(this.af)%n}
  get frame(){return this.A.a[this.an][this.fi]}
  sync(cam){const m=this.mesh,u=this.u,k=this.k,f=this.frame,s=this.A.s,M=this.m,b=this.A.box,t=bank[this.art].pages[f[0]];m.position.set(this.x,this.y,this.z);m.rotation.y=Math.atan2(cam.x-this.x,cam.z-this.z);m.rotation.x=-(this.fall||0)*1.5;
    if(t){u.map.value=t;u.uF.value.set(f[1]/t.sw,f[2]/t.sh,f[3]/t.sw,f[4]/t.sh)}u.uQ.value.set((f[5]/s-k.ax)*M,(b[3]-(f[6]+f[4])/s)*M,f[3]/s*M,f[4]/s*M);
    if(this.legs){const G=this.legs.G;this.legs.update(this.age,this.stab,this.st==='dead'?Math.min(1,this.t):0);G.visible=this.gone<.5&&this.u.uFade.value>.5&&!(this.an==='back'&&this.fi>3&&this.fi<11);if(f.length>7){G.position.x=(f[7]-k.ax)*M;G.position.y=(80-f[8])*M*.9}}
    u.uT.value=this.age+this.seed;u.uFlip.value=this.flip;u.uRoll.value=this.roll;u.uWr.value+=((this.st==='hacked'?0:this.wr||0)-u.uWr.value)*.1;u.uLean.value=this.lean;u.uSway.value=this.sway;u.uMix.value=this.flash;u.uGone.value=this.gone;u.uHot.value.w=this.hot;u.uDim.value+=(((this.st==='hacked'&&!this.A.a.hack||this.hk)?1:0)-u.uDim.value)*.15}
  // where a clip pixel, or a fraction of the standing picture, sits in the world
  px(sx,sy){const a=this.mesh.rotation.y,x=(sx-this.k.ax)*this.m*this.flip;return new T.Vector3(this.x+Math.cos(a)*x,this.y+(this.A.box[3]-sy)*this.m,this.z-Math.sin(a)*x)}
  at(u,v){const b=this.A.box;return this.px(b[0]+u*(b[2]-b[0]),b[1]+v*(b[3]-b[1]))}
  get headAt(){const f=this.frame;return f.length>7?this.px(f[7],f[8]):this.at((this.k.head[0]+this.k.head[2])/2,(this.k.head[1]+this.k.head[3])/2)}
  // does a ray hit the drawing? returns distance and which part
  hit(o,d){const a=this.mesh.rotation.y,nx=Math.sin(a),nz=Math.cos(a),den=d.x*nx+d.z*nz;if(Math.abs(den)<1e-4)return null;const t=((this.x-o.x)*nx+(this.z-o.z)*nz)/den;if(t<.3)return null;
    const k=this.k,f=this.frame,s=this.A.s,b=this.A.box,px=o.x+d.x*t-this.x,pz=o.z+d.z*t-this.z,py=o.y+d.y*t-this.y,sx=(px*Math.cos(a)-pz*Math.sin(a)-this.lean*py)/this.m*this.flip+k.ax,sy=b[3]-py/this.m,Q=bank[this.art].masks[f[0]],near=.05/this.m*Math.max(1,t/12);if(!Q)return null;
    if(!k.rotor&&!k.shield&&!k.bug&&Math.abs(sx-(f[7]??k.ax))>250)return null;      // the blade and its light are not the body
    let ok=false;for(const[i,j]of[[0,0],[1,0],[-1,0],[0,1],[0,-1]]){const X=(sx+i*near)*s-f[5],Y=(sy+j*near)*s-f[6];if(X<0||Y<0||X>=f[3]||Y>=f[4])continue;if(Q.a[Math.floor((f[2]+Y)/M)*Q.w+Math.floor((f[1]+X)/M)]>110){ok=true;break}}
    if(!ok)return null;const u=(sx-b[0])/(b[2]-b[0]),v=(sy-b[1])/(b[3]-b[1]),in4=r=>r&&u>=r[0]&&v>=r[1]&&u<=r[2]&&v<=r[3],front=this.an==='guard'||this.an==='rush'||this.an==='bash';
    const head=f.length>7?Math.abs(sx-f[7])<62&&Math.abs(sy-f[8])<72:in4(k.head);
    return{t,p:new T.Vector3(o.x+d.x*t,o.y+d.y*t,o.z+d.z*t),part:this.shield>0&&(front?sx>f[7]-20&&v<.9:in4(k.shield))?'shield':head?'head':'body'}}
  free(s){s.remove(this.mesh);this.mesh.material.dispose();this.legs?.G.traverse(o=>o.geometry?.dispose())}
}
