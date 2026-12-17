'use strict';
const templates=readArchive(new Blob([decode64(themeBase64)]));
const pgTypes='application/vnd.openxmlformats-officedocument.presentationml.slide+xml';
const slideName=/^ppt\/(?:slides|notesSlides)\/(?:_rels\/)?(?:slide|notesSlide)(\d+)\.xml(?:\.rels)?$/;
function oldAward(path){const n=Number(path.match(slideName)?.[1]);return n>=9&&n<=27}
function xmlAdd(parent,tag,values){
 const child=parent.ownerDocument.createElementNS(parent.namespaceURI,tag);
 for(const [k,v] of Object.entries(values))child.setAttribute(k,String(v));
 parent.append(child);return child
}
function moveShape(node,x,y,width,height){
 const transform=one(node,'xfrm'),origin=one(transform,'off'),dims=one(transform,'ext');
 for(const [e,k,v] of [[origin,'x',x],[origin,'y',y],[dims,'cx',width],[dims,'cy',height]])e.setAttribute(k,String(Math.round(v*9525)))
}
function shapeText(node,s,pt){
 const lines=String(s).replace(/[\u0000-\u001F]+/g,' ').trim();
 one(node,'t').textContent=lines;
 if(pt)for(const kind of ['rPr','endParaRPr','defRPr'])for(const part of tags(node,kind))part.setAttribute('sz',Math.round(pt*100))
}
function fitName(s,width,pt){
 g.save();g.font='48px '+serif;const size=width*36/Math.max(1,g.measureText(s).width);g.restore();
 return Math.min(pt,size*.94)
}
function applyPace(slide,opening,rate,hold){
 const durNS='http://schemas.microsoft.com/office/powerpoint/2010/main';
 for(const tr of tags(slide,'transition')){
  if(tr.hasAttributeNS(durNS,'dur'))tr.setAttributeNS(durNS,'p14:dur',Math.round(+tr.getAttributeNS(durNS,'dur')/rate));
  if(opening)tr.setAttribute('advTm',Math.round(+tr.getAttribute('advTm')/rate));
  else{
   tr.setAttribute('advClick','1');
   if(hold)tr.setAttribute('advTm',hold*1000);else tr.removeAttribute('advTm')
  }
 }
 for(const el of tags(slide,'cTn')){
  const effect=el.getAttribute('presetClass');
  if(!['entr','exit','emph'].includes(effect))continue;
  for(const [tag,key] of [['cond','delay'],['cTn','dur']]){
   for(const t of tags(el,tag)){
    const ms=Number(t.getAttribute(key));
    if(ms>1)t.setAttribute(key,Math.max(1,Math.round(ms/(effect==='emph'&&!opening?1:rate))))
   }
  }
 }
}
// Replace only the template's three known crops. Keep each original slide's placement.
function useDepartmentMark(slide,relations,award=false){
 const refs=tags(relations,'Relationship').filter(rel=>/\/(?:pg-)?image[23]\.png$/.test(rel.getAttribute('Target')));
 if(refs.length!==2)return false;
 const pics=tags(slide,'pic').filter(p=>refs.some(r=>r.getAttribute('Id')===one(p,'blip')?.getAttributeNS(officeRel,'embed')));
 if(pics.length!==3)return false;
 const parts=pics.map(p=>{
  const tr=one(p,'xfrm'),a=one(tr,'off'),b=one(tr,'ext');
  return ['x','y','cx','cy'].map((k,i)=>(i<2?a:b).getAttribute(k)/9525)
 });
 const x=Math.min(...parts.map(a=>a[0])),y=Math.min(...parts.map(a=>a[1]));
 const w=Math.max(...parts.map(a=>a[0]+a[2]))-x,h=Math.max(...parts.map(a=>a[1]+a[3]))-y;
 const [mark,...extra]=pics;
 for(const p of extra)p.remove();
 const fill=one(mark,'blipFill'),blip=one(fill,'blip');
 blip.replaceChildren();blip.setAttributeNS(officeRel,'r:embed',refs[0].getAttribute('Id'));
 for(const node of [...tags(fill,'srcRect'),...tags(fill,'fillRect')])node.remove();
 const props=one(mark,'cNvPr');
 props.setAttribute('name','UTP Department of Computing');
 props.setAttribute('descr','Universiti Teknologi PETRONAS, Department of Computing');
 const ratio=media.logo.height/media.logo.width;
 if(award)moveShape(mark,40,10,159,159*ratio);
 else moveShape(mark,x,y+(h-w*ratio)/2,w,w*ratio);
 refs[0].setAttribute('Target','../media/dc-logo.png');refs[1].remove();
 return true
}
function setAchievements(slide,shapes,page){
 const tree=one(slide,'spTree'),list=one(slide,'bldLst');
 const fades=tags(slide,'cTn').filter(t=>t.getAttribute('presetClass')==='entr').map(t=>t.parentElement);
 const parent=fades[0].parentElement;
 for(const fade of fades)fade.remove();
 for(const n of [6,8,9,204])shapes.get(n).remove();
 list.replaceChildren();
 for(const tr of tags(slide,'transition')){
  tr.replaceChildren();xmlAdd(tr,'p:fade',{});
  const ns='http://schemas.microsoft.com/office/powerpoint/2010/main';
  if(tr.hasAttributeNS(ns,'dur'))tr.setAttributeNS(ns,'p14:dur','800')
 }
 let timer=100;
 for(const [i,el] of page.elements.entries()){
  const id=600+i,left=el.opts.includes('l'),sans=el.opts.includes('s'),bold=el.opts.includes('b');
  const face=sans?'Arial':'Baskerville Old Face',height=el.px*1.4;
  g.save();g.font=(bold?'bold ':'')+el.px+'px '+(sans?'Arial':serif);
  const scale=Math.min(1,el.width*.96/Math.max(1,g.measureText(el.text).width));g.restore();
  const size=Math.round(el.px*75*scale);
  // The sample template uses half points. Break quarter-point ties toward whole points.
  const sz=savedInputs.sample?(size%50===25?100*Math.round(size/100):50*Math.round(size/50)):size;
  const text=parseXml('<p:sp xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'+
   '<p:nvSpPr><p:cNvPr id="'+id+'" name="Research achievements '+(i+1)+'"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>'+
   '<p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1" cy="1"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>'+
   '<p:txBody><a:bodyPr wrap="none" lIns="0" rIns="0" tIns="0" bIns="0" anchor="ctr"><a:noAutofit/></a:bodyPr><a:lstStyle/>'+
   '<a:p><a:pPr algn="'+(left?'l':'ctr')+'"><a:buNone/></a:pPr><a:r><a:rPr lang="en-US" sz="'+sz+'" b="'+(bold?1:0)+'">'+
   '<a:solidFill><a:srgbClr val="'+el.color.slice(1).toUpperCase()+'"/></a:solidFill><a:latin typeface="'+face+'"/></a:rPr>'+
   '<a:t>'+escapeText(el.text)+'</a:t></a:r></a:p></p:txBody></p:sp>').documentElement;
  moveShape(text,left?el.x:el.x-el.width/2,el.y-height/2,el.width,height);
  tree.append(slide.importNode(text,true));
  if(!el.step)continue;
  const effect=fades[0].cloneNode(true);
  for(const c of tags(effect,'cTn'))c.setAttribute('id',timer++);
  one(effect,'cond').setAttribute('delay',120*el.step);
  for(const target of tags(effect,'spTgt'))target.setAttribute('spid',id);
  parent.append(effect);xmlAdd(list,'p:bldP',{spid:id,grpId:0})
 }
}
// Keep the same number of slides, the same automatic advance and the original Morph pair.
function announceWinner(slide,shapes,lead,dense,category){
 const cue=revealCue(lead,dense,category),message=shapes.get(8),builds=one(slide,'bldLst');
 shapeText(message,'And the award goes to…',cue.px*.75);
 // Keep the editable text clear of the portraits in Normal view and printed copies.
 // Place the cue in the heading area while still transparent, before the fade begins.
 moveShape(message,60,750,1160,120);
 const effects=tags(slide,'cTn').filter(t=>t.hasAttribute('presetClass'));
 const target=effect=>one(effect,'spTgt')?.getAttribute('spid');
 const find=(kind,id)=>effects.find(t=>t.getAttribute('presetClass')===kind&&target(t)===String(id));
 function timing(effect,[start,duration]){
  const ms=Math.round(duration*1000);
  one(effect,'cond').setAttribute('delay',Math.round(start*1000));
  one(one(effect,'animEffect'),'cTn').setAttribute('dur',ms);
  // The exit sets visibility to hidden at the end of its own fade.
  if(effect.getAttribute('presetClass')==='exit')one(one(effect,'set'),'cond').setAttribute('delay',ms)
 }
 let next=1+Math.max(...tags(slide,'cTn').map(t=>+t.getAttribute('id')));
 for(const node of effects){
  if(node.getAttribute('presetClass')!=='exit')continue;
  const id=target(node);
  timing(node,id==='8'?cue.dissolve:id==='202'?cue.heading:cue.roster)
 }
 const entrance=find('entr',8);
 timing(entrance,cue.appear);
 const offset=((cue.y-810)/720).toFixed(8);
 const path=xmlAdd(one(entrance,'childTnLst'),'p:animMotion',{origin:'layout',path:'M 0 0 L 0 '+offset+' E',pathEditMode:'relative'});
 const behavior=xmlAdd(path,'p:cBhvr',{});
 xmlAdd(behavior,'p:cTn',{id:next++,dur:'1',fill:'hold'});
 xmlAdd(xmlAdd(behavior,'p:tgtEl',{}),'p:spTgt',{spid:8});
 const props=xmlAdd(behavior,'p:attrNameLst',{});
 for(const name of ['ppt_x','ppt_y'])xmlAdd(props,'p:attrName',{}).textContent=name;
 // Only the category heading needs a new exit. The winning photo and ring stay on stage for Morph.
 const leaving=find('exit',202),par=leaving.parentElement.cloneNode(true),root=one(par,'cTn');
 for(const node of tags(par,'cTn'))node.setAttribute('id',next++);
 for(const node of tags(par,'spTgt'))node.setAttribute('spid',9);
 xmlAdd(builds,'p:bldP',{spid:9,grpId:root.getAttribute('grpId')});
 timing(root,dense?cue.heading:cue.roster);
 leaving.parentElement.parentElement.append(par)
}
async function renderPowerPointSlide(award,slot,motion,photoKey,event,rate=1,hold=0,achievement=null){
 const opening=slot<0,count=award.people.length,dense=twoRows(count,award.layout),primary=award.winners[Math.max(0,slot)];
 // Every winner morphs from the immediately preceding nomination grid.
 const variant=opening?'nom'+count:'single';
 // Baked video rings cannot move with the portraits or clear the stage for the message.
 const useRings=opening;
 // PowerPoint waits for an embedded 20 s clip even on shorter timed slides.
 const shortHold=!opening&&hold>0&&hold<20;
 const kit=await templates,key=(motion&&!shortHold&&!achievement?(useRings?2:1):0)+'-'+variant;
 const slide=await kit.xml(key+'.xml'),relations=await kit.xml(key+'.rels');
 one(slide,'cSld').setAttribute('name',award.title+(opening?' nominees':achievement?' achievements '+achievement.number:' winner'));
 const shapes=new Map();
 for(const node of one(slide,'spTree').children){
  const props=one(node,'cNvPr');if(props)shapes.set(Number(props.getAttribute('id')),node)
 }
 for(const e of tags(slide,'creationId')){
  if(e.hasAttribute('id'))e.setAttribute('id','{'+crypto.randomUUID().toUpperCase()+'}');
  if(e.hasAttribute('val'))e.setAttribute('val',crypto.getRandomValues(new Uint32Array(1))[0])
 }
 const neutral=!award.winners.length;
 const chosen=neutral?0:award.people.findIndex(p=>p.id===primary.id);
 if(chosen<0)throw Error('Choose a recipient in '+award.label+'.');
 const order=[award.people[chosen],...award.people.filter((p,i)=>i!==chosen)];
 shapeText(shapes.get(opening?10:12),event,Math.min(16,276/Math.max(1,event.length)));
 if(opening){
  shapeText(shapes.get(9),award.title,fitName(award.title,1210,34));
  if(dense!==(count>5)){
   moveShape(shapes.get(9),21,dense?71:87,1238,62);
   moveShape(shapes.get(202),...dense?[285,25,710,50]:[280,149,720,54]);
   shapeText(shapes.get(202),dense?'NOMINEES':'Nominees',dense?17:25);
  }
  if(award.id==='leadership'&&!dense){
   const heading=shapes.get(202),body=one(heading,'txBody');
   moveShape(heading,280,149,720,90);
   const para=one(body,'p').cloneNode(false);
   body.append(para);
   const pPr=xmlAdd(para,'a:pPr',{algn:'ctr'});
   xmlAdd(pPr,'a:buNone',{});
   const run=xmlAdd(para,'a:r',{}),font=xmlAdd(run,'a:rPr',{sz:1500,spc:0,b:0});
   xmlAdd(xmlAdd(font,'a:solidFill',{}),'a:srgbClr',{val:'FFFAF1'});
   xmlAdd(font,'a:latin',{typeface:'Arial'});
   xmlAdd(run,'a:t',{}).textContent='Excluding DC-PGSC members'
  }
  if(!neutral)announceWinner(slide,shapes,count>5?13:10,dense,award.id);
  if(neutral){
   // A nomination-only copy must not encode recipient choices, even in hidden animations.
   shapes.get(8).remove();
   for(const e of tags(slide,'transition')){
    e.removeAttribute('advTm');e.setAttribute('advClick','1')
   }
   const list=one(slide,'bldLst');
   for(const node of tags(slide,'cTn')){
    const kind=node.getAttribute('presetClass');if(!kind)continue;
    const target=one(node,'spTgt')?.getAttribute('spid');
    if(kind==='exit'||target==='8'){
     for(const build of tags(list,'bldP')){
      if(build.getAttribute('spid')===target&&build.getAttribute('grpId')===node.getAttribute('grpId'))build.remove()
     }
     node.parentElement.remove()
    }
   }
   one(shapes.get(300),'cNvPr').setAttribute('name','Nominee photo 1');
   one(shapes.get(302),'cNvPr').setAttribute('name','Nominee ring 1')
  }
  for(const [i,p] of order.entries()){
   const k=300+i*3,[x,y,d,w]=p.box,h=d*24/17;
   if(shapes.has(k+2))moveShape(shapes.get(k+2),x-h/2,y-h/2,h,h);
   moveShape(shapes.get(k),x-d/2,y-d/2,d,d);
   const narrow=!dense&&count>5,dy=y+d/2+(narrow?45:dense?32:41);
   const caption=shapes.get(k+1),lines=nameLines(p.name,narrow);
   const size=Math.min(...lines.map(s=>fitName(s,w-(narrow?8:0),narrow?17:count<5?23:19)));
   moveShape(caption,x-w/2,dy-(narrow?30:20),w,narrow?60:40);
   shapeText(caption,lines[0],size);
   if(lines.length>1){
    const next=one(caption,'p').cloneNode(true);one(next,'t').textContent=lines[1];
    one(caption,'txBody').append(next)
   }
   moveShape(shapes.get(k+500),x-w/2,dy+(narrow?29:15),w,28);
   shapeText(shapes.get(k+500),p.program,14)
  }
 }else if(achievement){
  setAchievements(slide,shapes,achievement)
 }else{
  const title=tags(shapes.get(6),'t');award.lines.split('\n').forEach((s,i)=>title[i].textContent=s);
  shapeText(shapes.get(8),order[0].name,fitName(order[0].name,700,38));
  shapeText(shapes.get(9),primary.sub,18);
  shapeText(shapes.get(204),primary.highlight,primary.highlight.length>120?16:17)
 }
 if(!neutral)applyPace(slide,opening,rate,hold);
 if(!useDepartmentMark(slide,relations,true))throw Error('The template is missing the Department of Computing logo.');
 const used=[];
 for(const rel of relations.documentElement.children){
  let target=rel.getAttribute('Target');
  if(!target.startsWith('../media/'))continue;
  target=target.replace(/PHOTO(\d+)\.jpg/,(_,num)=>photoKey.get(order[+num].id));
  if(info.template)target=target.replace('pg-sky.jpg','reveal-clean.png').replace('pg-reveal-ring.png','reveal-ring.png');
  rel.setAttribute('Target',target);used.push(target.split('/').at(-1))
 }
 return {slide:encodeXml(slide),rels:encodeXml(relations),used}
}
async function createDeck(job,externalFile){
 const full=!!externalFile,kit=await templates;
 const original=full?await readArchive(externalFile):kit;
 if(!original.map.has('ppt/presentation.xml'))throw Error('Select the 40-slide PowerPoint template in the event folder.');
 const pres=await original.xml('ppt/presentation.xml'),types=await original.xml('[Content_Types].xml'),rels=await original.xml('ppt/_rels/presentation.xml.rels');
 const list=one(pres,'sldIdLst'),cur=Array.from(list.children),used=new Set(),files=new Map(),photoKey=new Map();
 if(!media.logo)throw Error('The department logo is still loading. Try again in a moment.');
 files.set('ppt/media/dc-logo.png',decode64(media.logo.toDataURL('image/png').split(',')[1]));
 if(full){
  if(cur.length!==40)throw Error('Select the original 40-slide event template. The awards-only download works independently.');
  for(const [i,node] of cur.slice(8,27).entries()){
   const rel=Array.from(rels.documentElement.children).find(el=>el.getAttribute('Id')===node.getAttributeNS(officeRel,'id'));
   if(!rel||rel.getAttribute('Target')!=='slides/slide'+(9+i)+'.xml')throw Error('The template order has changed. Select the original 40-slide template.');
   node.remove();rel.remove()
  }
  for(const e of tags(types,'Override'))if(oldAward(e.getAttribute('PartName').slice(1)))e.remove();
  for(const entry of original.list){
   if(!entry.key.endsWith('.rels')||oldAward(entry.key))continue;
   const relationships=await original.xml(entry.key);
   if(/^ppt\/slides\/_rels\/slide\d+\.xml\.rels$/.test(entry.key)){
    const key=entry.key.replace('/_rels/','/').replace(/\.rels$/,''),retained=await original.xml(key);
    if(useDepartmentMark(retained,relationships)){
     files.set(key,encodeXml(retained));files.set(entry.key,encodeXml(relationships))
    }
   }
   for(const rel of relationships.documentElement.children){
    const target=rel.getAttribute('Target');
    if(target.includes('media/'))used.add(target.split('/').at(-1))
   }
  }
  if(original.map.has('docProps/app.xml')){
   const app=await original.xml('docProps/app.xml');
   for(const kind of ['HeadingPairs','TitlesOfParts'])one(app,kind)?.remove();
   const count=job.awards.reduce((n,a)=>n+Math.max(1,a.winners.reduce((m,w)=>m+2+(w.pages?.length||0),0)),21);
   for(const [kind,total] of [['Slides',count],['Notes',21],['HiddenSlides',0]]){
    if(one(app,kind))one(app,kind).textContent=total
   }
   files.set('docProps/app.xml',encodeXml(app))
  }
 }else{
  for(const entry of kit.list)if(/^(?:_rels|ppt\/(?:theme|slideLayouts|slideMasters))\//.test(entry.key))files.set(entry.key,await kit.bytes(entry.key))
 }
 for(const [ext,type] of Object.entries({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',mp3:'audio/mpeg',mp4:'video/mp4'})){
  if(!tags(types,'Default').some(t=>t.getAttribute('Extension')===ext)){
   const el=xmlAdd(types.documentElement,'Default',{Extension:ext,ContentType:type});
   types.documentElement.prepend(el)
  }
 }
 let k=0;
 for(const category of job.awards){
  for(const person of category.people){
   if(photoKey.has(person.id))continue;
   const name='pg-portrait-'+(photoKey.size+1)+(/image\/png/.test(person.photo.slice(0,26))?'.png':'.jpg');
   files.set('ppt/media/'+name,decode64(person.photo.split(',')[1]));photoKey.set(person.id,name)
  }
  const rounds=roundsFor(category.people,category.winners);
  for(const round of rounds){
   const boxes=layout(round.people.length,category.layout,category.id);
   const pair={...category,people:round.people.map((p,i)=>({...p,box:boxes[i]})),winners:round.winner?[round.winner]:[]};
   const pages=round.winner?.pages||[];
   for(let i=-1;i<=(round.winner?pages.length:-1);i++){
   const hold=round.index+1<rounds.length||i<pages.length?job.walk:0;
   const page=await renderPowerPointSlide(pair,Math.min(i,0),job.motion,photoKey,job.event,job.rate||1,hold,pages[i-1]);
   for(const name of page.used)used.add(name);
   k++;
   const num=(full?100:0)+k,path='slides/slide'+num+'.xml',rid='rIdAward'+k;
   files.set('ppt/'+path,page.slide);files.set('ppt/slides/_rels/slide'+num+'.xml.rels',page.rels);
   const item=xmlAdd(list,'p:sldId',{id:20000+k});item.setAttributeNS(officeRel,'r:id',rid);
   if(full)list.insertBefore(item,cur[27]);
   xmlAdd(rels.documentElement,'Relationship',{Id:rid,Type:officeRel+'/slide',Target:path});
   xmlAdd(types.documentElement,'Override',{PartName:'/ppt/'+path,ContentType:pgTypes})
   }
  }
 }
 const keep=full?original.list.filter(e=>!oldAward(e.key)&&(!e.key.startsWith('ppt/media/')||used.has(e.key.split('/').at(-1)))):[];
 for(const name of used){
  const key='ppt/media/'+name;
  if(files.has(key)||full&&original.map.has(key))continue;
  if(kit.map.has(key))files.set(key,await kit.bytes(key));
  else files.set(key,await localAsset(name))
 }
 for(const e of tags(types,'Override')){
  const part=e.getAttribute('PartName');
  if(part.startsWith('/ppt/media/')&&!used.has(part.split('/').at(-1)))e.remove()
 }
 files.set('ppt/presentation.xml',encodeXml(pres));files.set('ppt/_rels/presentation.xml.rels',encodeXml(rels));files.set('[Content_Types].xml',encodeXml(types));
 return makeZIP(files,externalFile,keep)
}

