// Enemies play the real animation clips, cut out and packed into sheets (art/enemies.json says where each frame sits).
// Sheets are decoded only for the enemies a stage needs, and given back when a stage no longer uses them.
import * as T from './three.module.min.js';
import {make as spiderLegs} from './legs.js';
import {haze,glow} from './bridge.js';
import {tex as noise} from './fx.js';
// head: the soft spot and aim point while standing, as [x0,y0,x1,y1]; shield and muz the same way. All are fractions of the standing picture.
// ax: the picture column (clip pixels) that stands on the enemy's spot.
export const KINDS={
  blade:{name:'Blade RAT',hp:30,tall:1.95,speed:5.2,head:[.53,0,.72,.2],ax:655,score:100},
  gunner:{name:'Gunner RAT',hp:26,tall:1.95,speed:4,head:[.33,0,.62,.17],muz:[.06,.15],ax:672,score:120},
  heavy:{name:'Heavy RAT',hp:90,tall:2.7,speed:1.9,head:[.43,0,.62,.17],shield:[.69,.02,1,.76],ax:672,score:300},
  heli:{name:'Helicopter',hp:300,tall:5.2,speed:0,rotor:.335,head:[.4,.53,.63,.8],ax:680,score:500},
  gunship:{name:'Armored helicopter',hp:950,tall:6.2,speed:0,rotor:.335,head:[.4,.53,.63,.8],ax:660,armor:.12,score:900},
  widow:{name:'Red Widow',widow:true,hp:900,tall:1.95,speed:6,head:[.3,0,.62,.2],muz:[.84,.44],ax:664,score:1000,boss:true},
  // CipherCoffee's binary black widow: a dark wraith with a magenta edge, and its queen in red binary. The white hourglass under the belly is the soft spot.
  spider:{name:'Wraith widow',hp:26,tall:.98,speed:5.2,ax:660,bug:true,score:90},
  brood:{name:'Widow queen',art:'spider',hp:230,tall:1.75,speed:3,ax:660,bug:true,big:true,score:500},
  node:{name:'Small RAT Nexus',hp:300,tall:4,speed:0,ax:0,score:800,fixed:true},
  nexus:{name:'RAT Nexus',hp:2600,tall:10,speed:0,head:[.36,.4,.64,.62],ax:0,score:2000,boss:true,fixed:true},
};
KINDS.dark={...KINDS.widow,name:'Dark Red Widow',hp:3000,speed:7.5,score:3000};
// her ultimate form, from CipherCoffee's concept pictures (stills, so the shader moves the blade legs). darkLook(true) brings back the earlier look.
const LOOKS=[{art:'ultra',ultra:true,tall:2.35,dark:0,ax:712,head:[.3,0,.7,.16]},{art:'widow',ultra:false,tall:2.25,dark:1,ax:664,head:KINDS.widow.head}];
export function darkLook(old){Object.assign(KINDS.dark,LOOKS[old?1:0])}darkLook(false);
export const artOf=k=>KINDS[k]?.art||k;
// ---------- sheets ----------
let atlas,R,small=false;const bank={};
const M=6;                                            // the hit masks are this many times smaller than the sheets
export function setup(renderer){R=renderer;small=matchMedia('(pointer:coarse)').matches||R.capabilities.maxTextureSize<4096}
export async function load(tick){atlas=await(await fetch('art/enemies.json')).json();
  {const a=atlas.spider.a;a.idle=a.run=a.walk;a.hurt=a.wind;a.hack=a.die}
  for(const k in KINDS){const A=atlas[artOf(k)];if(!A)continue;const b=A.box;KINDS[k].asp=(b[2]-b[0])/(b[3]-b[1])}
  for(const k in atlas)bank[k]={st:'none',files:null,pages:[],masks:[],hts:[],p:null};
  await Promise.all(['blade','gunner'].map(k=>files(k,tick)));
  (async()=>{for(const k of['spider','heavy','gunship','heli','widow','ultra'])await files(k).catch(()=>{})})()}
