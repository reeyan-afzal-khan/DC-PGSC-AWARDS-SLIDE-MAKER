'use strict';
// Colours, background, logo and portraits. One set of artwork is recoloured for every style.
const colourStyles={
 navy:{name:'Navy and gold',base:'#0b3654',accent:'#ffd470'},
 burgundy:{name:'Burgundy and gold',base:'#4a1020',accent:'#ffd470'},
 emerald:{name:'Emerald and gold',base:'#07402f',accent:'#ffd470'},
 purple:{name:'Purple and gold',base:'#33195c',accent:'#ffd470'},
 charcoal:{name:'Charcoal and gold',base:'#26282c',accent:'#ffd470'},
 silver:{name:'Midnight and silver',base:'#141b2e',accent:'#d5dde6'},
 custom:{name:'Own colours'}
};
const headingFonts=['Baskerville Old Face','Georgia','Garamond','Cambria','Palatino Linotype','Times New Roman','Segoe UI','Arial'];
const textFonts=['Arial','Calibri','Segoe UI','Tahoma','Trebuchet MS','Verdana','Cambria','Georgia'];
// A text in a missing font is as wide as in the font that takes its place.
const isInstalled=name=>['serif','monospace'].some(other=>widthIn('"'+name+'",'+other)!==widthIn(other));
function widthIn(family){ruler.font='60px '+family;ruler.letterSpacing='0px';return ruler.measureText('Award 2027 & gyWQ').width}

const channels=colour=>[1,3,5].map(i=>parseInt(colour.slice(i,i+2),16));
const colourOf=rgb=>'#'+rgb.map(v=>Math.round(Math.min(255,Math.max(0,v))).toString(16).padStart(2,'0')).join('');
const blend=(from,to,k)=>{const end=channels(to);return colourOf(channels(from).map((v,i)=>v+(end[i]-v)*k))};
const brightness=([r,g,b])=>r*.2126+g*.7152+b*.0722;
const canvasOf=(w,h,draw)=>{
 const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));
 draw(c.getContext('2d'),c.width,c.height);return c
};
async function loadImage(url){const image=new Image();image.src=url;await image.decode();return image}

function paletteFor(look){
 let {base,accent}=look.style==='custom'?look:colourStyles[look.style];
 // The lettering is light, so a light background colour is darkened until it can be read.
 const light=brightness(channels(base));
 if(light>75)base=blend(base,'#000000',1-75/light);
 const gold=accent===colourStyles.navy.accent,navy=look.style==='navy',white='#ffffff',black='#000000';
 // The standard small lettering has three light shades. An own colour is the same everywhere.
 const [soft,warm,title]=look.text===lookDefaults.text?['#fff9ed','#fff7e4','#f3f7fc']:[look.text,look.text,look.text];
 return {base,accent,gold,navy,
  shades:gold?['#fff9cf','#ffe39b','#df9c40']:[blend(accent,white,.7),blend(accent,white,.25),blend(accent,black,.14)],
  stops:gold?[[0,'#dba850'],[21,'#fff2c0'],[37,'#ffeab0'],[55,'#f7d385'],[70,'#d4a050'],[90,'#ffe6a9'],[100,'#fff0c0']]:
   [[0,blend(accent,black,.16)],[21,blend(accent,white,.6)],[37,blend(accent,white,.4)],[55,accent],[70,blend(accent,black,.18)],[90,blend(accent,white,.35)],[100,blend(accent,white,.6)]],
  second:navy?'#b9dbf1':blend(base,white,.78),host:gold?'#f5d28d':blend(accent,white,.3),pale:gold?'#ffe1a1':blend(accent,white,.4),
  edge:gold?'#eac885':accent,shadow:navy?'#020d1b':blend(base,black,.72),
  soft,warm,title,places:['',look.first,look.second,look.third]}
}
let palette=paletteFor(lookDefaults);

