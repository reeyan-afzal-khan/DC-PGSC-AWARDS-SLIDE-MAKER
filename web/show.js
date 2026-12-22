'use strict';
// The live show: playback, full screen, keyboard control and recording.
const $=id=>document.getElementById(id),stage=$('stage'),g=stage.getContext('2d',{alpha:false});
let chapter='';                          // '', 'opening' or 'closing'. Empty means the selected award
let reel=null,index=0,local=0,spun=0;    // Slides of this chapter, the current one, the seconds spent on it and on the one before
let running=false,held=false,preview=false,allPlaying=false,recording=false,dark=false;
let origin=0,frame=0,previous=null,recorder=null,awake=null;

// Slides with their start time and length. A slide with a set time moves on by itself.
function timeline(){
 const award=model.awards[active]||makeAward({id:'none',title:model.event||'Your awards'});
 let list=chapter?[titleSlide(chapter)]:slidesFor(award),start=0;
 if(!list.length)list=[{kind:'group',award,people:[],winner:null}];
 return list.map((slide,i)=>{
  // A recording has no presenter, so it gives the audience time to read.
  const {rest}=sceneOf(slide),stays=stayOf(slide)||(recording?slide.kind==='group'?rest/rate()+4:15:0);
  Object.assign(slide,{index:i,start,length:stays||(rest+.3)/rate(),auto:stays>0,track:trackOf(slide)});start+=slide.length;
  return slide
 })
}
const reelSlides=()=>reel??=timeline();
const current=()=>reelSlides()[index]||reelSlides()[0];
const totalTime=()=>{const last=reelSlides().at(-1);return last.start+last.length};
const chapters=()=>[...model.opening?['opening']:[],...model.awards.filter(isReady).map(award=>award.id),...model.closing?['closing']:[]];
const here=()=>chapter||model.awards[active]?.id;
const nextChapter=()=>chapters()[chapters().indexOf(here())+1];
// With a set time, a slide moves on by itself. The last one of an award waits, unless every award is playing.
const movesOn=slide=>slide.auto&&(recording||slide.index<reelSlides().length-1||allPlaying&&!!nextChapter());
const snapshot=()=>canvasOf(stage.width,stage.height,c=>c.drawImage(stage,0,0));

function draw(){
 g.setTransform(stage.width/1280,0,0,stage.height/720,0,0);
 if(!artwork.sky){g.fillStyle='#0a2b44';g.fillRect(0,0,1280,720);return}
 const slide=current(),paused=local>0&&!preview,film=running||paused||filmOf(slide)?.own?shownFilm():null;
 paintSlide(g,slide,local*rate(),{still:!running&&local===0,film:film?.player.readyState>=2?film:null,turned:spun});
 if(previous){
  const k=fade((performance.now()-previous.at)/1000,0,previous.seconds);
  if(k<1)faded(g,1-k,()=>g.drawImage(previous.image,0,0,1280,720));else previous=null
 }
 if(dark){g.fillStyle='#000';g.fillRect(0,0,1280,720)}
 const now=slide.start+Math.min(local,slide.length),clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
 $('seek').max=totalTime();$('seek').value=now;$('time').textContent=clock(now)+' / '+clock(totalTime());
 if($('research')&&!$('research').hidden)pageButtons()
}
function updateButtons(){
 const list=reelSlides(),slide=current(),next=list[slide.index+1],waiting=running&&(held||hushed),loud=sounding();
 const label=loud?'Fade music':!next?'Replay':next.kind==='page'?slide.kind==='page'?'Next page':'Achievements':next.kind==='winner'?'Reveal':'Next nominees';
 $('play').textContent=waiting?label:running?'Pause':'Play';
 $('cue').textContent=!waiting?'':loud?'Continue once to fade the music and keep this slide. Continue again for the next one.':
  !next?'Award complete. The final slide stays on screen.':'Continue when you are ready. '+(next.kind==='page'?'The achievements are next.':next.kind==='winner'?'The recipient is next.':'The remaining nominees are next.')
}

