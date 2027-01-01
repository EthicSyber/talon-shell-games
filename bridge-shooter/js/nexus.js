// The bot nexus as a real 3D machine. Its surfaces are cut from the nexus picture and wrapped around solid shapes,
// so it keeps the drawn look but has depth when you move past it.
import * as T from './three.module.min.js';
import {KINDS} from './foes.js';
import {img} from './talon.js';
import {glow} from './bridge.js';
let pic,wrap,cap,base,pod,light,doors;
const RUN={pulse:[0,12,9],hurt:[12,10,14],hack:[22,15,9]},DX=4.35,DZ=1.3;      // frames of light in art/nexus_light.webp, and where the release pods stand
export async function load(tick){pic=await img('art/e_nexus.webp');const P=pic.width,Q=pic.height;
  const cut=(x0,y0,x1,y1,w,h,mirror)=>{const c=document.createElement('canvas');c.width=mirror?w*2:w;c.height=h;const g=c.getContext('2d');g.fillStyle='#0d0f13';g.fillRect(0,0,c.width,h);g.filter='brightness(1.5) contrast(1.08)';const d=()=>g.drawImage(pic,x0*P,y0*Q,(x1-x0)*P,(y1-y0)*Q,0,0,w,h);d();if(mirror){g.translate(w*2,0);g.scale(-1,1);d()}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.anisotropy=8;return t};
  wrap=cut(.345,.195,.655,.835,512,1024);cap=cut(.37,.06,.63,.175,512,256);base=cut(.24,.905,.76,.985,1024,192);pod=cut(.288,.196,.334,.25,128,256,true);tick();
  [light,doors]=await Promise.all(['nexus_light','nexus_pods'].map(async n=>{const m=await img(`art/${n}.webp`),t=new T.Texture(m);t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.anisotropy=4;t.needsUpdate=true;tick();return t}))}