// the files themselves are small and stay in memory; fetch them once
function files(k,tick){const B=bank[k];return B.files??=Promise.all(Array.from({length:atlas[k].n},(_,i)=>fetch(`art/${k}_${i}.webp`).then(r=>{if(!r.ok)throw 0;return r.blob()}).then(b=>{tick?.();return b}))).catch(e=>{B.files=null;throw e})}
// how far each spot of a drawing stands out from its flat middle: limbs and bodies become round, as thick as they are wide
function relief(m,D){const{w,h,a}=m,d=new Float32Array(w*h),q=Math.SQRT2;for(let i=0;i<d.length;i++)d[i]=a[i]>120?1e3:0;
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(d[i])d[i]=Math.min(d[i],d[i-1]+1,d[i-w]+1,d[i-w-1]+q,d[i-w+1]+q)}
  for(let y=h-2;y>0;y--)for(let x=w-2;x>0;x--){const i=y*w+x;if(d[i])d[i]=Math.min(d[i],d[i+1]+1,d[i+w]+1,d[i+w+1]+q,d[i+w-1]+q)}
  for(let i=0;i<d.length;i++){const k=1-Math.min(1,d[i]/D);d[i]=Math.sqrt(1-k*k)*255}
  const o=new Uint8Array(w*h);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;o[i]=(d[i]*4+(d[i-1]+d[i+1]+d[i-w]+d[i+w])*2+d[i-w-1]+d[i-w+1]+d[i+w-1]+d[i+w+1])/16}
  // second channel: the same heights, smoothed and carried past the outline, so the outline stays clean when he is seen at an angle
  const n=w*h,r=Math.max(2,Math.round(D*.45));let v=new Float32Array(n),c=new Float32Array(n);for(let i=0;i<n;i++)if(a[i]>120){v[i]=d[i];c[i]=1}
  const box=(s,st,len,cnt,jump)=>{const t=new Float32Array(n);for(let j=0;j<cnt;j++){const b=j*jump;let q=0;for(let i=0;i<r;i++)q+=s[b+i*st];for(let i=0;i<len;i++){if(i+r<len)q+=s[b+(i+r)*st];if(i-r-1>=0)q-=s[b+(i-r-1)*st];t[b+i*st]=q}}return t};
  for(let k=0;k<2;k++){v=box(box(v,1,w,h,w),w,h,w,1);c=box(box(c,1,w,h,w),w,h,w,1)}
  const u=new Uint8Array(n*2);for(let i=0;i<n;i++){u[i*2]=o[i];u[i*2+1]=c[i]>.5?v[i]/c[i]:0}
  const t=new T.DataTexture(u,w,h,T.RGFormat);t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;return t}
const rest=()=>new Promise(r=>setTimeout(r,0));
export function need(kind){if(kind==='nexus'||kind==='node')return Promise.resolve();const k=artOf(kind),B=bank[k];return B.p??=(async()=>{const fs=await files(k);
  for(let i=0;i<fs.length;i++){if(B.pages[i])continue;const o={premultiplyAlpha:'none',colorSpaceConversion:'none'};let b=await createImageBitmap(fs[i],o);const w=b.width,h=b.height;
    if(!B.masks[i]){const c=document.createElement('canvas'),cw=c.width=Math.ceil(w/M),ch=c.height=Math.ceil(h/M),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(b,0,0,cw,ch);const d=g.getImageData(0,0,cw,ch).data,a=new Uint8Array(cw*ch);for(let j=0;j<a.length;j++)a[j]=d[j*4+3];B.masks[i]={w:cw,h:ch,a}}
    if(!B.hts[i]){const A=atlas[k],K=KINDS[k]||KINDS.dark;B.hts[i]=relief(B.masks[i],Math.max(3,(K.rotor?.5:K.bug?.16:.088)*(A.box[3]-A.box[1])*A.s/M))}
    if(small){b.close();b=await createImageBitmap(fs[i],{...o,resizeWidth:w>>1,resizeHeight:h>>1,resizeQuality:'high'})}
    const t=new T.Texture(b);t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;t.needsUpdate=true;t.sw=w;t.sh=h;R.initTexture(t);b.close();B.pages[i]=t;await rest()}
  B.st='ready'})().catch(e=>{B.p=null;throw e})}
