// Animated fire, smoke and explosions, painted live to match the burning bridge in the Mirror Match art:
// yellow-orange flames under thick dark smoke whose puffs are lit orange from below, with embers drifting off.
import * as T from './three.module.min.js';
const N=256,rnd=(a,b)=>a+Math.random()*(b-a);
// one tiling texture: red = round puffs for smoke, green = wispy noise for flames
export const tex=(()=>{const d=new Uint8Array(N*N*4);
  const cells=n=>{const p=[];for(let i=0;i<n*n;i++)p.push(Math.random(),Math.random(),rnd(.75,1.15));return(x,y)=>{x*=n;y*=n;const X=Math.floor(x),Y=Math.floor(y);let m=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const q=(((Y+j)%n+n)%n*n+((X+i)%n+n)%n)*3,a=X+i+p[q]-x,b=Y+j+p[q+1]-y,r=p[q+2],v=1-(a*a+b*b)/(r*r);if(v>m)m=v}return Math.sqrt(m)}};
  const val=n=>{const p=[...Array(n*n)].map(Math.random);return(x,y)=>{x*=n;y*=n;const X=Math.floor(x),Y=Math.floor(y);let a=x-X,b=y-Y;a=a*a*(3-2*a);b=b*b*(3-2*b);const g=(i,j)=>p[(Y+j)%n*n+(X+i)%n];return(g(0,0)*(1-a)+g(1,0)*a)*(1-b)+(g(0,1)*(1-a)+g(1,1)*a)*b}};
  const c=[cells(4),cells(9),cells(19)],v=[val(5),val(11),val(23),val(47)];
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N,w=y/N,i=(y*N+x)*4;d[i]=255*(c[0](u,w)*.58+c[1](u,w)*.28+c[2](u,w)*.14);d[i+1]=255*(v[0](u,w)*.5+v[1](u,w)*.27+v[2](u,w)*.15+v[3](u,w)*.08);d[i+3]=255}
  const t=new T.DataTexture(d,N,N);t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t})();