// Moving between slides
function enter(i,{settled=false}={}){
 const from=current(),next=reelSlides()[i];
 if(!next)return;
 // A morph needs no crossfade. It draws what is left of the slide before.
 const travels=next.scene.transition.morph&&!settled&&i===from.index+1;
 previous=travels?null:{image:snapshot(),at:performance.now(),seconds:settled?.4:next.scene.transition.seconds/rate()};
 spun=local*rate();index=i;local=settled?next.scene.rest/rate():0;held=preview=false;origin=performance.now()-local*1000;
 startTrack(next.track);syncFilms(!travels||filmOf(from)?.own!==filmOf(next)?.own);updateButtons()
}
function openChapter(id,options={}){
 const image=snapshot();
 chapter=id==='opening'||id==='closing'?id:'';
 if(!chapter){active=model.awards.findIndex(award=>award.id===id);focusId=''}
 reel=null;index=0;local=spun=0;held=preview=false;origin=performance.now();
 if(options.last){index=reelSlides().length-1;local=current().scene.rest/rate();origin-=local*1000}
 previous={image,at:performance.now(),seconds:.32};
 startTrack(running?current().track:null);syncFilms(true);updateButtons();render()
}
function tick(now){
 if(!running)return;
 local=Math.max(0,(now-origin)/1000);
 const slide=current();
 if(movesOn(slide)&&!hushed&&local>=slide.length-1.1)hush();
 if(!held&&local>=slide.length&&timeUp(slide))return;
 draw();frame=requestAnimationFrame(tick)
}
// Move on, or wait for the presenter while the rings keep turning.
function timeUp(slide){
 const last=slide.index===reelSlides().length-1;
 if(recording&&last){recorder.stop();return true}
 if(!movesOn(slide)){held=true;updateButtons()}
 else if(last)openChapter(nextChapter());
 else enter(slide.index+1);
 return false
}
function play(){
 if(!chapter&&!isReady(model.awards[active]))return;
 const slide=current();
 if(preview||slide.index===reelSlides().length-1&&local>=slide.length){index=0;local=spun=0;previous=null;stopTrack(0);hushed=false}
 held=preview=false;running=true;sound?.context.resume();
 origin=performance.now()-local*1000;cancelAnimationFrame(frame);
 if(!hushed){if(voice?.player)start(voice.player);else startTrack(current().track,local)}
 syncFilms();updateButtons();frame=requestAnimationFrame(tick)
}
function pause(){
 running=held=false;previous=null;cancelAnimationFrame(frame);voice?.player?.pause();syncFilms();updateButtons()
}
const canAdvance=()=>held||hushed||local*rate()>=current().scene.ready;
function advance(){
 if(!running){play();return}
 if(!canAdvance())return;
 // The first press fades the music and keeps the slide, with everything in its place. The next one moves on.
 if(sounding()&&!movesOn(current())){
  const rest=current().scene.rest/rate();
  if(local<rest){origin-=(rest-local)*1000;local=rest}
  hush();updateButtons();return
 }
 if(index+1<reelSlides().length){enter(index+1);return}
 if(nextChapter()&&(allPlaying||document.fullscreenElement)){openChapter(nextChapter());return}
 held=true;allPlaying=false;updateButtons()
}
function goBack(){
 if(!running)play();
 if(index>0){enter(index-1,{settled:reelSlides()[index-1].kind!=='group'});return}
 const before=chapters()[chapters().indexOf(here())-1];
 if(before)openChapter(before,{last:true});else enter(0)
}
function toggle(){
 if(recording)return;
 if(!running)play();
 else if(!held&&!hushed)pause();
 else if(sounding()||index+1<reelSlides().length||document.fullscreenElement)advance();
 else{pause();preview=true;play()}
}

// Looking at one slide without playing it
function showSlide(i){
 pause();dark=false;
 index=Math.max(0,Math.min(reelSlides().length-1,i));spun=0;preview=true;
 local=current().kind==='group'?0:current().scene.rest/rate();stopTrack(0);updateButtons();draw()
}
function seek(t){
 pause();
 const slide=reelSlides().findLast(slide=>slide.start<=t+1e-6)||current();
 index=slide.index;local=Math.min(slide.length-.001,Math.max(0,t-slide.start));spun=0;preview=hushed=false;stopTrack(0);updateButtons();draw()
}
// After an edit: build the slides again and stay where we are, or go back to the start.
function refresh(restart=false){
 if(restart){pause();stopTrack(0);chapter='';index=0;local=spun=0;allPlaying=preview=hushed=false}
 reel=null;
 if(index>=reelSlides().length)index=reelSlides().length-1;
 updateButtons();draw()
}
const slideOf=(kind,person)=>reelSlides().findIndex(slide=>slide.kind===kind&&(!person||slide.winner?.id===person.id));

