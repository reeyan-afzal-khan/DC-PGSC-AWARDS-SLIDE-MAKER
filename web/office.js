'use strict';
// Reads and writes Office files in the browser: a small ZIP reader, a ZIP writer and XML helpers.
let incomplete=false;   // This file loads first, so it notices when a later one does not arrive
addEventListener('error',e=>{if(e.target.src)incomplete=true},true);
const pptxType='application/vnd.openxmlformats-officedocument.presentationml.presentation';
const xlsxType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function parseXml(s){
 if(/<!DOCTYPE/i.test(s))throw Error('This XML file uses an unsupported document type.');
 const doc=new DOMParser().parseFromString(s,'application/xml');
 if(doc.querySelector('parsererror'))throw Error('This Office file contains unreadable XML. Save a new copy and try again.');
 return doc
}
function encodeXml(doc){return '<?xml version="1.0" encoding="UTF-8"?>\n'+new XMLSerializer().serializeToString(doc.documentElement)}
function tags(root,name){return Array.from(root.getElementsByTagNameNS('*',name))}
function one(root,name){return root.getElementsByTagNameNS('*',name)[0]}
function decode64(s){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s);
 const raw=atob(s),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return bytes
}
const officeRel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
function resolvePart(folder,ref){
 const stack=ref.startsWith('/')?[]:folder.split('/').filter(Boolean);
 for(const token of ref.split('/')){
  if(token==='..')stack.pop();else if(token&&token!=='.')stack.push(token)
 }
 return stack.join('/')
}
const encoder=new TextEncoder(),decoder=new TextDecoder();
const table=Uint32Array.from({length:256},(_,n)=>{for(let i=8;i;i--)n=n&1?0xedb88320^(n>>>1):n>>>1;return n});
function crc32(bytes){let c=0xffffffff;for(let i=0;i<bytes.length;i++)c=table[(bytes[i]^c)&255]^(c>>>8);return (c^0xffffffff)>>>0}
const put16=(a,i,v)=>{a[i]=v;a[i+1]=v>>>8},put32=(a,i,v)=>{put16(a,i,v);put16(a,i+2,v>>>16)};
const u16=(a,i)=>a[i]+256*a[i+1],u32=(a,i)=>u16(a,i)+65536*u16(a,i+2);
async function readArchive(file){
 const bad=()=>{throw Error('Choose an unencrypted .xlsx or .pptx file saved by Excel or PowerPoint.')};
 if(file.size<22||file.size>0xffffffff)bad();
 const tail=new Uint8Array(await file.slice(-65557).arrayBuffer());
 let p=tail.length-22;
 while(p>=0&&u32(tail,p)!==0x06054b50)p--;
 if(p<0)bad();
 const offset=u32(tail,p+16),count=u16(tail,p+10),size=u32(tail,p+12);
 if(size>4000000||size+offset>file.size||count>5000)bad();
 const cd=new Uint8Array(await file.slice(offset,offset+size).arrayBuffer()),list=[],map=new Map();
 for(let i=0,at=0;i<count;i++){
  if(u32(cd,at)!==0x02014b50)bad();
  const len=u16(cd,at+28),end=at+46+len+u16(cd,at+30)+u16(cd,at+32);
  if(end>cd.length)bad();
  const key=decoder.decode(cd.subarray(at+46,at+46+len)),start=u32(cd,at+42);
  if(start>=offset||map.has(key)||key.includes('..')||key.toLowerCase().includes('vbaproject.bin'))bad();
  const entry={key,start,central:cd.slice(at,end),crc:u32(cd,at+16)};
  list.push(entry);map.set(key,entry);at=end;
 }

 list.sort((a,b)=>a.start-b.start);
 list.forEach((e,i)=>{e.end=list[i+1]?.start??offset;if(e.end<=e.start)bad()});
 async function bytes(key,limit=32000000){
  const part=map.get(key);
  if(!part)throw Error('The selected file is missing '+key+'.');
  const header=new Uint8Array(await file.slice(part.start,part.start+30).arrayBuffer());
  if(u32(header,0)!==0x04034b50||(u16(header,6)&1))bad();
  const at=part.start+30+u16(header,26)+u16(header,28),len=u32(part.central,20),rawLen=u32(part.central,24);
  if(len>limit||rawLen>limit||at+len>part.end)bad();
  const blob=file.slice(at,at+len),type=u16(header,8);
  if(type!==0&&type!==8)bad();
  let data;
  if(type===8){
   const reader=blob.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
   data=new Uint8Array(rawLen);let i=0;
   while(true){
    const {done,value}=await reader.read();
    if(done)break;
    if(i+value.length>rawLen){reader.cancel();bad()}
    data.set(value,i);i+=value.length
   }
   if(i!==rawLen)bad();
  }else data=new Uint8Array(await blob.arrayBuffer());
  if(crc32(data)!==part.crc)bad();
  return data
 }
 const text=async k=>decoder.decode(await bytes(k)),xml=async k=>parseXml(await text(k));
 return {list,map,bytes,text,xml,file};
}
function escapeText(s){return s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}
const escapeAttr=s=>escapeText(String(s)).replaceAll('"','&quot;').replace(/\s+/g,' ');
// Unchanged parts of an existing file are copied across without unpacking them.
function makeZIP(files,{file=null,kept=[],type=pptxType}={}){
 const body=[],cd=[];let bytes=0,cdsize=0;
 let start=-1,end=-1;
 const flush=()=>{if(start>=0){body.push(file.slice(start,end));start=-1}};
 for(const e of kept){
  if(files.has(e.key)){flush();continue}
  if(e.start!==end||start<0){flush();start=e.start}
  end=e.end;const record=e.central.slice();put32(record,42,bytes);cd.push(record);
  bytes+=end-e.start;cdsize+=e.central.length;
 }
 flush();
 for(const [key,content] of files){
  const raw=typeof content==='string'?encoder.encode(content):content;
  const label=encoder.encode(key),sum=crc32(raw),head=new Uint8Array(30+label.length);
  put32(head,0,0x04034b50);put16(head,4,20);put16(head,6,2048);put16(head,12,0x5d8f);
  put32(head,14,sum);put32(head,18,raw.length);put32(head,22,raw.length);put16(head,26,label.length);head.set(label,30);
  const c=new Uint8Array(46+label.length);put32(c,0,0x02014b50);put16(c,4,20);
  c.set(head.subarray(4,30),6);put32(c,42,bytes);c.set(label,46);
  body.push(head,raw);bytes+=head.length+raw.length;cd.push(c);cdsize+=c.length;
 }
 if(bytes+cdsize+22>=4294967295)throw Error('The file is larger than 4 GB. Remove a large video and try again.');
 const footer=new Uint8Array(22);put32(footer,0,0x06054b50);put16(footer,8,cd.length);put16(footer,10,cd.length);put32(footer,12,cdsize);put32(footer,16,bytes);
 const out=new Blob([...body,...cd,footer],{type});
 if(out.size!==bytes+cdsize+22)throw Error('Could not assemble the complete file.');
 return out;
}
