// The picture on Talon's field laptop: first the code lock, then the view from the helicopter she has taken.
const C='#54e6ea',D='#8df3f4',R='#ff5a4c';
const frame=(g,W,H)=>{const b=Math.max(18,Math.min(W,H)*.045),f=b*1.9;g.fillStyle='#0b0e13';g.fillRect(0,0,W,b);g.fillRect(0,0,b,H);g.fillRect(W-b,0,b,H);g.fillRect(0,H-f,W,f);g.strokeStyle='#2e3844';g.lineWidth=3;g.strokeRect(b-1,b-1,W-2*b+2,H-b-f+2);g.fillStyle='#39d6da';g.beginPath();g.arc(W/2,b/2,2.6,0,7);g.fill();
  const n=16,kw=(W-2*b)/n;g.fillStyle='#1b222b';for(let i=0;i<n;i++)g.fillRect(b+i*kw+3,H-f+8,kw-6,f);return{x:b,y:b,w:W-2*b,h:H-b-f}};
const text=(g,t,x,y,s,c,a='center')=>{g.font=`700 ${s}px BC,sans-serif`;const m=(a==='center'?innerWidth*.84:innerWidth*.44)/g.measureText(t).width;if(m<1)g.font=`700 ${s*m}px BC,sans-serif`;g.textAlign=a;g.fillStyle=c;g.fillText(t,x,y)};
const spider=(g,x,y,s)=>{g.lineWidth=s*.07;g.lineCap='round';g.beginPath();for(const d of[-1,1])for(let i=0;i<4;i++){const u=[-.75,-.25,.3,.85][i];g.moveTo(x+d*s*.1,y+u*s*.16);g.lineTo(x+d*s*.5,y+u*s*.55-s*.1);g.lineTo(x+d*s*.72,y+u*s*.95+s*.1)}g.stroke();g.beginPath();g.ellipse(x,y+s*.24,s*.19,s*.27,0,0,7);g.ellipse(x,y-s*.14,s*.12,s*.14,0,0,7);g.fill()};
const rain=[];
export function crack(g,W,H,L,t){const b=frame(g,W,H);g.save();g.beginPath();g.rect(b.x,b.y,b.w,b.h);g.clip();g.fillStyle='#03141af2';g.fillRect(b.x,b.y,b.w,b.h);
  g.font='600 17px monospace';g.textAlign='left';const n=Math.ceil(b.w/22);for(let i=0;i<n;i++){const v=rain[i]??=60+Math.random()*120,o=(t*v+i*97)%(b.h+200);for(let j=0;j<9;j++){g.globalAlpha=.34*(1-j/9);g.fillStyle=C;g.fillText((i*7+j+Math.floor(t*6))%3?'0':'1',b.x+i*22,b.y+o-j*20)}}g.globalAlpha=1;
  const cx=W/2,cy=b.y+b.h*.3,s=Math.min(b.w,b.h)*.2;g.strokeStyle=g.fillStyle=C;spider(g,cx,cy,s);text(g,L.call?'Shadow Widow helicopter on the net':L.name,cx,b.y+b.h*.55,30,D);
  const bw=Math.min(560,b.w*.8),x=cx-bw/2,y=b.y+b.h*.64,h=34;g.fillStyle='#0a2c34';g.fillRect(x,y,bw,h);g.fillStyle=L.bad>0?'#6b2320':'#1f8f95';g.fillRect(x+bw*(L.at-L.wide/2),y,bw*L.wide,h);g.strokeStyle=C;g.lineWidth=2;g.strokeRect(x,y,bw,h);g.fillStyle=L.bad>0?R:'#fff';g.fillRect(x+bw*L.q-3,y-9,6,h+18);
  for(let i=0;i<3;i++){g.fillStyle=i<L.n?C:'#0a2c34';g.fillRect(cx-66+i*48,y+h+20,36,12)}
  text(g,'Press Space or click when the white line is on the teal',cx,y+h+62,22,'#e9f0f4');text(g,'E closes the laptop',cx,y+h+90,18,'#8fb7bd');g.restore()}
export function fly(g,W,H,L,t,hot){const b=frame(g,W,H);g.save();g.beginPath();g.rect(b.x,b.y,b.w,b.h);g.clip();g.fillStyle='#39d6da';g.globalAlpha=.07;g.fillRect(b.x,b.y,b.w,b.h);g.globalAlpha=.1;g.fillStyle='#001014';for(let y=b.y+(t*40%4);y<b.y+b.h;y+=4)g.fillRect(b.x,y,b.w,1.6);g.globalAlpha=1;
  const x=W/2,y=H/2,c=hot?R:C;g.strokeStyle=c;g.lineWidth=2.5;g.beginPath();for(const[a,d]of[[1,0],[-1,0],[0,1],[0,-1]]){g.moveTo(x+a*16,y+d*16);g.lineTo(x+a*46,y+d*46)}g.stroke();for(const[i,j]of[[1,1],[-1,1],[1,-1],[-1,-1]]){g.beginPath();g.moveTo(x+i*130,y+j*60);g.lineTo(x+i*130,y+j*90);g.lineTo(x+i*100,y+j*90);g.stroke()}
  g.globalAlpha=.8;for(let i=-6;i<7;i++){const q=(L.yaw*6%1)*40+i*40;g.fillStyle=C;g.fillRect(x+q-1,b.y+14,2,i%2?8:14)}g.globalAlpha=1;
  text(g,L.name+' is yours',b.x+18,b.y+52,22,D,'left');text(g,`${Math.ceil(L.left)} s`,b.x+b.w-18,b.y+96,34,L.left<4?R:D,'right');
  text(g,'Click: cannon',b.x+18,b.y+b.h-42,20,'#e9f0f4','left');text(g,L.mis>0?'Right button or Space: missile loading':'Right button or Space: missile',b.x+18,b.y+b.h-18,20,L.mis>0?'#8fb7bd':'#e9f0f4','left');text(g,'Q: crash it where you aim',b.x+b.w-18,b.y+b.h-42,20,'#ffd0c8','right');text(g,'E closes the laptop',b.x+b.w-18,b.y+b.h-18,18,'#8fb7bd','right');
  if(L.hurt>0){g.globalAlpha=L.hurt*.5;g.fillStyle='#d3120c';g.fillRect(b.x,b.y,b.w,b.h);g.globalAlpha=1;text(g,'Talon is under attack',x,b.y+b.h*.78,26,'#ffd0c8')}g.restore()}
export const spiderMark=spider;
