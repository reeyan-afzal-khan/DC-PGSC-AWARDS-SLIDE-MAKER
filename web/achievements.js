'use strict';
// The list behind the achievement slides: one item per line, with a venue after an em dash.
const doiPattern=/\b1?0\.\d{4,9}\/[a-z0-9.()_/-]+/ig;
const withoutLinks=line=>cleanText(line.replace(/(?:https?:\/\/|www\.|(?:dx\.)?doi\.org\/)\S*|\S+@\S+/gi,'').replace(doiPattern,'').replace(/\b\d{7,}\b/g,''));
// Submissions write a work as "Title | Date". The date is not shown on the slide.
const workLine=text=>withoutLinks(text).split(' | ')[0].replace(/^[\s"“”.:;,-]+|[\s"“”.:;,-]+$/g,'');

// People write submissions in many ways, so every line is read as a new entry, a title, a venue or a field to skip.
const workKinds='(?:journal|conference|book ?chapter|book|paper|publication|article|ach(?:ie|ei)vement|award|project|patent|contribution|work)s?(?: paper| article)?';
const sectionLine=new RegExp('^[\\s[•*-]*(?:research )?(?:'+workKinds+'|proceedings|collaborations?(?: works?)?)\\s*\\]?\\s*:?\\s*$','i');
const headingLine=new RegExp('^[\\s[•*-]*(?:collaboration works?\\s*[–—:-]\\s*)?'+workKinds+'\\s*#?\\s*\\d{1,2}(?!\\d)\\s*\\]?\\s*[:.)–—-]*\\s*(.*)$','i');
const numberedLine=/^\(?\d{1,2}\s*[.)–—-]\s*(?!\d{3,}\/)(\D.*)$/,bulletLine=/^(?:[•●▪*·✓➢➤]|[–-]\s)\s*(.*)$/,fieldLine=/^([\p{L}][^:\n]{0,70}?)\s*:\s*(.*)$/u;
const venueLabel=/^(?:(?:journal|conference|book|proceedings)(?:journal|conference)?(?:name|title)?|publication(?:name)?|name|publishedin)$/;
const titleLabel=/^(?:paper|article|project|work|innovation|publication|chapter|thesis|research)?tit+le|^(?:award|innovation|project|achievement)name$/,weakTitle=/^(?:role(?:and)?initiatives?|contribution|activity|initiative)$/;
const otherLabel=/^(?:(?:journal|conference|paper|publication|article|co|first|second|main|corresponding)?(?:authors?|authorship|doi|index|quartile|dates?|status|if|jif|impactfactor|year|month|location|type|link|url|number|volume|issue|pages?|position)|publi|google|scholar|whatsapp|matric|e?mail|phone|submission|sjr|scimago|scopus|wos|webofscience|cite|citation|role|supervisor|ebook|isbn|issn|venue|organi[sz]er|support|evidence|verif|licen[cs]e|developer|brief|description|website|source|software|release|total|profile|nominee)/;
const unfinished=(text,next)=>/\b(?:for|of|and|or|the|a|an|in|on|with|using|via|to|by|from|at|as)$/i.test(text)||/^\p{Ll}/u.test(next);
function recordsOf(text){
 const records=[];let record=null,last='';
 const open=(kind,plain='')=>{record={kind,title:'',venue:'',doi:'',plain,labels:new Set()};records.push(record);last='plain'},close=()=>{record=null;last=''};
 for(const raw of String(text||'').split(/\r?\n/)){
  let line=raw.trim();
  if(!line){if(record&&(record.doi||record.kind!=='work'||record.bullet))close();last='';continue}
  if(sectionLine.test(line)){close();continue}
  const heading=line.match(headingLine),numbered=!heading&&line.match(numberedLine),bullet=!heading&&!numbered&&line.match(bulletLine);
  if(heading||numbered){
   open('work');
   // "[Journal 5] ACCEPTED MANUSCRIPT – IN PRODUCTION: Title" starts with its status.
   line=(heading||numbered)[1].trim().replace(/^(?=[^a-z]*\b(?:ACCEPTED|PUBLISHED|PRODUCTION|REVIEW|MANUSCRIPT|CHAPTER|PRESS|SUBMITTED)\b)[^a-z]{8,}(?::\s*|$)/,'')
  }else if(bullet)line=bullet[1].trim();
  const field=line.match(fieldLine),label=field?plainKey(field[1].replace(/\([^)]*\)/g,'')):'';
  const kind=venueLabel.test(label)?'venue':titleLabel.test(label)||weakTitle.test(label)&&!record?.title&&!record?.plain?'title':otherLabel.test(label)||weakTitle.test(label)?'other':'';
  const value=kind?workLine(field[2]):withoutLinks(line);
  if(bullet&&!kind){if(record?.title||record?.plain||record?.doi)close();if(!record)open('work');record.bullet=true}
  if(kind==='title'||kind==='venue'){
   const key=kind==='title'?kind:label.replace(/name$/,'');
   if(record?.labels.has(key))close();   // The same field again starts the next work.
   if(!record)open('field');
   record.labels.add(key);last=kind;
   if(kind==='title')record.title=value;else if(!record.venue&&!/^(?:vol|volume|issue)\b/i.test(value))record.venue=value
  }
  for(const found of line.match(doiPattern)||[]){
   const doi=found.replace(/^0\./,'10.').replace(/[.()]+$/,'').toLowerCase();
   if(record?.doi&&record.doi!==doi)close();
   if(!record)open('field');
   record.doi=doi
  }
  if(kind){if(kind==='other')last=kind;continue}
  if(!workLine(value))continue;
  if(record&&last==='title'&&unfinished(record.title,value)){record.title+=' '+value;continue}
  if(record&&last==='other'&&!bullet)continue;   // More text of a field that is not shown
  if(record?.kind==='loose'&&!unfinished(record.plain,value))close();
  if(!record){open('loose',value);continue}
  if(!record.title&&(!record.doi||!record.plain))record.plain=(record.plain+' '+value).trim()
 }
 return records
}
// A title inside a citation, or the text itself
function titleOf({title,plain}){
 const quoted=plain.match(/[“"]([^”"]{12,}?)[.,]?[”"]/)?.[1],cited=/^\p{Lu}[\p{L}'’-]+,\s*\p{Lu}\./u.test(plain)&&plain.match(/\((?:19|20)\d\d[a-z]?\)[.,:]?\s*([^.]{12,})\./)?.[1];
 const text=title||quoted||cited||(plain.length>240&&plain.match(/^.{15,240}?[.!?](?=\s)/)?.[0])||plain;
 return workLine(text.replace(/\s*\((?:journal|conference|book chapter|workshop|poster)(?: paper| article)?\)\s*$/i,''))
}
// Build a first list from submitted evidence. The operator can edit every line afterwards.
function listFrom(evidence){
 const found=recordsOf(evidence).map(record=>({...record,title:titleOf(record),venue:record.venue.replace(/\s*\([^)]*\b(?:vol|issue|art|pp|scopus|wos|web of science|Q[1-4]|SCIE|ESCI)\b[^)]*\)/gi,'').trim()}));
 const sure=found.filter(({kind,title,doi})=>doi||title&&kind!=='loose'),items=[],seen=new Map(),notes=[],untitled=[];
 // Two works can share a title, so the DOI decides whether an entry is a repeat.
 for(const {title,venue,doi} of sure.length?sure:found.filter(({title,venue})=>title||venue)){
  const line=title?title+(venue&&!title.includes(' — ')?' — '+venue:''):venue||'Research paper, DOI '+doi,key=doi||plainKey(title||venue),other=seen.get(key);
  if(!doi&&title&&items.some(item=>plainKey(item.title)===plainKey(title)))continue;
  if(other){
   if(!title||!other.title||plainKey(title)===plainKey(other.title)){if(title&&!other.title)Object.assign(other,{title,line});continue}
   notes.push('Two titles share '+doi+'. Check the submission before presenting.')
  }
  const item={title,line,doi};seen.set(key,item);items.push(item)
 }
 for(const item of items)if(!item.title&&item.doi)untitled.push(item.doi);
 if(untitled.length)notes.push(untitled.length===1?'No title was given for '+untitled[0]+'. Check this item.':'No title was given for '+untitled.length+' items. They show the journal or the DOI instead.');
 return {list:items.map(item=>item.line).join('\n'),notes:[...new Set(notes)]}
}

