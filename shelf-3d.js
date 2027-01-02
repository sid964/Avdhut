/* PsychDesk 3D bookshelf: a wave of real books to move along, line up, pull out,
   turn over and open. Loaded only when WebGL is available and motion is allowed;
   the shelf's own links stay on the page and remain the accessible route. */
import {WebGLRenderer,Scene,PerspectiveCamera,AmbientLight,DirectionalLight,CanvasTexture,Color,Group,Mesh,BoxGeometry,
 MeshPhysicalMaterial,MeshStandardMaterial,Vector3,Vector2,Quaternion,Euler,Raycaster,SRGBColorSpace,ACESFilmicToneMapping} from './vendor/three/three.subset.min.js?v=0.160.0-3';

// Titles, counts and passages come from the study companions themselves.
const BOOKS=[
 {
  "id": "biological-psychology-14e",
  "title": "Biological Psychology",
  "author": "James W. Kalat",
  "edition": "14th edition",
  "year": "2024",
  "kind": "Textbook",
  "cover": "biological-psychology-14e.webp",
  "size": [760, 973],
  "board": "#1d2766",
  "ink": "#fbf3e6",
  "depth": 0.2,
  "chapters": 14,
  "modules": 42,
  "headings": 448,
  "about": "Notes on every topic in all 14 chapters: 448 explanations with key points, figures and a glossary.",
  "excerpt": "Biological psychology asks how bodily processes make behavior and experience possible, without assuming that a brain explanation makes social or cognitive explanations irrelevant. It studies neural activity, hormones, genes, development and evolution together.",
  "first": "The Cellular Foundations of Behavior"
 },
 {
  "id": "psychopathology-9e",
  "title": "Psychopathology",
  "author": "Barlow, Durand & Hofmann",
  "edition": "9th edition",
  "year": "2023",
  "kind": "Textbook",
  "cover": "psychopathology-9e.webp",
  "size": [760, 973],
  "board": "#12586b",
  "ink": "#f3f8f7",
  "depth": 0.22,
  "chapters": 16,
  "modules": 78,
  "headings": 588,
  "about": "588 topics across 16 chapters, with 146 original diagrams. Some shorter headings do not have their own note yet.",
  "excerpt": "A psychological disorder is not simply an unusual thought, emotion, or behavior. In this textbook, the starting point is a pattern of psychological dysfunction associated with clinically meaningful suffering or interference in life, understood in its cultural setting. These considerations work together: a person can feel distressed without being mentally disordered, behave unusually without needing treatment, or experience a real difficulty that is too mild to be classified as a disorder.",
  "first": "Psychopathology in Historical Context"
 },
 {
  "id": "singh-research-methods",
  "title": "Tests, Measurements and Research Methods in Behavioural Sciences",
  "short": "Research Methods",
  "author": "A. K. Singh",
  "edition": "",
  "year": "",
  "kind": "Textbook",
  "cover": "singh-research-methods.webp",
  "size": [760, 973],
  "board": "#24444f",
  "ink": "#f6efe1",
  "depth": 0.17,
  "chapters": 24,
  "modules": 24,
  "headings": 246,
  "about": "222 topics across 24 chapters, with worked examples. The notes are still being checked against the book.",
  "excerpt": "Measurement is the rule-governed assignment of numerals to attributes of persons, events or objects. Evaluation is a different operation: it judges what those results mean in relation to a standard. Singh introduces this distinction through Tyler and Nunnally's definitions, emphasizing that measuring a person does not mean quantifying the whole person. A numerical description becomes meaningful only when the rule connecting an observed performance to a score is specified.",
  "first": "Introduction to Measurement"
 },
 {
  "id": "dsm5-2013",
  "title": "DSM-5",
  "author": "American Psychiatric Association",
  "edition": "5th edition",
  "year": "2013",
  "kind": "Reference manual",
  "cover": "dsm5-2013.webp",
  "size": [760, 973],
  "board": "#ece6d8",
  "ink": "#26282a",
  "depth": 0.26,
  "chapters": 37,
  "modules": 441,
  "headings": 3009,
  "about": "428 topics from the 2013 manual, with 15 original diagrams. For study, not for diagnosis.",
  "excerpt": "The DSM-5 revision aimed to improve the usefulness and reliability of mental-disorder classification for clinical work, research and public health. A diagnostic classification is a shared descriptive language, not a complete theory of psychological causation.",
  "first": "Introduction"
 },
 {
  "id": "counseling-psychotherapy-corey-9e",
  "title": "Theory and Practice of Counseling and Psychotherapy",
  "short": "Counseling and Psychotherapy",
  "author": "Gerald Corey",
  "edition": "9th edition",
  "year": "2013",
  "kind": "Textbook",
  "cover": "counseling-psychotherapy-corey-9e.webp",
  "size": [760, 973],
  "board": "#2f5446",
  "ink": "#f6eedc",
  "depth": 0.16,
  "chapters": 16,
  "modules": 16,
  "headings": 690,
  "about": "290 topics across 16 chapters, from psychoanalysis to family therapy. Full cases and tables are in the book itself.",
  "excerpt": "Learning a counseling theory means developing a coherent explanation of how problems develop, what maintains them, and what a therapist can do to support change. Corey presents eleven approaches, not as a competition for one universally correct model, but as frameworks whose value depends on their assumptions, the client, and the context.",
  "first": "Introduction and Overview"
 },
 {
  "id": "abnormal-psychology-butcher",
  "title": "Abnormal Psychology",
  "author": "Butcher, Hooley, Mineka & Dwivedi",
  "edition": "",
  "year": "2017",
  "kind": "Textbook",
  "cover": "abnormal-psychology-butcher.webp",
  "size": [760, 973],
  "board": "#6a2733",
  "ink": "#fbeee9",
  "depth": 0.2,
  "chapters": 17,
  "modules": 17,
  "headings": 90,
  "about": "90 topics in 17 chapters, from assessment and the causes of disorder to therapy and the law.",
  "excerpt": "Deciding what counts as abnormal is a judgement that depends on several clues taken together. This chapter covers those clues, how common disorders are, who treats them, and how researchers study them.",
  "first": "Abnormal Psychology: An Overview"
 },
 {
  "id": "social-psychology-branscombe-baron-14e",
  "title": "Social Psychology",
  "author": "Branscombe & Baron",
  "edition": "14th edition",
  "year": "2017",
  "kind": "Textbook",
  "cover": "social-psychology-branscombe-baron-14e.webp",
  "size": [760, 973],
  "board": "#a8482a",
  "ink": "#fff3e6",
  "depth": 0.17,
  "chapters": 12,
  "modules": 12,
  "headings": 71,
  "about": "71 topics in 12 chapters, from social cognition and attitudes to groups and well-being.",
  "excerpt": "Social psychology studies how people think, feel and act in social situations. It uses scientific methods because common sense about people is often contradictory.",
  "first": "Social Psychology: The Science of the Social Side of Life"
 },
 {
  "id": "cognitive-psychology-sternberg-6e",
  "title": "Cognitive Psychology",
  "author": "Sternberg & Sternberg",
  "edition": "6th edition",
  "year": "2012",
  "kind": "Textbook",
  "cover": "cognitive-psychology-sternberg-6e.webp",
  "size": [760, 973],
  "board": "#3b3166",
  "ink": "#f3efff",
  "depth": 0.18,
  "chapters": 12,
  "modules": 12,
  "headings": 71,
  "about": "71 topics in 12 chapters, from perception and memory to language and reasoning.",
  "excerpt": "Cognitive psychology studies how people perceive, learn, remember and think about information. Its history shows ideas developing through thesis, antithesis and synthesis.",
  "first": "Introduction to Cognitive Psychology"
 },
 {
  "id": "biopsychology-pinel-11e",
  "title": "Biopsychology",
  "author": "Pinel & Barnes",
  "edition": "11th edition",
  "year": "2021",
  "kind": "Textbook",
  "cover": "biopsychology-pinel-11e.webp",
  "size": [760, 973],
  "board": "#191c22",
  "ink": "#f3efe8",
  "depth": 0.18,
  "chapters": 18,
  "modules": 18,
  "headings": 100,
  "about": "100 topics in 18 chapters, from the neuron to hunger, sleep, language and psychiatric disorder.",
  "excerpt": "Biopsychology is the scientific study of the biology of behaviour. It is one of the fields that together make up neuroscience.",
  "first": "Biopsychology as a Neuroscience"
 },
 {
  "id": "psychology-ciccarelli-5e",
  "title": "Psychology",
  "author": "Ciccarelli & White",
  "edition": "5th edition",
  "year": "2018",
  "kind": "Textbook",
  "cover": "psychology-ciccarelli-5e.webp",
  "size": [760, 973],
  "board": "#dda63f",
  "ink": "#22252b",
  "depth": 0.21,
  "chapters": 15,
  "modules": 15,
  "headings": 89,
  "about": "89 topics in 15 chapters, from research methods to therapy.",
  "excerpt": "Psychology is the scientific study of behaviour and mental processes. Its goals are to describe, explain, predict and control.",
  "first": "The Science of Psychology"
 },
 {
  "id": "icd-11-cddr",
  "title": "ICD-11 Clinical Descriptions and Diagnostic Requirements",
  "short": "ICD-11 CDDR",
  "author": "World Health Organization",
  "edition": "",
  "year": "2024",
  "kind": "Manual",
  "cover": "icd-11-cddr.webp",
  "size": [760, 973],
  "board": "#dfe6e6",
  "ink": "#1d2a33",
  "depth": 0.22,
  "chapters": 20,
  "modules": 20,
  "headings": 74,
  "about": "74 topics in 20 sections, with essential features and boundaries for each group of disorders. For study, not diagnosis.",
  "excerpt": "The CDDR gives clinicians descriptions and diagnostic requirements for ICD-11 mental, behavioural and neurodevelopmental disorders. It supports clinical judgement and does not replace it.",
  "first": "Using the CDDR in Clinical Settings"
 },
 {
  "id": "short-textbook-psychiatry-ahuja-7e",
  "title": "A Short Textbook of Psychiatry",
  "author": "Niraj Ahuja",
  "edition": "7th edition",
  "year": "2011",
  "kind": "Textbook",
  "cover": "short-textbook-psychiatry-ahuja-7e.webp",
  "size": [760, 973],
  "board": "#54402f",
  "ink": "#fbf0e0",
  "depth": 0.13,
  "chapters": 21,
  "modules": 21,
  "headings": 105,
  "about": "105 topics in 21 chapters, from history taking to treatment and the law. This edition uses ICD-10 names. For study, not diagnosis.",
  "excerpt": "Psychiatry studies the diagnosis, treatment and prevention of mental disorders. Classification in this book follows ICD-10, with DSM-IV-TR for comparison.",
  "first": "Diagnosis and Classification in Psychiatry"
 }
];

