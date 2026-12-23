'use strict';
// One description per slide. The preview, the video and the PowerPoint file all draw from it, so they match.
// Positions are pixels on a 1280 x 720 slide. Times are seconds from the start of the slide.
// The numbers in this file are the standard. "Set" holds the values from Settings that change them, see tune.js.
const smooth=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x)),fade=(t,start,length)=>smooth((t-start)/length);
const mix=(a,b,k)=>a+(b-a)*k,limited=(value,low,high)=>Math.max(low,Math.min(high,value));

// From slide to slide, everything on the stage leaves first and the next things come in after it, so nothing shows through anything else.
// Only a winner stays in sight. The others fade away, and the portrait travels from the lineup to the stage together with its ring.
// In PowerPoint that is a Morph of the same length, which has a pace of its own.
const arrival=1.4/1.55;   // The text begins when the portrait is all but there, after this share of its way
const leaves=(t,length)=>1-fade(t,0,Math.min(.36,length/3));
// The way that is done after some seconds, from 0 to 1. It starts and stops without a jolt.
function travel(t,length){
 const k=Math.min(1,Math.max(0,(t-.1)/(length-.1)))**.85;
 return k**3*(10+k*(6*k-15))
}

// Measuring. Sizes are rounded down to half a point so PowerPoint can use the same ones.
const headingFamily=()=>'"'+model.look.font+'",Georgia,"Times New Roman",serif';
const fontFor=(px,item={})=>(item.bold?'bold ':'')+px+'px '+(item.sans?'"'+model.look.textFont+'",Arial,sans-serif':headingFamily());
const ruler=document.createElement('canvas').getContext('2d');
function widthOf(text,px,item){
 ruler.font=fontFor(px,item);ruler.letterSpacing=(item?.spacing||0)*px+'px';   // Spacing is a share of the text size
 return ruler.measureText(text).width
}
const snap=px=>Math.floor(px*1.5+1e-6)/1.5,scaled=(px,percent)=>percent===100?px:snap(px*percent/100);
const fitted=(text,width,px,item)=>snap(Math.min(px,width*.94*100/Math.max(1,widthOf(text,100,item))));
function wrapText(text,width,px,item){
 const lines=[],fits=s=>widthOf(s,px,item)<=width;
 let current='';
 for(const word of text.split(/[^\S\u00a0]+/).filter(Boolean)){
  const next=current?current+' '+word:word;
  if(fits(next)){current=next;continue}
  if(current)lines.push(current);
  current='';
  for(const letter of word){
   if(current&&!fits(current+letter)){lines.push(current);current=''}
   current+=letter
  }
 }
 if(current)lines.push(current);
 return lines
}
// Use as few lines as possible, then make them similar in length.
function balanced(text,width,px,most,item,least=px*.6){
 // Short joining words stay at the end of a line.
 text=text.replace(/ (and|or|of|for|the|in|to|&)(?= )/gi,'\u00a0$1');
 let size=snap(px),lines=wrapText(text,width*.95,size,item);
 while(lines.length>most&&size>least){size=snap(size-1);lines=wrapText(text,width*.95,size,item)}
 const count=lines.length;
 let low=width*.2,high=width*.95;
 while(high-low>6){
  const middle=(low+high)/2,tries=wrapText(text,middle,size,item);
  if(tries.length>count||tries.join(' ')!==lines.join(' '))low=middle;else high=middle
 }
 return {lines:wrapText(text,high,size,item).map(line=>line.replaceAll('\u00a0',' ')),px:size}
}
function nameLines(name){
 const parts=name.trim().split(/\s+/);
 if(parts.length<2)return [name];
 const widest=lines=>Math.max(...lines.map(line=>line.length));
 return parts.slice(1).map((_,i)=>[parts.slice(0,i+1).join(' '),parts.slice(i+1).join(' ')]).sort((a,b)=>widest(a)-widest(b))[0]
}
const inkShare=.36,tailShare=.53;   // Letters reach about this share of their size above and below the middle of their line, and letters such as g further down
// The set values, or as near to them as the slide has room for. "Fits" tells whether everything finds its place.
function settled(set,keys,fits){
 if(fits(set))return set;
 const toward=k=>({...set,...Object.fromEntries(keys.map(key=>[key,mix(tuneStandard[key],set[key],k)]))});
 let low=0,high=1;
 for(let i=0;i<9;i++){const k=(low+high)/2;if(fits(toward(k)))low=k;else high=k}
 return toward(low)
}
// What stands below a nominee's name
function underName(person,{under}){
 const place=person.organisation||model.organisation;
 return {none:'',place:place||person.program,both:[person.program,place].filter(Boolean).join(', ')}[under]??(person.program||place)
}
// Name and programme below each photo. The name begins where the glow of the ring ends.
// A long name takes two lines before it becomes hard to read. What stands side by side stays level.
const namePitch=1.14;
function captionsFor(people,boxes,rows,set){
 const larger=set.name/100,small=[0,18.7,16.7,14][rows],narrow=rows===1&&people.length>5;
 const texts=people.map((person,i)=>{
  const {name}=person,w=boxes[i][3],standard=rows===3?20:narrow?22.7:w<240?23.4:rows===2?25.4:29.4,most=standard*larger,role=underName(person,set);
  let lines=[name],px=fitted(name,w,most);
  if(narrow||px<(rows===3?15:18.6)*larger){lines=nameLines(name);px=Math.min(...lines.map(line=>fitted(line,w,most)))}
  return {lines,px,role,rolePx:role&&fitted(role,w,small*set.role/100,{sans:true}),rise:(most-standard)*inkShare}
 });
 const largest=key=>Math.max(0,...texts.map(text=>text[key]||0)),namePx=largest('px'),second=Math.max(0,...texts.map(({lines,px})=>(lines.length-1)*px*namePitch));
 // However small the spaces are set, the name stays clear of the ring and the programme clear of the name.
 const apart=[0,36,26,21][rows]+set.roleGap+small*(set.role/100-1)*inkShare,closest=namePx*tailShare+largest('rolePx')*inkShare+2;
 // Heights below the middle of a photo with a certain diameter: the first line, the programme, and where the letters end
 return d=>texts.map(text=>{
  const usual=d/2+[0,28+d*.105,31+Math.max(0,d-134)*.1,21.5+Math.max(0,d-86)*.1][rows],first=Math.max(usual+set.photoGap+text.rise,lineOf(d)+namePx*inkShare+4);
  const below=first+(text.lines.length>1?second:0)+Math.max(text.rise+apart,closest);
  return {...text,first,below,end:text.role?below+text.rolePx*tailShare:first+(text.lines.length-1)*text.px*namePitch+text.px*tailShare}
 })
}

