'use strict';
// Editable PowerPoint slides, built from the same descriptions as the preview.
const slideType='application/vnd.openxmlformats-officedocument.presentationml.slide+xml';
const packageRel='http://schemas.openxmlformats.org/package/2006/relationships';
const drawingNs='xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="'+officeRel+'" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const p14='xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main"';
const xmlHead='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const relFile=key=>key.replace(/([^/]+)$/,'_rels/$1.rels');
const notesType='application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml';
const mediaTypes={jpg:'image/jpeg',png:'image/png',...mimeTypes};
const relation=({id,type,target})=>'<Relationship Id="'+id+'" Type="'+(type.startsWith('http')?type:officeRel+'/'+type)+'" Target="'+target+'"/>';
const relations=list=>xmlHead+'<Relationships xmlns="'+packageRel+'">'+list.map(relation).join('')+'</Relationships>';
const colourXml=colour=>'<a:srgbClr val="'+colour.slice(1).toUpperCase()+'"/>';
function fillXml(colour){
 if(colour!=='accent')return '<a:solidFill>'+colourXml(colour)+'</a:solidFill>';
 return '<a:gradFill><a:gsLst>'+palette.stops.map(([at,shade])=>'<a:gs pos="'+at*1000+'">'+colourXml(shade)+'</a:gs>').join('')+'</a:gsLst><a:lin ang="5400000"/></a:gradFill>'
}

// Animation. Automatic effects start with the slide and wait for their own delay. The others wait for the presenter.
function timingXml({effects,press,media}){
 if(!effects.length&&!media.length)return '';
 let last=2;const id=()=>++last,ms=s=>Math.max(1,Math.round(s*1000)),shape=spid=>'<p:tgtEl><p:spTgt spid="'+spid+'"/></p:tgtEl>';
 const visible=(spid,value,delay)=>'<p:set><p:cBhvr><p:cTn id="'+id()+'" dur="1" fill="hold"><p:stCondLst><p:cond delay="'+delay+'"/></p:stCondLst></p:cTn>'+shape(spid)+
  '<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="'+value+'"/></p:to></p:set>';
 const dissolve=(spid,way,length)=>'<p:animEffect transition="'+way+'" filter="fade"><p:cBhvr><p:cTn id="'+id()+'" dur="'+ms(length)+'"/>'+shape(spid)+'</p:cBhvr></p:animEffect>';
 const call=(e,command)=>'<p:cmd type="call" cmd="'+command+'"><p:cBhvr><p:cTn id="'+id()+'" dur="1" fill="hold"/>'+shape(e.spid)+'</p:cBhvr></p:cmd>';
 // Move a shape by a formula, in which $ runs from 0 to 1 and #ppt_x is the place of the shape on the slide.
 const move=(e,name,formula)=>'<p:anim calcmode="lin" valueType="num"><p:cBhvr><p:cTn id="'+id()+'" dur="'+ms(e.length)+'" fill="hold"/>'+shape(e.spid)+'<p:attrNameLst><p:attrName>'+name+'</p:attrName></p:attrNameLst></p:cBhvr>'+
  '<p:tavLst><p:tav tm="0" fmla="#'+name+formula+'"><p:val><p:fltVal val="0"/></p:val></p:tav><p:tav tm="100000"><p:val><p:fltVal val="1"/></p:val></p:tav></p:tavLst></p:anim>';
 const number=v=>(v<0?'-':'+')+Math.abs(v).toFixed(5);
 const kinds={
  entrance:{preset:10,type:'entr',body:e=>visible(e.spid,'visible',0)+dissolve(e.spid,'in',e.length)},
  exit:{preset:10,type:'exit',body:e=>dissolve(e.spid,'out',e.length)+visible(e.spid,'hidden',ms(e.length)-1)},
  spin:{preset:8,type:'emph',body:e=>'<p:animRot by="'+Math.round((e.turns||1)*21600000)+'"><p:cBhvr><p:cTn id="'+id()+'" dur="'+ms(e.length)+'" fill="hold"/>'+shape(e.spid)+'<p:attrNameLst><p:attrName>r</p:attrName></p:attrNameLst></p:cBhvr></p:animRot>'},
  // A glint glides along its ring and back.
  glide:{preset:0,type:'emph',body:({item,...e})=>{
   const r=ringSide(item.d)*glintOrbit,rest=glintAngle(item,0)*radians,angle='('+(item.at*radians).toFixed(5)+number(item.sway*radians)+'*sin('+((e.turns||1)*2*Math.PI).toFixed(5)+'*$'+number(item.lag*radians)+'))';
   return move(e,'ppt_x','+'+(r/1280).toFixed(5)+'*(sin'+angle+number(-Math.sin(rest))+')')+move(e,'ppt_y','-'+(r/720).toFixed(5)+'*(cos'+angle+number(-Math.cos(rest))+')')
  }},
  play:{preset:1,type:'mediacall',body:e=>call(e,'playFrom(0.0)')},
  stop:{preset:3,type:'mediacall',body:e=>call(e,'stop')}
 };
 const effect=(e,first='withEffect')=>{
  const kind=kinds[e.kind];
  return '<p:par><p:cTn id="'+id()+'" presetID="'+kind.preset+'" presetClass="'+kind.type+'" presetSubtype="0"'+(e.endless?' repeatCount="indefinite"':'')+' fill="hold"'+(e.group==null?'':' grpId="'+e.group+'"')+' nodeType="'+first+'">'+
   '<p:stCondLst><p:cond delay="'+Math.round((e.delay||0)*1000)+'"/></p:stCondLst><p:childTnLst>'+kind.body(e)+'</p:childTnLst></p:cTn></p:par>'
 };
 // One group for everything that runs by itself, and one for the presenter's press.
 const group=(automatic,list)=>'<p:par><p:cTn id="'+id()+'" fill="hold"><p:stCondLst><p:cond delay="indefinite"/>'+(automatic?'<p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond>':'')+'</p:stCondLst><p:childTnLst><p:par><p:cTn id="'+id()+'" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'+
  list.map((e,i)=>effect(e,automatic||i?'withEffect':'clickEffect')).join('')+'</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>';
 const steps=group(true,effects)+(press.length?group(false,press):'');
 const nodes=media.map(({kind,spid,level})=>kind==='video'?
  '<p:video><p:cMediaNode mute="1"><p:cTn id="'+id()+'" repeatCount="indefinite" fill="hold" display="0"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst></p:cTn>'+shape(spid)+'</p:cMediaNode></p:video>':
  '<p:audio><p:cMediaNode vol="'+level+'" showWhenStopped="0"><p:cTn id="'+id()+'" repeatCount="indefinite" fill="hold" display="0"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:endCondLst><p:cond evt="onStopAudio" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:endCondLst></p:cTn>'+shape(spid)+'</p:cMediaNode></p:audio>').join('');
 const builds=effects.filter(e=>e.group!=null).map(e=>'<p:bldP spid="'+e.spid+'" grpId="'+e.group+'"/>').join('');
 return '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>'+steps+
  '</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>'+
  nodes+'</p:childTnLst></p:cTn></p:par></p:tnLst>'+(builds?'<p:bldLst>'+builds+'</p:bldLst>':'')+'</p:timing>'
}
function transitionXml({morph,seconds},after){
 const length=Math.round(seconds*1000/rate()),advance=' advClick="1"'+(after?' advTm="'+Math.round(after*1000)+'"':'');
 const open='<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" '+p14,fallback=speed=>'<mc:Fallback><p:transition spd="'+speed+'"'+advance+'><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>';
 return morph?
  open+' xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main"><mc:Choice Requires="p159"><p:transition spd="slow" p14:dur="'+length+'"'+advance+'><p159:morph option="byObject"/></p:transition></mc:Choice>'+fallback('med'):
  open+'><mc:Choice Requires="p14"><p:transition spd="fast" p14:dur="'+length+'"'+advance+'><p:fade/></p:transition></mc:Choice>'+fallback('fast')
}
// PowerPoint cannot turn music down on a press. Seven copies that stop one after another sound like a fade.
const fadeSteps=[.235,.225,.2,.175,.11,.04,.015],fadeGap=.155;

