'use strict';
// Settings > Layout and Animation, and the volumes. The controls are made from the table in tune.js, and every change shows at once.
// A value counts for the whole event or, if wanted, only for the award in the preview.
const shownGroups={layout:'nominees',animation:'entries'};
let tunePage='layout',forOneAward=false,tuneControls=[],trialTimer=0;
const tuneGroup=()=>tuneGroups.find(({id})=>id===shownGroups[tunePage]);
const awardFor=item=>forOneAward&&!item.group.event?activeAward():null;
const ownOf=(award,key)=>award&&model.awardTune[award.id]?.[key];
const inWords=({options,unit},value)=>options?options[value]:typeof value==='boolean'?value?'On':'Off':value+' '+unit;

// Reading and changing a value. The main page shows some of them as well: times and speed, and the rows of an award.
function tuneNow(item){
 if(item.kept==='event')return Number((model[item.key]*(item.times||1)).toFixed(3));
 if(item.kept==='award')return activeAward()&&displayFor(activeAward())[item.key]||item.standard;
 return valuesOf(awardFor(item))[item.key]
}
const isTuned=item=>item.kept?tuneNow(item)!==item.standard:awardFor(item)?ownOf(awardFor(item),item.key)!==undefined:Object.hasOwn(model.tune,item.key);
function dropOwn(award,key){
 const own=model.awardTune[award.id];if(!own)return;
 delete own[key];if(!Object.keys(own).length)delete model.awardTune[award.id]
}
// Without a value, it goes back to the standard, or to the one that the event has.
function tuneTo(item,value){
 const {key,standard,kept,times=1}=item,award=awardFor(item),next=value===undefined?standard:tuneValue(item,value);
 if(kept==='event')model[key]=next/times;
 else if(kept==='award')for(const one of award?[award]:model.awards)(model.display[one.id]??={})[key]=next;
 else if(award){if(value===undefined||next===valuesOf()[key])dropOwn(award,key);else (model.awardTune[award.id]??={})[key]=next}
 else if(next===standard)delete model.tune[key];else model.tune[key]=next
}

// Undo goes back one control at a time, not one pixel at a time.
let tuneSteps=[],stepKey='',stepAt=0;
const tuneState=()=>JSON.stringify([model.tune,model.awardTune,model.display,model.rate,model.lead,model.walk]);
function tuneBy(key,change,item){
 const before=tuneState(),now=performance.now();change();
 if(tuneState()===before)return;
 if(stepKey!==key||now-stepAt>1500)tuneSteps.push(before);
 stepKey=key;stepAt=now;tuneChanged(item)
}
$('tuneUndo').onclick=()=>{
 const [tune,awardTune,display,rate,lead,walk]=JSON.parse(tuneSteps.pop());
 Object.assign(model,{tune,awardTune,display,rate,lead,walk});stepKey='';tuneChanged()
};

// The slide that shows a change: this one if it can, or else the nearest one before it
function slideWith({key,group}){
 if(group.slide==='title'||group.id==='brand')return index;
 const works={wave:slide=>!slide.scene.transition.morph,travel:slide=>slide.scene.transition.morph}[key]||(()=>true);
 const fits=reelSlides().filter(slide=>slide.kind===group.slide&&works(slide)).map(slide=>slide.index);
 return fits.findLast(i=>i<=index)??fits[0]??index
}
// A change of the animation is played, once the control rests for a moment.
function trialOf(item){
 const slides=reelSlides();
 if(['lead','walk','videoGroup','videoStay'].includes(item.key))return -1;
 if(item.key==='fade')return slides.find(slide=>slide.index&&!slide.scene.transition.morph)?.index??0;
 return item.key==='rate'?Math.max(0,slideOf('winner')):slideWith(item)
}
function tuneChanged(item){
 endTrial();remember();
 if(item?.group.page==='media'){fillTuneRows();return}
 reel=null;showSlide(item?slideWith(item):index);fillTuning();syncDisplay();
 const to=item?.group.page==='animation'?trialOf(item):-1;
 if(to>=0)trialTimer=setTimeout(()=>{tryOut(to);fillTuneBar()},350)
}
function endTrial(){clearTimeout(trialTimer);comparing=false}
// When Settings close, the next visit starts with every award again.
function endTuning(){endTrial();forOneAward=false;tuneSteps=[];stepKey='';smallView=false}

