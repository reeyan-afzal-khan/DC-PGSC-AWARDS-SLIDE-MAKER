'use strict';
// The page around the preview: nominees, winners, files, exports and the saved session.
let busy=false,focusId='',draft=null,backup=null,added=false,picture=null,lastBook=null,saveTimer=0;
const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el};
const activeAward=()=>model.awards[active];
const plural=(count,word)=>count+' '+word+(count===1?'':'s');
const listed=names=>names.length>6?names.slice(0,6).join(', ')+' and '+(names.length-6)+' more':names.join(', ');

// Messages, downloads and file pickers
function message(text,bad=false){
 const box=$('settings').open?$('settingsNote'):$('notice');
 box.hidden=!text;box.textContent=text;box.classList.toggle('bad',bad);
 if(bad&&text)box.scrollIntoView({block:'nearest'})
}
const error=problem=>message(problem?.message||String(problem),true);
function saveFile(blob,name){
 const link=make('a'),url=URL.createObjectURL(blob);
 link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),120000)
}
const fileName=ending=>((model.event.trim()||'Awards')+' - '+ending).replace(/[\\/:*?"<>|]/g,'').replace(/\s+/g,' ');
function fileAction(button,input,action){
 if(button)$(button).onclick=()=>{$(input).value='';$(input).click()};
 $(input).onchange=async()=>{
  const files=[...$(input).files];
  if(!files.length)return;
  try{await action(files)}catch(problem){if($('edit').open)$('formError').textContent=problem.message;else error(problem)}
 }
}
function lock(value){
 busy=value;
 for(const el of document.querySelectorAll('#awardEditor :is(button,input,textarea,select),header button')){
  if(value){el.dataset.was=el.disabled?'1':'';el.disabled=true}
  else if(el.dataset.was!==undefined){el.disabled=!!el.dataset.was;delete el.dataset.was}
 }
 if(!value)controls()
}

// The session is kept in this browser. Photos, music and video can be too large for localStorage.
const store={
 open(){
  return this.ready??=new Promise((done,fail)=>{
   const request=indexedDB.open('award-slide-maker',1);
   request.onupgradeneeded=()=>request.result.createObjectStore('session');
   request.onsuccess=()=>done(request.result);request.onerror=()=>fail(request.error)
  })
 },
 async run(mode,action){
  const db=await this.open();
  return new Promise((done,fail)=>{const request=action(db.transaction('session',mode).objectStore('session'));request.onsuccess=()=>done(request.result);request.onerror=()=>fail(request.error)})
 },
 get:key=>store.run('readonly',session=>session.get(key)),
 keys:()=>store.run('readonly',session=>session.getAllKeys()),
 set:(key,value)=>store.run('readwrite',session=>value==null?session.delete(key):session.put(value,key))
};
async function writeSession(){
 clearTimeout(saveTimer);saveTimer=0;
 if(draft)return;
 try{await store.set('model',model);$('privacy').textContent='Saved in this browser. Use Save setup for a copy you can move.'}
 catch{$('privacy').textContent='This browser cannot keep the session. Use Save setup to keep your changes.'}
}
function remember(){
 model.sample=false;$('sampleNote').hidden=true;
 clearTimeout(saveTimer);saveTimer=setTimeout(writeSession,300)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&saveTimer)writeSession()});
// Own music and video: three files for the event and two for each award. Bring back those of this event, and put the others away.
const clipPlaces=()=>[...Object.keys(clipEndings).map(key=>({key})),...model.awards.flatMap(award=>musicKinds.map(kind=>({key:clipKey(kind,award),award})))];
async function restoreClips(){
 const keys=clipPlaces().map(place=>place.key);
 for(const key of Object.keys(clips))if(!keys.includes(key))setClip(key,null);
 await Promise.all(keys.filter(key=>!clips[key]).map(async key=>{
  try{const kept=await store.get(key);if(kept)await setClip(key,new File([kept.blob],kept.name))}catch{}
 }))
}
// The music of awards that are not on screen stays for a year, because their setup may be opened again.
async function tidyStore(){
 for(const key of await store.keys())if(key.includes(':')&&!model.awards.some(award=>key.endsWith(':'+award.id))){
  const kept=await store.get(key);
  if(Date.now()-kept.saved>400*864e5)await store.set(key,null)
 }
}

async function useModel(next,{message:text='',files=null,keepAward=false}={}){
 pause();
 const last=activeAward()?.id;
 model=next;active=keepAward?Math.max(0,model.awards.findIndex(award=>award.id===last)):0;focusId='';photos.clear();
 try{await prepareArtwork()}
 catch{Object.assign(model.look,{background:'',logo:''});await prepareArtwork();text+=' A picture in this setup could not be opened.'}
 await Promise.all([restoreClips(),...model.people.map(person=>cachePhoto(person).catch(()=>{person.photo='';return cachePhoto(person)}))]);
 // A setup names its music and video but does not contain them, so another computer needs the files again.
 const missing=new Map();
 for(const {key,award} of clipPlaces()){
  const name=words(files?.[key],120);
  if(name&&clips[key]?.name!==name)missing.set(name,[...missing.get(name)||[],award?tabName(award):'whole event'])
 }
 if(missing.size)text+=' It does not contain music or video, so choose these files again in Settings: '+[...missing].map(([name,places])=>name+' ('+places.join(', ')+')').join(', ')+'.';
 refresh(true);render();message(text,missing.size>0)
}
async function loadSample(){
 const file=new File([await (await kitFiles).bytes('sample.xlsx')],sampleName),event=sampleEvent();
 const next=emptyModel({...event,look:{...lookDefaults,logo:'sample'},filename:sampleName,sample:true});
 const parsed=readWorkbook(await readSheets(file),next.awards),{people,warnings}=peopleFrom(parsed,linkColumns(parsed,next.awards),next.awards);
 Object.assign(next,{people,warnings});
 for(const [id,names] of Object.entries(samplePicks))next.picks[id]=names.map(plainKey);
 cleanChoices(next);lastBook=null;await useModel(next)
}