// One slide: shapes, animation and the files it needs
function slideParts(slide,{unit,names,hold,neutral,painted}){
 const scene=sceneOf(slide),emu=v=>Math.round(v*unit),scale=unit/9525,rels=[],shapes=[],effects=[],press=[],media=[],speed=rate();
 // PowerPoint counts the time of a slide, and starts its effects, when the transition is over.
 const stay=hold&&Math.max(.2,hold-scene.transition.seconds/speed);
 let id=1;
 const link=(target,type='image')=>{
  const full=type==='media'?'http://schemas.microsoft.com/office/2007/relationships/media':officeRel+'/'+type,found=rels.find(rel=>rel.target===target&&rel.type===full);
  if(found)return found.id;
  rels.push({id:'rId'+(rels.length+2),type:full,target});return rels.at(-1).id
 };
 const file=name=>'../media/'+name;
 const frame=(x,y,w,h,turned=0)=>'<a:xfrm'+(turned?' rot="'+turned*21600000+'"':'')+'><a:off x="'+emu(x)+'" y="'+emu(y)+'"/><a:ext cx="'+emu(w)+'" cy="'+emu(h)+'"/></a:xfrm>';
 const shown=name=>neutral?name.replace(/^!!/,''):name;
 const picture=(name,target,x,y,w,h,{about='',shape='rect',line='',extra='',crop='',turned=0}={})=>{
  shapes.push('<p:pic><p:nvPicPr><p:cNvPr id="'+(++id)+'" name="'+escapeAttr(shown(name))+'"'+(about?' descr="'+escapeAttr(about)+'"':'')+'/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr>'+extra+'</p:nvPr></p:nvPicPr>'+
   '<p:blipFill><a:blip r:embed="'+link(file(target))+'"/>'+crop+'<a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>'+frame(x,y,w,h,turned)+'<a:prstGeom prst="'+shape+'"><a:avLst/></a:prstGeom>'+line+'</p:spPr></p:pic>');
  return id
 };
 const embedded=(kind,target,rise=0)=>'<a:'+kind+'File r:link="'+link(file(target),kind)+'"/><p:extLst><p:ext uri="{DAA4B4D4-6D71-4841-9C94-3DE7FCFB9230}"><p14:media '+p14+' r:embed="'+link(file(target),'media')+'"'+(rise?'><p14:fade in="'+Math.round(rise*1000)+'"/></p14:media>':'/>')+'</p:ext></p:extLst>';
 function text(item){
  const style=row=>'lang="en-US" sz="'+Math.round(row.px*1.5*scale)*50+'" b="'+(item.bold?1:0)+'" i="0"'+(item.spacing?' spc="'+Math.round(item.spacing*row.px*75*scale)+'"':'');
  const face=item.sans?'Arial':model.look.font;
  const look=row=>fillXml(row.color)+(row.color==='accent'?'<a:effectLst><a:outerShdw blurRad="'+emu(8)+'" dist="'+emu(2.7)+'" dir="5400000" rotWithShape="0"><a:srgbClr val="'+palette.shadow.slice(1).toUpperCase()+'"><a:alpha val="56000"/></a:srgbClr></a:outerShdw></a:effectLst>':'')+
   '<a:latin typeface="'+escapeAttr(face)+'"/><a:ea typeface="'+escapeAttr(face)+'"/><a:cs typeface="'+escapeAttr(face)+'"/>';
  // Running text keeps its paragraphs, so it can be edited and wrapped again in PowerPoint.
  const paragraphs=item.flow?item.flow.map(row=>[row]):[item.rows],pace=Math.round(item.pitch/1.15*100);
  const body=paragraphs.map(rows=>'<a:p><a:pPr marL="0" indent="0" algn="'+item.align+'">'+(item.rows.length>1?'<a:lnSpc><a:spcPct val="'+pace*1000+'"/></a:lnSpc>':'')+'<a:spcBef><a:spcPts val="0"/></a:spcBef><a:spcAft><a:spcPts val="0"/></a:spcAft><a:buNone/></a:pPr>'+
   rows.map((row,i)=>(i?'<a:br><a:rPr '+style(row)+'/></a:br>':'')+'<a:r><a:rPr '+style(row)+'>'+look(row)+'</a:rPr><a:t>'+escapeText(row.text)+'</a:t></a:r>').join('')+'</a:p>').join('');
  shapes.push('<p:sp><p:nvSpPr><p:cNvPr id="'+(++id)+'" name="'+escapeAttr(shown(item.name))+'"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>'+frame(item.x,item.y,item.w,item.h)+'<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>'+
   '<p:txBody><a:bodyPr wrap="'+(item.flow?'square':'none')+'" lIns="0" tIns="0" rIns="0" bIns="0" rtlCol="0" anchor="'+item.anchor+'"><a:noAutofit/></a:bodyPr><a:lstStyle/>'+body+'</p:txBody></p:sp>');
  return id
 }

 // What covers the slide. PowerPoint fades it out and in again during a morph, and then the painted rings below it show, so it must not pair the two.
 const still=names[scene.back],background=link(file(painted||still)),moving=filmOf(slide),film=names.media.get(mediaKey(moving));
 const above=painted||scene.transition.morph?slide.kind==='group'?'!!Nominee background':'!!Winner background':'Moving background';
 if(film){
  // Crop a video of another shape to the slide instead of stretching it.
  const ratio=(film.ratio||16/9)*9/16,side=Math.round((1-Math.min(ratio,1/ratio))*50000),crop=side>500?'<a:srcRect '+(ratio>1?'l="'+side+'" r=':'t="'+side+'" b=')+'"'+side+'"/>':'';
  const spid=picture(above,film.poster||still,0,0,1280,720,{crop,extra:embedded('video',film.file)});
  effects.push({kind:'play',spid});media.push({kind:'video',spid})
 }else if(painted)picture(above,still,0,0,1280,720);
 const track=trackOf(slide),music=names.media.get(mediaKey(track));
 for(const [i,share] of music?fadeSteps.entries():[]){
  const spid=picture('Music'+(i?' (fade '+(i+1)+')':''),names.note,1300,40,42.7,42.7,{extra:embedded('audio',music.file,track.rise)}),stop={kind:'stop',spid,delay:i*fadeGap};
  effects.push({kind:'play',spid});media.push({kind:'audio',spid,level:Math.round(share*track.level*100000)});
  if(stay)effects.push({...stop,delay:Math.max(0,stay-1.1)+stop.delay});else press.push(stop)
 }
 // An own video can have a ring of its own. Then the gold one fades away, and does not come back for a winner who follows another.
 const ringless=film&&moving.own&&model.look.filmRing;
 for(const item of scene.items){
  if(ringless&&isRing(item)&&slide.from?.kind==='winner')continue;
  const start=item.in?.[0],isText=item.type==='text';let spid;
  if(isText)spid=text(item);
  else if(item.type==='logo')spid=picture(item.name,names.logo,item.x,item.y,item.w,item.h,{about:model.organisation||'Event logo'});
  else if(item.type==='photo')spid=picture(item.name,names.photos.get(item.person.id),item.x-item.d/2,item.y-item.d/2,item.d,item.d,{about:'Portrait of '+item.person.name,shape:'ellipse',line:'<a:ln w="'+Math.round(14300*scale)+'"><a:solidFill>'+colourXml(palette.edge)+'</a:solidFill></a:ln>'});
  else{
   const glint=item.type==='glint',[x,y,side]=glint?glintPlace(item,0):[item.x,item.y,ringSide(item.d)];
   spid=picture(item.name,names[glint?'glint':item.turns?'litRing':'ring'],x-side/2,y-side/2,side,side,{turned:item.phase});
   if(ringless)effects.push({kind:'exit',spid,length:.45});
   // Something that keeps moving would hold up a timed slide, so there it moves only until the next one.
   else if(!scene.calm&&(glint||item.turns))effects.push({kind:glint?'glide':'spin',spid,item,...stay?{length:stay,turns:stay*speed/turnSeconds}:{length:turnSeconds/speed,endless:true}})
  }
  // PowerPoint waits for the transition before it starts the effects. What the transition brings in needs no effect.
  const settled=scene.transition.morph?scene.transition.seconds:0;let group=0;
  if(item.in&&start>=settled)effects.push({kind:'entrance',spid,delay:(start-settled)/speed,length:item.in[1]/speed,group:isText?group++:null});
  if(item.out)effects.push({kind:'exit',spid,delay:(item.out[0]-settled)/speed,length:item.out[1]/speed,group:isText?group++:null})
 }
 return {rels,loud:!!music,xml:xmlHead+'<p:sld '+drawingNs+' showMasterSp="0"><p:cSld name="'+escapeAttr(scene.name)+'"><p:bg><p:bgPr><a:blipFill dpi="0" rotWithShape="1"><a:blip r:embed="'+background+'"/><a:stretch><a:fillRect/></a:stretch></a:blipFill><a:effectLst/></p:bgPr></p:bg>'+
  '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'+shapes.join('')+'</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>'+
  transitionXml(scene.transition,stay)+timingXml({effects,press,media})+'</p:sld>'}
}

