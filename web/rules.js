'use strict';
// Awards, ranking, layouts and reveal order. Nothing in this file touches the page.
// "Set" holds the values from Settings > Layout, see tune.js.
const maxNominees=24;
const selections={
 single:'One winner',
 several:'Several recipients, no ranking',
 places:'Ranked places (1st, 2nd, 3rd…)',
 papers:'Ranked by journal impact factor'
};
const reveals=['suspense','group'];   // With an announcement before each winner, or without one
const awardDefaults={
 title:'',label:'',           // Slide title and the short name on its tab
 select:'single',             // One of selections
 reveal:'suspense',           // One of reveals
 heading:'Nominees',note:'',  // Lines above the photos
 caption:'Award recipient',   // Line above the name when there is no ranking
 below:'',                    // Own pattern for the line below the name, see belowStandard
 places:'',                   // Own names for the places, separated by commas
 order:'',                    // 'up' ends with 1st place, 'down' starts with it. Empty: up for impact factors, down for places
 announcePlaces:true,         // Each nominee slide of a ranked award names its place, "The second-place award goes to…"
 selectedOnly:false,          // The lineup shows the recipients, not every nominee
 again:true,                  // The remaining nominees come back after each winner
 lastAgain:true,              // Also when only one of them is left
 only:[],                     // Programmes that can win. Empty means everyone
 column:'',                   // Workbook column that nominates people for this award
 pages:false,pagesTitle:'Achievements',
 music:true,                  // Play music during this award
 index:'q1',minimum:3,strict:true  // Rule for journal papers
};
const newId=()=>crypto.randomUUID().slice(0,8);
function makeAward(values={}){
 return {...awardDefaults,...values,id:values.id||newId(),only:[...(values.only||[])]}
}
const tabName=award=>award.label||award.title||'Untitled award';
const isRanked=award=>award.select==='places'||award.select==='papers';

// The event this tool was first built for. Award ids match its earlier setup files.
function sampleEvent(){
 return {
  event:'PG AWARDS 2026',organisation:'Department of Computing',
  opening:{small:'Department of Computing',title:'Postgraduate Awards',text:'2026 sample ceremony'},
  closing:{small:'Postgraduate Awards 2026',title:'Congratulations',text:'To our nominees and award recipients'},
  awards:[
   {id:'leadership',label:'Leadership',title:'Postgraduate Leadership and Departmental Services Award',column:'Leadership & Service',
    select:'several',reveal:'group',selectedOnly:true,caption:'Departmental service'},
   {id:'innovation',label:'Innovation',title:'Research Innovation and Translation Award',column:'Innovation & Translation',
    select:'places'},
   {id:'impact',label:'High Impact',title:'High Impact Research Excellence Award',column:'High Impact Paper',select:'papers'},
   {id:'masters',label:'Masters',title:'Postgraduate Research Excellence Award (Masters)',column:'Research Excellence',
    only:['MSc'],pages:true,pagesTitle:'Research achievements'},
   {id:'phd',label:'PhD',title:'Postgraduate Research Excellence Award (PhD)',column:'Research Excellence',
    only:['PhD'],pages:true,pagesTitle:'Research achievements'}
  ].map(makeAward)
 }
}
// Choices that make the sample playable at once. High Impact ranks itself.
const samplePicks={
 leadership:['MS-Student-1','MS-Student-2','PHD-Student-2'],
 innovation:['PHD-Student-2','MS-Student-1','PHD-Student-1'],
 masters:['MS-Student-1'],phd:['PHD-Student-2']
};

// Names and headings are compared without accents, spaces and punctuation, so "Tomas" finds "Tomás".
const plainLetters={ø:'o',ł:'l',đ:'d',ð:'d',þ:'th',ß:'ss',æ:'ae',œ:'oe',ı:'i'};
const unaccented=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\ufe00-\ufe0f]/g,'').replace(/[øłđðþßæœı]/g,letter=>plainLetters[letter]);
const plainKey=s=>unaccented(s).replace(/[^\p{L}\p{N}\p{M}]/gu,'');
const sameName=s=>String(s).trim().replace(/\s+/g,' ').toLowerCase();
function programName(text){
 const key=plainKey(text);
 if(['phd','doctorofphilosophy','doctorate','doctoral'].includes(key))return 'PhD';
 if(['msc','master','masters','masterofscience'].includes(key))return 'MSc';
 return String(text??'').replace(/\s+/g,' ').trim().slice(0,40)
}
const accepts=(award,program)=>!award.only.length||award.only.some(only=>plainKey(programName(only))===plainKey(programName(program)));
// Awards that share a workbook column, such as one column split by programme, count as one source.
const sourceKey=award=>plainKey(award.column||award.title||award.label);