// Page text and buttons
function controls(){
 const award=activeAward(),ready=!!award&&isReady(award),count=model.awards.filter(isReady).length,listable=model.awards.filter(canList).length;
 const research=!!award?.pages&&ready&&reelSlides().some(slide=>slide.kind==='page');
 $('seeResearch').hidden=!award?.pages;$('seeResearch').disabled=busy||!research;
 for(const id of ['play','present','seek','record','last','again','pair'])$(id).disabled=busy||!ready;
 for(const id of ['all','awards','full','winnersList'])$(id).disabled=busy||!count;
 $('nomOnly').disabled=busy||!listable;$('next').disabled=busy||model.awards.length<2;
 const extras=[hasMusic()&&'music',(clips.film||wanted().length)&&'moving backgrounds'].filter(Boolean);
 $('audio').hidden=!hasMusic();$('motionRow').hidden=!extras.length;$('motionText').textContent='Include the '+extras.join(' and ');
 $('next').textContent=active===model.awards.length-1&&active>0?'First award →':'Next award →';
 const waiting=model.awards.filter(award=>!isReady(award)).map(tabName);
 $('exportHint').textContent=!count?'Choose a winner to create slides.':waiting.length?'Not ready, so left out: '+listed(waiting)+'.':'Every award is ready. Text, photos and animations can be edited in PowerPoint.';
 $('filename').textContent=model.filename||'Manual roster';
 $('matchCount').textContent=model.people.filter(person=>person.photo).length+' of '+plural(model.people.length,'photo');
 $('summary').textContent=plural(model.people.length,'nominee')+'  ·  '+plural(model.people.reduce((sum,person)=>sum+person.flags.length,0),'nomination')+'  ·  '+count+' of '+plural(model.awards.length,'award')+' ready';
 $('eventName').textContent=model.event||'Untitled event'
}
function tabs(){
 $('tabs').replaceChildren(...model.awards.map((award,i)=>{
  const button=make('button',i===active?'active':''),name=make('b','',tabName(award)),chosen=winners(award),count=members(award).length;
  name.dataset.step=String(i+1).padStart(2,'0');button.title=award.title;button.setAttribute('aria-pressed',i===active);
  button.append(name,make('small','',!count?'No nominees':award.select==='single'?chosen[0]?.name||plural(count,'nominee'):chosen.length+' selected of '+count));
  button.onclick=()=>goTo(i);return button
 }));
 $('tabs').hidden=!model.awards.length;
 const area=$('tabs'),button=area.children[active];
 if(button&&area.scrollWidth>area.clientWidth)area.scrollLeft=button.offsetLeft-area.offsetLeft-(area.clientWidth-button.offsetWidth)/2
}
// A value from Settings can be missing in a list. Then it stands there as long as it is in use.
function pickOption(select,value,text){
 select.querySelector('[data-own]')?.remove();
 if(![...select.options].some(option=>option.value===String(value))){const own=new Option(text,value);own.dataset.own='';select.add(own)}
 select.value=String(value)
}
function syncDisplay(){
 const options=activeAward()?displayFor(activeAward()):{};
 $('layoutMode').value=options.layout||'auto';$('orderMode').value=options.order||'roster';$('reshuffle').hidden=options.order!=='shuffle';
 pickOption($('rate'),rate(),Number(rate().toFixed(2))+'×');for(const [id,time] of [['walk',walk()],['lead',lead()]])pickOption($(id),time,plural(time,'second'));
 $('walkHelp').textContent=(lead()&&walk()?'Slides move on by themselves after the time you set. ':'In full screen, one click or any key brings the next slide'+(reelSlides().some(slide=>slide.track)?' while the music plays on. ':'. '))+
  'Layout and order apply to this award. Times and speed apply to every award.'
}
function changeDisplay(e){
 const award=activeAward();if(!award)return;
 if(e.target.id==='resetView'){delete model.display[award.id];model.rate=1;model.walk=model.lead=0}
 else{
  const options=model.display[award.id]??={};
  options.layout=$('layoutMode').value;options.order=$('orderMode').value;
  if(options.order==='shuffle'&&(!options.seed||['reshuffle','orderMode'].includes(e.target.id)))options.seed=crypto.getRandomValues(new Uint32Array(1))[0];
  model.rate=Number($('rate').value);model.walk=Number($('walk').value);model.lead=Number($('lead').value)
 }
 refresh(true);syncDisplay();controls();remember()
}
for(const id of ['layoutMode','orderMode','rate','walk','lead'])$(id).onchange=changeDisplay;
$('reshuffle').onclick=$('resetView').onclick=changeDisplay;
function render(){
 tabs();renderList();syncDisplay();controls();
 $('sampleNote').hidden=!model.sample;
 const box=$('warnings');box.hidden=!model.warnings.length;
 box.querySelector('summary').textContent='Review '+plural(model.warnings.length,'note')+' from the workbook';
 box.querySelector('ul').replaceChildren(...model.warnings.map(note=>make('li','',note)));
 warmUp()
}
function goTo(i){
 if(busy||!model.awards.length)return;
 active=(i+model.awards.length)%model.awards.length;focusId='';message('');refresh(true);render()
}

