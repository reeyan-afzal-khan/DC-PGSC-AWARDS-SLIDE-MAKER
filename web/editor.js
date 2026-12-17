'use strict';
let model={event:'PG AWARDS 2026',people:[],picks:{},warnings:[]},info={template:!!$('asset-reveal-winner.mp4')},busy=false;
let draft=null,backup=null,added=false,focusId='',pendingPaint=0;
const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el};
const members=j=>model.people.filter(p=>p.flags.includes(awards[j].id));
const winners=j=>recipients(members(j),awards[j].id,model);
const displayFor=(j=active)=>model.display?.[awards[j].id]||{};
const audienceRoster=j=>arrange(members(j),displayFor(j));
const rate=()=>Number(model.rate)||1;
const walk=()=>Number(model.walk)||0;
function cleanSelections(state){
 for(const {id} of awards){
  const ids=pickIds(state.picks[id]).filter(k=>state.people.some(p=>p.id===k&&p.flags.includes(id)));
  if(id==='impact'||!ids.length)delete state.picks[id];
  else state.picks[id]=id==='phd'||id==='masters'?ids[0]:ids
 }
}
function resetPlayback(){
 pause();time=0;held=preview=allPlaying=false;previous=null;sync();draw();updateButton()
}
function syncDisplay(){
 const prefs=displayFor();
 $('layoutMode').value=prefs.layout||'auto';$('orderMode').value=prefs.order||'roster';
 $('reshuffle').hidden=prefs.order!=='shuffle';
 $('rate').value=String(rate());$('walk').value=String(walk());
 $('walkHelp').textContent=walk()?
  'Each reveal holds for '+walk()+' seconds. Layout and nominee order apply to this award. Speed and stage time apply to all five.':
  'Wait for the stage walk, then click or press → in full screen. Videos hold for 15 seconds. Speed and stage time apply to all five awards.'
}
function changeDisplay(e){
 const category=awards[active].id;
 model.display??={};
 const options=model.display[category]??={};
 if(e.target.id==='resetView'){delete model.display[category];model.rate=1;model.walk=0}
 else{
  options.layout=$('layoutMode').value;options.order=$('orderMode').value;
  if(options.order==='shuffle'&&(!options.seed||['reshuffle','orderMode'].includes(e.target.id)))options.seed=crypto.getRandomValues(new Uint32Array(1))[0];
  model.rate=+$('rate').value;model.walk=+$('walk').value
 }
 resetPlayback();syncDisplay();remember()
}
for(const id of ['layoutMode','orderMode','rate','walk'])$(id).onchange=changeDisplay;
$('reshuffle').onclick=$('resetView').onclick=changeDisplay;
const uniqueName=s=>s.trim().replace(/\s+/g,' ').toLocaleLowerCase();
function subline(p,j){return j===2?p.program+'   ·   WoS Q1   ·   Impact factor '+bestPaper(p).factor:p.program+'   ·   Department of Computing'}
function description(p,j){return (p.details[awards[j].id]??(j===2?bestPaper(p)?.journal:p.defaults?.[awards[j].id])??'').trim()}
const readyAll=()=>awards.every((a,j)=>winners(j).length>0&&members(j).length<=12);
function saveFile(blob,name){
 const a=make('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),120000)
}
function message(msg,err=false){
 $('notice').hidden=!msg;$('notice').textContent=msg;$('notice').classList.toggle('bad',err)
}
const savedInputs=JSON.parse($('rosterSnapshot').textContent);
// A revised example workbook must not reopen the previous sample roster.
const sessionKey=savedInputs.sample
 ? 'dcpg2026.sample.v2.'+crc32(encoder.encode(JSON.stringify(savedInputs.eventRows)))
 : 'dcpg2026.event.v2';
if(savedInputs.sample)document.title='Sample | '+document.title;
function remember(){
 if(draft||!model.people.length)return;
 try{
  localStorage.setItem(sessionKey,JSON.stringify(model));
  $('privacy').textContent='Saved in this browser. Save setup for a portable copy.'
 }catch{$('privacy').textContent='Use Save setup to keep your changes.'}
}
function localAsset(name){
 const raw=$('asset-'+name)?.textContent;
 if(!raw)throw Error('Missing local media '+name+'. Turn off background videos to use animated rings only.');
 return decode64(raw)
}
function lock(value){
 document.querySelectorAll('button,input,textarea,select').forEach(e=>{if(value){e.dataset.was=e.disabled?'1':'0';e.disabled=true}else if(e.dataset.was){e.disabled=e.dataset.was==='1';delete e.dataset.was}});
 if(!value)controls()
}
function controls(){
 const has=winners(active).length>0,all=readyAll(),fits=members(active).length<=12;
 $('seeResearch').hidden=active>=2||!has;
 $('seeResearch').disabled=busy||!fits||!achievementPages(winners(active)[0],active).length;
 for(const id of ['play','present','seek','record','last','again','pair'])$(id).disabled=!has||!fits||busy;
 $('full').disabled=!all||busy;$('all').disabled=$('awards').disabled=!all||busy;
 $('nomOnly').disabled=busy||!awards.every((a,j)=>members(j).length>0&&members(j).length<=12);
 $('motionRow').hidden=!info.template;$('audio').hidden=!info.template;
 $('exportHint').textContent=(!all?'Choose the remaining winners. ':'')+'For the full deck, select the original 40-slide PowerPoint template. The awards-only file works on its own.';
 $('filename').textContent=model.filename||'Manual roster';
 const missing=eventRoster.filter(q=>!model.people.some(p=>fieldKey(p.name)===fieldKey(q.name)));
 const stale=model.people.length>0&&!model.rosterVersion&&missing.length>0&&model.people.every(p=>eventRoster.some(q=>fieldKey(q.name)===fieldKey(p.name)&&q.program===p.program));
 $('rosterUpdate').hidden=!stale;
 if(stale)$('updateInfo').textContent='This setup has '+model.people.length+' of '+eventRoster.length+' nominees. Update the workbook data and keep matching selections, photos and edits.';
 $('matchCount').textContent=model.people.filter(p=>p.photo).length+' of '+model.people.length+' photos';
 $('next').textContent=active===4?'First award →':'Next award →';
 $('summary').textContent=model.people.length+' nominees  ·  '+model.people.reduce((n,p)=>n+p.flags.length,0)+' nominations  ·  '+awards.filter((a,j)=>winners(j).length).length+' of 5 awards ready'
}
function tabs(){
 $('tabs').replaceChildren();
 awards.forEach((award,j)=>{
  const b=make('button',j===active?'active':''),t=make('b','',award.label),w=winners(j);
  t.dataset.step='0'+(j+1);
  b.id='tab'+j;b.title=award.title;b.setAttribute('aria-pressed',active===j);
  b.append(t,make('small','',j>=2?w.length+' selected of '+members(j).length:w[0]?.name||members(j).length+' nominees'));
  b.onclick=()=>goTo(j);$('tabs').append(b)
 });
 const area=$('tabs'),btn=$('tab'+active);
 if(area.scrollWidth>area.clientWidth)area.scrollLeft=btn.offsetLeft-area.offsetLeft-(area.clientWidth-btn.offsetWidth)/2;
 controls()
}
function imageOf(p){const img=make('img');img.alt='';img.src=photos.get(p.id)?.src||letterPhoto(p.name);return img}
function textFor(p){
 const qualified=bestPaper(p);
 if(qualified)return 'Q1   /   IF '+qualified.factor;
 if(!p.papers.length)return 'Add paper details';
 if(p.papers.some(x=>x.rank==='unknown'&&Number(x.factor)>3))return 'Confirm WoS quartile';
 if(p.papers.some(x=>x.rank==='q1'&&!x.factor))return 'Missing impact factor';
 return 'No qualifying paper'
}
function renderList(){
 const people=members(active),w=winners(active),high=active===2,multiple=active>=2;
 $('title').textContent=multiple?'Select recipients':'Choose a winner';
 $('badge').textContent=people.length+' nominated';
 $('rule').textContent=high?'Only Web of Science Q1 papers above 3.0 qualify. Each nominee counts once, using their highest eligible impact factor.':multiple?'Select one or more recipients. Set the reveal order below the preview. The audience sees only the nominees.':'Select one recipient. Use Edit to change their photo or nominations.';
 $('people').replaceChildren();$('ranking').replaceChildren();
 if(!people.length)$('people').append(make('p','empty','Add a nominee or import a workbook to begin.'));
 for(const p of people){
  const selected=w.includes(p),line=make('div','person'+(selected?' selected':'')),lbl=make('label'),radio=make('input'),who=make('div','who');
  radio.type=multiple?'checkbox':'radio';radio.name='winner';radio.value=p.id;radio.checked=selected;radio.disabled=high&&!bestPaper(p);
  radio.onchange=()=>{
   pause();allPlaying=false;
   const key=awards[active].id,ids=pickIds(model.picks[key]);
   if(high)p.omit=!radio.checked;
   else if(multiple)model.picks[key]=radio.checked?[...ids,p.id]:ids.filter(id=>id!==p.id);
   else model.picks[key]=p.id;
   focusId=p.id;resetPlayback();render();remember();message('')
  };
  who.append(make('b','',p.name),make('small','',high?textFor(p):p.program));
  lbl.append(imageOf(p),who,radio);
  const edit=make('button','link',high?'Papers':'Edit');edit.onclick=()=>editPerson(p);edit.setAttribute('aria-label','Edit '+p.name);
  line.append(lbl,edit);$('people').append(line)
 }
 if(multiple)renderRanking(w,high);
 $('nextHelp').textContent=people.length>12?'The presentation fits up to 12 nominees per award. Adjust the nominations before exporting.':'';
 setHighlight()
}
function renderRanking(w,high){
 const key=awards[active].id,scored=!!model.byScore?.[key],area=$('ranking');
 const heading=make('div','rankHead');heading.append(make('h2','','Reveal order'));
 if(!high){
  const lbl=make('label','','Order by'),mode=make('select');mode.id='rankMode';
  mode.add(new Option('Manual ranking','manual'));mode.add(new Option('Highest score first','score'));
  mode.value=scored?'score':'manual';
  mode.onchange=()=>{model.byScore??={};model.byScore[key]=mode.value==='score';resetPlayback();renderList();remember()};
  lbl.append(mode);heading.append(lbl)
 }
 area.append(heading,make('p','',high?'Highest qualifying impact factor first. Check journal rankings in Papers.':scored?'Scores stay private. Ties follow selection order. Unscored recipients appear last.':'Place the highest-ranked recipient first. Use the arrows to move names. The nominee grid stays in its own order.'));
 if(!w.length)area.append(make('p','empty','Select recipients to build the reveal sequence.'));
 w.forEach((p,i)=>{
  const row=make('div','rank'),who=make('div','who'),check=make('button','link','Winner'),grid=make('button','link','Roster');
  who.append(make('b','',p.name),make('small','',high?bestPaper(p).journal:p.program));
  row.append(make('span','',String(i+1).padStart(2,'0')),imageOf(p),who);
  if(high)row.append(make('b','','IF '+bestPaper(p).factor));
  else if(scored){
   const box=make('label','scoreBox'),score=make('input','score');
   score.type='number';score.step='any';score.placeholder='Score';score.value=model.scores?.[key]?.[p.id]??'';
   score.setAttribute('aria-label','Score for '+p.name);
   score.oninput=()=>{
    model.scores??={};model.scores[key]??={};model.scores[key][p.id]=score.value;
    resetPlayback();remember();
    // Keep the focused input in place while typing. The queue is sorted immediately.
    const sorted=winners(active);
    area.querySelectorAll('.rank').forEach(el=>el.firstChild.textContent=String(sorted.findIndex(w=>w.id===el.dataset.person)+1).padStart(2,'0'))
   };
   score.onblur=()=>{
    const slots=[...area.querySelectorAll('.rank')];
    const sorted=winners(active);
    slots.forEach(el=>el.style.order=String(sorted.findIndex(w=>w.id===el.dataset.person)+1))
   };
   score.onkeydown=e=>{if(e.key==='Enter')score.blur()};
   box.append(make('span','','Score'),score);row.append(box)
  }else{
   const buttons=make('div','orderButtons');
   for(const dir of [-1,1]){
    const move=make('button','',dir<0?'↑':'↓');move.disabled=!w[i+dir];
    move.title='Move '+p.name+(dir<0?' up':' down');move.setAttribute('aria-label',move.title);
    move.onclick=()=>{
     const ids=w.map(x=>x.id);[ids[i],ids[i+dir]]=[ids[i+dir],ids[i]];
     model.picks[key]=ids;resetPlayback();renderList();remember()
    };
    buttons.append(move)
   }
   row.append(buttons)
  }
  row.dataset.person=p.id;
  grid.setAttribute('aria-label','Preview roster before '+p.name);
  grid.onclick=()=>{
   pause();focusId=p.id;setHighlight();
   const r=sequence().find(round=>round.winner.id===p.id);
   jump(r.start+1.35/rate());stage.scrollIntoView({block:'center'})
  };
  check.setAttribute('aria-label','Preview '+p.name);check.onclick=()=>{viewWinner(winners(active).indexOf(p));stage.scrollIntoView({block:'center'})};
  const previewButtons=make('div','previewButtons');previewButtons.append(grid,check);row.append(previewButtons);area.append(row)
 })
}
function setHighlight(){
 const p=winners(active).find(p=>p.id===focusId)||winners(active)[0];
 $('editWin').hidden=!p;if(!p)return;
 focusId=p.id;$('hlLabel').textContent=active>=2?'Highlight for '+p.name:'Winner highlight';
 $('highlight').value=description(p,active);$('counter').textContent=$('highlight').value.length+' / 140';
 const paper=active===2?bestPaper(p):null;
 const evidence=paper?[paper.source,paper.journal,paper.doi,paper.evidence].filter(Boolean).join('\n'):p.source?.[awards[active].id];
 $('source').hidden=!evidence;$('proof').textContent=evidence||'';$('source').open=false;
 $('research').hidden=active>=2;
 if(active<2){$('achievements').value=listOf(p);refreshList(p)}
}
const workCount=text=>(text||'').split('\n').filter(line=>line.trim()).length;
function matchingSubmission(roster,p){
 return roster.find(q=>q.program===p.program&&q.id===p.id&&fieldKey(q.name)===fieldKey(p.name))
}
function earlierResearch(p){
 return [matchingSubmission(eventRoster,p),matchingSubmission(originalRoster,p)].map(q=>q?.research)
  .sort((a,b)=>workCount(b?.list)-workCount(a?.list))[0]
}
function refreshList(p){
 const count=workCount(listOf(p)),total=achievementPages(p,active).length;
 $('pageCount').textContent=count+' item'+(count===1?'':'s')+'  ·  '+total+' slide'+(total===1?'':'s');
 $('viewList').disabled=!total;
 $('seeResearch').disabled=!total||busy||members(active).length>12;
 const earlier=earlierResearch(p),longer=workCount(earlier?.list)>workCount(p.research?.list);
 $('earlierList').hidden=!longer;
 const notes=p.achievements==null?[...(p.research?.notes||[])]:[];
 if(longer&&p.achievements==null)notes.push('The earlier roster has '+workCount(earlier.list)+' entries. Check which list to present.');
 if(!count)notes.push('No achievements slide yet. Add the items you want the audience to see.');
 $('researchNote').textContent=notes.join(' ');$('researchNote').hidden=!notes.length;
 pageIndicator(null,total)
}
function pageIndicator(page,total){
 const current=page?.number||0;
 for(const id of ['prevPage','currentPage','nextPage'])$(id).hidden=total<2;
 $('currentPage').textContent=current?current+' / '+total:total+' pages';
 if(!busy){$('prevPage').disabled=current<2;$('nextPage').disabled=current>=total}
}
function viewPage(index=1,scroll=true){
 if(active>=2||busy)return;
 const queue=sequence(),r=queue[Math.min(queue.length-1,Math.max(1,index))];
 pause();
 if(!r?.achievement){if(winners(active).length)jump(winnerTime(0),true);return}
 jump(r.start+1.38/rate(),true);
 if(scroll)stage.scrollIntoView({block:'center'})
}
function changeList(value){
 const p=winners(active)[0];if(active>=2||!p)return;
 if(value===undefined)delete p.achievements;else p.achievements=value;
 const field=$('achievements');
 if(field.value!==listOf(p))field.value=listOf(p);
 refreshList(p);remember();
 const line=workCount(field.value.slice(0,field.selectionStart)),pages=achievementPages(p,active);
 const page=pages.find(pg=>pg.items.includes(line));
 viewPage(page?.number||1,false)
}
$('achievements').oninput=e=>changeList(e.target.value);
$('resetList').onclick=()=>{changeList();viewPage()};
$('earlierList').onclick=()=>{changeList(earlierResearch(winners(active)[0]).list);viewPage()};
$('viewList').onclick=$('seeResearch').onclick=()=>viewPage();
$('prevPage').onclick=()=>viewPage(currentRound().index-1);
$('nextPage').onclick=()=>viewPage(currentRound().index+1);
function viewWinner(i=0){
 if(!winners(active)[i])return;
 pause();focusId=winners(active)[i].id;setHighlight();jump(winnerTime(i),true)
}
function render(){
 tabs();renderList();syncDisplay();
 $('event').value=model.event;
 const warnings=$('warnings');warnings.hidden=!model.warnings.length;
 warnings.querySelector('summary').textContent='Review '+model.warnings.length+' workbook notes';
 warnings.querySelector('ul').replaceChildren(...model.warnings.map(s=>make('li','',s)));
 draw()
}
function goTo(j,keep=false){
 if(busy)return;
 pause();if(!keep)allPlaying=false;active=j;time=0;held=preview=false;previous=null;focusId='';message('');sync();render();updateButton()
}
function editableName(input){return input.trim().replace(/\s+/g,' ')}
function digestName(value){return value.toLowerCase().replace(/[^a-z0-9]/g,'')}
async function fileAsImage(file){
 const url=URL.createObjectURL(file);
 try{return await crop(url)}finally{URL.revokeObjectURL(url)}
}
async function matchFiles(people,files){
 const assignments=new Map();
 for(const file of files){
  const name=digestName(file.name.replace(/\.[^.]*$/,''));
  if(name.length<4)continue;
  let matches=people.filter(p=>digestName(p.name)===name);
  if(!matches.length)matches=people.filter(p=>digestName(p.name).includes(name));
  if(!matches.length&&name.length>=7)matches=people.filter(p=>digestName(p.name).startsWith(name.slice(0,7)));
  if(matches.length===1){
   const id=matches[0].id;
   assignments.set(id,assignments.has(id)?null:file)
  }
 }
 let count=0;
 for(const p of people){
  const file=assignments.get(p.id);if(!file)continue;
  try{p.photo=await (file.data?crop(file.data):fileAsImage(file));count++}catch{}
 }
 return count
}
async function restore(modelNew){
 const seen=new Set(),ids=new Set();
 if(!Array.isArray(modelNew.people)||!modelNew.picks||!Array.isArray(modelNew.warnings)||typeof modelNew.event!=='string')throw Error('Use a setup file saved by this app.');
 for(const p of modelNew.people){
  if(!p.name||!p.id||typeof p.name!=='string'||seen.has(uniqueName(p.name))||ids.has(p.id)||!['PhD','MSc'].includes(p.program)||!Array.isArray(p.flags)||!Array.isArray(p.papers)||!p.details)throw Error('Setup contains an invalid or duplicate nominee.');
  if(p.photo&&!/^data:image\/(?:png|jpeg);base64,/.test(p.photo))throw Error('This setup includes an unsupported photo.');
  if(p.achievements!=null&&typeof p.achievements!=='string'||p.research&&(typeof p.research.list!=='string'||!Array.isArray(p.research.notes)))throw Error('Check the saved achievements for '+p.name+'.');
  if(!p.research){
   const key=p.program==='MSc'?'masters':'phd',source=p.source?.[key];
   const original=matchingSubmission(originalRoster,p),latest=matchingSubmission(eventRoster,p);
   const match=[latest,original].find(q=>q?.research&&cleanText(q.source[key])===cleanText(source));
   if(match){
    // Use a newer submission only if every item from the old list is present.
    const newer=latest?.research?.list.split('\n')||[];
    const upgrade=match!==latest&&match.research.list.split('\n').every(line=>newer.includes(line));
    p.research=structuredClone(upgrade?latest.research:match.research);
    if(upgrade)p.source[key]=latest.source[key]
   }else if(source)p.research=researchList(source)
  }
  seen.add(uniqueName(p.name));ids.add(p.id)
 }
 cleanSelections(modelNew);
 if(![0.75,1,1.25,1.5,2].includes(modelNew.rate))modelNew.rate=1;
 if(![0,10,15,20,30,45,60,90,120].includes(modelNew.walk))modelNew.walk=0;
 const imgs=new Map();
 for(const p of modelNew.people)imgs.set(p.id,await loadImage(p.photo||letterPhoto(p.name)));
 pause();model=modelNew;photos.clear();for(const [id,img] of imgs)photos.set(id,img);goTo(0)
}
const originalRoster=savedInputs.rows?rosterFrom(savedInputs.rows).people:[];
const eventRoster=savedInputs.eventRows?rosterFrom(savedInputs.eventRows).people:originalRoster;
async function importBook(file,initial=false,merge=false){
 const old=model;
 const {people,warnings}=rosterFrom(file?await workbookRows(file):savedInputs.eventRows||savedInputs.rows);
 const lookup=new Map(old.people.map(p=>[fieldKey(p.name),p]));
 const hints=savedInputs.words||{};
 for(const person of people){
  const key=fieldKey(person.name),previous=lookup.get(key);
  person.defaults={...person.details};person.details={};
  for(const flag of person.flags){
   const hint=hints[key]?.[flag];
   if(hint&&person.source[flag]&&hint.signature===crc32(encoder.encode(cleanText(person.source[flag]))))person.defaults[flag]=hint.text;
  }
  if(previous?.photo)person.photo=previous.photo;
  else if(savedInputs.pictures[key])person.photo=savedInputs.pictures[key];
  else if(savedInputs.portraits?.[key])person.photo=await crop(savedInputs.portraits[key]);
  if(merge&&previous){
   if(previous.program!==person.program)throw Error('Check the programme for '+person.name+' before updating.');
   person.id=previous.id;person.details={...previous.details};
   if(previous.achievements!=null)person.achievements=previous.achievements;
   if(previous.omit)person.omit=true;
   if(previous.papersEdited){person.papers=structuredClone(previous.papers);person.papersEdited=true}
   else{
    for(const paper of previous.papers)if(paper.source==='Manual entry'||!paper.source)person.papers.push(structuredClone(paper))
   }
  }
 }
 if(savedInputs.extraPhotos)await matchFiles(people.filter(p=>!p.photo),savedInputs.extraPhotos);
 const missing=people.filter(p=>!p.photo);
 if(missing.length)warnings.push('Using initials for '+missing.map(p=>p.name).join(', ')+'. Use Edit or Match photos to add portraits.');
 const filename=file?.name||'DG_PGSC_Awards_Sheet.xlsx';
 const configured=Object.keys(old.picks).length||old.people.some(p=>p.omit||p.achievements!=null||Object.keys(p.details).length);
 if(!initial&&!merge&&configured&&!confirm('Import this workbook and reset award selections? Save your setup first to keep a copy.')){message('Import cancelled. Your current setup is unchanged.');return}
 const state={people,warnings,picks:{},event:old.event,filename,display:old.display,rate:rate(),walk:walk(),rosterVersion:1};
 if(merge){
  state.picks=structuredClone(old.picks);state.byScore=old.byScore;state.scores=old.scores;
  for(const {id} of awards)for(const key of pickIds(old.picks[id])){
   if(!people.some(p=>p.id===key&&p.flags.includes(id)))throw Error('A chosen recipient is missing from the new nominations. Review '+id+' before using the updated roster.')
  }
 }
 await restore(state);
 if(!initial){
  remember();message(merge?'Updated all '+people.length+' nominees. Saved choices were kept. Review the recalculated High Impact order in Papers.':'Imported '+people.length+' nominees from '+filename+'. '+awards.map((a,j)=>a.label+' '+members(j).length).join('  ·  '));
 }
}
function error(e){message(e.message||String(e),true);$('notice').scrollIntoView({block:'nearest'})}
function fileAction(button,input,action){
 $(button).onclick=()=>{$(input).value='';$(input).click()};
 $(input).onchange=async e=>{const files=[...e.target.files];if(!files.length)return;try{await action(files)}catch(e){if($('edit').open)$('formError').textContent=e.message;else error(e)}}
}
function newPerson(){
 return {id:crypto.randomUUID(),name:'',program:awards[active].id==='masters'?'MSc':'PhD',flags:[awards[active].id],papers:[],details:{},source:{}}
}
function editPerson(person){
 resetPlayback();added=!person;backup=person;
 draft=person?structuredClone(person):newPerson();
 if(added)model.people.push(draft);else model.people[model.people.indexOf(person)]=draft;
 $('name').value=draft.name;$('degree').value=draft.program;$('modalTitle').textContent=added?'Add nominee':draft.name;
 $('flags').querySelectorAll('input').forEach(el=>el.checked=el.value==='research'?draft.flags.some(x=>['phd','masters'].includes(x)):draft.flags.includes(el.value));
 $('avatar').src=draft.photo||letterPhoto(draft.name||'?');$('remove').hidden=added;$('formError').textContent='';
 if(innerWidth>940)stage.scrollIntoView({block:'center'});
 drawPapers();$('edit').showModal();$('edit').scrollTop=0;live()
}
function live(){
 if(!draft)return;
 draft.name=editableName($('name').value)||'New nominee';draft.program=$('degree').value;
 draft.flags=[...$('flags').querySelectorAll('input:checked')].map(i=>i.value==='research'?(draft.program==='PhD'?'phd':'masters'):i.value);
 $('paperPane').hidden=!draft.flags.includes('impact');
 if(!draft.photo)$('avatar').src=letterPhoto(draft.name);
 const image=new Image();image.src=$('avatar').src;const token=++pendingPaint;
 image.decode().then(()=>{if(draft&&token===pendingPaint){photos.set(draft.id,image);draw()}}).catch(()=>{});
 draw()
}
function showQualification(){
 const paper=bestPaper(draft),out=$('qualification');
 out.classList.toggle('eligible',!!paper);
 out.textContent=paper?'Highest qualifying paper · IF '+paper.factor+' · '+paper.journal:textFor(draft);
 draw()
}
function drawPapers(){
 $('papers').replaceChildren();
 draft.papers.forEach((p,i)=>{
  const row=make('section','paper'),head=make('small','',p.source||'Manual entry'),jr=make('label','','Journal'),jn=make('input');
  jn.maxLength=144;jn.value=p.journal;jr.append(jn);
  const grid=make('div'),factor=make('input'),rank=make('select');
  factor.type='number';factor.min='0';factor.max='999';factor.step='any';factor.value=p.factor;
  for(const [k,n] of [['unknown','Needs confirmation'],['q1','Q1 (Web of Science)'],['other','Other / Scopus only']])rank.add(new Option(n,k));
  rank.value=p.rank;
  const left=make('label','','Impact factor'),right=make('label','','Web of Science quartile');
  left.append(factor);right.append(rank);grid.append(left,right);row.append(head,jr,grid);
  jn.oninput=()=>{p.journal=jn.value.trim();showQualification()};factor.oninput=()=>{p.factor=factor.value;showQualification()};rank.onchange=()=>{p.rank=rank.value;showQualification()};
  if(p.doi||p.evidence){const details=make('details');details.append(make('summary','','View source text'),make('pre','',[p.doi,p.evidence].filter(Boolean).join('\n')));row.append(details)}
  const remove=make('button','link','Remove paper');remove.type='button';remove.onclick=()=>{draft.papers.splice(i,1);drawPapers();draw()};row.append(remove);
  $('papers').append(row)
 });
 if(!draft.papers.length)$('papers').append(make('p','empty','No papers found. Add the journal, impact factor and ranking.'))
 showQualification()
}
function closeEditor(action){
 if(!draft)return;
 const i=model.people.indexOf(draft);
 if(action==='save'){
  if(!$('name').value.trim()||!draft.flags.length){$('formError').textContent='Add a name and at least one nomination.';return}
  if(model.people.some(p=>p!==draft&&uniqueName(p.name)===uniqueName(draft.name))){$('formError').textContent='This person is already on the roster. Edit their nominations instead.';return}
  if(awards.some((a,j)=>members(j).length>12)){$('formError').textContent='A category can have up to 12 nominees.';return}
  if(backup&&JSON.stringify(backup.papers)!==JSON.stringify(draft.papers))draft.papersEdited=true;
 }else if(action==='cancel'&&!added){model.people[i]=backup;cachePerson(backup).then(draw)}
 else{photos.delete(draft.id);model.people.splice(i,1)}
 cleanSelections(model);
 let dest=active;
 if(action==='save'&&!draft.flags.includes(awards[active].id))dest=awards.findIndex(a=>draft.flags.includes(a.id));
 $('edit').close();draft=null;backup=null;goTo(dest);if(action!=='cancel')remember()
}
function jobItem(j){
 return {...awards[j],layout:displayFor(j).layout||'auto',people:audienceRoster(j).map(p=>({name:p.name,id:p.id,program:p.program,photo:p.photo||letterPhoto(p.name)})),
  winners:winners(j).map(p=>({id:p.id,highlight:description(p,j),sub:subline(p,j),pages:achievementPages(p,j)}))}
}
async function saveDeck(scope,externalFile=null){
 if(busy)return;pause();busy=true;lock(true);
 try{
  const full=scope==='full',list=scope==='pair'?[jobItem(active)]:awards.map((a,j)=>jobItem(j));
  const neutral=scope==='nomOnly';
  if(neutral)for(const item of list)item.winners=[];
  const payload={awards:list,motion:!neutral&&$('motion').checked,event:model.event,rate:rate(),walk:walk()};
  message(full?'Preparing the full event file with its original videos. This can take a minute.':'Creating editable PowerPoint slides…');
  await new Promise(r=>setTimeout(r,30));const file=await createDeck(payload,externalFile);
  saveFile(file,'DC-PG 2026 - '+(full?'Event':neutral?'Nominees':scope==='pair'?awards[active].label:'All awards')+'.pptx');
  message(neutral?'Five nominee slides saved without winner details. Advance manually between awards.':'PowerPoint ready. Start on slide '+(full?9:1)+' with timings enabled. '+(walk()?'Recipients advance after '+walk()+' seconds. Advance manually at the end of each category.':'Click after each winner to continue.'));
  $('notice').scrollIntoView({block:'nearest'})
 }catch(e){error(e)}finally{busy=false;lock(false)}
}
$('cancel').onclick=()=>closeEditor('cancel');$('edit').oncancel=e=>{e.preventDefault();closeEditor('cancel')};
$('form').onsubmit=e=>{e.preventDefault();closeEditor('save')};
$('remove').onclick=()=>{if(confirm('Remove this nominee from all five awards?'))closeEditor('delete')};
$('newPaper').onclick=()=>{draft.papers.push({journal:'',factor:'',rank:'unknown',source:'Manual entry'});drawPapers();$('papers').lastChild.querySelector('input').focus()};
$('name').oninput=$('degree').onchange=$('flags').onchange=live;
$('add').onclick=()=>editPerson(null);$('clearPhoto').onclick=()=>{draft.photo='';live()};
fileAction('choosePhoto','photo',async files=>{draft.photo=await fileAsImage(files[0]);$('avatar').src=draft.photo;live()});
fileAction('upload','sheet',async files=>{
 await readSelectedWorkbook(files[0])
});
$('useCurrent').onclick=async()=>{
 if(busy||draft)return;
 pause();lock(true);
 try{await importBook(null,false,true)}catch(e){error(e)}finally{lock(false);render()}
};
fileAction('refreshList','researchFile',async files=>{
 const winner=winners(active)[0],key=awards[active].id;
 if(!winner||active>=2)return;
 pause();lock(true);
 try{
  const people=rosterFrom(await workbookRows(files[0])).people;
  const match=people.find(q=>q.program===winner.program&&fieldKey(q.name)===fieldKey(winner.name));
  if(!match?.flags.includes(key)||!match.research?.list)throw Error('No matching Research Excellence submission found for '+winner.name+'. The existing list is unchanged.');
  if(winner.achievements!=null&&!confirm('Replace your edited achievements for '+winner.name+' with the list in this workbook?'))return;
  winner.research=match.research;winner.source??={};winner.source[key]=match.source[key];
  delete winner.achievements;remember();setHighlight();jump(0);
  message('Updated the achievements for '+winner.name+'. All award selections and rankings are unchanged.')
 }finally{lock(false);setHighlight()}
 viewPage()
});
async function readSelectedWorkbook(file){
 if(busy||$('edit').open)return;
 if(!/\.xlsx$/i.test(file.name))throw Error('Choose a saved .xlsx file. Your current setup is unchanged.');
 pause();message('Reading '+file.name+'…');lock(true);
 try{await importBook(file)}finally{lock(false);render()}
}
document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()});
document.addEventListener('drop',async e=>{
 e.preventDefault();const file=e.dataTransfer.files[0];
 if(!file||document.fullscreenElement||$('edit').open||busy)return;
 try{await readSelectedWorkbook(file)}catch(err){error(err)}
});
fileAction('photos','batch',async files=>{
 const n=await matchFiles(model.people,files);
 await Promise.all(model.people.map(cachePerson));render();remember();message(n+' photos matched by filename. Use Edit for any remaining photos.')
});
fileAction('load','setup',async files=>{
 const item=JSON.parse(await files[0].text());
 if(item.version===3&&Array.isArray(item.settings?.eventIds)){
  // Old event setups used positions. Restore by matching identity, never by position in the new roster.
  const old=item.settings;
  const next=structuredClone(model);next.picks={};
  for(const [j,a] of awards.entries()){
   if(j===2)continue;
   const position=j<2?1-j:j,index=old.eventIds[position],id=savedInputs.legacy[position]?.[index];
   const p=next.people.find(p=>fieldKey(p.name)===id&&p.flags.includes(a.id));
   if(!p)continue;
   next.picks[a.id]=p.id;
   const detail=old.edits?.['e-'+position+'-'+index];
   if(typeof detail==='string')p.details[a.id]=detail.slice(0,140)
  }
  await restore(next);remember();
  message('Restored '+Object.keys(next.picks).length+' matching single-award choices. Check the High Impact rankings separately.');
  return
 }
 if(item.version!==1)throw Error('Choose a setup saved by this slide maker.');
 await restore(item.model);remember();message('Saved nominations, photos and winner choices loaded.')
});
$('save').onclick=()=>{
 saveFile(new Blob([JSON.stringify({version:1,model})],{type:'application/json'}),'DC-PG slide setup.json');
 message('Private setup saved with photos, excerpts, selections, rankings and display settings. Use Load setup to restore it.')
};
$('event').oninput=e=>{model.event=e.target.value;draw();remember()};
$('highlight').oninput=()=>{
 const p=winners(active).find(p=>p.id===focusId);if(!p)return;
 p.details[awards[active].id]=$('highlight').value;$('counter').textContent=$('highlight').value.length+' / 140';
 remember();pause();jump(winnerTime(winners(active).indexOf(p)),true)
};
$('first').onclick=()=>{pause();jump(0)};$('last').onclick=()=>viewWinner(Math.max(0,winners(active).findIndex(p=>p.id===focusId)));
$('play').onclick=()=>{if(!running)stage.scrollIntoView({block:'center'});toggle()};$('again').onclick=()=>{pause();jump(0);play()};$('record').onclick=movie;
$('seek').oninput=e=>jump(Number(e.target.value));
$('present').onclick=()=>{pause();jump(0);fullscreen(false)};$('all').onclick=()=>fullscreen(true);
$('audio').onclick=()=>{silent=!silent;if(speaker)speaker.gain.value=silent?0:1;else music.muted=silent;$('audio').textContent=silent?'Unmute':'Mute'};
$('motion').onchange=()=>{pause();draw()};
for(const k of ['pair','awards','nomOnly'])$(k).onclick=()=>saveDeck(k);
fileAction('full','template',files=>saveDeck('full',files[0]));
$('next').onclick=()=>goTo((active+1)%5);
stage.onclick=()=>{
 if(recording||busy||!document.fullscreenElement)return;
 if(held||canAdvance())advance();
 else toggle()
};
$('resetText').onclick=()=>{
 const row=winners(active).find(p=>p.id===focusId);
 if(!row)return;
 delete row.details[awards[active].id];remember();viewWinner(winners(active).indexOf(row))
};
async function start(){
 if(!info.template)$('motion').checked=false;
 render();
 const motionLoaded=loadMedia().catch(e=>message('Motion unavailable. '+e.message,true));
 let recent=null;
 try{recent=JSON.parse(localStorage.getItem(sessionKey))}catch{}
 if(recent){
  try{await restore(recent);$('privacy').textContent='Restored this browser’s setup. Import Excel to refresh the roster.';return}
  catch{}
 }
 if(eventRoster.length)await importBook(null,true);
 else message('Import Excel or add a nominee to begin.');
 await motionLoaded
}
start().catch(error)

