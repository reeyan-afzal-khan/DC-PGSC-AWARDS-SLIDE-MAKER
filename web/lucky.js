'use strict';
// Lucky draw workspace. Only the selected names, identifiers and winners are saved,
// along with the file handle and column mapping needed for live Forms updates.
const luckyDrawFiles=(()=>{
 const rules=DrawRules,box=$('luckyDraw'),stageBox=$('drawStage'),spin=$('drawSpin');
 const dialogs=()=>!!document.querySelector('dialog[open]');
 let data=rules.sample(),working=false,historyView=false,volatile=false,ready=false;
 let pending=null,checked='',syncError='',lastCheck=0,version='';
 // What the host can set. Only what differs from the standard is kept, in this browser like the list.
 // An empty text stands for the standard one, and {n} for a number.
 const percent={unit:'%',standard:100,step:5},words=Object.entries({
  heading:['Heading before a spin','Ready to spin'],button:['Button','Spin the wheel'],again:['Button for the next spin','Spin again'],
  draw:['Above a spin','Draw {n}','{n} stands for the number'],spinning:['While it spins','Spinning…'],winner:['Above a winner','Winner {n}'],left:['Below the name','{n} participants remaining']
 }).map(([key,[name,text,help]])=>({key,name,text,help,standard:''}));
 const options=[
  {key:'length',name:'Length of a spin',...percent,low:40,high:250},
  {key:'pause',name:'Next spin possible after',standard:2.5,low:.5,high:30,step:.5,unit:'s',help:'From the moment the name appears'},
  {key:'sound',name:'Sounds',standard:'both',options:{both:'Wheel and fanfare',wheel:'Only the wheel',win:'Only the fanfare'}},
  {key:'volume',name:'Volume',...percent,low:0,high:100},
  {key:'confetti',name:'Confetti',...percent,low:0,high:300},
  {key:'counted',name:'Show how many are left',standard:true},...words
 ],optionOf=Object.fromEntries(options.map(item=>[item.key,item]));
 let chosenOptions={};
 const set=key=>chosenOptions[key]??optionOf[key].standard,number=n=>String(n).padStart(2,'0');
 const say=(key,n)=>(set(key)||optionOf[key].text).replace('{n}',n);
 const left=(n,end='')=>!set('counted')?'':set('left')?say('left',n):plural(n,'participant')+end;

 function notice(message=''){
  $('drawNotice').hidden=!message;$('drawNotice').textContent=message;syncStatus()
 }
 function showWorkspace(open){
  if(busy||working)return;
  if(open&&model.awards.length)pause();
  for(const id of ['awardEditor','awardActions'])$(id).hidden=open;
  box.hidden=$('drawActions').hidden=!open;
  $('drawTab').setAttribute('aria-pressed',open);$('awardsTab').setAttribute('aria-pressed',!open);playSky();
  if(open){
   if(!ready)start();
   else if(data.handle)checkLive()
  }
  if(open||location.hash==='#lucky-draw'){
   try{history.replaceState(null,'',location.pathname+location.search+(open?'#lucky-draw':''))}catch{}
  }
 }
 $('awardsTab').onclick=()=>showWorkspace(false);
 $('drawTab').onclick=()=>showWorkspace(true);
 document.addEventListener('DOMContentLoaded',()=>{
  if(location.hash==='#lucky-draw')showWorkspace(true)
 });

 async function start(){
  lockDraw(true);
  try{
   const saved=await store.get('luckyDraw');
   if(saved)data=saved;
   const kept=await store.get('drawOptions')||{};
   for(const item of options)if(Object.hasOwn(kept,item.key))keepOption(item,kept[item.key]);
   fillOptions();
   stageBox.classList.toggle('animated',!!await store.get('spinAnyway'));playSky();
   hush(!!await store.get('drawMuted'))
  }catch{
   volatile=true;$('drawPrivacy').textContent='Browser storage is unavailable. Reloading will erase this draw.'
  }
  kitFiles.then(kit=>kit.bytes('sky.jpg')).then(bytes=>{
   const sky=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));
   stageBox.style.setProperty('--sky','url("'+sky+'")')
  }).catch(()=>{});
  builtIn('sky').then(({player})=>{sky.src=player.src;playSky()}).catch(()=>{});
  ready=true;renderDraw();lockDraw(false);
  if(data.handle)checkLive()
 }
 // The sky moves as it does behind the award slides. The still picture stays until it plays.
 const sky=make('video');
 sky.id='drawSky';sky.muted=sky.loop=sky.playsInline=true;sky.onplaying=()=>sky.classList.add('on');stageBox.prepend(sky);
 function playSky(){
  $('drawStill').hidden=!DrawWheel.still();
  if(box.hidden||DrawWheel.still())sky.pause();else if(sky.src)sky.play().catch(()=>{})
 }
 matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',playSky);
 $('drawAnimate').onclick=()=>{
  stageBox.classList.add('animated');store.set('spinAnyway',true).catch(()=>{});playSky()
 };
 let muted=false;
 function hush(value){
  muted=value;DrawSounds.mute(value);
  $('drawMute').textContent=value?'Unmute':'Mute'
 }
 $('drawMute').onclick=()=>{hush(!muted);store.set('drawMuted',muted||null).catch(()=>{})};
 $('drawMute').onmousedown=event=>event.preventDefault();   // The next press of Space must still spin the wheel
 // Commit before animating. A reload during a spin cannot silently re-enter a winner.
 // Compare revisions within the same transaction so two open tabs cannot draw twice.
 async function save(next){
  if(volatile){data=next;return}
  const db=await store.open();
  next.revision=(data.revision||0)+1;
  await new Promise((resolve,reject)=>{
   const tx=db.transaction('session','readwrite'),session=tx.objectStore('session'),read=session.get('luckyDraw');
   let conflict=false;
   read.onsuccess=()=>{
    if(read.result?.revision!==data.revision){
     data=read.result||rules.sample();conflict=true;return
    }
    session.put(next,'luckyDraw')
   };
   tx.oncomplete=()=>{
    if(conflict){
     checked='';syncError='';version='';renderDraw();
     reject(Error('Another tab changed the draw. Check the updated list and try again in just one tab.'))
    }else{data=next;resolve()}
   };
   tx.onabort=()=>reject(Error('This browser could not save the draw. Check storage space and try again.'))
  })
 }
 function lockDraw(locked){
  working=locked;
  for(const id of ['awardsTab','drawImport','drawForms','drawReset','drawClear','drawSync','drawApply','drawCancel','formsClose','formsConnect','formsChange','formsUpload','formsPreview','formsLink','formsPaste','drawDownload','drawToggle','drawOptions','drawTry','showEligible','showWinners'])$(id).disabled=locked;
  if(locked)spin.disabled=true;
  else{
   spin.disabled=!rules.remaining(data).length||!!syncError;
   $('drawReset').disabled=$('drawDownload').disabled=!data.winners.length;
   if($('formsBox').open)validateForm();
   if($('drawMatch').open)preview()
  }
 }
 async function run(task){
  if(working)return;
  lockDraw(true);notice();
  try{await task()}
  catch(problem){
   if(problem.name==='AbortError')return;
   const message=problem.message||'The draw could not be updated.';
   if($('drawMatch').open)$('drawMatchError').textContent=message;
   else if($('formsBox').open)$('formsPasteError').textContent=message;
   else notice(message)
  }finally{lockDraw(false)}
 }

 function showList(winners,eligible=pool()){
  historyView=winners;
  const list=$('drawList');
  $('showEligible').setAttribute('aria-pressed',!winners);$('showWinners').setAttribute('aria-pressed',winners);
  $('showEligible').querySelector('span').textContent=eligible.length;
  $('showWinners').querySelector('span').textContent=data.winners.length;
  $('drawStats').textContent=eligible.length+' left · '+plural(data.winners.length,'winner');
  if($('drawPanel').hidden){list.replaceChildren();return}
  const people=winners?data.winners:eligible;
  list.replaceChildren(...people.map(({label,no,time},i)=>{
   const row=make('li');
   row.append(make('span','entryNo',String(winners?i+1:no).padStart(2,'0')),make('span','',label));
   if(winners)row.append(make('small','',new Date(time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})));
   return row
  }));
  if(!people.length)list.append(make('li','drawEmpty',winners?'Winners will appear here in draw order.':data.people.length?'Everyone on this list has won.':'Waiting for participants.'));
  list.scrollTop=winners?list.scrollHeight:0
 }
 const pool=()=>rules.remaining({...data,people:rules.labelled(data.people)});
 // The list and the settings share the place beside the stage.
 function showPanel(chosen){
  for(const [panel,button] of [['drawPanel','drawToggle'],['drawSettings','drawOptions']]){
   const open=panel===chosen&&$(panel).hidden;
   $(panel).hidden=!open;$(button).setAttribute('aria-expanded',open)
  }
  showList(historyView);fillOptions()
 }
 $('drawToggle').onclick=()=>showPanel('drawPanel');
 $('drawOptions').onclick=()=>showPanel('drawSettings');

 // The settings of the draw. New words show at once, and the rest counts from the next spin.
 function keepOption(item,value){
  const next=value===undefined?item.standard:tuneValue(item,value);
  if(next===item.standard)delete chosenOptions[item.key];else chosenOptions[item.key]=next
 }
 const optionRows=options.map(item=>controlRow(item,'draw',value=>{keepOption(item,value);optionsChanged()},()=>set(item.key))),lasting=make('small');
 optionRows[0].row.append(lasting);$('drawRows').append(...optionRows.map(({row})=>row));
 function fillOptions(){
  DrawSounds.volume(set('volume')/100);
  if($('drawSettings').hidden)return;
  options.forEach((item,i)=>optionRows[i].fill(Object.hasOwn(chosenOptions,item.key)));
  $('drawStandard').disabled=!Object.keys(chosenOptions).length;
  lasting.textContent=DrawWheel.still()?'':'The name appears after about '+plural(Math.round(rules.motion(pool().length||12,0,()=>.5,0,set('length')/100).reveal),'second')
 }
 function optionsChanged(){
  store.set('drawOptions',Object.keys(chosenOptions).length?chosenOptions:null).catch(()=>{});
  fillOptions();if(!working)renderDraw(true)
 }
 $('drawStandard').onclick=()=>{chosenOptions={};optionsChanged()};
 $('showEligible').onclick=()=>showList(false);
 $('showWinners').onclick=()=>showList(true);

 function syncStatus(){
  $('liveStatus').hidden=!data.handle;
  $('liveStatus').classList.toggle('failed',!!syncError);
  $('syncNote').textContent=syncError||(checked?'File checked at '+checked:'Checking workbook…');
  // In full screen this line is the only place for a message.
  $('stageNote').textContent=document.fullscreenElement===stageBox&&$('drawNotice').textContent||
   (data.source==='sample'?'Sample draw':syncError?'Workbook unavailable. Open Participants to reconnect.':'')
 }
 function display(title,headline,count,action){
  $('drawLabel').textContent=title;
  $('drawHeadline').textContent=headline;
  $('drawHeadline').classList.toggle('long',headline.length>22);
  $('drawCount').textContent=count;
  spin.querySelector('span').textContent=action
 }
 function renderDraw(keepWheel=false){
  const eligible=pool(),n=eligible.length,last=data.winners.at(-1);
  const sample=data.source==='sample';
  $('sourceType').classList.toggle('sample',sample);
  $('sourceType').textContent=sample?'Sample':data.handle?'Forms':data.file?'Excel':'Empty';
  $('sourceDetail').textContent=sample?'Fictional names for practice. Import your own list to start.':
   data.file?[data.file,data.duplicates?plural(data.duplicates,'duplicate')+' removed':'',data.skipped?data.skipped+' incomplete or anonymous skipped':''].filter(Boolean).join(' · '):'Import Excel or connect Microsoft Forms.';
  $('drawClear').textContent=data.source==='empty'?'Try sample':'Clear list';
  syncStatus();showList(historyView,eligible);
  if(!keepWheel){
   // Keep the pointer on the latest winner when restoring a draw after a reload.
   const displayed=eligible.slice(),slot=last?Math.min(n,last.slot):-1;
   if(last)displayed.splice(slot,0,last);
   DrawWheel.show(displayed,slot)
  }
  stageBox.classList.toggle('revealed',!!last);
  const count=n?left(n,' remaining'):data.people.length?'Everyone has won':'Waiting for participants';
  if(last)display(say('winner',number(data.winners.length)),last.label,count,n?say('again'):'Draw complete');
  else display(say('draw',number(1)),n?say('heading'):'Lucky draw',count,say('button'))
 }

 // Open the workbook privately and ask the host to check the mapping before committing.
 function chooseOptions(select,pairs,selected){
  select.replaceChildren(...pairs.map(([value,label])=>new Option(label,value)));
  if(selected!=null)select.value=String(selected)
 }
 function changeSheet(){
  const {rows}=pending.sheets[$('drawSheet').value];
  const at=rules.detectHeader(rows);
  const headings=rows.slice(0,40).map((row,i)=>[i,'Row '+(i+1)+' · '+Object.values(row).join(' / ').slice(0,72)]);
  chooseOptions($('drawHeaders'),[...headings,[-1,'No headings · include the first row']],at);
  changeHeaders()
 }
 function changeHeaders(){
  const {rows}=pending.sheets[$('drawSheet').value],at=Number($('drawHeaders').value);
  const cells=rules.columns(rows,at).map(([col,text])=>[col,col+' · '+cleanText(text).slice(0,100)]);
  const {name,id}=rules.suggest(rows,at);
  chooseOptions($('drawName'),cells,name);
  chooseOptions($('drawId'),[['','Display name only'],...cells],id);
  preview()
 }
 function preview(){
  const {sheets,handle}=pending,sheet=sheets[$('drawSheet').value];
  const map=rules.mapping(sheet,Number($('drawHeaders').value),$('drawName').value,$('drawId').value);
  const result=rules.participants(sheets,map);
  const {people,duplicates,skipped}=result;
  const winners=data.source==='sample'?[]:data.winners;
  const eligible=rules.remaining({people,winners});
  $('drawTotals').textContent=plural(people.length,'participant')+' · '+eligible.length+' eligible';
  $('drawPreviewNames').textContent=people.slice(0,4).map(p=>p.name).join(', ')+(people.length>4?'…':'');
  $('drawSkipped').textContent=[duplicates?plural(duplicates,'duplicate')+' removed':'',skipped?skipped+' incomplete or anonymous skipped':''].filter(Boolean).join(' · ');
  $('drawKeep').textContent=winners.length?'This replaces the participant list. Previous winners stay excluded until you reset the draw.':
   handle?'Choose the matching response workbook. New responses will use these columns.':'This replaces the draw list. Your nominations stay unchanged.';
  $('drawApply').disabled=(!people.length&&(!handle||skipped>0))||working;
  if(!people.length&&!skipped)$('drawSkipped').textContent=handle?'The draw will wait for the first response.':'No rows found. If your list starts with a name, choose “No headings”.';
  $('drawApply').textContent=handle?'Start live updates':'Use this list';
  pending.next={source:handle?'forms':'excel',file:pending.file.name,winners,...result,...(handle?{handle,form:pending.form,map}:{})}
 }
 async function readList(file,handle,form){
  if(!file||!/\.(xlsx|xlsm|csv)$/i.test(file.name))throw Error('Choose an Excel workbook (.xlsx) or CSV with participant names.');
  const sheets=(await readSheets(file)).filter(sheet=>sheet.rows.length);
  if(!sheets.length)throw Error('The workbook is empty. Include a row of column headings.');
  review(sheets,file,handle,form)
 }
 function review(sheets,file,handle,form){
  pending={sheets,file,handle,form:form?.workbook?null:form};
  $('drawFilename').textContent=file.name;$('drawMatchError').textContent='';
  chooseOptions($('drawSheet'),sheets.map((sheet,i)=>[i,sheet.name]),0);
  $('drawSheet').parentElement.hidden=sheets.length===1;
  changeSheet();
  closeSource();$('drawMatch').showModal()
 }
 $('drawSheet').onchange=changeSheet;
 $('drawHeaders').onchange=changeHeaders;
 $('drawName').onchange=$('drawId').onchange=preview;
 $('drawCancel').onclick=()=>$('drawMatch').close();
 $('drawMatch').onclose=()=>{
  if($('drawMatch').open)return;
  pending=null;
  for(const id of ['drawSheet','drawHeaders','drawName','drawId','drawFilename','drawPreviewNames'])$(id).replaceChildren()
 };
 for(const id of ['drawMatch','drawConfirm'])$(id).oncancel=e=>{if(working)e.preventDefault()};
 $('drawApply').onclick=()=>run(async()=>{
  await save(pending.next);
  historyView=false;syncError='';checked='';
  if(data.handle)markChecked(pending.file);
  $('drawMatch').close();renderDraw()
 });
 $('drawImport').onclick=()=>{$('drawFile').value='';$('drawFile').click()};
 $('drawTemplate').onclick=()=>{
  const file=workbookTemplate([{name:'Participants',cells:['Full Name','Email','Participant ID'],widths:[36,42,24]}]);
  saveFile(file,'Lucky draw participants.xlsx')
 };
 $('drawFile').onchange=()=>{if($('drawFile').files.length)importFiles([...$('drawFile').files]);$('drawFile').value=''};
 function importFiles(files){
  if(dialogs()||working||box.hidden)return;
  run(()=>readList(files.find(f=>/\.(xlsx|xlsm|csv)$/i.test(f.name))))
 }

 // Links open in Microsoft under the host's existing permissions. Reading a
 // synced workbook, choosing a snapshot and pasting rows need no sharing URL.
 function liveAvailable(available){
  $('formsBox').classList.toggle('manual',!available);
  $('formsConnect').hidden=!available;
  $('formsHelp').textContent=available?
   'Keep Excel open and choose the OneDrive-synced workbook on this computer. The draw checks it every 10 seconds and before each spin.':
   'This browser cannot watch local files here. For live updates, open the app directly in desktop Edge or Chrome over HTTPS and choose the OneDrive-synced workbook.'
 }
 const sameWorkbook=form=>!!data.handle&&(!$('formsLink').value.trim()||!!form?.key&&data.form?.key===form.key);
 function validateForm(){
  const link=$('formsLink').value.trim(),form=rules.formLink(link);
  $('formsError').textContent=link&&!form?'Use the full HTTPS link from Forms or Excel’s Share menu, or leave this field blank.':'';
  $('formsOpen').hidden=!form;
  if(form){
   $('formsOpen').href=form.href;
   $('formsOpen').textContent=form.workbook?'Open workbook in Excel':'Open the form'
  }else $('formsOpen').removeAttribute('href');
  $('formsGuide').textContent=form?.workbook?'Sign in to Excel with an account that has access. Load the rows below without changing the sharing settings.':
   form?'As an editor, select Responses → Open results in Excel. Then load the workbook below.':
   'Already have the responses open in Excel? Load them below without a link.';
  const linked=sameWorkbook(form);
  $('formsConnect').disabled=working;
  $('formsConnect').textContent=linked?'Reconnect workbook':'Choose synced workbook';
  $('formsChange').hidden=!linked||$('formsConnect').hidden
 }
 $('drawForms').onclick=()=>{
  $('formsLink').value=data.form?.href||'';
  liveAvailable(typeof window.showOpenFilePicker==='function'&&window.isSecureContext&&window.top===window);
  $('formsPasteError').textContent='';$('formsPreview').hidden=true;
  validateForm();$('formsBox').showModal()
 };
 $('formsLink').oninput=validateForm;
 function closeSource(){
  $('formsLink').value=$('formsPaste').value=$('formsFile').value='';
  $('formsOpen').removeAttribute('href');
  $('formsBox').close()
 }
 $('formsClose').onclick=closeSource;
 $('formsBox').oncancel=e=>{e.preventDefault();if(!working)closeSource()};
 $('formsPaste').oninput=()=>{
  $('formsPreview').hidden=!$('formsPaste').value.trim();$('formsPasteError').textContent=''
 };
 $('formsPreview').onclick=()=>run(()=>{
  const sheet=rules.pastedSheet($('formsPaste').value);
  review([sheet],{name:'Pasted from Excel'})
 });
 $('formsUpload').onclick=()=>{$('formsFile').value='';$('formsFile').click()};
 $('formsFile').onchange=()=>{
  const file=$('formsFile').files[0];
  if(file)run(()=>readList(file))
 };
 async function readHandle(handle){
  if(await handle.queryPermission({mode:'read'})!=='granted'&&await handle.requestPermission({mode:'read'})!=='granted')
   throw Error('Allow read access to the synced workbook, or choose it again.');
  return handle.getFile()
 }
 function connect(reuse){
  const form=rules.formLink($('formsLink').value);
  run(async()=>{
   try{
    const handle=reuse?data.handle:(await window.showOpenFilePicker({multiple:false,types:[{description:'Excel workbook',accept:{[xlsxType]:['.xlsx']}}]}))[0];
    await readList(await readHandle(handle),handle,reuse?data.form:form)
   }catch(error){
    if(error.name!=='SecurityError')throw error;
    liveAvailable(false)
   }
  })
 }
 $('formsConnect').onclick=()=>connect(sameWorkbook(rules.formLink($('formsLink').value)));
 $('formsChange').onclick=()=>connect(false);
 const fileVersion=file=>file.lastModified+'-'+file.size;
 function markChecked(file){
  version=fileVersion(file);syncError='';lastCheck=Date.now();checked=new Date().toLocaleTimeString()
 }
 async function refreshFile(interactive){
  try{
   const file=await (interactive?readHandle(data.handle):data.handle.getFile());
   // Always re-read the contents on Check now and before a spin.
   if(!interactive&&!syncError&&version===fileVersion(file)){markChecked(file);syncStatus();return}
   const result=rules.participants(await readSheets(file),data.map);
   if(result.people.length===0&&result.skipped)throw Error('No names in the selected columns. Reconnect and check the headings.');
   const changed=result.skipped!==data.skipped||result.duplicates!==data.duplicates||
    result.people.length!==data.people.length||result.people.some(({id,name},i)=>id!==data.people[i].id||name!==data.people[i].name);
   if(changed)await save({...data,...result});
   markChecked(file);
   if(changed)renderDraw(!!data.winners.length);else syncStatus()
  }catch(problem){
   if(!data.handle)throw problem;
   syncError=problem.name==='NotAllowedError'?'Allow access to resume updates.':
    problem.name==='NotFoundError'?'Workbook moved. Choose it again in Microsoft Forms.':
    problem.name==='Error'?problem.message:'Cannot read the workbook. Check OneDrive or reconnect.';
   syncStatus();
   if(interactive)throw Error(syncError)
  }
 }
 function checkLive(interactive=false){
  if(data.handle&&!working&&!dialogs()&&!box.hidden&&!document.hidden)run(()=>refreshFile(interactive))
 }
 $('drawSync').onclick=()=>checkLive(true);
 setInterval(()=>checkLive(),10000);
 document.addEventListener('visibilitychange',()=>{if(Date.now()-lastCheck>10000)checkLive()});

 async function drawWinner(){
  if(data.handle){
   $('drawCount').textContent='Checking for new responses…';
   try{await refreshFile(true)}finally{renderDraw(true)}
  }
  const eligible=pool();
  if(!eligible.length)return;
  const chosen=rules.pick(eligible.length),winner={...eligible[chosen],time:Date.now(),slot:chosen};
  await save({...data,winners:[...data.winners,winner]});
  await turn(eligible,chosen,say('draw',number(data.winners.length)),()=>renderDraw(true))
 }
 // Turn to a person who is already chosen, with the sounds and the confetti that are wanted.
 async function turn(people,chosen,title,reveal){
  stageBox.classList.remove('revealed');stageBox.classList.add('spinning');
  // Screen readers wait for the winner instead of reading every name that goes past.
  $('drawMessage').setAttribute('aria-busy',true);
  display(title,say('spinning'),left(people.length),say('spinning'));
  try{await DrawWheel.spin(people,chosen,set('sound')==='win'?()=>{}:DrawSounds.spin,({label})=>{$('drawHeadline').textContent=label},set('length')/100)}
  finally{reveal();$('drawMessage').setAttribute('aria-busy',false)}
  DrawSounds.win(set('sound')!=='wheel');
  if(DrawWheel.still())return;
  // Give the winner a moment. A second press must not replace the name straight away.
  confetti(set('confetti')/100);await new Promise(done=>setTimeout(done,set('pause')*1000))
 }
 // The first time, the sound card takes a tenth of a second to open. Begin while the button is still going down.
 spin.onpointerdown=$('drawTry').onpointerdown=()=>{DrawSounds.open();DrawSounds.rest()};
 async function go(task){
  DrawSounds.open();await run(task);DrawSounds.rest();
  stageBox.classList.remove('spinning')
 }
 spin.onclick=async()=>{
  await go(drawWinner);
  if(document.activeElement===document.body)spin.focus({preventScroll:true})
 };
 // A spin to try the settings. Nobody wins, and nothing is saved.
 $('drawTry').onclick=()=>go(async()=>{
  const people=pool().length?pool():rules.labelled(rules.sample().people),chosen=rules.pick(people.length),title='Trial spin';
  try{
   await turn(people,chosen,title,()=>{stageBox.classList.add('revealed');display(title,people[chosen].label,'Nobody has won',say('spinning'))});
   if(DrawWheel.still())await new Promise(done=>setTimeout(done,2000))   // Long enough to read
  }finally{renderDraw()}
 });

 $('drawFull').onclick=async()=>{
  DrawSounds.open();   // Some projectors take a moment before their speakers play
  try{await stageBox.requestFullscreen();spin.focus({preventScroll:true})}
  catch{DrawSounds.rest();notice('Full screen is unavailable. Try opening the page directly in Edge or Chrome.')}
 };
 $('drawExit').onclick=()=>document.exitFullscreen();
 // On the projector, keep the screen awake and hide the mouse when it rests.
 let awake=null,resting=0;
 async function presenting(){
  const full=document.fullscreenElement===stageBox;
  $('drawExit').hidden=!full;syncStatus();
  if(!full){awake?.release();awake=null;DrawSounds.rest()}
  else if(!document.hidden&&(!awake||awake.released))awake=await navigator.wakeLock?.request('screen').catch(()=>null)
 }
 for(const event of ['fullscreenchange','visibilitychange'])document.addEventListener(event,presenting);
 function stir(){
  stageBox.classList.remove('resting');clearTimeout(resting);resting=setTimeout(()=>stageBox.classList.add('resting'),2500)
 }
 stageBox.addEventListener('pointermove',({movementX,movementY})=>{if(movementX||movementY)stir()});
 // Presenter remotes send Page Down or an arrow.
 document.addEventListener('keydown',event=>{
  if(document.fullscreenElement!==stageBox||event.ctrlKey||event.altKey||event.metaKey)return;
  if(event.key.toLowerCase()==='m'&&!event.repeat){$('drawMute').click();stir()}
  if([' ','Enter'].includes(event.key)&&event.target.closest?.('.stageTools'))return;
  if([' ','Enter','ArrowRight','PageDown'].includes(event.key)){event.preventDefault();if(!event.repeat)spin.click()}
 });

 function confirmChange(clear){
  const title=clear?'Clear the participant list?':'Reset this draw?';
  $('drawQuestion').textContent=title;
  $('drawExplain').textContent=clear?'This removes the participants, winner history and any live connection from this browser. Your files and nominations stay unchanged.':
   'This clears the winners and makes everyone on the current list eligible again. Download the winners first if you need a record.';
  $('drawProceed').textContent=clear?'Clear list':'Reset draw';
  $('drawProceed').onclick=()=>{
   $('drawConfirm').close();
   run(async()=>{
    await save(clear?{source:'empty',people:[],winners:[]}:{...data,winners:[]});
    if(clear){syncError='';checked=''}
    historyView=false;renderDraw()
   })
  };
  $('drawConfirm').showModal()
 }
 $('drawBack').onclick=()=>$('drawConfirm').close();
 $('drawReset').onclick=()=>confirmChange(false);
 $('drawClear').onclick=()=>{
  if(data.source==='empty')run(async()=>{await save(rules.sample());renderDraw()});
  else confirmChange(true)
 };
 $('drawDownload').onclick=()=>{
  const rows=[['Draw','Name','Participant ID or email','Time (UTC)'],...data.winners.map(({name,id,time},i)=>[i+1,name,id,new Date(time).toISOString()])];
  saveFile(csvFile(rows),'Lucky draw winners.csv')
 };
 return importFiles
})();