// Reading an existing event file
async function openDeck(file){
 const deck=await readArchive(file);
 if(!deck.map.has('ppt/presentation.xml'))throw Error('Choose a PowerPoint presentation (.pptx).');
 const presentation=await deck.xml('ppt/presentation.xml'),rels=await deck.xml('ppt/_rels/presentation.xml.rels'),size=one(presentation,'sldSz');
 const width=Number(size?.getAttribute('cx')),height=Number(size?.getAttribute('cy'));
 if(!(Math.abs(width/height-16/9)<.01))throw Error('This presentation is not in 16:9 format. Change its slide size to Widescreen in PowerPoint and save it again.');
 const links=new Map(tags(rels,'Relationship').map(rel=>[rel.getAttribute('Id'),rel])),slides=[];
 for(const node of Array.from(one(presentation,'sldIdLst')?.children||[])){
  const rel=links.get(node.getAttributeNS(officeRel,'id'));
  if(!rel)throw Error('A slide in this presentation cannot be found. Save a new copy in PowerPoint and try again.');
  const key=resolvePart('ppt',rel.getAttribute('Target')),doc=await deck.xml(key),lines=tags(doc,'p').map(p=>tags(p,'t').map(t=>t.textContent).join('')).map(cleanText).filter(Boolean);
  slides.push({key,rel,node,name:one(doc,'cSld').getAttribute('name')||'',lines,hidden:one(doc,'sld').getAttribute('show')==='0'})
 }
 const show=deck.map.has('ppt/presProps.xml')&&one(await deck.xml('ppt/presProps.xml'),'showPr');
 return {file,deck,presentation,rels,slides,unit:width/1280,timed:!['0','false'].includes(show&&show.getAttribute('useTimings'))}
}
// The award section is the run of slides made by this tool or titled with one of the awards.
function findAwardSlides(slides,awards){
 const titles=new Set(awards.map(award=>plainKey(award.title)).filter(Boolean)),cues=[plainKey(model.cue),plainKey(cueWords)];
 const found=slides.map(({name,lines})=>{
  if(/ (?:nominees|winner|achievements(?: \d+)?)$/i.test(name))return true;
  // A slide that lists several awards is an overview, not a reveal.
  const keys=lines.map(plainKey),named=new Set(keys.filter(key=>titles.has(key)));
  return keys.some(key=>cues.includes(key)||/^the.{1,60}awardgoesto$/.test(key))||named.size===1&&keys.length>1
 });
 let best=null;
 for(let from=found.indexOf(true);from>=0;from=found.indexOf(true,from)){
  let to=from;while(found[to+1])to++;
  if(!best||to-from>best.to-best.from)best={from,to};
  from=to+1
 }
 return best&&{...best,others:found.filter(Boolean).length-(best.to-best.from+1)}
}

