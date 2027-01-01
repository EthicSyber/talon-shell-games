// Eight 3D spider legs that grow from the Dark Red Widow's back.
import * as T from './three.module.min.js';
const edge=new T.LineBasicMaterial({color:'#ff3a30',transparent:true,opacity:.55});
const seg=(len,a,b)=>{const g=new T.CylinderGeometry(b,a,len,6);g.translate(0,len/2,0);return g};
export function make(){const G=new T.Group(),m=new T.MeshLambertMaterial({color:'#22181d',emissive:'#120204'}),J=new T.MeshBasicMaterial({color:'#ff2a1c'}),legs=[];const add=(g,to,mt=m)=>{const a=new T.Mesh(g,mt);to.add(a);if(mt===m)a.add(new T.LineSegments(new T.EdgesGeometry(g,35),edge));return a};
  for(const s of[-1,1])for(let i=0;i<4;i++){const a=new T.Group();a.position.set(s*.08,1.5-i*.07,-.12-i*.02);G.add(a);add(seg(1.05,.05,.07),a);const k=new T.Group();k.position.y=1.05;a.add(k);add(new T.SphereGeometry(.085,8,6),k,J);add(seg(1.15,.07,.045),k);const f=new T.Group();f.position.y=1.15;k.add(f);add(new T.SphereGeometry(.055,8,6),f,J);add(seg(.95,.045,.004),f);legs.push({a,k,f,s,i})}
  return{G,update(t,hit,dead){for(const l of legs){const w=Math.sin(t*2.6+l.i*1.4+(l.s>0?1:0)),b=[.32,.72,1.12,1.5][l.i];l.a.rotation.set(-.15+hit*.5,0,-l.s*(b+w*.07-hit*.25+dead*1.1));l.k.rotation.z=-l.s*(.95+w*.1-hit*.7+dead*.6);l.f.rotation.z=-l.s*(.65+w*.14-hit*.45);l.k.rotation.x=hit*.7}}}}
