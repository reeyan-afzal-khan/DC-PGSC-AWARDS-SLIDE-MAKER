// Run with node --test tests/draw.test.cjs. No browser or packages required.
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const source=['workbook.js','draw.js'].map(file=>readFileSync(join(__dirname,'../web',file),'utf8')).join('\n');
const context={crypto,Blob,URL,URLSearchParams};
const {rules,parse,csv}=vm.runInNewContext(source+'\n;({rules:DrawRules,parse:csvRows,csv:csvFile})',context);

function roster(text){
 const sheet={name:'Responses',rows:parse(text)},at=rules.detectHeader(sheet.rows);
 const {name,id}=rules.suggest(sheet.rows,at);
 const map=rules.mapping(sheet,at,name,id);
 return {...rules.participants([sheet],map),map}
}
test('Microsoft Forms editor and response links identify the form and omit unrelated parameters',()=>{
 const edit=rules.formLink('https://forms.cloud.microsoft/Pages/DesignPageV2.aspx?subpage=design&FormId=abc_XY-12&token=unused');
 const response=rules.formLink('https://forms.office.com/Pages/ResponsePage.aspx?id=abc_XY-12');
 assert.equal(edit.key,response.key);
 assert.equal(edit.href.includes('token'),false);
 assert.ok(rules.formLink('https://forms.office.com/r/ABC123'));
 for(const url of ['https://forms.office.com.fake.org/r/pqr','http://forms.office.com/r/pqr','javascript:alert(1)','https://forms.cloud.microsoft/Pages/DesignPageV2.aspx'])
  assert.equal(rules.formLink(url),null)
});
test('links from Excel Share open in Microsoft without being used as a Forms ID',()=>{
 for(const url of [
  'https://college-my.sharepoint.com/:x:/g/personal/demo/EXAMPLE?d=w1234&csf=1&web=1&e=Example',
  'https://college.sharepoint.com/:x:/r/sites/Event/Attendance.xlsx?web=1',
  'https://college.sharepoint.com/sites/Event/_layouts/15/Doc.aspx?sourcedoc=%7Babc%7D&file=Responses.xlsx',
  'https://1drv.ms/x/s!example?e=test',
  'https://onedrive.live.com/edit.aspx?resid=123!456'
 ]){
  const link=rules.formLink(url);
  assert.equal(link.workbook,true);
  assert.equal(link.href,url);
  assert.equal(link.key,undefined)
 }
 for(const url of ['https://school.sharepoint.com.example.org/:x:/r/doc','https://fake-sharepoint.com/:x:/g/doc',
  'https://demo.sharepoint.com/:w:/r/letter.docx','http://demo.sharepoint.com/:x:/s/file',
  'https://user@college.sharepoint.com/:x:/s/file','https://1drv.ms/f/folder'])
  assert.equal(rules.formLink(url),null)
});
test('pasted Excel responses prefer Full Name and preserve tabs, blank columns and punctuation',()=>{
 const sheet=rules.pastedSheet('Id\tStart time\tCompletion time\tEmail\tName\tFull Name\tMetric ID\tStudy Program\r\n'+
  '1\t\t\tperson@example.org\tDIRECTORY NAME\tExample, Sam\t0071\tMSc\r\n'+
  '2\t\t\tPERSON@example.org\tALIAS\tOther name\t0071\tMSc\r\n');
 const {name,id}=rules.suggest(sheet.rows,0);
 assert.equal(name,'F');assert.equal(id,'D');
 const result=rules.participants([sheet],rules.mapping(sheet,0,name,id));
 assert.equal(result.people[0].name,'Example, Sam');assert.equal(result.duplicates,1);
 const pair=rules.pastedSheet('Full Name\tMetric ID\n"Sam\nExample"\t0071\n');
 assert.equal(rules.suggest(pair.rows,0).id,'B');
 assert.equal(rules.participants([pair],rules.mapping(pair,0,'A','B')).people[0].id,'0071');
 assert.throws(()=>rules.pastedSheet('https://college.sharepoint.com/:x:/g/example'),/Copy the cells/);
 assert.throws(()=>rules.pastedSheet('   '),/Copy the cells/)
});
test('personal email deduplicates submissions and distinguishes namesakes',()=>{
 const {people,duplicates,skipped,map}=roster('Attendees\nId,Email,Name\n1,A@x.com,Jane Doe\n2, a@x.com ,Jane\n3,B@x.com,Jane Doe\n4,,John\n5,c@x.com,\n');
 assert.equal(map.at,1);assert.equal(map.id,'B');assert.equal(map.name,'C');
 assert.equal(duplicates,1);assert.equal(skipped,2);assert.equal(people.length,2);
 assert.notEqual(...rules.labelled(people).map(p=>p.label));
 assert.equal(rules.remaining({people,winners:[people[0]]})[0].id,'b@x.com')
});
test('anonymous forms use the supplied name and never the response number',()=>{
 const {people,duplicates,map}=roster('Id,Email,Name,Your full name\n1,anonymous,, Jo  Kim \n2,anonymous,,JO kim\n3,anonymous,,Al\n');
 assert.equal(map.id,'');assert.equal(map.name,'D');
 assert.equal(duplicates,1);assert.equal(people.length,2)
});
test('a plain single-column list keeps its first person and ignores repeated names',()=>{
 const {people,duplicates}=roster('Jo Kim\nLee Park\njo Kim');
 assert.equal(people[0].name,'Jo Kim');assert.equal(people.length,2);assert.equal(duplicates,1)
});
test('an empty live workbook can receive new responses, and changed headings are rejected',()=>{
 const {map,people}=roster('Id,Email,Name\n');
 assert.equal(people.length,0);
 const update=text=>rules.participants([{name:'Responses',rows:parse(text)}],map);
 assert.equal(update('Id,Email,Name\n1,x@test.net,Jane').people[0].name,'Jane');
 assert.throws(()=>update('Id,Name,Email\n1,Jane,x@test.net'),/headings changed/)
});
test('a returning winner stays excluded after refresh, edits and a name-only import',()=>{
 const winners=roster('Email,Full Name\nt@example.org,Chris Lee').people;
 const updated=roster('Email,Full Name\nt@example.org,Chris R. Lee\njay@example.org,Jay').people;
 assert.equal(rules.remaining({people:updated,winners}).length,1);
 const nameOnly=roster('Name\n CHRIS  LEE ').people;
 assert.equal(rules.remaining({people:nameOnly,winners}).length,0);
 assert.equal(rules.remaining({people:winners,winners:nameOnly}).length,0)
});
test('entry numbers stay the same after a win and appear in the name only for namesakes',()=>{
 const people=rules.labelled([{name:'Jo Kim',id:'a'},{name:'Lee Park',id:'b'},{name:'jo kim',id:'c'},{name:'Al',id:'d'}]);
 assert.deepEqual(Array.from(people,p=>p.label),['Jo Kim · #1','Lee Park','jo kim · #3','Al']);
 assert.deepEqual(Array.from(rules.remaining({people,winners:[people[1]]}),p=>p.no),[1,3,4])
});
test('sampling without replacement exhausts every participant once',()=>{
 const data=rules.sample();
 for(let n=data.people.length;n>0;n--){
  const available=rules.remaining(data);
  assert.equal(available.length,n);
  data.winners.push(available[rules.pick(n)])
 }
 assert.equal(rules.remaining(data).length,0);
 assert.equal(new Set(data.winners.map(p=>p.name)).size,data.people.length);
 assert.throws(()=>rules.pick(0))
});
test('reject the uneven tail of the random range and retry',()=>{
 const values=[0xffffffff,5];
 context.crypto={getRandomValues:array=>{array[0]=values.shift()}};
 try{assert.equal(rules.pick(3),2);assert.equal(values.length,0)}
 finally{context.crypto=crypto}
});
test('CSV export quotes fields and treats spreadsheet formulas as text',async()=>{
 const text=await csv([['A, B','"Name"','=1+1',' @example']]).text();
 assert.equal(text,'"A, B","""Name""","\'=1+1","\' @example"')
});
test('different spin profiles always finish on the chosen slot',()=>{
 for(const count of [1,2,12,40,41,600]){
  for(const chosen of new Set([0,Math.floor(count/2),count-1])){
   const profiles=[0,.5,.9999].map(value=>rules.motion(count,chosen,()=>value));
   assert.equal(new Set(profiles.map(p=>p.seconds)).size,3);
   for(const {frames,seconds} of profiles){
    assert.equal(frames[0].angle,0);
    assert.equal(frames.at(-1).time,seconds);
    assert.ok(frames.every(({time,angle},i)=>Number.isFinite(angle)&&(!i||time>frames[i-1].time)));
    const turns=frames.at(-1).angle+chosen/count;
    assert.ok(Math.abs(turns-Math.round(turns))<1e-10)
   }
  }
 }
});
test('the wheel slows, speeds up again and rocks back and forth with diminishing amplitude',()=>{
 const {frames}=rules.motion(12,7,()=>.5);
 const speeds=frames.slice(1).map((frame,i)=>(frame.angle-frames[i].angle)/(frame.time-frames[i].time));
 const peaks=speeds.filter((v,i)=>v>1&&v>speeds[i-1]&&v>=speeds[i+1]);
 assert.equal(peaks.length,2);
 assert.ok(Math.min(...speeds.slice(speeds.indexOf(peaks[0]),speeds.indexOf(peaks[1])))<peaks[0]*.6);
 const target=frames.at(-1).angle;
 const swings=frames.slice(1,-1).filter((frame,i)=>speeds[i]*speeds[i+1]<0&&frame.angle>target-.1);
 assert.equal(swings.length,4);
 swings.forEach(({angle},i)=>{
  assert.equal(Math.sign(angle-target),i%2?-1:1);
  if(i)assert.ok(Math.abs(angle-target)<Math.abs(swings[i-1].angle-target))
 });
 assert.ok(Math.abs(speeds.at(-1))<.002)
});
test('a spin starts where the wheel stopped, and the pointer follows it to the winner',()=>{
 for(const count of [1,2,3,12,40,100,600])for(const value of [0,.5,.9999]){
  const chosen=Math.floor(count*.7),from=-.37;
  const {frames,reveal,seconds}=rules.motion(count,chosen,()=>value,from),{bends,passes}=rules.pointer(frames,count);
  assert.equal(frames[0].angle,from);
  assert.equal(passes.at(-1).person,chosen);
  if(count>1)assert.ok(reveal-passes.at(-1).time>1.5);
  assert.ok(reveal<seconds&&seconds<13);
  assert.ok(bends.every(({angle})=>Math.abs(angle)<25));
  assert.equal(bends.at(-1).angle,0);assert.equal(bends.at(-1).time,seconds)
 }
});
test('a shorter or longer spin lands on the winner at the same speed',()=>{
 for(const count of [1,2,12,40,100,600])for(const value of [0,.5,.9999]){
  const chosen=Math.floor(count*.7),spins=[.4,1,2.5].map(length=>rules.motion(count,chosen,()=>value,-.37,length));
  const fastest=spins.map(({frames})=>Math.max(...frames.slice(1).map(({time,angle},i)=>(angle-frames[i].angle)/(time-frames[i].time))));
  spins.forEach(({frames,reveal,seconds},i)=>{
   const {passes,ticks}=rules.pointer(frames,count);
   assert.equal(passes.at(-1).person,chosen);
   if(count>1)assert.ok(reveal-passes.at(-1).time>1.5);
   if(i)assert.ok(seconds>1.25*spins[i-1].seconds);
   assert.ok(seconds>4&&seconds<30);
   assert.ok(Math.abs(fastest[i]/fastest[1]-1)<.35);
   ticks.forEach(({time},k)=>{if(k)assert.ok(time-ticks[k-1].time>.02)})
  })
 }
});
test('the last names stay under the pointer longer and longer',()=>{
 for(const count of [12,40,100]){
  for(const length of [.4,1,2.5]){
  const {frames,reveal}=rules.motion(count,5,()=>.5,0,length),times=[...rules.pointer(frames,count).passes.slice(-5).map(p=>p.time),reveal];
  const stays=times.slice(1).map((time,i)=>time-times[i]);
  stays.forEach((stay,i)=>{if(i)assert.ok(stay>stays[i-1])})
  }
 }
});
test('the ticks follow the pegs, never too many to hear, and slow down with the wheel',()=>{
 for(const count of [1,2,12,40,100,600]){
  const {frames,reveal}=rules.motion(count,Math.floor(count*.7),()=>.5),{passes,ticks}=rules.pointer(frames,count);
  ticks.forEach(({time},i)=>{if(i)assert.ok(time-ticks[i-1].time>.02)});
  assert.ok(ticks.every(({time},i)=>!ticks[i+45]||ticks[i+45].time-time>=1));
  const last=ticks.slice(-5).map(({time})=>time);
  last.forEach((time,i)=>{if(i>1)assert.ok(time-last[i-1]>last[i-1]-last[i-2])});
  assert.ok(reveal-last[4]>1.5);
  if(count>=12)assert.deepEqual(last,passes.slice(-5).map(({time})=>time))
 }
});
