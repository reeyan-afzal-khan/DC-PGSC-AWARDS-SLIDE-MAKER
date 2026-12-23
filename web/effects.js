'use strict';
// Sound effects for the lucky draw. The page makes them itself, so there are no recordings to load or to license.
const DrawSounds=(()=>{
 let context=null,speaker,room,knock,pop,air,wheel=[],muted=false,loudness=1,resting=0;
 const hiss=()=>Math.random()*2-1,wave=turns=>Math.sin(2*Math.PI*turns);
 function record(seconds,sides,at){
  const buffer=context.createBuffer(sides,Math.ceil(seconds*context.sampleRate),context.sampleRate);
  for(let side=0;side<sides;side++){
   const samples=buffer.getChannelData(side);
   for(let i=0;i<samples.length;i++)samples[i]=at(i/context.sampleRate)
  }
  return buffer
 }
 // A browser only plays sound after a click or a key, so this waits for the first one.
 async function open(){
  clearTimeout(resting);
  if(!context){
   context=new AudioContext();
   speaker=new GainNode(context,{gain:muted?0:loudness});
   // Hold back the loudest moments, so that nothing crackles in a hall
   speaker.connect(new DynamicsCompressorNode(context,{threshold:-8,knee:4,ratio:12,attack:.002,release:.2})).connect(context.destination);
   room=new ConvolverNode(context,{buffer:record(2.6,2,t=>hiss()*Math.min(1,60*t)*Math.exp(-2.6*t))});
   room.connect(new GainNode(context,{gain:.4})).connect(speaker);
   // The pointer slips off a peg: a click, with wood behind it
   knock=record(.08,1,t=>Math.min(1,4000*t)*(.45*hiss()*Math.exp(-900*t)+.5*wave(1350*t)*Math.exp(-210*t)+.22*wave(2870*t)*Math.exp(-400*t)+.4*wave(320*t)*Math.exp(-85*t)));
   // A confetti cannon: a puff, and a thump that falls in pitch
   pop=record(.3,1,t=>Math.min(1,2500*t)*(.5*hiss()*Math.exp(-36*t)+.8*wave(55*t+2.2*(1-Math.exp(-32*t)))*Math.exp(-16*t)));
   air=record(2,1,hiss)
  }
  await context.resume()
 }
 // How far the clock of the sound card is ahead of the clock of the page, counted by what comes out
 // of the speakers. It jumps while the card starts, so wait until both keep step for a twentieth of a second.
 async function lead(){
  const asked=performance.now();
  for(let from=0,first=NaN;performance.now()-asked<1500;){
   const {contextTime,performanceTime}=context.getOutputTimestamp(),ahead=contextTime-performanceTime/1000;
   if(!(Math.abs(ahead-first)<.008)){first=ahead;from=contextTime}
   else if(contextTime-from>.05)return ahead;
   await new Promise(done=>setTimeout(done,10))
  }
  return context.currentTime-performance.now()/1000
 }
 function play(buffer,time,gain,{speed=1,pan=0,echo=0}={}){
  const source=new AudioBufferSourceNode(context,{buffer,playbackRate:speed}),level=new GainNode(context,{gain}),side=new StereoPannerNode(context,{pan});
  source.connect(level).connect(side).connect(speaker);
  if(echo)side.connect(new GainNode(context,{gain:echo})).connect(room);
  source.start(time);return source
 }

 // The wheel itself: a tick for each peg and the rush of air, both from its real motion
 async function spin({frames,ticks},began){
  await open();
  const start=await lead()+began/1000,now=context.currentTime,seconds=frames.at(-1).time,late=Math.max(0,now-start);
  for(const {time,rate} of ticks)if(start+time>now){
   // The last ticks are slow, a little louder and lower, and ring out in the room.
   const fast=Math.min(1,rate/40);
   wheel.push(play(knock,start+time,.55/(1+2.4*fast),{speed:.92+.14*fast+.04*hiss(),echo:.5*(1-Math.min(1,rate/8))}))
  }
  if(seconds-late<.1)return;
  const paces=frames.map(({angle},i)=>i?Math.abs(angle-frames[i-1].angle)/(frames[i].time-frames[i-1].time):0),top=Math.max(...paces);
  const curve=Float32Array.from({length:240},(_,i)=>paces[frames.findIndex(({time})=>time>=late+(seconds-late)*i/239-1e-9)]/top);
  const rush=new AudioBufferSourceNode(context,{buffer:air,loop:true}),band=new BiquadFilterNode(context,{type:'bandpass',Q:.7}),level=new GainNode(context,{gain:0});
  band.frequency.setValueCurveAtTime(curve.map(pace=>220+900*pace),start+late,seconds-late);
  level.gain.setValueCurveAtTime(curve.map(pace=>.13*pace**1.7),start+late,seconds-late);
  rush.connect(band).connect(level).connect(speaker);rush.start(start+late);rush.stop(start+seconds);wheel.push(rush)
 }

 // Notes by the number of their key, where 69 is the A at 440 Hz
 const pitch=key=>440*2**((key-69)/12);
 function horn(time,key,gain,seconds){
  const tone=new BiquadFilterNode(context,{type:'lowpass',Q:.8}),level=new GainNode(context,{gain:0});
  for(const detune of [-6,5]){
   const reed=new OscillatorNode(context,{type:'sawtooth',frequency:pitch(key),detune});
   reed.connect(tone);reed.start(time);reed.stop(time+seconds+2)
  }
  tone.frequency.setValueAtTime(500,time);tone.frequency.linearRampToValueAtTime(2800,time+.08);tone.frequency.setTargetAtTime(1000,time+.1,.4);
  level.gain.setValueAtTime(0,time);level.gain.linearRampToValueAtTime(gain,time+.025);
  level.gain.setTargetAtTime(gain*.55,time+.06,.3);level.gain.setTargetAtTime(0,time+seconds,Math.min(.3,.35*seconds));
  tone.connect(level).connect(speaker);level.connect(room)
 }
 function bell(time,key,gain,pan=0,long=1){
  const side=new StereoPannerNode(context,{pan});
  for(const [over,part,fade] of [[1,1,3.6],[2,.42,2],[3.01,.18,1],[4.23,.09,.4]]){
   const tone=new OscillatorNode(context,{frequency:pitch(key)*over}),level=new GainNode(context,{gain:0}),end=time+fade*long;
   level.gain.setValueAtTime(0,time);level.gain.linearRampToValueAtTime(gain*part,time+.004);level.gain.exponentialRampToValueAtTime(1e-4,end);
   tone.connect(level).connect(side);tone.start(time);tone.stop(end)
  }
  side.connect(speaker);side.connect(room)
 }
 // The winner: confetti cannons, a short fanfare, bells that climb with it and a glitter at the end
 async function win(fanfare=true){
  await open();
  // Nothing of the spin may follow the name, whatever happened to the clocks
  for(const sound of wheel.splice(0))sound.stop();
  if(!fanfare)return;
  const now=context.currentTime+.03,chord=now+.17;
  for(const [after,pan] of [[0,-.6],[.03,.6],[.36,-.6],[.4,.6]])play(pop,now+after,.4,{speed:.95+.08*hiss(),pan,echo:.3});
  for(const key of [57,64,69,73])horn(now,key,.05,.1);
  for(const key of [50,57,62,66,69,74])horn(chord,key,.055,1.3);
  [69,74,78,81,86,90].forEach((key,i)=>bell(chord+.065*i,key,.13,-.5+.2*i));
  for(let i=0;i<20;i++)bell(chord+.55+.09*i+.03*Math.random(),[86,90,93,98,102][Math.floor(5*Math.random())],.028*(1-i/24),1.4*Math.random()-.7,.35)
 }
 // Let go of the sound card when the stage is not on the projector, so that the computer can go to sleep.
 // Any spin is over by then.
 function rest(){
  clearTimeout(resting);
  resting=setTimeout(()=>{if(document.fullscreenElement!==$('drawStage'))context?.suspend()},15000)
 }
 const adjust=()=>context&&speaker.gain.setTargetAtTime(muted?0:loudness,context.currentTime,.015);
 function mute(value){muted=value;adjust()}
 function volume(value){loudness=value;adjust()}
 // A computer without sound still gets its draw.
 const quietly=task=>(...given)=>task(...given).catch(()=>{});
 return {open:quietly(open),spin:quietly(spin),win:quietly(win),rest,mute,volume}
})();
