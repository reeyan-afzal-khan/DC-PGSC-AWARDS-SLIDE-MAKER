'use strict';
// One equal arc per entrant. For a large audience, label consecutive groups with
// their entry numbers, keeping the pointer centred on the individual winning arc.
const DrawWheel=(()=>{
 const wheel=$('drawWheel'),c=wheel.getContext('2d'),turn=2*Math.PI;
 const navy='#0b304a',cream='#fff5d6';
 const colours=['#145b68','#f2d79b','#20486a','#327775','#f7ebca','#296088'];
 const metal=c.createLinearGradient(-460,-460,460,460);
 metal.addColorStop(0,'#b87a30');metal.addColorStop(.27,'#ffe7a6');metal.addColorStop(.52,'#fff3c8');
 metal.addColorStop(.8,'#d29a43');metal.addColorStop(1,'#fce3a1');
 function disc(r,colour){
  c.fillStyle=colour;c.beginPath();c.arc(0,0,r,0,turn);c.fill()
 }
 function medallion(){
  c.shadowColor='#021c3099';c.shadowBlur=14;disc(101,metal);c.shadowBlur=0;
  disc(94,navy);disc(82,metal);disc(80,navy);
  c.fillStyle=metal;c.beginPath();
  for(let i=0;i<16;i++){
   const angle=i*turn/16,r=i%2?15:i%4?33:60;
   c.lineTo(r*Math.cos(angle),r*Math.sin(angle))
  }
  c.closePath();c.fill();disc(9,navy)
 }
 function draw(people,chosen=-1){
  const size=wheel.width/1000;
  c.setTransform(size,0,0,size,wheel.width/2,wheel.height/2);
  c.clearRect(-500,-500,1000,1000);
  disc(498,metal);disc(484,navy);
  for(let i=0;i<72;i++){
   c.save();c.rotate(i*turn/72);c.translate(468,0);disc(i%3?2.6:6,metal);c.restore()
  }
  disc(454,metal);
  const n=people.length||12,step=turn/n,group=n>40?Math.ceil(n/20):1;
  for(let start=0;start<n;start+=group){
   const end=Math.min(n,start+group),angle=step*(start+end-1)/2,half=step*(end-start)/2;
   const colour=(start===n-1&&start%colours.length===0)?3:(start/group)%colours.length;
   const selected=chosen>=start&&chosen<end;
   c.save();c.rotate(angle);c.beginPath();c.moveTo(0,0);c.arc(0,0,447,-half,half);c.closePath();
   c.fillStyle=selected?'#ffd276':people.length?colours[colour]:start%2?'#264f69':'#20455e';
   c.fill();c.lineWidth=selected?6:1.6;c.strokeStyle=selected?cream:'#fff4cc80';c.stroke();
   if(people.length){
    const text=group>1?(end===start+1?'#'+end:(start+1)+' – '+end):people[start].label;
    c.fillStyle=selected||colour===1||colour===4?navy:'#fffdf4';
    c.textAlign='center';c.textBaseline='middle';
    c.translate(278,0);
    if(Math.cos(angle+(chosen<0?0:-chosen*step))<0)c.rotate(Math.PI);
    // Long names are always shown in full beside the wheel on reveal.
    const font=Math.max(20,Math.min(36,Math.floor(half*280)));
    c.font='600 '+font+'px "Segoe UI", Arial, sans-serif';
    let visible=text;
    if(c.measureText(text).width>360){
     const chars=Array.from(text.slice(0,40));
     while(chars.length&&c.measureText(chars.join('')+'…').width>330)chars.pop();
     visible=chars.join('')+'…'
    }
    c.fillText(visible,0,0,300)
   }
   c.restore()
  }
  medallion();
  wheel.setAttribute('aria-label',people.length?'Wheel with '+plural(people.length,'eligible participant'):'Empty wheel')
 }
 function show(people,chosen=-1){
  draw(people,chosen);
  wheel.style.transform='rotate('+(chosen<0?0:-chosen/people.length)+'turn)'
 }
 async function spin(people,chosen){
  show(people);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&wheel.animate){
   const {frames,seconds}=DrawRules.motion(people.length,chosen);
   const movement=frames.map(({time,angle})=>({offset:time/seconds,transform:'rotate('+angle+'turn)'}));
   const animation=wheel.animate(movement,{duration:seconds*1000,fill:'forwards'});
   try{await animation.finished}finally{animation.cancel()}
  }
  show(people,chosen)
 }
 return {show,spin}
})();