export const ready=k=>k==='nexus'||k==='node'||bank[artOf(k)]?.st==='ready';
// keep only these kinds on the graphics card
export function keep(kinds){const s=new Set(kinds.map(artOf));for(const k in bank){const B=bank[k];if(B.st==='ready'&&!s.has(k)){B.pages.forEach(t=>t.dispose());B.pages=[];B.st='none';B.p=null}}return Promise.all([...s].filter(k=>bank[k]).map(need))}
// ---------- drawing ----------
const VS=`uniform float uUl,uCy,uT,uStab,uGo,uFold;uniform float uWarp,uLean,uSway,uH,uBulge;uniform vec4 uQ,uF;uniform float uFlip,uRoll;uniform sampler2D uHt;varying vec2 vUv,vP;varying float vFog;
void main(){vec3 p=vec3(uQ.xy+uv*uQ.zw,0.);p.x*=uFlip;vUv=uF.xy+vec2(uv.x,1.-uv.y)*uF.zw;vP=p.xy/uH;if(uRoll!=0.){float h=uH*.5;p.y-=h;p.xy=mat2(cos(uRoll),sin(uRoll),-sin(uRoll),cos(uRoll))*p.xy;p.y+=h;}float y0=p.y;p.x+=uSway*y0*.5+uLean*y0;
 if(uWarp>0.){float r=floor(y0*9.);p.x=p.x*mix(1.,.04,uWarp)+sin(r*12.9+uWarp*40.)*.55*uWarp*(1.-uWarp);p.y*=1.+uWarp*.9;}
 p.z+=uBulge*texture2D(uHt,vUv).g*1.25*(1.-.8*smoothstep(.45,.7,abs(vP.x)));
 // the blade legs of the ultimate form: each one swings about her back in its own time, reaches forward to strike and folds when she falls
 if(uUl>0.){vec2 d=p.xy-vec2(0.,uCy);float ad=abs(d.x),sd=sign(d.x),w=smoothstep(.24*uH,.72*uH,max(ad,step(uH,p.y)*step(.5*uH,uCy)*(p.y-uH*.72)*1.1)),a=atan(d.y,ad);
  float an=w*((.045+.05*uGo)*sin(uT*(2.1+5.*uGo)+a*4.5+sd*1.2)+.02*sin(uT*3.3+a*9.)-uFold*.75-uStab*.28);float c=cos(an),s=sin(an);d=vec2(ad,d.y);d=mat2(c,s,-s,c)*d;d.x*=1.-.34*uStab*w-.3*uFold*w;p.xy=vec2(d.x*sd,d.y+uCy);p.z+=w*uH*(.16+.7*uStab*w+.06*sin(uT*2.6+a*4.));}
 vec4 mv=modelViewMatrix*vec4(p,1.);vFog=-mv.z;gl_Position=projectionMatrix*mv;}`;