// Nominees of the selected award
function photoTag(person){const image=make('img');image.alt='';image.src=photos.get(person.id)?.src||photoOf(person);return image}
function paperText(person,award){
 const best=bestPaper(person,award),papers=person.papers;
 if(best)return [{q1:'WoS Q1',wos:'WoS indexed'}[best.rank],'IF '+best.factor].filter(Boolean).join('   /   ');
 if(!papers.length)return 'Add paper details';
 if(award.index!=='any'&&papers.some(paper=>paper.rank==='unknown'&&eligiblePaper({...paper,rank:'q1'},award)))return 'Confirm the indexing';
 if(papers.some(paper=>!paper.factor))return 'Missing impact factor';
 return 'No qualifying paper'
}
function chosenChanged(){refresh(true);render();remember();message('')}
function renderList(){
 const award=activeAward(),area=$('people');area.replaceChildren();$('ranking').replaceChildren();
 $('last').textContent=award&&award.select==='single'?'Show winner':'Show recipient';$('topScores').hidden=true;
 if(!award){
  $('title').textContent='Awards';$('badge').textContent='';$('rule').textContent='Add the awards for this event in Settings, or import a workbook.';
  $('existing').hidden=$('editWin').hidden=true;$('nextHelp').textContent='';return
 }
 const people=members(award),chosen=winners(award),papers=award.select==='papers',single=award.select==='single';
 $('title').textContent=single?'Choose a winner':'Select recipients';$('badge').textContent=people.length+' nominated';
 $('rule').textContent={papers:paperRule(award)+' count. Each person is ranked by their best one. Use Papers to check them or to remove a nomination.',
  places:'Select everyone who receives a place, then set the order below the preview.',several:'Select everyone who receives this award.',single:'Choose one winner.'}[award.select]+(papers?'':' Use Edit to change a profile or remove a nomination.');
 const others=model.people.filter(person=>!people.includes(person)&&accepts(award,person.program));
 $('restorePerson').replaceChildren(...others.map(person=>new Option(person.name,person.id)));$('existing').hidden=!others.length;
 const scores=people.filter(person=>scoreOf(person,award.id,model)!=null);
 if(!papers&&award.select!=='several'&&scores.length>1){$('topScores').hidden=false;$('topScores').textContent=single?'Choose the highest score':'Select the top three scores'}
 if(!people.length)area.append(make('p','empty','Add a nominee or import a workbook to begin.'));
 for(const person of people){
  const picked=chosen.includes(person),line=make('div','person'+(picked?' selected':'')),label=make('label'),box=make('input'),who=make('div','who'),score=scoreOf(person,award.id,model);
  box.type=single?'radio':'checkbox';box.name='winner';box.checked=picked;box.disabled=papers&&!bestPaper(person,award);
  box.onchange=()=>{
   const ids=pickIds(model.picks[award.id]);
   if(papers)entryOf(person,award).omit=!box.checked;
   else model.picks[award.id]=single?[person.id]:box.checked?[...ids,person.id]:ids.filter(id=>id!==person.id);
   focusId=person.id;chosenChanged()
  };
  const place=picked&&isRanked(award)?placement(person,chosen,award,model).rank:0;
  who.append(make('b','',person.name),make('small','',papers?paperText(person,award):[place?placeName(place,award):'',person.program,score!=null?'Score '+score:''].filter(Boolean).join('  /  ')));
  label.append(photoTag(person),who,box);
  const edit=make('button','link',papers?'Papers':'Edit');edit.setAttribute('aria-label','Edit '+person.name);edit.onclick=()=>editPerson(person);
  line.append(label,edit);area.append(line)
 }
 if(!single)renderRanking(award,chosen);
 const shown=audience(award).length;
 $('nextHelp').textContent=shown>maxNominees?'A slide fits '+maxNominees+' nominees and this award has '+shown+'. Remove some nominations before presenting.':'';
 showDetails()
}
$('topScores').onclick=()=>{
 const award=activeAward(),value=person=>scoreOf(person,award.id,model),sorted=members(award).filter(person=>value(person)!=null).sort((a,b)=>value(b)-value(a));
 const count=award.select==='single'?1:3,tie=sorted[count]&&value(sorted[count])===value(sorted[count-1]);
 model.picks[award.id]=sorted.slice(0,count).map(person=>person.id);
 if(award.select!=='single')model.byScore[award.id]=true;
 focusId='';chosenChanged();
 if(tie)message(sorted[count-1].name+' and '+sorted[count].name+' have the same score. Check the selection.',true)
};
function renderRanking(award,chosen){
 const papers=award.select==='papers',places=award.select==='places',scored=!papers&&!!model.byScore[award.id],area=$('ranking'),heading=make('div','rankHead');
 heading.append(make('h2','',papers?'Standings':places?'Places':'Presentation order'));
 if(!papers){
  const label=make('label','','Order by'),mode=make('select');
  mode.add(new Option('Manual order','manual'));mode.add(new Option('Highest score first','score'));mode.value=scored?'score':'manual';
  mode.onchange=()=>{model.byScore[award.id]=mode.value==='score';chosenChanged()};label.append(mode);heading.append(label)
 }
 const first=(buildsUp(award)?' 1st place is announced last.':'')+(announcesPlaces(award)?' Each nominee slide names the place that follows.':'');
 area.append(heading,make('p','',(papers?'Highest factor first. Equal factors share a place.':scored?'Equal scores share a place. Recipients without a score come last. Scores never appear on the slides.':places?'Choose a place or use the arrows. The nominee slides keep their own order.':'Use the arrows to set the order.')+first));
 if(!chosen.length)area.append(make('p','empty',papers?'No nominee has a qualifying paper yet.':'Select recipients to build the order.'));
 chosen.forEach((person,i)=>{
  const row=make('div','rank'),who=make('div','who'),place=placement(person,chosen,award,model);row.dataset.person=person.id;
  who.append(make('b','',person.name),make('small','',papers?bestPaper(person,award).journal:person.program));
  if(place.rank)row.dataset.place=place.rank;
  const moveTo=to=>{
   if(to<0||to>=chosen.length||to===i)return;
   const ids=chosen.map(item=>item.id);ids.splice(to,0,ids.splice(i,1)[0]);
   model.picks[award.id]=ids;focusId=person.id;chosenChanged();
   [...area.querySelectorAll('.rank')].find(item=>item.dataset.person===person.id)?.querySelector('select,button:enabled')?.focus({preventScroll:true})
  };
  if(places&&!scored){
   const select=make('select','manualPlace');select.setAttribute('aria-label','Place for '+person.name);
   chosen.forEach((_,n)=>select.add(new Option(placeName(n+1,award),n)));select.value=String(i);select.onchange=()=>moveTo(Number(select.value));row.append(select)
  }else row.append(make('span',place.rank?'standing':'',place.rank?placement(person,chosen,award,model).caption.split('   /')[0]:String(i+1).padStart(2,'0')));
  row.append(photoTag(person),who);
  if(papers)row.append(make('b','factor','IF '+bestPaper(person,award).factor));
  else if(scored){
   const box=make('label','scoreBox'),input=make('input','score');input.type='number';input.step='any';input.value=scoreOf(person,award.id,model)??'';input.setAttribute('aria-label','Score for '+person.name);
   input.onchange=()=>{(model.scores[award.id]??={})[person.id]=input.value;chosenChanged()};
   input.onkeydown=e=>{if(e.key==='Enter')input.blur()};
   box.append(make('span','','Score'),input);row.append(box)
  }else{
   const buttons=make('div','orderButtons');
   for(const step of [-1,1]){
    const move=make('button','',step<0?'↑':'↓');move.disabled=!chosen[i+step];move.title='Move '+person.name+(step<0?' up':' down');
    move.setAttribute('aria-label',move.title);move.onclick=()=>moveTo(i+step);buttons.append(move)
   }
   row.append(buttons)
  }
  const views=make('div','previewButtons'),winner=make('button','link','Preview'),roster=make('button','link','Roster');
  winner.setAttribute('aria-label','Preview '+person.name);winner.onclick=()=>viewWinner(person);
  roster.setAttribute('aria-label','Show the nominees before '+person.name);roster.onclick=()=>{focusId=person.id;showDetails();showSlide(reelSlides().slice(0,slideOf('winner',person)).findLastIndex(slide=>slide.kind==='group'));toStage()};
  views.append(roster,winner);row.append(views);area.append(row)
 })
}
// Bring the slide and its controls into view. The page moves only as far as it has to, so not at all if they are there already.
const toStage=(part=stage.parentElement)=>part.scrollIntoView({block:'nearest'});
// A window that opens beside the slide leaves the page alone, unless too little of the slide is in view. When it closes, the page goes back.
let scrolledFrom=null;
function besideStage(least){
 const {top,bottom,height}=stage.getBoundingClientRect(),seen=Math.min(innerHeight,bottom)-Math.max(0,top);
 if(innerWidth<941||seen>=least*height)return;
 scrolledFrom??=scrollY;toStage(stage)
}
function scrollBack(){if(scrolledFrom!=null)scrollTo(0,scrolledFrom);scrolledFrom=null}
function viewWinner(person){focusId=person.id;showDetails();showSlide(slideOf('winner',person));toStage()}