// Reordering a deck. The slides are moved, not made again, so their music, animations and changes made in PowerPoint stay.
// Each award's slides are named after it, as this tool names them, such as "Best Paper Award winner" or "Best Paper Award – 4 nominees".
const slideTitle=name=>name.match(/^(.+?)(?:\s+[–-]\s+\d+)?\s+(?:nominees?|winner|achievements(?:\s+\d+)?)$/i)?.[1]||'';
function awardBlocks(slides,awards){
 const blocks=[];
 slides.forEach(({name},i)=>{
  const key=plainKey(slideTitle(name)),award=key&&awards.find(item=>plainKey(item.title)===key);
  if(!award)return;
  // A slide of its own between two slides of one award, such as a video, stays with that award.
  const last=blocks.at(-1);
  if(last?.award===award){last.to=i;return}
  if(blocks.some(block=>block.award===award))throw Error('The slides of '+tabName(award)+' are in two places in this deck. Put them together in PowerPoint, then try again.');
  blocks.push({award,from:i,to:i})
 });
 return blocks
}
// A note that sends the presenter on to an award, or to the end, follows the new order. Other notes stay as they are.
const onwardNote=/^(.*\bpress Right Arrow (?:again )?)(?:to introduce the .+|for the next slide|for the closing slide|to end the show)\.?\s*$/i;
async function reorderDeck(target,blocks,order){
 const {deck,presentation,slides,file}=target,files=new Map(),list=one(presentation,'sldIdLst');
 // The place of each award in the deck takes the next award of the new order. Slides between awards stay where they are.
 const sequence=[],placeOf=new Map(),moved=order.map(award=>blocks.find(block=>block.award===award));
 let slot=0;
 for(let i=0;i<slides.length;i++){
  const here=blocks.find(block=>block.from===i);
  if(!here){sequence.push(slides[i]);continue}
  const block=moved[slot++];
  for(const slide of slides.slice(block.from,block.to+1)){sequence.push(slide);placeOf.set(slide,slides[here.from])}
  i=here.to
 }
 for(const slide of sequence)list.append(slide.node);
 // Sections list the slides too. A moved slide joins the section of the place it moves to.
 const inSections=new Map(tags(presentation,'sldId').filter(node=>node.parentElement?.parentElement?.localName==='section').map(node=>[node.getAttribute('id'),node]));
 const homes=sequence.map(slide=>inSections.get((placeOf.get(slide)||slide).node.getAttribute('id'))?.parentElement);
 sequence.forEach((slide,i)=>{const node=inSections.get(slide.node.getAttribute('id'));if(node&&homes[i])homes[i].append(node)});
 const starts=new Map(blocks.map(block=>[slides[block.from],block.award]));
 const onward=next=>!next?'to end the show':starts.has(next)?'to introduce the '+starts.get(next).title+(/nominees?$/i.test(next.name)?' nominees':''):next.name==='Closing'?'for the closing slide':'for the next slide';
 for(const [i,slide] of sequence.entries()){
  const next=sequence[i+1];
  if(slides[slides.indexOf(slide)+1]===next)continue;
  const rels=deck.map.has(relFile(slide.key))?tags(await deck.xml(relFile(slide.key)),'Relationship'):[];
  const notes=rels.find(rel=>/\/notesSlide$/.test(rel.getAttribute('Type'))),key=notes&&resolvePart(slide.key.replace(/\/[^/]+$/,''),notes.getAttribute('Target'));
  if(!key||!deck.map.has(key))continue;
  const doc=await deck.xml(key),text=p=>tags(p,'t').map(t=>t.textContent).join('');
  const paragraph=tags(doc,'p').filter(p=>p.parentElement?.localName==='txBody').findLast(p=>onwardNote.test(text(p))),runs=paragraph?tags(paragraph,'r'):[];
  if(!runs.length)continue;
  one(runs[0],'t').textContent=text(paragraph).replace(onwardNote,(_,start)=>start+onward(next)+'.');
  for(const run of runs.slice(1))run.remove();
  files.set(key,encodeXml(doc))
 }
 files.set('ppt/presentation.xml',encodeXml(presentation));
 return {file:makeZIP(files,{file,kept:deck.list}),notes:files.size-1}
}