const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
const N=BOOKS.length,COPIES=N*2,BOOK_H=1.5,SANS='Manrope, system-ui, sans-serif',MONO='ui-monospace, "SF Mono", Menlo, Consolas, monospace';
const pad=n=>String(n).padStart(2,'0'),turn=n=>((n%N)+N)%N;
const icon=d=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>';
const make=(tag,name,html='')=>{const el=document.createElement(tag);el.className=name;el.innerHTML=html;return el;};
const esc=text=>{const el=document.createElement('i');el.textContent=text;return el.innerHTML;};

export async function mountShelf({main,engine,onReady}) {
 // --- Page furniture ---------------------------------------------------------
 const stage=make('div','shelf3d','<canvas tabindex="0" role="img"></canvas>'+
  '<div class="shelf3d-tag" aria-hidden="true"><span></span><em></em></div>'+
  '<div class="shelf3d-info"><p class="shelf3d-meta"></p><h2 class="shelf3d-title"></h2><p class="shelf3d-about"></p><div class="shelf3d-go"><a class="primary shelf3d-open">Open study notes</a><button type="button" data-shelf="look">Look inside</button></div></div>'+
  '<div class="shelf3d-tools"><button type="button" data-shelf="index">Index</button>'+
  '<div class="shelf3d-views" role="group" aria-label="Arrange the books"><button type="button" data-shelf="wave" aria-pressed="true">Wave</button><button type="button" data-shelf="line" aria-pressed="false">Shelf</button></div>'+
  '<button type="button" class="shelf3d-icon" data-shelf="random" aria-label="Random book">'+icon('<path d="M4 7h3c5 0 5 10 10 10h3M4 17h3c2 0 3-1.5 4-3M13 10c1-1.5 2-3 4-3h3M18 4l3 3-3 3M18 14l3 3-3 3"/>')+'</button>'+
  '<button type="button" class="shelf3d-icon" data-shelf="previous" aria-label="Previous book">'+icon('<path d="M19 12H5M11 6l-6 6 6 6"/>')+'</button>'+
  '<button type="button" class="shelf3d-icon" data-shelf="next" aria-label="Next book">'+icon('<path d="M5 12h14M13 6l6 6-6 6"/>')+'</button></div>'+
  '<p class="shelf3d-live" aria-live="polite"></p>'+
  '<div class="shelf3d-index" role="dialog" aria-label="Book index" hidden><button type="button" data-shelf="index">Close</button><ol>'+
  BOOKS.map((b,i)=>'<li><button type="button" data-go="'+i+'"><span>'+pad(i+1)+'</span><b>'+esc(b.title)+'</b><span>'+esc(b.author)+'</span></button></li>').join('')+'</ol></div>');
 const detail=make('div','shelf3d-detail','<div class="shelf3d-scroll" tabindex="-1">'+
  '<section class="shelf3d-hero" aria-label="The book. Drag sideways to turn it."></section>'+
  '<section class="shelf3d-sample"><div class="shelf3d-spot" data-spot="1"></div><h2></h2><p class="shelf3d-by"></p>'+
  '<div class="shelf3d-bars" role="slider" tabindex="0" aria-label="Opening passage" aria-valuemin="0" aria-valuemax="100"></div>'+
  '<div class="shelf3d-play"><button type="button" data-shelf="restart">Start again</button><button type="button" data-shelf="play">Read the opening</button></div>'+
  '<p class="shelf3d-excerpt"></p></section>'+
  '<section class="shelf3d-specs"><p></p><dl></dl><div class="shelf3d-spot" data-spot="2"></div></section>'+
  '<section class="shelf3d-end"><h3></h3><dl></dl><a class="shelf3d-read">Open study notes</a></section></div>'+
  '<div class="shelf3d-bar"><button type="button" data-shelf="back">← Back</button><button type="button" data-shelf="open" aria-pressed="false">Open the cover</button><a class="shelf3d-read">Open study notes</a></div>');
 detail.hidden=true;detail.setAttribute('role','dialog');detail.setAttribute('aria-modal','true');
 const $=(q,root=stage)=>root.querySelector(q),d=q=>$(q,detail);
 const canvas=$('canvas'),scroller=d('.shelf3d-scroll'),index=$('.shelf3d-index');
 document.body.append(detail);

 // --- Renderer ---------------------------------------------------------------
 const renderer=new WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
 renderer.outputColorSpace=SRGBColorSpace;renderer.toneMapping=ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.setClearColor(0,0);
 const scene=new Scene(),camera=new PerspectiveCamera(30,1,.1,100);camera.position.z=10;
 const light=(color,power,x,y,z)=>{const l=new DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l);};
 scene.add(new AmbientLight(0xffffff,.72));light(0xffffff,2.5,-3,5,7);light(0xbfd4ff,1.4,6,2,-5);light(0xffe9d0,.6,5,-3,6);
 let width=1,height=1,unit=1,small=false,full=false,stageH=1,handover=null,arriving=true;
 function size(){
  const box=full?{width:document.documentElement.clientWidth,height:innerHeight}:stage.getBoundingClientRect();
  if(!box.width||!box.height)return;
  width=box.width;height=box.height;if(!full)stageH=height;small=width<760||width<=height;
  renderer.setPixelRatio(Math.min(devicePixelRatio,small?1.75:2));renderer.setSize(width,height,false);
  camera.aspect=width/height;camera.updateProjectionMatrix();unit=20*Math.tan(camera.fov*Math.PI/360)/height;if(!full)measure();if(handover)matchCovers();else wake();
 }

 // --- Drawn surfaces ---------------------------------------------------------
 await Promise.all([document.fonts.load('600 40px Manrope'),document.fonts.load("300 40px 'PsychDesk Display'")]).catch(()=>{});
 const surface=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new CanvasTexture(c);t.colorSpace=SRGBColorSpace;t.anisotropy=8;return t;};
 const lines=(x,text,max)=>{const out=[];let line='';for(const word of text.split(' ')){const next=line?line+' '+word:word;if(x.measureText(next).width>max&&line){out.push(line);line=word;}else line=next;}out.push(line);return out;};
 const fore=across=>surface(across?64:512,across?512:64,(x,w,h)=>{x.fillStyle='#efe7d6';x.fillRect(0,0,w,h);for(let i=0;i<(across?w:h);i+=2){x.fillStyle='rgba(110,92,62,'+(.1+Math.random()*.22)+')';across?x.fillRect(i,0,1,h):x.fillRect(0,i,w,1);}});
 const edges=fore(true),heads=fore(false),plain=surface(8,8,x=>{x.fillStyle='#e9e1cf';x.fillRect(0,0,8,8);});
 const spine=b=>surface(192,1024,(x,w,h)=>{
  x.fillStyle=b.board;x.fillRect(0,0,w,h);x.fillStyle='#ffffff14';x.fillRect(0,0,10,h);x.fillStyle='#0003';x.fillRect(w-12,0,12,h);
  x.save();x.translate(w/2,64);x.rotate(Math.PI/2);x.fillStyle=b.ink;x.textBaseline='middle';let s=64;const name=b.short||b.title;
  do x.font='600 '+s+'px '+SANS;while(x.measureText(name).width>560&&(s-=2)>28);
  x.fillText(name,0,0);x.font='500 25px '+SANS;x.globalAlpha=.85;const a=b.author.split(',')[0].replace('American Psychiatric Association','APA');x.fillText(a,h-150-x.measureText(a).width,0);x.restore();
  x.fillStyle=b.ink;x.font='500 50px Georgia,serif';x.textAlign='center';x.fillText('ψ',w/2,h-40);});
 const back=b=>surface(700,900,(x,w,h)=>{
  x.fillStyle=b.board;x.fillRect(0,0,w,h);x.fillStyle=b.ink;x.font='600 34px '+SANS;let y=120;for(const l of lines(x,b.short||b.title,w-140)){x.fillText(l,70,y);y+=44;}
  x.globalAlpha=.88;x.font='400 23px '+SANS;y+=26;for(const l of lines(x,b.about,w-140)){x.fillText(l,70,y);y+=34;}
  x.globalAlpha=1;x.font='500 20px '+SANS;x.fillText('PsychDesk study notes',70,h-84);x.fillText(b.chapters+' chapters · '+b.modules+' modules',70,h-54);});
 const page=b=>surface(700,900,(x,w,h)=>{
  x.fillStyle='#f4eedf';x.fillRect(0,0,w,h);const g=x.createLinearGradient(0,0,100,0);g.addColorStop(0,'#3c281447');g.addColorStop(1,'#3c281400');x.fillStyle=g;x.fillRect(0,0,100,h);
  x.fillStyle='#1b1712';x.textAlign='center';x.font='500 22px '+SANS;x.fillText(b.author,w/2,150);
  const long=b.title.length>30;x.font="300 "+(long?54:78)+"px 'PsychDesk Display',Georgia,serif";let y=280;for(const l of lines(x,b.title,w-150)){x.fillText(l,w/2,y);y+=long?62:84;}
  x.font='italic 400 25px Georgia,serif';x.fillText([b.edition,b.year].filter(Boolean).join(' · '),w/2,y+12);x.fillRect(w/2-20,y+50,40,2);
  x.font='500 20px '+SANS;x.fillText('Begins with',w/2,h-190);x.font='italic 400 27px Georgia,serif';let f=h-150;for(const l of lines(x,b.first,w-180)){x.fillText(l,w/2,f);f+=34;}});
 const image=src=>{const i=new Image();i.src=src;return i.decode().then(()=>i,()=>null);};
 // The page keeps answering between one book and the next.
 const breathe=()=>new Promise(done=>setTimeout(done,0));
 const printed=art=>{const t=new CanvasTexture(art);t.colorSpace=SRGBColorSpace;t.anisotropy=8;return t;};
 // Covers without artwork keep the printed-title design the shelf already uses.
 const cover=(b,art)=>art?printed(art):surface(760,973,(x,w,h)=>{
  x.fillStyle=b.board;x.fillRect(0,0,w,h);x.fillStyle=b.ink;x.font='600 23px '+SANS;x.fillText([b.edition,b.year].filter(Boolean).join(' · '),74,104);
  x.font="300 82px 'PsychDesk Display',Georgia,serif";const all=lines(x,b.title,w-140);let y=h/2-all.length*41+60;for(const l of all){x.fillText(l,72,y);y+=84;}
  x.font='600 23px '+SANS;x.fillText(b.author,74,h-76);});

 // --- Books ------------------------------------------------------------------
 const board=o=>small?new MeshStandardMaterial({roughness:.6,...o}):new MeshPhysicalMaterial({roughness:.62,clearcoat:.28,clearcoatRoughness:.5,...o});
 const paper=o=>new MeshStandardMaterial({roughness:.95,...o});
 small=innerWidth<760;
 const art=await Promise.all(BOOKS.map(b=>b.cover?image('book-covers/'+b.cover):null));
 // The back cover and title page are out of sight on the shelf, so they are drawn once the shelf has settled (dress).
 const cloth=b=>surface(8,8,x=>{x.fillStyle=b.board;x.fillRect(0,0,8,8);}),kits=[];
 for(const [i,b] of BOOKS.entries()){
  kits.push({w:BOOK_H*(b.size?b.size[0]/b.size[1]:760/973),edge:board({color:new Color(b.board)}),front:board({map:cover(b,art[i])}),spine:board({map:spine(b)}),back:board({map:cloth(b)}),page:paper({map:plain}),dressed:false});
  await breathe();
 }
 function dress(i){const k=kits[i],b=BOOKS[i];if(k.dressed)return;k.dressed=true;k.back.map.dispose();k.back.map=back(b);k.page.map=page(b);}
 function dressAll(i=0){if(gone||i>=N)return;const next=()=>{dress(i);dressAll(i+1);};window.requestIdleCallback?requestIdleCallback(next,{timeout:2000}):setTimeout(next,60);}
 const inner=paper({map:plain}),fibre=paper({color:0xe9e1cf}),side=paper({map:edges}),head=paper({map:heads});
 function build(copy){
  const b=BOOKS[copy%N],k=kits[copy%N],g=new Group(),t=.014,D=b.depth,e=k.edge;
  const front=new Mesh(new BoxGeometry(k.w,BOOK_H,t),[e,e,e,e,k.front,inner]);front.position.x=k.w/2;
  const hinge=new Group();hinge.position.set(-k.w/2,0,D/2-t/2);hinge.add(front);g.add(hinge);
  const rear=new Mesh(new BoxGeometry(k.w,BOOK_H,t),[e,e,e,e,inner,k.back]);rear.position.z=-D/2+t/2;
  const bone=new Mesh(new BoxGeometry(t,BOOK_H,D),[inner,k.spine,e,e,e,e]);bone.position.x=-k.w/2+t/2;
  const block=new Mesh(new BoxGeometry(k.w-.05,BOOK_H-.06,D-2*t-.004),[side,fibre,head,head,k.page,fibre]);block.position.x=-.012;
  g.add(rear,bone,block);
  g.userData={copy,book:copy%N,w:k.w,hinge,open:0,openTo:0,hover:0,want:false,
   fall:new Vector3((Math.random()-.5)*5,-(7+Math.random()*5),(Math.random()-.5)*4),spin:new Quaternion().setFromEuler(new Euler(Math.random()*3,Math.random()*3,Math.random()*3))};
  g.traverse(o=>{o.userData.copy=copy;});scene.add(g);return g;
 }
 const groups=Array.from({length:COPIES},(_,i)=>build(i));

 // --- Where everything stands -------------------------------------------------
 let at=0,to=0,layout=0,layoutTo=0,mode='browse',depth=0,yaw=0,yawTo=0,yawSpeed=0,idle=0,active=0,chosen=null;
 let drag=null,turnDrag=null,hover=-1,origin={x:0,y:0,h:1};
 const e=new Euler(),q=new Quaternion(),tq=new Quaternion(),tp=new Vector3(),ts=new Vector3(),v=new Vector3(),wp=new Vector3(),wq=new Quaternion(),sp=new Vector3(),sq=new Quaternion();
 const offset=copy=>{let o=copy-at;o=((o+COPIES/2)%COPIES+COPIES)%COPIES-COPIES/2;return o;}; // an endless row
 let air={k:1,x:0,y:0}; // How much smaller and higher the wave stands, so that no cover is under the words (clearWords).
 const waveSize=()=>(small?1.12:1.26)*air.k;
 function wave(o,P,Q){const k=small?.52:1,a=clamp(1-Math.abs(o)),room=o<0?-.5*clamp(-o):.1*clamp(o);P.set((o*1.16+.24+room)*k,(-o*.4+.16*a)*k+(small?.05:-.3),-o*1.4+.8*a).multiplyScalar(air.k);const near=1-P.z/camera.position.z;P.x+=air.x*near;P.y+=air.y*near;e.set(-.2+.06*a,-.72+.2*a,-.34+.1*a,'YXZ');Q.setFromEuler(e);}
 // The shelf: each book stands once, spine to spine, in the space between the page title and the words below.
 // Books touch, because through a gap the edge of the next cover shows as a coloured sliver.
 const near=copy=>{const o=offset(copy);return o>-N/2&&o<=N/2;},PULL=.09,starts=[],total=BOOKS.reduce((x,b)=>{starts.push(x+b.depth/2);return x+b.depth+.004;},0);
 let fit={k:1,y:0};
 function measure(){
  const info=$('.shelf3d-info'),heading=$('.shelf3d-title'),about=$('.shelf3d-about'),was=[heading.textContent,about.textContent,heading.classList.contains('is-long')],longest=key=>BOOKS.reduce((x,b)=>b[key].length>x.length?b[key]:x,'');
  heading.textContent=longest('title');about.textContent=longest('about');heading.classList.add('is-long');
  const wave=!stage.classList.contains('is-line');stage.classList.add('is-line');const top=stage.getBoundingClientRect().top,header=stage.parentElement?.querySelector('.desk-bookshelf-header')?.getBoundingClientRect(),floor=info.getBoundingClientRect().top-top-22;
  [heading.textContent,about.textContent]=was;heading.classList.toggle('is-long',was[2]);if(wave)stage.classList.remove('is-line');
  const ceiling=(header?header.bottom-top:0)+26,room=Math.max(120,floor-ceiling);
  const k=Math.min((width-(small?28:88))*unit/(total+PULL*2),room*unit/BOOK_H);
  fit={k,y:(height/2-floor)*unit+BOOK_H*k/2,step:total*k/N/unit};
  clearWords();
 }
 // The wave stands in the room between the page title and the words below it. Those are as tall as the longest name
 // makes them, so the place is the same for every book and nothing jumps from one to the next. It moves up or down
 // first, then aside, and gets smaller only when that is not enough.
 function clearWords(){
  const home=stage.getBoundingClientRect(),info=[title,$('.shelf3d-meta'),$('.shelf3d-about')],was=info.map(el=>el.innerHTML),long=title.classList.contains('is-long'),GAP=small?8:14;
  const boxes=el=>{const r=document.createRange();r.selectNodeContents(el);return [...r.getClientRects()].filter(b=>b.width&&b.height).map(b=>({left:b.left-home.left-GAP,right:b.right-home.left+GAP,top:b.top-home.top-GAP,bottom:b.bottom-home.top}));};
  const all=[...stage.querySelectorAll('.shelf3d-go,.shelf3d-tools')].flatMap(boxes);
  for(const b of BOOKS){words(b);all.push(...info.flatMap(boxes));}
  info.forEach((el,i)=>{el.innerHTML=was[i];});title.classList.toggle('is-long',long);
  // A box behind a higher and wider one adds nothing.
  const below=all.filter((a,i)=>!all.some((b,j)=>j!==i&&b.top<=a.top&&b.left<=a.left&&b.right>=a.right&&(j<i||b.top<a.top||b.left<a.left||b.right>a.right)));
  const name=stage.parentElement?.querySelector('.desk-bookshelf-header h1'),above=name?boxes(name).map(r=>({...r,bottom:r.bottom-(r.bottom-r.top-GAP)*.12})):[]; // The letters end above their line.
  const W=Math.max(...kits.map(k=>k.w)),D=Math.max(...BOOKS.map(b=>b.depth)),corner=Array.from({length:8},()=>new Vector3());
  // How far the books must go up to leave the words, and how far they can before they reach the title.
  const fits=(k,x)=>{
   air={k,x,y:0};let need=-1e9,room=1e9;const s=waveSize();
   for(let o=-3;o<=N;o++){
    wave(o,v,q);
    corner.forEach((c,i)=>{c.set((i&1?.5:-.5)*W*s,(i&2?.5:-.5)*BOOK_H*s,(i&4?.5:-.5)*D*s).applyQuaternion(q).add(v);const f=camera.position.z/(camera.position.z-c.z)/unit;c.set(width/2+c.x*f,height/2-c.y*f,0);});
    for(let i=0;i<8;i++)for(let j=0;j<i;j++){
     const a=corner[i].x<corner[j].x?corner[i]:corner[j],b=a===corner[i]?corner[j]:corner[i],at=x=>mix(a.y,b.y,clamp((x-a.x)/Math.max(1e-6,b.x-a.x)));
     const over=(r,test)=>{const l=Math.max(a.x,r.left,0),e=Math.min(b.x,r.right,width);if(l<=e){test(at(l));test(at(e));}};
     for(const r of below)over(r,y=>{need=Math.max(need,y-r.top);});
     for(const r of above)over(r,y=>{room=Math.min(room,y-r.bottom);});
    }
   }
   air.y=Math.max(need,Math.min(0,room))*unit;return need<=room;
  };
  for(let k=1;k>=.7;k-=.02)for(let x=0;x<=width*.1;x+=width*.02)if(fits(k,-x*unit))return;
  fits(.7,0);
 }
 function line(o,P,Q,book){
  const k=fit.k,out=i=>{let far=Math.abs(i-turn(at));far=Math.min(far,N-far);return clamp(1-far);},a=out(book);let push=0;
  for(let i=0;i<N;i++)push+=i<book?out(i):i>book?-out(i):0;
  P.set((starts[book]-total/2+push*PULL)*k,fit.y+.05*a*k,(.12*a-kits[book].w/2)*k);e.set(0,Math.PI/2,0);Q.setFromEuler(e);return k;
 }
 const spot=n=>{const r=d('[data-spot="'+n+'"]').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,h:r.height};};
 function place(dt){
  const ease=1-Math.exp(-dt*(arriving?4.6:7.5)),scrolled=scroller.scrollTop,map=full?origin.h/height:1;
  const R1=depth>0?spot(1):null,R2=depth>0?spot(2):null;let moving=false;
  for(const g of groups){
   const u=g.userData,o=offset(u.copy);wave(o,wp,wq);const sk=line(o,sp,sq,u.book);g.visible=near(u.copy)||layout<.15||u.copy===chosen;
   tp.lerpVectors(wp,sp,layout);tq.slerpQuaternions(wq,sq,layout);let s=mix(waveSize(),sk,layout)*(1+u.hover*.04);tp.y+=u.hover*mix(.07,.03,layout);
   if(full){tp.multiplyScalar(map);tp.x+=(origin.x-width/2)*unit;tp.y-=(origin.y-height/2)*unit;s*=map;}
   ts.setScalar(s);
   if(depth>0&&u.copy===chosen){
    const p1=smooth(clamp(scrolled/(height*.8))),p2=smooth(clamp((height*.92-R2.y)/(height*.42)));
    const x=mix(mix(width/2+smooth(u.open)*height*(small?.02:.6*.2)*(1-p1),R1.x,p1),R2.x,p2),y=mix(mix(height*.47,R1.y,p1),R2.y,p2),h=mix(mix(height*(small?.46:.6),R1.h,p1),R2.h,p2);
    v.set((x-width/2)*unit,-(y-height/2)*unit,0);tp.lerp(v,depth);ts.setScalar(mix(s,h*unit/BOOK_H,depth));
    e.set(.06*(1-p1)+.25*p2,yaw+idle*p2-.35*(1-p1)*(1-p2),0,'YXZ');tq.slerp(q.setFromEuler(e),depth);u.openTo=u.want&&p1<.15?1:0;
    if(p2>.01)moving=true;
   }else if(depth>0){v.copy(tp).add(u.fall);tp.lerp(v,depth);tq.slerp(u.spin,depth*.6);u.openTo=0;}
   else u.openTo=0;
   // A book that wraps round the end of the row is off screen; it does not cross it.
   if(g.position.distanceToSquared(tp)>60&&mode==='browse'&&!full){g.position.copy(tp);g.quaternion.copy(tq);}
   if(g.position.distanceToSquared(tp)>1e-6||Math.abs(g.quaternion.dot(tq))<.999999||Math.abs(u.open-u.openTo)>.001)moving=true;
   if(arriving&&Math.abs(o)<.5&&g.position.distanceToSquared(tp)<.002)arriving=false;
   g.position.lerp(tp,ease);g.quaternion.slerp(tq,ease);g.scale.lerp(ts,ease);
   u.open+=(u.openTo-u.open)*(1-Math.exp(-dt*5));u.hinge.rotation.y=-2.55*smooth(u.open);
  }
  return moving;
 }

 // --- Words -------------------------------------------------------------------
 const title=$('.shelf3d-title');let shuffle=0;
 function scramble(text){
  cancelAnimationFrame(shuffle);const pool='ABCDEFGHIKLMNOPRSTUVWYabcdefghiklmnoprstuvy';let frame=0;
  title.setAttribute('aria-label',text);
  const step=()=>{frame++;const n=Math.min(text.length,Math.floor(frame*Math.max(1.4,text.length/26)));title.textContent=text.slice(0,n)+[...text.slice(n)].map(c=>c===' '?' ':pool[Math.random()*pool.length|0]).join('');if(n<text.length)shuffle=requestAnimationFrame(step);};step();
 }
 function words(b){
  title.textContent=b.title;title.classList.toggle('is-long',b.title.length>26);$('.shelf3d-about').textContent=b.about;
  $('.shelf3d-meta').innerHTML='<b>'+pad(BOOKS.indexOf(b)+1)+' / '+pad(N)+'</b><span>'+esc(b.author)+'</span><span>'+[b.edition,b.year].filter(Boolean).join(' · ')+'</span>';
 }
 function show(i,quiet){
  active=i;const b=BOOKS[i];new Image().src='./book-covers/'+b.id+'.webp'; // Ready before the book is opened.
  words(b);if(quiet)title.setAttribute('aria-label',b.title);else scramble(b.title);
  $('.shelf3d-open').href='./'+b.id+'.html';$('.shelf3d-open').setAttribute('aria-label','Open study notes: '+b.title);$('.shelf3d-tag span').textContent=b.chapters+' chapters to explore';$('.shelf3d-tag em').textContent=b.kind+' · '+b.modules+' modules';
  canvas.setAttribute('aria-label',b.title+', '+b.author+'. Book '+(i+1)+' of '+N+'. Use the left and right arrow keys to move along the row and Enter to take the book out.');
  if(!quiet)$('.shelf3d-live').textContent=b.title;
 }
 function go(target){to=target;wake();}
 function goBook(i){const from=Math.round(to);let move=i-turn(from);if(move>N/2)move-=N;if(move<-N/2)move+=N;go(from+move);}
 function arrange(value){layoutTo=value;stage.classList.toggle('is-line',!!value);measure();$('[data-shelf=wave]').setAttribute('aria-pressed',String(!value));$('[data-shelf=line]').setAttribute('aria-pressed',String(!!value));wake();}
 function toggleIndex(on=index.hidden){index.hidden=!on;if(on)index.querySelector('button').focus();else $('[data-shelf=index]').focus({preventScroll:true});}

 // --- Take a book out ----------------------------------------------------------
 const SECONDS=24;let time=0,reading=false;
 function readUI(){
  const p=time/SECONDS,bars=d('.shelf3d-bars').children,words=d('.shelf3d-excerpt').children,n=Math.round(p*words.length);
  for(let i=0;i<bars.length;i++)bars[i].classList.toggle('on',i/bars.length<p);for(let i=0;i<words.length;i++)words[i].classList.toggle('on',i<n);
  d('.shelf3d-bars').setAttribute('aria-valuenow',String(Math.round(p*100)));d('[data-shelf=play]').textContent=reading?'Pause':'Read the opening';
 }
 function cover3(){const u=groups[chosen].userData;u.want=!u.want;if(u.want){yawTo=Math.round(yawTo/(Math.PI*2))*Math.PI*2+.5;yawSpeed=0;scroller.scrollTo({top:0,behavior:'instant'});}const b=d('[data-shelf=open]');b.textContent=u.want?'Close the cover':'Open the cover';b.setAttribute('aria-pressed',String(u.want));wake();}
 let returnFocus=null;
 function expand(on){ // The canvas leaves the page for the full window, in place.
  if(on===full)return;
  if(on){const r=stage.getBoundingClientRect();origin={x:r.left+r.width/2,y:r.top+r.height/2,h:r.height};}
  const before=on?null:origin,ratio=on?origin.h/innerHeight:innerHeight/origin.h;
  const old=unit,W=width,H=height;full=on;canvas.classList.toggle('is-full',on);(on?detail:stage).prepend(canvas);size();
  for(const g of groups){
   if(on){g.position.multiplyScalar(ratio);g.position.x+=(origin.x-width/2)*unit;g.position.y-=(origin.y-height/2)*unit;}
   else{g.position.x-=(before.x-W/2)*old;g.position.y+=(before.y-H/2)*old;g.position.multiplyScalar(ratio);}
   g.scale.multiplyScalar(ratio);
  }
 }
 function enter(){
  if(mode!=='browse')return;
  to=Math.round(at);chosen=((to%COPIES)+COPIES)%COPIES;dress(chosen%N);const b=BOOKS[chosen%N],u=groups[chosen].userData;
  returnFocus=document.activeElement;mode='detail';u.want=false;yaw=0;yawTo=-Math.PI*2;yawSpeed=0;reading=false;time=0;hover=-1;
  detail.setAttribute('aria-label',b.title);d('.shelf3d-sample h2').textContent=b.title;d('.shelf3d-by').textContent=b.author+' · from “'+b.first+'”';
  d('.shelf3d-excerpt').innerHTML=b.excerpt.split(' ').map(w=>'<span>'+esc(w)+'</span>').join(' ');
  let seed=chosen*97+13;d('.shelf3d-bars').innerHTML=Array.from({length:small?56:96},()=>{seed=seed*16807%2147483647;return '<i style="height:'+(18+seed%1000/1000*82)+'%"></i>';}).join('');
  const rows=list=>list.filter(r=>r[1]).map(r=>'<div><dt>'+r[0]+'</dt><dd>'+esc(String(r[1]))+'</dd></div>').join('');
  d('.shelf3d-specs p').textContent=b.about;d('.shelf3d-specs dl').innerHTML=rows([['Author',b.author],['Edition',b.edition],['Published',b.year],['Type',b.kind],['Begins with',b.first]]);
  const name=d('.shelf3d-end h3');name.textContent=b.short||b.title;name.style.fontSize='';d('.shelf3d-end dl').innerHTML=rows([['Chapters',b.chapters],['Study modules',b.modules],['Indexed headings',b.headings.toLocaleString()]]);
  for(const a of detail.querySelectorAll('.shelf3d-read'))a.href='./'+b.id+'.html';
  const open=d('[data-shelf=open]');open.textContent='Open the cover';open.setAttribute('aria-pressed','false');
  detail.hidden=false;scroller.scrollTop=0;
  const longest=name.scrollWidth/name.clientWidth;if(longest>1)name.style.setProperty('font-size',parseFloat(getComputedStyle(name).fontSize)/longest*.98+'px','important');
  expand(true);document.querySelector('.app-shell').inert=true;document.documentElement.classList.add('shelf3d-open');
  requestAnimationFrame(()=>detail.classList.add('is-in'));readUI();d('[data-shelf=back]').focus({preventScroll:true});wake();
 }
 function finish(){ // Everything has landed; the canvas goes home.
  detail.hidden=true;expand(false);depth=0;chosen=null;
 }
 function leave(now){
  if(mode!=='detail')return;
  mode='browse';reading=false;groups[chosen].userData.want=false;detail.classList.remove('is-in');scroller.scrollTop=0;
  document.querySelector('.app-shell').inert=false;document.documentElement.classList.remove('shelf3d-open');
  if(now)finish();else if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
  wake();
 }
 // Coming back from the reader: the book is open in the hand, closes, and flies home.
 function arrive(id){
  if(!stage.isConnected||mode!=='browse'||full)return false;
  const i=BOOKS.findIndex(b=>b.id===id);if(i<0)return false;
  dress(i);handover=arriving=false;size();goBook(i);at=to;show(i,true);place(.0001);
  const g=groups[((to%COPIES)+COPIES)%COPIES],u=g.userData;
  g.position.set(0,0,2);g.quaternion.setFromEuler(new Euler(.05,.35,0));u.open=1;u.openTo=0;wake();return true;
 }
 function rect(id){
  const i=mode==='detail'?chosen:groups.findIndex(g=>g.userData.book===BOOKS.findIndex(b=>b.id===id)&&near(g.userData.copy));
  if(!stage.isConnected||i<0||i===null)return null;
  const g=groups[i],home=canvas.getBoundingClientRect(),u=g.userData;g.updateMatrixWorld();let l=1e9,t=1e9,r=-1e9,b=-1e9;
  for(const x of[-1,1])for(const y of[-1,1]){v.set(x*u.w/2,y*BOOK_H/2,0).applyMatrix4(g.matrixWorld).project(camera);const X=home.left+(v.x+1)/2*home.width,Y=home.top+(1-v.y)/2*home.height;l=Math.min(l,X);r=Math.max(r,X);t=Math.min(t,Y);b=Math.max(b,Y);}
  if(b<40||t>innerHeight-40)return null;
  const h=(b-t)*.86;return {left:(l+r)/2-h*u.w/BOOK_H/2,top:(t+b)/2-h/2,width:h*u.w/BOOK_H,height:h};
 }

 // --- Hands -------------------------------------------------------------------
 const ray=new Raycaster(),point=new Vector2();
 function pick(ev){const r=canvas.getBoundingClientRect();point.set((ev.clientX-r.left)/r.width*2-1,1-(ev.clientY-r.top)/r.height*2);ray.setFromCamera(point,camera);const hit=ray.intersectObjects(groups.filter(g=>g.visible),true)[0];return hit?hit.object.userData.copy:-1;}
 canvas.addEventListener('pointermove',ev=>{
  if(mode!=='browse'||full)return;
  if(drag){if(!ev.isPrimary)return;const dx=ev.clientX-drag.x;drag.moved=Math.max(drag.moved,Math.abs(dx));const was=to;to=layoutTo?drag.to+dx/fit.step:drag.to-dx/(width*(small?.34:.2));drag.speed=drag.speed*.4+(to-was)/Math.max(8,ev.timeStamp-drag.at)*600;drag.at=ev.timeStamp;wake();return;}
  if(ev.pointerType==='touch')return;
  const next=pick(ev);if(next!==hover){hover=next;canvas.style.cursor=next>=0?'pointer':'grab';wake();}
 });
 canvas.addEventListener('pointerleave',()=>{if(hover>=0){hover=-1;wake();}});
 canvas.addEventListener('pointerdown',ev=>{if(mode!=='browse'||full||ev.button||!ev.isPrimary)return;drag={x:ev.clientX,to,moved:0,copy:pick(ev),at:ev.timeStamp,speed:0};canvas.setPointerCapture(ev.pointerId);});
 canvas.addEventListener('pointerup',ev=>{
  if(!drag||!ev.isPrimary)return;const {moved,copy}=drag,speed=ev.pointerType==='mouse'||ev.timeStamp-drag.at>80?0:drag.speed;drag=null;
  if(moved<8){if(copy>=0){const o=Math.round(offset(copy));o===0?enter():go(Math.round(at)+o);}}else go(Math.round(to+clamp(speed*.15,-2,2))); // A flick carries on a little, so a short one is enough.
 });
 canvas.addEventListener('pointercancel',()=>{if(drag){drag=null;go(Math.round(to));}}); // the browser took it for scrolling
 let wheel=0;
 stage.addEventListener('wheel',ev=>{ // Sideways only. Ordinary scrolling belongs to the page.
  if(Math.abs(ev.deltaX)<=Math.abs(ev.deltaY)||mode!=='browse')return;
  ev.preventDefault();to+=ev.deltaX*.0032;wake();clearTimeout(wheel);wheel=setTimeout(()=>go(Math.round(to)),150);
 },{passive:false});
 canvas.addEventListener('keydown',ev=>{
  const step={ArrowRight:1,ArrowLeft:-1}[ev.key];
  if(step){ev.preventDefault();go(Math.round(to)+step);}else if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();enter();}
 });
 const hero=d('.shelf3d-hero');
 hero.addEventListener('pointerdown',ev=>{if(!ev.isPrimary)return;turnDrag={x:ev.clientX,yaw:yawTo,last:ev.clientX,at:performance.now(),speed:0};hero.setPointerCapture(ev.pointerId);});
 hero.addEventListener('pointermove',ev=>{if(!turnDrag||!ev.isPrimary)return;const now=performance.now();yawTo=turnDrag.yaw+(ev.clientX-turnDrag.x)/width*7;turnDrag.speed=(ev.clientX-turnDrag.last)/width*7/Math.max(8,now-turnDrag.at)*1000;turnDrag.last=ev.clientX;turnDrag.at=now;wake();});
 for(const name of['pointerup','pointercancel'])hero.addEventListener(name,()=>{if(turnDrag){yawSpeed=clamp(turnDrag.speed,-9,9);turnDrag=null;wake();}});
 const seek=x=>{const r=d('.shelf3d-bars').getBoundingClientRect();time=clamp((x-r.left)/r.width)*SECONDS;readUI();};
 d('.shelf3d-bars').addEventListener('click',ev=>seek(ev.clientX));
 d('.shelf3d-bars').addEventListener('keydown',ev=>{const s={ArrowRight:1.2,ArrowLeft:-1.2}[ev.key];if(s){ev.preventDefault();ev.stopPropagation();time=clamp(time+s,0,SECONDS);readUI();}});
 const actions={look:()=>enter(),index:()=>toggleIndex(),wave:()=>arrange(0),line:()=>arrange(1),random:()=>goBook((active+1+(Math.random()*(N-1)|0))%N),previous:()=>go(Math.round(to)-1),next:()=>go(Math.round(to)+1),
  back:()=>leave(),open:cover3,play(){if(time>=SECONDS)time=0;reading=!reading;readUI();wake();},restart(){time=0;reading=true;readUI();wake();}};
 for(const box of[stage,detail])box.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-shelf],[data-go]');if(!b)return;
  if(b.dataset.go){index.hidden=true;goBook(Number(b.dataset.go));canvas.focus({preventScroll:true});}else actions[b.dataset.shelf]();
 });
 for(const a of detail.querySelectorAll('.shelf3d-read'))a.addEventListener('click',()=>setTimeout(()=>leave(true),0)); // the reader is already open
 stage.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&!index.hidden){ev.stopPropagation();toggleIndex(false);}});
 detail.addEventListener('keydown',ev=>{
  if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();leave();}
  else if(ev.key==='ArrowRight'){yawTo-=.5;wake();}else if(ev.key==='ArrowLeft'){yawTo+=.5;wake();}
  else if(ev.key==='Tab'){const all=[...detail.querySelectorAll('button,a[href],[tabindex="0"]')].filter(x=>x.offsetParent&&x!==canvas),a=all[0],z=all.at(-1);if(ev.shiftKey&&document.activeElement===a){ev.preventDefault();z.focus();}else if(!ev.shiftKey&&document.activeElement===z){ev.preventDefault();a.focus();}}
 });
 scroller.addEventListener('scroll',()=>wake(),{passive:true});

 // --- The label at the chosen book's corner -------------------------------------
 // It is written once its book has arrived and its handwriting has loaded, never in a stand-in font.
 const tag=$('.shelf3d-tag');let inked=false;
 document.fonts.load("700 20px Caveat").catch(()=>{}).then(()=>{inked=true;wake();});
 function label(){
  const g=groups[((Math.round(at)%COPIES)+COPIES)%COPIES],u=g.userData;let best=null;
  for(const x of[-1,1])for(const z of[-1,1]){v.set(x*u.w/2,BOOK_H/2,z*BOOKS[u.book].depth/2).applyMatrix4(g.matrixWorld).project(camera);const p={x:(v.x+1)/2*width,y:(1-v.y)/2*height};if(!best||p.x-p.y*.4>best.x-best.y*.4)best=p;}
  // Without room beside the book (a phone) there is no label: it would lie on the name on the cover.
  const room=best.x+20+tag.offsetWidth<=width;
  tag.style.opacity=arriving||!inked||!room||mode!=='browse'||full||Math.abs(at-Math.round(at))>.3?0:1;
  tag.style.transform='translate('+Math.max(8,best.x+10)+'px,'+Math.max(8,best.y-14)+'px)';
 }

 // --- One loop, only while something is moving and visible ------------------------
 let frame=0,last=0,visible=true,gone=false;
 function wake(){if(!frame&&!handover&&visible&&!gone&&!document.hidden&&stage.isConnected){last=performance.now();frame=requestAnimationFrame(draw);}}
 function draw(now){
  frame=0;const dt=Math.min(.05,Math.max(.001,(now-last)/1000));last=now;
  at+=(to-at)*(1-Math.exp(-dt*6.5));const near=turn(Math.round(at));if(near!==active&&mode==='browse')show(near);
  layout+=(layoutTo-layout)*(1-Math.exp(-dt*4.2));depth+=((mode==='detail'?1:0)-depth)*(1-Math.exp(-dt*4.5));
  if(mode!=='detail'&&full&&depth<.004)finish();
  if(!turnDrag){yawTo+=yawSpeed*dt;yawSpeed*=Math.exp(-dt*2.6);}yaw+=(yawTo-yaw)*(1-Math.exp(-dt*(mode==='detail'&&!turnDrag?5:12)));idle+=dt*.7;
  for(const g of groups)g.userData.hover+=((g.userData.copy===hover&&mode==='browse'?1:0)-g.userData.hover)*Math.min(1,dt*10);
  if(reading){time=Math.min(SECONDS,time+dt);if(time>=SECONDS)reading=false;readUI();}
  const moving=place(dt);scene.updateMatrixWorld();if(!full)label();renderer.render(scene,camera);
  if(moving||reading||drag||turnDrag||Math.abs(to-at)>.0005||Math.abs(layoutTo-layout)>.001||Math.abs((mode==='detail'?1:0)-depth)>.001||Math.abs(yawTo-yaw)>.001||Math.abs(yawSpeed)>.01){frame=requestAnimationFrame(draw);}
 }
 const sight=new IntersectionObserver(([x])=>{visible=x.isIntersecting||full;wake();});
 const resize=new ResizeObserver(()=>{if(!full)size();});
 const windowSize=()=>{if(full)size();};addEventListener('resize',windowSize);
 const shown=()=>wake();document.addEventListener('visibilitychange',shown);
 canvas.addEventListener('webglcontextlost',ev=>{ev.preventDefault();api.unmount();});

 function attach(){
  const shelf=main.querySelector('.desktop-bookshelf');if(!shelf||stage.parentElement===shelf)return;
  const waiting=shelf.querySelector('.shelf3d-wait'),covers=waiting?.querySelector('.shelf3d-still');
  shelf.classList.add('has-shelf3d');shelf.prepend(stage);
  handover=arriving&&covers?.firstElementChild?.offsetHeight?covers:null;
  sight.observe(stage);resize.observe(stage);size();
  if(!handover){waiting?.remove();stage.classList.remove('is-new');arriving=false;scene.updateMatrixWorld();renderer.render(scene,camera);return;}
  // The stage has the same words in the same place, so only the covers are left to dissolve into their books.
  waiting.querySelector('.shelf3d-info')?.remove();
  const begin=()=>{if(handover!==covers)return;waiting.remove();handover=null;stage.classList.remove('is-new');wake();};
  const fade=engine.play(covers,[{opacity:1},{opacity:0}],{duration:200});
  covers.style.opacity='0';fade?fade.finished.then(begin,begin):begin();
 }
 // The flat covers already on the page become the books. Each book starts exactly over its own picture, as thin as
 // the picture; the others wait further along the same row. Nothing leaves the page and nothing is ever missing from it.
 function matchCovers(){
  const home=stage.getBoundingClientRect(),pictures=handover.children;
  for(const g of groups){
   const u=g.userData,o=offset(u.copy),picture=pictures[Math.round(o)+2];
   if(picture){
    const r=picture.getBoundingClientRect(),s=picture.offsetHeight*unit/BOOK_H;
    g.position.set((r.left+r.width/2-home.left-width/2)*unit,(height/2-(r.top+r.height/2-home.top))*unit,0);
    g.quaternion.setFromEuler(e.set(0,0,-(parseFloat(getComputedStyle(picture).rotate)||0)*Math.PI/180,'XYZ'));g.scale.set(s,s,.02);
   }else{wave(o+Math.sign(o)*7,g.position,g.quaternion);g.scale.setScalar(waveSize());}
  }
  scene.updateMatrixWorld();renderer.render(scene,camera);
 }
 const api={rect,arrive,attach,get active(){return stage.isConnected&&!gone;},
  unmount(){
   if(gone)return;if(mode==='detail')leave(true);gone=true;cancelAnimationFrame(frame);
   sight.disconnect();resize.disconnect();removeEventListener('resize',windowSize);document.removeEventListener('visibilitychange',shown);
   main.querySelector('.desktop-bookshelf')?.classList.remove('has-shelf3d');stage.remove();detail.remove();renderer.dispose();
  },
  // For tests.
  state:()=>({active,mode,full,moving:!!frame,layout:layoutTo,open:chosen===null?0:groups[chosen].userData.open,x:groups.map(g=>g.position.x),shown:groups.filter(g=>g.visible).map(g=>({book:BOOKS[g.userData.book].id,x:g.position.x,half:BOOKS[g.userData.book].depth/2*g.scale.x})).sort((a,b)=>a.x-b.x)})};
 for(const g of groups){wave(offset(g.userData.copy),g.position,g.quaternion);g.scale.setScalar(waveSize());}
 show(0,true);
 // Shaders compile and pictures reach the graphics card while the still covers are on the page, a little at a time.
 await renderer.compileAsync(scene,camera);
 for(const k of kits){renderer.initTexture(k.front.map);renderer.initTexture(k.spine.map);await breathe();}
 stage.classList.add('is-new');attach();onReady?.();dressAll();
 return api;
}
