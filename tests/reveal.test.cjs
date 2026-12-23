// Run with node --test tests/reveal.test.cjs. No browser or packages required.
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const source=['rules.js','tune.js','model.js','media.js','scene.js'].map(file=>readFileSync(join(__dirname,'../web',file),'utf8')).join('\n');
// Here every letter is as wide as half its height.
const ruler={measureText:text=>({width:text.length*parseFloat(ruler.font.match(/[\d.]+(?=px)/))/2})};
const context={crypto,URL,document:{currentScript:{src:'http://localhost/media.js'},createElement:()=>({getContext:()=>ruler})}};
// A small ceremony: every award has four nominees, and the first three are chosen where it allows that many.
// Achievement pages measure their text on a canvas, so here each winner simply has two.
const {ceremony,alone,lineup,adjusted,sceneKinds,musicRuns,clips,tuneItems,readTune}=vm.runInNewContext(source+`
const artwork={},palette={places:[]};
const achievementPages=()=>[{},{}];
function ceremony(...given){
 const ids=['a','b','c','d'],awards=given.map(makeAward),papers=i=>[{journal:'Journal',factor:String(9-i),rank:'q1'}];
 const people=ids.map((id,i)=>({id,name:'Person '+id,program:'',papers:papers(i),entries:{},flags:awards.map(award=>award.id)}));
 model=emptyModel({awards,people,opening:{},closing:{},picks:Object.fromEntries(awards.map(award=>[award.id,ids.slice(0,3)]))});
 return [titleSlide('opening'),...awards.flatMap(award=>slidesFor(award)),titleSlide('closing')]
}
// The same award with a single nominee
function alone(){
 model.people.length=1;
 const slides=slidesFor(model.awards[0]);
 return {kinds:slides.map(slide=>slide.kind[0]).join(''),shown:slides[0].people.length}
}
// What stands on a nominee slide, from the lowest layer to the highest, when a certain person wins
function lineup(count,winner,layout='auto'){
 const award=makeAward({title:'Award',select:'places'}),people=Array.from({length:count},(_,i)=>({id:'p'+i,name:i%2?'Person '+i:'Somebody with quite a long name '+i,program:'PhD',papers:[],entries:{},flags:[]}));
 model.display[award.id]={layout};
 return groupScene({kind:'group',award,people,winner:people[winner],ordered:[people[winner]],returns:false}).items
}
// The same work with other values: some for the whole event, some for its first award, and other words
function adjusted({tune={},own,words={}},task){
 const before=model;
 model={...before,tune,words,awardTune:own?{[before.awards[0].id]:own}:{}};
 try{return task()}finally{model=before}
}
({ceremony,alone,lineup,adjusted,sceneKinds,musicRuns,clips,tuneItems,readTune})`,context);
const awards=[{select:'single'},{select:'several',reveal:'group'},{select:'places'},{select:'papers'},{select:'places',pages:true}];
const kinds=slides=>slides.slice(1,-1).map(slide=>slide.kind[0]).join('');
const track=name=>({name,file:{size:name.length}});
function music(tracks){for(const kind of ['music','winnerMusic'])if(tracks[kind])clips[kind]=track(tracks[kind]);else delete clips[kind]}
// First slide and length of every stretch of music
const stretches=slides=>[...musicRuns(slides)].map(([slide,run])=>[slides.indexOf(slide),run.slides]);