// Speaker notes
const notesXml=lines=>{
 const part=(id,name,kind,body)=>'<p:sp><p:nvSpPr><p:cNvPr id="'+id+'" name="'+name+'"/><p:cNvSpPr><a:spLocks noGrp="1"'+(body?'':' noRot="1" noChangeAspect="1"')+'/></p:cNvSpPr><p:nvPr><p:ph '+kind+'/></p:nvPr></p:nvSpPr><p:spPr/>'+body+'</p:sp>';
 return xmlHead+'<p:notes '+drawingNs+'><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>'+part(2,'Slide','type="sldImg"','')+
  part(3,'Notes','type="body" idx="1"','<p:txBody><a:bodyPr/><a:lstStyle/>'+lines.map(line=>'<a:p><a:r><a:rPr lang="en-US"/><a:t>'+escapeText(line)+'</a:t></a:r></a:p>').join('')+'</p:txBody>')+
  '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>'
};
// What the presenter reads, in the order of the presses. A file with only the nominees names nobody.
function notesFor(slide,next,{loud,neutral,last}){
 const {kind,award,winner,hold}=slide,fade=loud&&!hold;
 // A nominee slide of a ranked award names the place it leads to.
 const placeAhead=item=>item?.kind==='group'&&item.winner&&announcesPlaces(item.award)?placeOf(item.winner,item.ordered,item.award,model):'',place=placeAhead(slide);
 const intro={group:place?'The portraits and names appear, then the '+place+' announcement.'+(fade?' Press Right Arrow to fade the music and hold the slide.':''):
   'The portraits and names appear automatically.'+(fade?' Press Right Arrow to fade the music and keep the nominees on screen.':''),
  winner:winner&&(loud?'The music rises as '+winner.name+' appears.'+(fade?' Press Right Arrow to fade it and hold this slide.':''):winner.name+' appears automatically.'),
  page:'',title:fade?'Press Right Arrow to fade the music. This slide stays on screen.':''}[kind];
 if(hold)return [intro,'The next slide follows by itself after '+Math.round(hold)+' seconds.'].filter(Boolean);
 const details=person=>{
  const {rank,caption}=placement(person,next.ordered,next.award,model),paper=next.award.select==='papers'&&bestPaper(person,next.award);
  const list=[rank&&caption.split('   /')[0],paper&&'impact factor '+paper.factor].filter(Boolean);
  return person.name+(list.length?' ('+list.join(', ')+')':'')
 };
 const onward=!next?last:neutral?'for the next award':next.kind==='title'?'for the closing slide':next.kind==='page'?kind==='page'?'for more achievements':'for the achievements':
  next.kind==='group'?next.award===award?placeAhead(next)?'to introduce the '+placeAhead(next)+' award':'for the remaining nominees':'to introduce the '+next.award.title+' nominees':
  (next.from?.kind==='group'?'to zoom in on ':kind==='group'?'to reveal ':'to introduce ')+details(next.winner);
 return [intro,(kind==='winner'?'After the applause, press':'Press')+' Right Arrow '+(fade?'again ':'')+onward+'.'].filter(Boolean)
}
// Notes need a master with a theme of its own. Use the one in the deck, or add ours.
async function notesMaster({presentation,rels},{files,has,add,types,newId}){
 const known=one(presentation,'notesMasterId')?.getAttributeNS(officeRel,'id');
 if(known)return '/'+resolvePart('ppt',tags(rels,'Relationship').find(rel=>rel.getAttribute('Id')===known).getAttribute('Target'));
 const kit=await kitFiles,free=name=>{let n=1;while(has('ppt/'+name+n+'.xml'))n++;return name+n+'.xml'},theme=free('theme/theme'),master=free('notesMasters/notesMaster'),id=newId('rIdNotes');
 files.set('ppt/'+theme,await kit.bytes('theme1.xml'));files.set('ppt/'+master,await kit.bytes('notesMaster1.xml'));
 files.set(relFile('ppt/'+master),relations([{id:'rId1',type:'theme',target:'../'+theme}]));
 add(rels.documentElement,'Relationship',{Id:id,Type:officeRel+'/notesMaster',Target:master});
 add(types.documentElement,'Override',{PartName:'/ppt/'+theme,ContentType:'application/vnd.openxmlformats-officedocument.theme+xml'});
 add(types.documentElement,'Override',{PartName:'/ppt/'+master,ContentType:'application/vnd.openxmlformats-officedocument.presentationml.notesMaster+xml'});
 const list=add(presentation.documentElement,'p:notesMasterIdLst',{});
 add(list,'p:notesMasterId',{}).setAttributeNS(officeRel,'r:id',id);one(presentation,'sldMasterIdLst').after(list);
 return '/ppt/'+master
}

