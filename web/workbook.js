'use strict';
// Reads nominees, awards, evidence and scores from an Excel or CSV file. Nothing is written back to it.
const cleanText=s=>String(s??'').replace(/\s+/g,' ').trim();
const nameParts=s=>unaccented(cleanText(s)).split(/\s+/).sort().join(' ');

async function readSheets(file){
 if(!file?.size)throw Error('This file is empty. Choose a saved workbook.');
 if(/\.csv$/i.test(file.name||''))return [{name:'CSV',rows:csvRows(decoder.decode(await file.arrayBuffer()))}];
 const zip=await readArchive(file).catch(()=>{throw Error('This file could not be read. Save it as an Excel workbook (.xlsx) without a password.')});
 if(!zip.map.has('xl/workbook.xml'))throw Error('Choose an Excel workbook (.xlsx) or a CSV file.');
 const book=await zip.xml('xl/workbook.xml'),rels=await zip.xml('xl/_rels/workbook.xml.rels');
 const paths=new Map(tags(rels,'Relationship').map(rel=>[rel.getAttribute('Id'),resolvePart('xl',rel.getAttribute('Target'))]));
 const rich=el=>tags(el,'t').filter(t=>t.parentNode.localName!=='rPh').map(t=>t.textContent).join('');
 const strings=zip.map.has('xl/sharedStrings.xml')?tags(await zip.xml('xl/sharedStrings.xml'),'si').map(rich):[],sheets=[];
 for(const sheet of tags(book,'sheet')){
  const path=paths.get(sheet.getAttributeNS(officeRel,'id'));
  if(!/\/worksheets\//.test(path||'')||!zip.map.has(path))continue;
  const rows=[];
  for(const row of tags(await zip.xml(path),'row')){
   const cells={};
   for(const cell of tags(row,'c')){
    const column=cell.getAttribute('r')?.replace(/[0-9$]+/g,''),type=cell.getAttribute('t'),value=one(cell,'v')?.textContent??'';
    if(!type&&!value&&one(cell,'f'))sheets.unsaved=true;   // A formula that Excel has not calculated yet
    const text=(type==='s'?strings[Number(value)]:type==='inlineStr'?rich(cell):type==='e'?'':value)||'';
    if(column&&text.trim())cells[column]=text.replace(/_x000D_/gi,'').replace(/\r\n?/g,'\n')
   }
   if(Object.keys(cells).length)rows.push(cells)
  }
  sheets.push({name:sheet.getAttribute('name')||'',rows})
 }
 return sheets
}
function csvFile(rows){
 // A leading apostrophe stops a spreadsheet from running text that looks like a formula.
 const cell=text=>'"'+String(text).replace(/^(?=\s*[=+@-]|[\t\r\n])/,"'").replaceAll('"','""')+'"';
 return new Blob(['\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv'})
}
function csvRows(text,delimiter){
 const rows=[];let row=[],value='',quoted=false;
 text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 const mark=delimiter||((text.split('\n')[0].match(/;/g)||[]).length>(text.split('\n')[0].match(/,/g)||[]).length?';':',');
 for(let i=0;i<=text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'&&text[i+1]==='"'){value+='"';i++}else if(c==='"')quoted=false;else value+=c??'';continue}
  if(c==='"'&&!value){quoted=true;continue}
  if(c!==mark&&c!=='\n'&&c!==undefined){value+=c;continue}
  row.push(value);value='';
  if(c!==mark){rows.push(row);row=[]}
 }
 const letter=i=>(i>25?letter(Math.floor(i/26)-1):'')+String.fromCharCode(65+i%26);
 return rows.map(cells=>Object.fromEntries(cells.map((text,i)=>[letter(i),text]).filter(([,text])=>text.trim()))).filter(cells=>Object.keys(cells).length)
}

// Comparing award names. "High Impact Paper" and "High Impact Research Paper Award" mean the same award.
const minorWords=new Set(['award','prize','category','the','of','and','for','in','a','an','best','to']);
const wordsOf=text=>new Set(unaccented(text).split(/[^\p{L}\p{N}\p{M}]+/u).filter(w=>w&&!minorWords.has(w.replace(/s$/,''))).map(w=>w.length>3?w.replace(/s$/,''):w));
function likeness(a,b){
 if(plainKey(a)&&plainKey(a)===plainKey(b))return 1;
 const x=wordsOf(a),y=wordsOf(b),same=[...x].filter(word=>y.has(word)).length;
 return same?same/(2*(x.size+y.size-same))+same/(2*Math.min(x.size,y.size)):0
}
// Awards that share a column, such as one column split between Masters and PhD, are matched together.
function awardSources(awards){
 const sources=new Map();
 for(const award of awards){
  const key=sourceKey(award);
  if(!sources.has(key))sources.set(key,{key,title:award.column||award.title||award.label,names:[],awards:[]});
  const source=sources.get(key);
  source.awards.push(award);source.names.push(...[award.column,award.title,award.label].filter(Boolean))
 }
 return [...sources.values()]
}
const closeness=(text,source)=>Math.max(0,...source.names.map(name=>likeness(text,name)));
function closest(text,sources,least=.6){
 const [best]=sources.map(source=>({source,value:closeness(text,source)})).sort((a,b)=>b.value-a.value);
 return best?.value>=least?best.source:null
}

// Finding the nominee table
const columnKinds={
 name:/^(?:full|complete|nominees?|nominees?full|candidates?|candidates?full|students?|students?full|staff|employees?|participants?|recipients?|winners?|persons?|members?|team)?names?$|^nameofthe|^nameof|^(?:nominee|candidate|recipient|participant)s?$/,
 program:/^(?:program|programme|degree|level|levelofstudy|course|study|programmeofstudy|programofstudy|designation|jobtitle|position|role|grade|year)$/,
 organisation:/^(?:department|dept|faculty|school|organi[sz]ation|company|division|unit|institution|institute|university|affiliation|centre|center|office|branch|club|country)$/,
 award:/^(?:awards?|awardnames?|awardtitle|awardcategory|awardcategories|nominatedawards?|nominatedawardcategory|category|categories|awardtype|nominatedfor|nomination)$/,
 detail:/^(?:highlights?|achievements?|keyachievements?|citation|summary|reason|reasonfornomination|justification|description|contributions?|project|projecttitle)$/,
 score:/^(?:jury|judges?|total|average|final|overall|mean)?(?:score|marks?|points?)\d*$/,
 place:/^(?:place|placing|rank|ranking|results?|outcome|standing)$/
};
// A remark may follow, as in "N/A (Excluded)".
const isYes=text=>/^(?:y|yes|true|1|x|✓|✔|☑|✅|nominated)(?:\s*[(,;:–-].*)?$/i.test(cleanText(text));
const isNo=text=>/^(?:n|no|false|0|-|–|—|✗|✘|❌|n\/?a|none|nil)(?:\s*[(,;:–-].*)?$|^(?:not |in)(?:eligible|nominated|applicable)|^(?:excluded|withdrawn)/i.test(cleanText(text));
const otherColumn=/^(?:no|nos|num|number|sn|sno|bil|index|id|row)$|count|total|phone|contact|mobile|whatsapp|mail|matric|staffid|studentid|date|time$|comment|remark|link|url/;
function tableFrom(sheet,at,sources){
 const header=sheet.rows[at],columns={},marks=[],body=sheet.rows.slice(at+1);
 for(const [column,text] of Object.entries(header)){
  const key=plainKey(text),kind=Object.keys(columnKinds).find(kind=>columnKinds[kind].test(key));
  if(kind==='name'){columns.name??=column;continue}
  const values=body.filter(row=>columns.name?row[columns.name]:true).map(row=>row[column]).filter(Boolean),known=!!closest(text,sources);
  // A column named like an award may contain a few other words. They are reported after the import.
  const clear=values.filter(value=>isYes(value)||isNo(value)).length,marked=values.length?known?clear>=values.length*.6:clear===values.length&&values.some(isYes):known;
  if(marked&&!otherColumn.test(key))marks.push({column,title:cleanText(text),known});
  else if(kind)columns[kind]??=column
 }
 return columns.name?{sheet,at,columns,marks,body}:null
}
function findRoster(sheets,sources){
 let best=null;
 for(const sheet of sheets)for(let at=0;at<Math.min(40,sheet.rows.length);at++){
  const table=tableFrom(sheet,at,sources);
  if(!table)continue;
  const people=table.body.filter(row=>cleanText(row[table.columns.name])).length;
  if(!people)continue;
  let value=table.marks.filter(mark=>mark.known).length*8+table.marks.length*4+(table.columns.award?6:0)+Object.keys(table.columns).length+Math.min(people,40)/20;
  if(/clean|nominee|roster|nomination/i.test(sheet.name))value+=6;
  if(/summary|dashboard|criteria|instruction|template|example/i.test(sheet.name))value-=15;
  if(!best||value>best.value)best={...table,value}
 }
 if(!best)throw Error('No nominee table was found. The workbook needs a header row with a Full Name column.');
 return best
}

// Finding submitted evidence. The name stands on every row or only on the first row of a block.
const alike=(a,b)=>!cleanText(a)||!cleanText(b)||cleanText(a)===cleanText(b);
function findEvidence(sheets,roster,known){
 for(const sheet of sheets){
  if(sheet===roster.sheet)continue;
  for(let at=0;at<Math.min(12,sheet.rows.length);at++){
   const cells=Object.entries(sheet.rows[at]).map(([column,text])=>[column,plainKey(text)]),find=(pattern,not)=>cells.find(([,key])=>pattern.test(key)&&!not?.test(key))?.[0];
   const columns={award:find(/award|categor/),detail:find(/evidence|achievement|justification|description|submissiondetail/),
    person:find(/candidate|nominee|fullname|student|staff|^name/,/jury|judge|reviewer|nominatedaward/),status:find(/status/),score:find(/score|marks|points/)};
   if(!columns.award||!columns.detail||!columns.person||new Set([columns.award,columns.detail,columns.person]).size<3)continue;
   const profiles=[];let profile=null,record=null;
   for(const row of sheet.rows.slice(at+1)){
    const first=(row[columns.person]||'').trim().split('\n')[0],numbered=first.match(/^#\s*\d+\s*[.):–-]?\s*(.+)/),name=cleanText(numbered?numbered[1]:first);
    const label=cleanText(row[columns.award]),status=cleanText(row[columns.status]),detail=row[columns.detail]||'',score=row[columns.score];
    if(name&&(numbered||label||known(name))){
     record=null;profile=profiles.find(item=>plainKey(item.name)===plainKey(name));
     if(!profile)profiles.push(profile={name,records:[]})
    }
    if(!profile)continue;
    if(label){
     // With one row for each judge, the award is repeated and the evidence is the same or left out.
     record=profile.records.find(item=>plainKey(item.label)===plainKey(label)&&alike(item.status,status)&&alike(item.body,detail));
     if(!record)profile.records.push(record={label,status,body:'',scores:[]})
    }
    if(!record)continue;
    if(cleanText(detail)!==cleanText(record.body)&&cleanText(detail))record.body+=(record.body?'\n':'')+detail;
    if(score&&Number.isFinite(Number(score)))record.scores.push(Number(score))
   }
   if(profiles.length)return profiles
  }
 }
 return []
}
// When one label is repeated by mistake, use the order of awards that the other submissions follow.
function repairLabels(profiles,warnings){
 const orders=new Map(),labels=profile=>profile.records.map(record=>plainKey(record.label)),repeated=list=>new Set(list).size<list.length;
 for(const profile of profiles){const list=labels(profile);if(!repeated(list))orders.set(list.join(),{count:(orders.get(list.join())?.count||0)+1,profile})}
 const usual=[...orders.values()].sort((a,b)=>b.count-a.count)[0]?.profile;
 if(!usual)return;
 for(const profile of profiles){
  const list=labels(profile);
  if(!repeated(list)||list.length!==usual.records.length)continue;
  profile.records.forEach((record,i)=>{
   const expected=usual.records[i].label;
   if(list.filter(key=>key===list[i]).length>1&&!list.includes(plainKey(expected))){
    warnings.push(profile.name+' has two submissions labelled '+record.label+'. The first is read as '+expected+'.');record.label=expected
   }
  })
 }
}

// Everything the workbook says, before it is matched with the awards of this event
const everyone='Everyone in this list';   // Stands in for the award when a list has names only
function readWorkbook(sheets,awards){
 const sources=awardSources(awards),warnings=[],roster=findRoster(sheets,sources),{columns,marks}=roster,people=new Map();
 const listed=!marks.length&&columns.award,titles=new Map();
 const addTitle=title=>{const key=plainKey(title);if(!titles.has(key))titles.set(key,cleanText(title));return titles.get(key)};
 for(const mark of marks)addTitle(mark.title);
 if(sheets.unsaved)warnings.push('Some formulas in this workbook have no saved result, so details may be missing. Open it in Excel, save it and import it again.');
 if(!marks.length&&!listed)addTitle(everyone);
 for(const row of roster.body){
  const name=cleanText(row[columns.name]),id=plainKey(name);
  if(!id||/^(?:totals?|grandtotal|count|average)$/.test(id))continue;
  if(people.has(id)&&!listed)throw Error(name+' is listed twice in '+roster.sheet.name+'. Use one row for each person.');
  if(!people.has(id))people.set(id,{name,program:programName(row[columns.program]),organisation:cleanText(row[columns.organisation]).slice(0,80),nominations:new Map()});
  const person=people.get(id),detail=cleanText(row[columns.detail]),score=row[columns.score];
  const facts={detail,score:score&&Number.isFinite(Number(score))?Number(score):null,place:cleanText(row[columns.place])};
  if(listed){
   const cell=row[columns.award]||'',parts=closest(cell,sources,.95)?[cell]:cell.split(/[;\n|]|,\s/);
   for(const part of parts.map(cleanText).filter(Boolean))person.nominations.set(addTitle(part),facts)
  }else if(!marks.length)person.nominations.set(addTitle(everyone),facts);
  else for(const mark of marks){
   if(isYes(row[mark.column]))person.nominations.set(addTitle(mark.title),facts);
   else if(row[mark.column]&&!isNo(row[mark.column]))warnings.push(name+' has “'+cleanText(row[mark.column]).slice(0,40)+'” under '+mark.title+'. It is read as No. Use Yes or No.')
  }
 }
 if(!people.size)throw Error('No nominees were found in '+roster.sheet.name+'.');
 const list=[...people.values()],parts=new Set(list.map(person=>nameParts(person.name)));
 const evidence=findEvidence(sheets,roster,name=>people.has(plainKey(name))||parts.has(nameParts(name)));
 repairLabels(evidence,warnings);
 return {sheet:roster.sheet.name,columns:[...titles.values()],people:list,evidence,warnings}
}
// Match each award column with an award in this event. Closest pairs first, one column for each award.
function linkColumns(parsed,awards){
 const sources=awardSources(awards),pairs=[],links=new Map(parsed.columns.map(column=>[column,'']));
 for(const column of parsed.columns)for(const source of sources)pairs.push({column,source,value:closeness(column,source)});
 const used=new Set();
 for(const {column,source,value} of pairs.filter(pair=>pair.value>=.6).sort((a,b)=>b.value-a.value)){
  if(links.get(column)||used.has(source.key))continue;
  links.set(column,source.key);used.add(source.key)
 }
 return links
}
// A first setup for an award that is only known from the workbook
function awardFromColumn(column,parsed){
 if(column===everyone)return makeAward({title:'New award',column});
 const title=/award|prize|medal|honou?r|recognition|commendation/i.test(column)?column:column+' Award',label=column.replace(/\s*\b(?:awards?|prize)\b\s*/ig,' ').trim()||column;
 const places=parsed.people.map(person=>person.nominations.get(column)?.place).filter(Boolean).map(placeRank).filter(Boolean);
 return makeAward({title,label:label.length>24?label.slice(0,23).trim()+'…':label,column,select:places.length<2?'single':new Set(places).size>1?'places':'several'})
}
function placeRank(text){
 const key=plainKey(text),number=key.match(/^(?:no|rank|place)?(\d{1,2})(?:st|nd|rd|th)?(?:place|prize)?$/)?.[1];
 if(number)return Number(number);
 return {first:1,firstplace:1,winner:1,won:1,gold:1,champion:1,recipient:1,selected:1,second:2,secondplace:2,silver:2,runnerup:2,firstrunnerup:2,third:3,thirdplace:3,bronze:3,secondrunnerup:3}[key]||0
}

// Journal papers inside submitted evidence
function quartile(record){
 const text=String(record||'').replace(/[\u200b-\u200d]/g,'').replace(/\bWeb\s+of\s+Science\b/gi,'WoS');
 const indexed=/\b(?:WoS|JCR|SCIE|ESCI|SSCI|AHCI|SCI[- ]?Expanded|Science Citation Index(?: Expanded)?|Emerging Sources Citation Index|Social Sciences Citation Index|Arts (?:and|&) Humanities Citation Index)\b/i;
 const doubt=/\b(?:not|no|non|unverified|unconfirmed|unknown|pending|uncertain|verify|unindexed|excluded|not yet)\b|\?/i,other=/\b(?:Scopus|SCImago|SJR|CiteScore)\b/i;
 const lines=text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean),mentions=lines.filter(line=>indexed.test(line));
 if(!mentions.length)return other.test(text)?'other':'unknown';
 if(mentions.some(line=>doubt.test(line.replace(/(?:quartile|Q[1-4])\s*(?:is |: )?(?:unknown|pending|unconfirmed|unverified)/gi,''))))return 'unknown';
 // A Scopus ranking on the same line does not prove a Web of Science quartile.
 const facts=mentions.flatMap(line=>{
  const joined=line.replace(/WoS\s*(?:and|&|\/)\s*Scopus|Scopus\s*(?:and|&|\/)\s*WoS/gi,'WoS');
  return other.test(joined)?joined.split(/[,;|]/).filter(part=>indexed.test(part)&&!other.test(part)):[joined]
 });
 const stated=lines.filter(line=>/^[\s•-]*(?:journal\s+)?quartile\s*:/i.test(line)&&!other.test(line)&&!doubt.test(line));
 const all=facts.concat(stated).join(' ').replace(/\bQ1\s*(?:is |: )?(?:unknown|pending|unconfirmed|unverified)\b/gi,'');
 return /\bQ1\b/i.test(all)&&!/\bQ[234]\b/i.test(all)?'q1':'wos'
}
function papersFrom(body,source){
 const text=body.split(/^\s*(?:nominee.?s full name\s*:|cumulative journal|summary of|publication summary)/im)[0];
 // Start a new record at every journal heading, so a title, DOI and factor stay together.
 const parts=[];let lines=[],hasJournal=false;
 for(const line of text.split('\n')){
  const marker=/^\s*(?:\[?journal[ \t]+\d+\b|\d+\s*-\s*[a-z]|(?:collaboration|conferences?|book chapters?)\s*:?\s*$)/i.test(line);
  const journal=/^[ \t]*-?[ \t]*journal(?:[ \t]*name)?[ \t]*:[ \t]*\S/i.test(line);
  if(marker||journal&&hasJournal){if(lines.length)parts.push(lines.join('\n'));lines=[];hasJournal=false}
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
  const titleOnly=record.match(/^\s*(?:\[Journal\s+\d+\]\s*)?([^\n:]+?)\s*\n+\s*(?:Journal\s+)?(?:Impact Factor|IF score|JIF)\s*:/i);
  const journal=cleanText(heading?.[1]||titleOnly?.[1]||tail.split(/\s+\d+\s*\(|\s*\(Q[1-4]|\s+vol\./i)[0]).replace(/^[ .:]+|[ .:]+$/g,'')||'Journal to confirm';
  const evidence=record.split('\n').filter(line=>/quartile|Q[1-4]\b|impact factor|IF score|indexing|journal index|publication date|web of science|\bwos\b|\b(?:SCIE|SSCI|ESCI)\b|^(?:author|supervisor) position:/i.test(line)).map(cleanText).join('\n').slice(0,950);
  result.push({journal:journal.slice(0,144),rank:quartile(record),factor:score?.[1].replace(',','.')||'',source,doi,evidence})
 }
 return result
}
// One short line for the winner slide. The operator can replace it.
function suggestHint(body,papers,award){
 const short=text=>text&&text.length<=140?text:'';
 const role=/^\s*\[Contribution/i.test(body)&&body.match(/^Role & Initiatives:[ \t]*([^\r\n]+)/im)?.[1];
 if(short(role))return cleanText(role);
 const named=!award.pages&&body.match(/^[ \t]*(?:title \/ innovation or award name|innovation title|project title|award name|paper title|title)[ \t]*:[ \t]*([^\r\n]+)/im)?.[1];
 if(named&&short(workLine(named)))return workLine(named);
 const journal=papers.find(paper=>paper.journal!=='Journal to confirm'&&paper.journal.length<83)?.journal;
 if(journal)return 'Research published in '+journal+'.';
 const sentence=cleanText(body).replace(/^\d+[.)]\s*/,'').match(/^.{15,138}?[.!?](?:\s|$)/)?.[0].trim()||'';
 return /^\[|\bDOI\b|https?:/i.test(sentence)?'':sentence
}

// Turn the parsed workbook into nominees for the given awards. Links say which column feeds which awards.
function peopleFrom(parsed,links,awards){
 const sources=new Map(awardSources(awards).map(source=>[source.key,source])),list=[...sources.values()],warnings=[...parsed.warnings];
 const paperAward=awards.find(award=>award.select==='papers'),places=new Map(),scored=new Set();
 const exact=new Map(),loose=new Map(),used=new Set();
 for(const profile of parsed.evidence){
  exact.set(plainKey(profile.name),profile);
  const parts=nameParts(profile.name);loose.set(parts,loose.has(parts)?null:profile)
 }
 const people=parsed.people.map(row=>{
  const person={id:plainKey(row.name),name:row.name.slice(0,80),program:row.program,organisation:row.organisation,photo:'',flags:[],removed:[],papers:[],papersEdited:false,manual:false,entries:{}};
  const own=source=>source.awards.filter(award=>accepts(award,person.program)),entry=award=>person.entries[award.id]??={};
  for(const [column,facts] of row.nominations){
   const source=sources.get(links.get(column));
   if(!source)continue;
   const fits=own(source);
   if(!fits.length)warnings.push(person.name+' is nominated for '+column+', but no award there accepts '+(person.program||'a blank programme')+'.');
   for(const award of fits){
    if(!person.flags.includes(award.id))person.flags.push(award.id);
    if(facts.detail)entry(award).hint=facts.detail.slice(0,240);
    if(facts.score!=null){entry(award).score=facts.score;scored.add(award.id)}
    const rank=placeRank(facts.place);
    if(rank){if(!places.has(award.id))places.set(award.id,[]);places.get(award.id).push({id:person.id,rank})}
   }
  }
  if(!person.flags.length)warnings.push(person.name+' has no nomination in this workbook.');
  const parts=nameParts(person.name),swapped=parsed.people.filter(other=>nameParts(other.name)===parts).length===1&&loose.get(parts);
  const profile=exact.get(person.id)||swapped;
  if(parsed.evidence.length&&!profile)warnings.push(person.name+' has no submission in the evidence sheet.');
  if(profile)used.add(profile);
  if(profile&&!exact.has(person.id))warnings.push('Matched the submission of '+profile.name+' with '+person.name+'. Check the evidence.');
  const papers=new Map(),found=new Map();
  for(const record of profile?.records||[]){
   if(/not submitted|excluded|withdrawn|n\/a/i.test(record.status))continue;
   const source=closest(record.label,list);
   if(!source)continue;
   const fits=own(source),pieces=record.body.split(/^\s*nominee.?s full name\s*:/im),body=pieces[0].trim();
   if(pieces.length>1)warnings.push(person.name+' has another profile in the evidence. The second profile is ignored.');
   if(body&&!source.awards.some(award=>person.flags.includes(award.id)))warnings.push(person.name+' submitted '+source.title+' evidence without a nomination for it.');
   const clean=body.replace(/https?:\/\/\S+|\S+@\S+/g,'').replace(/^\s*(google scholar profile|nominee.{0,6}matric id|whatsapp|email).*$/gim,'').trim().slice(0,10000);
   const journals=body&&paperAward&&source.awards.some(award=>award.pages||award.select==='papers')?papersFrom(body,source.title):[];
   for(const paper of journals){
    const key=paper.doi.toLowerCase()||[paper.journal,paper.factor,paper.rank].join('|').toLowerCase(),old=papers.get(key);
    const better=old&&(Number(eligiblePaper(paper,paperAward))-Number(eligiblePaper(old,paperAward))||paperPriority(paper)-paperPriority(old)||Number(!old.factor&&!!paper.factor));
    if(!old||better>0)papers.set(key,paper)
   }
   for(const award of fits){
    const mine=entry(award);
    if(record.scores.length){mine.score=Math.round(record.scores.reduce((a,b)=>a+b,0)/record.scores.length*100)/100;scored.add(award.id)}
    if(!body)continue;
    mine.source=mine.source?mine.source+'\n\n'+clean:clean;
    if(award.select!=='papers'&&!mine.hint)mine.hint=suggestHint(clean,journals,award);
    if(award.pages)found.set(award.id,(found.get(award.id)||'')+'\n\n'+body)
   }
  }
  for(const [id,body] of found)person.entries[id].found=listFrom(body);
  person.papers=[...papers.values()];
  if(paperAward&&person.flags.includes(paperAward.id)&&!person.papers.length)warnings.push(person.name+' has no journal papers with an impact factor. Add them under Papers.');
  return person
 });
 for(const profile of parsed.evidence)if(!used.has(profile)&&profile.records.some(record=>cleanText(record.body)))warnings.push(profile.name+' has a submission but is not in the nominee list. Check the spelling of the name.');
 const picks={};
 for(const [id,rows] of places)picks[id]=rows.sort((a,b)=>a.rank-b.rank).map(row=>row.id);
 return {people,warnings,picks,scored:[...scored]}
}

// An empty workbook with one Yes/No column for each award of this event
function blankWorkbook(awards){
 const head=['Full Name','Programme','Department',...awardSources(awards).map(source=>source.title)],second=['Candidate','Award category','Submission status','Evidence and achievements','Jury name','Jury score','Jury remarks'];
 return workbookTemplate([
  {name:'Nominees',cells:head,widths:head.map((_,i)=>[30,14,28][i]||18),nominations:head.length>3},
  {name:'Submissions',cells:second,widths:[30,34,18,70,20,12,34]}
 ])
}
function workbookTemplate(sheets){
 const letter=i=>(i>25?letter(Math.floor(i/26)-1):'')+String.fromCharCode(65+i%26),numbers=sheets.map((_,i)=>i+1);
 const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main',xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',files=new Map();
 const row=cells=>'<row r="1" ht="32" customHeight="1">'+cells.map((text,i)=>'<c r="'+letter(i)+'1" s="1" t="inlineStr"><is><t>'+escapeText(text)+'</t></is></c>').join('')+'</row>';
 const sheet=(cells,widths,extra='')=>xml+'<worksheet xmlns="'+main+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+
  widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" style="2" customWidth="1"/>').join('')+'</cols><sheetData>'+row(cells)+'</sheetData>'+extra+'</worksheet>';
 const yesNo=last=>'<dataValidations count="1"><dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="D2:'+last+'400"><formula1>"Yes,No"</formula1></dataValidation></dataValidations>';
 files.set('[Content_Types].xml',xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+xlsxType+'.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+numbers.map(n=>'<Override PartName="/xl/worksheets/sheet'+n+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>');
 files.set('_rels/.rels',xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+officeRel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>');
 files.set('xl/workbook.xml',xml+'<workbook xmlns="'+main+'" xmlns:r="'+officeRel+'"><sheets>'+numbers.map(n=>'<sheet name="'+escapeAttr(sheets[n-1].name)+'" sheetId="'+n+'" r:id="rId'+n+'"/>').join('')+'</sheets></workbook>');
 files.set('xl/_rels/workbook.xml.rels',xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+numbers.map(n=>'<Relationship Id="rId'+n+'" Type="'+officeRel+'/worksheet" Target="worksheets/sheet'+n+'.xml"/>').join('')+'<Relationship Id="rId'+(sheets.length+1)+'" Type="'+officeRel+'/styles" Target="styles.xml"/></Relationships>');
 files.set('xl/styles.xml',xml+'<styleSheet xmlns="'+main+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0A2B44"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>');
 sheets.forEach(({cells,widths,nominations},i)=>{
  const extra=nominations?yesNo(letter(cells.length-1)):'';
  files.set('xl/worksheets/sheet'+(i+1)+'.xml',sheet(cells,widths,extra))
 });
 return makeZIP(files,{type:xlsxType})
}
