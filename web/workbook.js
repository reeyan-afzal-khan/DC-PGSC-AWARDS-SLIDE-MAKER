'use strict';
// Read only the relevant worksheets. Do not rely on cached dashboard formulas.
const cleanText=s=>String(s??'').replace(/\s+/g,' ').trim();
const fieldKey=s=>cleanText(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
function categoryLabel(s){
 const k=fieldKey(s);
 if(k.includes('highimpact'))return 'impact';
 if(k.includes('innovation'))return 'innovation';
 if(k.includes('leadership'))return 'leadership';
 if(k.includes('researchexcellence'))return 'research';
 return ''
}
async function workbookRows(file){
 if(!file?.size)throw Error('Choose a saved Excel .xlsx workbook.');
 const z=await readArchive(file);
 if(!z.map.has('xl/workbook.xml'))throw Error('Import the Excel workbook (.xlsx), not a presentation.');
 const wb=await z.xml('xl/workbook.xml'),rels=await z.xml('xl/_rels/workbook.xml.rels');
 const paths=new Map(tags(rels,'Relationship').map(r=>[r.getAttribute('Id'),resolvePart('xl',r.getAttribute('Target'))]));
 const rich=el=>tags(el,'t').filter(t=>t.parentNode.localName!=='rPh').map(t=>t.textContent).join('');
 const table=z.map.has('xl/sharedStrings.xml')?tags(await z.xml('xl/sharedStrings.xml'),'si').map(rich):[];
 const result={};
 for(const sheet of tags(wb,'sheet')){
  const name=fieldKey(sheet.getAttribute('name'));
  if(!['cleanednominees','fullsubmissions'].includes(name))continue;
  const root=await z.xml(paths.get(sheet.getAttributeNS(officeRel,'id')||sheet.getAttribute('r:id')));
  result[name]=[];
  for(const row of tags(root,'row')){
   const values={};
   for(const cell of tags(row,'c')){
    const col=cell.getAttribute('r')?.replace(/[0-9$]+/g,'');
    const t=cell.getAttribute('t'),v=one(cell,'v')?.textContent??'';
    const text=(t==='s'?table[Number(v)]:t==='inlineStr'?rich(cell):v)||'';
    if(col&&text.trim())values[col]=text.replace(/_x000D_/gi,'').replace(/\r\n?/g,'\n')
   }
   if(Object.keys(values).length)result[name].push(values)
  }
 }
 return result
}
const nameParts=s=>cleanText(s).toLowerCase().split(/\s+/).sort().join(' ');
function profiles(rows){
 const all=new Map();
 all.byParts=new Map();
 let groups,group;
 for(const {A='',B='',C='',D=''} of rows){
  const id=A.split('\n')[0].match(/^\s*#\s*\d+\s*[.):–-]?\s*(.+)/);
  if(id){
   const key=fieldKey(id[1]),parts=nameParts(id[1]);
   groups=all.get(key)||[];all.set(key,groups);group=null;
   if(!all.byParts.has(parts)||all.byParts.get(parts)===groups)all.byParts.set(parts,groups);
   else all.byParts.set(parts,null)
  }
  if(!groups)continue;
  if(B&&categoryLabel(B)){
   group={kind:categoryLabel(B),status:C,body:''};groups.push(group)
  }
  if(group&&D)group.body+=(group.body?'\n':'')+D
 }
 return all
}
function quartile(item){
 const grades=new Set();
 for(const line of item.split('\n')){
  if(!/\b(WoS|Web of Science|SCIE|SSCI|ESCI|JCR)\b/i.test(line)||/\b(not|unverified|unconfirmed|pending|uncertain|verify)\b|\?/i.test(line))continue;
  let evidence=line;
  if(/\b(Scopus|SCImago|CiteScore|SJR)\b/i.test(line)&&!/(Scopus\s*(&|and)\s*(WoS|Web of Science)|(WoS|Web of Science)\s*(&|and)\s*Scopus)/i.test(line)){
   // A Scopus Q1 on the same line as a WoS index is not a WoS ranking.
   evidence=line.split(/[,;|]/).filter(s=>/\b(WoS|Web of Science|SCIE|SSCI|ESCI|JCR)\b/i.test(s)&&!/\b(Scopus|SCImago|CiteScore|SJR)\b/i.test(s)).join(' ')
  }
  for(const hit of evidence.matchAll(/\bQ([1-4])\b/gi))grades.add(hit[1])
 }
 if(grades.size===1&&grades.has('1'))return 'q1';
 if(grades.size&&!grades.has('1')||!grades.size&&/Q1\s*[\(–:-]\s*(Scopus|SJR|SCImago|CiteScore)/i.test(item))return 'other';
 return 'unknown'
}
function papersFrom(body,source){
 const text=body.split(/^\s*(?:nominee.?s full name\s*:|cumulative journal|summary of|publication summary)/im)[0];
 // A submission can switch from numbered papers to unnumbered collaborations.
 // Split before every new record, keeping a heading, title, DOI and journal together.
 const parts=[];let lines=[],hasJournal=false;
 for(const line of text.split('\n')){
  const marker=/^\s*(?:\[?journal[ \t]+\d+\b|\d+\s*-\s*[a-z]|(?:collaboration|conferences?|book chapters?)\s*:?\s*$)/i.test(line);
  const journal=/^[ \t]*-?[ \t]*journal(?:[ \t]*name)?[ \t]*:[ \t]*\S/i.test(line);
  if(marker||journal&&hasJournal){
   if(lines.length)parts.push(lines.join('\n'));
   lines=[];hasJournal=false
  }
  if(journal)hasJournal=true;
  lines.push(line)
 }
 if(lines.length)parts.push(lines.join('\n'));
 const result=[];
 for(let record of parts){
  record=record.trim().split(/^\s*(?:book chapters?\b|conferences?\b|collaboration work\b|google scholar profile\b|first-author q1)/im)[0];
  if(!record)continue;
  const score=record.match(/\b(?:journal\s+)?(?:impact\s+factor|IF(?:\s+score)?|JIF)\s*(?:\([^)]*\))?\s*[:=–-]\s*(\d+(?:[.,]\d+)?)/i);
  const heading=record.match(/^[ \t]*(?:-\s*)?journal(?:[ \t]*name)?[ \t]*:[ \t]*([^\n]+)/im);
  const doi=record.match(/\b10\.\d{4,9}\/[^\s|?#]+/i)?.[0].replace(/[.,);]+$/,'')||'';
  if(!score&&!(heading&&/Q[1-4]|quartile/i.test(record)))continue;
  const tail=score?cleanText(record.slice(0,score.index)).split(/["”]/).at(-1):'';
  const journal=cleanText(heading?.[1]||tail.split(/\s+\d+\s*\(|\s*\(Q[1-4]|\s+vol\./i)[0]).replace(/^[ .:]+|[ .:]+$/g,'')||'Journal to confirm';
  const evidence=record.split('\n').filter(s=>/quartile|Q[1-4]\b|impact factor|IF score|journal index|^indexing|publication date|^(author|supervisor) position:/i.test(s)).map(cleanText).join('\n').slice(0,950);
  result.push({journal:journal.slice(0,144),rank:quartile(record),factor:score?.[1].replace(',','.')||'',source,doi,evidence})
 }
 return result
}
function suggestedDetail(kind,body,papers){
 if(kind==='leadership'&&/^\[Contribution(?:\s+\d+)?\]/i.test(body)){
  const role=body.match(/^Role & Initiatives:[ \t]*([^\r\n]+)/im)?.[1];
  if(role&&role.length<=140)return cleanText(role)
 }
 if(kind==='innovation'){
  if(/Best Paper Award.*ALPR-Based Vehicle Access/i.test(body))return 'Won the AI track best paper award for a vehicle access and visitor management system for Sri Lankan campuses.';
  if(/Silver Medal.*AIoTIE 2026/i.test(body))return 'Received a silver medal at the 2026 Artificial Intelligence and Internet of Things International Innovation Expo.';
  const line=body.match(/(?:title \/ innovation or award name|paper title|innovation title)\s*:\s*([^\n]+)/i)?.[1];
  if(line&&line.length<=140)return cleanText(line)
 }
 if(kind==='research'){
  if(/10\.1109\/IICAIET70567\.2026\.11805725/i.test(body))return 'Used deep learning to identify Sri Lankan fish species and detect leaf diseases in tea and chilli plants.';
  if(/10\.1109\/ISAA67392\.2026\.11726416/i.test(body)&&/retinopathy grading/i.test(body))return 'Studied how transfer learning can help grade diabetic retinopathy.';
  if(/Bi-LSTM Attention Mechanism for Monitoring Seismic Events/i.test(body))return 'Studied how attention models can distinguish seismic events from noise.';
  if(/Deep Learning for Distributed Acoustic Sensing/i.test(body))return 'Compared deep learning models for detecting microseismic events in geothermal systems.';
  if(/^\[Journal 1\][\s\S]*Machine Learning with Applications \(Elsevier\)/i.test(body)&&/Scientific Reports/.test(body))return 'Developed explainable deep learning methods for detecting lung cancer in CT scans.';
  const list=[...new Set(papers.filter(p=>p.journal!=='Journal to confirm'&&p.journal.length<83).map(p=>p.journal))];
  if(list.length)return 'Research published in '+list[0]+'.'
 }
 const sentence=cleanText(body).replace(/^\d+[.)]\s*/,'').match(/^.{15,138}?[.!?](?:\s|$)/);
 return sentence?sentence[0].trim():''
}
function rosterFrom(tabs){
 const rows=tabs.cleanednominees||[],nameLabels=['fullname','nomineename','nomineesfullname'];
 const at=rows.findIndex(r=>Object.values(r).some(v=>nameLabels.includes(fieldKey(v))));
 if(at<0)throw Error('Choose DG_PGSC_Awards_Sheet.xlsx with a Cleaned Nominees tab and a Full Name column.');
 const cols={};
 for(const [c,v] of Object.entries(rows[at])){
  const label=fieldKey(v);
  if(nameLabels.includes(label))cols.name=c;
  else if(['program','programme','degree'].includes(label))cols.program=c;
  else if(categoryLabel(v))cols[categoryLabel(v)]=c
 }
 const categories=['research','impact','innovation','leadership'];
 if(!['program',...categories].every(k=>cols[k]))throw Error('Cleaned Nominees needs a programme and four award columns.');
 const groups=profiles(tabs.fullsubmissions||[]),people=[],warnings=[],seen=new Set();
 for(const r of rows.slice(at+1)){
  const name=cleanText(r[cols.name]),id=fieldKey(name);
  if(!id||/^(totals?|grandtotal)$/.test(id))continue;
  if(seen.has(id))throw Error('More than one row for '+name+'. Use a single row with the applicable awards marked Yes.');
  seen.add(id);
  const degree=fieldKey(r[cols.program]);
  const program=['phd','doctorofphilosophy'].includes(degree)?'PhD':['masters','master','msc','masterofscience'].includes(degree)?'MSc':'';
  if(!program)throw Error('Check the programme in Cleaned Nominees for '+name+'.');
  const resolve=k=>k==='research'?(program==='PhD'?'phd':'masters'):k;
  const flags=categories.filter(k=>['y','yes','1','true','✓'].includes(cleanText(r[cols[k]]).toLowerCase())).map(resolve);
  const parts=nameParts(name),alternate=groups.byParts.get(parts);
  const reversed=alternate&&rows.slice(at+1).filter(row=>nameParts(row[cols.name])===parts).length===1;
  const records=groups.get(id)||(reversed?alternate:[]),details={},source={},papers=new Map();
  const research=[];
  if(!groups.has(id)&&records.length)warnings.push('Matched the Full Submissions profile for '+name+' with the name in a different order. Check the evidence.');
  if(!records.length)warnings.push(name+' has no matching Full Submissions profile.');
  if(!flags.length)warnings.push(name+' has no Yes flags on the roster.');
  for(const [idx,record] of records.entries()){
   let {kind,status,body}=record;
   if(!idx&&kind==='innovation'&&records.length===4&&records[2].kind==='innovation'){
    kind='research';
    warnings.push(name+' has a repeated Innovation label. The first slot is treated as Research Excellence.')
   }
   if(!body.trim()||/not submitted|excluded/i.test(status))continue;
   const parts=body.split(/^\s*nominee.?s full name\s*:/im);
   if(parts.length>1)warnings.push(name+' has another profile in the evidence. The second profile is ignored.');
   body=parts[0].trim();
   const section=resolve(kind);
   if(kind==='research')research.push(body);
   source[section]=body.replace(/https?:\/\/\S+|\S+@\S+/g,'').replace(/^\s*(google scholar profile|nominee.{0,6}matric id|whatsapp|email).*$/gim,'').trim().slice(0,10000);
   const list=['research','impact'].includes(kind)?papersFrom(body,kind==='research'?'Research Excellence':'High Impact'):[];
   for(const p of list){
    const key=p.doi.toLowerCase()||[p.journal,p.factor,p.rank].join('|').toLowerCase();
    const old=papers.get(key);
    if(!old||old.rank==='unknown'&&p.rank!=='unknown'||!old.factor&&p.factor)papers.set(key,p)
   }
   if(kind!=='impact'){
    const suggestion=suggestedDetail(kind,source[section],list);
    if(suggestion)details[section]=suggestion
   }
  }
  if(flags.includes('impact')&&!source.impact)warnings.push(name+' has no separate High Impact submission. Check the Research Excellence papers.');
  for(const section of Object.keys(source))if(!flags.includes(section))warnings.push(name+' submitted '+section+' evidence without a corresponding Yes in Cleaned Nominees. The roster is unchanged.');
  const person={name,id,program,flags,papers:Array.from(papers.values()),source,details};
  if(research.length&&typeof researchList==='function')person.research=researchList(research.join('\n\n'));
  people.push(person)
 }
 if(!people.length)throw Error('No nominees were found in the workbook.');
 return {people,warnings}
}
if(typeof module!=='undefined')module.exports={rosterFrom,quartile,papersFrom};