function textItem(name,text,[x,y,w,h],px,options={}){
 const item={type:'text',name,x,y,w,h,px,align:'ctr',anchor:'ctr',color:'accent',pitch:1.15,...options};
 item.rows=[].concat(text).map(row=>typeof row==='string'?{text:row,px,color:item.color}:row);
 return item
}
const placeLogo=(w,h,x,y,centre=false)=>{
 const {width,height}=artwork.logo,k=Math.min(w/width,h/height);
 return {type:'logo',name:'Logo',x:centre?x-width*k/2:x,y:centre?y-height*k/2:y,w:width*k,h:height*k}
};
function brandItems(set){
 const items=[],style={spacing:.156,brand:true};
 if(artwork.logo&&set.logoShown){
  // A logo of another size keeps the height of its middle.
  const logo=placeLogo(240,73,40,10),w=logo.w*set.logo/100,h=logo.h*set.logo/100;
  items.push({...logo,w,h,y:Math.max(6,logo.y+(logo.h-h)/2),brand:true})
 }
 if(model.event.trim()&&set.labelShown){
  // A long label grows to the left.
  const px=fitted(model.event,640,21.4*set.label/100,style),w=Math.max(293,widthOf(model.event,px,style)+12);
  items.push(textItem('Event',model.event,[1245-w,30,w,42],px,style))
 }
 return items
}
// Where the logo and the event label end, as far as they stand above something between two sides
const clearOf=(brand,left,right)=>Math.max(24,...brand.map(item=>{
 const text=item.type==='text',w=text?widthOf(item.rows[0].text,item.px,item):item.w,x=item.x+(item.w-w)/2;
 return x<right+14&&x+w>left-14?text?item.y+item.h/2+item.px*tailShare:item.y+item.h:0
}));
const ringSide=d=>d*24/17;
// From the middle of a photo to its outer golden line, and to the end of the glow around it. "Aura" is the room to keep free:
// the line needs a little space, and only the faint end of the glow may reach a text.
const lineOf=d=>d*.545,glowOf=d=>d*.69,auraOf=d=>Math.max(lineOf(d)+6,glowOf(d)-10);
// The winner's portrait in its ring. The ring stands still while its two glints glide a little way along it and back.
// Their angles are in degrees, clockwise from the top.
const glints=[{at:312.4,sway:17.9,lag:0},{at:140,sway:15.3,lag:124.6}],radians=Math.PI/180;
const stageRing=(spot,pace,enter,comes)=>[{type:'ring',name:'!!Gold ring',...spot,...comes},...glints.map((glint,i)=>({type:'glint',name:'Glint '+(i+1),...spot,...glint,pace,in:enter}))];
const stagePortrait=(spot,person,comes)=>({type:'photo',name:'!!Selected portrait',person,...spot,...comes});
const glintAngle=({at,sway,lag,pace},t)=>at+sway*Math.sin((pace?2*Math.PI*t/pace:0)+lag*radians);
function glintPlace(item,t){
 const angle=glintAngle(item,t)*radians,r=ringSide(item.d)*glintOrbit;
 return [item.x+r*Math.sin(angle),item.y-r*Math.cos(angle),ringSide(item.d)*glintSize]
}
// Where the portrait stands. "Shift" moves the text beside it, which has "room" more pixels than in the standard, or less.
function stageFor(award,set){
 const left=set.side==='left',d=340*set.portrait/100,gold=lineOf(d),glow=glowOf(d);
 const x=left?limited(276+set.portraitX,gold+22,768-glow):limited(984+set.portraitX,538+gold,1258-gold),lowest=(award.pages?612:620)-gold;
 const y=limited(350+set.portraitY,Math.min(lowest,clearOf(brandItems(set),x-gold,x+gold)+auraOf(d)),lowest);
 return {spot:{x,y,d},left,shift:left?x+glow+17-78:0,room:left?1245-717-17-glow-x:x-gold-(984-lineOf(340))}
}
// The award title beside the portrait. It takes one line if it can. Words in brackets go below.
function winnerTitle(title,width,larger){
 const px=snap(33.4*larger),style={sans:true,bold:true},fits=text=>widthOf(text,px,style)<=width*.98,parts=title.match(/^(.+?)\s+(\(.+\))$/)?.slice(1);
 return fits(title)?{lines:[title],px}:parts&&fits(parts[0])?{lines:parts,px}:balanced(title,width,px,2,style,Math.min(27,px))
}

