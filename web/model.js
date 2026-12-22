'use strict';
// The event being edited, what a setup file holds, and the order of slides for each award.
const cueWords='And the award goes to…';
const lookDefaults={
 style:'navy',base:'#0b3654',accent:'#ffd470',   // A colour style, or 'custom' with its own two colours
 font:'Baskerville Old Face',
 background:'',shade:40,                         // Own picture and how much to darken it, in percent
 logo:'',logoStyle:'original',                   // '', 'sample' or a picture. Original, white or panel
 filmRing:false,                                 // The winner video already draws a ring around the photo
 moving:true                                     // Moving background
};
const rates=[.75,1,1.25,1.5,2],walks=[0,10,15,20,30,45,60,90,120],leads=[0,8,10,15,20,30,45,60];   // 0 waits for the presenter
const programmes=['PhD','MSc'];

function emptyModel(values={}){
 return {event:'',organisation:'',cue:cueWords,opening:null,closing:null,awards:[],people:[],picks:{},scores:{},byScore:{},
  display:{},rate:1,walk:0,lead:0,look:{...lookDefaults},warnings:[],filename:'',sample:false,...values}
}
let model=emptyModel(),active=0;

// Reading a setup. Copy only what this tool knows and keep each value's type.
const isObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const words=(v,max)=>typeof v==='string'?v.slice(0,max):'';
const pictureData=v=>typeof v==='string'&&/^data:image\/(?:png|jpeg);base64,/.test(v)?v:'';
function matching(defaults,given,max=200){
 const result={...defaults};
 for(const [key,value] of Object.entries(defaults)){
  const next=given?.[key];
  if(Array.isArray(value)){if(Array.isArray(next))result[key]=next.filter(v=>typeof v==='string').map(v=>v.slice(0,max))}
  else if(typeof next===typeof value&&!(typeof next==='number'&&!Number.isFinite(next)))result[key]=typeof next==='string'?next.slice(0,max):next
 }
 return result
}
function readAward(given){
 const award=makeAward({...matching(awardDefaults,given),id:words(given.id,60)});
 if(!selections[award.select])award.select='single';
 if(!reveals[award.reveal])award.reveal='suspense';
 if(!['q1','wos','any'].includes(award.index))award.index='q1';
 // Older setups only say whether 1st place comes last.
 if(!['up','down'].includes(award.order))award.order=given.lastFirst===true?'up':'';
 return award
}
function readLook(given){
 const look=matching(lookDefaults,given);
 look.background=pictureData(given?.background);
 look.logo=given?.logo==='sample'?'sample':pictureData(given?.logo);
 for(const key of ['base','accent'])if(!/^#[0-9a-f]{6}$/i.test(look[key]))look[key]=lookDefaults[key];
 if(!colourStyles[look.style])look.style='navy';
 if(!['original','white','panel'].includes(look.logoStyle))look.logoStyle='original';
 look.shade=Math.min(90,Math.max(0,look.shade));
 return look
}
const readTitle=given=>isObject(given)?{small:words(given.small,80),title:words(given.title,80),text:words(given.text,160)}:null;
const readPaper=given=>matching({journal:'',factor:'',rank:'unknown',source:'',doi:'',evidence:''},{...given,factor:String(given.factor??'')},1000);
function readEntry(given){
 const entry={};
 for(const [key,max] of Object.entries({detail:400,hint:400,caption:80,source:12000,list:12000}))if(typeof given[key]==='string')entry[key]=given[key].slice(0,max);
 if(Number.isFinite(given.score))entry.score=given.score;
 if(given.omit)entry.omit=true;
 if(isObject(given.found))entry.found={list:words(given.found.list,12000),notes:(Array.isArray(given.found.notes)?given.found.notes:[]).map(note=>words(note,300))};
 return entry
}
// The first event tool stored text by type instead of by award.
function fromEventTool(person){
 if(!isObject(person)||isObject(person.entries))return person;
 const entries={},put=(id,values)=>{entries[id]={...entries[id],...values}};
 for(const [from,to] of [['details','detail'],['defaults','hint'],['source','source']])
  for(const [id,text] of Object.entries(isObject(person[from])?person[from]:{}))put(id,{[to]:text});
 const research=person.program==='MSc'?'masters':'phd';
 if(person.achievements!=null)put(research,{list:person.achievements});
 if(isObject(person.research))put(research,{found:person.research});
 if(person.omit)put('impact',{omit:true});
 return {...person,entries}
}
function readModel(saved){
 if(!isObject(saved)||!Array.isArray(saved.people))throw Error('Choose a setup file saved by this slide maker.');
 const given=Array.isArray(saved.awards)?saved:{...sampleEvent(),opening:null,closing:null,look:{logo:'sample'},...saved};
 const next=emptyModel({
  event:words(given.event,40),organisation:words(given.organisation,80),cue:words(given.cue,60)||cueWords,
  opening:readTitle(given.opening),closing:readTitle(given.closing),look:readLook(given.look),
  warnings:(Array.isArray(given.warnings)?given.warnings:[]).map(note=>words(note,300)).filter(Boolean),
  filename:words(given.filename,200),sample:!!given.sample
 });
 for(const item of given.awards.filter(isObject)){
  const award=readAward(item);
  if(next.awards.some(other=>other.id===award.id))award.id=newId();
  next.awards.push(award)
 }
 const ids=new Set(next.awards.map(award=>award.id)),names=new Set(),people=new Set();
 for(const item of given.people.map(fromEventTool)){
  const name=words(item?.name,80).trim(),id=words(item?.id,80);
  if(!name||!id||names.has(sameName(name))||people.has(id))throw Error('This setup has an unnamed or repeated nominee. Save it again from the slide maker.');
  names.add(sameName(name));people.add(id);
  const own=list=>[...new Set(Array.isArray(list)?list:[])].filter(value=>ids.has(value));
  const entries={};
  for(const [key,value] of Object.entries(isObject(item.entries)?item.entries:{}))if(ids.has(key)&&isObject(value))entries[key]=readEntry(value);
  next.people.push({id,name,program:programName(item.program),organisation:words(item.organisation,80),photo:pictureData(item.photo),
   flags:own(item.flags),removed:own(item.removed),papers:(Array.isArray(item.papers)?item.papers:[]).filter(isObject).map(readPaper),papersEdited:!!item.papersEdited,manual:!!item.manual,entries})
 }
 for(const key of ['picks','scores','byScore','display'])if(isObject(given[key]))next[key]=structuredClone(given[key]);
 next.rate=rates.includes(given.rate)?given.rate:1;
 next.walk=walks.includes(given.walk)?given.walk:0;
 next.lead=leads.includes(given.lead)?given.lead:0;
 cleanChoices(next);
 return next
}
// Forget choices for people or awards that are no longer there.
function cleanChoices(state){
 for(const map of [state.picks,state.scores,state.byScore,state.display])
  for(const id of Object.keys(map))if(!state.awards.some(award=>award.id===id))delete map[id];
 for(const award of state.awards){
  const ids=pickIds(state.picks[award.id]).filter(id=>state.people.some(person=>person.id===id&&person.flags.includes(award.id)));
  if(ids.length)state.picks[award.id]=ids;else delete state.picks[award.id]
 }
}

// Who is in each award
const members=award=>model.people.filter(person=>person.flags.includes(award.id));
const winners=award=>recipients(model.people,award,model);
const displayFor=award=>model.display[award.id]||{};
const entryOf=(person,award)=>person.entries[award.id]??={};
function audience(award,neutral=false){
 const nominees=members(award),chosen=winners(award);
 const shown=award.selectedOnly&&!neutral&&chosen.length?nominees.filter(person=>chosen.includes(person)):nominees;
 return arrange(shown,displayFor(award))
}
const isReady=award=>winners(award).length>0&&audience(award).length<=maxNominees;
const canList=award=>members(award).length>0&&members(award).length<=maxNominees;
const rate=()=>Number(model.rate)||1;
const walk=()=>Number(model.walk)||0;
const lead=()=>Number(model.lead)||0;

// Text below the winner's name
function sublineOf(person,award){
 const paper=award.select==='papers'?bestPaper(person,award):null;
 const parts=paper?[person.program,{q1:'WoS Q1',wos:'WoS indexed'}[paper.rank],'Impact factor '+paper.factor]:
  [person.program,person.organisation||model.organisation];
 return parts.filter(Boolean).join('   /   ')
}
function detailOf(person,award){
 const entry=person.entries[award.id]||{};
 return (entry.detail??(award.select==='papers'?bestPaper(person,award)?.journal:entry.hint)??'').trim()
}

// Every slide of an award, in the order the audience sees them. Each one becomes one PowerPoint slide.
function slidesFor(award,neutral=false){
 const ordered=neutral?[]:winners(award),slides=[],together=award.reveal==='group';
 for(const {people,winner,showGroup} of roundsFor(audience(award,neutral),revealOrder(ordered,award),award)){
  if(showGroup&&people.length)slides.push({kind:'group',award,people,winner:together?null:winner,ordered});
  if(!winner)continue;
  // The portrait grows out of the slide before. After another recipient, it takes the place of the portrait that is there.
  slides.push({kind:'winner',award,winner,ordered,from:together?null:slides.at(-1)});
  if(award.pages)for(const page of achievementPages(winner,award))slides.push({kind:'page',award,winner,page})
 }
 return slides
}
const titleSlide=key=>({kind:'title',key,words:model[key]});
