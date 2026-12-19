'use strict';
// One description per slide. The preview, the video and the PowerPoint file all draw from it, so they match.
// Positions are pixels on a 1280 x 720 slide. Times are seconds from the start of the slide.
const smooth=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x)),fade=(t,start,length)=>smooth((t-start)/length);
const mix=(a,b,k)=>a+(b-a)*k;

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
 for(const word of text.split(/\s+/).filter(Boolean)){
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
 let size=snap(px),lines=wrapText(text,width*.95,size,item);
 while(lines.length>most&&size>least){size=snap(size-1);lines=wrapText(text,width*.95,size,item)}
 let low=width*.3,high=width*.95;
 while(high-low>6){
  const middle=(low+high)/2,tries=wrapText(text,middle,size,item);
  if(tries.length>lines.length||tries.join(' ')!==lines.join(' '))low=middle;else high=middle
 }
 return {lines:wrapText(text,high,size,item),px:size}
}
function nameLines(name){
 const parts=name.trim().split(/\s+/);
 if(parts.length<2)return [name];
 const widest=lines=>Math.max(...lines.map(line=>line.length));
 return parts.slice(1).map((_,i)=>[parts.slice(0,i+1).join(' '),parts.slice(i+1).join(' ')]).sort((a,b)=>widest(a)-widest(b))[0]
}
// Name and programme below each photo. A long name takes two lines before it becomes hard to read.
function captionFor(name,[,y,d,w],rows,count){
 const narrow=rows===1&&count>5,most=rows===3?20:rows===2?25.4:narrow?22.7:count<5?29.4:25.4;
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
 const items=artwork.logo?[placeLogo(240,73,40,10)]:[],style={spacing:.156};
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
 const {award,people,winner,still}=slide,n=people.length,style=displayFor(award).layout,rows=rowsFor(n,style),boxes=layout(n,style);
 const cue=slide.cue?cueTimes(slide.lead):null,lift=award.note?[107,150]:[110,159];
 const enter=still?null:[.05,.58],items=brandItems();
 const heading={in:enter,out:cue?.heading};
 items.push(textItem('Category',award.title,[30,lift[0]-29,1220,58],fitted(award.title,1200,44),heading));
 if(award.heading)items.push(textItem('Nominees',award.heading,[280,lift[1]-23,720,46],32,{...heading,color:soft,spacing:.083}));
 if(award.note)items.push(textItem('Note',award.note,[240,169,800,24],fitted(award.note,800,18.7,{sans:true}),{...heading,color:soft,sans:true}));
 people.forEach((person,i)=>{
  const [x,y,d,w]=boxes[i],chosen=person.id===winner?.id,caption=captionFor(person.name,boxes[i],rows,n);
  const leave=cue?.roster,number=chosen?'':' '+(i+1);
  items.push({type:'ring',name:chosen?'!!Gold ring':'Ring'+number,x,y,d,phase:i*.96,in:enter,out:chosen?null:leave});
  items.push({type:'photo',name:chosen?'!!Selected portrait':'Portrait'+number,person,x,y,d,in:enter,out:chosen?null:leave});
  items.push(textItem('Name '+(i+1),caption.lines,[x-w/2,caption.top,w,caption.h],caption.px,{pitch:1.14,in:still?null:[.31,.52],out:leave}));
  const below=person.program||person.organisation||model.organisation,small={sans:true,color:soft};
  if(below)items.push(textItem('Programme '+(i+1),below,[x-w/2,caption.below,w,rows===3?20:26],fitted(below,w,[0,18.7,16.7,14][rows],small),{...small,in:still?null:[.38,.51],out:leave}))
 });
 if(!n)items.push(textItem('Hint','Add nominees to preview the reveal',[180,350,920,50],29,{sans:true,color:soft}));
 // In PowerPoint the announcement waits below the slide, clear of the portraits, until its moment.
 if(cue)items.push(textItem('Announcement',model.cue,[60,64,1160,120],fitted(model.cue,1120,48),{in:cue.appear,out:cue.dissolve,park:750}));
 return {name:award.title+' nominees',items,transition:{seconds:still?.4:.78},rest:still?0:.95,ready:slide.waits||!winner?.6:Infinity}
}
function winnerScene(slide){
 const {award,winner,people,ordered,morph}=slide,place=placement(winner,ordered,award,model),index=people.findIndex(p=>p.id===winner.id);
 const [x,y,d]=stagePhoto,box=layout(people.length,displayFor(award).layout)[index]||stagePhoto,from=morph?box.slice(0,3):null;
 // The slide either follows the portrait from the group or fades in quickly.
 const at=(moving,quick=null)=>morph?moving:quick,items=brandItems(),bold={sans:true,bold:true};
 const title=balanced(award.title,722,34.7,2,bold,27),three=title.lines.length>2;
 items.push({type:'ring',name:'!!Gold ring',x,y,d,phase:index*.96,from});
 items.push({type:'photo',name:'!!Selected portrait',person:winner,x,y,d,from});
 items.push(textItem('Award title',title.lines,[78,three?112:120,722,three?120:108],title.px,{...bold,align:'l',color:soft,pitch:1.21,in:at([.6,.91])}));
 if(place.caption)items.push(textItem('Distinction',place.caption,[78,246,715,49],fitted(place.caption,725,place.px,bold),{...bold,align:'l',color:place.color,in:at([1.1,.61])}));
 const most=place.rank>1?49.4:54.7;
 let lines=[winner.name],px=fitted(winner.name,740,most);
 if(px<35){lines=nameLines(winner.name);px=Math.min(...lines.map(line=>fitted(line,740,37.4)))}
 items.push(textItem('Winner name',lines,[77,297,710,87],px,{align:'l',color:place.rank>1?soft:'accent',pitch:1.12,in:at([1.55,.51],[.45,.5])}));
 const below=sublineOf(winner,award),detail=detailOf(winner,award);
 if(below)items.push(textItem('Programme',below,[80,387,682,43],fitted(below,715,24,bold),{...bold,align:'l',color:soft,in:at([1.73,.52],[.6,.5])}));
 if(detail){
  const text=balancedDetail(detail);
  items.push(textItem('Achievement',text.lines,[80,449,text.width+8,Math.max(128,text.lines.length*30)],text.px,{flow:text.flow,sans:true,align:'l',anchor:'t',color:soft,pitch:1.28,in:at([1.92,.6],[.75,.6])}))
 }
 return {name:award.title+' winner',items,transition:{morph,seconds:morph?1.55:.7},film:morph?1.48:.5,rest:morph?2.55:1.4,ready:morph?2.55:.6}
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
 return {lines,px,width,flow:parts.map(text=>({text,px,color:soft}))}
}
function pageScene({award,winner,page}){
 const [x,y,d]=stagePhoto,items=brandItems(),bold={sans:true,bold:true};
 items.push({type:'ring',name:'!!Gold ring',x,y,d,phase:0},{type:'photo',name:'!!Selected portrait',person:winner,x,y,d});
 items.push(textItem('Page title',award.pagesTitle,[74,107,690,68],fitted(award.pagesTitle,page.total>1?560:700,48),{align:'l'}));
 items.push(textItem('Award',award.title,[76,172,694,32],fitted(award.title,725,22,bold),{...bold,align:'l',color:soft}));
 items.push(textItem('Winner name',winner.name,[729,550,510,56],fitted(winner.name,525,38)));
 const role=[winner.program,'award recipient'].filter(Boolean).join(' ');
 items.push(textItem('Programme',role[0].toUpperCase()+role.slice(1),[776,608,415,30],fitted(role,430,21.4,{sans:true}),{sans:true,color:soft}));
 page.blocks.forEach((block,i)=>{
  const start={in:[.1+(i+1)*.12,.5],anchor:'t',align:'l',pitch:rowPitch};
  items.push(textItem('Number '+(i+1),block.first?String(block.index+1).padStart(2,'0'):'…',[76,block.y,46,block.rows[0].px*rowPitch],26.7,start));
  items.push(textItem('Achievement '+(i+1),block.rows,[126,block.y,listWidth+8,block.h],block.rows[0].px,{...start,sans:true,flow:block.flow}))
 });
 if(page.total>1)items.push(textItem('Page number','Page '+page.number+' of '+page.total,[640,128,130,26],18.7,{sans:true,align:'ctr'}));
 return {name:award.title+' achievements '+page.number,items,transition:{seconds:.8},staged:true,rest:.7+page.blocks.length*.12,ready:.6}
}
function titleScene({key,words:{small,title,text}}){
 const items=[],logo=!!artwork.logo,heading=balanced(title||' ',1130,76,2,{},44),tall=heading.lines.length*heading.px*1.12;
 const top=(logo?430:350)-tall/2;
 if(logo)items.push(placeLogo(440,150,640,185,true));
 if(small)items.push(textItem('Section',small.toUpperCase(),[90,top-58,1100,36],fitted(small.toUpperCase(),1150,22.7,{sans:true,bold:true,spacing:.132}),{sans:true,bold:true,spacing:.132,color:soft,in:[.3,.6]}));
 items.push(textItem('Title',heading.lines,[60,top,1160,tall],heading.px,{pitch:1.12,in:[.15,.7]}));
 items.push({type:'rule',name:'Rule',x:560,y:top+tall+22,w:160,h:2,in:[.45,.6]});
 if(text)items.push(textItem('Subtitle',text,[90,top+tall+44,1100,42],fitted(text,1150,28,{sans:true}),{sans:true,color:soft,in:[.55,.6]}));
 return {name:key==='opening'?'Opening':'Closing',items,transition:{seconds:.8},rest:1.2,ready:.6}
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
 rule:(c,{x,y,w,h})=>{c.fillStyle=palette.edge;c.fillRect(x,y,w,h)},
 ring:(c,{x,y,d,phase},t)=>{
  const side=ringSide(d);
  c.save();c.translate(x,y);c.rotate(.46*t+phase);c.drawImage(artwork.ring,-side/2,-side/2,side,side);c.restore()
 },
 photo:(c,{x,y,d,person})=>{
  const image=photos.get(person.id);
  c.save();c.beginPath();c.arc(x,y,d/2,0,2*Math.PI);c.clip();
  if(image)c.drawImage(image,x-d/2,y-d/2,d,d);else{c.fillStyle=palette.base;c.fill()}
  c.restore();c.beginPath();c.strokeStyle=palette.edge;c.lineWidth=1.5;c.arc(x,y,d/2,0,2*Math.PI);c.stroke()
 }
};
// Draw a slide at a moment. A still shows everything except the announcement. Rings keep turning from one slide to the next.
function paintSlide(c,slide,t,{still=false,film=null,turned=0}={}){
 const scene=sceneOf(slide),move=still?1:smooth(t/scene.transition.seconds),filmed=film&&scene.film?still?1:fade(t,scene.film,.45):0;
 c.drawImage(artwork.sky,0,0,1280,720);
 if(filmed)faded(c,filmed,()=>cover(c,film,1280,720));
 for(const item of scene.items){
  if(still&&item.park)continue;
  let alpha=(still||!item.in?1:fade(t,...item.in))*(still||!item.out?1:1-fade(t,...item.out)),shown=item;
  if(item.type==='ring'&&filmed&&model.look.filmRing)alpha*=1-filmed;
  if(item.from&&move<1){
   const [x,y,d]=item.from;
   shown={...item,x:mix(x,item.x,move),y:mix(y,item.y,move),d:mix(d,item.d,move)}
  }
  faded(c,alpha,()=>painters[item.type](c,shown,t+turned))
 }
}
