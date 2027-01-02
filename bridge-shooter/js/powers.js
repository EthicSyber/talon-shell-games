// What Talon's powers look like: the green kinetic wave, the magenta and blue pulse, the hex bolt and the portal to the next level.
// All of it is made of real digits: one small picture holds 0 to F and a shader scatters them over moving shapes.
import * as T from './three.module.min.js';
const PI=Math.PI,rnd=(a,b)=>a+Math.random()*(b-a);
const glyphs=(()=>{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.fillStyle='#fff';g.font='700 104px monospace';g.textAlign='center';g.textBaseline='middle';for(let i=0;i<16;i++)g.fillText(i.toString(16).toUpperCase(),(i%4+.5)*128,((i>>2)+.53)*128);const t=new T.CanvasTexture(c);t.flipY=false;t.anisotropy=4;return t})();
const VS='varying vec2 v;varying vec3 w;void main(){v=uv;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const HEAD=`varying vec2 v;varying vec3 w;uniform sampler2D tx;uniform float t,k,seed;uniform vec3 a,b;uniform vec2 grid;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,17.7))+seed)*4375.5);}
// one digit per cell. n: how many different ones (2 is binary, 16 is hexadecimal)
float dig(vec2 p,float n,float keep){vec2 i=floor(p),f=fract(p);float r=h(i+floor(t*(4.+6.*h(i+3.))));if(h(i+7.)>keep)return 0.;float c=floor(r*n);vec2 o=vec2(mod(c,4.),floor(c/4.));f=vec2(f.x*.7+.15,1.-f.y);return texture2D(tx,(o+f)/4.).a;}`;
// a wall of green digits, brightest at its front edge
const WALL=HEAD+`void main(){vec2 p=v*grid;p.y-=t*2.;float d=dig(p,2.,.86),d2=dig(p*2.+9.,2.,.5)*.45,edge=smoothstep(0.,.10,v.y)*smoothstep(1.,.55,v.y)*smoothstep(0.,.12,v.x)*smoothstep(1.,.88,v.x),rim=exp(-abs(v.y-.5)*9.);
 vec3 c=mix(a,b,rim)*(d*1.5+d2)+a*(.16+.5*rim);gl_FragColor=vec4(c*edge*(1.-k*k),1.);}`;
// the pulse: a dome and a belt in which each digit is either magenta or blue
const PULSE=HEAD+`void main(){vec2 p=v*grid;p.x+=t*1.2;float d=dig(p,2.,.8),q=step(.5,h(floor(p)+2.)),band=smoothstep(0.,.06,v.y)*smoothstep(1.,.5,v.y),s=.5+.5*sin(v.x*18.8+t*9.);
 vec3 c=mix(a,b,q)*d*1.7+mix(a,b,s)*(.10+.34*exp(-v.y*7.));gl_FragColor=vec4(c*band*(1.-k*k),1.);}`;
// the portal: digits falling inwards along a spiral, in a diamond like Talon's symbol
const GATE=HEAD+`void main(){vec2 p=v*2.-1.;float m=abs(p.x)+abs(p.y);if(m>1.)discard;float r=length(p)+.02,g=atan(p.y,p.x)/6.2832;vec2 q=vec2(fract(g+.35*log(r)+t*.05)*24.,log(r)*6.5+t*2.3);float d=dig(q,2.,.75);
 float rim=smoothstep(.80,.97,m)*smoothstep(1.,.985,m),core=exp(-r*3.4);vec3 c=mix(a,b,core)*(d*1.2*smoothstep(1.,.3,m)+.14)+b*core*(1.1+.25*sin(t*5.))+a*rim*2.2;gl_FragColor=vec4(c*k,1.);}`;
const mat=(f,a,b,gx,gy)=>new T.ShaderMaterial({vertexShader:VS,fragmentShader:f,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{tx:{value:glyphs},t:{value:0},k:{value:0},seed:{value:rnd(0,9)},a:{value:new T.Color(a)},b:{value:new T.Color(b)},grid:{value:new T.Vector2(gx,gy)}}});
let S=null,live=[];export const init=s=>{S=s};
export function clear(){for(const e of live)S.remove(e.m),e.m.material.dispose();live=[]}
const add=(geo,m,p,life,f)=>{const o=new T.Mesh(geo,m);o.position.copy(p);o.frustumCulled=false;o.renderOrder=3;S.add(o);live.push({m:o,t:0,life,f});f(o,0);return o};
export function update(dt){live=live.filter(e=>{e.t+=dt;const k=e.t/e.life;if(k>=1){S.remove(e.m);e.m.material.dispose();return false}const u=e.m.material.uniforms;u.t.value=e.t;u.k.value=k;e.f(e.m,k);return true})}
const arcs={};const arc=w=>arcs[w]??=new T.CylinderGeometry(1,1,1,40,1,true,-w/2,w);
const belt=new T.CylinderGeometry(1,1,1,64,1,true),dome=new T.SphereGeometry(1,48,20,0,PI*2,0,PI/2);
// her palm throws it: a curved wall of green ones and zeros that runs down the road
export function kinetic(p,yaw,reach,wide){for(const[i,h]of[[0,2.9],[1,2.3],[2,1.7]])add(arc(wide),mat(WALL,i?'#0fae52':'#22ff7c','#d6ffe4',Math.round(wide*22),7),p,.62+i*.05,(o,k)=>{const r=.7+(reach-.7-i*.8)*(1-(1-k)**1.7);o.scale.set(Math.max(.5,r),h*(.55+.6*k),Math.max(.5,r));o.rotation.y=yaw;o.position.y=p.y+h*.12})}
// the pulse runs out from her in every direction
export function pulse(p,r){add(dome,mat(PULSE,'#ff2fc6','#2f74ff',64,20),p,.8,(o,k)=>{const q=.8+(r-.8)*(1-(1-k)**2);o.scale.set(q,q*.55,q)});for(let i=0;i<3;i++)add(belt,mat(PULSE,i%2?'#2f74ff':'#ff2fc6',i%2?'#8fc0ff':'#ff9be6',90-i*20,5),p,.68+i*.09,(o,k)=>{const q=.6+(r-.6-i*.9)*(1-(1-k)**2);o.scale.set(Math.max(.4,q),1.7-i*.35,Math.max(.4,q));o.position.y=p.y+.8-i*.1;o.rotation.y=k*(i%2?-1:1)})}
// one glowing character, 0 to F, as its own little picture
const chars=[...Array(16)].map((_,i)=>{const t=glyphs.clone();t.flipY=false;t.repeat.set(.25,-.25);t.offset.set((i%4)/4,((i>>2)+1)/4);t.needsUpdate=true;return t});
export const glyph=(hex=true)=>chars[Math.random()*(hex?16:2)|0];
// the portal at the end of a level
const plane=new T.PlaneGeometry(1,1);
export function portal(){const m=new T.Mesh(plane,mat(GATE,'#54e6ea','#f2ffff',1,1));m.scale.set(4.6,5.6,1);m.position.y=2.9;m.visible=false;m.renderOrder=2;return m}