// Cool tones follow the base colour. Warm tones stay gold or take the accent colour.
const skyBrightness=41;
function recolour(image){
 return canvasOf(image.width,image.height,(c,w,h)=>{
  c.drawImage(image,0,0);
  const data=c.getImageData(0,0,w,h),px=data.data,base=channels(palette.base),accent=channels(palette.accent),accentLight=brightness(accent);
  for(let i=0;i<px.length;i+=4){
   if(!px[i+3])continue;
   const light=px[i]*.2126+px[i+1]*.7152+px[i+2]*.0722,k=light/skyBrightness;
   const lift=1+(Math.min(3,Math.max(1,k))-1)*.75,white=Math.max(0,(light-skyBrightness)/(255-skyBrightness));
   const heat=Math.min(1,Math.max(0,(px[i]-px[i+2])/38)),glow=Math.min(.7,Math.max(0,(light-60)/120));
   for(let j=0;j<3;j++){
    const cool=k<=1?base[j]*k:Math.min(255,base[j]*lift)*(1-white)+255*white;
    const warm=light<=accentLight?accent[j]*light/accentLight:accent[j]+(255-accent[j])*(light-accentLight)/Math.max(1,255-accentLight);
    px[i+j]=(cool+(warm-cool)*glow)*(1-heat)+(palette.gold?px[i+j]:warm)*heat
   }
  }
  c.putImageData(data,0,0)
 })
}

const kitFiles=readArchive(new Blob([decode64(themeKit)]));
const pictureFrom=async(bytes,type)=>{
 const url=URL.createObjectURL(new Blob([bytes],{type}));
 try{return await loadImage(url)}finally{URL.revokeObjectURL(url)}
};
const kitImage=async(name,type)=>pictureFrom(await (await kitFiles).bytes(name),type);
const canvasBytes=(canvas,type,quality)=>new Promise((done,fail)=>canvas.toBlob(async blob=>
 blob?done(new Uint8Array(await blob.arrayBuffer())):fail(Error('The browser could not save the artwork. Try again.')),type,quality));
// Draw a picture or video so that it fills the area without stretching.
function cover(c,image,w,h){
 const iw=image.videoWidth||image.naturalWidth||image.width,ih=image.videoHeight||image.naturalHeight||image.height,k=Math.max(w/iw,h/ih);
 c.drawImage(image,(w-iw*k)/2,(h-ih*k)/2,iw*k,ih*k)
}

// Everything the slides draw that is not text or a portrait.
const artwork={sky:null,ribbons:null,ring:null,litRing:null,glint:null,logo:null,files:{}};
// A glint is a star of light on a gold ring. Its size, and its distance from the centre, as a share of the ring picture.
const glintSize=200/720,glintOrbit=276.1/720,litGlints=[311.7,153.7];   // Where a nominee's ring carries its two, in degrees
let artworkRun=0;
async function prepareArtwork(){
 const run=++artworkRun,look=model.look;
 palette=paletteFor(look);
 const kit=await kitFiles,original=palette.navy;
 const [sky,ribbons,ring,glint]=await Promise.all([kitImage('sky.jpg','image/jpeg'),kitImage('ribbons.jpg','image/jpeg'),kitImage('ring.png','image/png'),kitImage('glint.png','image/png')]);
 const dye=image=>original?image:recolour(image),next={sky:dye(sky),ribbons:dye(ribbons),ring:dye(ring),glint:dye(glint),logo:null,files:{}};
 // A nominee's ring carries its two glints along as it turns. On a winner's ring they move by themselves.
 next.litRing=canvasOf(ring.width,ring.height,(c,w)=>{
  c.drawImage(next.ring,0,0);
  for(const degrees of litGlints){
   const angle=degrees*Math.PI/180,side=w*glintSize;
   c.drawImage(next.glint,w*(.5+glintOrbit*Math.sin(angle))-side/2,w*(.5-glintOrbit*Math.cos(angle))-side/2,side,side)
  }
 });
 if(look.background){
  const picture=await loadImage(look.background);
  next.sky=next.ribbons=canvasOf(1920,1080,(c,w,h)=>{cover(c,picture,w,h);c.globalAlpha=look.shade/100;c.fillStyle=palette.shadow;c.fillRect(0,0,w,h)})
 }
 if(look.logo)next.logo=dressLogo(look.logo==='sample'?await kitImage('dc-logo-light.png','image/png'):await loadImage(look.logo),look.logoStyle);
 for(const back of ['sky','ribbons'])next.files[back]=original&&!look.background?await kit.bytes(back+'.jpg'):await canvasBytes(next[back],'image/jpeg',.93);
 for(const name of ['ring','glint'])next.files[name]=original?await kit.bytes(name+'.png'):await canvasBytes(next[name],'image/png');
 next.files.litRing=await canvasBytes(next.litRing,'image/png');
 next.files.logo=next.logo&&await canvasBytes(next.logo,'image/png');
 next.files.note=await canvasBytes(noteIcon(),'image/png');
 // These two are drawn much smaller than they are. A browser scales a picture down cleanly, but not a canvas.
 for(const name of ['litRing','logo'])if(next[name])next[name]=await pictureFrom(next.files[name],'image/png');
 if(run!==artworkRun)return false;   // A newer choice is already on its way
 Object.assign(artwork,next);letterCache.clear();return true
}
// Marks the music beside an exported slide. The audience never sees it.
const noteIcon=()=>canvasOf(96,96,(c,w,h)=>{
 c.fillStyle=palette.base;c.beginPath();c.arc(w/2,h/2,w/2-2,0,2*Math.PI);c.fill();c.strokeStyle=c.fillStyle=palette.edge;c.lineWidth=4;c.stroke();
 c.font='58px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('♪',w/2,h/2+4)
});
function dressLogo(image,style){
 const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height,k=Math.min(1,960/iw,520/ih),w=iw*k,h=ih*k;
 if(style==='panel'){
  const gap=Math.round(Math.min(w,h)*.12);
  return canvasOf(w+gap*2,h+gap*2,(c,cw,ch)=>{c.fillStyle='#fff';c.beginPath();c.roundRect(0,0,cw,ch,gap*.8);c.fill();c.drawImage(image,gap,gap,w,h)})
 }
 return canvasOf(w,h,(c,cw,ch)=>{
  c.drawImage(image,0,0,cw,ch);
  if(style==='white'){c.globalCompositeOperation='source-in';c.fillStyle='#fff';c.fillRect(0,0,cw,ch)}
 })
}
// A logo on a solid background needs a panel. A dark one is easier to read in white.
function suggestLogoStyle(image){
 const small=canvasOf(64,64,c=>c.drawImage(image,0,0,64,64)).getContext('2d').getImageData(0,0,64,64).data;
 if([0,63,64*63,64*64-1].every(i=>small[i*4+3]>240))return 'panel';
 let sum=0,count=0;
 for(let i=0;i<small.length;i+=4)if(small[i+3]>128){sum+=brightness([small[i],small[i+1],small[i+2]]);count++}
 return count&&sum/count<95?'white':'original'
}