// Slides to export. The last one of an award waits for the presenter, even when the others have a set time.
function deckSlides(awards,neutral,titles){
 const list=[];
 if(titles&&model.opening)list.push(titleSlide('opening'));
 for(const award of awards){
  const own=slidesFor(award,neutral);
  own.forEach((slide,i)=>{slide.hold=i<own.length-1?stayOf(slide):0});
  list.push(...own)
 }
 if(titles&&model.closing)list.push(titleSlide('closing'));
 return list
}
// During a morph PowerPoint melts one slide background into the next. With the rings painted on them, the rings of the nominees melt into the one of the winner.
// After an achievement slide the ring is there already.
const meltsWith=(slide,next)=>slide.kind==='group'?next?.from===slide:slide.kind==='winner'&&!!slide.from&&slide.from.kind!=='page';
const paintedRings=scene=>canvasBytes(canvasOf(1920,1080,c=>{
 c.scale(1.5,1.5);c.drawImage(artwork[scene.back],0,0,1280,720);
 for(const item of scene.items.filter(isRing))painters[item.type](c,item,0)
}),'image/jpeg',.88);
async function createDeck({slides,neutral=false,media=new Map(),target=null,range=null}){
 const files=new Map(),mark='award-'+newId().slice(0,4)+'-',names={photos:new Map(),media:new Map()},folder='ppt/media/',reused=new Set(),added=new Map();
 // A picture, track or video that the deck already holds is used again instead of being added twice. The same goes for a track of several awards.
 const addMedia=(name,bytes)=>{
  const sum=crc32(bytes),ending=name.slice(name.lastIndexOf('.')),id=sum+'-'+bytes.length+ending,same=target?.deck.list.find(entry=>entry.crc===sum&&u32(entry.central,24)===bytes.length&&entry.key.startsWith(folder)&&entry.key.endsWith(ending));
  if(same){reused.add(same.key);return same.key.slice(folder.length)}
  if(!added.has(id)){files.set(folder+mark+name,bytes);added.set(id,mark+name)}
  return added.get(id)
 };
 const used=slides.map(sceneOf),drawn=kind=>used.some(scene=>scene.items.some(item=>item.type===kind));
 for(const back of new Set(used.map(scene=>scene.back)))names[back]=addMedia(back+'.jpg',artwork.files[back]);
 for(const [name,ending,needed] of [['litRing','nominee-ring.png',item=>item.turns],['ring','ring.png',item=>item.type==='ring'&&!item.turns],['glint','glint.png',item=>item.type==='glint']])
  if(used.some(scene=>scene.items.some(needed)))names[name]=addMedia(ending,artwork.files[name]);
 if(drawn('logo'))names.logo=addMedia('logo.png',artwork.files.logo);
 for(const {person} of used.flatMap(scene=>scene.items).filter(item=>item.type==='photo')){
  if(names.photos.has(person.id))continue;
  const url=photoOf(person);
  names.photos.set(person.id,addMedia('portrait-'+(names.photos.size+1)+(/^data:image\/png/.test(url)?'.png':'.jpg'),decode64(url.slice(url.indexOf(',')+1))))
 }
 for(const [key,item] of media){
  const name=item.own?'own-'+(names.media.size+1):item.name,entry={file:addMedia(name+'.'+item.ending,item.bytes||new Uint8Array(await item.file.arrayBuffer()))};
  if(item.poster)Object.assign(entry,{ratio:item.poster.width/item.poster.height,poster:addMedia(name+'.jpg',await canvasBytes(item.poster,'image/jpeg',.9))});
  names.media.set(key,entry)
 }
 if([...media.values()].some(item=>mimeTypes[item.ending].startsWith('audio/')))names.note=addMedia('music.png',artwork.files.note);
 const base=target||await newDeck(files),{presentation,rels}=base,list=one(presentation,'sldIdLst');
 const types=target?await target.deck.xml('[Content_Types].xml'):parseXml(base.types),add=(parent,tag,values)=>{
  const child=parent.ownerDocument.createElementNS(parent.namespaceURI,tag);
  for(const [key,value] of Object.entries(values))child.setAttribute(key,String(value));
  parent.append(child);return child
 };
 const gone=new Set(),old=target&&range&&!range.insert?target.slides.slice(range.from,range.to+1):[];
 const before=target?target.slides[range.insert?range.from:range.to+1]?.node||null:null;
 const has=key=>files.has(key)||!!target?.deck.map.has(key),highest=name=>Math.max(0,...(target?.deck.list||[]).map(entry=>Number(entry.key.match(RegExp('^ppt/'+name+'(\\d+)\\.xml$'))?.[1]||0)));
 const layout=target?await clearSlides(target,old,gone,types):'../slideLayouts/slideLayout1.xml';
 // New slides
 const taken=new Set(tags(rels,'Relationship').map(rel=>rel.getAttribute('Id'))),oldIds=old.map(slide=>slide.node.getAttribute('id')),newIds=[];
 const relId=name=>{while(taken.has(name))name+='A';taken.add(name);return name},master=await notesMaster(base,{files,has,add,types,newId:relId});
 const first=highest('slides/slide')+1,firstNotes=highest('notesSlides/notesSlide')+1,last=before?'for the next slide':'to end the show';
 let next=Math.max(255,...target?target.slides.map(slide=>Number(slide.node.getAttribute('id'))):[]);
 let winnerRing='';   // Painted once, because it is the same for every winner
 for(const [i,slide] of slides.entries()){
  const melts=meltsWith(slide,slides[i+1]),group=slide.kind==='group';
  if(melts&&!group)winnerRing||=addMedia('winner.jpg',await paintedRings(slide.scene));
  const painted=!melts?'':group?addMedia('nominees-'+(first+i)+'.jpg',await paintedRings(slide.scene)):winnerRing;
  const part=slideParts(slide,{unit:base.unit,names,hold:slide.hold||0,neutral,painted}),path='slides/slide'+(first+i)+'.xml',notes='notesSlides/notesSlide'+(firstNotes+i)+'.xml',rid=relId('rIdAward'+(i+1));
  files.set('ppt/'+path,part.xml);
  files.set(relFile('ppt/'+path),relations([{id:'rId1',type:'slideLayout',target:layout},...part.rels,{id:'rId'+(part.rels.length+2),type:'notesSlide',target:'../'+notes}]));
  files.set('ppt/'+notes,notesXml(notesFor(slide,slides[i+1],{loud:part.loud,neutral,last})));
  files.set(relFile('ppt/'+notes),relations([{id:'rId1',type:'notesMaster',target:master},{id:'rId2',type:'slide',target:'../'+path}]));
  const item=add(list,'p:sldId',{id:++next});item.setAttributeNS(officeRel,'r:id',rid);newIds.push(String(next));
  if(before)list.insertBefore(item,before);
  add(rels.documentElement,'Relationship',{Id:rid,Type:officeRel+'/slide',Target:path});
  add(types.documentElement,'Override',{PartName:'/ppt/'+path,ContentType:slideType});
  add(types.documentElement,'Override',{PartName:'/ppt/'+notes,ContentType:notesType})
 }
 for(const [ext,type] of Object.entries(mediaTypes)){
  const needed=[...files.keys()].some(key=>key.endsWith('.'+ext)),known=tags(types,'Default').some(node=>node.getAttribute('Extension').toLowerCase()===ext);
  if(needed&&!known)types.documentElement.prepend(add(types.documentElement,'Default',{Extension:ext,ContentType:type}))
 }
 let kept=[];
 if(target){
  updateSections(presentation,old,oldIds,newIds,before?.getAttribute('id'));
  kept=await keptParts(target,gone,files,types,'slides/slide'+first+'.xml',reused);
  await updateSummary(target,old,gone,files,slides.length)
 }
 files.set('ppt/presentation.xml',encodeXml(presentation));files.set('ppt/_rels/presentation.xml.rels',encodeXml(rels));files.set('[Content_Types].xml',encodeXml(types));
 return makeZIP(files,{file:target?.file,kept})
}
async function newDeck(files){
 const kit=await kitFiles,folders={'theme1.xml':'ppt/theme/','slideMaster1.xml':'ppt/slideMasters/','slideMaster1.xml.rels':'ppt/slideMasters/_rels/','slideLayout1.xml':'ppt/slideLayouts/'};
 for(const [name,folder] of Object.entries(folders))files.set(folder+name,await kit.bytes(name));
 const office='application/vnd.openxmlformats-officedocument.';
 files.set('ppt/slideLayouts/_rels/slideLayout1.xml.rels',relations([{id:'rId1',type:'slideMaster',target:'../slideMasters/slideMaster1.xml'}]));
 files.set('_rels/.rels',relations([{id:'rId1',type:'officeDocument',target:'ppt/presentation.xml'},{id:'rId2',type:'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties',target:'docProps/core.xml'}]));
 files.set('docProps/core.xml',xmlHead+'<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>'+escapeText(model.event||'Awards')+'</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">'+new Date().toISOString().slice(0,19)+'Z</dcterms:created></cp:coreProperties>');
 // Without this, moving the mouse during the show brings up playback controls over the background video.
 files.set('ppt/presProps.xml',xmlHead+'<p:presentationPr '+drawingNs+'><p:showPr showNarration="1"><p:present/><p:sldAll/><p:extLst><p:ext uri="{2FDB2607-1784-4EEB-B798-7EB5836EED8A}"><p14:showMediaCtrls '+p14+' val="0"/></p:ext></p:extLst></p:showPr></p:presentationPr>');
 // PowerPoint puts the fonts into the file the first time it saves it, so the slides look the same on another computer.
 return {unit:9525,
  presentation:parseXml('<p:presentation '+drawingNs+' embedTrueTypeFonts="1" saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst/><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>'),
  rels:parseXml(relations([{id:'rId1',type:'slideMaster',target:'slideMasters/slideMaster1.xml'},{id:'rId2',type:'theme',target:'theme/theme1.xml'},{id:'rId3',type:'presProps',target:'presProps.xml'}])),
  types:'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+
   Object.entries({'/ppt/presentation.xml':office+'presentationml.presentation.main+xml','/ppt/slideMasters/slideMaster1.xml':office+'presentationml.slideMaster+xml','/ppt/slideLayouts/slideLayout1.xml':office+'presentationml.slideLayout+xml','/ppt/theme/theme1.xml':office+'theme+xml','/ppt/presProps.xml':office+'presentationml.presProps+xml','/docProps/core.xml':'application/vnd.openxmlformats-package.core-properties+xml'}).map(([part,type])=>'<Override PartName="'+part+'" ContentType="'+type+'"/>').join('')+'</Types>'}
}