const vert='varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const head=`varying vec2 v;uniform sampler2D tx;uniform float t,seed,far;uniform vec3 hot;
float puff(vec2 p){return texture2D(tx,p).r;}float wisp(vec2 p){return texture2D(tx,p).g;}
vec3 flame(float h){vec3 c=mix(vec3(.50,.07,.01),vec3(.96,.33,.04),smoothstep(.0,.35,h));c=mix(c,vec3(1.,.66,.16),smoothstep(.35,.7,h));return mix(c,vec3(1.,.93,.62),smoothstep(.72,1.05,h));}
void put(vec3 c,float a){gl_FragColor=vec4(c*a,a);}`;
// column: u across -1..1, y 0..1 up. The fire is the low part, the smoke climbs and leans with the wind.
const column=head+`uniform float fire,lean;
void main(){vec2 p=vec2(v.x*2.-1.,v.y);float s=seed;
 float drift=lean*pow(p.y,1.3)+.07*sin(p.y*7.-t*.7+s)*p.y;float w=.17+.5*pow(p.y,.72);float x=(p.x-drift+lean*.5)/w;
 vec2 q=vec2((p.x-drift)*.5+s,p.y*1.5-t*.085);q+=(wisp(q*.7+t*.012)-.5)*.16;
 float a=puff(q),b=puff(q*2.1+vec2(.3,-t*.05)),h=smoothstep(.42,.94,a*.68+b*.32);
 float up=smoothstep(.42,.94,puff(q+vec2(.01,.035))*.68+puff((q+vec2(.01,.035))*2.1+vec2(.3,-t*.05))*.32);
 float d=(1.-x*x)*.8+(h-.5)*1.25;float sm=smoothstep(.12,.34,d)*smoothstep(.02,.16,p.y)*(1.-smoothstep(.5,1.,p.y+(.5-h)*.35));
 float under=clamp((up-h)*2.6+.3,0.,1.),top=clamp((h-up)*2.4+.4,0.,1.);
 float heat=exp(-p.y*3.6)*(.85+.15*sin(t*7.+s*9.)*sin(t*4.3+s));
 vec3 c=mix(vec3(.022,.026,.034),vec3(.15,.175,.205),top*h);
 c=mix(c,vec3(.15,.2,.25),far);
 c+=hot*vec3(1.,.36,.10)*heat*(.1+under*1.5);
 float al=sm*.94;
 vec2 f=vec2(p.x*1.15+s*3.,p.y*1.9-t*.62);f.x+=(wisp(vec2(p.x*.6+s,p.y*1.3-t*.4))-.5)*.5;
 float n=wisp(f)*.62+wisp(f*2.1+vec2(.4,-t*.35))*.38;
 float fx=p.x/(.44-.34*smoothstep(.0,fire*1.5,p.y));float body=1.-fx*fx*.85-p.y/fire*.95+(n-.5)*3.1;
 float fl=smoothstep(.10,.24,body)*smoothstep(.0,.025,p.y)*step(abs(p.x),.98);float ht=body*.62+.12-p.y/fire*.18;
 vec3 fc=flame(ht);c=mix(c,fc,fl);al=max(al,fl*(.72+.28*smoothstep(.1,.5,ht)));
 put(c,al*smoothstep(1.,.86,abs(p.x)));}`;
// burst: a fireball that swells, breaks up and turns into smoke. k runs 0..1 over its life.
const burst=head+`uniform float k,smoky,cold,red;
void main(){vec2 p=v*2.-1.;float r=length(p);vec2 q=p*.34+seed-vec2(0.,k*.16);float h=puff(q)*.66+puff(q*2.1+k*.1)*.34,up=puff(q+vec2(.006,.03))*.66+puff((q+vec2(.006,.03))*2.1+k*.1)*.34;
 float size=mix(.34,.86,1.-pow(1.-k,3.));float d=1.-r/size+(h-.55)*1.25-k*k*.55;float a=smoothstep(.04,.2,d)*(1.-smoothstep(.6,1.,k));
 float heat=clamp((1.-k*mix(2.3,4.6,smoky))*1.25+d*.55-.1+(h-.5)*.6,0.,1.2)*(1.-cold);float under=clamp((up-h)*3.4+.45,0.,1.);
 vec3 c=mix(vec3(.03,.035,.045),vec3(.13,.15,.18),h*(1.-under));c+=hot*vec3(1.,.34,.09)*under*max(0.,1.-k*1.7)*mix(.8,.42,cold);if(cold>.5)c*=.8;c=mix(c,hot*vec3(.75,.35,.3)*(.06+h*h*.6)*(1.-k*.6),red);
 vec3 f=flame(heat)*mix(1.,.62+.5*h,.85);f=mix(f,hot*(.12+heat*.85)+vec3(pow(heat,4.)*.3),step(min(hot.r,hot.g),.5));c=mix(c,f,smoothstep(.16,.42,heat));put(c,a*smoothstep(1.,.9,r));}`;
const ORANGE=new T.Color(1,1,1),quad=new T.PlaneGeometry(1,1),clock={value:0};
const make=(frag,u)=>new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,uniforms:{tx:{value:tex},t:clock,seed:{value:Math.random()*5},far:{value:0},hot:{value:ORANGE},...u}});
const columns=[];let bursts=[],S=null,emb=null;
export function init(scene){S=scene}
// everything that burns on one bridge lives in that bridge's own group, so it goes away with it
export function wipe(){columns.length=0;emb=null}
export const busy=()=>bursts.length;
export function column3(x,z,s,o={}){const m=new T.Mesh(quad,make(column,{fire:{value:o.fire??.3},lean:{value:o.lean??.34},far:{value:o.far??0}}));const H=(o.h??8.5)*s,W=(o.w??5.4)*s;m.scale.set(W,H,1);m.position.set(x,(o.y??0)+H/2,z);m.renderOrder=o.far?-5:0;(o.to||S).add(m);columns.push(m);return m}
export function embers(src,to=S){if(!src.length)return;const n=src.length*26,a=new Float32Array(n*3),c=new Float32Array(n*3),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(a,3));g.setAttribute('color',new T.BufferAttribute(c,3));
  const dot=document.createElement('canvas');dot.width=dot.height=32;const x=dot.getContext('2d'),r=x.createRadialGradient(16,16,0,16,16,16);r.addColorStop(0,'#fff');r.addColorStop(.35,'#ffd9a0');r.addColorStop(1,'#0000');x.fillStyle=r;x.fillRect(0,0,32,32);
  const p=new T.Points(g,new T.PointsMaterial({size:.15,map:new T.CanvasTexture(dot),vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}));p.frustumCulled=false;to.add(p);emb={src,a,c,g,d:[...Array(n)].map((_,i)=>({f:src[i%src.length],o:Math.random(),v:rnd(.16,.4),x:rnd(-1,1),w:rnd(1,4)}))}}
export function blast(p,size,o={}){const m=new T.Mesh(quad,make(burst,{k:{value:0},smoky:{value:o.smoky??0},cold:{value:o.cold?1:0},red:{value:o.red||0},hot:{value:o.color??ORANGE}}));m.position.copy(p);m.scale.setScalar(size*2);m.renderOrder=o.order??0;S.add(m);bursts.push({m,life:o.life??1.5,t:0,v:o.rise??.9,roll:rnd(-.3,.3)})}
export function clear(){bursts.forEach(b=>{S.remove(b.m);b.m.material.dispose()});bursts=[]}
export function update(dt,cam){clock.value=(clock.value+dt)%4000;
  for(const m of columns)m.rotation.y=Math.atan2(cam.x-m.position.x,cam.z-m.position.z);
  bursts=bursts.filter(b=>{b.t+=dt;if(b.t>=b.life){S.remove(b.m);b.m.material.dispose();return false}b.m.material.uniforms.k.value=b.t/b.life;b.m.position.y+=b.v*dt;b.m.rotation.set(0,Math.atan2(cam.x-b.m.position.x,cam.z-b.m.position.z),b.roll);return true});
  if(emb){const t=clock.value;emb.d.forEach((e,i)=>{const k=(t*e.v+e.o)%1,f=e.f;emb.a.set([f.x+e.x*.8*f.s+k*2.6*f.s+Math.sin(t*e.w+i)*.25,.4+k*6.5*f.s,f.z+.4+Math.cos(t*e.w*.8+i)*.4],i*3);const q=Math.sin(k*Math.PI)*(.6+.4*Math.sin(t*12+i));emb.c.set([q,q*(.62-.35*k),q*.16],i*3)});emb.g.attributes.position.needsUpdate=emb.g.attributes.color.needsUpdate=true}}