// Everything on a nominee slide in its place. Whatever was set, nothing touches anything else: where the slide is full, the photos
// become smaller first, down to a limit. After that, the set values move towards the standard.
function lineupPlan({award,people},cue,given,brand){
 const count=people.length,style=displayFor(award).layout,rows=rowsFor(count,style),[height,apart]=rowPlaces[rows],plain=fitted(award.title,1200,44);
 const swaps=!!cue&&given.cuePlace!=='below',heading=!!award.heading;
 // The lines above the photos and the announcement below them. The photos and captions may use what lies in between.
 const around=set=>{
  const titlePx=fitted(award.title,1200,44*set.title/100),headPx=scaled(32,set.heading),cuePx=29.4*set.cue/100;
  const [first,second]=award.note?[107,150]:rows===1&&!cue?[136,185]:[110,159],half=widthOf(award.title,titlePx)/2,grown=titlePx-plain,taller=Math.max(headPx,swaps?cuePx:0)-32;
  // A larger title grows downwards, and everything below it moves along. It stays clear of the logo and the event label.
  const down=set.headY+Math.max(0,clearOf(brand,640-half,640+half)+6-(first-plain*.38+set.headY));
  const title=first+down+grown*.38,head=second+down+grown*.76+taller*.38,note=head+31+taller*.38,cueAt=Math.min((rows===1?669:687)+set.cueY-(cuePx-29.4)*.38,714-cuePx*tailShare);
  const end=award.note?note+18.7*tailShare:heading||swaps?head+Math.max(heading?headPx:0,swaps?cuePx:0)*tailShare:title+titlePx*tailShare;
  return {titlePx,headPx,cuePx,title,head,note,cueAt,from:end,to:cue&&set.cuePlace==='below'?cueAt-cuePx*.38-12:709}
 };
 if(!count)return {...around(given),set:given,rows,boxes:[],captions:[],crowded:false};
 const smallest=.6*layout(count,style)[0][2];
 const prepare=set=>{const boxes=layout(count,style,set);return {area:around(set),boxes,captions:captionsFor(people,boxes,rows,set),least:Math.min(1,smallest/boxes[0][2])}};
 // The room that the rows need when the photos are a share of the set size, and the room that there is
 const measured=({area,boxes,captions},k)=>{
  const d=boxes[0][2]*k,texts=captions(d),up=auraOf(d),down=Math.max(...texts.map(({end})=>end)),span=area.to-down-area.from-up;
  return {d,texts,up,down,span,need:up+down+4,fits:span>=(rows-1)*(up+down+4)-.01}
 };
 const set=settled(given,['photoGap','name','role','roleGap','title','heading','headY','cue','cueY'],set=>{const plan=prepare(set);return measured(plan,plan.least).fits}),plan=prepare(set);
 let share=1;
 if(!measured(plan,1).fits){
  let low=plan.least,high=1;
  for(let i=0;i<9;i++){const k=(low+high)/2;if(measured(plan,k).fits)low=k;else high=k}
  share=low
 }
 const {area}=plan,{d,texts,up,down,span,need}=measured(plan,share);
 // Taller captions move the photos up by half of what they need. The rows keep equal distances.
 const usual=Math.max(...captionsFor(people,layout(count,style),rows,tuneStandard)(d).map(({end})=>end)),pitch=rows>1?limited(apart+set.rowGap,need,span/(rows-1)):0;
 const top=limited(height+set.photosY-(down-usual)/2+(apart-pitch)*(rows-1)/2,area.from+up,area.to-down-pitch*(rows-1));
 const roleHeight=(rows===3?20:26)*Math.max(1,set.role/100),boxes=plan.boxes.map(([x,row,,w])=>[x,top+row*pitch,d,w]);
 const captions=texts.map((text,i)=>({...text,first:boxes[i][1]+text.first,below:boxes[i][1]+text.below,end:boxes[i][1]+text.end}));
 // The announcement stands below the photos. Where they leave no room, it replaces the second heading.
 const lowest=Math.max(...captions.map(({below,end})=>set.under==='none'?end+6:below+roleHeight/2));
 const crowded=!!cue&&(set.cuePlace==='above'||set.cuePlace==='auto'&&lowest>area.cueAt-17-(area.cuePx-29.4)*.38);
 return {...area,set,rows,boxes,captions,roleHeight,crowded,full:share<.995||set!==given}
}
function groupScene(slide){
 const {award,people,winner,ordered,returns}=slide,n=people.length,given=tuned(award),brand=brandItems(given),items=[...brand];
 // A ranked award names the place in its announcement.
 const cue=announcement(award,winner,ordered||[],model).trim(),announces=!!cue,plan=lineupPlan(slide,cue,given,brand),{boxes,captions,crowded,roleHeight,cuePx}=plan;
 const label=n===1?award.heading.replace(/^(nominee)s$/i,'$1'):award.heading;
 const open=given.fade,seen=given.appear,begin=open+.25,step=staggerFor(n,returns)*given.pace/100,last=begin+step*Math.max(0,n-1),wait=given.cueWait*(returns?2/3:1),heading=[280,plan.head-23,720,46];
 // The heading can be read before the announcement takes its place.
 const cueAt=crowded?Math.max(last+wait,open+.87):last+wait;
 // PowerPoint's Morph pairs equal texts, unless both names start with two exclamation marks and differ. The title has to stay where it is.
 items.push(textItem('!!Lineup title',award.title,[30,plan.title-29,1220,58],plan.titlePx,{in:[open,.6]}));
 if(label)items.push(textItem('Nominees',label,heading,plan.headPx,{in:[open+.1,.6],out:announces&&crowded?[cueAt-.42,.4]:null,color:palette.soft,spacing:.083}));
 if(award.note)items.push(textItem('Note',award.note,[240,plan.note-12,800,24],fitted(award.note,800,18.7,{sans:true}),{in:[open+.1,.6],color:palette.soft,sans:true}));
 // The rings come in together, and the people appear in them one after another. The winner lies on top, because that portrait passes the others.
 // All the names lie below the rings. That way the portrait covers its own name as it grows, and no glow dims only the winner's name and so gives it away.
 const names=[],rings=[],faces=[],top=[];
 people.forEach((person,i)=>{
  const [x,y,d,w]=boxes[i],chosen=person.id===winner?.id,{lines,px,first,below,role,rolePx}=captions[i],number=' '+(i+1),start=begin+step*i;
  (chosen?top:rings).push({type:'ring',name:chosen?'!!Gold ring':'Ring'+number,x,y,d,turns:true,pace:given.turn,phase:i%4/4,in:[open,.5]});
  (chosen?top:faces).push({type:'photo',name:chosen?'!!Selected portrait':'Portrait'+number,person,x,y,d,in:[start,seen]});
  names.push(textItem('Name'+number,lines,[x-w/2,first-px*namePitch/2-2,w,lines.length*px*namePitch+4],px,{pitch:namePitch,in:[start+seen*.25,seen*.75]}));
  if(role)names.push(textItem('Programme'+number,role,[x-w/2,below-roleHeight/2,w,roleHeight],rolePx,{sans:true,color:palette.soft,in:[start+seen*.35,seen*.6875]}))
 });
 items.push(...names,...rings,...faces);
 if(!n)items.push(textItem('Hint','Add nominees to preview the reveal',[180,350,920,50],29,{sans:true,color:palette.soft}));
 if(announces)items.push(textItem('Announcement',cue,crowded?heading:[60,plan.cueAt-23,1160,46],fitted(cue,crowded?700:1120,cuePx),{in:[cueAt,.6],live:crowded}));
 items.push(...top);
 const shown=last+seen*1.0625;
 return {name:award.title+' nominees',back:'sky',items,transition:{seconds:open},rest:announces?Math.max(cueAt+.6,shown):shown,ready:open+.5,full:plan.full}
}
// The lines beside the winner's portrait, from the title down to the highlight. They make way for one another when their sizes change.
function winnerLines({award,winner,ordered},given,room,floor){
 const place=placement(winner,ordered,award,model),below=sublineOf(winner,award),detail=detailOf(winner,award),bold={sans:true,bold:true},plain=winnerTitle(award.title,722+room,1),single=plain.lines.length===1;
 const write=set=>{
  const title=winnerTitle(award.title,722+room,set.winTitle/100),larger=set.winName/100;
  let name=[winner.name],namePx=fitted(winner.name,740+room,(place.rank===1?54.7:49.4)*larger);
  if(namePx<35*larger){name=nameLines(winner.name);namePx=Math.min(...name.map(line=>fitted(line,740+room,37.4*larger)))}
  const text=detail?balancedDetail(detail,668+room,set.detail):null,placePx=fitted(place.caption||' ',725+room,place.px*set.place/100,bold),belowPx=fitted(below||' ',715+room,24*set.winRole/100,bold);
  // Each line has its middle in the standard. It moves down by what the lines above it need in addition.
  let down=0;
  const next=(middle,more)=>{const line={at:middle+down+more/2,more:Math.max(0,more)};down+=more+set.lineGap;return line};
  const lines={title:next((single?170:174)+(place.caption?0:21),(title.lines.length*title.px-plain.lines.length*plain.px)*1.15),
   place:place.caption&&next(single?250.5:270.5,32*(set.place/100-1)),name:next(339,84*(larger-1)),below:below&&next(411,28*(set.winRole/100-1))};
  const top=lines.title.at-((title.lines.length-1)*.575+inkShare)*title.px;
  const end=text?449+down+(text.lines.length*1.15-.575+inkShare)*text.px:below?lines.below.at+belowPx*inkShare:lines.name.at+((name.length-1)*.56+inkShare)*namePx;
  // The block grows in both directions, as far as the slide allows it.
  const lift=limited(set.textY-(down-set.lineGap)/2,floor-top,Math.max(floor-top,706-end));
  return {title,name,namePx,text,placePx,belowPx,lines,detailAt:449+down+lift,lift,fits:end-top<=706-floor}
 };
 const set=settled(given,['winTitle','place','winName','winRole','detail','lineGap'],set=>write(set).fits);
 return {...write(set),place,below,full:set!==given}
}
function winnerScene(slide){
 // From the lineup, the portrait travels here first. Then its ring lights up and the lines appear beside it, one after another.
 // Right after another winner, the stage is cleared, and the portrait grows into place with a wave of light. So everybody sees that this is somebody else.
 const {award,winner,from}=slide,set=tuned(award),direct=from.kind!=='group'||set.entrance==='clear',begin=direct?set.fade+.7:set.travel*arrival,enter=(delay,length=set.lineFade)=>[begin+delay*set.lines/.14,length];
 const {spot,shift,room}=stageFor(award,set),brand=brandItems(set),bold={sans:true,bold:true};
 const {title,name,namePx,text,placePx,belowPx,lines,lift,detailAt,place,below,full}=winnerLines(slide,set,room,clearOf(brand,78+shift,800+shift+room)+10);
 const comes=direct?{in:[set.fade+.2,.5],size:[.78,1]}:null,wave={type:'ring',name:'Ring wave',...spot,d:spot.d*.7,in:[set.fade+.6,.15],out:[set.fade+.75,1],size:[1,2.2],live:true};
 const items=[...brand,...direct&&set.wave?[wave]:[],...stageRing(spot,set.turn,enter(0,.6),comes),stagePortrait(spot,winner,comes)];
 const centred=set.textAlign==='ctr',put=(name,text,{at,more},[x,w,h],px,options)=>{
  const tall=h+more;
  items.push(textItem(name,text,[(centred?78:x)+shift,at+lift-tall/2,(centred?722:w)+room,tall],px,{align:set.textAlign,...options}))
 };
 put('!!Award title',title.lines,lines.title,[78,722,108],title.px,{...bold,color:palette.title,in:direct?[set.fade,.5]:[set.travel*.95/1.55,.5]});
 if(place.caption)put('Distinction',place.caption,lines.place,[78,715,49],placePx,{...bold,color:place.rank?palette.places[place.rank]||'#fff8e9':palette.pale,in:direct?[set.fade,.5]:enter(0)});
 // The title stays where it is, and so does the line below it if it says the same again.
 if(from.kind==='winner')for(const item of items){
  const before=item.type==='text'&&sameIn(sceneOf(from),item);
  if(['!!Award title','Distinction'].includes(item.name)&&before&&before.y===item.y&&before.rows.every((row,i)=>row.text===item.rows[i]?.text))item.in=null
 }
 put('Winner name',name,lines.name,[77,710,94],namePx,{color:place.rank>1?palette.soft:'accent',pitch:1.12,in:enter(.12)});
 if(below)put('Programme',below,lines.below,[80,684,44],belowPx,{...bold,color:palette.warm,in:enter(.27)});
 if(text)items.push(textItem('Achievement',text.lines,[(centred?78+(714+room-text.width)/2:80)+shift,detailAt,text.width+8,Math.max(128,text.lines.length*Math.max(30,text.px*1.32))],text.px,{flow:text.flow,sans:true,align:set.textAlign,anchor:'t',color:palette.warm,in:enter(.42,set.lineFade*1.2)}));
 const shown=begin+Math.max(.6,.42*set.lines/.14+set.lineFade*1.2)+.03,still=direct&&set.wave?Math.max(shown,wave.out[0]+wave.out[1]):shown;
 return {name:award.title+' winner',back:'sky',items,transition:direct?{seconds:set.fade}:{morph:true,seconds:set.travel,settled:begin},rest:still,ready:begin+.45,full}
}
function balancedDetail(text,most,percent){
 const item={sans:true},parts=text.split(/\n+/).map(part=>part.trim()).filter(Boolean),wrap=(width,px)=>parts.flatMap(part=>wrapText(part,width,px,item));
 const large=scaled(22.7,percent),px=wrap(most,large).length<=5?large:scaled(20,percent);
 let width=most,lines=wrap(width,px);
 // A slightly narrower box keeps one short word from standing alone on the last line.
 for(let tries=width-20;tries>=Math.min(440,most*.66)&&lines.length>parts.length&&widthOf(lines.at(-1),px,item)<width*.3;tries-=20){
  const next=wrap(tries,px);
  if(next.length>lines.length)break;
  lines=next;width=tries
 }
 return {lines,px,width,flow:parts.map(text=>({text,px,color:palette.warm}))}
}
function pageScene({award,winner,page}){
 // The portrait and its ring stay from the slide before. The glints were in motion there, so they come back at rest.
 const set=tuned(award),{spot,shift,room}=stageFor(award,set),area=listArea(award,set),enter=[set.fade,.5],stays=page.number>1?null:enter,items=[...brandItems(set),...stageRing(spot,0,stays),stagePortrait(spot,winner)],bold={sans:true,bold:true};
 items.push(textItem('Page title',award.pagesTitle,[74+shift,area.title-34,690+room,68],fitted(award.pagesTitle,(page.total>1?560:700)+room,48*set.pageTitle/100),{align:'l',color:palette.pale,in:stays}));
 items.push(textItem('Award',award.title,[76+shift,area.award-16,694+room,32],fitted(award.title,725+room,22*set.pageAward/100,bold),{...bold,align:'l',color:palette.soft,in:stays}));
 // The name stands below the glow of the ring, and as wide as the edge of the slide allows it.
 const larger=set.pageName/100,widest=2*Math.min(spot.x-20,1260-spot.x,area.aside)/.94,role=[winner.program,phrase('recipient',model)].filter(Boolean).join(' '),line=role[0].toUpperCase()+role.slice(1);
 const rolePx=fitted(line,Math.min(430,widest),21.4*larger,{sans:true}),apart=45+(38+21.4)*(larger-1)*.38,nameAt=Math.min(spot.y+spot.d*.69+5.4+38*(larger-1)*inkShare,708-rolePx*inkShare-apart);
 items.push(textItem('Winner name',winner.name,[spot.x-255,nameAt-27,510,54],fitted(winner.name,Math.min(525,widest),38*larger),{color:palette.pale,in:stays}));
 items.push(textItem('Programme',line,[spot.x-208,nameAt+apart-15,415,30],rolePx,{sans:true,color:palette.soft,in:stays}));
 page.blocks.forEach((block,i)=>{
  const place={anchor:'t',align:'l',color:palette.pale,pitch:rowPitch,in:enter};
  items.push(textItem('Number '+(i+1),block.first?String(block.index+1).padStart(2,'0'):'…',[area.left-50,block.y,46,block.rows[0].px*rowPitch],scaled(26.7,set.list),place));
  items.push(textItem('Achievement '+(i+1),block.rows,[area.left,block.y,area.width+8,block.h],block.rows[0].px,{...place,sans:true,flow:block.flow}))
 });
 if(page.total>1)items.push(textItem('Page number',phrase('page',model,{page:page.number,pages:page.total}),[589+shift+room,area.title-13,150,26],18.7,{sans:true,color:palette.pale,in:enter}));
 // Nothing moves here, so the audience can read.
 return {name:award.title+' achievements '+page.number,back:'sky',calm:true,items,transition:{seconds:set.fade},rest:set.fade+.5,ready:set.fade+.2}
}
function titleScene({key,words:{small,title,text}}){
 const given=tuned(),items=[],logo=artwork.logo&&placeLogo(440*given.openLogo/100,118*given.openLogo/100,640,0,true),middle=logo?Math.max(97,14+logo.h/2):0,head=logo?middle+59*given.openLogo/100+4:40;
 // Logo at the top, then the title with its two lines, centred in the space that is left
 const write=set=>{
  const heading=balanced(title||' ',1176,scaled(112,set.openTitle),3,{},78.7*Math.min(1,set.openTitle/100)),tall=heading.lines.length*heading.px*1.12,lower=28*1.15*(set.openText/100-1),last=20.7*1.15*(set.openSmall/100-1);
  const below=text?62+lower+set.openGap:0,size=tall+below+(small?58+last+set.openGap:0);
  return {heading,tall,lower,last,below,size,gap:set.openGap,textPx:28*set.openText/100,smallPx:20.7*set.openSmall/100,fits:size<=700-head}
 };
 const set=settled(given,['openTitle','openText','openSmall','openGap'],set=>write(set).fits),{heading,tall,lower,last,below,size,gap,textPx,smallPx}=write(set);
 const top=limited(head+(670-head-size)*.4+set.openY,head,Math.max(head,700-size)),enter=delay=>[set.fade+delay,.7];
 if(logo)items.push({...logo,y:middle-logo.h/2,in:enter(0)});
 items.push(textItem('Title',heading.lines,[52,top,1176,tall],heading.px,{pitch:1.12,in:enter(.1)}));
 if(text)items.push(textItem('Subtitle',text,[74,top+tall+18+gap,1132,46+lower],fitted(text,1132,textPx,{sans:true}),{sans:true,color:palette.warm,in:enter(.35)}));
 if(small)items.push(textItem('Host',small,[92,top+tall+below+(text?20:24)+gap,1096,36+last],fitted(small,1096,smallPx,{sans:true,spacing:.07}),{sans:true,spacing:.07,color:palette.host,in:enter(.5)}));
 return {name:key==='opening'?'Opening':'Closing',back:'ribbons',items,transition:{seconds:set.fade},rest:set.fade+1.2,ready:set.fade+.2,full:set!==given}
}
// Seconds before a slide moves on by itself. 0 waits for the presenter.
function stayOf(slide){
 const set=slide.kind==='group'?lead():slide.kind==='title'?0:walk();
 return set&&Math.max(set,(sceneOf(slide).rest+.3)/rate())
}
const sceneKinds={group:groupScene,winner:winnerScene,page:pageScene,title:titleScene};
const sceneOf=slide=>slide.scene??=sceneKinds[slide.kind](slide);