// Journal papers
const paperPriority=paper=>paper.rank==='q1'?2:paper.rank==='wos'?1:0;
function eligiblePaper(paper,award){
 const factor=Number(paper.factor);
 if(!paper.journal?.trim()||/^journal to confirm$/i.test(paper.journal.trim()))return false;
 if(String(paper.factor??'').trim()===''||!Number.isFinite(factor))return false;
 if(award.index==='q1'&&paper.rank!=='q1'||award.index==='wos'&&!paperPriority(paper))return false;
 return award.strict?factor>award.minimum:factor>=award.minimum
}
const comparePapers=(a,b)=>Number(b.factor)-Number(a.factor)||paperPriority(b)-paperPriority(a);
function bestPaper(person,award){
 return (person.papers||[]).filter(paper=>eligiblePaper(paper,award)).sort(comparePapers)[0]||null
}
function ranked(people,award){
 const seen=new Set();
 return people.map(person=>({person,paper:bestPaper(person,award)})).filter(row=>row.paper)
  .sort((a,b)=>comparePapers(a.paper,b.paper)||a.person.name.localeCompare(b.person.name))
  .filter(({person})=>{const key=sameName(person.name);if(seen.has(key))return false;seen.add(key);return true})
}
function paperRule(award){
 const index={q1:'Web of Science Q1',wos:'Web of Science'}[award.index];
 return (index?index+' papers':'Journal papers')+' with an impact factor '+(award.strict?'above ':'of at least ')+award.minimum
}

// Scores typed by the operator win over the jury average from the workbook.
function scoreOf(person,id,state){
 const value=state.scores?.[id]?.[person.id]??person.entries?.[id]?.score;
 return value==null||String(value).trim()===''||!Number.isFinite(Number(value))?null:Number(value)
}
function pickIds(value){
 return [...new Set((Array.isArray(value)?value:[value]).filter(id=>typeof id==='string'&&id))]
}
// Recipients in ranking order. The audience order is a separate setting.
function recipients(people,award,state){
 const members=people.filter(person=>person.flags.includes(award.id));
 if(award.select==='papers')return ranked(members,award).map(row=>row.person).filter(person=>!person.entries?.[award.id]?.omit);
 const chosen=pickIds(state.picks?.[award.id]).map(id=>members.find(person=>person.id===id)).filter(Boolean);
 if(award.select==='single')return chosen.slice(0,1);
 if(state.byScore?.[award.id]){
  const value=person=>scoreOf(person,award.id,state)??-Infinity;
  chosen.sort((a,b)=>value(b)-value(a))
 }
 return chosen
}
// Equal values share a place. Without values, the list order decides.
function standing(person,ordered,award,state){
 const value=p=>award.select==='papers'?Number(bestPaper(p,award)?.factor):state.byScore?.[award.id]?scoreOf(p,award.id,state):null;
 const own=value(person),values=ordered.map(value);
 if(own==null)return {rank:1+ordered.findIndex(p=>p.id===person.id),joint:false};
 return {rank:1+values.filter(v=>v!=null&&v>own).length,joint:values.filter(v=>v===own).length>1}
}
function ordinal(rank){
 const n=rank%100;
 return rank+(n>=11&&n<=13?'th':['th','st','nd','rd'][rank%10]||'th')
}
// Words that the slides add by themselves. An event can have its own, for example in another language.
const phrases={
 place:{name:'Announcement of a place',text:'The {place} award goes to…',help:'{place} stands for its name, such as second-place'},
 joint:{name:'Shared place',text:'Joint'},
 top:{name:'Beside 1st place by impact factor',text:'Highest impact factor'},
 recipient:{name:'Below the portrait on an achievement slide',text:'award recipient'},
 page:{name:'Page number of an achievement slide',text:'Page {page} of {pages}',help:'{page} and {pages} stand for the numbers'}
};
const phrase=(key,state,values={})=>(state.words?.[key]||phrases[key].text).replace(/\{(\w+)\}/g,(whole,name)=>values[name]??whole);
const ownPlaces=award=>String(award.places||'').split(/[,;\n]/).map(name=>name.trim());
const placeName=(rank,award)=>ownPlaces(award)[rank-1]||ordinal(rank)+' place';
// The announcement before each place, as in "The joint second-place award goes to…". Own names stay as they are, "The Silver award goes to…".
const placeWords='first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth'.split(' ');
const announcesPlaces=award=>isRanked(award)&&award.reveal!=='group'&&award.announcePlaces;
function placeOf(person,ordered,award,state){
 const {rank,joint}=standing(person,ordered,award,state);
 return (joint?phrase('joint',state).toLowerCase()+' ':'')+(ownPlaces(award)[rank-1]||(placeWords[rank-1]||ordinal(rank))+'-place')
}
function announcement(award,winner,ordered,state){
 if(!winner||award.reveal==='group')return '';
 return announcesPlaces(award)?phrase('place',state,{place:placeOf(winner,ordered,award,state)}):state.cue
}
function placement(person,ordered,award,state){
 const own=person.entries?.[award.id]?.caption;
 if(!isRanked(award))return {rank:0,caption:own??award.caption,px:25.4};
 const {rank,joint}=standing(person,ordered,award,state);
 const caption=(joint?phrase('joint',state)+' ':'')+placeName(rank,award)+(award.select==='papers'&&rank===1?'   /   '+phrase('top',state):'');
 return {rank,caption:own??caption,px:rank===1?31.4:rank===2?28:25.4}
}
// The private selection never changes the order of the nominee photos.
function arrange(people,display={}){
 const result=[...people];
 if(display.order==='az')result.sort((a,b)=>a.name.localeCompare(b.name));
 if(display.order==='shuffle'){
  let seed=display.seed>>>0;
  for(let i=result.length-1;i>0;i--){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const j=Math.floor(seed/4294967296*(i+1));
   [result[i],result[j]]=[result[j],result[i]]
  }
 }
 return result
}

