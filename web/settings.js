'use strict';
// Event settings. Every change applies at once, so the preview beside the dialog shows the result.
const settingsBox=$('settings'),within=selector=>[...settingsBox.querySelectorAll(selector)];
function settingsChanged(restart=false){refresh(restart);render();remember()}

function openPage(name){
 for(const button of within('[data-page]'))button.setAttribute('aria-pressed',button.dataset.page===name);
 for(const section of within('[data-for]'))section.hidden=!section.dataset.for.split(' ').includes(name);
 $('settingsNote').hidden=true;settingsBox.scrollTop=0;
 smallView=innerWidth<941&&!$('smallStage').hidden;endTrial();refresh(!!chapter);
 fillSettings();openTuning(name)
}
for(const button of within('[data-page]'))button.onclick=()=>openPage(button.dataset.page);
function openSettings(page='event'){
 if(busy)return;
 pause();refresh(true);settingsBox.showModal();openPage(page)
}
$('openSettings').onclick=()=>openSettings(model.awards.length?'event':'awards');
$('moreView').onclick=()=>openSettings('layout');
$('closeSettings').onclick=()=>settingsBox.close();
settingsBox.onclose=()=>{endTuning();refresh(true);render();scrollBack()};

// Put a value in a field unless the operator is typing in it.
const setField=(field,value)=>{if(field!==document.activeElement)field.value=value??''};
function fillSettings(){
 for(const field of within('[data-model]'))setField(field,model[field.dataset.model]);
 for(const field of within('[data-phrase]'))setField(field,model.words[field.dataset.phrase]);
 for(const group of within('[data-title]')){
  const words=model[group.dataset.title];group.querySelector('[type=checkbox]').checked=!!words;
  for(const field of group.querySelectorAll('[data-part]')){field.hidden=!words;setField(field,words?.[field.dataset.part])}
 }
 fillAwards();fillStyle()
}

// Event words, opening and closing slides
for(const field of within('[data-model]'))field.oninput=()=>{model[field.dataset.model]=field.value;settingsChanged()};
function showTitle(key){if(chapter!==key){pause();chapter=key;index=0;local=spun=0}refresh()}
for(const group of within('[data-title]')){
 const key=group.dataset.title;
 group.querySelector('[type=checkbox]').onchange=e=>{
  model[key]=e.target.checked?{small:model.organisation,title:key==='opening'?model.event||'Awards':'Congratulations',text:key==='opening'?'':'To all nominees and recipients'}:null;
  if(model[key])showTitle(key);else refresh(true);
  fillSettings();render();remember()
 };
 for(const field of group.querySelectorAll('[data-part]')){
  field.onfocus=()=>showTitle(key);
  field.oninput=()=>{model[key][field.dataset.part]=field.value;showTitle(key);remember()}
 }
}

// Words that the slides add by themselves
$('phraseRows').append(...Object.entries(phrases).map(([key,{name,text,help}])=>{
 const label=make('label','',name),field=make('input');field.maxLength=80;field.placeholder=text;field.dataset.phrase=key;label.append(field);
 if(help)label.append(make('small','',help));
 field.oninput=()=>{
  if(field.value.trim())model.words[key]=field.value;else delete model.words[key];
  settingsChanged();
  const at=slideOf({place:'group',joint:'winner',top:'winner'}[key]||'page');if(at>=0)showSlide(at)
 };
 return label
}));

