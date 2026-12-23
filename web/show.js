'use strict';
// The live show: playback, full screen, keyboard control and recording.
const $=id=>document.getElementById(id),stage=$('stage'),g=stage.getContext('2d',{alpha:false});
let chapter='';                          // '', 'opening' or 'closing'. Empty means the selected award
let reel=null,index=0,local=0,spun=0;    // Slides of this chapter, the current one, the seconds spent on it and on the one before
let running=false,held=false,preview=false,allPlaying=false,recording=false,dark=false;
let trial=null;                          // How much longer than its animation a slide is shown on trial, see tryOut
let smallView=false;                     // Settings cover the page in a narrow window, so they have a small preview of their own
let origin=0,frame=0,painted=0,clockAt=0,previous=null,recorder=null,camera=null,shot=0,awake=null;

const minutes=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
// How long a slide stays by itself, or 0. A recording has no presenter, so it gives the audience time to read.
function staysFor(slide,video=recording){
 const {rest}=sceneOf(slide),set=tuned(slide.award);
 return stayOf(slide)||(!video?0:slide.kind==='group'?rest/rate()+set.videoGroup:Math.max(set.videoStay,(rest+.3)/rate()))
}
const videoLength=()=>reelSlides().reduce((sum,slide)=>sum+staysFor(slide,true),0);
// Slides with their start time and length. A slide with a set time moves on by itself.
function timeline(){
 const award=model.awards[active]||makeAward({id:'none',title:model.event||'Your awards'});
 let list=chapter?[titleSlide(chapter)]:slidesFor(award),start=0,tune=null;
 if(!list.length)list=[{kind:'group',award,people:[],winner:null}];
 return list.map((slide,i)=>{
  const {rest}=sceneOf(slide),stays=staysFor(slide),track=trackOf(slide);
  if(!i||mediaKey(track)!==mediaKey(tune.track))tune={track,start};   // When the music of this slide began
  Object.assign(slide,{index:i,start,length:stays||(rest+.3)/rate(),auto:stays>0,track,tune:tune.start});start+=slide.length;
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
 g.setTransform(stage.width/1280,0,0,stage.height/720,0,0);g.imageSmoothingQuality='high';   // Keeps a photo steady while it grows
 if(!artwork.sky){g.fillStyle='#0a2b44';g.fillRect(0,0,1280,720);return}
 const slide=current(),paused=local>0&&!preview,film=running||paused||filmOf(slide)?.own?shownFilm():null;
 paintSlide(g,slide,local*rate(),{still:!running&&local===0,film:film?.player.readyState>=2?film:null,turned:spun});
 if(previous){
  const k=fade((performance.now()-previous.at)/1000,0,previous.seconds);
  if(k<1)faded(g,1-k,()=>g.drawImage(previous.image,0,0,1280,720));else previous=null
 }
 if(dark){g.fillStyle='#000';g.fillRect(0,0,1280,720)}
 if(smallView)$('smallStage').getContext('2d').drawImage(stage,0,0,960,540);
 // The clock and the slider below the slide need no more than ten changes a second. The animation gets the rest of the time.
 if(running&&performance.now()-clockAt<100)return;
 clockAt=performance.now();
 const now=slide.start+Math.min(local,slide.length);
 $('seek').max=totalTime();$('seek').value=now;$('time').textContent=minutes(now)+' / '+minutes(totalTime());
 if($('research')&&!$('research').hidden)pageButtons()
}
// While the show runs, the main button says what the next press does.
function nextStep(next){
 if(!next)return awardAhead()?'Next award':'Replay';
 if(next.kind==='page')return current().kind==='page'?'Next page':'Achievements';
 if(next.kind==='group')return next.people.length>1?'Back to nominees':'Last nominee';
 const {award,winner,ordered}=next,{rank,joint}=standing(winner,ordered,award,model);
 return 'Reveal '+(isRanked(award)?(joint?'joint ':'')+placeName(rank,award):award.select==='single'?'winner':'recipient')
}
function updateButtons(){
 const next=reelSlides()[current().index+1],live=running&&!recording;
 $('play').textContent=live?nextStep(next):'Play';$('pause').hidden=!live;
 $('cue').textContent=!live?'':!next?'Award complete. The last slide stays on screen.':
  'Press → or click the slide to '+{winner:next.from?.kind==='group'?'reveal the recipient':'reveal the next recipient',group:next.people?.length>1?'go back to the remaining nominees':'show the last nominee',page:'show the achievements'}[next.kind]+'.'
}

// Moving between slides
function enter(i,{settled=false}={}){
 const from=current(),next=reelSlides()[i];
 if(!next)return;
 // The slide before fades away. In a reveal its winner has to stay, so there the new slide draws what is left of it.
 const travels=next.scene.transition.morph&&!settled&&i===from.index+1;
 previous=travels?null:{image:snapshot(),at:performance.now(),seconds:next.scene.transition.seconds/rate()};
 spun=local*rate();index=i;local=settled?next.scene.rest/rate():0;held=preview=false;origin=performance.now()-local*1000;
 if(trial==null)startTrack(next.track);
 syncFilms(!travels||filmOf(from)?.own!==filmOf(next)?.own);updateButtons()
}
function openChapter(id,options={}){
 const image=snapshot();
 chapter=id==='opening'||id==='closing'?id:'';
 if(!chapter){active=model.awards.findIndex(award=>award.id===id);focusId=''}
 reel=null;index=0;local=spun=0;held=preview=false;origin=performance.now();
 if(options.last){index=reelSlides().length-1;local=current().scene.rest/rate();origin-=local*1000}
 previous={image,at:performance.now(),seconds:current().scene.transition.seconds/rate()};
 startTrack(running?current().track:null);syncFilms(true);updateButtons();render()
}
function tick(now){
 if(!running)return;
 const slide=current(),lost=now-painted-60;painted=now;
 // When the computer was busy for a moment, an animation goes on from where it was. It does not jump ahead.
 if(lost>0){
  if(previous)previous.at+=lost;
  if(local*rate()<slide.scene.rest)origin+=lost
 }
 local=Math.max(0,(now-origin)/1000);
 if(recording&&slide.index===reelSlides().length-1&&local>=slide.length-1.2)stopTrack(1.1);   // A video ends softly
 if(trial!=null){if(local*rate()>=slide.scene.rest+trial){pause();draw();return}}
 else if(!held&&local>=slide.length&&timeUp(slide))return;
 draw();
 // A video takes about thirty pictures a second. Left to itself, the browser takes them at uneven intervals.
 if(recording&&now-shot>=29){shot=now;camera.requestFrame()}
 frame=requestAnimationFrame(tick)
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
 if(preview||slide.index===reelSlides().length-1&&local>=slide.length){index=0;local=spun=0;previous=null;stopTrack(0)}
 held=preview=false;running=true;sound?.context.resume();
 painted=performance.now();origin=painted-local*1000;cancelAnimationFrame(frame);
 startTrack(current().track,current().start+local-current().tune);
 syncFilms();updateButtons();frame=requestAnimationFrame(tick)
}
function pause(){
 running=held=false;previous=trial=null;cancelAnimationFrame(frame);pauseTrack();syncFilms();updateButtons()
}
const awardAhead=()=>(allPlaying||!!document.fullscreenElement)&&nextChapter();
// One press is one step: the next slide comes at once and the music plays on. A second press in the same moment does nothing, so nobody is skipped.
function advance(){
 if(!running){play();return}
 if(!held&&local*rate()<current().scene.ready)return;
 if(index+1<reelSlides().length)enter(index+1);
 else if(awardAhead())openChapter(nextChapter());
 else{held=true;allPlaying=false;updateButtons()}
}
function goBack(){
 if(!running)play();
 if(index>0){enter(index-1,{settled:reelSlides()[index-1].kind!=='group'});return}
 const before=chapters()[chapters().indexOf(here())-1];
 if(before)openChapter(before,{last:true});else enter(0)
}
// The main button. After the last slide of an award it starts again.
function step(){
 if(!running||index+1<reelSlides().length||awardAhead())advance();
 else if(held){pause();preview=true;play()}
}
function togglePause(){if(running)pause();else play()}

// Looking at one slide without playing it
function showSlide(i){
 pause();dark=false;
 index=Math.max(0,Math.min(reelSlides().length-1,i));spun=0;preview=true;
 local=current().kind==='group'?0:current().scene.rest/rate();stopTrack();updateButtons();draw()
}
// Show how a slide comes in, without music, and stop there. "From" is the slide before it, if there is one.
function tryOut(to,from=to-1,longer=.3){
 pause();stopTrack(0);dark=preview=false;spun=0;
 const before=reelSlides()[from];
 index=before?from:to;local=before?before.scene.rest/rate():0;draw();
 trial=longer;running=true;painted=performance.now();origin=painted-local*1000;
 if(before)enter(to);else syncFilms(true);
 frame=requestAnimationFrame(tick)
}
function seek(t){
 pause();
 const slide=reelSlides().findLast(slide=>slide.start<=t+1e-6)||current();
 index=slide.index;local=Math.min(slide.length-.001,Math.max(0,t-slide.start));spun=0;preview=false;stopTrack();updateButtons();draw()
}
// After an edit: build the slides again and stay where we are, or go back to the start.
function refresh(restart=false){
 if(restart){pause();stopTrack();chapter='';index=0;local=spun=0;allPlaying=preview=false}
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
// In full screen every key moves on, except those with a job of their own.
const showKeys={ArrowLeft:goBack,ArrowUp:goBack,PageUp:goBack,Backspace:goBack,b:blackout,'.':blackout,m:()=>setMuted(!muted),p:togglePause};
const fullKey=key=>showKeys[key]||(key.length===1||['Enter','ArrowRight','ArrowDown','PageDown'].includes(key)?advance:null);
// On the page the arrow keys work as well, and while a show runs also those of a presenter remote, unless a field or a dialog needs them.
function pageKey(key,target){
 if($('awardEditor').hidden||document.querySelector('dialog[open]')||target.closest('input,textarea,select'))return null;
 if(key==='ArrowRight'||running&&(key==='PageDown'||target===document.body&&[' ','Enter'].includes(key)))return advance;
 return running&&index>0&&['ArrowLeft','PageUp'].includes(key)?goBack:null
}
document.addEventListener('keydown',e=>{
 if(busy||e.ctrlKey||e.altKey||e.metaKey)return;
 const key=e.key.length===1?e.key.toLowerCase():e.key,action=document.fullscreenElement?document.fullscreenElement===stage&&fullKey(key):pageKey(key,e.target);
 if(!action)return;
 e.preventDefault();
 if(e.repeat)return;
 if(dark&&action!==blackout){blackout();return}
 action()
});
function blackout(){dark=!dark;draw()}
stage.onclick=()=>{
 if(busy)return;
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
  stream=stage.captureStream(0);camera=stream.getVideoTracks()[0];
  if(tracks.length){
   if(!sound){
    const context=new AudioContext(),speaker=context.createGain(),tape=context.createMediaStreamDestination();
    speaker.gain.value=muted?0:1;speaker.connect(context.destination);sound={context,speaker,tape}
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
