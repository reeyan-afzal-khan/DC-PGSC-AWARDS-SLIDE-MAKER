'use strict';
const $=id=>document.getElementById(id), stage=$('stage'),g=stage.getContext('2d',{alpha:false});
const media={},photos=new Map(),music=new Audio(),laureate=document.createElement('video');
laureate.muted=true;laureate.loop=true;laureate.playsInline=true;music.volume=.8;
let running=false,allPlaying=false,time=0,origin=0,frame=0,active=0,silent=false,recording=false,recorder,ac,destination,speaker,preview=false;
const size=1920,serif='"Baskerville Old Face",Georgia,"Times New Roman",serif';
const smooth=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x)),fade=(x,s,d)=>smooth((x-s)/d);
const mix=(a,b,k)=>a+(b-a)*k;
const gold='#ffe1a1',light='#fffaf1';
async function loadImage(url){
 const i=new Image();i.src=url;await i.decode();return i
}
function paintCanvas(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);return c
}
function sky(c,w,h){
 const grad=c.createRadialGradient(.43*w,.36*h,0,.44*w,.4*h,w*.77);grad.addColorStop(0,'#134566');grad.addColorStop(.7,'#06263f');grad.addColorStop(1,'#031a2b');c.fillStyle=grad;c.fillRect(0,0,w,h);
 for(let i=0;i<260;i++){c.beginPath();c.fillStyle='rgba(255,230,165,'+(i%11/39)+')';c.arc(w*(i*.6180339%1),h*(i*.3137753%1),i%3*.8,0,Math.PI*2);c.fill()}
}
function orbit(c,w){
 c.translate(w/2,w/2);const r=w*.37;
 for(let k=0;k<3;k++){
  c.beginPath();c.arc(0,0,r+k*9,0,Math.PI*2);c.strokeStyle=['#ffe09c','#a48d5d','#d4b47970'][k];c.lineWidth=k===0?2.5:1;c.stroke()
 }
 for(let i=0;i<2;i++){const a=i*Math.PI+.8,x=(r+5)*Math.cos(a),y=(r+5)*Math.sin(a),glow=c.createRadialGradient(x,y,0,x,y,53);glow.addColorStop(0,'#ffffff');glow.addColorStop(.1,'#fff4c9');glow.addColorStop(1,'#e2c57f00');c.fillStyle=glow;c.fillRect(x-57,y-57,114,114)}
}
media.clean=paintCanvas(1600,900,sky);media.ring=paintCanvas(720,720,orbit);
const stages={},posters={};
let held=false,previous=null;
const currentStage=n=>!loweredRow(awards[active].id,n,displayFor().layout)&&twoRows(n,displayFor().layout)===(n>5)&&rate()===1?stages[n]:null;
async function loadMedia(){
 const url=(file,mime)=>URL.createObjectURL(new Blob([localAsset(file)],{type:mime}));
 const video=(v,file)=>{v.onseeked=()=>{if(!running)draw()};v.src=url(file,'video/mp4');v.preload='auto';v.muted=true;v.playsInline=true;v.load()};
 if(info.template){
  music.src=url('reveal-music.mp3','audio/mpeg');music.load();
  video(laureate,'reveal-winner.mp4');
 }
 const openings=(info.template?[3,5,7,8]:[]).map(async n=>{
  const player=document.createElement('video');video(player,'reveal-'+n+'.mp4');stages[n]=player;
  posters[n]=await loadImage(url('reveal-'+n+'.png','image/png'))
 });
 // One transparent mark. Use white lettering on navy, preserving the blue crest and gold rules.
 const mark=await loadImage(url('dc-logo.png','image/png'));
 media.logo=paintCanvas(mark.width,mark.height,c=>{
  c.drawImage(mark,0,0);c.globalCompositeOperation='source-atop';c.fillStyle='#fff';
  c.scale(mark.width/1745,mark.height/801);
  c.fillRect(448,0,1297,801);
  for(const [y,h] of [[555,72],[648,60],[726,75]])c.fillRect(0,y,448,h)
 });
 await Promise.all([['clean','reveal-clean.png'],['ring','reveal-ring.png']].map(async ([key,file])=>{
  if(info.template)media[key]=await loadImage(url(file,'image/png'));
  else {
   const part=key==='clean'?'pg-sky.jpg':'pg-reveal-ring.png';
   const data=await (await templates).bytes('ppt/media/'+part);
   const src=URL.createObjectURL(new Blob([data],{type:key==='clean'?'image/jpeg':'image/png'}));
   try{media[key]=await loadImage(src)}finally{URL.revokeObjectURL(src)}
  }
 }));
 await Promise.all(openings);
 sync();draw()
}
function letterPhoto(name){
 return paintCanvas(560,560,(c,w,h)=>{
  sky(c,w,h);c.font='152px '+serif;c.fillStyle=gold;c.textAlign='center';c.textBaseline='middle';c.fillText(initials(name),w/2,h/2+7,w*.82)
 }).toDataURL('image/jpeg',.9)
}
async function cachePerson(p){
 const img=await loadImage(p.photo||letterPhoto(p.name));photos.set(p.id,img);return img
}
async function crop(url){
 const image=await loadImage(url),w=image.naturalWidth,h=image.naturalHeight,a=Math.min(w,h);
 return paintCanvas(660,660,c=>{c.fillStyle='#f7f7f7';c.fillRect(0,0,660,660);c.drawImage(image,(w-a)/2,(h-a)*.28,a,a,0,0,660,660)}).toDataURL('image/jpeg',.92)
}
function applyAlpha(op,fn){if(op<=.001)return;g.save();g.globalAlpha*=Math.min(op,1);fn();g.restore()}
function label(txt,x,y,px,width,tint=gold,opts=''){
 g.save();g.fillStyle=tint;
 if(tint===gold){
  const gradient=g.createLinearGradient(0,y-px/2,0,y+px/2);
  gradient.addColorStop(0,'#fff9cf');gradient.addColorStop(.45,'#ffe39b');gradient.addColorStop(1,'#df9c40');g.fillStyle=gradient
 }
 g.font=(opts.includes('b')?'bold ':'')+px+'px '+(opts.includes('s')?'Arial,sans-serif':serif);
 g.textAlign=opts.includes('l')?'left':'center';g.textBaseline='middle';
 if(opts.includes('t'))g.letterSpacing='3px';
 if(tint===gold){g.shadowColor='#03172288';g.shadowBlur=5;g.shadowOffsetY=2}
 g.fillText(txt,x,y,width);g.restore()
}
function multi(text,x,y,width,px){
 g.font=px+'px Arial';let row='';
 for(const word of text.split(/\s+/)){
  const line=(row?row+' ':'')+word;
  if(row&&g.measureText(line).width>width){label(row,x,y,px,width,light,'sl');y+=px*1.28;row=word}else row=line
 }
 label(row,x,y,px,width,light,'sl')
}
function ring(x,y,d,angle){
 const side=d*24/17;g.save();g.translate(x,y);g.rotate(angle);g.drawImage(media.ring,-side/2,-side/2,side,side);g.restore()
}
function avatar(p,x,y,d){
 const img=photos.get(p.id);
 g.save();g.beginPath();g.arc(x,y,d/2,0,2*Math.PI);g.clip();
 if(img)g.drawImage(img,x-d/2,y-d/2,d,d);else {g.fillStyle='#0a3151';g.fillRect(x-d/2,y-d/2,d,d);label(initials(p.name),x,y,d*.28,d*.88)}
 g.restore();g.beginPath();g.strokeStyle='#f8d789';g.lineWidth=1.45;g.arc(x,y,d/2,0,2*Math.PI);g.stroke()
}
function brand(){
 if(media.logo)g.drawImage(media.logo,40,10,159,159*media.logo.height/media.logo.width);
 label(model.event,1098,52,22,300,gold,'t')
}
function sequence(j=active){
 const hold=walk()||(recording?15:0);
 const queue=roundsFor(audienceRoster(j),winners(j),hold,rate());
 for(const achievement of achievementPages(queue[0].winner,j)){
  const start=queue.at(-1).end;
  queue.push({...queue[0],achievement,index:queue.length,start,lead:0,end:start+(hold||1.6/rate())})
 }
 return queue
}
function currentRound(rounds=sequence()){return rounds.find(r=>time<r.end)||rounds.at(-1)}
function duration(j=active){return sequence(j).at(-1).end}
function winnerTime(index){
 const r=sequence()[index];
 return r.start+(r.lead+3.6)/rate()
}
function updateButton(){
 const queue=sequence(),r=currentRound(queue),last=r.index===queue.length-1;
 const next=queue[r.index+1]?.achievement?(r.achievement?'Next page':'Achievements'):'Next reveal';
 $('play').textContent=running?'Pause':held&&!last?next:held||time>=r.end?'Replay':'Play';
 $('cue').textContent=held?(last?'Award complete. The final slide stays on screen.':queue[r.index+1]?.achievement?'Continue when ready to show '+(r.achievement?'the next page.':'the winner’s research achievements.'):'Waiting for the stage walk. Continue to show the remaining nominees.'):''
}
function draw(){
 const queue=sequence(),round=currentRound(queue),cat=awards[active],people=round.people,primary=round.winner,n=people.length;
 const T=round.lead,t=(time-round.start)*rate(),go=fade(t,T,1.55),dense=twoRows(n,displayFor().layout),still=!running&&t===0;
 if(round.achievement){
  g.setTransform(1.5,0,0,1.5,0,0);g.drawImage(media.clean,0,0,1280,720);brand();
  ring(984,350,340,(time-queue[0].end)*rate()*.38);avatar(primary,984,350,340);
  for(const el of round.achievement.elements){
   applyAlpha(still?1:fade(t,.10+el.step*.12,.50),()=>label(el.text,el.x,el.y,el.px,el.width,el.color,el.opts))
  }
  finishFrame(queue,round,t);return
 }
 const cue=revealCue(T,dense,cat.id),enter=still?1:fade(t,.05,.58);
 const heading=primary?1-fade(t,...cue.heading):1,exit=primary?1-fade(t,...cue.roster):1;
 const boxes=layout(n,displayFor().layout,cat.id);
 const m=currentStage(n),film=$('motion').checked&&m&&posters[n]&&exit>0;
 const background=film?(t>0&&m.readyState>=2&&!m.seeking?m:posters[n]):media.clean;
 g.setTransform(1.5,0,0,1.5,0,0);g.drawImage(background,0,0,1280,720);
 if(film&&exit<1)applyAlpha(1-exit,()=>g.drawImage(media.clean,0,0,1280,720));
 const vid=laureate.readyState>=2&&$('motion').checked,after=vid?fade(t,T+1.48,.45):0;
 if(after)applyAlpha(after,()=>g.drawImage(laureate,0,0,1280,720));
 brand();
 applyAlpha(enter*(dense?heading:exit),()=>label(cat.title,640,dense?101:119,45,1220));
 applyAlpha(enter*heading,()=>{
  label(dense?'NOMINEES':'Nominees',640,dense?52:178,dense?20:34,620,dense?light:gold,dense?'sbt':'t');
  if(cat.id==='leadership'&&!dense)label('Excluding DC-PGSC members',640,214,20,640,light,'s')
 });
 if(!n)label('Add nominees to preview the reveal',640,375,29,920,light,'s');
 if(primary)applyAlpha(fade(t,...cue.appear)*(1-fade(t,...cue.dissolve)),()=>label('And the award goes to…',640,cue.y,cue.px,1120));
 people.forEach((p,i)=>{
  const [x,y,d,w]=boxes[i],yes=p.id===primary?.id,m=yes?go:0,dx=mix(x,984,m),dy=mix(y,350,m),diam=mix(d,340,m);
  const angle=.46*t+i*.96;
  if(!yes||go<1)applyAlpha(enter*(yes?1:exit),()=>{
   if(!film)ring(dx,dy,diam,angle);
   else if(yes&&exit<1)applyAlpha(1-exit,()=>ring(dx,dy,diam,angle));
   avatar(p,dx,dy,diam)
  });
  const narrow=!dense&&n>5,lines=nameLines(p.name,narrow);
  applyAlpha((still?1:fade(t,.31,.52))*exit,()=>{
   lines.forEach((line,k)=>label(line,x,y+d/2+(narrow?33+25*k+(lines.length===1?12:0):dense?32:41),narrow?23:n<5?31:dense?26.66:25.3,narrow?w-8:w))
  });
  applyAlpha(exit*(still?1:fade(t,.38,.51)),()=>label(p.program,x,y+d/2+(narrow?88:dense?62:71),19,160,light,'st'))
 });
 if(primary&&go>0){
  if(go>=1){
   applyAlpha(1-after,()=>ring(984,350,340,.46*t+people.findIndex(p=>p.id===primary.id)*.96));
   avatar(primary,984,350,340)
  }
  applyAlpha(fade(t,T+.6,.91),()=>cat.lines.split('\n').forEach((line,i)=>label(line,78,181+42*i,34,700,light,'slb')));
  applyAlpha(fade(t,T+1.55,.51),()=>label(primary.name,77,342,50,706,gold,'l'));
  applyAlpha(fade(t,T+1.73,.52),()=>label(subline(primary,active),80,409,24,680,light,'slb'));
  applyAlpha(fade(t,T+1.92,.60),()=>multi(description(primary,active),80,465,668,23))
 }
 finishFrame(queue,round,t)
}
function finishFrame(queue,round,t){
 if(previous){
  applyAlpha(1-fade(t,0,.82),()=>g.drawImage(previous,0,0,1280,720));
  if(t>=.82)previous=null
 }
 const total=queue.at(-1).end;
 if(active<2&&round.winner)pageIndicator(round.achievement,queue.length-1);
 $('seek').max=total;$('seek').value=time;
 $('time').textContent=clock(time)+' / '+clock(total)
}
function clock(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')}
function stopClips(){
 music.pause();laureate.pause();for(const clip of Object.values(stages))clip.pause()
}
function pause(){
 running=false;cancelAnimationFrame(frame);stopClips();updateButton()
}
function soundPlay(a){if(a.src)a.play().catch(()=>{})}
function sync(){
 stopClips();
 const r=currentRound(),local=time-r.start,lead=r.lead/rate();
 if(r.achievement)return;
 const opening=currentStage(r.people.length);
 if(opening?.readyState>=1)opening.currentTime=Math.min(local,Math.max(0,lead-.05));
 if(laureate.readyState>=1)laureate.currentTime=Math.max(0,local-lead-1.5/rate())%laureate.duration;
 if(music.readyState>=1)music.currentTime=Math.min(local,music.duration);
 if(running&&$('motion').checked){
  if(opening&&local<lead)soundPlay(opening);
  if(local<18)soundPlay(music);
  if(local>=lead+1.5/rate())soundPlay(laureate)
 }
}
function jump(t,view=false){
 previous=null;held=false;preview=view;time=Math.max(0,Math.min(duration(),t));origin=performance.now()-time*1000;
 updateButton();sync();draw()
}
function canAdvance(){
 const r=currentRound();
 return time>=r.start+(r.achievement?1.22:r.lead+2.55)/rate()
}
function beginRound(index,blend=true){
 const r=sequence()[index];
 if(!r)return;
 const still=blend?paintCanvas(stage.width,stage.height,c=>c.drawImage(stage,0,0)):null;
 pause();held=preview=false;previous=still;time=r.start;play()
}
function beginCategory(j,keep){
 const still=paintCanvas(stage.width,stage.height,c=>c.drawImage(stage,0,0));
 goTo(j,keep);previous=still;play()
}
function advance(){
 const r=currentRound(),queue=sequence();
 if(!held&&!canAdvance())return;
 if(r.index+1<queue.length){beginRound(r.index+1);return}
 if(active<4&&(allPlaying||document.fullscreenElement)&&winners(active+1).length){
  beginCategory(active+1,allPlaying);return
 }
 pause();held=true;allPlaying=false;updateButton()
}
function tick(now){
 if(!running)return;
 const r=currentRound(),old=time,elapsed=Math.max(0,(now-origin)/1000);
 time=Math.max(r.start,Math.min(r.end-.0001,elapsed));
 const lead=r.start+r.lead/rate(),entry=lead+1.5/rate();
 if(!r.achievement&&old<=lead&&time>lead)currentStage(r.people.length)?.pause();
 if(!r.achievement&&old<=entry&&time>entry&&$('motion').checked)soundPlay(laureate);
 draw();
 if(elapsed>=r.end){
  const last=r.index===sequence().length-1;
  if(recording&&last){pause();recorder.stop();return}
  if(!recording&&!walk()){
   pause();held=true;updateButton();return
  }
  if(!last){beginRound(r.index+1);return}
  if(allPlaying&&active<4){beginCategory(active+1,true);return}
  pause();allPlaying=false;held=true;updateButton();return
 }
 frame=requestAnimationFrame(tick)
}
function play(){
 if(!winners(active).length)return;
 if(preview||time>=duration()-.00001){time=0;previous=null}
 held=preview=false;
 if(ac)ac.resume();
 running=true;cancelAnimationFrame(frame);updateButton();origin=performance.now()-time*1000;sync();tick(performance.now())
}
function toggle(){
 if(recording)return;
 if(held){
  if(currentRound().index+1===sequence().length&&!document.fullscreenElement){beginRound(0,false);return}
  advance();return
 }
 if(running)pause();else play()
}
function fullscreen(all){
 if(!stage.requestFullscreen)return message('Full screen is unavailable in this browser.',true);
 const full=stage.requestFullscreen();
 if(all)goTo(0,true);
 allPlaying=all;play();
 full.catch(()=>{pause();message('Open this page directly in Edge or Chrome to use full screen.',true)})
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement){allPlaying=false;pause()}});
document.addEventListener('keydown',e=>{
 if(!document.fullscreenElement||recording)return;
 if(![' ','Enter','ArrowRight','ArrowLeft','PageUp','PageDown','Backspace'].includes(e.key))return;
 e.preventDefault();if(e.repeat)return;
 if(e.key===' '){toggle();return}
 if(['ArrowRight','PageDown','Enter'].includes(e.key)){
  if(held||canAdvance())advance();else if(!running)play();
  return
 }
 const r=currentRound();
 if(r.index>0)beginRound(r.index-1);
 else if(active>0&&winners(active-1).length)beginCategory(active-1,allPlaying);
 else beginRound(0,false)
});
async function movie(){
 if(busy||!winners(active).length)return;
 let stream;
 try{
  if(!window.MediaRecorder||!stage.captureStream)throw Error('Use Edge or Chrome for video export.');
  const type=['video/mp4;codecs=avc1.42002a,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(s=>MediaRecorder.isTypeSupported(s));
  if(!type)throw Error('No video encoder available.');
  pause();jump(0);allPlaying=false;recording=busy=true;lock(true);
  stream=stage.captureStream(30);
  if(music.src&&$('motion').checked){
   if(!ac){
    ac=new AudioContext();destination=ac.createMediaStreamDestination();speaker=ac.createGain();
    const source=ac.createMediaElementSource(music);source.connect(destination);source.connect(speaker);speaker.connect(ac.destination)
   }
   await ac.resume();speaker.gain.value=silent?0:1;music.muted=false;
   stream.addTrack(destination.stream.getAudioTracks()[0].clone())
  }
  const chunks=[];recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:8500000,audioBitsPerSecond:160000});
  recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  const complete=new Promise((resolve,reject)=>{recorder.onstop=resolve;recorder.onerror=e=>reject(e.error)});
  message('Recording the reveal. Keep this window visible until the download starts.');
  recorder.start(1000);play();await complete;
  saveFile(new Blob(chunks,{type}),awards[active].label+' reveal.'+(type.includes('mp4')?'mp4':'webm'));message('Video ready.')
 }catch(e){message(e.message,true)}
 finally{stream?.getTracks().forEach(t=>t.stop());busy=recording=false;pause();jump(0);lock(false)}
}