// Awards
const awardFields=within('[data-award]');
within('[data-award=select]')[0].append(...Object.entries(selections).map(([value,text])=>new Option(text,value)));
// Two choices are ticked in the form, but have names in the setup.
const ticked={order:{on:'up',off:'down',now:buildsUp},reveal:{on:'suspense',off:'group',now:award=>award.reveal!=='group'}};
function fillAwards(){
 $('awardList').replaceChildren(...model.awards.map((award,i)=>{
  const row=make('div','awardRow'+(i===active?' active':'')),name=make('button','',tabName(award)),count=members(award).length;
  name.append(make('small','',plural(count,'nominee')));name.setAttribute('aria-pressed',i===active);
  name.onclick=()=>{goTo(i);fillAwards()};row.append(name);
  for(const step of [-1,1]){
   const move=make('button','move',step<0?'↑':'↓');move.disabled=!model.awards[i+step];move.title='Present '+tabName(award)+(step<0?' earlier':' later');move.setAttribute('aria-label',move.title);
   move.onclick=()=>{const [item]=model.awards.splice(i,1);model.awards.splice(i+step,0,item);active=i+step;settingsChanged(true);fillAwards()};row.append(move)
  }
  return row
 }));
 const award=activeAward();$('awardForm').hidden=!award;$('matchAgain').hidden=!lastBook;fillClips();
 if(!award)return;
 for(const field of awardFields){
  const key=field.dataset.award,value=ticked[key]?ticked[key].now(award):award[key];
  if(field.type==='checkbox')field.checked=value;else setField(field,Array.isArray(value)?value.join(', '):String(value))
 }
 const shown={papers:award.select==='papers',ranked:isRanked(award),places:isRanked(award)&&award.reveal!=='group',plain:!isRanked(award),several:award.select!=='single'||award.selectedOnly,again:award.select!=='single'&&award.again,pages:award.pages,music:award.music};
 for(const part of within('[data-when]'))part.hidden=!shown[part.dataset.when];
 within('[data-award=label]')[0].placeholder=award.title;within('[data-award=column]')[0].placeholder=award.title;
 within('[data-award=below]')[0].placeholder=belowStandard(award);
 $('belowHelp').textContent='You can use {programme}, {organisation}'+(award.select==='papers'?', {index} and {factor}':' and your own words')+'. A part between two slashes is left out when its value is missing.'
}
for(const field of awardFields)field.oninput=()=>{
 const award=activeAward(),key=field.dataset.award;
 award[key]=ticked[key]?ticked[key][field.checked?'on':'off']:field.type==='checkbox'?field.checked:key==='only'?field.value.split(/[,;]/).map(text=>programName(text)).filter(Boolean):key==='strict'?field.value==='true':key==='minimum'?Math.max(0,Number(field.value)||0):field.value;
 settingsChanged(['select','reveal','order','announcePlaces','selectedOnly','again','lastAgain','pages','index','minimum','strict'].includes(key));
 fillAwards();
 // Show the slide that the change affects.
 if(['pagesTitle','pages'].includes(key)&&slideOf('page')>=0)showSlide(slideOf('page'));
 else if(['reveal','announcePlaces','selectedOnly'].includes(key)&&slideOf('group')>=0)showSlide(slideOf('group'));
 else if(['caption','places','below','again'].includes(key)&&slideOf('winner')>=0)showSlide(slideOf('winner'));
 else if(key==='lastAgain')showSlide(reelSlides().findLastIndex(slide=>slide.kind==='winner')-(field.checked?1:0))
};
function addAward(award){model.awards.push(award);active=model.awards.length-1;settingsChanged(true);fillAwards();within('[data-award=title]')[0].focus()}
$('addAward').onclick=()=>addAward(makeAward({title:'New award',label:''}));
$('copyAward').onclick=()=>{
 const from=activeAward(),award=makeAward({...from,id:'',title:from.title+' copy',label:''});
 for(const person of members(from))person.flags.push(award.id);
 for(const own of [model.display,model.awardTune])if(own[from.id])own[award.id]=structuredClone(own[from.id]);
 addAward(award);
 for(const kind of musicKinds){const clip=clips[clipKey(kind,from)];if(clip)changeClip(clipKey(kind,award),clip.file).catch(error)}
};
$('dropAward').onclick=()=>{
 const award=activeAward(),count=members(award).length;
 if(!confirm('Delete '+tabName(award)+(count?' and its '+plural(count,'nomination'):'')+'?'))return;
 model.awards.splice(active,1);
 for(const person of model.people){person.flags=person.flags.filter(id=>id!==award.id);person.removed=person.removed.filter(id=>id!==award.id);delete person.entries[award.id]}
 cleanChoices(model);active=Math.max(0,Math.min(active,model.awards.length-1));settingsChanged(true);fillAwards();
 for(const kind of musicKinds)changeClip(clipKey(kind,award),null).catch(error)
};
$('matchAgain').onclick=()=>{settingsBox.close();reviewImport().catch(error)};

