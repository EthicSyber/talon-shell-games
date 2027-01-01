// Talon, drawn flat over the world from the cut-out clips. One base pose plus one action at a time.
export const SRC_W=1344, SRC_H=768, S=.66;      // clip size, and the scale the frames were stored at
let atlas,sheets=[];
export async function load(tick){
  atlas=await (await fetch('art/atlas.json')).json();
  await Promise.all(Array.from({length:atlas.sheets},(_,i)=>img(`art/s_${i}.webp`).then(m=>{sheets[i]=m;tick()})));
}
export const sheetCount=20;
export const img=src=>new Promise((ok,no)=>{const m=new Image();m.onload=()=>ok(m);m.onerror=no;m.src=src});
export const len=n=>atlas.anims[n].f.length;
export const view=n=>atlas.anims[n].v;

// which clips each action runs through, and how fast (frames a second)
export const ACTS={
  shot:{seq:['shot'],fps:22,skip:1},
  kick:{seq:['kick'],fps:22},
  reload:{seq:['reload'],fps:17},
  hack:{seq:['hack'],fps:15},
  nade:{seq:['nade','draw'],fps:24},
  block:{seq:['block'],fps:34,hold:true},
  shove:{seq:['shove','unblock'],fps:20},
  toFists:{seq:['-draw','-unfist'],fps:34},
  toGun:{seq:['unfist','draw'],fps:28},
  punchL:{seq:['punchL'],fps:28},
  punchR:{seq:['punchR'],fps:32},
  pickup:{seq:['pickup'],fps:15},
  reloadtp:{seq:['reloadtp'],fps:15},
  duck:{seq:['duck'],fps:26,hold:true},
  rise:{seq:['rise'],fps:24},
  push:{seq:['shove','unblock'],fps:24},
  shock:{seq:['shove','unblock'],fps:17},
  bolt:{seq:['shove','unblock'],fps:15},
  link:{seq:['hack'],fps:15},
  raise:{seq:['raise'],fps:40},
};
export function frameOf(act,t){           // -> [anim, index, finished]
  const a=ACTS[act];let k=Math.floor(t*a.fps)+(a.skip||0);
  for(const s of a.seq){const r=s[0]==='-',n=r?s.slice(1):s,L=len(n);if(k<L)return[n,r?L-1-k:k,false];k-=L}
  const s=a.seq[a.seq.length-1],r=s[0]==='-',n=r?s.slice(1):s;return[n,r?0:len(n)-1,true];
}
export const loop=(n,t,fps,ping)=>{const L=len(n);let k=Math.floor(t*fps);if(ping){const p=2*L-2;k%=p;return k<L?k:p-k}return k%L};
// draw one frame so that clip point (0,0) lands at x,y with the given scale
export function draw(g,name,i,x,y,k){
  const f=atlas.anims[name].f[i];if(!f)return;
  const [s,sx,sy,w,h,ox,oy]=f;g.drawImage(sheets[s],sx,sy,w,h,x+ox/S*k,y+oy/S*k,w/S*k,h/S*k);
}