// One control: the name, a slider with a number, a list, a tick or a text, and the way back.
// "Set" takes a new value, or none to go back, and "now" gives the value that counts.
function controlRow(item,area,set,now){
 const {key,name,options,standard,low,high,step,unit,help,text}=item,row=make('div','tuneRow'),label=make('label','',name),back=make('button','tuneBack','↺');
 const field=make(options?'select':'input'),fields=[field];
 label.htmlFor=field.id=area+'-'+key;row.append(label);
 if(options){field.append(...Object.entries(options).map(([value,text])=>new Option(text,value)));field.onchange=()=>set(field.value);row.append(field)}
 else if(typeof standard==='boolean'){field.type='checkbox';field.onchange=()=>set(field.checked);row.append(field)}
 else if(text){field.maxLength=60;field.placeholder=text;field.oninput=()=>set(field.value);row.append(field)}
 else{
  const slider=make('input'),box=make('span','tuneNumber');slider.type='range';slider.setAttribute('aria-label',name);field.type='number';
  for(const one of [slider,field])Object.assign(one,{min:low,max:high,step});
  slider.oninput=()=>set(Number(slider.value));
  // A typed number counts as soon as it is in range. The rest is put right when the field is left.
  field.oninput=()=>{const value=Number(field.value);if(field.value&&value>=low&&value<=high)set(value)};
  field.onchange=()=>{set(field.value===''?undefined:Number(field.value));field.value=now()};
  box.append(field,' '+unit);fields.push(slider);row.append(slider,box)
 }
 back.setAttribute('aria-label','Reset '+name);back.onclick=()=>set();row.append(back);
 if(help)row.append(make('small','',help));
 return {row,fill(changed,home=standard){
  for(const one of fields)if(one.type==='checkbox')one.checked=now();else setField(one,now());
  back.disabled=!changed;back.title='Back to '+(text||inWords(item,home))
 }}
}
function tuneRow(item){
 const {key,name,standard}=item,{row,fill}=controlRow(item,'tune',value=>tuneBy(key,()=>tuneTo(item,value),item),()=>tuneNow(item)),note=make('small');
 row.append(note);
 return {row,fill(){
  const award=awardFor(item),own=ownOf(activeAward(),key);
  fill(isTuned(item),award&&!item.kept?valuesOf()[key]:standard);
  note.replaceChildren();
  if(item.kept||item.group.event||own===undefined)return;
  if(award){note.textContent='Every other award: '+inWords(item,valuesOf()[key]);return}
  const drop=make('button','link','Remove');drop.setAttribute('aria-label','Remove the own value of this award for '+name);
  drop.onclick=()=>tuneBy('drop '+key,()=>dropOwn(activeAward(),key),item);
  note.append('This award has its own value, '+inWords(item,own)+'. ',drop)
 }}
}
const itemsIn=group=>tuneItems.filter(item=>item.group===group);
function makeTuneRows(area,group){tuneControls=itemsIn(group).map(tuneRow);area.replaceChildren(...tuneControls.map(({row})=>row))}
const fillTuneRows=()=>{for(const control of tuneControls)control.fill()};

