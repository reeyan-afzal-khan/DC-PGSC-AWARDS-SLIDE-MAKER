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
 // Entry numbers stay the same for the whole draw. Only show them for namesakes.
 // Never put the private IDs on the projector.
 function labelled(people){
  const counts=new Map();
  for(const {name} of people)counts.set(key(name),(counts.get(key(name))||0)+1);
  return people.map((person,i)=>({...person,no:i+1,label:person.name+(counts.get(key(person.name))>1?' · #'+(i+1):'')}))
 }

 // Reject the short final interval, so every remaining slot has exactly the same probability.
 function pick(count){
  if(!Number.isSafeInteger(count)||count<1||count>2**32)throw RangeError('There are no eligible participants.');
  const range=2**32,limit=range-range%count,word=new Uint32Array(1);
  do{crypto.getRandomValues(word)}while(word[0]>=limit);
  return word[0]%count
 }
 // Angles are in turns and times in seconds. There is a peg between neighbours, and more
 // of them for a few people. An odd number each keeps the pointer from stopping on a peg.
 function pegs(count){
  let each=1;
  while(count*each<7)each+=2;
  const cell=1/(count*each),reach=Math.min(.0106,.7*cell);
  // The pointer touches a peg just before the middle, bends with it (in degrees) and snaps over it.
  return {each,cell,reach,touch:.22*reach,snap:.78*reach,bend:1800*reach}
 }
 // The winner is already fixed. Randomise the motion independently, from where the wheel
 // stopped last time. The browser interpolates between samples. A longer spin is no faster: it makes
 // more turns and takes more time to slow down.
 function motion(count,chosen,random=()=>pick(10000)/10000,from=0,length=1){
  const between=(low,high)=>low+(high-low)*random();
  const {cell,reach,touch,snap}=pegs(count),pull=between(.018,.042);
  const speeds=[0,1,between(.3,.5),between(.84,1)],lasting=[between(.5,.7),between(.8,1.2),between(.5,.75)].map(time=>time*length);
  // A free wheel loses speed in proportion to its speed, so each name stays under the pointer
  // a little longer than the one before. The last peg then catches the wheel and bends the pointer.
  const air=Math.min(1.12,5/Math.log(4.5/cell))*between(.94,1.06)*length,caught=touch+snap/2,over=cell/2+snap/2;
  // How much further it would roll without that peg. This sets how long the last name stays.
  const stay=between(1.25,1.5)/air;
  let low=0,roll=1;
  for(let i=0,high=1;i<50;i++){
   if(Math.log(1+(cell-reach)/roll)+Math.PI/2*caught/roll>stay)low=roll;else high=roll;
   roll=(low+high)/2
  }
  // The top speed follows from the distance: whole turns, and then the winner.
  const pushed=lasting.reduce((sum,dt,i)=>sum+dt*(speeds[i]+speeds[i+1])/2,air*speeds[3]);
  const before=from-pull-roll+touch-cell/2;
  const target=Math.round(before+pushed*between(2.4,3)+chosen/count)-chosen/count,top=(target-before)/pushed;

  const frames=[{time:0,angle:from}];
  let time=0;
  function segment(seconds,angleAt){
   const steps=Math.ceil(seconds*60);
   for(let i=1;i<=steps;i++)frames.push({time:time+seconds*(i/steps),angle:angleAt(i/steps)});
   time+=seconds
  }
  // A brief wind-up followed by a launch, a dip in speed, a second push and the long coast.
  segment(between(.3,.42),u=>from-pull*u*u*(3-2*u));
  const fastest=time+lasting[0];
  lasting.forEach((dt,i)=>{
   const start=frames.at(-1).angle,a=speeds[i]*top,b=speeds[i+1]*top;
   // Integrate a smooth change in angular speed so neither speed nor position jumps.
   segment(dt,u=>start+dt*(a*u+(b-a)*u**3*(1-u/2)))
  });
  const coast=Math.log(top*speeds[3]*air/roll),peg=target+cell/2-touch;
  segment(coast*air,u=>peg-roll*Math.expm1(coast*(1-u)));
  segment(Math.PI/2*caught*air/roll,u=>peg+caught*Math.sin(Math.PI/2*u));
  // The peg pushes it back, and it rocks into place with smaller and smaller swings.
  const swing=between(1.35,1.6),omega=2*Math.PI/swing,decay=.28*omega,reveal=time+.8*swing;
  segment(1.78*swing,u=>{
   const t=1.78*swing*u;
   return target+over*Math.exp(-decay*t)*(Math.cos(omega*t)+decay/omega*Math.sin(omega*t))*(1-u**4)
  });
  return {frames,seconds:time,fastest,reveal}
 }
 // The pointer bends with every peg that passes and springs back. Until a peg snaps past,
 // the pointer stays with the same person. Each snap is a tick. When they come faster than
 // the ear can follow, there are fewer of them, but the sound still slows down with the wheel.
 function pointer(frames,count){
  const {each,cell,reach,touch,snap,bend}=pegs(count),step=1/960,seconds=frames.at(-1).time;
  const bends=[],passes=[],ticks=[];
  let at=Math.round(frames[0].angle/cell),bent=0,speed=0,next=1,blend=0;
  const note=time=>{
   const person=((Math.round(-at/each)%count)+count)%count;
   if(passes.at(-1)?.person!==person)passes.push({time,person})
  };
  const tick=(time,rate)=>{if(!ticks.length||time-ticks.at(-1).time>.02)ticks.push({time,rate})};
  note(0);
  for(let i=0;i*step<=seconds;i++){
   const time=i*step;
   while(frames[next].time<time)next++;
   const a=frames[next-1],b=frames[next],pace=(b.angle-a.angle)/(b.time-a.time),angle=a.angle+pace*(time-a.time);
   speed-=(2500*bent+30*speed)*step;bent+=speed*step;
   const ahead=angle-(at+.5)*cell,behind=angle-(at-.5)*cell,rate=Math.abs(pace)/cell;
   if(rate>20&&(blend+=(42-22*Math.exp((20-rate)/60))*step)>=1){blend--;tick(time,rate)}
   if(ahead>snap||behind<-snap){
    at+=ahead>snap?1:-1;note(time);
    if(rate<=20)tick(time,rate)
   }else{
    const pushed=ahead>-touch?(ahead+touch)/reach:behind<touch?(behind-touch)/reach:0;
    if(pushed&&(bent-bend*pushed)*pushed<0){
     bent=bend*pushed;speed=Math.max(-250,Math.min(250,bend*pace/reach))
    }
   }
   if(i%8===0)bends.push({time,angle:bent*Math.min(1,(seconds-time)*4)})
  }
  bends.push({time:seconds,angle:0});
  return {bends,passes,ticks}
 }
 return {sample,formLink,pastedSheet,detectHeader,columns,suggest,mapping,participants,remaining,labelled,pick,pegs,motion,pointer}
})();