// Wording and achievements of one recipient
const focused=()=>{const award=activeAward();if(!award)return null;const chosen=winners(award);return chosen.find(person=>person.id===focusId)||revealOrder(chosen,award)[0]||null};
function showDetails(){
 const award=activeAward(),person=focused();
 $('editWin').hidden=!person;if(!person)return;
 focusId=person.id;
 const entry=person.entries[award.id]||{},chosen=winners(award);
 $('hlLabel').textContent='Highlight for '+person.name;
 if(document.activeElement!==$('highlight'))$('highlight').value=detailOf(person,award);
 $('counter').textContent=$('highlight').value.length+' / 240';
 if(document.activeElement!==$('captionText'))$('captionText').value=entry.caption??'';
 $('captionText').placeholder=placement({...person,entries:{}},chosen,award,model).caption||'None';
 const paper=award.select==='papers'?bestPaper(person,award):null,evidence=paper?[paper.source,paper.journal,paper.doi,paper.evidence].filter(Boolean).join('\n'):entry.source;
 $('source').hidden=!evidence;$('proof').textContent=evidence||'';
 $('research').hidden=!award.pages;
 if(award.pages)showList()
}
function showList(){
 const award=activeAward(),person=focused(),entry=person.entries[award.id]||{},field=$('achievements');
 if(document.activeElement!==field)field.value=listOf(person,award);
 const count=countLines(listOf(person,award)),pages=achievementPages(person,award).length,notes=entry.list==null?[...entry.found?.notes||[]]:[];
 if(!count)notes.push('No achievement slide yet. Add the items the audience should see.');
 $('pageCount').textContent=plural(count,'item')+'  ·  '+plural(pages,'slide');
 $('researchNote').textContent=notes.join(' ');$('researchNote').hidden=!notes.length;
 $('viewList').disabled=!pages;pageButtons()
}
const ownPages=()=>{const person=focused();return person?reelSlides().filter(slide=>slide.kind==='page'&&slide.winner.id===person.id):[]};
function pageButtons(){
 const pages=ownPages(),at=pages.indexOf(current());
 for(const id of ['prevPage','currentPage','nextPage'])$(id).hidden=pages.length<2;
 $('currentPage').textContent=at<0?pages.length+' pages':at+1+' / '+pages.length;
 if(!busy){$('prevPage').disabled=at<1;$('nextPage').disabled=at===pages.length-1}
}
function viewPage(i=0,scroll=true){
 const page=ownPages()[i];
 if(page)showSlide(page.index);else if(focused())showSlide(slideOf('winner',focused()));
 pageButtons();if(scroll)toStage()
}
function changeList(value){
 const award=activeAward(),person=focused();if(!person)return;
 const entry=entryOf(person,award);
 if(value===undefined)delete entry.list;else entry.list=value;
 refresh();showList();remember();controls();
 const line=countLines($('achievements').value.slice(0,$('achievements').selectionStart));
 viewPage(Math.max(0,achievementPages(person,award).findIndex(page=>page.items.includes(line))),false)
}
$('achievements').oninput=e=>changeList(e.target.value);
$('resetList').onclick=()=>{$('achievements').blur();changeList();viewPage()};
$('viewList').onclick=$('seeResearch').onclick=()=>viewPage();
$('prevPage').onclick=()=>viewPage(ownPages().indexOf(current())-1);
$('nextPage').onclick=()=>viewPage(ownPages().indexOf(current())+1);
function changeWords(key,value){
 const award=activeAward(),person=focused();if(!person)return;
 const entry=entryOf(person,award);
 if(value===undefined)delete entry[key];else entry[key]=value;
 refresh();showDetails();remember();showSlide(slideOf('winner',person))
}
$('highlight').oninput=e=>changeWords('detail',e.target.value);
$('captionText').oninput=e=>changeWords('caption',e.target.value||undefined);
$('resetText').onclick=()=>{const entry=focused()&&entryOf(focused(),activeAward());if(entry)delete entry.caption;changeWords('detail')};

// Photos matched by file name
async function matchPhotos(files){
 const given=new Map(),key=text=>plainKey(text);
 for(const file of files){
  const name=key(file.name.replace(/\.[^.]*$/,''));
  if(name.length<3)continue;
  let found=model.people.filter(person=>key(person.name)===name);
  if(!found.length)found=model.people.filter(person=>name.length>3&&(key(person.name).includes(name)||name.includes(key(person.name))));
  if(!found.length&&name.length>=7)found=model.people.filter(person=>key(person.name).startsWith(name.slice(0,7)));
  if(found.length===1)given.set(found[0],given.has(found[0])?null:file)
 }
 let count=0;const failed=[];
 for(const [person,file] of given){
  if(!file)continue;
  try{person.photo=cropPhoto(await readPicture(file));await cachePhoto(person);count++}catch{failed.push(file.name)}
 }
 refresh();render();if(count)remember();
 const left=model.people.filter(person=>!person.photo).map(person=>person.name);
 message(plural(count,'photo')+' matched by file name.'+(left.length?' Still using initials for '+listed(left)+'. Use Edit to add these.':'')+(failed.length?' Could not read '+listed(failed)+'.':''),!count)
}