// The two pages
function openTuning(page){
 if(page==='media'){makeTuneRows($('soundRows'),tuneGroups.find(({id})=>id==='sound'));fillTuneRows()}
 if(!shownGroups[page])return;
 // Sizes and times are easier to judge when all of the slide is in view.
 besideStage(.99);tunePage=page;
 $('tuneGroups').replaceChildren(...tuneGroups.filter(group=>group.page===page).map(group=>{
  const button=make('button','',group.name);button.dataset.group=group.id;button.onclick=()=>openGroup(group.id);return button
 }));
 openGroup(shownGroups[page])
}
const titleKeys=()=>['opening','closing'].filter(key=>model[key]);
function openGroup(id,stay=false){
 endTrial();shownGroups[tunePage]=id;stepKey='';
 const group=tuneGroup();
 if(group.slide==='title'){if(titleKeys().length)showTitle(titleKeys()[0])}
 else{
  if(chapter)refresh(true);
  // When this award has no such slide, another one may have it.
  const has=award=>slidesFor(award).some(slide=>slide.kind===group.slide),other=stay||forOneAward||!activeAward()||has(activeAward())?-1:model.awards.findIndex(has);
  if(other>=0)goTo(other);
  showSlide(slideWith({group}))
 }
 makeTuneRows($('tuneRows'),group);fillTuning()
}
function tuneHint(){
 const {id,slide}=tuneGroup(),slides=reelSlides();
 if(comparing)return 'This is the standard. Your own values are kept.';
 if(slide==='title'&&!titleKeys().length)return 'This event has no opening or closing slide yet. Add one under Event.';
 if(!chapter&&!slides.some(({kind})=>kind===slide))return {page:'This award has no achievement slides. Choose another award, or add them under Awards.',winner:'Choose a winner for this award to see this slide.'}[slide]||'';
 if(id==='video')return 'With these times, a video of this award takes '+minutes(videoLength())+'.';
 if(slide==='group'&&current().people?.length>12&&displayFor(activeAward()).layout==='one')return 'One row has room for twelve people. There are more here, so they stand in three rows.';
 return current().scene.full?'There is little room on this slide, so parts of it are smaller or closer than set.':''
}
function fillTuning(){
 const group=tuneGroup(),award=activeAward(),page=tuneGroups.filter(({page})=>page===tunePage),touched=item=>isTuned(item)||!item.kept&&model.awards.some(one=>ownOf(one,item.key)!==undefined);
 $('tuneAward').replaceChildren(...model.awards.map((one,i)=>new Option(tabName(one),i)));$('tuneAward').value=active;$('tuneAward').disabled=group.slide==='title'||!award;
 $('tuneScope').value=forOneAward&&!group.event?'one':'';$('tuneScope').disabled=!!group.event||!award;
 for(const button of $('tuneGroups').children){
  const one=page.find(({id})=>id===button.dataset.group);
  button.setAttribute('aria-pressed',one===group);button.classList.toggle('changed',itemsIn(one).some(touched))
 }
 const own=forOneAward&&!group.event;
 $('resetGroup').textContent=own?'Remove the own values of this award here':'Reset this part';$('resetGroup').disabled=!itemsIn(group).some(own?isTuned:touched);
 $('resetPage').textContent='Reset all of '+(tunePage==='layout'?'Layout':'Animation');$('resetPage').disabled=!page.flatMap(itemsIn).some(touched);
 fillTuneRows();fillTuneBar()
}
function fillTuneBar(){
 const titles=tuneGroup().slide==='title',at=titles?titleKeys().indexOf(chapter):index,count=titles?titleKeys().length:reelSlides().length,hint=tuneHint();
 $('tuneSlide').textContent=titles?{opening:'Opening slide',closing:'Closing slide'}[chapter]||'':'Slide '+(at+1)+' of '+count;
 $('tuneLast').disabled=at<1;$('tuneNext').disabled=at>=count-1;$('tunePlay').disabled=titles&&!count;
 $('tuneCompare').setAttribute('aria-pressed',comparing);$('tuneUndo').disabled=!tuneSteps.length;
 $('tuneNote').textContent=hint;$('tuneNote').hidden=!hint
}
function tuneSlide(by){
 endTrial();
 if(tuneGroup().slide==='title')showTitle(titleKeys()[titleKeys().indexOf(chapter)+by]);else{reel=null;showSlide(index+by)}
 fillTuneBar()
}
$('tuneLast').onclick=()=>tuneSlide(-1);
$('tuneNext').onclick=()=>tuneSlide(1);
$('tunePlay').onclick=()=>{clearTimeout(trialTimer);tryOut(index,index-1,1.2)};
$('tuneCompare').onclick=()=>{const next=!comparing;endTrial();comparing=next;reel=null;showSlide(index);fillTuneBar()};
$('tuneAward').onchange=()=>{goTo(Number($('tuneAward').value));openGroup(tuneGroup().id,true)};
$('tuneScope').onchange=()=>{forOneAward=!!$('tuneScope').value;stepKey='';fillTuning()};
function resetTuning(items,everywhere){
 tuneBy('reset',()=>{for(const item of items){tuneTo(item);if(everywhere&&!item.kept)for(const award of model.awards)dropOwn(award,item.key)}});stepKey=''
}
$('resetGroup').onclick=()=>resetTuning(itemsIn(tuneGroup()),!forOneAward||tuneGroup().event);
$('resetPage').onclick=()=>{
 const kept=forOneAward;forOneAward=false;resetTuning(tuneItems.filter(item=>item.group.page===tunePage),true);forOneAward=kept;fillTuning()
};
