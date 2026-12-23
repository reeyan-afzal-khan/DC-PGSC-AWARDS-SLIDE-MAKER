'use strict';
// The prize wheel. Everyone has one equal arc. The face with the names turns inside a fixed rim,
// so the light on the metal stays in place. The browser moves finished pictures, which keeps a spin smooth.
const DrawWheel=(()=>{
 const frame=$('wheelFrame'),face=$('drawWheel'),turner=face.parentElement,needle=$('drawPointer');
 const layer=(parent,name)=>{const canvas=make('canvas',name);parent.append(canvas);return canvas};
 const blurs=[layer(turner,'blur'),layer(turner,'blur')],spotlight=layer(turner,'spotlight'),rim=layer(frame,'rim');
 const calm=matchMedia('(prefers-reduced-motion: reduce)'),still=()=>calm.matches&&!frame.closest('.animated');
 const full=2*Math.PI,navy='#0b304a',cream='#fff5d6',family='"Segoe UI",Arial,sans-serif';
 const colours=['#145b68','#f2d79b','#20486a','#327775','#f7ebca','#296088'],pale=[1,4];
 const mostNames=100;   // A larger audience shares slices with a range of entry numbers
 let slices=[],crowd=[],turned=0,facing=0,winner=-1,turning=null,land=()=>{},run=0;

 for(let i=0;i<24;i++){const bulb=make('i');bulb.style.setProperty('--n',i);frame.append(bulb)}
 const metal=rim.getContext('2d').createLinearGradient(-460,-460,460,460);
 [[0,'#b87a30'],[.27,'#ffe7a6'],[.52,'#fff3c8'],[.8,'#d29a43'],[1,'#fce3a1']].forEach(stop=>metal.addColorStop(...stop));

 // Painting, in thousandths of the wheel from its centre
 function paint(canvas,draw){
  const c=canvas.getContext('2d'),k=canvas.width/1000;
  c.resetTransform();c.clearRect(0,0,canvas.width,canvas.height);
  c.setTransform(k,0,0,k,500*k,500*k);draw(c)
 }
 function ring(c,outer,inner,colour){
  c.fillStyle=colour;c.beginPath();c.arc(0,0,outer,0,full);
  if(inner)c.arc(0,0,inner,full,0,true);
  c.fill()
 }
 function wedge(c,start,end,inner=0){
  c.beginPath();
  if(inner)c.arc(0,0,inner,end*full,start*full,true);else c.moveTo(0,0);
  c.arc(0,0,449,start*full,end*full);c.closePath()
 }
 // Names on the left of a wheel at rest are turned round, so that every name can be read.
 function write(c,{text,font,outer,ink,start,end},turn,weight=600){
  if(!text||font<3)return;
  const middle=(start+end)/2,over=Math.cos((middle+turn)*full)<-1e-9;
  c.save();c.rotate(middle*full+(over?Math.PI:0));
  c.font=weight+' '+font+'px '+family;c.fillStyle=ink;c.textBaseline='middle';c.textAlign=over?'left':'right';
  c.fillText(text,over?-outer:outer,0);c.restore()
 }
 function paintFace(){
  const open=slices.filter(({start,end})=>end-start>1e-6);
  paint(face,c=>{
   ring(c,450,0,navy);
   for(const {start,end,colour} of open){
    wedge(c,start,end);c.fillStyle=colour;c.fill();
    c.lineWidth=1.5;c.strokeStyle='#fff4cc80';c.stroke()
   }
   for(const slice of open)write(c,slice,facing);
   for(const {start,end,pegs} of open)for(let i=0;i<pegs;i++){
    const angle=(start+(end-start)*i/pegs)*full,size=Math.min(5,(end-start)/pegs*full*432*.24),x=432*Math.cos(angle),y=432*Math.sin(angle);
    for(const [r,colour] of [[size+1.2,'#7a4f17'],[size,'#ffe5a3']]){c.fillStyle=colour;c.beginPath();c.arc(x,y,r,0,full);c.fill()}
   }
   ring(c,98,0,navy);c.fillStyle=metal;c.beginPath();
   for(let i=0;i<16;i++){
    const angle=i*full/16,r=i%2?15:i%4?33:60;
    c.lineTo(r*Math.cos(angle),r*Math.sin(angle))
   }
   c.closePath();c.fill();ring(c,9,0,navy)
  })
 }
 function paintRim(){
  paint(rim,c=>{
   const shade=c.createRadialGradient(-150,-190,60,0,0,470);
   shade.addColorStop(0,'#ffffff20');shade.addColorStop(.45,'#ffffff08');shade.addColorStop(1,'#02182a42');
   ring(c,449,98,shade);
   c.shadowColor='#021c30b0';c.shadowBlur=16*rim.width/1000;c.shadowOffsetY=5*rim.width/1000;
   ring(c,498,447,metal);ring(c,102,94,metal);c.shadowColor='transparent';
   ring(c,484,454,navy);ring(c,82.5,80,metal);
   for(let i=0;i<72;i++){
    c.save();c.rotate(i*full/72);c.translate(469,0);ring(c,i%3?2.4:6.5,0,metal);c.restore()
   }
  })
 }
 // Light up the winner in a slice that is wide enough to read, and let the others step back.
 function paintSpotlight(growth=1){
  paint(spotlight,c=>{
   if(winner<0)return;
   const n=crowd.length,middle=winner/n,own=.5/n,half=own+Math.max(0,.028-own)*growth,start=middle-half,end=middle+half;
   ring(c,449,102,n>1?'#04182899':'#04182800');
   const gold=c.createRadialGradient(0,0,100,0,0,449);
   gold.addColorStop(0,'#fff6d2');gold.addColorStop(.5,'#ffe08f');gold.addColorStop(1,'#ffc861');
   wedge(c,start,end,102);c.fillStyle=gold;c.shadowColor='#ffd98c';c.shadowBlur=34*spotlight.width/1000;c.fill();
   c.shadowColor='transparent';c.lineWidth=5;c.strokeStyle=cream;if(n>1)c.stroke();
   const slice={start,end,label:crowd[winner].label,ink:navy};
   fit(slice,Math.min(40,roomiest(slice,700)),700);write(c,slice,-middle,700)
  })
 }

 // Text. A slice has room up to its middle, or until it gets too narrow for the letters.
 function lengthOf(text,weight=600){
  ruler.font=weight+' 100px '+family;ruler.letterSpacing='0px';return ruler.measureText(text).width/100
 }
 const narrowing=({start,end})=>1/(1.6*Math.PI*(end-start));
 const roomiest=(slice,weight)=>{const length=lengthOf(slice.label,weight);return Math.min(300/length,416/(length+narrowing(slice)))};
 // A long name gets smaller letters before it is cut short. The full name is always beside the wheel.
 function fit(slice,common,weight){
  const font=slice.font=Math.max(Math.min(common,roomiest(slice,weight)),.72*common);
  const room=Math.min(300,416-font*narrowing(slice))/font,letters=Array.from(slice.label);
  slice.text=slice.label;
  while(letters.length&&lengthOf(slice.text,weight)>room+.01){letters.pop();slice.text=letters.join('').trimEnd()+'…'}
  // Names stand in the middle of a wide slice and move out to the pegs as slices get narrower.
  const wide=lengthOf(slice.text,weight)*font,centred=Math.min(416,274+wide/2);
  slice.outer=mix(centred,416,Math.min(1,Math.max(0,(1/(slice.end-slice.start)-12)/12)))
 }
 function layout(people){
  const n=people.length;
  if(!n)return Array.from({length:12},(_,i)=>({key:'empty '+i,start:(i-.5)/12,end:(i+.5)/12,colour:i%2?'#264f69':'#20455e',label:'',text:'',font:0,outer:416,pegs:1}));
  const {each}=DrawRules.pegs(n),last=people.at(-1).no||n,block=n>mostNames?Math.ceil(last/20):0,list=[];
  people.forEach((person,i)=>{
   const no=person.no||i+1,group=block&&Math.ceil(no/block),before=list.at(-1),end=(i+.5)/n;
   if(group&&before?.group===group){before.end=end;before.pegs+=each;return}
   const first=(group-1)*block+1,final=Math.min(last,group*block);
   list.push({key:group?'entries '+first:person.id||person.name,group,tone:(group||no)-1,start:(i-.5)/n,end,pegs:each,
    label:!group?person.label:first===final?'#'+first:first+' – '+final})
  });
  const sizes=list.map(slice=>roomiest(slice)).sort((a,b)=>a-b),common=Math.min(36,sizes[Math.floor(sizes.length/2)]);
  list.forEach((slice,i)=>{
   // People keep their colour through the draw, unless a neighbour has the same one.
   const beside=[i&&list[i-1],i===list.length-1&&i&&list[0]].filter(Boolean).map(other=>other.tone%6);
   while(beside.includes(slice.tone%6))slice.tone++;
   slice.colour=colours[slice.tone%6];slice.ink=pale.includes(slice.tone%6)?navy:'#fffdf4';fit(slice,common)
  });
  return list
 }

 // Changing the list. Slices in both lists move to their new place, those that left close and new ones open.
 function pair(old,next){
  const before=new Set(old.map(slice=>slice.key)),after=new Set(next.map(slice=>slice.key)),pairs=[];
  const closed=(slice,at)=>({...slice,start:at,end:at,font:0});
  let i=0,j=0;
  while(i<old.length||j<next.length){
   const a=old[i],b=next[j];
   if(a&&b&&a.key===b.key){pairs.push([a,b]);i++;j++}
   else if(a&&!after.has(a.key)){pairs.push([a,closed(a,b?b.start:next.at(-1).end)]);i++}
   else if(b&&!before.has(b.key)){pairs.push([closed(b,a?a.start:old.at(-1).end),b]);j++}
   else return pair(old.map(slice=>({...slice,key:'old '+slice.key})),next)   // Another order, so open it as a new list
  }
  return pairs
 }
 const picture=()=>new Promise(requestAnimationFrame);
 // Whether it got to the end, or a newer change took over
 async function tween(seconds,step){
  const own=++run,began=performance.now();
  for(let k=0;k<1;step(k)){
   const now=await picture();
   if(own!==run)return false;
   k=Math.min(1,Math.max(0,(now-began)/1000/seconds))
  }
  return true
 }
 const place=angle=>{turned=angle;turner.style.transform='rotate('+angle+'turn)'};
 // Give the wheel this list, with a person under the pointer. By default that is whoever is there now.
 async function arrange(people,person=-1,spinning=false){
  land();
  const next=layout(people),n=people.length,fresh=!slices.length,pairs=fresh?next.map(slice=>[slice,slice]):pair(slices,next);
  if(person<0){
   const low=pairs[0][0].start,at=low+((-turned-low)%1+1)%1,[a,b]=pairs.find(([a])=>at>=a.start&&at<a.end)||pairs[0];
   person=n?Math.round((b.start+(b.end-b.start)*(at-a.start)/(a.end-a.start||1))*n)%n:0
  }
  const from=turned,near=-person/(n||12),rest=near+Math.round(from-near);
  const changed=pairs.some(([a,b])=>a.start!==b.start||a.end!==b.end||a.text!==b.text);
  if(winner>=0){spotlight.style.opacity=0;if(!still())spotlight.animate([{opacity:1},{opacity:0}],{duration:240})}
  crowd=people;winner=-1;fitted();
  if(!spinning)facing=rest;
  let current=true;
  if(!fresh&&changed&&!still()&&frame.clientWidth)current=await tween(spinning?.5:.7,k=>{
   const s=smooth(k);
   slices=pairs.map(([a,b])=>({...b,start:mix(a.start,b.start,s),end:mix(a.end,b.end,s),font:mix(a.font,b.font,s),outer:mix(a.outer,b.outer,s),
    colour:a.colour===b.colour?b.colour:blend(a.colour,b.colour,s)}));
   place(mix(from,rest,s));paintFace()
  });else run++;
  if(!current)return false;
  slices=next;place(rest);paintFace();
  face.setAttribute('aria-label',n?'Wheel with '+plural(n,'eligible participant'):'Empty wheel');
  return true
 }
 async function show(people,chosen=-1){
  if(await arrange(people,chosen)&&chosen>=0)light(chosen,true)
 }
 function light(chosen,instant=still()){
  winner=chosen;spotlight.style.opacity=1;
  if(instant){paintSpotlight();return}
  spotlight.animate([{opacity:0},{opacity:1}],{duration:280});
  tween(.55,k=>paintSpotlight(1+2.6*(k-1)**3+1.6*(k-1)**2))   // Slightly too wide, then back
 }

 // Match the pictures to the pixels on screen. Half as many again keeps names crisp while they turn.
 function fitted(){
  const size=Math.min(2048,Math.round(frame.clientWidth*devicePixelRatio*1.5/8)*8);
  if(!size||size===face.width)return false;
  for(const canvas of [face,spotlight,rim])canvas.width=canvas.height=size;
  for(const canvas of blurs)canvas.width=canvas.height=size/2;
  paintRim();return true
 }
 new ResizeObserver(()=>{
  if(!fitted())return;
  paintFace();paintSpotlight();
  if(turning)smear()
 }).observe(frame);
 // What the eye sees of a fast wheel: its face averaged over part of a turn. Each pass doubles the number of copies.
 function smear(){
  blurs.forEach((blur,i)=>{
   const size=blur.width;
   let image=face;
   for(let pass=0,angle=[6,20][i]/360*full/4;pass<6;pass++,angle/=2){
    const from=image;
    image=canvasOf(size,size,c=>{
     for(const [turn,alpha] of [[angle,1],[-angle,.5]]){
      c.resetTransform();c.translate(size/2,size/2);c.rotate(turn);c.globalAlpha=alpha;
      c.drawImage(from,-size/2,-size/2,size,size)
     }
    })
   }
   blur.getContext('2d').drawImage(image,0,0)
  })
 }

 // Turn to a winner who is already known. "Moving" hears how and when the wheel sets off, and "live"
 // who is under the pointer. The promise is kept as soon as the winner is certain, while the wheel
 // is still rocking into place.
 async function spin(people,chosen,moving,live,length=1){
  if(still())return show(people,chosen);
  frame.dataset.mood='idle';
  await arrange(people,-1,true);
  const {frames,seconds,fastest,reveal}=DrawRules.motion(people.length,chosen,undefined,turned,length),{bends,passes,ticks}=DrawRules.pointer(frames,people.length);
  const target=frames.at(-1).angle,duration=seconds*1000,at=time=>Math.min(1,time/seconds);
  winner=chosen;paintSpotlight();smear();   // Out of sight for now, so that nothing is left to prepare at the end
  frame.dataset.mood='spin';
  const own=turning=turner.animate(frames.map(({time,angle})=>({offset:at(time),transform:'rotate('+angle+'turn)'})),{duration,fill:'forwards'});
  needle.animate(bends.map(({time,angle})=>({offset:at(time),transform:'rotate('+-angle+'deg)'})),{duration});
  blurs.forEach((blur,i)=>blur.animate(frames.map(({time,angle},k)=>{
   const before=frames[Math.max(0,k-1)],speed=k?Math.abs(angle-before.angle)/(time-before.time):0;
   return {offset:at(time),opacity:fade(speed,[.35,.95][i],[.55,1][i])}
  }),{duration}));
  land=()=>{land=()=>{};turning=null;place(target%1);own.cancel()};
  own.ready.then(()=>moving({frames,ticks},own.startTime),()=>{});
  own.finished.then(()=>{if(turning===own)land()},()=>{});
  for(let now=0,k=-1,told=-1;now<reveal&&own.playState==='running';await picture()){
   now=(own.currentTime||0)/1000;
   let next=Math.max(0,k);
   while(passes[next+1]?.time<=now)next++;
   // Fast names change at a steady rate that the eye can take.
   if(next!==k&&now-told>=.07){k=next;told=now;live(people[passes[k].person])}
   // Turn the names round for their final place while nobody can see it.
   if(facing!==target&&now>=fastest){facing=target;paintFace()}
  }
  frame.dataset.mood='win';light(chosen)
 }
 return {show,spin,still}
})();
