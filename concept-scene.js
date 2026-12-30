/* Concept Lab hero: nerve cells, each labelled with its own dye, as in multicolour
   fluorescence imaging. Drag to turn them; touch a cell to fire it. */
import {WebGLRenderer,Scene,PerspectiveCamera,HemisphereLight,DirectionalLight,PointLight,FogExp2,CanvasTexture,Color,Group,Mesh,Object3D,InstancedMesh,SphereGeometry,TubeGeometry,CatmullRomCurve3,
 MeshPhysicalMaterial,Sprite,SpriteMaterial,AdditiveBlending,Vector3,Vector2,Raycaster,OrthographicCamera,PMREMGenerator,MeshBasicMaterial,BackSide,RepeatWrapping,SRGBColorSpace,ACESFilmicToneMapping} from './vendor/three/three.subset.min.js?v=0.160.0';

// Studio light for every model: a soft box overhead, a cool window behind, a warm bounce below.
export function studio(renderer){
 const room=new Scene(),box=(c,k,x,y,z,sx,sy,sz)=>{const m=new Mesh(new SphereGeometry(1,16,12),new MeshBasicMaterial({color:new Color(c).multiplyScalar(k)}));m.position.set(x,y,z);m.scale.set(sx,sy,sz);room.add(m);};
 room.add(new Mesh(new SphereGeometry(20,24,16),new MeshBasicMaterial({color:0x08070d,side:BackSide})));
 box(0xffffff,8,-5,9,5,5,1.2,3);box(0xb7a6ff,6,9,1,-5,1.4,6,3);box(0xffb9cf,1.2,0,-10,3,8,1.5,6);box(0xffffff,3,-10,1,3,.8,5,1.6);
 const p=new PMREMGenerator(renderer),env=p.fromScene(room,.03).texture;p.dispose();room.traverse(o=>o.geometry?.dispose());return env;
}
// Fine cell-surface grain, so highlights break up the way they do on living tissue.
export function grain(){
 const n=256,c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d');x.fillStyle='#808080';x.fillRect(0,0,n,n);let s=9;const r=()=>(s=s*16807%2147483647)/2147483647;
 for(let i=0;i<900;i++){const X=r()*n,Y=r()*n,R=4+r()*16,v=r()>.5?255:0,g=x.createRadialGradient(0,0,0,0,0,R);g.addColorStop(0,`rgba(${v},${v},${v},.16)`);g.addColorStop(1,`rgba(${v},${v},${v},0)`);for(const ox of [0,n,-n])for(const oy of [0,n,-n]){if(X+ox<-R||X+ox>n+R||Y+oy<-R||Y+oy>n+R)continue;x.setTransform(1,0,0,1,X+ox,Y+oy);x.fillStyle=g;x.fillRect(-R,-R,R*2,R*2);}}
 const t=new CanvasTexture(c);t.wrapS=t.wrapT=RepeatWrapping;t.repeat.set(4,3);t.anisotropy=4;return t;
}
// Bright grains scattered through a cell, as labelled proteins look under the microscope.
export function speckle(){
 const n=512,c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d');x.fillStyle='#2b2b2b';x.fillRect(0,0,n,n);let s=17;const r=()=>(s=s*16807%2147483647)/2147483647;
 for(let i=0;i<2600;i++){const X=r()*n,Y=r()*n,R=1+r()*r()*7,g=x.createRadialGradient(X,Y,0,X,Y,R);g.addColorStop(0,'rgba(255,255,255,'+(.25+r()*.6)+')');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(X-R,Y-R,R*2,R*2);}
 const t=new CanvasTexture(c);t.wrapS=t.wrapT=RepeatWrapping;t.repeat.set(5,2);t.anisotropy=8;return t;
}
let grains=null;
// A cell filled with fluorescent dye: dim in the middle, bright where the membrane turns away,
// speckled inside, and fading to nothing (not to black) with depth.
export function dye(color,bump,{core=.3,rim=1.5,fade=false,shine=.5}={}){
 grains||=speckle();const hue=new Color(color),m=new MeshPhysicalMaterial({color:hue.clone().multiplyScalar(.2),roughness:.42,clearcoat:shine,clearcoatRoughness:.3,envMapIntensity:.55,bumpMap:bump,bumpScale:1.2,emissive:hue,emissiveMap:grains,emissiveIntensity:core});
 m.onBeforeCompile=sh=>{sh.uniforms.rimTint={value:hue.clone().multiplyScalar(rim)};
  sh.fragmentShader='uniform vec3 rimTint;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n float edge=1.-abs(dot(normalize(normal),normalize(vViewPosition)));totalEmissiveRadiance+=rimTint*(edge*edge*.75+pow(edge,5.)*.9);');
  if(fade)sh.fragmentShader=sh.fragmentShader.replace('#include <fog_fragment>','float deep=max(0.,vFogDepth-12.5),stay=exp(-deep*deep*.028);gl_FragColor=vec4(gl_FragColor.rgb*stay,stay);');};
 m.customProgramCacheKey=()=>'dye'+fade;return m;
}
const wobble=(geometry,k=1)=>{const p=geometry.attributes.position,v=new Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);v.multiplyScalar(1+k*(.05*Math.sin(v.x*4.1+1)+.045*Math.sin(v.y*5.3+2)+.04*Math.sin(v.z*4.7)));p.setXYZ(i,v.x,v.y,v.z);}geometry.computeVertexNormals();return geometry;};

