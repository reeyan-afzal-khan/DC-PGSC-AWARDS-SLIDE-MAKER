'use strict';
// Moving backgrounds, and the operator's own music and video. The built-in backgrounds arrive before they are needed.
const mimeTypes={mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav',mp4:'video/mp4',mov:'video/quicktime'};
const clipEndings={music:['mp3','m4a','wav'],winnerMusic:['mp3','m4a','wav'],film:['mp4','mov']};
const clips={};   // Own files, kept in this browser. Those of one award have its id behind their name
const musicKinds=['music','winnerMusic'],clipKey=(kind,award)=>award?kind+':'+award.id:kind;
const mediaPacks={},mediaFiles={},requests=new Map(),release=new URL(document.currentScript.src).search;

function playerFor(ending,url){
 const film=ending==='mp4'||ending==='mov',player=document.createElement(film?'video':'audio');
 player.loop=true;player.preload='auto';
 if(film){player.muted=true;player.playsInline=true}
 player.src=url;return player
}
// Each file in media/ is a script, because a page opened from disk cannot read the files beside it.
function builtIn(name){
 if(!requests.has(name))requests.set(name,new Promise((done,fail)=>{
  const script=document.createElement('script');
  script.onload=()=>{
   const {ending,data}=mediaPacks[name],bytes=decode64(data);delete mediaPacks[name];script.remove();
   done(mediaFiles[name]={name,ending,bytes,player:playerFor(ending,URL.createObjectURL(new Blob([bytes],{type:mimeTypes[ending]})))})
  };
  script.onerror=()=>{script.remove();requests.delete(name);fail(Error('The built-in file '+name+' could not be loaded.'))};
  script.src='media/'+name+'.js'+release;document.head.append(script)
 }));
 return requests.get(name)
}
// The file that was there stays until the new one plays.
async function setClip(key,file){
 const clip=file&&await readClip(key.split(':')[0],file),old=clips[key];
 if(clip)clips[key]=clip;else delete clips[key];
 if(!old)return;
 if(voice?.player===old.player)voice=null;
 old.player.pause();URL.revokeObjectURL(old.player.src)
}
async function readClip(kind,file){
 const film=kind==='film',ending=(file.name.match(/\.([a-z0-9]+)$/i)?.[1]||'').toLowerCase().replace('m4v','mp4');
 if(!clipEndings[kind].includes(ending))throw Error('Choose '+(film?'an MP4 or MOV video.':'an MP3, M4A or WAV audio file.'));
 if(file.size>600e6)throw Error('Choose a file smaller than 600 MB.');
 const url=URL.createObjectURL(new Blob([file],{type:mimeTypes[ending]})),player=playerFor(ending,url);
 try{
  await new Promise((done,fail)=>{
   player.onloadeddata=done;player.onerror=()=>fail(Error('This browser cannot play '+file.name+'.'));
   setTimeout(()=>fail(Error(file.name+' took too long to load.')),20000)
  })
 }catch(problem){URL.revokeObjectURL(url);throw problem}
 finally{player.onloadeddata=player.onerror=null}
 if(film)player.onseeked=()=>{if(!running)draw()};
 return {name:file.name,ending,file,player,own:true,poster:film?canvasOf(player.videoWidth,player.videoHeight,c=>c.drawImage(player,0,0)):null}
}

// Where music comes from: the award's own file, then the one for the whole event. One track alone plays for the nominees and the winner.
const musicKey=(kind,award)=>[kind,...musicKinds.filter(other=>other!==kind)].flatMap(kind=>[clipKey(kind,award),kind]).find(key=>clips[key]);
// What belongs to a slide. The achievement slides keep the music of their winner.
function trackOf(slide){
 if(slide.award&&!slide.award.music)return null;
 const own=clips[musicKey(slide.kind==='group'?'music':'winnerMusic',slide.award)],title=slide.kind==='title',set=tuned(slide.award);
 // Below full volume, because most tracks are recorded loud. During an award it leaves room for the host's voice.
 return own?{own,level:(title?set.titleVolume:set.volume)/100,rise:title?0:slide.kind==='group'?set.rise:set.rise/1.4}:null
}
// Music starts on the first slide of an award and plays on through its reveals. PowerPoint has to know for how many slides.
function musicRuns(slides){
 const runs=new Map();let run=null,award=null;
 for(const slide of slides){
  const track=trackOf(slide),key=mediaKey(track);
  if(run&&slide.award&&slide.award===award&&key===run.key)run.slides++;
  else{run=track&&{...track,key,slides:1};if(run)runs.set(slide,run)}
  award=slide.award
 }
 return runs
}
const hasMusic=()=>[...model.awards.map(award=>({kind:'group',award})),...model.opening||model.closing?[{kind:'title'}]:[]].some(trackOf);
// The built-in loops are navy. Other colours and an own picture keep a still background.
function filmOf(slide){
 if(slide.kind==='winner'&&clips.film)return {own:clips.film};
 if(slide.kind==='page'||!model.look.moving||model.look.style!=='navy'||model.look.background)return null;
 return {name:slide.kind==='title'?'ribbons':'sky'}
}
// The same file in two places counts as one, so the music does not start again halfway through an award.
const mediaKey=item=>item&&(item.own?item.own.name+'/'+item.own.file.size:item.name),fileOf=async item=>item.own||await builtIn(item.name);
// The files a set of slides plays. One that cannot be loaded is left out, so the slides still work without it.
async function mediaFor(slides){
 const media=new Map();let missing=false;
 for(const item of slides.flatMap(slide=>[filmOf(slide),trackOf(slide)]).filter(Boolean))if(!media.has(mediaKey(item)))
  try{media.set(mediaKey(item),await fileOf(item))}catch{missing=true}
 return {media,missing}
}
// Fetch the backgrounds of this event early, so that a lost connection cannot stop the show.
function wanted(){
 const kinds=[...model.awards.length?['group','winner']:[],...model.opening||model.closing?['title']:[]];
 return kinds.map(kind=>filmOf({kind})?.name).filter(Boolean)
}
let warming=false;
async function warmUp(){
 if(warming)return;
 warming=true;
 const failed=new Set();let name;
 while(name=wanted().find(name=>!mediaFiles[name]&&!failed.has(name))){
  try{await builtIn(name)}catch{failed.add(name)}
  if(running)syncFilms()
 }
 warming=false
}

// Sound. A track repeats and plays on from slide to slide, so a reveal never interrupts it. Only another track takes its place.
let voice=null,muted=false;   // What is playing
let sound=null;               // Made for the first recording, so music can be recorded and heard at once
const ramps=new Map(),wired=new WeakSet(),start=player=>{player.play()?.catch(()=>{})};
function ramp(player,to,seconds,then=null){
 clearInterval(ramps.get(player));
 const from=player.volume,began=performance.now(),step=()=>{
  const k=seconds?Math.min(1,(performance.now()-began)/1000/seconds):1;
  player.volume=to+(from-to)*(1-k)**(to<from?1.5:1);   // Falls softly, rises evenly
  if(k===1){clearInterval(ramps.get(player));ramps.delete(player);then?.()}
 };
 ramps.set(player,setInterval(step,30));step()
}
// Once a recording was made, the mute button only turns off the speaker, so a video always has its music.
const loudness=track=>muted&&!sound?0:track.level;
function quiet(player,seconds){if(player&&!player.paused)ramp(player,0,seconds,()=>player.pause())}
function stopTrack(seconds=.2){quiet(voice?.player,seconds);voice=null}
const pauseTrack=()=>quiet(voice?.player,.25);
async function startTrack(track,at=0){
 if(track&&voice&&mediaKey(voice.track)===mediaKey(track)){
  const {player}=voice;voice.track=track;
  if(player){if(player.paused)start(player);ramp(player,loudness(track),.4)}
  return
 }
 // The old track fades out while the new one rises.
 stopTrack(1.2);
 if(!track)return;
 const own=voice={track,player:null};
 const file=await fileOf(track);
 if(voice!==own)return;             // The show has moved on
 if(!running){voice=null;return}
 const player=own.player=file.player;
 wire(player);clearInterval(ramps.get(player));player.volume=0;player.currentTime=player.duration?at%player.duration:0;
 start(player);ramp(player,loudness(track),track.rise)
}
function wire(player){
 if(!sound||wired.has(player))return;
 const source=sound.context.createMediaElementSource(player);
 source.connect(sound.tape);source.connect(sound.speaker);wired.add(player)
}
function setMuted(value){
 muted=value;
 if(sound)sound.speaker.gain.setTargetAtTime(value?0:1,sound.context.currentTime,.15);
 else if(voice?.player&&!voice.player.paused)ramp(voice.player,loudness(voice.track),.5);
 $('audio').textContent=value?'Unmute':'Mute'
}

// Moving backgrounds play while the show runs. Only the one on screen is kept going.
const shownFilm=()=>{const film=filmOf(current());return film&&(film.own||mediaFiles[film.name])||null};
function syncFilms(entered=false){
 const film=running?shownFilm():null;
 for(const other of [mediaFiles.sky,mediaFiles.ribbons,clips.film])if(other&&other!==film&&!other.player.paused)other.player.pause();
 if(!film)return;
 if(entered&&film.own)film.player.currentTime=0;
 if(film.player.paused)start(film.player)
}