// Rows of a lineup, without one that would stay empty. One row alone holds up to twelve people.
function rowsFor(count,style='auto'){
 const wanted={two:2,three:3}[style];
 if(wanted)return Math.ceil(count/Math.ceil(count/wanted))||1;
 return count>12?3:style!=='one'&&count>5?2:1
}
// Middle of the first row and distance to the next one, for one, two and three rows
const rowPlaces=[,[380,0],[274,252],[244,174]];
// Photo positions on a 1280 x 720 slide: [centre x, row, diameter, label width]
function layout(count,style='auto',{photo=100,spread=100}={}){
 if(!count)return [];
 const rows=rowsFor(count,style),size=Math.ceil(count/rows),larger=photo/100,wider=spread/100;
 const [widest,largest,share]=[,[398,248,.758],[315,134,.72],[300,86,.66]][rows];
 // Photos can grow until their rings touch.
 const pitchOf=people=>Math.min(widest*wider,1210/people),diameter=Math.min(largest*larger,size>1?pitchOf(size)*Math.min(.758,share*larger):largest*larger);
 return Array.from({length:count},(_,i)=>{
  const row=Math.floor(i/size),inRow=Math.min(size,count-row*size),pitch=pitchOf(inRow);
  return [640+(i-row*size-(inRow-1)/2)*pitch,row,diameter,Math.min(380*Math.max(1,wider),pitch-9)]
 })
}

// One round per recipient, in every kind of award: first the lineup, then the recipient. Whoever has received the award is not in the next lineup.
function roundsFor(people,ordered,award){
 const seen=new Set();
 return (ordered.length?ordered:[null]).map(winner=>{
  const waiting=people.filter(person=>!seen.has(person.id));
  if(winner&&!waiting.some(person=>person.id===winner.id))throw Error('Check the selections for '+tabName(award)+' before presenting.');
  if(winner)seen.add(winner.id);
  return {people:waiting,winner}
 })
}
// Impact factors build up to the highest one, unless the operator chose otherwise.
const buildsUp=award=>isRanked(award)&&(award.order?award.order==='up':award.select==='papers');
const revealOrder=(ordered,award)=>buildsUp(award)?[...ordered].reverse():ordered;
// Seconds between two nominees as they appear. Large groups come in faster, and so does a lineup that the audience has seen before.
const staggerFor=(count,returns)=>returns?Math.min(.12,.9/count):[0,.54,.54,.5,.46,.45,.4,.35,.32,.295,.27][count]??2.7/count;