test('every winner grows out of the slide before, in each kind of award',()=>{
 for(const [award,order] of [[awards[0],'gw'],[awards[1],'gwgwgw'],[awards[2],'gwgwgw'],[awards[4],'gwppgwppgwpp']]){
  const slides=ceremony(award);
  assert.equal(kinds(slides),order);
  slides.forEach((slide,i)=>{if(slide.kind==='winner')assert.equal(slide.from,slides[i-1])})
 }
});
// The three recipients are the only ones on the nominee slides here.
const recipientsOnly=[{select:'places',selectedOnly:true},{select:'several',reveal:'group',selectedOnly:true},{select:'places',pages:true,selectedOnly:true}];
test('after every winner the lineup comes back without those who have their award',()=>{
 for(const award of [...awards,...recipientsOnly,{select:'papers',includeAll:false},{select:'places',order:'down'}]){
  const slides=ceremony(award).slice(1,-1),done=[];
  slides.forEach((slide,i)=>{
   if(slide.kind==='winner'){done.push(slide.winner.id);return}
   if(slide.kind!=='group')return;
   assert.equal(slide.returns,done.length>0);
   assert.equal(slides[i+1].winner,slide.winner);
   const shown=slide.people.map(person=>person.id);
   assert.ok(shown.includes(slide.winner.id));
   assert.ok(!shown.some(id=>done.includes(id)));
   // Everyone else who was there is still there.
   const before=slides.slice(0,i).findLast(other=>other.kind==='group');
   if(before)assert.deepEqual([...shown],[...before.people.map(person=>person.id).filter(id=>id!==done.at(-1))])
  });
  // Everybody is announced from a lineup, the last person too. There is none at the end, because it would show only who did not win.
  assert.equal(slides.filter(slide=>slide.kind==='group').length,done.length);
  assert.notEqual(slides.at(-1).kind,'group')
 }
});
test('the last person left can also follow the winner before directly, and so can everybody',()=>{
 for(const [award,all,two,none] of [[recipientsOnly[0],'gwgwgw','gwgww','gwww'],[recipientsOnly[1],'gwgwgw','gwgww','gwww'],[recipientsOnly[2],'gwppgwppgwpp','gwppgwppwpp','gwppwppwpp']]){
  assert.equal(kinds(ceremony(award)),all);
  assert.equal(kinds(ceremony({...award,again:false})),none);
  const slides=ceremony({...award,lastAgain:false}),last=slides.findLast(slide=>slide.kind==='winner');
  assert.equal(kinds(slides),two);
  assert.equal(last.from.kind,award.pages?'page':'winner');
  assert.notEqual(last.from.winner,last.winner)
 }
});
test('an award with one nominee still starts with the nominee slide',()=>{
 ceremony({select:'single'});
 const {kinds:order,shown}=alone();
 assert.equal(order,'gw');
 assert.equal(shown,1)
});
test('an impact-factor ranking builds up to 1st place',()=>{
 const slides=ceremony(awards[3]);
 assert.equal(kinds(slides),'gwgwgwgw');
 assert.deepEqual([...slides.filter(slide=>slide.kind==='winner').map(slide=>slide.winner.id)],['d','c','b','a'])
});
test('a nominee slide does not give the winner away',()=>{
 for(const count of [2,3,5,8,14]){
  const looks=[...Array(count).keys()].map(winner=>{
   const items=lineup(count,winner),places=test=>items.flatMap((item,i)=>test(item)?[i]:[]);
   // The ring and the portrait of the winner lie on top. Their glow must not dim one name only, so every name lies below all the rings.
   assert.equal(items.slice(-2).map(item=>item.name).join(),'!!Gold ring,!!Selected portrait');
   assert.ok(Math.max(...places(item=>/^(Name|Programme) /.test(item.name)))<Math.min(...places(item=>item.type==='ring')));
   return items.map(({name,...look})=>JSON.stringify(look)).sort()
  });
  for(const look of looks)assert.deepEqual(look,looks[0])
 }
});
// Where the letters of a text begin and end
function lettersOf({y,h,px,pitch,rows}){
 const middle=y+h/2,half=(rows.length-1)*px*pitch/2;
 return [middle-half-px*.36,middle+half+px*.53]
}
test('a lineup has the rows that were chosen, and every text stands clear of the photos',()=>{
 ceremony(awards[2]);
 const extremes=[{},{photo:160,photoGap:-10,name:160,role:160},{photo:50,rowGap:-40,roleGap:-8},{photo:160,rowGap:60,heading:170,title:150,cue:150},{under:'both',name:60,spread:140}];
 for(const tune of extremes)for(const [layout,rows] of [['one',1],['two',2],['three',3]])for(const count of [3,8,12]){
  const items=adjusted({tune},()=>lineup(count,1,layout)),rings=items.filter(item=>item.type==='ring'),texts=items.filter(item=>/^(Name|Programme) /.test(item.name));
  assert.equal(new Set(rings.map(ring=>Math.round(ring.y))).size,rows);
  assert.equal(rings.length,count);assert.ok(texts.length>=2*count);
  for(const text of texts){
   const [top,bottom]=lettersOf(text);
   assert.ok(bottom<720);
   // The line of a ring runs just outside its photo.
   for(const {y,d} of rings)assert.ok(top>y+.545*d||bottom<y-.545*d,JSON.stringify([tune,layout,count,text.name]))
  }
 }
});
test('a value counts for the event, or for one award only',()=>{
 const winners=[...ceremony(awards[0],awards[2])].filter(slide=>slide.kind==='winner'),sizes=()=>[...winners].map(slide=>sceneKinds.winner(slide).items.find(item=>item.name==='!!Selected portrait').d);
 const [standard,...others]=sizes();
 assert.ok(others.length===3&&others.every(d=>d===standard));
 const shares=values=>adjusted(values,()=>sizes().map(d=>Math.round(100*d/standard)));
 assert.deepEqual(shares({tune:{portrait:80}}),[80,80,80,80]);
 assert.deepEqual(shares({own:{portrait:60}}),[60,100,100,100]);
 assert.deepEqual(shares({tune:{portrait:80},own:{portrait:100}}),[100,80,80,80])
});
test('a setup with values out of range is put right, and the standard is not stored',()=>{
 const read=(...given)=>({...readTune(...given)});
 assert.deepEqual(read({photo:900,photoGap:'5',name:100,under:'nowhere',wave:false,travel:1.62,fade:.41,pace:NaN,unknown:3}),{photo:160,wave:false,travel:1.6});
 assert.deepEqual(read(null),{});
 // One award may go back to the standard, and it has no say in what belongs to the event.
 assert.deepEqual(read({name:100,fade:2},true),{name:100});
 assert.equal(new Set(tuneItems.map(({key})=>key)).size,tuneItems.length)
});
test('the lineup comes back only where it is wanted',()=>{
 for(const [award,order] of [[awards[2],'gwww'],[awards[1],'gwww'],[awards[4],'gwppwppwpp']])assert.equal(kinds(ceremony({...award,again:false})),order)
});
test('the slides use the words of the event',()=>{
 const first=ceremony(awards[2])[1],written=()=>sceneKinds.group(first).items.flatMap(item=>item.rows||[]).map(row=>row.text);
 assert.ok(written().includes('The first-place award goes to…'));
 assert.ok(adjusted({words:{place:'Now: {place}!'}},written).includes('Now: first-place!'))
});
test('one track plays from the first slide of an award to its last',()=>{
 music({music:'song.mp3'});
 const slides=ceremony(...awards),made=[...new Set(slides.map(slide=>slide.award).filter(Boolean))];
 assert.equal(made.length,awards.length);
 assert.deepEqual(stretches(slides).map(([,length])=>length),[1,...made.map(award=>slides.filter(slide=>slide.award===award).length),1])
});
test('two tracks never overlap and leave no gap',()=>{
 music({music:'song.mp3',winnerMusic:'fanfare.mp3'});
 const slides=ceremony(...awards);let next=0;
 for(const [at,length] of stretches(slides)){assert.equal(at,next);next+=length}
 assert.equal(next,slides.length);
 for(const [slide,run] of musicRuns(slides))assert.equal(run.own.name,slide.kind==='group'?'song.mp3':'fanfare.mp3')
});
test('the same file for both plays on through the reveal',()=>{
 music({music:'song.mp3',winnerMusic:'song.mp3'});
 assert.deepEqual(stretches(ceremony(awards[2])),[[0,1],[1,6],[7,1]])
});
test('an award without music is silent, and the next one starts again',()=>{
 music({music:'song.mp3'});
 assert.deepEqual(stretches(ceremony(awards[0],{...awards[1],music:false},awards[0])),[[0,1],[1,2],[9,2],[11,1]]);
 music({});
 assert.deepEqual(stretches(ceremony(...awards)),[])
});
// If its animation listened for "next", PowerPoint would use the first press to stop it, and a timed slide would wait for whatever keeps moving.
test('in PowerPoint every press changes the slide',()=>{
 const {timingXml}=vm.runInNewContext("const officeRel='',mimeTypes={};"+readFileSync(join(__dirname,'../web/slides.js'),'utf8')+';({timingXml})',{});
 const xml=timingXml({effects:[{kind:'play',spid:2},{kind:'entrance',spid:3,length:.5}],media:[{kind:'video',spid:2}]});
 assert.match(xml,/nodeType="mainSeq"/);assert.match(xml,/evt="onBegin"/);assert.doesNotMatch(xml,/onNext|onPrev/)
});
