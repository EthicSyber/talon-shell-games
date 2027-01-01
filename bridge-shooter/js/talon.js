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
  // her open hand: the end of the grenade throw, when the hand is empty and reaching out
  push:{list:[40,38,36,36,36,36,36,36,37,38,39,40].map(i=>['nade',i]),fps:22,palm:true},
  shock:{list:[40,38,37,36,36,36,36,36,36,37,38,39,40].map(i=>['nade',i]),fps:18,palm:true},
  bolt:{list:[39,37,36,36,36,36,36,36,36,37,38,40].map(i=>['nade',i]),fps:20,palm:true},
  lift:{list:[40,39,38,37,36].map(i=>['nade',i]),fps:22,hold:true,palm:true},
  toss:{list:[37,36,36,36,36,37,38,39,40].map(i=>['nade',i]),fps:22,palm:true},
  // the armpad comes up once and stays up, moving only a little, until she lets go; then it goes down
  link:{list:[1,3,5,7,8,9,10,11,12,13,14].map(i=>['hack',i]),fps:22,hold:true,stay:[14,15,16,15,14,13,12,13]},
  unlink:{list:[17,18,19,20,21,22,23,24,25].map(i=>['hack',i]),fps:26},
  raise:{seq:['raise'],fps:40},
};
export function frameOf(act,t){           // -> [anim, index, finished]
  const a=ACTS[act];if(a.list){const n=a.list.length,j=Math.floor(t*a.fps);if(j<n)return[...a.list[j],false];if(a.stay)return['hack',a.stay[Math.floor((t-n/a.fps)*5)%a.stay.length],true];return[...a.list[n-1],true]}
  let k=Math.floor(t*a.fps)+(a.skip||0);
  for(const s of a.seq){const r=s[0]==='-',n=r?s.slice(1):s,L=len(n);if(k<L)return[n,r?L-1-k:k,false];k-=L}
  const s=a.seq[a.seq.length-1],r=s[0]==='-',n=r?s.slice(1):s;return[n,r?0:len(n)-1,true];
}
export const loop=(n,t,fps,ping)=>{const L=len(n);let k=Math.floor(t*fps);if(ping){const p=2*L-2;k%=p;return k<L?k:p-k}return k%L};
// draw one frame so that clip point (0,0) lands at x,y with the given scale
export function draw(g,name,i,x,y,k){
  const f=atlas.anims[name].f[i];if(!f)return;
  const [s,sx,sy,w,h,ox,oy]=f;g.drawImage(sheets[s],sx,sy,w,h,x+ox/S*k,y+oy/S*k,w/S*k,h/S*k);
}
