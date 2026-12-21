'use strict';
// Lucky draw rules. The list and history are independent of the award model.
const DrawRules=(()=>{
 const key=value=>cleanText(value).normalize('NFKC').toLowerCase();
 const heading=value=>key(value).replace(/[^\p{L}\p{N}]/gu,'');
 const nameHeading=/^(?:name|(?:your|full|participant|attendee|student|employee|staff|respondent|display|yourfull|participantfull)name|whatisyour(?:full)?name|participant)$/;
 const personalId=/^(?:(?:your|responders?|respondents?|work|personal|staff|student|university)?email(?:address)?|(?:student|employee|staff|participant|member|matric|metric|registration)(?:id|number|no))$/;
 const anonymous=value=>/^(?:anonymous|unknown|n\/?a|-)$/i.test(value);

 function sample(){
  const names=['Maya Chen','Adam Shah','Zara Lee','Daniel Lim','Priya Rao','Noah Tan',
   'Aisha Noor','Lucas Wong','Sofia Ali','James Park','Hana Kim','Amir Aziz'];
  return {source:'sample',people:names.map(name=>({name,id:''})),winners:[]}
 }

 // A workbook share link may contain a private sharing token. Only use it to
 // open Excel while this dialog is visible. Never save it with the draw.
 function formLink(value){
  let url;
  try{url=new URL(value.trim())}catch{return null}
  if(url.protocol!=='https:'||url.port||url.username||url.password)return null;
  const host=url.hostname,path=url.pathname;
  const sharepoint=/^[a-z0-9-]+\.sharepoint\.(?:com|us|de|cn)$/.test(host);
  const oneDrive=['onedrive.live.com','onedrive.cloud.microsoft'].includes(host);
  const excelPath=/^\/:x:\/.+/i.test(path)||/\.(?:xlsx|xlsm)$/i.test(path)||
   (/\/_layouts\/15\/(?:doc|xlviewer)\.aspx$/i.test(path)&&/[?&](?:sourcedoc|id|file)=/i.test(url.search));
  if(((sharepoint||oneDrive)&&excelPath)||(host==='1drv.ms'&&/^\/x\/.+/i.test(path))||
     (oneDrive&&/^\/(?:edit(?:\.aspx)?|redir(?:\.aspx)?)?\/?$/i.test(path)&&/[?&](?:resid|id)=/i.test(url.search))||
     (host==='excel.cloud.microsoft'&&/^\/(?:open|launch|:x:)\//i.test(path)))
   return {workbook:true,href:url.href};
  if(!['forms.cloud.microsoft','forms.office.com','forms.microsoft.com','forms.office365.com'].includes(host))return null;
  const short=url.pathname.match(/^\/(?:r|e)\/([a-z0-9_-]+)\/?$/i);
  if(short)return {key:'short:'+short[1],href:url.origin+url.pathname};
  const params=new URLSearchParams([...url.searchParams].map(([k,v])=>[k.toLowerCase(),v]));
  const id=params.get('formid')||params.get('id');
  if(!/^\/Pages\/(?:DesignPage(?:V2)?|ResponsePage|AnalysisPage)\.aspx$/i.test(url.pathname)||!id||!/^[\w.=-]{6,512}$/.test(id))return null;
  return {key:id,href:'https://forms.cloud.microsoft/Pages/DesignPageV2.aspx?subpage=design&FormId='+encodeURIComponent(id)}
 }

 function pastedSheet(text){
  const source=text.trim();
  if(!source||/^https?:\/\/\S+$/i.test(source))throw Error('Copy the cells in Excel, including the column headings, and paste them here.');
  // Excel copies tab-separated cells. Commas and semicolons can be part of a name.
  const rows=csvRows(text,'\t');
  if(!rows.length)throw Error('No rows found. Copy the table again from Excel.');
  return {name:'Excel selection',rows}
 }

 function detectHeader(rows){
  const pos=rows.slice(0,40).findIndex(row=>Object.values(row).some(title=>nameHeading.test(heading(title))));
  if(pos>=0)return pos;
  // A plain list of names should not lose its first entrant.
  const first=Object.keys(rows[0]||{})[0];
  return first&&rows.every(row=>row[first]&&Object.keys(row).length===1)?-1:0
 }
 function columns(rows,at){
  if(at>=0)return Object.entries(rows[at]||{});
  return [...new Set(rows.flatMap(row=>Object.keys(row)))].map(col=>[col,'Column '+col])
 }
 function suggest(rows,at){
  const cells=columns(rows,at);
  // In anonymous forms the standard Name and Email columns may be empty.
  const populated=([col])=>rows.slice(at+1).some(row=>cleanText(row[col])&&!anonymous(cleanText(row[col])));
  const names=cells.filter(([,title])=>nameHeading.test(heading(title)));
  // A Forms table can contain both the directory Name and a typed Full Name.
  names.sort((a,b)=>Number(heading(b[1]).includes('fullname'))-Number(heading(a[1]).includes('fullname')));
  const ids=cells.filter(([,title])=>personalId.test(heading(title)));
  const name=(names.find(populated)||names[0]||cells[0])?.[0]||'';
  const id=(ids.find(populated)||(!rows.slice(at+1).length&&ids[0]))?.[0]||'';
  return {name,id:name===id?'':id}
 }
 function mapping(sheet,at,name,id){
  return {sheet:sheet.name,at,name,id,nameHeader:sheet.rows[at]?.[name],idHeader:sheet.rows[at]?.[id]}
 }
 function participants(sheets,map){
  const {sheet,at,name,id,nameHeader,idHeader}=map;
  const rows=sheets.find(s=>s.name===sheet)?.rows;
  if(!rows||!name||(at>=0&&(!nameHeader||rows[at]?.[name]!==nameHeader||(id&&rows[at]?.[id]!==idHeader))))
   throw Error('The worksheet or column headings changed. Choose the workbook and check the columns again.');
  const seen=new Set(),people=[];
  let duplicates=0,skipped=0;
  for(const row of rows.slice(at+1)){
   const display=cleanText(row[name]),identity=id?key(row[id]):'';
   if(!display||anonymous(display)||(id&&(!identity||anonymous(identity)))){skipped++;continue}
   const token=identity||key(display);
   if(seen.has(token)){duplicates++;continue}
   seen.add(token);people.push({name:display,id:identity})
  }
  return {people,duplicates,skipped}
 }
 // When a new file lacks personal IDs, err on the side of excluding past winners by name.
 function remaining({people,winners}){
  const ids=new Set(),named=new Set(),unnumbered=new Set();
  for(const {name,id} of winners){
   named.add(key(name));
   if(id)ids.add(id);else unnumbered.add(key(name))
  }
  return people.filter(({name,id})=>id?!ids.has(id)&&!unnumbered.has(key(name)):!named.has(key(name)))
 }
 // Only show entry numbers for namesakes. Never put the private IDs on the projector.
 function labelled(people){
  const counts=new Map();
  for(const {name} of people)counts.set(key(name),(counts.get(key(name))||0)+1);
  return people.map((person,i)=>({...person,label:person.name+(counts.get(key(person.name))>1?' · #'+(i+1):'')}))
 }

 // Reject the short final interval, so every remaining slot has exactly the same probability.
 function pick(count){
  if(!Number.isSafeInteger(count)||count<1||count>2**32)throw RangeError('There are no eligible participants.');
  const range=2**32,limit=range-range%count,word=new Uint32Array(1);
  do{crypto.getRandomValues(word)}while(word[0]>=limit);
  return word[0]%count
 }
 // The winner is already fixed. Randomise the motion independently, measuring
 // angles in turns and time in seconds. The browser interpolates between samples.
 function motion(count,chosen,random=()=>pick(10000)/10000){
  const between=(low,high)=>low+(high-low)*random();
  const target=Math.floor(between(7,11))-chosen/count,pull=between(.018,.042);
  const frames=[{time:0,angle:0}];
  let time=0;
  function segment(seconds,angleAt){
   const steps=Math.ceil(seconds*32);
   for(let i=1;i<=steps;i++){
    const u=i/steps;
    frames.push({time:time+seconds*u,angle:angleAt(u)})
   }
   time+=seconds
  }
  // A brief wind-up followed by a launch, a dip in speed, a second push and a long coast.
  segment(between(.2,.34),u=>-pull*u*u*(3-2*u));
  const speeds=[0,1,between(.28,.58),between(.8,1.08),between(.14,.24),.07];
  const durations=[between(.45,.75),between(.85,1.4),between(.5,.95),between(1,1.6),between(1.7,2.5)];
  const distance=durations.reduce((sum,dt,i)=>sum+dt*(speeds[i]+speeds[i+1])/2,0);
  const scale=(target+pull)/distance;
  durations.forEach((dt,i)=>{
   const start=frames.at(-1).angle,from=speeds[i],to=speeds[i+1];
   // Integrate a smooth change in angular speed so neither speed nor position jumps.
   segment(dt,u=>start+scale*dt*(from*u+(to-from)*u**3*(1-u/2)))
  });
  // Carry the arrival speed into a damped spring. Two diminishing swings end at rest.
  const period=between(.66,.9),omega=2*Math.PI/period,arrival=scale*speeds.at(-1);
  segment(2*period,u=>{
   const t=2*period*u;
   return target+arrival/omega*Math.sin(omega*t)*Math.exp(-2.5*t)*(1-u**4)
  });
  return {frames,seconds:time}
 }
 return {sample,formLink,pastedSheet,detectHeader,columns,suggest,mapping,participants,remaining,labelled,pick,motion}
})();