// Adding and editing a nominee. The preview follows every change until it is saved or cancelled.
const flagGroups=()=>awardSources(model.awards).map(source=>({source,label:source.awards.length>1?source.title:tabName(source.awards[0])}));
function editPerson(person){
 if(busy||!model.awards.length)return;
 refresh(true);added=!person;backup=person;picture=null;
 draft=person?structuredClone(person):{id:newId(),name:'',program:activeAward().only[0]||'',organisation:'',photo:'',flags:[activeAward().id],removed:[],papers:[],papersEdited:false,entries:{},manual:true};
 if(added)model.people.push(draft);else model.people[model.people.indexOf(person)]=draft;
 $('name').value=draft.name;$('degree').value=draft.program;$('place').value=draft.organisation;$('modalTitle').textContent=added?'Add nominee':draft.name;
 $('place').placeholder=model.organisation;
 $('programmes').replaceChildren(...[...new Set([...model.awards.flatMap(award=>award.only),...model.people.map(other=>other.program),...programmes])].filter(Boolean).map(text=>new Option(text)));
 $('flags').replaceChildren($('flags').firstElementChild,...flagGroups().map(({source,label})=>{
  const row=make('label'),box=make('input');box.type='checkbox';box.value=source.key;box.checked=source.awards.some(award=>draft.flags.includes(award.id));row.append(box,label);return row
 }));
 $('avatar').src=photoOf({...draft,name:draft.name||'?'});$('cropRow').hidden=true;$('formError').textContent='';
 $('remove').hidden=added;$('remove').textContent=draft.flags.length>1?'Remove from '+tabName(activeAward())+' only':'Delete nominee';
 besideStage(.5);
 drawPapers();$('edit').showModal();$('edit').scrollTop=0;live()
}
function live(){
 if(!draft)return;
 draft.name=$('name').value.trim().replace(/\s+/g,' ')||'New nominee';draft.program=programName($('degree').value);draft.organisation=$('place').value.trim();
 const chosen=[...$('flags').querySelectorAll('input:checked')].map(box=>box.value);
 draft.flags=awardSources(model.awards).filter(source=>chosen.includes(source.key)).flatMap(source=>source.awards.filter(award=>accepts(award,draft.program))).map(award=>award.id);
 $('paperPane').hidden=!model.awards.some(award=>award.select==='papers'&&draft.flags.includes(award.id));
 if(!draft.photo)$('avatar').src=letterPhoto(draft.name);
 const person=draft;cachePhoto(person).then(()=>{if(draft===person)draw()}).catch(()=>{});
 refresh()
}
const paperAward=()=>model.awards.find(award=>award.select==='papers');
function showQualification(){
 const award=paperAward();if(!award)return;
 const best=bestPaper(draft,award);
 $('paperRule').textContent=paperRule(award)+' count. Enter each paper separately.';
 $('qualification').classList.toggle('eligible',!!best);
 $('qualification').textContent=best?'Best qualifying paper · IF '+best.factor+' · '+best.journal:paperText(draft,award);
 refresh()
}
function drawPapers(){
 $('papers').replaceChildren(...draft.papers.map((paper,i)=>{
  const row=make('section','paper'),journal=make('label','','Journal'),name=make('input'),grid=make('div'),left=make('label','','Impact factor'),right=make('label','','Indexing and quartile'),factor=make('input'),rank=make('select');
  name.maxLength=144;name.value=paper.journal;journal.append(name);
  factor.type='number';factor.min='0';factor.max='999';factor.step='any';factor.value=paper.factor;
  for(const [value,text] of [['unknown','Confirm indexing'],['q1','Web of Science Q1'],['wos','Web of Science, other or unknown quartile'],['other','Not Web of Science']])rank.add(new Option(text,value));
  rank.value=paper.rank;left.append(factor);right.append(rank);grid.append(left,right);
  row.append(make('small','',paper.source||'Added by hand'),journal,grid);
  name.oninput=()=>{paper.journal=name.value.trim();showQualification()};
  factor.oninput=()=>{paper.factor=factor.value;showQualification()};
  rank.onchange=()=>{paper.rank=rank.value;showQualification()};
  if(paper.doi||paper.evidence){const more=make('details');more.append(make('summary','','View source text'),make('pre','',[paper.doi,paper.evidence].filter(Boolean).join('\n')));row.append(more)}
  const remove=make('button','link','Remove paper');remove.type='button';remove.onclick=()=>{draft.papers.splice(i,1);drawPapers()};row.append(remove);
  return row
 }));
 if(!draft.papers.length)$('papers').append(make('p','empty','No papers yet. Add the journal, impact factor and indexing.'));
 showQualification()
}
function closeEditor(action){
 if(!draft)return;
 const at=model.people.indexOf(draft);
 if(action==='save'){
  const chosen=[...$('flags').querySelectorAll('input:checked')].map(box=>box.value),lost=awardSources(model.awards).find(source=>chosen.includes(source.key)&&!source.awards.some(award=>accepts(award,draft.program)));
  const problem=!$('name').value.trim()?'Enter a name.':added&&!chosen.length?'Choose at least one nomination.':
   lost?'No '+lost.title+' award accepts '+(draft.program||'a blank programme')+'. Change the programme, or the award in Settings.':
   model.people.some(person=>person!==draft&&sameName(person.name)===sameName(draft.name))?'This person is already on the roster. Edit their nominations instead.':'';
  if(problem){$('formError').textContent=problem;return}
  if(backup){
   draft.removed=[...new Set([...backup.removed,...backup.flags])].filter(id=>!draft.flags.includes(id));
   if(JSON.stringify(backup.papers)!==JSON.stringify(draft.papers))draft.papersEdited=true
  }
 }else if(action==='cancel'&&!added){model.people[at]=backup;cachePhoto(backup).then(draw)}
 else{photos.delete(draft.id);model.people.splice(at,1)}
 const stay=action!=='save'||!added||draft.flags.includes(activeAward().id)?active:model.awards.findIndex(award=>draft.flags.includes(award.id));
 cleanChoices(model);$('edit').close();draft=backup=picture=null;goTo(stay);
 if(action!=='cancel')remember()
}
$('cancel').onclick=()=>closeEditor('cancel');$('edit').oncancel=e=>{e.preventDefault();closeEditor('cancel')};$('edit').onclose=scrollBack;
$('form').onsubmit=e=>{e.preventDefault();closeEditor('save')};
$('remove').onclick=()=>{
 const award=activeAward(),name=backup.name,whole=backup.flags.length<2;
 if(!confirm(whole?'Delete '+name+' from this event?':'Remove '+name+' from '+tabName(award)+' only? Their profile and other nominations stay.'))return;
 if(whole){closeEditor('delete');message(name+' was deleted.');return}
 const at=model.people.indexOf(draft);
 draft=model.people[at]=structuredClone(backup);draft.flags=draft.flags.filter(id=>id!==award.id);draft.removed=[...new Set([...draft.removed,award.id])];
 model.people[at]=draft;cachePhoto(draft);cleanChoices(model);$('edit').close();draft=backup=picture=null;goTo(active);remember();
 message(name+' was removed from '+tabName(award)+' only. Use Add from roster to bring them back.')
};
$('addExisting').onclick=()=>{
 const person=model.people.find(person=>person.id===$('restorePerson').value),award=activeAward();
 if(!person||person.flags.includes(award.id))return;
 person.flags.push(award.id);person.removed=person.removed.filter(id=>id!==award.id);delete entryOf(person,award).omit;
 chosenChanged();message('Added '+person.name+' to '+tabName(award)+'.')
};
$('newPaper').onclick=()=>{draft.papers.push({journal:'',factor:'',rank:'unknown',source:'',doi:'',evidence:''});drawPapers();$('papers').lastChild.querySelector('input').focus()};
$('name').oninput=$('degree').oninput=$('place').oninput=$('flags').onchange=live;
$('add').onclick=()=>{if(model.awards.length)editPerson(null);else message('Add an award in Settings first.',true)};
$('clearPhoto').onclick=()=>{draft.photo='';picture=null;$('cropRow').hidden=true;live()};
function cropAgain(){
 draft.photo=cropPhoto(picture,{zoom:Number($('cropZoom').value),across:Number($('cropX').value),down:Number($('cropY').value)});$('avatar').src=draft.photo;live()
}
for(const id of ['cropZoom','cropX','cropY'])$(id).oninput=cropAgain;
fileAction('choosePhoto','photo',async([file])=>{
 picture=await readPicture(file);$('cropZoom').value=1;$('cropX').value=.5;$('cropY').value=.28;$('cropRow').hidden=false;$('formError').textContent='';cropAgain()
});