const FS=`uniform sampler2D map;uniform vec3 uTint;uniform float uMix,uGone,uDim,uDark,uFade,uBlack;uniform vec4 uHot,uF,uQ;uniform vec3 uFog,uSun;uniform float uUl;uniform float uRnd,uBulge,uFlip,uMg;uniform sampler2D uHt;uniform float uWr,uGh,uT,uSd;uniform sampler2D uN;varying vec2 vUv,vP;varying float vFog;
float n(vec2 p){return fract(sin(dot(floor(p),vec2(12.9,78.2)))*43758.5);}
// a falling column of ones and zeros
float bits(vec2 p){p.y+=uT*.55*(.6+.8*fract(sin(floor(p.x*17.)*7.7)*91.));vec2 g=p*vec2(17.,12.),f=fract(g)-.5,i=floor(g);float r=fract(sin(dot(i,vec2(41.3,17.7)))*4375.5);float one=step(abs(f.x),.09)*step(abs(f.y),.34),z=step(abs(length(f*vec2(1.5,1.))-.3),.075);return mix(one,z,step(.5,r))*step(.38,fract(r*7.3));}
void main(){vec2 uv=vUv;float mist=0.,low=smoothstep(.62,.02,vP.y);
 if(uWr>0.){mist=texture2D(uN,vec2(vP.x*.42+uSd,vP.y*.30-uT*.13)).r;float w=texture2D(uN,vec2(vP.x*.25+uSd*2.,vP.y*.35-uT*.21)).g-.5;uv+=uF.zw*vec2(w*(.07+.30*low),-abs(w)*.16*low)*uWr;uv=clamp(uv,uF.xy+uF.zw*.004,uF.xy+uF.zw*.996);}
 vec4 c=texture2D(map,uv);if(c.a<.02)discard;float d=n((vP+4.)*vec2(40.,54.));if(d<uGone)discard;
 vec3 k=c.rgb*(1.25+uUl*.22);float red=smoothstep(.12,.4,c.r-max(c.g,c.b));k=mix(k,mix(k,k.brg*vec3(.4,1.2,1.3),red),uDim);
 k=mix(k,k*vec3(.42,.2,.24)+vec3(1.,.02,.03)*(red*.55+pow(dot(c.rgb,vec3(.33)),1.6)*.35),uDark);if(uWr>0.){float L=dot(c.rgb,vec3(.3,.5,.2)),e=c.a-texture2D(map,clamp(uv+uF.zw*vec2(.012,-.014),uF.xy,uF.xy+uF.zw)).a;e=clamp(e,0.,1.);
  float b=bits(vP);vec3 ec=mix(vec3(1.,.05,.03),vec3(.74,.02,.43),uMg);vec3 sm=mix(vec3(.006,.006,.012)+L*vec3(.26,.25,.36),vec3(.006,.001,.006)+L*vec3(.62,.16,.50)*(.35+L*1.4),uMg)+ec*(red*1.3+e*.8*(1.+uWr*.8)+pow(mist,3.)*.08*uWr+b*uMg*.62*(.25+mist)*uWr);                                // a wraith: black and dark magenta, full of binary, with a burning edge
 float sw=texture2D(uN,vec2(vP.x*.9-uSd,vP.y*.7-uT*.3)).g;vec3 gh=vec3(.022,.001,.001)+vec3(1.,.07,.04)*(pow(L*2.1,1.9)*1.2+red*1.3+e*1.9+b*.85*(.3+mist)+smoothstep(.45,.8,sw)*.16)+vec3(1.,.7,.5)*pow(red,3.)*.9;   // a ghost: red smoke full of binary
  k=mix(k,mix(sm,gh,uGh),min(1.,uWr*1.15));
  float fl=.9+.1*sin(uT*5.+vP.y*11.+uSd);c.a*=mix(1.,smoothstep(.12,.55,vP.y*1.25+(mist-.7)*1.5),min(1.,uWr*1.2))*mix(1.,mix(mix(.96,.74+.22*mist,smoothstep(.5,.8,uWr)),smoothstep(.28,.85,mist+.22*vP.y)*.38+.62,uGh)*fl,uWr);}
 // lit by the shape of each limb, by a light that stays where it is in the world: walk round him and the light slides over him
 {vec2 st=.034/uQ.zw*uF.zw;float sx=texture2D(uHt,vUv+vec2(st.x,0.)).r-texture2D(uHt,vUv-vec2(st.x,0.)).r,sy=texture2D(uHt,vUv+vec2(0.,st.y)).r-texture2D(uHt,vUv-vec2(0.,st.y)).r;vec3 N=normalize(vec3(-sx*uFlip,sy,.068/max(uBulge,.05)+.25));float dl=dot(N,uSun),rim=pow(1.-N.z,2.);
  float lit=.50+.78*max(0.,dl)+.10*max(0.,N.y);k*=mix(1.,lit,uRnd*(1.-red*.8));k+=uRnd*(rim*max(0.,dl)*vec3(.22,.34,.42)*(1.-.7*uWr)+rim*max(0.,-dl)*mix(vec3(.03,.05,.07),mix(vec3(.5,.02,.01),vec3(.34,.01,.2),uMg),uWr));}
 k=mix(k,uTint,uMix*(.35+.65*red));k+=uHot.rgb*uHot.a*red;
 if(uGone>0.&&d<uGone+.07)k=uTint*1.6;
 k=mix(k,uFog,smoothstep(26.,125.,vFog)*.9);k=mix(k,vec3(.004,.005,.008)+uHot.rgb*uHot.a*red*.8,uBlack);gl_FragColor=vec4(k,c.a*uFade);
 #include <colorspace_fragment>
}`;
const aura=new T.PlaneGeometry(1,1);
const quad=new T.PlaneGeometry(1,1,40,64);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),ground=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),SUN=new T.Vector3(-.45,.62,.64).normalize();
// states in which a RAT shows the picture of its current move, however she walks round him
const FLAT=new Set(['dead','arrive','drop','leap','dodge','deflect','held','thrown','blink','hacked']);
export class Foe{
  constructor(kind,x,z){const k=this.k=KINDS[kind];Object.assign(this,{kind,x,z,y:0,hp:k.hp,st:'run',t:0,lean:0,flash:0,sway:0,gone:0,cool:1+Math.random(),dir:Math.random()<.5?-1:1,shield:kind==='heavy'?60:0,flip:1,roll:0,tier:0,seed:Math.random()*9,age:0,vy:0,hot:0,an:'idle',fi:0,af:Math.random()*9});
    this.art=artOf(kind);const A=this.A=atlas[this.art],b=A.box;this.h=k.tall;this.w=k.tall*k.asp;this.m=k.tall/(b[3]-b[1]);      // metres for one clip pixel
    this.u={uN:{value:noise},uFog:haze,uWr:{value:0},uGh:{value:0},uT:{value:0},uSd:{value:Math.random()*5},uFlip:{value:1},uRoll:{value:0},map:{value:null},uQ:{value:new T.Vector4()},uF:{value:new T.Vector4()},uDark:{value:k.dark||0},uFade:{value:1},uBlack:{value:0},uWarp:{value:0},uLean:{value:0},uSway:{value:0},uH:{value:k.tall},uUl:{value:k.ultra?1:0},uCy:{value:0},uStab:{value:0},uGo:{value:0},uFold:{value:0},uHt:{value:null},uMg:{value:0},uBulge:{value:k.rotor?k.tall*.1:k.bug?k.tall*.24:k.tall*.105},uSun:{value:SUN.clone()},uRnd:{value:k.rotor?.45:.9},uTint:{value:new T.Color(1,.12,.08)},uMix:{value:0},uGone:{value:0},uDim:{value:0},uHot:{value:new T.Vector4(1,.25,.15,0)}};
    this.mesh=new T.Mesh(quad,new T.ShaderMaterial({uniforms:this.u,vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,side:T.DoubleSide}));this.mesh.rotation.order='YXZ';this.mesh.frustumCulled=false;this.oy=0;
    if(!k.rotor){const s=this.sh=new T.Mesh(ground,new T.MeshBasicMaterial({map:glow,color:'#000',transparent:true,opacity:.62,depthWrite:false}));s.scale.set(k.tall*(k.bug?1.9:.78),1,k.tall*(k.bug?1.1:.5));s.renderOrder=-2;this.mesh.add(s)}
    if(!k.rotor&&(!k.boss||k.ultra)){const a=this.au=new T.Mesh(aura,new T.MeshBasicMaterial({map:glow,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,fog:false}));a.scale.set(k.tall*(k.bug?2.3:1.25),k.tall*(k.bug?1.5:1.45),1);a.position.set(0,k.tall*.5,-.12);a.renderOrder=-1;a.visible=false;this.mesh.add(a);const q=this.po=new T.Mesh(ground,a.material);q.scale.set(k.tall*1.7,1,k.tall*1.3);q.renderOrder=-1;q.visible=false;this.mesh.add(q)}
    if(k.ultra){this.look=3;this.glowK=.2;this.au.visible=this.po.visible=true;this.au.material.color.set('#ff1c10');this.au.scale.multiplyScalar(1.5);this.po.scale.multiplyScalar(1.7);
      const g=this.gh=new T.Mesh(quad,this.mesh.material.clone());g.material.uniforms.uSun.value=this.u.uSun.value;g.material.uniforms.uN.value=noise;g.frustumCulled=false;g.visible=false;g.renderOrder=1;this.mesh.add(g)}
    else if(kind==='dark'){this.legs=spiderLegs();this.legs.G.scale.setScalar(k.tall/1.95);this.mesh.add(this.legs.G)}this.stab=0;this.sync({x:0,z:z+10})}
  // how far this one has gone from soldier to ghost
  // look: 0 soldier, 1 smoke with a magenta edge, 2 black and dark magenta binary, 3 glowing red binary. The strongest kinds look one step further on
  haunt(t){this.tier=t;const l=this.look=this.k.bug?this.k.big?3:2:Math.min(3,t+(this.kind==='heavy'&&t>0?1:0));this.wr=[0,.46,.86,1][l];this.u.uGh.value=l>2?1:0;this.u.uMg.value=[0,.75,1,0][l];this.u.uWr.value=this.wr;if(this.au){this.au.visible=this.po.visible=l>0;this.au.material.color.set(l>2?'#ff1c10':'#c4127c');this.glowK=[0,.1,.19,.3][l]}return this}
  get alive(){return this.st!=='dead'&&this.st!=='hacked'&&this.st!=='turn'}
  // ---------- which picture to show ----------
  n(name){return this.A.a[name].length}
  show(name,i){this.an=name;this.fi=Math.max(0,Math.min(this.n(name)-1,Math.floor(i)))}                  // one frame by number
  part(name,q){this.show(name,q*this.n(name))}                                                          // by how far along, 0 to 1
  once(name,fps){this.show(name,this.t*fps);return this.t*fps>=this.n(name)}                            // along with the time in this state
  loop(name,fps,dt){if(this.an!==name&&this.lp!==name)this.af=0;this.lp=name;this.af+=dt*fps;const n=this.n(name);this.an=name;this.fi=Math.floor(this.af)%n}
  get frame(){return this.A.a[this.an][this.fi]}
  // which way he faces. 0 is straight at her, half a turn is his back
  get rel(){return this.face===undefined?0:wrap(this.camA-this.face)}
  turnTo(a,step){this.face=wrap(this.face+Math.max(-step,Math.min(step,wrap(a-this.face))));return Math.abs(wrap(a-this.face))}
  // walk round a RAT and you see his side and his back: the turning clip holds every angle from behind to the front
  view(cam){this.camA=Math.atan2(cam.x-this.x,cam.z-this.z);const r=this.rel,q=Math.abs(r),dead=(this.st==='dead'||this.st==='hacked')&&!this.k.rotor;let off=0;
    if(dead){if(this.ry===undefined)this.ry=this.camA;const d=wrap(this.camA-this.ry);if(Math.abs(d)>.95)this.ry=wrap(this.camA-Math.sign(d)*.95);this.yaw=this.ry;return}this.ry=undefined;
    if(this.k.ultra){      // front pictures, and the one from behind once she is well past her side
      this.side=q>1.5&&!['hang','drop','arrive'].includes(this.st);if(this.side){this.an='behind';this.fi=0}off=this.side?r-Math.sign(r)*Math.PI:r;off=Math.max(-.85,Math.min(.85,off));this.oy+=(off-this.oy)*.25;this.yaw=this.camA-this.oy;return}
    if(this.k.bug||!this.A.a.turn){this.yaw=this.yaw===undefined?this.camA:this.camA-Math.max(-.5,Math.min(.5,wrap(this.camA-this.yaw)*.94));return}
    if(q>.72&&!FLAT.has(this.st)){const n=this.n('turn');this.an='turn';this.fi=Math.max(0,Math.min(n-1,Math.round((1-q/Math.PI)*(n-1))));this.flip=Math.sin(r)>0?1:-1;this.side=true;off=Math.sign(r)*(q-Math.PI*(1-this.fi/(n-1)))}else{this.side=false;off=Math.max(-.72,Math.min(.72,FLAT.has(this.st)?0:r))*.9}
    this.oy+=(off-this.oy)*.3;this.yaw=this.camA-this.oy}
  sync(cam){this.view(cam);const m=this.mesh,u=this.u,k=this.k,f=this.frame,s=this.A.s,M=this.m,b=this.A.box,t=bank[this.art].pages[f[0]];if(this.gh&&t)this.fade(f,t,s,M,b);m.position.set(this.x,this.y,this.z);m.rotation.y=this.yaw;m.rotation.x=-(this.fall||0);{const a=this.yaw;u.uSun.value.set(SUN.x*Math.cos(a)-SUN.z*Math.sin(a),SUN.y,SUN.x*Math.sin(a)+SUN.z*Math.cos(a));if(this.sh){const s=this.sh;s.position.y=.035-this.y;s.visible=!this.fall&&this.u.uFade.value>.3;s.material.opacity=.62*Math.max(0,1-this.y*.3)*Math.min(1,u.uFade.value)*(1-this.gone)}}
    if(this.au&&this.look){const q=this.glowK*(.85+.15*Math.sin(this.age*4+this.seed))*Math.min(1,u.uFade.value)*(1-this.gone);this.au.material.opacity=q;this.au.visible=!this.fall;this.po.position.y=.05-this.y}
    if(t){u.map.value=t;u.uHt.value=bank[this.art].hts[f[0]];u.uF.value.set(f[1]/t.sw,f[2]/t.sh,f[3]/t.sw,f[4]/t.sh)}u.uQ.value.set((f[5]/s-k.ax)*M,(b[3]-(f[6]+f[4])/s)*M,f[3]/s*M,f[4]/s*M);
    if(this.legs){const G=this.legs.G;this.legs.update(this.age,this.stab,this.st==='dead'?Math.min(1,this.t):0);G.visible=this.gone<.5&&this.u.uFade.value>.5&&!(this.an==='back'&&this.fi>3&&this.fi<11);if(f.length>7){G.position.x=(f[7]-k.ax)*M;G.position.y=(80-f[8])*M*.9}}
    u.uT.value=this.age+this.seed;u.uFlip.value=this.flip;u.uRoll.value=this.roll;u.uWr.value+=((this.st==='hacked'?0:this.wr||0)-u.uWr.value)*.1;u.uLean.value=this.lean;u.uSway.value=this.sway;u.uMix.value=this.flash;u.uGone.value=this.gone;u.uHot.value.w=this.hot;u.uDim.value+=(((this.st==='hacked'&&!this.A.a.hack||this.hk)?1:0)-u.uDim.value)*.15}
  // stills: one picture melts into the next, and the legs are set for the picture that shows
  fade(f,t,s,M,b){const u=this.u,g=this.gh,v=g.material.uniforms;if(this.was&&this.was!==f&&u.map.value){for(const k of['map','uHt'])v[k].value=u[k].value;for(const k of['uQ','uF'])v[k].value.copy(u[k].value);v.uFlip.value=u.uFlip.value;v.uCy.value=u.uCy.value;this.mix=1}this.was=f;
    this.mix=Math.max(0,(this.mix||0)-(this.age-(this.ageWas??this.age))*9.);this.ageWas=this.age;g.visible=this.mix>0;this.flip=f[9];u.uCy.value=(b[3]-f[10])*M;u.uStab.value+=((this.stab||0)-u.uStab.value)*.35;const mv=Math.hypot(this.x-(this.xW??this.x),this.z-(this.zW??this.z));this.xW=this.x;this.zW=this.z;u.uGo.value+=(Math.min(1,mv*14)-u.uGo.value)*.1;u.uFold.value=this.st==='dead'?Math.min(1,this.t/1.1):0;
    for(const k of['uT','uStab','uGo','uFold','uWarp','uSway','uLean','uRoll','uMix','uGone','uBlack'])v[k].value=u[k].value;v.uFade.value=this.mix*u.uFade.value;v.uHot.value.copy(u.uHot.value)}
  // where a clip pixel, or a fraction of the standing picture, sits in the world
  px(sx,sy){const a=this.mesh.rotation.y,x=(sx-this.k.ax)*this.m*this.flip;return new T.Vector3(this.x+Math.cos(a)*x,this.y+(this.A.box[3]-sy)*this.m,this.z-Math.sin(a)*x)}
  at(u,v){const b=this.A.box;return this.px(b[0]+u*(b[2]-b[0]),b[1]+v*(b[3]-b[1]))}
  get headAt(){const f=this.frame;return f.length>7?this.px(f[7],f[8]):this.at((this.k.head[0]+this.k.head[2])/2,(this.k.head[1]+this.k.head[3])/2)}
  // does a ray hit the drawing? returns distance and which part
  hit(o,d){const a=this.mesh.rotation.y,nx=Math.sin(a),nz=Math.cos(a),den=d.x*nx+d.z*nz;if(Math.abs(den)<1e-4)return null;const t=((this.x-o.x)*nx+(this.z-o.z)*nz)/den;if(t<.3)return null;
    const k=this.k,f=this.frame,s=this.A.s,b=this.A.box,px=o.x+d.x*t-this.x,pz=o.z+d.z*t-this.z,py=o.y+d.y*t-this.y,sx=(px*Math.cos(a)-pz*Math.sin(a)-this.lean*py)/this.m*this.flip+k.ax,sy=b[3]-py/this.m,Q=bank[this.art].masks[f[0]],near=.05/this.m*Math.max(1,t/12);if(!Q)return null;
    if(!k.rotor&&!k.shield&&!k.bug&&Math.abs(sx-(f[7]??k.ax))>250)return null;      // the blade and its light are not the body
    let ok=false;for(const[i,j]of[[0,0],[1,0],[-1,0],[0,1],[0,-1]]){const X=(sx+i*near)*s-f[5],Y=(sy+j*near)*s-f[6];if(X<0||Y<0||X>=f[3]||Y>=f[4])continue;if(Q.a[Math.floor((f[2]+Y)/M)*Q.w+Math.floor((f[1]+X)/M)]>110){ok=true;break}}
    if(!ok)return null;const u=(sx-b[0])/(b[2]-b[0]),v=(sy-b[1])/(b[3]-b[1]),in4=r=>r&&u>=r[0]&&v>=r[1]&&u<=r[2]&&v<=r[3],side=Math.abs(this.rel)>.95,front=this.an==='guard'||this.an==='rush'||this.an==='bash';
    const head=f.length>7?Math.abs(sx-f[7])<62&&Math.abs(sy-f[8])<72:in4(k.head);
    return{t,p:new T.Vector3(o.x+d.x*t,o.y+d.y*t,o.z+d.z*t),part:this.shield>0&&!side&&(front?sx>f[7]-20&&v<.9:in4(k.shield))?'shield':head?'head':'body'}}
  free(s){s.remove(this.mesh);this.mesh.material.dispose();this.sh?.material.dispose();this.gh?.material.dispose();this.au?.material.dispose();this.legs?.G.traverse(o=>o.geometry?.dispose())}
}