// Full screen
function present(all){
 if(!stage.requestFullscreen)return message('Full screen is not available in this browser. Use Edge or Chrome.',true);
 pause();
 const ready=chapters();
 if(all){if(!ready.length)return;openChapter(ready[0]);previous=null}else refresh(true);
 allPlaying=all;
 const full=stage.requestFullscreen();
 play();
 navigator.wakeLock?.request('screen').then(lock=>awake=lock).catch(()=>{});
 full.catch(()=>{pause();message('The browser blocked full screen. Open this page directly in Edge or Chrome.',true)})
}
document.addEventListener('fullscreenchange',()=>{
 if(document.fullscreenElement||$('awardEditor').hidden)return;
 awake?.release();awake=null;dark=false;
 const title=!!chapter;pause();allPlaying=false;
 if(title)refresh(true);else draw();
 render()
});
document.addEventListener('keydown',e=>{
 if(document.fullscreenElement!==stage||recording||e.ctrlKey||e.altKey||e.metaKey)return;
 const action={' ':toggle,Enter:advance,ArrowRight:advance,ArrowDown:advance,PageDown:advance,ArrowLeft:goBack,ArrowUp:goBack,PageUp:goBack,Backspace:goBack,b:blackout,B:blackout,'.':blackout}[e.key];
 if(!action)return;
 e.preventDefault();
 if(e.repeat)return;
 if(dark&&action!==blackout){blackout();return}
 action()
});
function blackout(){dark=!dark;draw()}
stage.onclick=()=>{
 if(recording||!document.fullscreenElement)return;
 if(dark)blackout();else advance()
};

// Record the current award in real time
async function recordVideo(){
 if(busy||!isReady(model.awards[active]))return;
 let stream,cancelled=false;
 try{
  if(!window.MediaRecorder||!stage.captureStream)throw Error('Use Edge or Chrome to save a video.');
  const type=['video/mp4;codecs=avc1.42002a,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(type=>MediaRecorder.isTypeSupported(type));
  if(!type)throw Error('This browser has no video encoder.');
  recording=true;refresh(true);lock(true);message('Getting the background ready…');
  const tracks=reelSlides().map(slide=>slide.track).filter(Boolean);
  await Promise.all([...tracks,...reelSlides().map(filmOf).filter(Boolean)].map(item=>fileOf(item).catch(()=>null)));
  stream=stage.captureStream(30);
  if(tracks.length){
   if(!sound){
    const context=new AudioContext(),speaker=context.createGain(),tape=context.createMediaStreamDestination();
    speaker.connect(context.destination);sound={context,speaker,tape};setMuted(muted)
   }
   await sound.context.resume();stream.addTrack(sound.tape.stream.getAudioTracks()[0].clone())
  }
  const chunks=[];
  recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:8500000,audioBitsPerSecond:160000});
  recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  const finished=new Promise((done,fail)=>{recorder.onstop=done;recorder.onerror=e=>fail(e.error||Error('The recording stopped early.'))});
  $('record').disabled=false;$('record').textContent='Cancel recording';
  $('record').onclick=()=>{cancelled=true;recorder.stop()};
  message('Recording '+Math.ceil(totalTime())+' seconds. Keep this window visible until the download starts.');
  recorder.start(1000);play();await finished;
  if(cancelled)message('Recording cancelled.');
  else{saveFile(new Blob(chunks,{type}),fileName(tabName(model.awards[active])+' reveal.'+(type.includes('mp4')?'mp4':'webm')));message('Video saved.')}
 }catch(problem){message(problem.message,true)}
 finally{
  stream?.getTracks().forEach(track=>track.stop());recording=false;$('record').textContent='Save video';$('record').onclick=recordVideo;
  refresh(true);lock(false)
 }
}