// Painting
function faded(c,alpha,draw){
 if(alpha<=.001)return;
 c.save();c.globalAlpha*=Math.min(1,alpha);draw();c.restore()
}
function paintText(c,item){
 const heights=item.rows.map(row=>row.px*item.pitch),x=item.align==='l'?item.x:item.x+item.w/2;
 let y=item.anchor==='t'?item.y:item.y+(item.h-heights.reduce((a,b)=>a+b,0))/2;
 c.save();c.textAlign=item.align==='l'?'left':'center';c.textBaseline='middle';
 item.rows.forEach((row,i)=>{
  const middle=y+heights[i]/2;y+=heights[i];
  c.font=fontFor(row.px,item);c.letterSpacing=(item.spacing||0)*row.px+'px';c.fillStyle=row.color;c.shadowColor='transparent';
  if(row.color==='accent'){
   const shine=c.createLinearGradient(0,middle-row.px/2,0,middle+row.px/2);
   palette.shades.forEach((shade,k)=>shine.addColorStop([0,.45,1][k],shade));
   c.fillStyle=shine;c.shadowColor=palette.shadow+'88';c.shadowBlur=5;c.shadowOffsetY=2
  }
  c.fillText(row.text,x,middle,item.w+12)
 });
 c.restore()
}
const painters={
 text:paintText,
 logo:(c,{x,y,w,h})=>c.drawImage(artwork.logo,x,y,w,h),
 ring:(c,{x,y,d,turns,pace,phase,turn=0,lit=0},t)=>{
  const side=ringSide(d);
  c.save();c.translate(x,y);c.rotate(2*Math.PI*(turns?(pace?t/pace:0)+phase:turn));
  c.drawImage(turns?artwork.litRing:artwork.ring,-side/2,-side/2,side,side);
  if(lit)faded(c,lit,()=>{for(const at of litGlints)painters.glint(c,{x:0,y:0,d,at,sway:0,lag:0},0)});
  c.restore()
 },
 glint:(c,item,t)=>{const [x,y,side]=glintPlace(item,t);c.drawImage(artwork.glint,x-side/2,y-side/2,side,side)},
 photo:(c,{x,y,d,person})=>{
  const image=photos.get(person.id);
  c.save();c.beginPath();c.arc(x,y,d/2,0,2*Math.PI);c.clip();
  if(image)c.drawImage(image,x-d/2,y-d/2,d,d);else{c.fillStyle=palette.base;c.fill()}
  c.restore();c.beginPath();c.strokeStyle=palette.edge;c.lineWidth=1.5;c.arc(x,y,d/2,0,2*Math.PI);c.stroke()
 }
};
const isRing=item=>item.type==='ring'||item.type==='glint';
// The same name on two slides means the same thing. PowerPoint takes it along as well, if the name starts with two exclamation marks.
const sameIn=(scene,item)=>scene.items.find(other=>other.name===item.name);
// The winner on the way to the stage. The ring comes along, ends its turn and puts out its two glints.
// "Turned" is how long it has been turning in the lineup, and "length" how long the way takes.
function paintTraveller(c,old,item,t,{turned,length}){
 const p=travel(t,length),place={x:mix(old.x,item.x,p),y:mix(old.y,item.y,p),d:mix(old.d,item.d,p)};
 if(item.type==='photo'){painters.photo(c,{...item,...place});return}
 const turn=seconds=>(old.pace?Math.max(0,seconds)/old.pace:0)+old.phase;
 painters.ring(c,{...place,turn:mix(turn(turned+t),Math.round(turn(turned)),p),lit:1-p})
}
// How much of an item can be seen at a moment
const presence=(item,t)=>(item.in?fade(t,...item.in):1)*(item.out?1-fade(t,...item.out):1);
// Something can grow while it comes in, or until it is gone. It slows down towards the end.
const growth=({in:[start,length],out})=>[start,out?out[0]+out[1]-start:length];
function grown(item,t){
 const [start,length]=growth(item),k=Math.min(1,Math.max(0,(t-start)/length));
 return {...item,d:item.d*mix(...item.size,k*(2-k))}
}
// Draw a slide at a moment. A still shows everything in its place. "Turned" is how long the slide before was on screen.
function paintSlide(c,slide,t,{still=false,film=null,turned=0}={}){
 const scene=sceneOf(slide),{morph,seconds}=scene.transition,old=!still&&morph&&t<seconds?sceneOf(slide.from):null;
 // Rings and glints start to move when the transition is over. Those of the lineup go on until they are gone.
 const clock=scene.calm?0:Math.max(0,t-seconds),spinning=old?turned-old.transition.seconds:0,oldClock=Math.max(0,spinning+t);
 // After an early press, nominees who had not appeared yet stay away.
 const seen=item=>presence(item,turned||old.rest);
 // An own video comes in behind the winner as the portrait arrives. It can have a ring of its own, and then the gold one fades away.
 const own=film?.own,filmed=!film?0:own&&morph&&!still?fade(t,seconds-.65,.6):1;
 c.drawImage(artwork[scene.back],0,0,1280,720);
 if(filmed)faded(c,filmed,()=>cover(c,film.player,1280,720));
 for(const item of old?.items||[])if(!sameIn(scene,item))faded(c,seen(item)*leaves(t,seconds),()=>painters[item.type](c,item,oldClock));
 for(const item of scene.items){
  if(still&&item.live)continue;   // Only for the show
  const before=old&&!item.brand&&sameIn(old,item),shown=own&&model.look.filmRing&&isRing(item)?1-filmed:1;
  if(before)faded(c,shown*mix(seen(before),1,travel(t,seconds)),()=>paintTraveller(c,before,item,t,{turned:spinning,length:seconds}));
  else faded(c,shown*(still?1:presence(item,t)),()=>painters[item.type](c,item.size&&!still?grown(item,t):item,clock))
 }
}
