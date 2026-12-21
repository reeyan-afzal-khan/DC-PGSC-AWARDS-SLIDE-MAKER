'use strict';
// One description per slide. The preview, the video and the PowerPoint file all draw from it, so they match.
// Positions are pixels on a 1280 x 720 slide. Times are seconds from the start of the slide.
const smooth=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x)),fade=(t,start,length)=>smooth((t-start)/length);
const mix=(a,b,k)=>a+(b-a)*k;
// PowerPoint's speeding up and slowing down, here for the first 24% and the last 64% of a movement.
const glide=x=>(x=Math.min(1,Math.max(0,x)),x<.24?x*x/.2688:x<.36?(x-.12)/.56:1-(1-x)**2/.7168);
const turnSeconds=20;   // One turn of a gold ring

// Measuring. Sizes are rounded down to half a point so PowerPoint can use the same ones.
const headingFamily=()=>'"'+model.look.font+'",Georgia,"Times New Roman",serif';
const fontFor=(px,item={})=>(item.bold?'bold ':'')+px+'px '+(item.sans?'Arial,sans-serif':headingFamily());
const ruler=document.createElement('canvas').getContext('2d');
function widthOf(text,px,item){
 ruler.font=fontFor(px,item);ruler.letterSpacing=(item?.spacing||0)*px+'px';   // Spacing is a share of the text size
 return ruler.measureText(text).width
}
const snap=px=>Math.floor(px*1.5+1e-6)/1.5;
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
// Use as few lines as possible, then make them similar in length. A text wider than "single" takes at least two.
function balanced(text,width,px,most,item,least=px*.6,single=width){
 // Short joining words stay at the end of a line.
 text=text.replace(/ (and|or|of|for|the|in|to|&)(?= )/gi,'\u00a0$1');
 let size=snap(px),lines=wrapText(text,width*.95,size,item);
 while(lines.length>most&&size>least){size=snap(size-1);lines=wrapText(text,width*.95,size,item)}
 const count=Math.max(lines.length,widthOf(text,size,item)>single?2:1);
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
// Name and programme below each photo. A long name takes two lines before it becomes hard to read.
function captionFor(name,[,y,d,w],rows,count){
 const narrow=rows===1&&count>5,most=rows===3?20:narrow?22.7:w<240?23.4:rows===2?25.4:29.4;
 let lines=[name],px=fitted(name,w,most);
 if(narrow||px<(rows===3?15:18.6)){lines=nameLines(name);px=Math.min(...lines.map(line=>fitted(line,w,most)))}
 const two=lines.length>1,top=y+d/2+[0,18,9,6][rows],h=[[],[42,59],[34,46],[24,37]][rows][+two];
 return {lines,px,top,h,below:top+h+(rows===1?2:0)}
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
function brandItems(){
 const items=artwork.logo?[{...placeLogo(240,73,40,10),brand:true}]:[],style={spacing:.156,brand:true};
 if(model.event.trim()){
  // A long label grows to the left.
  const px=fitted(model.event,640,21.4,style),w=Math.max(293,widthOf(model.event,px,style)+12);
  items.push(textItem('Event',model.event,[1245-w,30,w,42],px,style))
 }
 return items
}
const stagePhoto=[984,350,340];
const ringSide=d=>d*24/17;

function groupScene(slide){
 const {award,people,winner,ordered}=slide,n=people.length,style=displayFor(award).layout,rows=rowsFor(n,style),boxes=layout(n,style),items=brandItems();
 const captions=people.map((person,i)=>captionFor(person.name,boxes[i],rows,n)),roleHeight=rows===3?20:26;
 // The announcement stands below the photos. Where they leave no room, it replaces the second heading. A ranked award names the place.
 const cue=announcement(award,winner,ordered||[],model).trim(),announces=!!cue,below=rows===1?630:664,crowded=Math.max(0,...captions.map(caption=>caption.below+roleHeight))>below+6;
 const [first,second]=award.note?[107,150]:rows===1&&!announces?[142,191]:[110,159];
 const step=staggerFor(n),last=.51+step*Math.max(0,n-1),heading=[280,second-23,720,46];
 items.push(textItem('Category',award.title,[30,first-29,1220,58],fitted(award.title,1200,44),{in:[0,.8]}));
 if(award.heading)items.push(textItem('Nominees',award.heading,heading,32,{in:[.2,.64],out:announces&&crowded?[last+.5,.4]:null,color:soft,spacing:.083}));
 if(award.note)items.push(textItem('Note',award.note,[240,169,800,24],fitted(award.note,800,18.7,{sans:true}),{in:[.2,.64],color:soft,sans:true}));
 // The rings are there from the start. The people appear in them one after another.
 people.forEach((person,i)=>{
  const [x,y,d,w]=boxes[i],chosen=person.id===winner?.id,caption=captions[i],number=' '+(i+1),start=.51+step*i;
  items.push({type:'ring',name:'Ring'+number,x,y,d,phase:i%4/4});
  items.push({type:'photo',name:chosen?'!!Selected portrait':'Portrait'+number,person,x,y,d,in:[start,.9],chosen});
  items.push(textItem('Name'+number,caption.lines,[x-w/2,caption.top,w,caption.h],caption.px,{pitch:1.14,in:[start+.27,.71]}));
  const role=person.program||person.organisation||model.organisation,small={sans:true,color:soft};
  if(role)items.push(textItem('Programme'+number,role,[x-w/2,caption.below,w,roleHeight],fitted(role,w,[0,18.7,16.7,14][rows],small),{...small,in:[start+.35,.57]}))
 });
 if(!n)items.push(textItem('Hint','Add nominees to preview the reveal',[180,350,920,50],29,{sans:true,color:soft}));
 if(announces)items.push(textItem('Announcement',cue,crowded?heading:[60,below,1160,46],fitted(cue,crowded?700:1120,29.4),{in:[last+.81,.61],swapped:crowded}));
 return {name:award.title+' nominees',back:'sky',items,transition:{seconds:.32},rest:last+(announces?1.42:.98),ready:.6}
}
function winnerScene(slide){
 const {award,winner,ordered,from:group,morph}=slide,place=placement(winner,ordered,award,model),items=brandItems(),bold={sans:true,bold:true};
 const [x,y,d]=stagePhoto,index=group?group.people.findIndex(person=>person.id===winner.id):0;
 const from=group?layout(group.people.length,displayFor(award).layout)[index].slice(0,3):null;
 // Text follows the portrait. Without a portrait that moves, it is there from the start.
 const start=morph?1.55:0,enter=(delay,length)=>group?[start+delay,length]:null;
 const title=balanced(award.title,722,33.4,2,bold,27,480),three=title.lines.length>2;
 // The ring waits for the portrait, which lands in it.
 items.push({type:'ring',name:'!!Gold ring',x,y,d,phase:0,in:morph?[.4,.7]:null});
 items.push({type:'photo',name:'!!Selected portrait',person:winner,x,y,d,from,in:group&&!morph?[0,.34]:null});
 items.push(textItem('!!Award title',title.lines,[78,three?112:120,722,three?120:108],title.px,{...bold,align:'l',color:'#f3f7fc',in:morph?[.6,.91]:null}));
 if(place.caption)items.push(textItem('Distinction',place.caption,[78,246,715,49],fitted(place.caption,725,place.px,bold),{...bold,align:'l',color:place.color||palette.pale,in:enter(0,.52)}));
 const most=place.rank===1?54.7:49.4;
 let lines=[winner.name],px=fitted(winner.name,740,most);
 if(px<35){lines=nameLines(winner.name);px=Math.min(...lines.map(line=>fitted(line,740,37.4)))}
 items.push(textItem('Winner name',lines,[77,292,710,94],px,{align:'l',color:place.rank>1?soft:'accent',pitch:1.12,in:enter(0,.52)}));
 const below=sublineOf(winner,award),detail=detailOf(winner,award);
 if(below)items.push(textItem('Programme',below,[80,389,684,44],fitted(below,715,24,bold),{...bold,align:'l',color:warm,in:enter(.19,.525)}));
 if(detail){
  const text=balancedDetail(detail);
  items.push(textItem('Achievement',text.lines,[80,449,text.width+8,Math.max(128,text.lines.length*30)],text.px,{flow:text.flow,sans:true,align:'l',anchor:'t',color:warm,in:enter(.37,.64)}))
 }
 // What leaves while the portrait grows. PowerPoint does this by itself.
 const leaving=morph?sceneOf(group).items.filter(item=>!item.chosen&&!item.out&&!item.brand):[];
 return {name:award.title+' winner',back:'sky',items,leaving,transition:{morph,seconds:morph?1.55:.32},travel:morph?1.55:group?1.2:0,rest:morph?2.56:group?1.2:.32,ready:morph?1.85:.6}
}
function balancedDetail(text){
 const item={sans:true},parts=text.split(/\n+/).map(part=>part.trim()).filter(Boolean),wrap=(width,px)=>parts.flatMap(part=>wrapText(part,width,px,item));
 const px=wrap(668,22.7).length<=5?22.7:20;
 let width=668,lines=wrap(width,px);
 // A slightly narrower box keeps one short word from standing alone on the last line.
 for(let tries=width-20;tries>=440&&lines.length>parts.length&&widthOf(lines.at(-1),px,item)<width*.3;tries-=20){
  const next=wrap(tries,px);
  if(next.length>lines.length)break;
  lines=next;width=tries
 }
 return {lines,px,width,flow:parts.map(text=>({text,px,color:warm}))}
}
function pageScene({award,winner,page}){
 const [x,y,d]=stagePhoto,items=brandItems(),bold={sans:true,bold:true};
 items.push({type:'ring',name:'!!Gold ring',x,y,d,phase:0},{type:'photo',name:'!!Selected portrait',person:winner,x,y,d});
 items.push(textItem('Page title',award.pagesTitle,[74,107,690,68],fitted(award.pagesTitle,page.total>1?560:700,48),{align:'l',color:palette.pale}));
 items.push(textItem('Award',award.title,[76,172,694,32],fitted(award.title,725,22,bold),{...bold,align:'l',color:soft}));
 items.push(textItem('Winner name',winner.name,[729,551,510,54],fitted(winner.name,525,38),{color:palette.pale}));
 const role=[winner.program,'award recipient'].filter(Boolean).join(' ');
 items.push(textItem('Programme',role[0].toUpperCase()+role.slice(1),[776,608,415,30],fitted(role,430,21.4,{sans:true}),{sans:true,color:soft}));
 page.blocks.forEach((block,i)=>{
  const place={anchor:'t',align:'l',color:palette.pale,pitch:rowPitch};
  items.push(textItem('Number '+(i+1),block.first?String(block.index+1).padStart(2,'0'):'…',[76,block.y,46,block.rows[0].px*rowPitch],26.7,place));
  items.push(textItem('Achievement '+(i+1),block.rows,[126,block.y,listWidth+8,block.h],block.rows[0].px,{...place,sans:true,flow:block.flow}))
 });
 if(page.total>1)items.push(textItem('Page number','Page '+page.number+' of '+page.total,[589,128,150,26],18.7,{sans:true,color:palette.pale}));
 // Nothing moves here, so the audience can read.
 return {name:award.title+' achievements '+page.number,back:'sky',calm:true,items,transition:{seconds:.32},rest:.32,ready:.6}
}
function titleScene({key,words:{small,title,text}}){
 const items=[],logo=!!artwork.logo,heading=balanced(title||' ',1176,112,3,{},78.7),tall=heading.lines.length*heading.px*1.12,left=720-(logo?160:40);
 // Logo at the top, then the title with its two lines, centred in the space that is left
 const size=tall+(text?62:0)+(small?58:0),top=720-left+(left-50-size)*.4;
 if(logo)items.push(placeLogo(440,118,640,97,true));
 items.push(textItem('Title',heading.lines,[52,top,1176,tall],heading.px,{pitch:1.12}));
 if(text)items.push(textItem('Subtitle',text,[74,top+tall+18,1132,46],fitted(text,1132,28,{sans:true}),{sans:true,color:warm}));
 if(small)items.push(textItem('Host',small,[92,top+tall+(text?82:24),1096,36],fitted(small,1096,20.7,{sans:true,spacing:.07}),{sans:true,spacing:.07,color:palette.host}));
 return {name:key==='opening'?'Opening':'Closing',back:'ribbons',items,transition:{seconds:.32},rest:.32,ready:.6}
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
 ring:(c,{x,y,d,phase},t)=>{
  const side=ringSide(d);
  c.save();c.translate(x,y);c.rotate(2*Math.PI*(t/turnSeconds+phase));c.drawImage(artwork.ring,-side/2,-side/2,side,side);c.restore()
 },
 photo:(c,{x,y,d,person})=>{
  const image=photos.get(person.id);
  c.save();c.beginPath();c.arc(x,y,d/2,0,2*Math.PI);c.clip();
  if(image)c.drawImage(image,x-d/2,y-d/2,d,d);else{c.fillStyle=palette.base;c.fill()}
  c.restore();c.beginPath();c.strokeStyle=palette.edge;c.lineWidth=1.5;c.arc(x,y,d/2,0,2*Math.PI);c.stroke()
 }
};
// Draw a slide at a moment. A still shows everything in its place. Rings keep turning from one slide to the next.
function paintSlide(c,slide,t,{still=false,film=null,turned=0}={}){
 const scene=sceneOf(slide),{transition,travel}=scene,move=still||!travel?1:transition.morph?smooth(t/travel):glide(t/travel);
 const turning=scene.calm?0:t+turned,filmed=!film?0:still||!film.own?1:fade(t,0,transition.seconds);
 c.drawImage(artwork[scene.back],0,0,1280,720);
 if(filmed)faded(c,filmed,()=>cover(c,film.player,1280,720));
 if(!still)for(const item of scene.leaving||[])faded(c,1-fade(t,0,.8),()=>painters[item.type](c,item,turning));
 for(const item of scene.items){
  if(still&&item.swapped)continue;
  let alpha=(still||!item.in?1:fade(t,...item.in))*(still||!item.out?1:1-fade(t,...item.out)),shown=item;
  if(item.type==='ring'&&film?.own&&model.look.filmRing)alpha*=1-filmed;
  if(item.from&&move<1){
   const [x,y,d]=item.from;
   shown={...item,x:mix(x,item.x,move),y:mix(y,item.y,move),d:mix(d,item.d,move)}
  }
  faded(c,alpha,()=>painters[item.type](c,shown,turning))
 }
}