/* A true 3D layer under a flat drawing. Experiments place balls and fibres in ordinary
   canvas coordinates; this lights and renders them as solid objects. */
export function mountLayer(canvas=document.createElement('canvas')){
 const renderer=new WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power',preserveDrawingBuffer:true});
 renderer.outputColorSpace=SRGBColorSpace;renderer.toneMapping=ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
 const scene=new Scene(),camera=new OrthographicCamera(0,1,1,0,-2000,2000),env=studio(renderer),bump=grain();scene.environment=env;
 const key=new DirectionalLight(0xffffff,2.1);key.position.set(-.55,.8,.75);scene.add(key);const rim=new DirectionalLight(0xb7a6ff,1.5);rim.position.set(.8,-.15,-.6);scene.add(rim);scene.add(new HemisphereLight(0xd9d2ff,0x140a20,.4));
 const ball=new SphereGeometry(1,40,28),bead=new SphereGeometry(1,22,16),cell=wobble(new SphereGeometry(1,72,52)),skins=new Map(),fibres=new Map(),big=[],small=new Map(),halos=[];
 const halo=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,20,64,64,64);g.addColorStop(0,'#fff');g.addColorStop(.35,'#ffffff66');g.addColorStop(1,'#ffffff00');x.fillStyle=g;x.fillRect(0,0,128,128);return new CanvasTexture(c);})();
 const skin=(color,glow=0)=>{const step=Math.round(glow*12),k=color+step;let m=skins.get(k);if(!m){m=dye(color,bump,{core:.42+step/12*1.5,rim:1.15+step/12*1.1});skins.set(k,m);}return m;};
 let W=1,H=1,ratio=1,used=0,lit=0,tick=0;const queue=new Map(),d=new Object3D();
 return {canvas,
  begin(w,h,k=1){if(w!==W||h!==H||k!==ratio){W=w;H=h;ratio=k;renderer.setPixelRatio(k);renderer.setSize(w,h,false);camera.right=w;camera.top=h;camera.updateProjectionMatrix();}used=lit=0;tick++;queue.clear();},
  orb(X,Y,rx,ry,color,glow,glowColor,organic,turn=0){
   if(!organic&&!glow&&Math.max(rx,ry)<26){const q=queue.get(color)||[];q.push([X,Y,rx,ry]);queue.set(color,q);return;}
   let m=big[used];if(!m){m=new Mesh(ball,skin(color));big.push(m);scene.add(m);}used++;m.visible=true;m.geometry=organic?cell:ball;m.material=skin(color,Math.min(1,glow));m.position.set(X,H-Y,0);m.scale.set(rx,ry,Math.min(rx,ry));m.rotation.set(turn*.35,turn,0);
   if(glow>.02){let s=halos[lit];if(!s){s=new Sprite(new SpriteMaterial({map:halo,blending:AdditiveBlending,depthWrite:false,transparent:true}));halos.push(s);scene.add(s);}lit++;s.visible=true;s.material.color.set(glowColor);s.material.opacity=Math.min(1,glow)*.75;s.position.set(X,H-Y,-Math.max(rx,ry)*1.2);s.scale.setScalar(Math.max(rx,ry)*4.2);}
  },
  tube(points,width,color,tip){
   const id=color+'|'+tip+'|'+width.toFixed(1)+'|'+points.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')+'|'+H;let f=fibres.get(id);
   if(!f){
    const curve=new CatmullRomCurve3(points.map(([x,y])=>new Vector3(x,H-y,0))),n=Math.max(12,Math.min(90,points.length*9)),g=new TubeGeometry(curve,n,width/2,14,false);
    if(tip<1){const p=g.attributes.position,c=new Vector3(),v=new Vector3();for(let i=0;i<=n;i++){curve.getPointAt(i/n,c);const k=1-(1-tip)*Math.pow(i/n,.8);for(let j=0;j<15;j++){v.fromBufferAttribute(p,i*15+j).sub(c).multiplyScalar(k).add(c);p.setXYZ(i*15+j,v.x,v.y,v.z);}}g.computeVertexNormals();}
    f={mesh:new Mesh(g,skin(color))};scene.add(f.mesh);fibres.set(id,f);
   }
   f.seen=tick;
  },
  end(){
   for(let i=used;i<big.length;i++)big[i].visible=false;for(let i=lit;i<halos.length;i++)halos[i].visible=false;
   for(const [k,f] of fibres)if(f.seen!==tick){scene.remove(f.mesh);f.mesh.geometry.dispose();fibres.delete(k);}
   for(const m of small.values())m.count=0;
   for(const [color,list] of queue){let m=small.get(color);if(!m){m=new InstancedMesh(bead,skin(color),420);m.frustumCulled=false;small.set(color,m);scene.add(m);}m.count=Math.min(420,list.length);for(let i=0;i<m.count;i++){const [X,Y,a,b]=list[i];d.position.set(X,H-Y,0);d.scale.set(a,b,Math.min(a,b));d.updateMatrix();m.setMatrixAt(i,d.matrix);}m.instanceMatrix.needsUpdate=true;}
   renderer.render(scene,camera);
  },
  destroy(){scene.traverse(o=>o.geometry?.dispose());for(const m of skins.values())m.dispose();env.dispose();bump.dispose();halo.dispose();renderer.dispose();renderer.forceContextLoss();}};
}