const listOf=(person,award)=>person.entries[award.id]?.list??person.entries[award.id]?.found?.list??'';
const countLines=text=>(text||'').split('\n').filter(line=>line.trim()).length;
const rowPitch=1.22;
const pageCache=new WeakMap();
// Where the list stands, and the two lines above it. Those start at the same height, whatever their size.
function listArea(award,set){
 const {spot,left,shift,room}=stageFor(award,set),title=48*(set.pageTitle/100-1),line=22*(set.pageAward/100-1),top=224+(title+line)*.76;
 // "Aside" is the room from the middle of the portrait to the list. The name below a small portrait needs some of it.
 const start=126+shift,aside=left?start-60-spot.x:spot.x-start-608-room,spare=Math.max(0,215-aside);
 return {left:left?start+spare:start,width:608+room-spare,aside:aside+spare,top,height:624-top,title:141+title*.38,award:188+title*.76+line*.38}
}
// Fit the list on as few slides as possible and spread the items evenly. A work stays with its venue.
function achievementPages(person,award){
 const works=listOf(person,award).split(/\r?\n/).map(line=>line.trim()).filter(Boolean),set=tuned(award),area=listArea(award,set);
 const key=JSON.stringify([works,award.id,area,set.list,set.venue,set.itemGap,model.look.textFont,palette.soft,palette.second]);
 if(!pageCache.has(person))pageCache.set(person,new Map());
 const cache=pageCache.get(person),cached=cache.get(award.id);
 if(cached?.key===key)return cached.pages;
 const few=works.length<=3,large=scaled(few?27:24,set.list),small=scaled(few?20:18,set.venue),sans={sans:true},blocks=[];
 works.forEach((work,index)=>{
  const [title,...venue]=work.split(' — ');
  const rows=[...wrapText(title,area.width,large,sans).map(text=>({text,px:large,color:palette.soft})),
   ...wrapText(venue.join(' — '),area.width,small,sans).map(text=>({text,px:small,color:palette.second}))];
  let block=null;
  for(const row of rows){
   const height=row.px*rowPitch;
   if(!block||block.h+height>area.height){block={index,first:!block,rows:[],h:0};blocks.push(block)}
   block.rows.push(row);block.h+=height
  }
  // Whole paragraphs for PowerPoint, unless the entry runs over two slides
  if(block.first)block.flow=[{text:title,px:large,color:palette.soft},...venue.length?[{text:venue.join(' — '),px:small,color:palette.second}]:[]]
 });
 // Fewest pages first, then similar heights so the last page is not nearly empty.
 const plan=[{cost:0}];
 for(let end=1;end<=blocks.length;end++){
  let used=0;
  for(let from=end-1;from>=Math.max(0,end-6);from--){
   used+=blocks[from].h+(from<end-1?16:0);
   if(used>area.height)break;
   const cost=plan[from].cost+1e6+(area.height-used)**2;
   if(!plan[end]||cost<plan[end].cost)plan[end]={cost,from}
  }
 }
 const sets=[];
 for(let end=blocks.length;end>0;end=plan[end].from)sets.unshift(blocks.slice(plan[end].from,end));
 const pages=sets.map((blocks,i)=>{
  const height=blocks.reduce((sum,block)=>sum+block.h,0),gap=blocks.length>1?Math.min(set.itemGap,(area.height-height)/(blocks.length-1)):0;
  let y=area.top+(area.height-height-gap*(blocks.length-1))*.37;
  const placed=blocks.map(block=>{const item={...block,y};y+=block.h+gap;return item});
  return {number:i+1,total:sets.length,blocks:placed,items:blocks.map(block=>block.index+1)}
 });
 cache.set(award.id,{key,pages});return pages
}
