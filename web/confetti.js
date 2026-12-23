'use strict';
// Paper confetti over the draw stage for a new winner. The place of every piece follows
// from the time, so a slow computer shows fewer pictures but the same fall.
const confetti=(()=>{
 const stageBox=$('drawStage'),paper=make('canvas','confetti'),c=paper.getContext('2d');
 const colours=['#ffe2a5','#f0c064','#fff5d6','#3f9088','#7cc0b6','#4f8fbd','#a9d0ea'];
 let run=0;
 paper.hidden=true;stageBox.append(paper);
 return (amount=1)=>{
  const count=Math.round(170*amount);if(!count)return;
  const own=++run,scale=Math.min(1.5,devicePixelRatio),w=stageBox.clientWidth,h=stageBox.clientHeight,began=performance.now();
  paper.width=w*scale;paper.height=h*scale;paper.hidden=false;
  const between=(low,high)=>low+(high-low)*Math.random(),unit=Math.sqrt(w*h);
  // Two cannons in the lower corners, the second half a little later
  const pieces=Array.from({length:count},(_,i)=>{
   const side=i%2?1:-1,angle=between(.95,1.5),power=unit*between(1.5,4.1),drag=between(2,2.8);
   return {side,start:i<count*.65?between(0,.12):between(.34,.5),drag,
    x:side>0?-.02*w:1.02*w,y:h*between(.9,1.02),right:Math.cos(angle)*power*side*1.35,up:Math.sin(angle)*power,
    fall:unit*between(.13,.25),sway:unit*between(.006,.022),tempo:between(1.6,3.6),phase:between(0,6.3),
    turn:between(-3,3),flip:between(4,10),size:unit*between(.006,.0105),shape:i%5,colour:colours[i%colours.length]}
  });
  const draw=now=>{
   if(own!==run)return;
   const time=(now-began)/1000;
   c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,w,h);
   let left=0;
   for(const piece of pieces){
    const t=time-piece.start,slow=(1-Math.exp(-piece.drag*t))/piece.drag;
    if(t<0){left++;continue}
    const x=piece.x+piece.right*slow+piece.sway*Math.sin(piece.tempo*t+piece.phase)*Math.min(1,t),y=piece.y-piece.up*slow+piece.fall*(t-slow);
    const alpha=Math.min(1,(5.2-time)/1.2);
    if(alpha<=0||y>h+20&&t>1)continue;
    left++;
    c.save();c.globalAlpha=alpha;c.translate(x,y);c.rotate(piece.phase+piece.turn*t);c.scale(1,Math.cos(piece.flip*t+piece.phase));
    c.fillStyle=piece.colour;
    if(piece.shape){const long=piece.shape>3?2.6:1.5;c.fillRect(-piece.size*long/2,-piece.size/2,piece.size*long,piece.size)}
    else{c.beginPath();c.arc(0,0,piece.size*.6,0,2*Math.PI);c.fill()}
    c.restore()
   }
   if(left)requestAnimationFrame(draw);else paper.hidden=true
  };
  requestAnimationFrame(draw)
 }
})();
