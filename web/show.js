'use strict';
// The live show: playback, full screen, keyboard control, music, winner video and recording.
const $=id=>document.getElementById(id),stage=$('stage'),g=stage.getContext('2d',{alpha:false});
let chapter='';                          // '', 'opening' or 'closing'. Empty means the selected award
let reel=null,index=0,local=0,spun=0;    // Slides of this chapter, the current one and the seconds spent on it
let running=false,held=false,preview=false,allPlaying=false,recording=false,dark=false;
let origin=0,frame=0,previous=null,recorder=null,awake=null;

// Slides with their start time and length. A timed slide moves on by itself.
function timeline(){
 const award=model.awards[active]||makeAward({id:'none',title:model.event||'Your awards'});
 let list=chapter?[titleSlide(chapter)]:slidesFor(award),start=0;
 if(!list.length)list=[{kind:'group',award,people:[],winner:null,lead:4,waits:true}];
 return list.map((slide,i)=>{
  const scene=sceneOf(slide),timed=slide.kind==='group'&&!slide.waits,stays=slide.kind==='group'||slide.kind==='title';
  const hold=stays?recording?8:0:walk()||(recording?15:0),length=timed?slide.lead/rate():Math.max(hold,(scene.rest+.3)/rate());
  Object.assign(slide,{index:i,start,length,auto:timed||hold>0});start+=length;
  return slide
 })
}
const reelSlides=()=>reel??=timeline();
const current=()=>reelSlides()[index]||reelSlides()[0];
const totalTime=()=>{const last=reelSlides().at(-1);return last.start+last.length};
const chapters=()=>[...model.opening?['opening']:[],...model.awards.filter(isReady).map(award=>award.id),...model.closing?['closing']:[]];
const here=()=>chapter||model.awards[active]?.id;
const snapshot=()=>canvasOf(stage.width,stage.height,c=>c.drawImage(stage,0,0));

function draw(){
 g.setTransform(stage.width/1280,0,0,stage.height/720,0,0);
 if(!artwork.sky){g.fillStyle='#0a2b44';g.fillRect(0,0,1280,720);return}
 const slide=current(),still=!running&&local===0;
 paintSlide(g,slide,local*rate(),{still,film:clips.film&&film.readyState>=2?film:null,turned:spun});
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
 const list=reelSlides(),slide=current(),next=list[slide.index+1],waiting=running&&held;
 const label=!next?'Replay':next.kind==='page'?slide.kind==='page'?'Next page':'Achievements':next.kind==='winner'?'Reveal':next.cue?'Announce':'Next reveal';
 $('play').textContent=waiting?label:running?'Pause':'Play';
 $('cue').textContent=!waiting?'':!next?'Award complete. The final slide stays on screen.':'Continue when you are ready. '+(next.kind==='page'?'The achievements are next.':next.kind==='winner'||next.cue?'The recipient is next.':'The remaining nominees are next.')
}