export const DYES=[0xff2f6d,0x8b5cff,0xffa51f,0xc9d6ff,0x3f7dff];
export function mountScene(canvas,{still=false}={}) {
 let seed=71;const random=()=>{seed=seed*16807%2147483647;return seed/2147483647;},spread=n=>(random()-.5)*n;
 const renderer=new WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
 renderer.outputColorSpace=SRGBColorSpace;renderer.toneMapping=ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
 const scene=new Scene(),env=studio(renderer),bump=grain();scene.environment=env;scene.fog=new FogExp2(0x000000,.05);
 const camera=new PerspectiveCamera(34,1,.1,80);camera.position.set(0,0,13);
 scene.add(new HemisphereLight(0xd9d2ff,0x140a20,.5));
 const key=new DirectionalLight(0xffffff,2);key.position.set(-4,6,7);scene.add(key);
 const back=new DirectionalLight(0xb7a6ff,1.6);back.position.set(6,-1,-6);scene.add(back);
 const phone=innerWidth<760,skins=DYES.map(c=>dye(c,bump,{core:1.05,rim:2.1,fade:true,shine:.1})),thin=DYES.map(c=>dye(c,bump,{core:.5,rim:.3,fade:true,shine:0}));
 const glowMap=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.22,'#ffffffc0');g.addColorStop(1,'#ffffff00');x.fillStyle=g;x.fillRect(0,0,64,64);return new CanvasTexture(c);})();
 const world=new Group();scene.add(world);const cells=[],pulses=[];
 const taper=(tube,curve,detail,ring,end)=>{const p=tube.attributes.position,c=new Vector3(),v=new Vector3();for(let i=0;i<=detail;i++){curve.getPointAt(i/detail,c);const k=1-(1-end)*Math.pow(i/detail,.7);for(let j=0;j<ring;j++){v.fromBufferAttribute(p,i*ring+j).sub(c).multiplyScalar(k).add(c);p.setXYZ(i*ring+j,v.x,v.y,v.z);}}tube.computeVertexNormals();return tube;};

 function branch(cell,skin,spines,from,direction,length,radius,level){
  const points=[from.clone()],at=from.clone(),heading=direction.clone();
  for(let i=0;i<5;i++){heading.add(new Vector3(spread(.55),spread(.55),spread(.5))).normalize();at.addScaledVector(heading,length/5);points.push(at.clone());}
  const curve=new CatmullRomCurve3(points),detail=phone?20:36,sides=phone?8:12;
  cell.add(new Mesh(taper(new TubeGeometry(curve,detail,radius,sides,false),curve,detail,sides+1,level?.09:.12),skin));
  // Dendritic spines: the small knobs that receive signals.
  if(!phone&&level<2)for(let i=0,n=Math.round(length*9);i<n;i++){const u=.12+random()*.84,c=curve.getPointAt(u),out=new Vector3(spread(1),spread(1),spread(1)).normalize();spines.push([c.addScaledVector(out,radius*(1-.8*u)+.02),.013+random()*.013]);}
  if(level>0)for(let i=0;i<2+(random()>.6?1:0);i++)branch(cell,skin,spines,points[2+i],heading.clone().multiplyScalar(.75).add(new Vector3(spread(1.7),spread(1.7),spread(1.3))).normalize(),length*(.62+random()*.2),radius*.5,level-1);
 }
 function neuron(tone,x,y,z,size,axonTo,near=true){
  const cell=new Group(),skin=skins[tone],spines=[],body=wobble(new SphereGeometry(1,phone?32:64,phone?22:44),1.15),soma=new Mesh(body,skin);soma.scale.set(.92,.8,.82);cell.add(soma);
  const arms=phone?6:near?9:7;
  for(let i=0;i<arms;i++){const a=i/arms*Math.PI*2+spread(.5),dir=new Vector3(Math.cos(a),Math.sin(a),spread(1.1)).normalize();if(dir.dot(axonTo.clone().normalize())>.86)continue;branch(cell,skin,spines,dir.clone().multiplyScalar(.62),dir,2.3+random()*1.3,.27,phone?1:near?2:1);}
  const end=axonTo.clone(),side=new Vector3(-end.y,end.x,spread(2)).normalize(),axon=new CatmullRomCurve3([end.clone().normalize().multiplyScalar(.7),end.clone().multiplyScalar(.3).addScaledVector(side,.45),end.clone().multiplyScalar(.65).addScaledVector(side,-.4),end]);
  cell.add(new Mesh(new TubeGeometry(axon,phone?70:130,.075,phone?8:12,false),skin));
  // Myelin sleeves with the bare gaps between them.
  const sleeves=phone?5:7;for(let i=0;i<sleeves;i++){const a=.13+i/sleeves*.76,b=a+.76/sleeves*.8,part=new CatmullRomCurve3([0,.25,.5,.75,1].map(k=>axon.getPointAt(a+(b-a)*k))),n=22,ring=(phone?10:16)+1,g=new TubeGeometry(part,n,.17,ring-1,false),p=g.attributes.position,c=new Vector3(),v=new Vector3();
   for(let q=0;q<=n;q++){part.getPointAt(q/n,c);const k=Math.max(.42,Math.pow(Math.sin(Math.PI*(.04+.92*q/n)),.32));for(let j=0;j<ring;j++){v.fromBufferAttribute(p,q*ring+j).sub(c).multiplyScalar(k).add(c);p.setXYZ(q*ring+j,v.x,v.y,v.z);}}g.computeVertexNormals();cell.add(new Mesh(g,skin));}
  for(let i=0;i<5;i++){const d=end.clone().normalize().add(new Vector3(spread(1.7),spread(1.7),spread(1.4))).normalize(),s=[];branch(cell,skin,s,end,d,.8+random()*.5,.06,0);}
  if(spines.length){const m=new InstancedMesh(new SphereGeometry(1,8,6),skin,spines.length),d=new Object3D();spines.forEach(([c,r],i)=>{d.position.copy(c);d.scale.setScalar(r);d.updateMatrix();m.setMatrixAt(i,d.matrix);});cell.add(m);}
  cell.position.set(x,y,z);cell.scale.setScalar(size);cell.userData={axon,soma,tone};
  const bloom=new Sprite(new SpriteMaterial({map:glowMap,color:DYES[tone],blending:AdditiveBlending,depthWrite:false,transparent:true,opacity:near?.3:.16,fog:false}));bloom.scale.setScalar(near?6.5:5.5);bloom.position.z=-1;cell.add(bloom);world.add(cell);cells.push(cell);
 }
 neuron(0,2.5,-.35,0,.92,new Vector3(-6,-1.5,.6));
 neuron(1,-5.4,-3.1,-1.6,.8,new Vector3(4.4,1.1,-.6));
 neuron(2,6.7,-3.5,-2.6,.82,new Vector3(-4,.4,-1));
 neuron(4,-4.7,.75,-5,.86,new Vector3(4.6,-1.7,1),false);
 neuron(3,8,2.1,-5.5,.95,new Vector3(-4.6,-1.3,0),false);
 if(!phone){neuron(4,.2,-5.6,-4.4,.8,new Vector3(4.4,1.6,0),false);neuron(2,-10,0,-9.5,1.3,new Vector3(5,1.5,0),false);neuron(1,11,-.6,-9,1.25,new Vector3(-5,1,0),false);}
 // Fibres of passage, far behind.
 for(let i=0;i<(phone?8:18);i++){const y=spread(11)-2.6,z=-6-random()*8,a=new Vector3(-17,y,z),b=new Vector3(17,y+spread(9),z+spread(3)),c=[0,.2,.4,.6,.8,1].map(k=>a.clone().lerp(b,k).add(new Vector3(0,spread(1.6),spread(1.2))));world.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(c),90,.014+random()*.016,6,false),thin[i%5]));}

 function fire(i){
  const cell=cells[i];if(!cell||still)return;const hue=new Color(DYES[cell.userData.tone]).lerp(new Color(0xffffff),.3);
  const glow=new Sprite(new SpriteMaterial({map:glowMap,color:hue,blending:AdditiveBlending,depthWrite:false,transparent:true,fog:false}));glow.scale.setScalar(1.05);
  const lamp=phone?null:new PointLight(hue,18,4.5,1.6);cell.add(glow);if(lamp)cell.add(lamp);pulses.push({cell,glow,lamp,t:0});wake();
 }

 let width=1,height=1,frame=0,last=0,time=0,visible=true,dead=false,yaw=0,yawTo=0,pitch=0,next=.8;
 function size(){const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;width=r.width;height=r.height;renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(width,height,false);camera.aspect=width/height;camera.position.z=width<height?19:13;camera.updateProjectionMatrix();render();}
 function render(){world.rotation.set(pitch,yaw,0);world.position.x=width<height?-1.6:0;renderer.render(scene,camera);}
 function draw(now){
  frame=0;const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;time+=dt;
  yaw+=(yawTo+Math.sin(time*.13)*.13-yaw)*(1-Math.exp(-dt*3));pitch+=(Math.sin(time*.17)*.04-pitch)*(1-Math.exp(-dt*3));
  for(const [i,c] of cells.entries())c.rotation.z=Math.sin(time*.2+i*2)*.03;
  for(const p of [...pulses]){p.t+=dt*.62;if(p.t>=1){p.cell.remove(p.glow);p.glow.material.dispose();if(p.lamp)p.cell.remove(p.lamp);pulses.splice(pulses.indexOf(p),1);continue;}const at=p.cell.userData.axon.getPointAt(p.t);p.glow.position.copy(at);p.lamp?.position.copy(at);}
  if(time>next){next=time+2.4;fire(Math.random()*3|0);}
  render();if(!still&&visible&&!document.hidden&&!dead)frame=requestAnimationFrame(draw);
 }
 function wake(){if(!frame&&!still&&visible&&!dead&&!document.hidden){last=performance.now();frame=requestAnimationFrame(draw);}}
 let drag=null;const ray=new Raycaster(),point=new Vector2();
 canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,yaw:yawTo,moved:0};canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x;drag.moved=Math.max(drag.moved,Math.abs(dx)+Math.abs(e.clientY-drag.y));yawTo=drag.yaw+dx/width*2.6;if(still){yaw=yawTo;render();}});
 canvas.addEventListener('pointerup',e=>{if(!drag)return;const tap=drag.moved<8;drag=null;if(!tap)return;const r=canvas.getBoundingClientRect();point.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);ray.setFromCamera(point,camera);const hit=ray.intersectObjects(cells,true)[0];if(hit){let o=hit.object;while(o&&!cells.includes(o))o=o.parent;fire(cells.indexOf(o));}});
 canvas.addEventListener('pointercancel',()=>{drag=null;});
 const sight=new IntersectionObserver(([x])=>{visible=x.isIntersecting;wake();}),shape=new ResizeObserver(size),shown=()=>wake();
 sight.observe(canvas);shape.observe(canvas);document.addEventListener('visibilitychange',shown);size();wake();
 return {fire:()=>fire(0),destroy(){dead=true;cancelAnimationFrame(frame);sight.disconnect();shape.disconnect();document.removeEventListener('visibilitychange',shown);scene.traverse(o=>o.geometry?.dispose());for(const m of [...skins,...thin])m.dispose();env.dispose();bump.dispose();renderer.dispose();renderer.forceContextLoss();}};
}
