'use strict';
const awards=[
 {id:'masters',label:'Masters',title:'Postgraduate Research Excellence Award (Masters)',lines:'Postgraduate Research\nExcellence Award (Masters)'},
 {id:'phd',label:'PhD',title:'Postgraduate Research Excellence Award (PhD)',lines:'Postgraduate Research\nExcellence Award (PhD)'},
 {id:'impact',label:'High Impact',title:'High Impact Research Paper Award',lines:'High Impact Research\nPaper Award'},
 {id:'innovation',label:'Innovation',title:'Research Innovation and Translation Award',lines:'Research Innovation and\nTranslation Award'},
 {id:'leadership',label:'Leadership',title:'Postgraduate Leadership & Departmental Services Award',lines:'Postgraduate Leadership &\nDepartmental Services Award'}
];
function bestPaper(person){
 return person.papers.filter(p=>p.rank==='q1'&&p.journal.trim()&&p.journal!=='Journal to confirm'&&Number.isFinite(Number(p.factor))&&Number(p.factor)>3)
  .sort((a,b)=>Number(b.factor)-Number(a.factor))[0]||null
}
function ranked(entries){
 const seen=new Set();
 return entries.filter(p=>p.flags.includes('impact')).map(person=>({person,paper:bestPaper(person)})).filter(r=>r.paper)
 .sort((a,b)=>Number(b.paper.factor)-Number(a.paper.factor)||a.person.name.localeCompare(b.person.name))
 .filter(({person})=>{const k=person.name.trim().replace(/\s+/g,' ').toLowerCase();if(seen.has(k))return false;seen.add(k);return true})
}
function twoRows(n,style='auto'){
 return n>1&&(style==='two'||(style!=='one'&&n>5))
}
function arrange(people,style={}){
 const result=[...people];
 if(style.order==='az')result.sort((a,b)=>a.name.localeCompare(b.name));
 if(style.order==='shuffle'){
  let seed=style.seed>>>0;
  for(let i=result.length-1;i>0;i--){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const j=Math.floor(seed/4294967296*(i+1));
   [result[i],result[j]]=[result[j],result[i]]
  }
 }
 return result
}
// Timings in seconds of the existing 10 / 13 second lead-in, before speed scaling.
function revealCue(lead,dense=false,category=''){
 // The announcement borrows the heading area. Keep the grid intact until the cue ends.
 const raised=dense||!['leadership','masters'].includes(category);
 return {
  y:dense?103:raised?181:202,
  px:dense?58:raised?48:54,
  heading:[lead-4.65,.60],
  appear:[lead-4,.85],
  dissolve:[lead-1.62,.80],
  roster:[lead-.76,.74]
 }
}
function loweredRow(category,n,style){
 return (category==='masters'||category==='leadership')&&n<=5&&!twoRows(n,style)
}
function layout(n,style='auto',category=''){
 if(!n)return [];
 const fixed={
  3:[256,[[357.33,240,640,1040]]],
  5:[184,[[368,152,396,640,884,1128]]],
  7:[152,[[266.67,184,488,792,1096],[520,336,640,944]]],
  8:[152,[[266.67,184,488,792,1096],[520,184,488,792,1096]]]
 };
 const dense=twoRows(n,style),counts=dense?[Math.ceil(n/2),Math.floor(n/2)]:[n];
 let [d,rows]=(dense===(n>5)&&fixed[n])||[dense?148:Math.min(250,1010/n),counts.map((c,j)=>[!dense?357:j===0?266:520,...Array.from({length:c},(_,i)=>640+(i-(c-1)/2)*Math.min(325,1210/c))])];
 if(loweredRow(category,n,style)){
  // Give the leadership eligibility line its own space, even as the roster shrinks.
  const center=category==='leadership'?422:402;
  d=n===5?184:n===4?232:248;
  const pitch=[0,0,402,392,300,244][n];
  rows=[[center,...Array.from({length:n},(_,i)=>640+(i-(n-1)/2)*pitch)]]
 }
 return rows.flatMap(([y,...xs])=>xs.map(x=>[x,y,d,Math.min(380,1210/xs.length-7)]))
}
function nameLines(name,split){
 const words=name.trim().split(/\s+/);
 if(!split||words.length<2)return [name];
 const choices=words.slice(1).map((_,i)=>[words.slice(0,i+1).join(' '),words.slice(i+1).join(' ')]);
 const widest=lines=>Math.max(...lines.map(s=>s.length));
 return choices.sort((a,b)=>widest(a)-widest(b))[0]
}
function initials(name){const parts=name.trim().split(/\s+/);return (parts.length>3?[parts[0],parts[1],parts.at(-1)]:parts).map(s=>s[0]).join('').toUpperCase()}
// The private selection never changes the display order of the nomination grid.
function pickIds(value){
 return [...new Set((Array.isArray(value)?value:[value]).filter(id=>typeof id==='string'&&id))]
}
function recipients(list,category,settings){
 if(category==='impact')return ranked(list).filter(r=>!r.person.omit).map(r=>r.person);
 const ordered=pickIds(settings.picks[category]).map(id=>list.find(p=>p.id===id)).filter(Boolean);
 if(category==='phd'||category==='masters')return ordered.slice(0,1);
 if(settings.byScore?.[category]){
  const value=p=>{
   const score=settings.scores?.[category]?.[p.id];
   return score!==undefined&&score!==''&&Number.isFinite(+score)?+score:-Infinity
  };
  ordered.sort((a,b)=>value(b)-value(a))
 }
 return ordered
}
function roundsFor(people,ordered,seconds=0,rate=1){
 const seen=new Set(),rounds=[];
 let start=0;
 for(const winner of ordered.length?ordered:[null]){
  if(winner&&seen.has(winner.id))continue;
  const remaining=people.filter(p=>!seen.has(p.id));
  if(winner&&!remaining.some(p=>p.id===winner.id))throw Error('Check the award selections before presenting.');
  const lead=remaining.length>5?13:10;
  const end=start+(lead+1.55)/rate+(seconds||2.5/rate);
  rounds.push({people:remaining,winner,start,lead,end,index:rounds.length});
  start=end;
  if(winner)seen.add(winner.id)
 }
 return rounds
}
if(typeof module!=='undefined')module.exports={bestPaper,ranked,layout,pickIds,recipients,roundsFor,arrange,twoRows,revealCue};