// Importing a workbook
async function importWorkbook(file){
 if(busy||document.querySelector('dialog[open]'))return;
 pause();message('Reading '+file.name+'…');lock(true);
 let parsed;
 try{parsed=readWorkbook(await readSheets(file),model.awards)}finally{lock(false)}
 message('');lastBook={parsed,name:file.name};await reviewImport()
}
async function reviewImport(){
 const {parsed,name}=lastBook,links=linkColumns(parsed,model.awards),sources=awardSources(model.awards),free=sources.filter(source=>![...links.values()].includes(source.key)),matched=[...links.values()].some(Boolean);
 const own=!model.sample&&model.people.length>0;
 for(const [column,key] of links)if(!key)links.set(column,'new');
 if(!own&&!free.length&&![...links.values()].includes('new')){await applyImport(links,{});return}
 $('matchText').textContent=plural(parsed.people.length,'nominee')+' in '+name+' ('+parsed.sheet+'). Check which award each column belongs to.';
 $('matchRows').replaceChildren(...[...links].map(([column,key])=>{
  const row=make('label','matchRow'),select=make('select');select.dataset.column=column;
  select.append(new Option('Add as a new award','new'),...sources.map(source=>new Option(source.awards.map(tabName).join(' and '),source.key)),new Option('Ignore','skip'));select.value=key;
  row.append(make('span','',column),select);return row
 }));
 $('dropRow').hidden=!free.length;$('dropAwards').checked=model.sample||!matched;
 $('dropText').textContent='Remove awards that are not in this workbook: '+listed(free.map(source=>source.awards.map(tabName).join(' and ')));
 const known=parsed.people.some(person=>model.people.some(other=>plainKey(other.name)===plainKey(person.name)));
 $('keepRow').hidden=!own;$('matchForm').elements.keep.value=known?'yes':'no';$('match').showModal()
}
$('matchForm').onsubmit=async e=>{
 e.preventDefault();
 const links=new Map([...$('matchRows').querySelectorAll('select')].map(select=>[select.dataset.column,select.value]));
 const keys=[...links.values()].filter(key=>!['new','skip'].includes(key));
 if(new Set(keys).size<keys.length){$('matchText').textContent='Two columns point to the same award. Choose a different award for one of them.';return}
 $('match').close();
 try{await applyImport(links,{drop:!$('dropRow').hidden&&$('dropAwards').checked,keep:!$('keepRow').hidden&&$('matchForm').elements.keep.value==='yes'})}catch(problem){error(problem)}
};
$('cancelMatch').onclick=()=>{$('match').close();message('Import cancelled. Nothing was changed.')};
async function applyImport(links,{drop=false,keep=false}){
 const {parsed,name}=lastBook,old=model,wasSample=old.sample;let awards=[...old.awards];
 for(const [column,choice] of links)if(choice==='skip')links.set(column,'');
 else if(choice==='new'){
  const award=awardFromColumn(column,parsed);
  awards.push(award);links.set(column,sourceKey(award))
 }
 const linked=new Set(links.values());
 if(drop)awards=awards.filter(award=>linked.has(sourceKey(award)));
 const {people,warnings,picks,scored}=peopleFrom(parsed,links,awards),before=new Map(old.people.map(person=>[plainKey(person.name),person])),missing=[];
 const next={...old,awards,people,warnings,picks,scores:{},byScore:{},filename:name,sample:false};
 for(const person of people){
  const previous=wasSample?null:before.get(plainKey(person.name));
  if(!previous)continue;
  person.photo=previous.photo;
  if(!keep)continue;
  person.id=previous.id;person.organisation||=previous.organisation;person.removed=previous.removed;person.flags=person.flags.filter(id=>!previous.removed.includes(id));
  for(const [id,entry] of Object.entries(previous.entries))for(const key of ['detail','caption','list','omit'])if(entry[key]!=null)(person.entries[id]??={})[key]=entry[key];
  if(previous.papersEdited)Object.assign(person,{papers:structuredClone(previous.papers),papersEdited:true});
  else person.papers.push(...previous.papers.filter(paper=>!paper.source))
 }
 if(keep){
  const names=new Set(people.map(person=>plainKey(person.name))),manual=old.people.filter(person=>person.manual&&!names.has(plainKey(person.name)));
  people.push(...manual);
  for(const award of awards)for(const person of old.awards.includes(award)?winners(award):[])if(!people.some(other=>other.id===person.id&&other.flags.includes(award.id)))missing.push(person.name+' ('+tabName(award)+')');
  Object.assign(next,{picks:{...structuredClone(old.picks),...picks},scores:structuredClone(old.scores),byScore:structuredClone(old.byScore)})
 }
 // People were named by their position in the workbook, so use the kept identity for imported places.
 for(const id of Object.keys(next.picks))next.picks[id]=pickIds(next.picks[id]).map(key=>people.find(person=>person.id===key||plainKey(person.name)===key)?.id).filter(Boolean);
 cleanChoices(next);
 const ranks=scored.map(id=>awards.find(award=>award.id===id)).filter(award=>award.select!=='papers').map(tabName);
 await useModel(next,{keepAward:true});remember();
 message(plural(people.length,'nominee')+(keep?' updated':' imported')+' from '+name+'.'+(ranks.length?' Scores were found for '+listed(ranks)+'.':'')+(missing.length?' No longer nominated: '+listed(missing)+'.':'')+(wasSample?' Set the event name, logo and colours in Settings.':''),missing.length>0)
}
$('ownBook').onclick=()=>$('upload').click();
fileAction('upload','sheet',([file])=>importWorkbook(file));
// Refresh the evidence of one recipient and leave every choice alone
fileAction('refreshList','listSheet',async([file])=>{
 const award=activeAward(),person=focused();if(!person||!award.pages)return;
 const parsed=readWorkbook(await readSheets(file),model.awards),{people}=peopleFrom(parsed,linkColumns(parsed,model.awards),model.awards);
 const match=people.find(other=>plainKey(other.name)===plainKey(person.name))?.entries[award.id];
 if(!match?.found?.list)throw Error('No submission for '+person.name+' was found in this workbook. The list is unchanged.');
 const entry=entryOf(person,award);
 if(entry.list!=null&&!confirm('Replace your edited list for '+person.name+' with the one in this workbook?'))return;
 entry.found=match.found;entry.source=match.source;delete entry.list;
 refresh();showDetails();remember();viewPage();message('Updated the list for '+person.name+'. Selections are unchanged.')
});

