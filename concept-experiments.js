/* Ten experiments for Concept Lab. Each one lets a visitor act out a claim that the
   book's own note makes. The note supplies the teaching text; "about" says plainly
   what the model simplifies. */
(()=>{
 'use strict';
 // Each book has its own dye. HOT, WARM and COOL carry meaning, so they never change.
 const PALE='#f7f4ff',MIST='#aaa4b8',HOT='#ff2f6d',WARM='#ffa51f',COOL='#3f7dff',DYE={'biological-psychology-14e':['#ff6f9a','#ff2f6d','#ffd27a'],'psychopathology-9e':['#b79bff','#8b5cff','#ffd27a'],'singh-research-methods':['#ffc15a','#ffa51f','#ffffff'],'dsm5-2013':['#dfe7ff','#c9d6ff','#ffd27a'],'counseling-psychotherapy-corey-9e':['#86b0ff','#3f7dff','#ffd27a']};
 let [CORAL,CELL,GOLD]=DYE['biological-psychology-14e'];const TEAL='#7ea6ff',use=book=>{[CORAL,CELL,GOLD]=DYE[book];};
 const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t;
 const text=(x,s,X,Y,o={})=>{x.font=(o.weight||(o.serif?700:500))+' '+(o.size||12)+'px '+(o.serif?"'PsychDesk Lab','Arial Narrow',sans-serif":'Manrope,system-ui,sans-serif');x.fillStyle=o.color||MIST;x.textAlign=o.align||'left';x.textBaseline=o.base||'alphabetic';x.fillText(s,X,Y);};
 const line=(x,points,color,width=1.5,dash)=>{x.beginPath();points.forEach(([X,Y],i)=>i?x.lineTo(X,Y):x.moveTo(X,Y));x.setLineDash(dash||[]);x.strokeStyle=color;x.lineWidth=width;x.stroke();x.setLineDash([]);};
 const dot=(x,X,Y,r,color)=>{x.beginPath();x.arc(X,Y,Math.max(.1,r),0,7);x.fillStyle=color;x.fill();};
 // A lit sphere in the same light as the hero: soft key from the upper left, cool rim.
 const orb=(x,X,Y,r,color=CELL,glow=0,glowColor=GOLD,organic=false,turn=0)=>{
  if(r<=0)return;if(x.solid){const m=x.getTransform(),k=x.scaleBy||1,sx=Math.hypot(m.a,m.b)/k,sy=Math.hypot(m.c,m.d)/k;x.solid.orb((m.a*X+m.c*Y+m.e)/k,(m.b*X+m.d*Y+m.f)/k,r*sx,r*sy,color,glow,glowColor,organic,turn);return;}x.save();if(glow>0){x.shadowColor=glowColor;x.shadowBlur=glow*70;}
  dot(x,X,Y,r,color);x.shadowBlur=0;x.beginPath();x.arc(X,Y,r,0,7);x.clip();
  let g=x.createRadialGradient(X-r*.38,Y-r*.45,r*.05,X,Y,r*1.12);g.addColorStop(0,'#ffffff8c');g.addColorStop(.28,'#ffffff1f');g.addColorStop(.62,'#00000000');g.addColorStop(1,'#12000a99');x.fillStyle=g;x.fillRect(X-r,Y-r,r*2,r*2);
  g=x.createRadialGradient(X-r*.12,Y-r*.12,r*.84,X,Y,r*1.02);g.addColorStop(0,'#ffffff00');g.addColorStop(1,'#ffffff40');x.fillStyle=g;x.fillRect(X-r,Y-r,r*2,r*2);
  if(glow>0){x.fillStyle='#ffffff'+Math.round(clamp(glow)*150).toString(16).padStart(2,'0');x.fillRect(X-r,Y-r,r*2,r*2);}x.restore();};
 // A lit tube, for axons and fibres.
 const tube=(x,points,width,color=CELL,tip=1)=>{if(x.solid){const m=x.getTransform(),k=x.scaleBy||1;x.solid.tube(points.map(([X,Y])=>[(m.a*X+m.c*Y+m.e)/k,(m.b*X+m.d*Y+m.f)/k]),width*Math.hypot(m.a,m.b)/k,color,tip);return;}x.save();x.lineCap=x.lineJoin='round';line(x,points,'#000000',width*1.08);line(x,points,color,width*.94);x.translate(0,-width*.2);line(x,points,'#ffffff40',width*.26);x.translate(0,width*.52);line(x,points,'#ffffff24',width*.12);x.restore();};
 // A nerve cell: a soft body with branching arms. `skip` leaves a side free for an axon.
 const nerve=(x,X,Y,r,{color=CELL,glow=0,arms=8,skip=null,reach=1,t=0}={})=>{
  for(let i=0;i<arms;i++){const q=i/arms*Math.PI*2+.32;if(skip!=null&&Math.cos(q-skip)>.72)continue;const w=r*(1.15+.35*((i*7)%5)/5)*reach,bend=(i%2?.34:-.3)+Math.sin(t*.5+i)*.03,at=(d,a)=>[X+Math.cos(q+a)*d,Y+Math.sin(q+a)*d];
   tube(x,[at(r*.6,0),at(r+w*.35,bend*.2),at(r+w*.7,bend*.75),at(r+w,bend*1.05)],r*.3,color,.16);
   const a=at(r+w*.42,bend*.28);tube(x,[a,at(r+w*.75,bend*.2-.24*Math.sign(bend)),at(r+w*.98,-bend*.5)],r*.13,color,.2);}
  orb(x,X,Y,r,color,glow,GOLD,true,.4+t*.12);};
 const callout=(x,X,Y,tx,ty,label)=>{line(x,[[X,Y],[tx,ty]],'#ffffff77',1);dot(x,X,Y,2.5,PALE);text(x,label,tx+(tx<X?-6:6),ty+4,{align:tx<X?'right':'left',color:PALE,size:12});};
 const ruler=(x,X,Y,W,label)=>{line(x,[[X,Y],[X+W,Y]],'#ffffff55',1);for(let i=0;i<=W;i+=8)line(x,[[X+i,Y],[X+i,Y+(i%40?4:8)]],'#ffffff55',1);if(label)text(x,label,X,Y-8,{size:11});};
 const erf=z=>{const t=1/(1+.3275911*Math.abs(z)),y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-z*z);return z<0?-y:y;};
 const below=z=>.5*(1+erf(z/Math.SQRT2));
 const seeded=seed=>()=>{seed=seed*16807%2147483647;return seed/2147483647;};
 const gauss=r=>Math.sqrt(-2*Math.log(r()||.001))*Math.cos(2*Math.PI*r());
 const pct=v=>Math.round(v*100)+'%';
 const B='biological-psychology-14e',P='psychopathology-9e',S='singh-research-methods',C='counseling-psychotherapy-corey-9e';

 const list=[
 {book:B,key:'bp14-m1-3-h04',name:'The Action Potential',invite:'Push a neuron past its threshold',
  about:'Uses typical textbook voltages (rest −70 mV, threshold −55 mV). A real neuron varies.',
  controls:[{id:'push',label:'Strength of the stimulus',min:1,max:30,value:9,unit:' mV'}],actions:[['send','Send the stimulus']],
  start:s=>{s.trace=[];s.age=99;s.spikes=0;s.peak=0;s.last='Waiting';},
  act:(s)=>{if(s.age<.55&&s.spiking){s.last='Too soon: recovering';return;}s.age=0;s.amp=s.push;s.spiking=s.push>=15;if(s.spiking)s.spikes++;s.last=s.spiking?'Full spike':'Fades away';},
  step:(s,dt)=>{s.age+=dt;const a=s.age;let v=-70;if(a<2){if(s.spiking){v=a<.12?mix(-70,-55,a/.12):a<.22?mix(-55,38,(a-.12)/.1):a<.42?mix(38,-80,(a-.22)/.2):mix(-80,-70,clamp((a-.42)/.6));}else v=-70+(s.amp||0)*Math.exp(-a*4.5)*clamp(a/.06);}s.v=v;s.trace.push(v);if(s.trace.length>420)s.trace.shift();return true;},
  draw:(x,w,h,s)=>{const Y=v=>h*.82-(v+90)/140*h*.42,ay=h*.17,a0=w*.13,a1=w*.86,R=Math.min(w*.07,h*.11);
   nerve(x,a0,ay,R*.8,{skip:0,arms:9,reach:.75,glow:clamp(1-s.age*2)*(s.spiking?1:(s.amp||0)/40)});
   const path=[];for(let i=0;i<=40;i++)path.push([mix(a0,a1,i/40),ay+Math.sin(i/40*5)*h*.018]);tube(x,path,R*.34);for(const q of [-.5,-.15,.2,.55])tube(x,[path[40],[a1+R*.5,ay+q*R*.7],[a1+R*.95,ay+q*R*1.7]],R*.2,CELL,.35);for(let i=1;i<7;i++){const q=path[Math.round(i*5.7)];x.save();x.translate(...q);x.scale(1.95,1);orb(x,0,0,R*.36,CORAL);x.restore();}
   const go=s.age/1.15,lit=s.spiking?clamp(1-Math.max(0,go-1)*4):clamp(1-s.age*2.4)*(s.amp||0)/30;
   if(lit>0&&s.age<2){const q=path[Math.round(clamp(s.spiking?go:go*.12)*40)],g=x.createRadialGradient(...q,0,...q,R*1.5);g.addColorStop(0,'#ffffff');g.addColorStop(.3,CELL+'cc');g.addColorStop(1,CELL+'00');x.globalAlpha=lit;x.fillStyle=g;x.fillRect(q[0]-R*1.6,q[1]-R*1.6,R*3.2,R*3.2);x.globalAlpha=1;}
   text(x,'Cell body',a0,ay+R*1.75+18,{align:'center',color:PALE});text(x,'Axon',mix(a0,a1,.5),ay+R*1.75+18,{align:'center',color:PALE});text(x,'Next cell',a1,ay+R*1.75+18,{align:'right',color:PALE});for(const [v,l] of [[-55,'Threshold −55 mV'],[-70,'Resting −70 mV']]){line(x,[[0,Y(v)],[w,Y(v)]],v===-55?GOLD:'#ffffff33',1,[5,6]);text(x,l,14,Y(v)-7,{color:v===-55?GOLD:MIST});}
   const n=s.trace.length;if(n>1){line(x,s.trace.map((v,i)=>[w*.96-(n-1-i)*w*.92/420,Y(v)]),CORAL,3);dot(x,w*.96,Y(s.v),6,PALE);}ruler(x,w*.04,h*.9,w*.6,'Time');},
  read:s=>[['Membrane',Math.round(s.v??-70)+' mV'],['Result',s.last],['Spikes',s.spikes],['Stimulus',s.push+' mV']],
  say:s=>s.last==='Full spike'?'Threshold crossed. The spike is full size, and pushing harder will not make it bigger.':s.last==='Fades away'?'Below threshold, the change fades without a spike. Try a stronger push.':s.last.startsWith('Too')?'Straight after a spike, another is difficult or impossible to start.':'Send a weak stimulus first, then a strong one.'},

 {book:B,key:'bp14-m12-3-h02',name:'The Hebbian Synapse',invite:'Teach one cell to trigger another',
  about:'One idealised synapse. Timing, synapse type and local chemistry all matter in a brain.',
  controls:[],actions:[['a','Fire A'],['b','Fire B'],['both','Fire A and B together']],
  start:s=>{s.w=.18;s.pairs=0;s.A=s.B=9;s.p=9;s.alone=false;},
  act:(s,id)=>{if(id!=='b'){s.A=0;s.p=0;}if(id==='b')s.B=0;if(id==='both'){s.B=0;s.pairs++;s.w=clamp(s.w+.13*(1-s.w)+.02);s.alone=false;}else if(id==='a'){s.alone=s.w>=.6;s.wait=s.alone?.5:0;if(!s.alone)s.w=Math.max(.1,s.w-.03);}},
  step:(s,dt)=>{s.A+=dt;s.B+=dt;s.p+=dt;if(s.wait>0&&(s.wait-=dt)<=0)s.B=0;return s.A<2||s.B<2;},
  draw:(x,w,h,s)=>{const y=h*.52,a=w*.24,b=w*.76,r=Math.min(w,h)*.12;nerve(x,a,y,r*(1+clamp(1-s.A/.8)*.06),{skip:0,arms:10,glow:clamp(1-s.A/.8)});nerve(x,b,y,r*(1+clamp(1-s.B/.8)*.06),{skip:Math.PI,arms:10,glow:clamp(1-s.B/.8)});
   tube(x,[[a+r*.8,y],[mix(a,b,.4),y-r*.25],[mix(a,b,.62),y]],6+s.w*12);orb(x,mix(a,b,.66),y,r*(.2+s.w*.2),CORAL);
   for(let i=0;i<5+s.w*26;i++)orb(x,mix(mix(a,b,.7),b-r*1.02,(i*37%60)/60),y+((i*53%40)-20)/20*r*(.18+s.w*.42),2.5+s.w*2.5,GOLD);
   callout(x,mix(a,b,.68),y+r*.25,mix(a,b,.6),y+r*1.7,'Synapse');
   for(const [X,t,l] of [[a,s.A,'A'],[b,s.B,'B']]){text(x,l,X,y+2,{size:r*.8,serif:true,color:PALE,align:'center',base:'middle'});}
   if(s.p<.5)dot(x,mix(a+r,b-r,s.p/.5),y,9,PALE);ruler(x,w*.3,h*.82,w*.4,'Connection strength '+pct(s.w));},
  read:s=>[['Connection',pct(s.w)],['Paired firings',s.pairs],['A alone wakes B',s.w>=.6?'Yes':'Not yet'],['Needed','60%']],
  say:s=>s.alone?'A fired alone and B answered. The connection has been learned.':s.pairs?(s.w>=.6?'Strong enough now. Fire A alone and watch B.':'Each pairing makes the synapse more effective. Keep going.'):'Fire A alone first. Then pair the two cells a few times.'},

 {book:B,key:'bp14-m12-1-h07',name:'Working Memory',invite:'Hold it, then turn it around',
  about:'A game, not a test of ability. Tiredness, noise and practice all change the result.',
  controls:[{id:'size',label:'How many digits',min:3,max:9,value:4,unit:''}],actions:[['hold','Keep them in order'],['turn','Say them backwards']],keypad:true,
  start:s=>{s.phase='idle';s.answer=[];s.best=0;s.result='';},
  act:(s,id)=>{if(/^\d$/.test(id)){if(s.phase!=='answer')return;s.answer.push(+id);const goal=s.mode==='turn'?[...s.items].reverse():s.items;if(s.answer.length===goal.length){const ok=goal.every((d,i)=>d===s.answer[i]);s.result=ok?'Correct':'It was '+goal.join(' ');if(ok)s.best=Math.max(s.best,goal.length);s.phase='done';}return;}
   s.mode=id;s.items=[];while(s.items.length<s.size){const d=1+Math.random()*9|0;if(d!==s.items.at(-1))s.items.push(d);}s.answer=[];s.phase='show';s.t=0;s.result='';},
  step:(s,dt)=>{if(s.phase==='show'){s.t+=dt;if(s.t>s.items.length*.85){s.phase='delay';s.t=0;}return true;}if(s.phase==='delay'){s.t+=dt;if(s.t>1.6)s.phase='answer';return true;}return false;},
  draw:(x,w,h,s)=>{const c=w/2,y=h*.46;if(s.phase==='show'){const i=Math.floor(s.t/.85),k=s.t/.85-i;if(k<.8){const R=Math.min(w,h)*.25;orb(x,c,y,R*(.94+.06*Math.sin(k*4)),CELL,.25,GOLD,true,i);}if(k<.8)text(x,String(s.items[Math.min(i,s.items.length-1)]),c,y,{size:Math.min(w,h)*.3,serif:true,color:PALE,align:'center',base:'middle'});}
   else if(s.phase==='delay'){const n=s.items.length,g=Math.min(84,w*.8/n);for(let i=0;i<n;i++)orb(x,c+(i-(n-1)/2)*g,y-h*.2,g*.32*(1+.08*Math.sin(s.t*7+i)),CELL,.2*clamp(1-s.t/1.6),GOLD,true,i);text(x,'Hold them',c,y,{size:Math.min(58,w*.1),serif:true,color:GOLD,align:'center',base:'middle'});}
   else if(s.phase==='answer'||s.phase==='done'){const n=s.items.length,g=Math.min(96,w*.84/n);for(let i=0;i<n;i++){const X=c+(i-(n-1)/2)*g,f=s.answer[i]!=null,ok=s.phase==='done'&&s.result==='Correct';orb(x,X,y+14,g*(f?.42:.2),ok?COOL:f?CELL:'#4a4458',ok?.25:0,TEAL,f,i);if(f)text(x,String(s.answer[i]),X,y+16,{size:g*.5,serif:true,color:PALE,align:'center',base:'middle'});}text(x,s.mode==='turn'?'Now backwards':'Now in order',c,y-70,{align:'center',size:15});}
   else for(let i=0;i<s.size;i++)orb(x,c+(i-(s.size-1)/2)*Math.min(84,w*.8/s.size),y+h*.18,Math.min(24,w*.3/s.size),CELL,0,GOLD,true,i);if(s.phase==='idle')text(x,'Ready when you are',c,y,{size:Math.min(54,w*.09),serif:true,color:PALE,align:'center',base:'middle'});},
  read:s=>[['Digits',s.size],['Longest correct',s.best||'—'],['Last answer',s.result||'—'],['Task',s.mode==='turn'?'Manipulate':'Hold']],
  say:s=>({idle:'Watch the digits, keep them through the pause, then enter them.',show:'Watch.',delay:'Nothing is on screen now. Only you are holding them.',answer:s.mode==='turn'?'You are holding and rearranging at once. That is the “working” part.':'Enter them with the keys.',done:s.result==='Correct'?'Correct. Now try the same length backwards and notice the extra effort.':'Attention decides what is kept and updated. Try again or shorten the list.'})[s.phase]},

 {book:B,key:'bp14-m11-3-h01',name:'Stress and the General Adaptation Syndrome',invite:'Watch the body respond over time',
  about:'The curves show the order and shape of the response, not measured values.',
  controls:[{id:'time',label:'Time under stress',min:0,max:100,value:8,unit:''}],actions:[['play','Let time pass']],
  start:s=>{s.run=false;},act:s=>{if(s.time>=100)s.time=0;s.run=!s.run;},
  step:(s,dt)=>{if(s.run){s.time=Math.min(100,s.time+dt*14);if(s.time>=100)s.run=false;return true;}return false;},
  f:{fast:t=>clamp(Math.exp(-Math.pow((t-9)/11,2))+.12*(t>9)),slow:t=>clamp((1-Math.exp(-t/17))*.9*(t>72?1-(t-72)/38:1)),reserve:t=>clamp(1-(t<25?t*.004:.1+Math.pow(Math.max(0,t-25)/75,2.1)*.86))},
  draw:(x,w,h,s,e)=>{const X=t=>w*.05+t/100*w*.9,Y=v=>h*.8-v*h*.56;for(const [a,b,l] of [[0,22,'Alarm'],[22,72,'Resistance'],[72,100,'Exhaustion']]){if(s.time>=a&&s.time<=b){x.fillStyle='#ffffff10';x.fillRect(X(a),h*.16,X(b)-X(a),h*.64);}text(x,l,X(a)+8,h*.14,{size:Math.min(24,w*.036),serif:true,color:s.time>=a&&s.time<=b?PALE:'#aaa4b899'});line(x,[[X(b),h*.16],[X(b),h*.8]],'#ffffff30',1,[4,5]);}
   for(const [k,c,l] of [['fast',WARM,'Sympathetic nervous system'],['slow',HOT,'HPA axis (cortisol)'],['reserve',TEAL,'Energy left to respond']]){const pts=[];for(let t=0;t<=100;t+=1)pts.push([X(t),Y(e.f[k](t))]);line(x,pts,c+'44',2);line(x,pts.filter((_,i)=>i<=s.time),c,3);orb(x,X(s.time),Y(e.f[k](s.time)),Math.min(w*.03,20)*(.55+e.f[k](s.time)*.6),{fast:WARM,slow:HOT,reserve:COOL}[k],.12,c);}
   [['Sympathetic nervous system',WARM],['HPA axis (cortisol)',HOT],['Energy left to respond',TEAL]].forEach(([l,c],i)=>{dot(x,w*.05+6,h*.86+i*17,4,c);text(x,l,w*.05+18,h*.86+i*17+4);});},
  read:(s,e)=>[['Stage',s.time<22?'Alarm':s.time<72?'Resistance':'Exhaustion'],['Sympathetic',pct(e.f.fast(s.time))],['Cortisol',pct(e.f.slow(s.time))],['Energy left',pct(e.f.reserve(s.time))]],
  say:s=>s.time<22?'The sympathetic nervous system prepares the body for brief emergency activity.':s.time<72?'The HPA axis reacts more gradually, but its effects continue as long as the stressor does.':'After intense, prolonged stress, the nervous and immune systems no longer have the energy to sustain their responses.'},

 {book:P,key:'psych9-c02-m02-h04',name:'The Diathesis–Stress Model',invite:'See vulnerability meet circumstance',
  about:'A way to organise hypotheses. It does not predict what will happen to any person.',
  controls:[{id:'v',label:'Vulnerability (diathesis)',min:0,max:100,value:60,unit:'%'},{id:'st',label:'Stress',min:0,max:100,value:35,unit:'%'},{id:'su',label:'Support and coping',min:0,max:100,value:20,unit:'%'}],actions:[],
  limit:s=>clamp(96-s.v*.74+s.su*.42,8,130),start(){},act(){},step:()=>false,
  draw:(x,w,h,s,e)=>{const L=w*.1,T=h*.1,W=w*.82,H=h*.7,X=v=>L+v/100*W,Y=v=>T+H-v/100*H;const pts=[];for(let v=0;v<=100;v+=2)pts.push([X(v),clamp(Y(e.limit({...s,v})),T,T+H)]);
   x.beginPath();x.moveTo(X(0),T);pts.forEach(p=>x.lineTo(...p));x.lineTo(X(100),T);x.closePath();const g=x.createLinearGradient(L,0,L+W,0);g.addColorStop(0,CORAL+'14');g.addColorStop(1,CORAL+'59');x.fillStyle=g;x.fill();line(x,pts,CORAL,3);
   text(x,'Symptoms may emerge',X(97),T+24,{align:'right',color:PALE,size:Math.min(24,w*.035),serif:true});text(x,'Coping holds',X(3),T+H-14,{color:PALE,size:Math.min(24,w*.035),serif:true});
   line(x,[[L,T],[L,T+H],[L+W,T+H]],'#ffffff66',1);text(x,'Vulnerability →',L+W,T+H+22,{align:'right'});x.save();x.translate(L-10,T);x.rotate(-Math.PI/2);text(x,'Stress →',0,0,{align:'right'});x.restore();
   line(x,[[X(s.v),T+H],[X(s.v),Y(s.st)],[L,Y(s.st)]],'#ffffff55',1,[3,5]);const over=s.st>e.limit(s);nerve(x,X(s.v),Y(s.st),Math.min(26,w*.034),{color:over?HOT:COOL,glow:over?.55:.06,arms:7,reach:.7});},
  read:(s,e)=>[['Threshold',Math.min(100,Math.round(e.limit(s)))+(e.limit(s)>100?'+':'')],['Stress now',s.st],['Margin',Math.round(e.limit(s)-s.st)],['State',s.st>e.limit(s)?'Over':'Under']],
  say:(s,e)=>s.st>e.limit(s)?(s.v<25?'Even low vulnerability can be overwhelmed by an unusually intense stressor.':'Stress has crossed this person’s threshold. Try adding support instead of removing vulnerability.'):s.v>65?'High vulnerability, yet no symptoms. Vulnerability is not destiny.':'Neither part alone necessarily produces a disorder. Raise the stress, or lower the support.'},

 {book:S,key:'singh-tmrms-c23-m01-t02',name:'The Normal Curve',invite:'Place a score and read its meaning',
  about:'Proportions belong to an ideal normal distribution. Real scores should be inspected first.',
  controls:[{id:'z',label:'Distance from the mean',min:-3,max:3,step:.05,value:1,unit:' SD'},{id:'m',label:'Mean',min:40,max:120,value:100,unit:''},{id:'sd',label:'Standard deviation',min:5,max:25,value:15,unit:''}],actions:[],start(){},act(){},step:()=>false,
  draw:(x,w,h,s)=>{const X=z=>w/2+z*w*.128,Y=z=>h*.76-Math.exp(-z*z/2)*h*.56;x.beginPath();x.moveTo(X(-3.6),h*.76);for(let z=-3.6;z<=s.z;z+=.04)x.lineTo(X(z),Y(z));x.lineTo(X(s.z),Y(s.z));x.lineTo(X(s.z),h*.76);x.closePath();const g=x.createLinearGradient(0,h*.2,0,h*.76);g.addColorStop(0,CORAL+'44');g.addColorStop(1,CORAL+'08');x.fillStyle=g;x.fill();
   const R=w*.128*.2*.46;for(let z=-3.1;z<3.15;z+=.2){const n=Math.floor((h*.76-Y(z)-R*.6)/(R*2.04));for(let i=0;i<n;i++)orb(x,X(z),h*.76-R-1-i*R*2.04,R,z<=s.z?CELL:'#6a4bd8');}
   const pts=[];for(let z=-3.6;z<=3.6;z+=.05)pts.push([X(z),Y(z)]);line(x,pts,PALE,2.5);line(x,[[X(-3.6),h*.76],[X(3.6),h*.76]],'#ffffff66',1);
   for(let z=-3;z<=3;z++){line(x,[[X(z),h*.76],[X(z),h*.76+7]],'#ffffff88',1);text(x,(z>0?'+':'')+z,X(z),h*.76+24,{align:'center'});if(w>480||z%2===0)text(x,String(Math.round(s.m+z*s.sd)),X(z),h*.76+42,{align:'center',color:GOLD});}
   line(x,[[X(s.z),h*.76],[X(s.z),Y(s.z)-26]],GOLD,2);dot(x,X(s.z),Y(s.z)-26,4,GOLD);{const right=s.z>=0;text(x,(below(s.z)*100).toFixed(1)+'% below',X(s.z)+(right?14:-14),Y(s.z)-20,{align:right?'left':'right',color:PALE,size:Math.min(34,w*.05),serif:true});}},
  read:s=>[['Raw score',(s.m+s.z*s.sd).toFixed(1)],['Below',(below(s.z)*100).toFixed(2)+'%'],['Above',(100-below(s.z)*100).toFixed(2)+'%'],['Within ±',((2*below(Math.abs(s.z))-1)*100).toFixed(1)+'%']],
  say:s=>Math.abs(Math.abs(s.z)-1)<.04?'Within ±1 SD lies about 68.26% of an ideal normal distribution.':Math.abs(Math.abs(s.z)-2)<.04?'Within ±2 SD lies about 95.44%.':Math.abs(Math.abs(s.z)-3)<.04?'Within ±3 SD lies about 99.73%. The tails never touch the axis.':Math.abs(s.z)<.04?'At the centre, mean, median and mode coincide.':'Change the mean and SD. The raw score moves, but the proportion for this distance stays the same.'},

 {book:S,key:'singh-tmrms-c23-m01-t07',name:'Correlation and Regression',invite:'Shape a cloud of scores',
  about:'Eighty invented people. A sample’s r wobbles around the value you set.',
  controls:[{id:'r',label:'Correlation you ask for',min:-1,max:1,step:.05,value:.6,unit:''}],actions:[['new','Draw a new sample']],
  start:s=>{s.seed=77;},act:s=>{s.seed=1+Math.random()*1e6|0;},step:()=>false,
  data:s=>{if(s.memo?.k===s.r+'|'+s.seed)return s.memo;const g=seeded(s.seed),p=[];for(let i=0;i<80;i++){const a=gauss(g),b=gauss(g);p.push([a,s.r*a+Math.sqrt(1-s.r*s.r)*b]);}const n=p.length,mx=p.reduce((t,q)=>t+q[0],0)/n,my=p.reduce((t,q)=>t+q[1],0)/n;let xy=0,xx=0,yy=0;for(const [a,b] of p){xy+=(a-mx)*(b-my);xx+=(a-mx)**2;yy+=(b-my)**2;}return s.memo={k:s.r+'|'+s.seed,p,mx,my,b:xy/xx,r:xy/Math.sqrt(xx*yy)};},
  draw:(x,w,h,s,e)=>{const d=e.data(s),X=v=>w/2+v*w*.14,Y=v=>h*.46-v*h*.13;line(x,[[w*.06,h*.86],[w*.94,h*.86]],'#ffffff55',1);line(x,[[w*.06,h*.08],[w*.06,h*.86]],'#ffffff55',1);
   for(const [a,b] of d.p){const f=d.my+d.b*(a-d.mx);line(x,[[X(a),Y(b)],[X(a),Y(f)]],'#ffffff1c',1);}for(const [a,b] of d.p)orb(x,X(a),Y(b),Math.max(5,w*.0085),CELL);
   line(x,[[X(-3),Y(d.my+d.b*(-3-d.mx))],[X(3),Y(d.my+d.b*(3-d.mx))]],GOLD,2.5);text(x,'Predictor X →',w*.94,h*.92,{align:'right'});text(x,'Outcome Y',w*.06+10,h*.1);},
  read:(s,e)=>{const d=e.data(s);return [['Sample r',d.r.toFixed(2)],['Shared variance',pct(d.r*d.r)],['Slope b',d.b.toFixed(2)],['People',80]];},
  say:s=>Math.abs(s.r)<.1?'Near zero, r finds no straight-line pattern. It does not rule out a curved one.':Math.abs(s.r)>.85?'A strong association. Confounding, reverse causation or selection could still produce it.':'The line predicts Y from X by keeping squared vertical distances small. It gives an expected value, not a promise.'},

 {book:S,key:'singh-tmrms-c06-m01-t08',name:'Reliability and Validity',invite:'Aim a test at the right construct',
  about:'The ceiling uses the note’s classical formula with a perfectly reliable criterion: √reliability.',
  controls:[{id:'rel',label:'Reliability (consistency)',min:0,max:1,step:.01,value:.81,unit:''},{id:'fit',label:'Measures the intended construct',min:0,max:1,step:.01,value:.4,unit:''}],actions:[['again','Test again']],
  start:s=>{s.seed=9;},act:s=>{s.seed=1+Math.random()*1e6|0;},step:()=>false,
  draw:(x,w,h,s)=>{const c=w*.5,y=h*.46,R=Math.min(w,h)*.38;for(let i=4;i>0;i--){x.beginPath();x.arc(c,y,R*i/4,0,7);x.strokeStyle='#ffffff'+(i%2?'55':'2e');x.lineWidth=1;x.stroke();}orb(x,c,y,R*.07,'#ffffff');text(x,'Intended construct',c,y-R-12,{align:'center',color:GOLD});
   const off=(1-s.fit)*R*.95,X=c+off*.82,Y=y+off*.57,g=seeded(s.seed);for(let i=0;i<34;i++){const k=(1-s.rel)*R*.62+3;orb(x,X+gauss(g)*k,Y+gauss(g)*k,Math.max(5,R*.045),CELL);}line(x,[[c,y],[X,Y]],'#ffffff66',1,[3,5]);ruler(x,c-R,h*.92,R*2,'');},
  read:s=>[['Reliability',s.rel.toFixed(2)],['Validity ceiling',Math.sqrt(s.rel).toFixed(2)],['Validity here',(Math.sqrt(s.rel)*s.fit).toFixed(2)],['Pattern',s.rel>.75?(s.fit>.75?'Both':'Consistent only'):'Scattered']],
  say:s=>s.rel>.75&&s.fit<.5?'Consistent, but about the wrong thing. A reliable measure of an irrelevant trait does not become valid.':s.rel<.5?'A highly unreliable score cannot support precise measurement of a stable construct.':s.fit>.75&&s.rel>.75?'Consistent and on target. Both kinds of evidence support the same interpretation.':'Reliability sets the ceiling. The construct decides how close you come to it.'},

 {book:C,key:'corey9-ch10-m01-h-313-ac55af463',name:'The A-B-C Framework',invite:'Keep the event, change the belief',
  about:'Built on the note’s own illustration. It teaches the framework and is not therapy.',
  controls:[{id:'rigid',label:'How rigid the belief is',min:0,max:100,value:85,unit:'%'}],actions:[['dispute','Dispute the belief']],
  start:s=>{s.goal=null;},act:s=>{s.goal=12;},step:(s,dt)=>{if(s.goal!=null){s.rigid=Math.max(s.goal,Math.round(s.rigid-dt*55));if(s.rigid<=s.goal)s.goal=null;return true;}return false;},
  draw:(x,w,h,s)=>{const y=h*.4,k=s.rigid/100,r=Math.min(w*.13,h*.2),xs=[w*.17,w*.5,w*.83],heat=k>.5?HOT:k>.25?WARM:COOL;tube(x,[[xs[0],y],[xs[1],y]],r*.16,'#6d6880');tube(x,[[xs[1],y],[xs[2],y]],r*(.12+k*.4),k>.5?HOT:k>.25?WARM:COOL);
   [['A','Event','#6d6880',0],['B','Belief',heat,k],['C','Consequence',heat,k]].forEach(([l,n,c,g],i)=>{orb(x,xs[i],y,r*(i?1:.92),i?(k>.5?HOT:k>.25?WARM:COOL):c,g*.3,c,true,i*1.3+k*.6);text(x,l,xs[i],y+2,{size:r*.95,serif:true,color:PALE,align:'center',base:'middle'});text(x,n,xs[i],y+r+26,{align:'center',color:PALE,size:14});});
   const say=[['A disappointing','grade'],k>.5?['“This proves I am','worthless”']:k>.25?['“I really should','have done better”']:['“I wish it were better.','I can prepare differently”'],k>.5?['Debilitating','shame']:k>.25?['Strong','upset']:['Disappointment and','constructive action']];say.forEach((t,i)=>t.forEach((q,j)=>text(x,q,xs[i],y+r+52+j*18,{align:'center',size:Math.min(13.5,w*.026)})));},
  read:s=>[['Event','Unchanged'],['Belief',s.rigid>50?'Rigid demand':s.rigid>25?'Loosening':'Flexible'],['Feeling',s.rigid>50?'Shame':s.rigid>25?'Upset':'Sadness'],['Action',s.rigid>50?'Stuck':s.rigid>25?'Hesitant':'Constructive']],
  say:s=>s.rigid>50?'The event has not changed. The rigid belief is what intensifies the reaction.':s.rigid>25?'Ask whether the belief is logical, supported by evidence and useful.':'Sadness remains. The aim is a flexible preference, not forced positive thinking.'},

 {book:C,key:'corey9-ch09-m01-h-276-145be0d33',name:'Reinforcement, Extinction and Punishment',invite:'Change what follows a behaviour',
  about:'A simple learning rule draws the line. Real behaviour is more variable and depends on context.',
  controls:[],choices:[['pos','Add something wanted'],['neg','Remove something aversive'],['ext','Stop the reinforcement'],['pun','Add something aversive']],actions:[['trial','The behaviour happens'],['ten','Ten more times']],
  start:s=>{s.kind='pos';s.rate=.35;s.log=[.35];s.since=0;},
  act:(s,id)=>{if(['pos','neg','ext','pun'].includes(id)){if(id!==s.kind)s.since=0;s.kind=id;return;}for(let i=0;i<(id==='ten'?10:1);i++){s.since++;if(s.kind==='pos'||s.kind==='neg')s.rate+=(1-s.rate)*.12;else if(s.kind==='pun')s.rate-=s.rate*.14;else s.rate+=s.since<4&&s.rate>.4?.05:-s.rate*.13;s.rate=clamp(s.rate,.03,.98);s.log.push(s.rate);}if(s.log.length>70)s.log=s.log.slice(-70);},step:()=>false,
  draw:(x,w,h,s)=>{const X=i=>w*.07+i/70*w*.88,Y=v=>h*.8-v*h*.62;line(x,[[w*.07,h*.12],[w*.07,h*.8],[w*.95,h*.8]],'#ffffff55',1);text(x,'How often the behaviour occurs',w*.07+10,h*.12);const p=s.log.map((v,i)=>[X(i),Y(v)]);if(p.length>1){x.beginPath();x.moveTo(p[0][0],h*.8);p.forEach(q=>x.lineTo(...q));x.lineTo(p.at(-1)[0],h*.8);x.closePath();const g=x.createLinearGradient(0,h*.2,0,h*.8);g.addColorStop(0,CORAL+'55');g.addColorStop(1,CORAL+'00');x.fillStyle=g;x.fill();line(x,p,CORAL+'88',2);}const up=s.kind==='pos'||s.kind==='neg',R=Math.min(w*.0125,10);p.forEach((q,i)=>i<p.length-1&&orb(x,...q,R*(.55+s.log[i]*.5),CELL));orb(x,...p.at(-1),R*2.6,up?CELL:HOT,.4,up?GOLD:TEAL,true,s.log.length*.3);ruler(x,w*.07,h*.9,w*.5,'Occasions');},
  read:s=>[['Name',{pos:'Positive reinf.',neg:'Negative reinf.',ext:'Extinction',pun:'Punishment'}[s.kind]],['Behaviour',s.kind==='pos'||s.kind==='neg'?'Increases':'Decreases'],['Rate now',pct(s.rate)],['Occasions',s.log.length-1]],
  say:s=>({pos:'Positive reinforcement adds a consequence, and the behaviour increases.',neg:'Negative reinforcement removes something aversive. The behaviour still increases, so it is not punishment.',ext:s.since&&s.since<4?'Notice the brief rise. A temporary increase can occur when reinforcement stops.':'With the reinforcement gone, the response may decline.',pun:'Punishment decreases behaviour. Ethical practice prioritises the least restrictive methods.'})[s.kind]}
 ];
 list.forEach(e=>{const draw=e.draw;e.draw=(...a)=>{use(e.book);draw(...a);};});
 // What each experiment does by itself while it is only being looked at.
 const wave=(t,a,b,p)=>a+(b-a)*(.5-.5*Math.cos(t/p*Math.PI*2)),every=(s,k,t,p)=>{const n=Math.floor(t/p);if(s['_'+k]===n)return -1;s['_'+k]=n;return n;};
 const DEMO=[(s,t,e)=>{const n=every(s,'a',t,2.3);if(n>=0){s.push=n%2?22:9;e.act(s,'send');}},(s,t,e)=>{const n=every(s,'a',t,1.15);if(n>=0){if(n%11===0)s.w=.18;e.act(s,n%11===10?'a':'both');}},
  (s,t,e)=>{if(s.phase==='idle'||s.phase==='done'&&every(s,'b',t,3)>=0)e.act(s,'hold');else if(s.phase==='answer'&&every(s,'c',t,.55)>=0)e.act(s,String(s.items[s.answer.length]));},(s,t)=>{s.time=t*11%118;if(s.time>100)s.time=100;},
  (s,t)=>{s.st=wave(t,14,92,7);s.v=wave(t,38,72,17);},(s,t)=>{s.z=wave(t,-2.2,2.2,9);},(s,t)=>{s.r=Math.round(wave(t,-.92,.92,11)*50)/50;},(s,t)=>{s.fit=wave(t,.1,.98,8);s.rel=wave(t,.45,.94,13);},
  (s,t)=>{s.rigid=wave(t,8,92,8);},(s,t,e)=>{const n=every(s,'a',t,.34);if(n>=0){s.kind=n%62<26?'pos':'ext';if(n%62===26)s.since=0;if(n%62===0){s.rate=.35;s.log=[.35];}e.act(s,'trial');}}];
 list.forEach((e,i)=>{e.demo=DEMO[i];});
 window.PsychDeskExperiments={list,DYE,use,ink:{PALE,MIST,get CORAL(){return CORAL;},get CELL(){return CELL;},get GOLD(){return GOLD;}},text,line,dot,ruler,orb,tube,nerve,callout};
})();
