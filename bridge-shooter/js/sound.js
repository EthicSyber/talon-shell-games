const rnd=(a,b)=>a+Math.random()*(b-a);
let c,out,on=true,nb;
export function wake(){try{c??=new AudioContext();c.resume();if(!out){out=c.createGain();out.gain.value=.35;out.connect(c.destination);
  nb=c.createBuffer(1,c.sampleRate,c.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const r=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();r.buffer=nb;r.loop=true;f.type='lowpass';f.frequency.value=900;g.gain.value=.09;r.connect(f).connect(g).connect(out);r.start()}}catch{}}
export const mute=v=>{on=v;if(out)out.gain.value=v?.35:0};
function tone(a,b,t,v=.3,type='square',at=0){if(!c||!on)return;const o=c.createOscillator(),g=c.createGain(),n=c.currentTime+at;o.type=type;o.frequency.setValueAtTime(a,n);o.frequency.exponentialRampToValueAtTime(Math.max(20,b),n+t);g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+t);o.connect(g).connect(out);o.start(n);o.stop(n+t)}
function noise(fr,t,v=.4,at=0,type='lowpass'){if(!c||!on)return;const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),n=c.currentTime+at;s.buffer=nb;s.loop=true;f.type=type;f.frequency.setValueAtTime(fr,n);f.frequency.exponentialRampToValueAtTime(Math.max(60,fr*.2),n+t);g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+t);s.connect(f).connect(g).connect(out);s.start(n,Math.random()*.5);s.stop(n+t)}
export const S={
  shot(){tone(900,140,.12,.22);noise(3200,.1,.35)},big(){tone(500,50,.45,.35,'sawtooth');noise(2400,.4,.6)},
  empty(){tone(300,200,.04,.15)},mag(){noise(2500,.05,.3,0,'bandpass');noise(1800,.06,.3,.9,'bandpass');noise(3000,.05,.35,1.35,'bandpass')},
  hit(){tone(1300,700,.05,.15,'triangle')},clang(){tone(1900,1200,.16,.16,'triangle');noise(5000,.07,.2)},down(){tone(300,40,.4,.2,'sawtooth')},
  hack(){[520,780,1040,1560].forEach((f,i)=>tone(f,f*1.02,.1,.12,'square',.25+i*.09))},boom(){noise(900,.9,1);tone(120,28,.7,.6,'sine')},
  tick(p){tone(500+900*p,540+900*p,.05,.08)},charge(){tone(120,900,.6,.14,'sawtooth')},push(){noise(600,.45,.9);tone(200,50,.4,.4,'sine')},zap(){for(let i=0;i<5;i++){noise(6000,.05,.4,i*.06,'highpass');tone(rnd(900,2400),200,.05,.14,'sawtooth',i*.06)}},land(){noise(400,.12,.5)},
  lift(){tone(140,420,.5,.2,'sine');tone(210,640,.5,.1,'triangle',.05)},toss(){noise(900,.35,.8);tone(420,70,.3,.35,'sine')},glass(){[1480,1180,880,1760].forEach((f,i)=>tone(f,f*.5,.22,.09,'sine',i*.05));noise(4000,.3,.18,0,'highpass')},skitter(){for(let i=0;i<5;i++)noise(4200,.03,.22,i*.05,'bandpass')},pick(){[660,880,1320].forEach((f,i)=>tone(f,f*1.01,.12,.13,'triangle',i*.06))},gun(){tone(420,120,.07,.2,'sawtooth');noise(2200,.06,.3)},ok(){tone(880,1320,.12,.16)},bad(){tone(200,120,.2,.2)},
  smoke(){noise(500,.9,.45)},warp(){tone(90,1400,.35,.12,'sawtooth');noise(5000,.2,.25,.25,'highpass')},
  hurt(){noise(700,.2,.6);tone(180,70,.2,.3)},swing(){noise(1800,.18,.3,0,'bandpass')},warn(){tone(660,660,.07,.1);tone(660,660,.07,.1,'square',.12)},foe(){tone(260,120,.2,.16,'sawtooth')},punch(){noise(1200,.1,.5)},clear(){[392,523,659,784].forEach((f,i)=>tone(f,f,.22,.13,'triangle',i*.1))}
};