// Setup files
const isBlank=()=>!model.people.length&&!model.event&&model.awards.length<2;
const confirmReplace=()=>model.sample||isBlank()||confirm('Replace the event on screen? Save its setup first if you want to keep it.');
async function loadSetup(file){
 let saved;
 try{saved=JSON.parse(await file.text())}catch{throw Error('This is not a setup file saved by the slide maker.')}
 if(![1,2].includes(saved?.version)||!saved.model)throw Error('This is not a setup file saved by the slide maker.');
 const next=readModel(saved.model);
 if(!confirmReplace())return;
 lastBook=null;await useModel(next,{message:saved.template?'Template loaded. Import a workbook to add the nominees.':'Setup loaded with '+plural(next.people.length,'nominee')+'.',files:saved.files});remember()
}
function saveSetup(template=false){
 const values=template?{...model,people:[],picks:{},scores:{},byScore:{},warnings:[],filename:'',sample:false}:model;
 const files=Object.fromEntries(Object.entries(clips).map(([key,clip])=>[key,clip.name]));
 saveFile(new Blob([JSON.stringify({version:2,template,files,model:values})],{type:'application/json'}),fileName(template?'Template.json':'Setup.json'));
 message(template?'Template saved. Load it next time, then import the new workbook.':'Setup saved with photos, evidence and selections. Keep this file private.')
}
fileAction('load','setup',([file])=>loadSetup(file));
$('save').onclick=()=>saveSetup();
fileAction('photos','batch',matchPhotos);

// Exports
async function exportDeck(kind,options={}){
 if(busy)return;
 pause();lock(true);
 try{
  const neutral=kind==='names',awards=kind==='one'?[activeAward()]:model.awards.filter(neutral?canList:isReady);
  message('Creating PowerPoint slides…');await new Promise(done=>setTimeout(done,30));
  const slides=deckSlides(awards,neutral,kind==='all'),{media,missing}=$('motion').checked?await mediaFor(slides):{},file=await createDeck({slides,neutral,media,...options});
  const left=model.awards.filter(award=>!awards.includes(award)&&kind!=='one').map(tabName);
  saveFile(file,fileName((neutral?'Nominees':kind==='one'?tabName(awards[0]):kind==='deck'?'Full deck':'All awards')+'.pptx'));
  message((neutral?plural(slides.length,'nominee slide')+' saved without any winner details.':plural(slides.length,'slide')+' ready.'+(kind==='deck'?' The awards start on slide '+(options.range.from+1)+'.':''))+
   (slides.some(slide=>media?.has(mediaKey(trackOf(slide))))?' The music of an award starts on its first slide and plays on through the reveals.':'')+(left.length?' Left out: '+listed(left)+'.':'')+
   (options.target?.timed===false&&slides.some(slide=>slide.hold)?' Your deck ignores slide timings. Tick Use Timings on the Slide Show tab in PowerPoint, or the automatic slides wait for a press.':'')+
   (missing?' The moving background could not be loaded, so this file has a still one. Reload the page and save it again.':''),!!missing)
 }catch(problem){error(problem)}finally{lock(false)}
}
$('pair').onclick=()=>exportDeck('one');$('awards').onclick=()=>exportDeck('all');$('nomOnly').onclick=()=>exportDeck('names');
$('winnersList').onclick=()=>{
 const rows=[['Award','Result','Name','Programme','Organisation','Highlight']];
 for(const award of model.awards){
  const chosen=winners(award);
  for(const person of chosen){
   const place=placement(person,chosen,award,model);
   rows.push([award.title,place.caption.split('   /')[0],person.name,person.program,person.organisation||model.organisation,detailOf(person,award)])
  }
 }
 saveFile(csvFile(rows),fileName('Winners.csv'));message(plural(rows.length-1,'recipient')+' saved for certificates or a mail merge.')
};
let deckFile=null;
async function chooseDeck(file){
 if(busy||document.querySelector('dialog[open]'))return;
 pause();message('Reading '+file.name+'…');lock(true);
 try{deckFile=await openDeck(file)}finally{lock(false)}
 message('');
 const {slides}=deckFile,found=findAwardSlides(slides,model.awards),options=()=>slides.map((slide,i)=>new Option((i+1)+'.  '+(slide.lines.slice(0,3).join(' · ')||slide.name||'No text').slice(0,70),i));
 $('deckFrom').replaceChildren(...options());$('deckTo').replaceChildren(...options());$('deckAfter').replaceChildren(new Option('The start',-1),...options());
 $('deckFrom').value=found?.from??0;$('deckTo').value=found?.to??0;$('deckAfter').value=slides.length-1;
 $('deckForm').elements.place.value=found?'replace':'insert';
 $('deckText').textContent=file.name+' has '+plural(slides.length,'slide')+'. '+(found?'Slides '+(found.from+1)+' to '+(found.to+1)+' look like the old award slides.'+(found.others?' '+plural(found.others,'other slide')+' outside this range also mention an award. Check them afterwards.':''):'No award slides were found in it.');
 deckChoice();$('deck').showModal()
}
function deckChoice(){const replace=$('deckForm').elements.place.value==='replace';$('replaceRow').hidden=!replace;$('insertRow').hidden=replace}
$('deckForm').onchange=deckChoice;
$('deckForm').onsubmit=e=>{
 e.preventDefault();
 const insert=$('deckForm').elements.place.value==='insert',from=insert?Number($('deckAfter').value)+1:Number($('deckFrom').value),to=Number($('deckTo').value);
 if(!insert&&to<from){$('deckText').textContent='The last slide comes before the first one. Check the range.';return}
 $('deck').close();const target=deckFile;deckFile=null;exportDeck('deck',{target,range:{insert,from,to}})
};
$('cancelDeck').onclick=()=>{$('deck').close();deckFile=null};
fileAction('full','template',([file])=>chooseDeck(file));

