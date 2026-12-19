'use strict';
// Editable PowerPoint slides, built from the same descriptions as the preview.
const slideType='application/vnd.openxmlformats-officedocument.presentationml.slide+xml';
const packageRel='http://schemas.openxmlformats.org/package/2006/relationships';
const drawingNs='xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="'+officeRel+'" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const p14='xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main"';
const xmlHead='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const relFile=key=>key.replace(/([^/]+)$/,'_rels/$1.rels');
const mediaTypes={jpg:'image/jpeg',png:'image/png',mp4:'video/mp4',mov:'video/quicktime',mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav'};
const colourXml=colour=>'<a:srgbClr val="'+colour.slice(1).toUpperCase()+'"/>';
function fillXml(colour){
 if(colour!=='accent')return '<a:solidFill>'+colourXml(colour)+'</a:solidFill>';
 return '<a:gradFill><a:gsLst>'+palette.stops.map(([at,shade])=>'<a:gs pos="'+at*1000+'">'+colourXml(shade)+'</a:gs>').join('')+'</a:gsLst><a:lin ang="5400000"/></a:gradFill>'
}

// Animation. Each effect starts with the slide and waits for its own delay.
function timingXml(effects,media){
 if(!effects.length&&!media.length)return '';
 let last=4;const id=()=>++last,ms=s=>Math.max(1,Math.round(s*1000)),shape=spid=>'<p:tgtEl><p:spTgt spid="'+spid+'"/></p:tgtEl>';
 const visible=(spid,value,delay)=>'<p:set><p:cBhvr><p:cTn id="'+id()+'" dur="1" fill="hold"><p:stCondLst><p:cond delay="'+delay+'"/></p:stCondLst></p:cTn>'+shape(spid)+
  '<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="'+value+'"/></p:to></p:set>';
 const dissolve=(spid,way,length)=>'<p:animEffect transition="'+way+'" filter="fade"><p:cBhvr><p:cTn id="'+id()+'" dur="'+ms(length)+'"/>'+shape(spid)+'</p:cBhvr></p:animEffect>';
 const bodies={
  entr:e=>visible(e.spid,'visible',0)+(e.rise?'<p:animMotion origin="layout" path="M 0 0 L 0 '+e.rise.toFixed(8)+' E" pathEditMode="relative"><p:cBhvr><p:cTn id="'+id()+'" dur="1" fill="hold"/>'+shape(e.spid)+
   '<p:attrNameLst><p:attrName>ppt_x</p:attrName><p:attrName>ppt_y</p:attrName></p:attrNameLst></p:cBhvr></p:animMotion>':'')+dissolve(e.spid,'in',e.length),
  exit:e=>dissolve(e.spid,'out',e.length)+visible(e.spid,'hidden',ms(e.length)),
  emph:e=>'<p:animRot by="21600000"><p:cBhvr><p:cTn id="'+id()+'" dur="'+ms(e.length)+'" fill="hold"/>'+shape(e.spid)+'<p:attrNameLst><p:attrName>r</p:attrName></p:attrNameLst></p:cBhvr></p:animRot>',
  mediacall:e=>'<p:cmd type="call" cmd="playFrom(0.0)"><p:cBhvr><p:cTn id="'+id()+'" dur="'+ms(e.length)+'" fill="hold"/>'+shape(e.spid)+'</p:cBhvr></p:cmd>'
 };
 const presets={entr:10,exit:10,emph:8,mediacall:1};
 const list=effects.map(e=>{
  const own=id(),group=e.group==null?'':' grpId="'+e.group+'"',repeat=e.repeats?' repeatCount="indefinite"':'';
  return '<p:par><p:cTn id="'+own+'" presetID="'+presets[e.kind]+'" presetClass="'+e.kind+'" presetSubtype="0"'+repeat+' fill="hold"'+group+' nodeType="withEffect"><p:stCondLst><p:cond delay="'+Math.round((e.delay||0)*1000)+'"/></p:stCondLst><p:childTnLst>'+bodies[e.kind](e)+'</p:childTnLst></p:cTn></p:par>'
 }).join('');
 const nodes=media.map(({kind,spid,slides})=>kind==='video'?
  '<p:video><p:cMediaNode mute="1"><p:cTn id="'+id()+'" repeatCount="indefinite" fill="hold" display="0"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst></p:cTn>'+shape(spid)+'</p:cMediaNode></p:video>':
  '<p:audio><p:cMediaNode vol="80000" numSld="'+slides+'" showWhenStopped="0"><p:cTn id="'+id()+'" fill="hold" display="0"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:endCondLst><p:cond evt="onStopAudio" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:endCondLst></p:cTn>'+shape(spid)+'</p:cMediaNode></p:audio>').join('');
 const builds=effects.filter(e=>e.group!=null).map(e=>'<p:bldP spid="'+e.spid+'" grpId="'+e.group+'"/>').join('');
 return '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>'+
  '<p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst><p:par><p:cTn id="4" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'+list+
  '</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>'+
  nodes+'</p:childTnLst></p:cTn></p:par></p:tnLst>'+(builds?'<p:bldLst>'+builds+'</p:bldLst>':'')+'</p:timing>'
}
function transitionXml({morph,seconds},click,after){
 const length=Math.round(seconds*1000/rate()),advance=' advClick="'+(click?1:0)+'"'+(after?' advTm="'+Math.round(after*1000)+'"':'');
 const open='<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" '+p14,fallback='<mc:Fallback><p:transition spd="med"'+advance+'><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>';
 return morph?
  open+' xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main"><mc:Choice Requires="p159"><p:transition spd="slow" p14:dur="'+length+'"'+advance+'><p159:morph option="byObject"/></p:transition></mc:Choice>'+fallback:
  open+'><mc:Choice Requires="p14"><p:transition spd="med" p14:dur="'+length+'"'+advance+'><p:fade/></p:transition></mc:Choice>'+fallback
}

// One slide: shapes, animation and the files it needs
function slideParts(slide,{unit,names,film,slideCount,hold,neutral}){
 const scene=sceneOf(slide),emu=v=>Math.round(v*unit),scale=unit/9525,rels=[],shapes=[],effects=[],media=[],speed=rate(),lead=slide.lead||0;
 let id=1;
 const link=(target,type='image')=>{
  const full=type==='media'?'http://schemas.microsoft.com/office/2007/relationships/media':officeRel+'/'+type,found=rels.find(rel=>rel.target===target&&rel.type===full);
  if(found)return found.id;
  rels.push({id:'rId'+(rels.length+2),type:full,target});return rels.at(-1).id
 };
 const file=name=>'../media/'+name;
 const frame=(x,y,w,h)=>'<a:xfrm><a:off x="'+emu(x)+'" y="'+emu(y)+'"/><a:ext cx="'+emu(w)+'" cy="'+emu(h)+'"/></a:xfrm>';
 const shown=name=>neutral?name.replace(/^!!/,''):name;
 const picture=(name,target,x,y,w,h,{about='',shape='rect',line='',extra='',click='',crop=''}={})=>{
  shapes.push('<p:pic><p:nvPicPr><p:cNvPr id="'+(++id)+'" name="'+escapeAttr(shown(name))+'"'+(about?' descr="'+escapeAttr(about)+'"':'')+'>'+click+'</p:cNvPr><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr>'+extra+'</p:nvPr></p:nvPicPr>'+
   '<p:blipFill><a:blip r:embed="'+link(file(target))+'"/>'+crop+'<a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>'+frame(x,y,w,h)+'<a:prstGeom prst="'+shape+'"><a:avLst/></a:prstGeom>'+line+'</p:spPr></p:pic>');
  return id
 };
 const embedded=(kind,target)=>'<a:'+kind+'File r:link="'+link(file(target),kind)+'"/><p:extLst><p:ext uri="{DAA4B4D4-6D71-4841-9C94-3DE7FCFB9230}"><p14:media '+p14+' r:embed="'+link(file(target),'media')+'"/></p:ext></p:extLst>';
 function text(item){
  const style=row=>'lang="en-US" sz="'+Math.round(row.px*1.5*scale)*50+'" b="'+(item.bold?1:0)+'" i="0"'+(item.spacing?' spc="'+Math.round(item.spacing*row.px*75*scale)+'"':'');
  const face=item.sans?'Arial':model.look.font;
  const look=row=>fillXml(row.color)+(row.color==='accent'?'<a:effectLst><a:outerShdw blurRad="'+emu(8)+'" dist="'+emu(2.7)+'" dir="5400000" rotWithShape="0"><a:srgbClr val="'+palette.shadow.slice(1).toUpperCase()+'"><a:alpha val="56000"/></a:srgbClr></a:outerShdw></a:effectLst>':'')+
   '<a:latin typeface="'+escapeAttr(face)+'"/><a:ea typeface="'+escapeAttr(face)+'"/><a:cs typeface="'+escapeAttr(face)+'"/>';
  // Running text keeps its paragraphs, so it can be edited and wrapped again in PowerPoint.
  const paragraphs=item.flow?item.flow.map(row=>[row]):[item.rows],pace=Math.round(item.pitch/1.15*100);
  const body=paragraphs.map(rows=>'<a:p><a:pPr marL="0" indent="0" algn="'+item.align+'">'+(item.rows.length>1?'<a:lnSpc><a:spcPct val="'+pace*1000+'"/></a:lnSpc>':'')+'<a:spcBef><a:spcPts val="0"/></a:spcBef><a:spcAft><a:spcPts val="0"/></a:spcAft><a:buNone/></a:pPr>'+
   rows.map((row,i)=>(i?'<a:br><a:rPr '+style(row)+'/></a:br>':'')+'<a:r><a:rPr '+style(row)+'>'+look(row)+'</a:rPr><a:t>'+escapeText(row.text)+'</a:t></a:r>').join('')+'</a:p>').join('');
  shapes.push('<p:sp><p:nvSpPr><p:cNvPr id="'+(++id)+'" name="'+escapeAttr(item.name)+'"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>'+frame(item.x,item.park??item.y,item.w,item.h)+'<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>'+
   '<p:txBody><a:bodyPr wrap="'+(item.flow?'square':'none')+'" lIns="0" tIns="0" rIns="0" bIns="0" rtlCol="0" anchor="'+item.anchor+'"><a:noAutofit/></a:bodyPr><a:lstStyle/>'+body+'</p:txBody></p:sp>');
  return id
 }

 const background=link(file(names.sky)),filmed=scene.film&&film&&(!hold||hold>=film.seconds);
 if(filmed){
  // Crop a video of another shape to the slide instead of stretching it.
  const ratio=film.ratio*9/16,side=Math.round((1-Math.min(ratio,1/ratio))*50000),crop=side>500?'<a:srcRect '+(ratio>1?'l="'+side+'" r=':'t="'+side+'" b=')+'"'+side+'"/>':'';
  const spid=picture('Background video',names.poster,0,0,1280,720,{crop,extra:embedded('video',names.film),click:'<a:hlinkClick r:id="" action="ppaction://media"/>'});
  effects.push({kind:'mediacall',spid,length:film.seconds});media.push({kind:'video',spid})
 }
 if(names.music&&slide.music&&slide.kind==='group'&&!slide.still){
  const spid=picture('Award music',names.ring,1297,2,64,64,{extra:embedded('audio',names.music),click:'<a:hlinkClick r:id="" action="ppaction://media"/>'});
  effects.push({kind:'mediacall',spid,length:.001});media.push({kind:'audio',spid,slides:slideCount})
 }
 for(const item of scene.items){
  let spid;
  if(item.type==='text')spid=text(item);
  else if(item.type==='logo')spid=picture(item.name,names.logo,item.x,item.y,item.w,item.h,{about:model.organisation||'Event logo'});
  else if(item.type==='photo')spid=picture(item.name,names.photos.get(item.person.id),item.x-item.d/2,item.y-item.d/2,item.d,item.d,{about:'Portrait of '+item.person.name,shape:'ellipse',line:'<a:ln w="'+Math.round(14300*scale)+'"><a:solidFill>'+colourXml(palette.edge)+'</a:solidFill></a:ln>'});
  else if(item.type==='ring'){
   const side=ringSide(item.d);spid=picture(item.name,names.ring,item.x-side/2,item.y-side/2,side,side);
   if(filmed&&model.look.filmRing)effects.push({kind:'exit',spid,length:.45});
   else effects.push(slide.kind==='group'&&!slide.waits?{kind:'emph',spid,length:lead/speed}:{kind:'emph',spid,length:14,repeats:true})
  }else{
   shapes.push('<p:sp><p:nvSpPr><p:cNvPr id="'+(++id)+'" name="'+item.name+'"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>'+frame(item.x,item.y,item.w,item.h)+'<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>'+fillXml(palette.edge)+'<a:ln><a:noFill/></a:ln></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>');
   spid=id
  }
  // What the transition already brings in needs no effect of its own.
  const settled=scene.transition.seconds,isText=item.type==='text';let group=0;
  if(item.in){
   const [start,length]=item.in;
   if(scene.staged||item.park)effects.push({kind:'entr',spid,delay:start/speed,length:length/speed,group:isText?group++:null,rise:item.park?(item.y-item.park)/720:0});
   else if(start>=settled*.8)effects.push({kind:'entr',spid,delay:Math.max(0,start-settled)/speed,length:length/speed,group:isText?group++:null})
  }
  if(item.out)effects.push({kind:'exit',spid,delay:item.out[0]/speed,length:item.out[1]/speed,group:isText?group++:null})
 }
 const timed=slide.kind==='group'&&!slide.waits?lead/speed:hold,click=slide.kind!=='group'||!slide.cue;
 return {rels,xml:xmlHead+'<p:sld '+drawingNs+' showMasterSp="0"><p:cSld name="'+escapeAttr(scene.name)+'"><p:bg><p:bgPr><a:blipFill dpi="0" rotWithShape="1"><a:blip r:embed="'+background+'"/><a:stretch><a:fillRect/></a:stretch></a:blipFill><a:effectLst/></p:bgPr></p:bg>'+
  '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'+shapes.join('')+'</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>'+
  transitionXml(scene.transition,click,timed)+timingXml(effects,media)+'</p:sld>'}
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
 return {file,deck,presentation,rels,slides,unit:width/1280}
}
// The award section is the run of slides made by this tool or titled with one of the awards.
function findAwardSlides(slides,awards){
 const titles=new Set(awards.map(award=>plainKey(award.title)).filter(Boolean)),cues=[plainKey(model.cue),plainKey(cueWords)];
 const found=slides.map(({name,lines})=>{
  if(/ (?:nominees|winner|achievements(?: \d+)?)$/i.test(name))return true;
  // A slide that lists several awards is an overview, not a reveal.
  const keys=lines.map(plainKey),named=new Set(keys.filter(key=>titles.has(key)));
  return keys.some(key=>cues.includes(key))||named.size===1&&keys.length>1
 });
 let best=null;
 for(let from=found.indexOf(true);from>=0;from=found.indexOf(true,from)){
  let to=from;while(found[to+1])to++;
  if(!best||to-from>best.to-best.from)best={from,to};
  from=to+1
 }
 return best&&{...best,others:found.filter(Boolean).length-(best.to-best.from+1)}
}

// Slides to export, with how long each winner stays on screen when a time is set
function deckSlides(awards,neutral,titles){
 const list=[];
 if(titles&&model.opening)list.push(titleSlide('opening'));
 for(const award of awards){
  const own=slidesFor(award,neutral);
  own.forEach((slide,i)=>{
   slide.hold=slide.kind!=='group'&&i<own.length-1?walk():0;
   // Music carries on to the winner it announces.
   let end=i;while(own[end+1]?.music&&own[end].kind!=='winner')end++;
   slide.slideCount=end-i+1
  });
  list.push(...own)
 }
 if(titles&&model.closing)list.push(titleSlide('closing'));
 return list
}
async function createDeck({slides,neutral=false,film=null,music=null,target=null,range=null}){
 const files=new Map(),mark='award-'+newId().slice(0,4)+'-',names={sky:mark+'background.jpg',ring:mark+'ring.png',logo:mark+'logo.png',photos:new Map()};
 const addMedia=(name,bytes)=>files.set('ppt/media/'+name,bytes);
 addMedia(names.sky,artwork.skyFile);addMedia(names.ring,artwork.ringFile);
 if(artwork.logoFile)addMedia(names.logo,artwork.logoFile);
 for(const {person} of slides.flatMap(slide=>sceneOf(slide).items).filter(item=>item.type==='photo')){
  if(names.photos.has(person.id))continue;
  const url=photoOf(person),name=mark+'portrait-'+(names.photos.size+1)+(/^data:image\/png/.test(url)?'.png':'.jpg');
  addMedia(name,decode64(url.slice(url.indexOf(',')+1)));names.photos.set(person.id,name)
 }
 if(film&&slides.some(slide=>sceneOf(slide).film)){
  names.film=mark+'winner.'+film.kind;names.poster=mark+'winner.jpg';
  addMedia(names.film,film.bytes);addMedia(names.poster,film.poster)
 }
 if(music&&slides.some(slide=>slide.music)){names.music=mark+'music.'+music.kind;addMedia(names.music,music.bytes)}
 const base=target||await newDeck(files),{presentation,rels}=base,list=one(presentation,'sldIdLst');
 const types=target?await target.deck.xml('[Content_Types].xml'):parseXml(base.types),add=(parent,tag,values)=>{
  const child=parent.ownerDocument.createElementNS(parent.namespaceURI,tag);
  for(const [key,value] of Object.entries(values))child.setAttribute(key,String(value));
  parent.append(child);return child
 };
 const gone=new Set(),old=target&&range&&!range.insert?target.slides.slice(range.from,range.to+1):[];
 const before=target?target.slides[range.insert?range.from:range.to+1]?.node||null:null;
 let layout='../slideLayouts/slideLayout1.xml',number=0;
 if(target)({layout,number}=await clearSlides(target,old,gone,types));
 // New slides
 const taken=new Set(tags(rels,'Relationship').map(rel=>rel.getAttribute('Id'))),oldIds=old.map(slide=>slide.node.getAttribute('id')),newIds=[];
 let next=Math.max(255,...target?target.slides.map(slide=>Number(slide.node.getAttribute('id'))):[]),count=0;
 for(const slide of slides){
  const part=slideParts(slide,{unit:base.unit,names,film:names.film?film:null,slideCount:slide.slideCount||1,hold:slide.hold||0,neutral});
  const path='slides/slide'+(++number)+'.xml',rid=(n=>{while(taken.has(n))n+='A';taken.add(n);return n})('rIdAward'+(++count));
  files.set('ppt/'+path,part.xml);
  files.set(relFile('ppt/'+path),xmlHead+'<Relationships xmlns="'+packageRel+'"><Relationship Id="rId1" Type="'+officeRel+'/slideLayout" Target="'+layout+'"/>'+part.rels.map(rel=>'<Relationship Id="'+rel.id+'" Type="'+rel.type+'" Target="'+rel.target+'"/>').join('')+'</Relationships>');
  const item=add(list,'p:sldId',{id:++next});item.setAttributeNS(officeRel,'r:id',rid);newIds.push(String(next));
  if(before)list.insertBefore(item,before);
  add(rels.documentElement,'Relationship',{Id:rid,Type:officeRel+'/slide',Target:path});
  add(types.documentElement,'Override',{PartName:'/ppt/'+path,ContentType:slideType})
 }
 for(const [ext,type] of Object.entries(mediaTypes)){
  const used=[...files.keys()].some(key=>key.endsWith('.'+ext)),known=tags(types,'Default').some(node=>node.getAttribute('Extension').toLowerCase()===ext);
  if(used&&!known)types.documentElement.prepend(add(types.documentElement,'Default',{Extension:ext,ContentType:type}))
 }
 let kept=[];
 if(target){
  updateSections(presentation,old,oldIds,newIds,before?.getAttribute('id'));
  kept=await keptParts(target,gone,files,types,'slides/slide'+(number-slides.length+1)+'.xml');
  await updateSummary(target,old,gone,files,slides.length)
 }
 files.set('ppt/presentation.xml',encodeXml(presentation));files.set('ppt/_rels/presentation.xml.rels',encodeXml(rels));files.set('[Content_Types].xml',encodeXml(types));
 return makeZIP(files,{file:target?.file,kept})
}
async function newDeck(files){
 const kit=await kitFiles,folders={'theme1.xml':'ppt/theme/','slideMaster1.xml':'ppt/slideMasters/','slideMaster1.xml.rels':'ppt/slideMasters/_rels/','slideLayout1.xml':'ppt/slideLayouts/'};
 for(const [name,folder] of Object.entries(folders))files.set(folder+name,await kit.bytes(name));
 const office='application/vnd.openxmlformats-officedocument.',rel=(id,type,target)=>'<Relationship Id="'+id+'" Type="'+type+'" Target="'+target+'"/>',relations=list=>xmlHead+'<Relationships xmlns="'+packageRel+'">'+list+'</Relationships>';
 files.set('ppt/slideLayouts/_rels/slideLayout1.xml.rels',relations(rel('rId1',officeRel+'/slideMaster','../slideMasters/slideMaster1.xml')));
 files.set('_rels/.rels',relations(rel('rId1',officeRel+'/officeDocument','ppt/presentation.xml')+rel('rId2','http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties','docProps/core.xml')));
 files.set('docProps/core.xml',xmlHead+'<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>'+escapeText(model.event||'Awards')+'</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">'+new Date().toISOString().slice(0,19)+'Z</dcterms:created></cp:coreProperties>');
 return {unit:9525,
  presentation:parseXml('<p:presentation '+drawingNs+' saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst/><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>'),
  rels:parseXml(relations(rel('rId1',officeRel+'/slideMaster','slideMasters/slideMaster1.xml')+rel('rId2',officeRel+'/theme','theme/theme1.xml'))),
  types:'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+
   Object.entries({'/ppt/presentation.xml':office+'presentationml.presentation.main+xml','/ppt/slideMasters/slideMaster1.xml':office+'presentationml.slideMaster+xml','/ppt/slideLayouts/slideLayout1.xml':office+'presentationml.slideLayout+xml','/ppt/theme/theme1.xml':office+'theme+xml','/docProps/core.xml':'application/vnd.openxmlformats-package.core-properties+xml'}).map(([part,type])=>'<Override PartName="'+part+'" ContentType="'+type+'"/>').join('')+'</Types>'}
}

// Take the replaced slides and their notes out. Everything else in the file stays as it is.
async function clearSlides(target,old,gone,types){
 const {deck,slides}=target;let layout='',number=0;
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
 for(const entry of deck.list)number=Math.max(number,Number(entry.key.match(/^ppt\/slides\/slide(\d+)\.xml$/)?.[1]||0));
 return {layout,number}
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
async function keptParts(target,gone,files,types,firstNew){
 const {deck}=target,used=new Set();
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
 const totals={Slides:left.length+added,Notes:deck.list.filter(entry=>!gone.has(entry.key)&&/^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(entry.key)).length,HiddenSlides:left.filter(slide=>slide.hidden).length};
 for(const [name,total] of Object.entries(totals))if(one(app,name))one(app,name).textContent=total;
 files.set('docProps/app.xml',encodeXml(app))
}
