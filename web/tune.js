'use strict';
// Everything about the slides that can be adjusted in Settings, apart from wording and style.
// Each value has a standard. Only what differs from it is kept, for the whole event or for one award.
// Sizes are percentages of the standard size, distances are pixels on a slide of 1280 x 720, and times are seconds.
const tuneGroups=(()=>{
 const size=(key,name,low,high,help)=>({key,name,standard:100,low,high,step:1,unit:'%',help});
 const shift=(key,name,low,high,help)=>({key,name,standard:0,low,high,step:1,unit:'px',help});
 const time=(key,name,standard,low,high,step,help)=>({key,name,standard,low,high,step,unit:'s',help});
 const choice=(key,name,options,help)=>({key,name,standard:Object.keys(options)[0],options,help});
 const tick=(key,name,help)=>({key,name,standard:true,help});
 // "Slide" is the kind that shows what a group changes. "Event" values are the same for every award.
 return [
  {page:'layout',id:'nominees',name:'Nominees',slide:'group',items:[
   {...choice('layout','Rows',{auto:'Automatic',one:'One row',two:'Two rows',three:'Three rows'}),kept:'award'},
   size('photo','Photo size',50,160),
   shift('photoGap','Space below the photos',-10,60),
   size('name','Name size',60,160),
   size('role','Programme size',60,160),
   shift('roleGap','Space between name and programme',-8,30),
   choice('under','Below each name',{program:'Programme',place:'Organisation',both:'Programme and organisation',none:'Nothing'}),
   size('spread','Distance between people',60,140),
   shift('rowGap','Distance between rows',-40,60),
   shift('photosY','Photos up or down',-80,80),
   size('title','Title size',50,150),
   size('heading','Heading size',50,170),
   shift('headY','Title and heading up or down',-30,60),
   size('cue','Announcement size',60,150),
   choice('cuePlace','Announcement',{auto:'Where there is room',below:'Always below the photos',above:'Always in place of the heading'}),
   shift('cueY','Announcement up or down',-60,15,'When it stands below the photos')
  ]},
  {page:'layout',id:'winner',name:'Winner',slide:'winner',items:[
   choice('side','Portrait',{right:'On the right',left:'On the left'}),
   size('portrait','Portrait size',50,130),
   shift('portraitX','Portrait left or right',-150,150),
   shift('portraitY','Portrait up or down',-80,80),
   choice('textAlign','Text',{l:'Aligned left',ctr:'Centred'}),
   size('winTitle','Title size',60,150),
   size('place','Place size',60,170,'Or the line above the name'),
   size('winName','Name size',50,150),
   size('winRole','Programme size',60,170),
   size('detail','Highlight size',70,170),
   shift('lineGap','Space between the lines',-8,30),
   shift('textY','Text up or down',-80,80)
  ]},
  {page:'layout',id:'pages',name:'Achievements',slide:'page',items:[
   size('list','List size',70,150),
   size('venue','Journal or event size',70,150),
   {...shift('itemGap','Space between the items',8,120,'As far as the page has room'),standard:44},
   size('pageTitle','Title size',50,130),
   size('pageAward','Award title size',60,150),
   size('pageName','Name below the portrait',60,150)
  ]},
  {page:'layout',id:'titles',name:'Opening and closing',slide:'title',event:true,items:[
   size('openLogo','Logo size',40,170),
   size('openTitle','Title size',40,120),
   size('openText','Line below the title',60,200),
   size('openSmall','Small line',60,200),
   shift('openGap','Space between the lines',-10,50),
   shift('openY','Text up or down',-120,120)
  ]},
  {page:'layout',id:'brand',name:'Logo and label',slide:'group',event:true,items:[
   tick('logoShown','Logo on the award slides'),
   size('logo','Logo size',40,150),
   tick('labelShown','Event label on the award slides'),
   size('label','Event label size',60,150)
  ]},
  {page:'animation',id:'entries',name:'Nominees',slide:'group',items:[
   size('pace','Time between two nominees',0,400,'0 brings in everybody at once'),
   time('appear','Each one fades in for',.8,.1,3,.05),
   time('cueWait','Pause before the announcement',.9,0,10,.1),
   time('turn','One turn of the rings',20,0,60,1,'0 keeps them still')
  ]},
  {page:'animation',id:'reveal',name:'Winner',slide:'winner',items:[
   choice('entrance','The winner',{travel:'Moves from the nominees to the stage',clear:'Appears on an empty stage'}),
   time('travel','Way to the stage',1.55,.6,4,.05),
   time('lines','Time between the lines',.14,0,2,.02),
   time('lineFade','Each line fades in for',.5,.1,2,.05),
   tick('wave','Ring of light on an empty stage','For a winner who does not come from the nominee slide')
  ]},
  {page:'animation',id:'flow',name:'Between slides',slide:'group',event:true,items:[
   time('fade','Fade from slide to slide',.4,.1,2,.05),
   {...size('rate','Speed of all animations',50,200),kept:'event',times:100},
   {...time('lead','Nominee slides move on after',0,0,300,1,'0 waits for the presenter'),kept:'event'},
   {...time('walk','Winner and achievements move on after',0,0,300,1,'0 waits for the presenter'),kept:'event'}
  ]},
  {page:'animation',id:'video',name:'Saved video',slide:'winner',event:true,items:[
   time('videoGroup','Nominees stay for',4,0,60,.5,'After the last one has appeared'),
   time('videoStay','Winner and achievements stay for',15,3,120,1)
  ]},
  {page:'media',id:'sound',name:'Volume',slide:'group',event:true,items:[
   size('volume','During the awards',0,100),
   size('titleVolume','On the opening and closing slides',0,100),
   time('rise','Fades in for',1.4,0,8,.1)
  ].map(item=>({...item,standard:{volume:62,titleVolume:80}[item.key]??item.standard}))}
 ]
})();
// A few items have been "kept" elsewhere all along: with the event, such as its speed, or with the layout of an award.
const tuneItems=tuneGroups.flatMap(group=>group.items.map(item=>({...item,group}))),tuneStandard=Object.fromEntries(tuneItems.filter(({kept})=>!kept).map(({key,standard})=>[key,standard]));
// The values for the slides of an award, or for those of the whole event. To compare, the preview can show the standard for a moment.
let comparing=false;
const valuesOf=award=>({...tuneStandard,...model.tune,...award&&model.awardTune[award.id]});
const tuned=award=>comparing?tuneStandard:valuesOf(award);
// A value this tool can use: a known choice, a text that is not empty, or a number in its range and on a full step
function tuneValue({standard,options,text,low,high,step},value){
 if(typeof value!==typeof standard)return standard;
 if(options)return Object.hasOwn(options,value)?value:standard;
 if(text)return value.trim()?value.slice(0,60):standard;
 return typeof value==='boolean'?value:Number.isFinite(value)?Number(Math.min(high,Math.max(low,Math.round(value/step)*step)).toFixed(3)):standard
}
// Reading a setup
function readTune(given,forAward=false){
 return Object.fromEntries(tuneItems.filter(item=>!item.kept&&!(forAward&&item.group.event)&&given&&Object.hasOwn(given,item.key)).map(item=>[item.key,tuneValue(item,given[item.key])]).filter(([key,value])=>forAward||value!==tuneStandard[key]))
}