// Take the replaced slides and their notes out. Everything else in the file stays as it is.
async function clearSlides(target,old,gone,types){
 const {deck}=target;let layout='';
 const layoutOf=async slide=>tags(await deck.xml(relFile(slide.key)),'Relationship').find(rel=>rel.getAttribute('Type').endsWith('/slideLayout'))?.getAttribute('Target');
 for(const slide of old){
  slide.node.remove();slide.rel.remove();gone.add(slide.key);gone.add(relFile(slide.key));
  if(!deck.map.has(relFile(slide.key)))continue;
  for(const rel of tags(await deck.xml(relFile(slide.key)),'Relationship')){
   if(!/\/notesSlide$/.test(rel.getAttribute('Type')))continue;
   const notes=resolvePart('ppt/slides',rel.getAttribute('Target'));gone.add(notes);gone.add(relFile(notes))
  }
  layout||=await layoutOf(slide)
 }
 // Without replaced slides, use the emptiest layout so that nothing shows through.
 if(!layout){
  let fewest=Infinity;
  for(const entry of deck.list.filter(entry=>/^ppt\/slideLayouts\/[^/]+\.xml$/.test(entry.key))){
   const size=tags(await deck.xml(entry.key),'sp').length;
   if(size<fewest){fewest=size;layout='../slideLayouts/'+entry.key.split('/').at(-1)}
  }
 }
 for(const node of tags(types,'Override'))if(gone.has(node.getAttribute('PartName').slice(1)))node.remove();
 return layout
}
// Sections and custom shows list slides by number, so they need the same changes.
function updateSections(presentation,old,oldIds,newIds,beforeId){
 const entries=tags(presentation,'sldId').filter(node=>node.parentElement.parentElement?.localName==='section');
 if(entries.length){
  const first=entries.find(node=>oldIds.includes(node.getAttribute('id'))),next=first||entries.find(node=>node.getAttribute('id')===beforeId),list=next?.parentElement||entries.at(-1).parentElement;
  for(const id of newIds){const node=(next||entries[0]).cloneNode(false);node.setAttribute('id',id);list.insertBefore(node,next||null)}
  for(const node of entries)if(oldIds.includes(node.getAttribute('id')))node.remove()
 }
 const removed=new Set(old.map(slide=>slide.rel.getAttribute('Id')));
 for(const node of tags(presentation,'sld'))if(removed.has(node.getAttributeNS(officeRel,'id')))node.remove()
}
async function keptParts(target,gone,files,types,firstNew,reused){
 const {deck}=target,used=new Set(reused);
 for(const entry of deck.list){
  if(gone.has(entry.key)||!entry.key.endsWith('.rels')||files.has(entry.key))continue;
  const rels=await deck.xml(entry.key),folder=entry.key.replace(/_rels\/[^/]+$/,'');let changed=false;
  for(const rel of tags(rels,'Relationship')){
   if(rel.getAttribute('TargetMode')==='External')continue;
   const part=resolvePart(folder,rel.getAttribute('Target'));
   if(part.includes('/media/'))used.add(part);
   // A link to a replaced slide now opens the first new award slide.
   if(gone.has(part)&&entry.key!=='ppt/_rels/presentation.xml.rels'){rel.setAttribute('Target','/ppt/'+firstNew);changed=true}
  }
  if(changed)files.set(entry.key,encodeXml(rels))
 }
 const kept=deck.list.filter(entry=>!gone.has(entry.key)&&(!entry.key.startsWith('ppt/media/')||used.has(entry.key)));
 for(const node of tags(types,'Override')){const part=node.getAttribute('PartName').slice(1);if(part.startsWith('ppt/media/')&&!used.has(part))node.remove()}
 return kept
}
async function updateSummary(target,old,gone,files,added){
 const {deck,slides}=target;
 if(!deck.map.has('docProps/app.xml'))return;
 const app=await deck.xml('docProps/app.xml'),left=slides.filter(slide=>!old.includes(slide));
 for(const name of ['HeadingPairs','TitlesOfParts'])one(app,name)?.remove();
 const totals={Slides:left.length+added,Notes:deck.list.filter(entry=>!gone.has(entry.key)&&/^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(entry.key)).length+added,HiddenSlides:left.filter(slide=>slide.hidden).length};
 for(const [name,total] of Object.entries(totals))if(one(app,name))one(app,name).textContent=total;
 files.set('docProps/app.xml',encodeXml(app))
}