const V=(x,y,z)=>new T.Vector3(x,y,z),clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t;
const RED=new T.Color('#ff2a1c'),TEAL=new T.Color('#54e6ea'),OFF=new T.Color('#10161c');
const R0=1.5,LOW=1.35,TOP=8.4,CORE=5;          // column radius, where it starts and ends, height of the hourglass
export class Nexus{
  constructor(x,z){Object.assign(this,{kind:'nexus',k:KINDS.nexus,x,z,y:0,hp:KINDS.nexus.hp,st:'core',t:0,age:0,ang:0,lean:0,run:0,flash:0,sway:0,gone:0,cool:2,dir:1,fall:0,shield:0,seed:0,phase:0,hot:0,h:10,w:6.4,dim:0,turn:0,kickT:9});
    this.u={uTint:{value:new T.Color()},uDim:{value:0},uMix:{value:0},uRot:{value:0}};
    const G=this.mesh=new T.Group();this.mats=[];this.reds=[];this.lines=[];
    const lam=(o)=>{const m=new T.MeshLambertMaterial(o);this.mats.push(m);return m},red=(o={})=>{const m=new T.MeshBasicMaterial({color:RED,...o});this.reds.push(m);return m};
    const edge=new T.LineBasicMaterial({color:'#e2483a',transparent:true,opacity:.75});this.lines.push(edge);
    const add=(g,m,p,to=G,ol=true)=>{const a=new T.Mesh(g,m);if(p)a.position.copy(p);to.add(a);if(ol)a.add(new T.LineSegments(new T.EdgesGeometry(g,32),edge));return a};
    const metal=lam({color:'#343841'}),dark=lam({color:'#1d2027'});
    // column: the painted front repeats three times around
    wrap.repeat.set(3,1);wrap.offset.x=0;const col=new T.CylinderGeometry(R0,R0,TOP-LOW,48,1,true,-Math.PI/3);add(col,lam({map:wrap,emissive:'#ffffff',emissiveMap:wrap,emissiveIntensity:.5}),V(0,(LOW+TOP)/2,0),G,false);
    cap.repeat.set(4,1);const capM=lam({map:cap,emissive:'#fff',emissiveMap:cap,emissiveIntensity:.45});
    this.ring=new T.Group();this.ring.position.y=TOP;G.add(this.ring);add(new T.CylinderGeometry(1.95,1.95,.5,32),metal,V(0,.1,0),this.ring);add(new T.CylinderGeometry(1.15,1.8,1.15,32,1,false),capM,V(0,.9,0),this.ring,false);add(new T.CylinderGeometry(.5,1.15,.25,16),dark,V(0,1.6,0),this.ring);
    for(let i=0;i<8;i++){const a=i*Math.PI/4,b=new T.Group();b.rotation.y=a;this.ring.add(b);const q=add(new T.BoxGeometry(.5,1.55,.34),metal,V(0,.72,1.62),b);q.rotation.x=-.42;add(new T.BoxGeometry(.24,.12,.06),red(),V(0,.16,1.97),b,false)}
    for(const s of[-1,1])add(new T.CylinderGeometry(.02,.07,1.7,6),dark,V(s*.75,1.9,-.3),this.ring);
    // base with feet
    base.repeat.set(2,1);add(new T.CylinderGeometry(1.95,2.5,.95,32),lam({map:base,emissive:'#fff',emissiveMap:base,emissiveIntensity:.4}),V(0,.5,0),G,false);add(new T.CylinderGeometry(1.85,1.95,.4,32),metal,V(0,1.18,0));
    for(let i=0;i<10;i++){const b=new T.Group();b.rotation.y=(i+.5)*Math.PI/5;G.add(b);const q=add(new T.BoxGeometry(.6,1.5,.5),metal,V(0,.72,2.45),b);q.rotation.x=-.55;add(new T.BoxGeometry(.85,.22,1),metal,V(0,.11,2.95),b)}
    // light from the clips running over the column: a slow pulse, a red surge when she hurts it, teal veins when it is hacked
    this.lu={map:{value:light},f:{value:0},k:{value:1},teal:{value:0}};add(new T.CylinderGeometry(R0+.03,R0+.03,TOP-LOW,48,1,true,-Math.PI/3),new T.ShaderMaterial({uniforms:this.lu,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;uniform sampler2D map;uniform float f,k,teal;void main(){vec2 c=vec2(mod(f,16.),floor(f/16.));vec2 q=vec2(clamp(fract(v.x*3.),.01,.99),clamp(1.-v.y,.004,.996));vec3 o=texture2D(map,(c+q)*vec2(.0625,1./3.)).rgb;o=mix(vec3(1.,.13,.08)*o.r*1.6,o*1.3,teal);gl_FragColor=vec4(o*k,1.);\n#include <colorspace_fragment>\n}'}),V(0,(LOW+TOP)/2,0),G,false);
    // two release pods beside it, playing the clips of the hatch opening: a Blade RAT on the left, a Heavy on the right
    this.pf=[0,0];this.po=[0,0];this.hatch=[-1,1].map((s,i)=>{const b=new T.Group();b.position.set(s*DX,0,DZ);b.rotation.y=-s*.28;this.still??=new T.Group();this.still.add(b);const t=doors.clone();t.repeat.set(1/6,.25);t.needsUpdate=true;
      add(new T.BoxGeometry(2.5,2.7,1.1),dark,V(0,1.5,-.62),b);add(new T.BoxGeometry(2.8,.28,1.5),metal,V(0,2.95,-.5),b);add(new T.BoxGeometry(2.8,.2,1.7),metal,V(0,.1,-.4),b);for(const q of[-1,1]){add(new T.BoxGeometry(.2,2.8,1.3),metal,V(q*1.3,1.5,-.5),b);add(new T.BoxGeometry(.06,2.3,.05),red(),V(q*1.3,1.5,.17),b,false)}
      const g=new T.PlaneGeometry(2.42,2.52),uv=g.attributes.uv;for(let j=0;j<uv.count;j++)uv.setY(j,1-uv.getY(j));const m=new T.MeshBasicMaterial({map:t});add(g,m,V(0,1.47,-.05),b,false);return{t,m,i}});G.add(this.still);
    // stacks of glass pods with the sleeping RATs inside
    this.pods=[];for(const a of[-125,-83,-48,48,83,125,180]){const b=new T.Group();b.rotation.y=a*Math.PI/180;G.add(b);add(new T.BoxGeometry(.2,TOP-LOW,.3),dark,V(0,(LOW+TOP)/2,R0+.05),b);
      for(let j=0;j<8;j++){const y=LOW+.52+j*.86,m=new T.MeshBasicMaterial({map:pod,color:'#ffffff',transparent:true,opacity:.96});const p=add(new T.CylinderGeometry(.29,.29,.62,16,1,true),m,V(0,y,R0+.32),b,false);this.pods.push({p,m,a,j,f:0});add(new T.CylinderGeometry(.34,.34,.13,12),metal,V(0,y+.37,R0+.32),b)}}
    // cables looping off the column
    for(let i=0;i<12;i++){const a=i*.55+.9,y=2+i%5*1.25,p=(r,h,d)=>V(Math.sin(a+d)*r,h,Math.cos(a+d)*r);if(Math.cos(a)>.75)continue;add(new T.TubeGeometry(new T.CatmullRomCurve3([p(R0,y+1.2,0),p(R0+.65,y+.8,.08),p(R0+.75,y+.1,.16),p(R0,y-.3,.22)]),12,.055,6),dark,null,G,false)}
    // the hourglass: real glass with falling light, in a deep frame
    const C=this.core=new T.Group();C.position.set(0,CORE,R0+.2);G.add(C);
    for(const s of[-1,1]){add(new T.BoxGeometry(1.75,.34,.95),metal,V(0,s*1.32,.05),C);add(new T.BoxGeometry(1.15,.2,1.05),dark,V(0,s*1.1,.1),C);const w=add(new T.BoxGeometry(.3,2.4,.5),metal,V(s*.98,0,-.02),C);w.rotation.z=0;add(new T.BoxGeometry(.1,1.5,.1),red(),V(s*.98,0,.28),C,false)}
    add(new T.PlaneGeometry(1.7,2.4),new T.MeshBasicMaterial({color:'#1a0403'}),V(0,0,-.16),C,false);
    const prof=[[.58,-1],[.6,-.82],[.5,-.52],[.24,-.2],[.1,0],[.24,.2],[.5,.52],[.6,.82],[.58,1]].map(p=>new T.Vector2(...p));
    this.glass=add(new T.LatheGeometry(new T.SplineCurve(prof).getPoints(40),28),red({transparent:true,opacity:.42,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false}),V(0,0,.25),C,false);
    this.inner=add(new T.LatheGeometry(prof.map(p=>new T.Vector2(p.x*.55,p.y*.92)),20),red({transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false}),V(0,0,.25),C,false);
    const n=90,sp=this.sandP=new Float32Array(n*3),sg=this.sandG=new T.BufferGeometry();sg.setAttribute('position',new T.BufferAttribute(sp,3));this.sand=new T.Points(sg,new T.PointsMaterial({color:'#ffd9c8',size:.055,transparent:true,opacity:.95,blending:T.AdditiveBlending,depthWrite:false}));this.sand.position.z=.25;this.sand.frustumCulled=false;C.add(this.sand);
    this.halo=new T.Sprite(new T.SpriteMaterial({map:glow,color:RED,transparent:true,opacity:.5,blending:T.AdditiveBlending,depthWrite:false,fog:false}));this.halo.scale.set(5,6,1);this.halo.position.z=.6;C.add(this.halo);this.reds.push(this.halo.material);
    this.light=new T.PointLight('#ff3020',36,24,1.6);this.light.position.set(0,CORE,4.6);G.add(this.light);this.under=new T.PointLight('#ff3020',22,14,1.7);this.under.position.set(0,1.2,4.2);G.add(this.under);
    // rings of light climbing the column
    this.rings=[0,1,2].map(i=>{const m=red({transparent:true,opacity:.8,blending:T.AdditiveBlending,depthWrite:false});const r=add(new T.TorusGeometry(R0+.06,.035,6,48),m,V(0,0,0),G,false);r.rotation.x=Math.PI/2;r.m=m;return r});
    // eight jointed legs
    const seg=(len,a,b)=>{const g=new T.CylinderGeometry(b,a,len,6);g.translate(0,len/2,0);return g};this.legs=[];
    for(const s of[-1,1])for(let i=0;i<4;i++){const hip=new T.Group();hip.position.set(0,[6.5,5.55,4.2,3.3][i],0);hip.rotation.y=s*(1.02+[.5,.05,.5,.0][i]);G.add(hip);const a=new T.Group();a.position.z=R0+.2;hip.add(a);
      add(new T.IcosahedronGeometry(.3,1),metal,null,a,false);const A=add(seg(1.9,.2,.27),metal,null,a),k=new T.Group();k.position.y=1.9;a.add(k);add(new T.CylinderGeometry(.31,.31,.3,12).rotateZ(Math.PI/2),metal,null,k);add(new T.SphereGeometry(.13,10,8),red(),V(s*.19,0,0),k,false);
      add(new T.ConeGeometry(.16,.75,5).translate(0,.3,0),metal,V(0,.12,0),k);add(seg(2,.26,.17),metal,null,k).rotation.x=0;const f=new T.Group();f.position.y=2;k.add(f);add(new T.CylinderGeometry(.21,.21,.24,10).rotateZ(Math.PI/2),metal,null,f);add(seg(2.1,.17,.015),metal,null,f);this.legs.push({hip,a,k,f,s,i,y0:hip.rotation.y})}
    // the shield: a dome of hexagons that ripples where it is hit
    this.sh=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{t:{value:0},k:{value:0},hit:{value:V(0,5,6)},ht:{value:9}},
      vertexShader:'varying vec3 p,n,e;void main(){p=position;vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-m.xyz;gl_Position=projectionMatrix*m;}',
      fragmentShader:`varying vec3 p,n,e;uniform float t,k,ht;uniform vec3 hit;
float hex(vec2 q){q=abs(q);return max(dot(q,vec2(.5,.866)),q.x);}
void main(){vec2 u=vec2(atan(p.x,p.z)*4.6,p.y*.9);vec2 r=vec2(1.,1.732),h=r*.5,a=mod(u,r)-h,b=mod(u-h,r)-h,c=dot(a,a)<dot(b,b)?a:b;float l=smoothstep(.40,.49,hex(c));
 float f=pow(1.-abs(dot(normalize(n),normalize(e))),1.7),w=.5+.5*sin(p.y*2.2-t*3.),d=distance(p,hit),rp=exp(-ht*3.)*smoothstep(1.1,0.,abs(d-ht*9.));
 float v=(f*.5+l*(.1+.28*w)+.02+rp*1.3)*k;vec3 o=mix(vec3(1.,.10,.06),vec3(1.,.6,.45),rp+f*.25);gl_FragColor=vec4(o*v,1.);}`});
    this.up=false;this.shk=0;this.dome=new T.Mesh(new T.SphereGeometry(6.4,48,32),this.sh);this.dome.position.y=4.2;G.add(this.dome);
    G.traverse(o=>o.frustumCulled=false);this.sync()}
  ripple(p){this.sh.uniforms.hit.value.copy(this.dome.worldToLocal(p.clone()));this.sh.uniforms.ht.value=0}
  get alive(){return this.st!=='dead'&&this.st!=='hacked'}
  // open one release pod; returns the spot in front of it
  release(i){this.po[i]=2.2;const s=i?1:-1;return{x:this.x+s*(DX-.35),z:this.z+DZ+1.5}}
  wake(){const l=this.pods.filter(p=>p.f<=0&&Math.abs(p.a)<90);const p=l[Math.random()*l.length|0];if(p)p.f=1}
  sync(){const t=this.age,G=this.mesh,dead=this.st==='dead',d=dead?clamp(this.t/2.2,0,1):0,hk=dead||this.hk;
    this.dim+=((hk?1:0)-this.dim)*.1;this.turn=mix(Math.sin(t*.42)*.5,0,d);G.position.set(this.x+(this.flash>.1?Math.sin(t*90)*.03:0),-this.gone*11,this.z);G.rotation.y=this.turn;G.updateMatrixWorld();
    const out=dead?clamp((this.t-1.2)/1.2,0,1):0,c=RED.clone().lerp(TEAL,this.dim).lerp(OFF,out),beat=.72+.28*Math.pow(Math.max(0,Math.sin(t*3)),3)+this.flash*.6;
    for(const m of this.reds)m.color.copy(c);for(const l of this.lines)l.color.copy(c).multiplyScalar(.85);this.light.color.copy(c);this.under.color.copy(c);this.light.intensity=36*beat*(1-out);this.under.intensity=22*beat*(1-out);this.halo.material.opacity=.5*beat*(1-out);this.halo.scale.set(5*beat,6*beat,1);
    this.shk+=((this.up&&!dead?1:0)-this.shk)*.08;const su=this.sh.uniforms;su.t.value=t;su.ht.value+=1/60;su.k.value=this.shk*(this.up?1:Math.random());this.dome.visible=this.shk>.02;if(this.jam>0)G.position.x+=Math.sin(t*70)*.06;
    this.ring.rotation.y=t*.35*(1-out);this.glass.rotation.y=t*.5;this.inner.scale.set(beat,1,beat);
    for(let i=0;i<90;i++){const q=(t*.5+i/90)%1,y=.9-q*1.8,r=(.1+Math.pow(Math.abs(y),.8)*.42)*((i*37%90)/90),a=i*2.4+t;this.sandP.set([Math.cos(a)*r,y,Math.sin(a)*r],i*3)}this.sandG.attributes.position.needsUpdate=true;this.sand.material.opacity=.95*(1-out);
    this.rings.forEach((r,i)=>{const q=(t*.22+i/3)%1;r.position.y=LOW+q*(TOP-LOW);r.m.opacity=Math.sin(q*Math.PI)*.8*(1-out)});
    for(const p of this.pods){p.f=Math.max(0,p.f-.012);const b=(.55+.3*Math.sin(t*2.2-p.j*.7)+p.f*2)*(1-out*.85);p.m.color.setRGB(b*mix(1,.35,this.dim),b*mix(1,1.3,this.dim),b*mix(1,1.5,this.dim))}
    this.still.rotation.y=-this.turn;this.hatch.forEach((h,i)=>{const o=this.po[i]=Math.max(0,this.po[i]-1/60),n=this.pf[i]=clamp(this.pf[i]+(o>0?.34:-.22),0,11.99),c=Math.floor(n);h.t.offset.set(c%6/6,(i*2+Math.floor(c/6))*.25);const b=(.55+.45*Math.min(1,n)+.1*Math.sin(t*3+i*2))*(1-out*.9);h.m.color.setRGB(b*mix(1,.3,this.dim),b,b*mix(1,1.2,this.dim))});
    {const w=hk||this.jam>0&&this.dis?'hack':this.flash>.05||this.jam>0?'hurt':'pulse',[a,n,fps]=RUN[w],u=this.lu;u.f.value=a+Math.floor(t*fps)%n;u.teal.value=w==='hack'?1:0;u.k.value=(w==='pulse'?.9:1)*(1-out)}
    const att=Math.max(0,1-this.kickT/.9);
    for(const l of this.legs){const w=Math.sin(t*1.5+l.i*1.3+(l.s>0?.8:0)),lo=l.i>1,jm=this.jam>0?Math.sin(t*31+l.i*9)*.3:0;l.hip.rotation.y=l.y0+w*.07-l.s*att*.35;l.a.rotation.x=mix((lo?1.02:.9)+w*.07-att*.35,2.25,d);l.k.rotation.x=mix((lo?1.02:1.1)+Math.sin(t*1.9+l.i)*.1-att*.5,.5,d);l.f.rotation.x=mix(.62+w*.13+att*.3+jm,.2,d)}}
  at(u,v){const a=this.turn,x=(u-.5)*this.w,z=1.9;return V(this.x+Math.cos(a)*x+Math.sin(a)*z,(1-v)*10-this.gone*11,this.z-Math.sin(a)*x+Math.cos(a)*z)}
  hit(o,d){if(this.up){const b=V(this.x,4.2,this.z).sub(o),m=b.dot(d),q=b.lengthSq()-m*m;if(m>0&&q<41){const t=m-Math.sqrt(41-q);if(t>0)return{t,p:o.clone().addScaledVector(d,t),part:'dome'}}}
    const c=this.core.localToWorld(V(0,0,.25)),t=c.clone().sub(o).dot(d),p=o.clone().addScaledVector(d,t),e=p.clone().sub(c);if(t>0&&Math.abs(e.y)<1.25&&Math.hypot(e.x,e.z)<.95)return{t,p,part:'head'};
    const x=o.x-this.x,z=o.z-this.z,A=d.x*d.x+d.z*d.z,B=x*d.x+z*d.z,Q=B*B-A*(x*x+z*z-3.4);if(Q<0)return null;const s=(-B-Math.sqrt(Q))/A,y=o.y+d.y*s;return s>0&&y>0&&y<10?{t:s,p:o.clone().addScaledVector(d,s),part:'body'}:null}
  free(s){s.remove(this.mesh);this.mesh.traverse(o=>{o.geometry?.dispose();if(o.material)o.material.dispose()})}
}