// Colours, pictures and logo
let lookTimer=0;
function lookChanged(){
 clearTimeout(lookTimer);fillStyle();
 lookTimer=setTimeout(async()=>{
  try{if(await prepareArtwork()){await cachePhotos();settingsChanged()}}catch(problem){error(problem)}
 },100)
}
function fillStyle(){
 const look=model.look;
 $('swatches').replaceChildren(...Object.entries(colourStyles).map(([key,style])=>{
  const button=make('button','swatch'),colours=key==='custom'?look:style,sample=make('i');
  sample.style.background='linear-gradient(135deg,'+colours.base+' 62%,'+colours.accent+' 62%)';button.append(sample,style.name);
  button.setAttribute('role','radio');button.setAttribute('aria-checked',look.style===key);button.onclick=()=>{look.style=key;lookChanged()};return button
 }));
 for(const field of within('[data-look]'))if(field.type==='checkbox')field.checked=look[field.dataset.look];else setField(field,look[field.dataset.look]);
 for(const select of within('[data-font]')){
  const name=look[select.dataset.font],listed=[...select.options].some(option=>option.value===name),field=select.nextElementSibling;
  if(field===document.activeElement)continue;
  select.value=listed?name:'';field.hidden=listed
 }
 const missing=[look.font,look.textFont].filter(name=>!isInstalled(name));
 $('fontNote').hidden=!missing.length;$('fontNote').textContent=missing.join(' and ')+(missing.length>1?' are':' is')+' not installed on this computer, so the preview uses a similar font. PowerPoint does the same.';
 $('resetColours').hidden=textColours.every(key=>look[key]===lookDefaults[key]);
 $('ownColours').hidden=look.style!=='custom';
 $('backgroundName').textContent=look.background?'Own picture':'Standard background';$('clearBackground').hidden=$('shadeRow').hidden=!look.background;
 $('logoName').textContent=look.logo==='sample'?'Department of Computing':look.logo?'Own logo':'No logo';$('clearLogo').hidden=$('logoRow').hidden=!look.logo
}
for(const select of within('[data-font]')){
 const key=select.dataset.font,field=select.nextElementSibling;
 select.append(...(key==='font'?headingFonts:textFonts).map(name=>new Option(name)),new Option('Other…',''));
 select.onchange=()=>{
  field.hidden=!!select.value;
  if(select.value){model.look[key]=select.value;showRank();lookChanged()}else{field.value='';field.focus()}
 }
}
const textColours=['text','first','second','third'];
for(const field of within('[data-look]'))field.oninput=()=>{
 const key=field.dataset.look,font=field.previousElementSibling?.dataset.font;
 model.look[key]=field.type==='checkbox'?field.checked:key==='shade'?Number(field.value):font?fontName(field.value)||lookDefaults[key]:field.value;
 if(font||textColours.includes(key))showRank(textColours.indexOf(key));
 lookChanged()
};
$('resetColours').onclick=()=>{for(const key of textColours)model.look[key]=lookDefaults[key];lookChanged()};
// Show a winner with a certain place, or any winner, from another award if need be.
function showRank(rank=0){
 const fits=slide=>slide.kind==='winner'&&(rank<1||placement(slide.winner,slide.ordered,slide.award,model).rank===rank);
 const award=[activeAward(),...model.awards].find(award=>award&&slidesFor(award).some(fits));
 if(!award||fits(current()))return;
 if(award!==activeAward())goTo(model.awards.indexOf(award));
 showSlide(reelSlides().findIndex(fits))
}
// Keep pictures at a sensible size, because they are stored in the setup file.
function shrink(image,w,h,type,quality){
 const iw=image.naturalWidth||800,ih=image.naturalHeight||400,k=Math.min(1,Math.max(w/iw,h/ih));
 return canvasOf(iw*k,ih*k,(c,cw,ch)=>{c.imageSmoothingQuality='high';c.drawImage(image,0,0,cw,ch)}).toDataURL(type,quality)
}
fileAction('chooseBackground','backgroundFile',async([file])=>{model.look.background=shrink(await readPicture(file),1920,1080,'image/jpeg',.88);lookChanged()});
fileAction('chooseLogo','logoFile',async([file])=>{
 const image=await readPicture(file);model.look.logoStyle=suggestLogoStyle(image);model.look.logo=shrink(image,960,480,'image/png');lookChanged()
});
$('clearBackground').onclick=()=>{model.look.background='';lookChanged()};
$('clearLogo').onclick=()=>{model.look.logo='';lookChanged()};