// Portraits. A nominee without a photo gets their initials in the event colours.
const photos=new Map(),letterCache=new Map();
function initials(name){
 const parts=name.trim().split(/\s+/);
 return (parts.length>3?[parts[0],parts[1],parts.at(-1)]:parts).map(part=>Array.from(part)[0]||'').join('').toUpperCase()
}
function letterPhoto(name){
 const letters=initials(name)||'?';
 if(!letterCache.has(letters))letterCache.set(letters,canvasOf(560,560,(c,w,h)=>{
  const shade=c.createRadialGradient(w*.43,h*.36,0,w*.44,h*.4,w*.77);
  shade.addColorStop(0,blend(palette.base,'#ffffff',.14));shade.addColorStop(.7,blend(palette.base,'#000000',.22));shade.addColorStop(1,blend(palette.base,'#000000',.5));
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  c.font='152px '+headingFamily();c.fillStyle=palette.shades[1];c.textAlign='center';c.textBaseline='middle';c.fillText(letters,w/2,h/2+7,w*.82)
 }).toDataURL('image/jpeg',.9));
 return letterCache.get(letters)
}
const photoOf=person=>person.photo||letterPhoto(person.name);
async function cachePhoto(person){
 const url=photoOf(person),cached=photos.get(person.id);
 if(cached?.src===url)return cached;
 const image=await loadImage(url);photos.set(person.id,image);return image
}
const cachePhotos=()=>Promise.all(model.people.map(cachePhoto));
// Square crop. The default keeps the face near the top, where it sits in most portraits.
function cropPhoto(image,{zoom=1,across=.5,down=.28}={}){
 const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height,side=Math.min(w,h)/zoom;
 return canvasOf(660,660,c=>{
  c.fillStyle='#f7f7f7';c.fillRect(0,0,660,660);c.imageSmoothingQuality='high';
  c.drawImage(image,(w-side)*across,(h-side)*down,side,side,0,0,660,660)
 }).toDataURL('image/jpeg',.92)
}
async function readPicture(file){
 const url=URL.createObjectURL(file);
 try{return await loadImage(url)}
 catch{throw Error(file.name+' is not a picture this browser can read. Use a JPG or PNG file.')}
 finally{URL.revokeObjectURL(url)}
}