// Music and video
const clips={music:null,film:null},music=new Audio(),film=document.createElement('video');
film.muted=true;film.loop=true;film.playsInline=true;film.preload='auto';music.volume=.8;music.preload='auto';
let sound=null;   // Created for the first recording, so music can be recorded and heard at once
const clipTypes={music:{mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav'},film:{mp4:'video/mp4',mov:'video/quicktime'}};
async function setClip(kind,file){
 const player=kind==='music'?music:film;
 if(clips[kind])URL.revokeObjectURL(clips[kind].url);
 clips[kind]=null;player.pause();
 if(!file){player.removeAttribute('src');player.load();return}
 const ending=(file.name.match(/\.([a-z0-9]+)$/i)?.[1]||'').toLowerCase().replace('m4v','mp4'),type=clipTypes[kind][ending];
 if(!type)throw Error('Choose '+(kind==='music'?'an MP3, M4A or WAV audio file.':'an MP4 or MOV video.'));
 if(file.size>600e6)throw Error('Choose a file smaller than 600 MB.');
 const clip={file,name:file.name,kind:ending,url:URL.createObjectURL(new Blob([file],{type}))};
 try{
  await new Promise((done,fail)=>{
   player.onloadeddata=done;player.onerror=()=>fail(Error('This browser cannot play '+file.name+'.'));
   player.src=clip.url;player.load();setTimeout(()=>fail(Error(file.name+' took too long to load.')),20000)
  })
 }catch(problem){URL.revokeObjectURL(clip.url);player.removeAttribute('src');player.load();throw problem}
 finally{player.onloadeddata=player.onerror=null}
 clip.seconds=Number.isFinite(player.duration)?player.duration:20;
 if(kind==='film')clip.poster=canvasOf(film.videoWidth,film.videoHeight,c=>c.drawImage(film,0,0));
 clips[kind]=clip
}
film.onseeked=()=>{if(!running)draw()};
const start=player=>{const started=player.play();started?.catch(()=>{})};
// Music begins with the nominees and continues while it announces their winner.
function syncMedia(entered=''){
 const slide=current(),begins=slide.music&&slide.kind==='group'&&!slide.still;
 if(clips.film&&(entered||!running||!slide.scene.film)){film.pause();if(film.currentTime)film.currentTime=0}
 if(!clips.music)return;
 if(!running||!slide.music){music.pause();return}
 if(entered&&!begins){if(entered!=='next')music.pause();return}
 let first=index;while(first>0&&(reelSlides()[first].kind!=='group'||reelSlides()[first].still))first--;
 const at=slide.start-reelSlides()[first].start+local;
 if(at<clips.music.seconds-.2){music.currentTime=at;start(music)}else music.pause()
}

// Moving between slides
function enter(i,{settled=false}={}){
 const from=current(),next=reelSlides()[i];
 if(!next)return;
 // A portrait that travels to the stage needs no crossfade.
 const travels=next.scene.transition.morph&&!settled&&i===from.index+1;
 previous=travels?null:{image:snapshot(),at:performance.now(),seconds:settled?.4:next.scene.transition.seconds/rate()};
 spun+=local*rate();index=i;local=settled?next.scene.rest/rate():0;held=preview=false;origin=performance.now()-local*1000;
 syncMedia(i===from.index+1?'next':'jump');updateButtons()
}
function openChapter(id,options={}){
 const image=snapshot();
 chapter=id==='opening'||id==='closing'?id:'';
 if(!chapter){active=model.awards.findIndex(award=>award.id===id);focusId=''}
 reel=null;index=0;local=spun=0;held=preview=false;origin=performance.now();
 if(options.last){index=reelSlides().length-1;local=current().scene.rest/rate();origin-=local*1000}
 previous={image,at:performance.now(),seconds:.8};
 syncMedia('jump');updateButtons();render()
}
function tick(now){
 if(!running)return;
 local=Math.max(0,(now-origin)/1000);
 const slide=current();
 if(clips.film&&slide.scene.film&&film.paused&&local*rate()>=slide.scene.film)start(film);
 if(!held&&local>=slide.length&&timeUp(slide))return;
 draw();frame=requestAnimationFrame(tick)
}
// Move on, or wait for the presenter while the rings keep turning.
function timeUp(slide){
 const last=slide.index===reelSlides().length-1;
 if(recording&&last){recorder.stop();return true}
 if(slide.auto&&!last)enter(slide.index+1);
 else if(slide.auto&&allPlaying&&chapters()[chapters().indexOf(here())+1])openChapter(chapters()[chapters().indexOf(here())+1]);
 else{held=true;updateButtons()}
 return false
}
function play(){
 if(!chapter&&!isReady(model.awards[active]))return;
 const slide=current();
 if(preview||slide.index===reelSlides().length-1&&local>=slide.length){index=0;local=spun=0;previous=null}
 held=preview=false;running=true;sound?.context.resume();
 origin=performance.now()-local*1000;cancelAnimationFrame(frame);updateButtons();syncMedia();
 frame=requestAnimationFrame(tick)
}
function pause(){
 running=held=false;previous=null;cancelAnimationFrame(frame);music.pause();film.pause();updateButtons()
}
const canAdvance=()=>held||local*rate()>=current().scene.ready;
function advance(){
 if(!running){play();return}
 if(!canAdvance())return;
 if(index+1<reelSlides().length){enter(index+1);return}
 const next=chapters()[chapters().indexOf(here())+1];
 if(next&&(allPlaying||document.fullscreenElement)){openChapter(next);return}
 held=true;allPlaying=false;updateButtons()
}
function goBack(){
 if(!running)play();
 let target=index-1;
 if(reelSlides()[target]?.still)target--;
 if(target>=0){enter(target,{settled:reelSlides()[target].kind!=='group'});return}
 const before=chapters()[chapters().indexOf(here())-1];
 if(before)openChapter(before,{last:true});else enter(0)
}
function toggle(){
 if(recording)return;
 if(!running)play();
 else if(!held)pause();
 else if(index+1<reelSlides().length||document.fullscreenElement)advance();
 else{pause();preview=true;play()}
}

// Looking at one slide without playing it
function showSlide(i){
 pause();dark=false;
 index=Math.max(0,Math.min(reelSlides().length-1,i));spun=0;preview=true;
 local=current().kind==='group'?0:current().scene.rest/rate();syncMedia('jump');updateButtons();draw()
}
function seek(t){
 pause();
 const slide=reelSlides().findLast(slide=>slide.start<=t+1e-6)||current();
 index=slide.index;local=Math.min(slide.length-.001,Math.max(0,t-slide.start));spun=0;preview=false;syncMedia('jump');updateButtons();draw()
}
// After an edit: build the slides again and stay where we are, or go back to the start.
function refresh(restart=false){
 if(restart){pause();chapter='';index=0;local=spun=0;allPlaying=preview=false}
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
 if(document.fullscreenElement)return;
 awake?.release();awake=null;dark=false;
 const title=!!chapter;pause();allPlaying=false;
 if(title)refresh(true);else draw();
 render()
});
document.addEventListener('keydown',e=>{
 if(!document.fullscreenElement||recording||e.ctrlKey||e.altKey||e.metaKey)return;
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
  recording=true;refresh(true);lock(true);
  stream=stage.captureStream(30);
  if(clips.music){
   if(!sound){
    const context=new AudioContext(),source=context.createMediaElementSource(music),speaker=context.createGain(),tape=context.createMediaStreamDestination();
    source.connect(tape);source.connect(speaker);speaker.connect(context.destination);sound={context,speaker,tape};setMuted(muted)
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
let muted=false;
function setMuted(value){
 muted=value;music.muted=value&&!sound;
 if(sound){music.muted=false;sound.speaker.gain.value=value?0:1}
 $('audio').textContent=value?'Unmute':'Mute'
}