// Music and video. Each row stands for one file of the operator's own, for the whole event or for the selected award.
const awardOf=row=>$('awardForm').contains(row)?activeAward():null;
function fillClips(){
 for(const row of within('[data-clip]')){
  const kind=row.dataset.clip,award=awardOf(row),key=clipKey(kind,award),clip=clips[key],instead=musicKey(kind,award);
  row.querySelector('small').textContent=clip?clip.name:kind==='film'?'Standard background':!instead?'None':
   award&&!instead.includes(':')?'Event music: '+clips[instead].name:'Same as for the '+(kind==='music'?'winner':'nominees');
  row.querySelector('.link').hidden=!clip
 }
}
async function changeClip(key,file){
 if(file)message('Loading '+file.name+'…');
 try{
  await setClip(key,file);message('');
  await store.set(key,file?{name:file.name,blob:file,saved:Date.now()}:null).catch(()=>message('This file is too large to keep. Choose it again after you close the page.',true))
 }finally{fillSettings();refresh();render()}
}
let chosenClip='';
for(const row of within('[data-clip]')){
 const [choose,clear]=row.querySelectorAll('button'),kind=row.dataset.clip;
 choose.onclick=()=>{chosenClip=clipKey(kind,awardOf(row));$('clipFile').accept=clipEndings[kind].map(ending=>'.'+ending).join(',');$('clipFile').value='';$('clipFile').click()};
 clear.onclick=()=>changeClip(clipKey(kind,awardOf(row)),null).catch(error)
}
fileAction('','clipFile',([file])=>changeClip(chosenClip,file));

// Files and starting over
$('saveTemplate').onclick=()=>saveSetup(true);
$('saveBlank').onclick=()=>{
 if(!model.awards.length)return message('Add an award first.',true);
 saveFile(blankWorkbook(model.awards),fileName('Nominees.xlsx'));message('Fill in one row for each person and mark their awards with Yes. Then use Import Excel.')
};
async function replaceEvent(next,page){
 settingsBox.close();lastBook=null;await useModel(next);remember();if(page)openSettings(page)
}
$('clearPeople').onclick=()=>{
 if(!confirm('Remove every nominee and selection? Awards and style stay.'))return;
 // The rows of an award belong to its layout, and the order of the photos to the people.
 const display=Object.fromEntries(Object.entries(model.display).map(([id,{layout}])=>[id,{layout}]));
 replaceEvent({...model,people:[],picks:{},scores:{},byScore:{},display,warnings:[],filename:'',sample:false}).catch(error)
};
const newEvent=()=>{if(confirmReplace())replaceEvent(emptyModel({awards:[makeAward({title:'New award'})]}),'event').catch(error)};
$('startOver').onclick=$('newEvent').onclick=newEvent;
$('openSample').onclick=()=>{
 if(!confirmReplace())return;
 settingsBox.close();loadSample().then(()=>store.set('model',null)).catch(error)
};