// Reordering a saved deck. Its slides move as they are, so nothing needs a winner here.
let orderDeck=null;
async function chooseOrder(file){
 if(busy)return;
 if(settingsBox.open)settingsBox.close();
 pause();message('Reading '+file.name+'…');lock(true);
 let target;
 try{target=await openDeck(file)}finally{lock(false)}
 message('');
 const blocks=awardBlocks(target.slides,model.awards);
 if(blocks.length<2)throw Error(blocks.length?'Only the '+tabName(blocks[0].award)+' slides were found in '+file.name+', so there is nothing to reorder.':
  'No slides for these awards were found in '+file.name+'. Their names must begin with the award titles, as in decks saved by this slide maker.');
 orderDeck={target,blocks,order:model.awards.filter(award=>blocks.some(block=>block.award===award))};
 $('orderText').textContent=file.name+' has slides for '+plural(blocks.length,'award')+'. They are listed in the order set under Settings > Awards. Use the arrows to change it.';
 drawOrder();$('order').showModal()
}
function drawOrder(moved=null,step=0){
 const {blocks,order}=orderDeck;
 $('orderList').replaceChildren(...order.map((award,i)=>{
  const {from,to}=blocks.find(block=>block.award===award),row=make('li','awardRow'),name=make('div','',tabName(award));
  name.append(make('small','',from===to?'Now slide '+(from+1):'Now slides '+(from+1)+'–'+(to+1)));row.append(name);
  for(const change of [-1,1]){
   const move=make('button','move',change<0?'↑':'↓');move.type='button';move.disabled=!order[i+change];
   move.title='Move '+tabName(award)+(change<0?' earlier':' later');move.setAttribute('aria-label',move.title);move.dataset.step=change;
   move.onclick=()=>{[order[i],order[i+change]]=[order[i+change],order[i]];drawOrder(award,change)};row.append(move)
  }
  return row
 }));
 if(moved){const row=$('orderList').children[order.indexOf(moved)];(row.querySelector('[data-step="'+step+'"]:enabled')||row.querySelector('button:enabled')).focus()}
 const same=order.every((award,i)=>blocks[i].award===award);
 $('orderSame').hidden=!same;$('orderSave').disabled=same
}
$('orderForm').onsubmit=async e=>{
 e.preventDefault();
 const {target,blocks,order}=orderDeck;$('order').close();orderDeck=null;
 if($('orderModel').checked){
  // The awards in the deck change places among themselves. Any others keep theirs.
  const current=activeAward(),places=model.awards.flatMap((award,i)=>order.includes(award)?[i]:[]);
  places.forEach((at,k)=>{model.awards[at]=order[k]});active=model.awards.indexOf(current);refresh(true);render();remember()
 }
 pause();lock(true);message('Reordering '+target.file.name+'…');
 try{
  const {file,notes}=await reorderDeck(target,blocks,order);
  saveFile(file,fileName('Reordered deck.pptx'));
  message('The awards in this copy now run in this order: '+listed(order.map(tabName))+'.'+(notes?' '+plural(notes,'speaker note')+' now name the next award.':'')+' Check any slide that lists the awards, such as an overview.')
 }catch(problem){error(problem)}finally{lock(false)}
};
$('cancelOrder').onclick=()=>{$('order').close();orderDeck=null};
fileAction('reorderDeck','orderFile',([file])=>chooseOrder(file));
$('reorderSaved').onclick=()=>{$('orderFile').value='';$('orderFile').click()};

// Dropping files anywhere on the page
document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()});
document.addEventListener('drop',async e=>{
 const files=[...e.dataTransfer.files];
 if(!files.length)return;
 e.preventDefault();
 if(busy||document.fullscreenElement||document.querySelector('dialog[open]'))return;
 if(!$('luckyDraw').hidden){luckyDrawFiles(files);return}
 const of=pattern=>files.find(file=>pattern.test(file.name)),pictures=files.filter(file=>file.type.startsWith('image/'));
 try{
  if(of(/\.(?:xlsx|xlsm|csv)$/i))await importWorkbook(of(/\.(?:xlsx|xlsm|csv)$/i));
  else if(of(/\.json$/i))await loadSetup(of(/\.json$/i));
  else if(of(/\.pptx$/i)){if(model.awards.some(isReady))await chooseDeck(of(/\.pptx$/i));else throw Error('Choose a winner before adding slides to a deck.')}
  else if(pictures.length)await matchPhotos(pictures);
  else throw Error('Drop an Excel workbook, a saved setup, a PowerPoint file or photos here.')
 }catch(problem){error(problem)}
});

// Preview buttons
$('play').onclick=()=>{if(!running)toStage();step()};
$('pause').onclick=togglePause;
$('again').onclick=()=>{refresh(true);play()};
$('first').onclick=()=>showSlide(0);
$('last').onclick=()=>{if(focused())showSlide(slideOf('winner',focused()))};
$('seek').oninput=e=>seek(Number(e.target.value));
$('present').onclick=()=>present(false);$('all').onclick=()=>present(true);
$('audio').onclick=()=>setMuted(!muted);
$('record').onclick=recordVideo;
$('next').onclick=()=>goTo(active+1);

async function begin(){
 if(incomplete)throw Error('A file did not arrive.');
 let saved=null;
 try{saved=await store.get('model')}catch{}
 if(saved)try{await useModel(readModel(saved));$('privacy').textContent='Restored from this browser.'}catch{saved=null}
 if(!saved)await loadSample();
 tidyStore().catch(()=>{})
}
document.addEventListener('DOMContentLoaded',()=>begin().then(()=>document.body.classList.remove('loading'),()=>{
 const note=document.getElementById('loading');
 note.className='failed';note.textContent='The slide maker could not start. Reload the page. If that does not help, use a current version of Edge or Chrome.'
}));
