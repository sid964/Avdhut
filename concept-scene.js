/* Concept Lab hero: a small network of neurons. Drag to turn it; touch a cell to fire it. */
import {WebGLRenderer,Scene,PerspectiveCamera,HemisphereLight,DirectionalLight,PointLight,FogExp2,CanvasTexture,Color,Group,Mesh,Object3D,InstancedMesh,SphereGeometry,TubeGeometry,CatmullRomCurve3,
 MeshPhysicalMaterial,MeshStandardMaterial,Sprite,SpriteMaterial,AdditiveBlending,Vector3,Vector2,Raycaster,OrthographicCamera,PMREMGenerator,MeshBasicMaterial,BackSide,RepeatWrapping,SRGBColorSpace,ACESFilmicToneMapping} from './vendor/three/three.subset.min.js?v=0.160.0';

// Studio light for every model: a soft box overhead, a cool window behind, a warm bounce below.
export function studio(renderer){
 const room=new Scene(),box=(c,k,x,y,z,sx,sy,sz)=>{const m=new Mesh(new SphereGeometry(1,16,12),new MeshBasicMaterial({color:new Color(c).multiplyScalar(k)}));m.position.set(x,y,z);m.scale.set(sx,sy,sz);room.add(m);};
 room.add(new Mesh(new SphereGeometry(20,24,16),new MeshBasicMaterial({color:0x16343c,side:BackSide})));
 box(0xfff4ea,9,-5,9,5,5,1.2,3);box(0x9fe6f2,6,9,1,-5,1.4,6,3);box(0xff9a78,1.6,0,-10,3,8,1.5,6);box(0xffffff,3.5,-10,1,3,.8,5,1.6);
 const p=new PMREMGenerator(renderer),env=p.fromScene(room,.03).texture;p.dispose();room.traverse(o=>o.geometry?.dispose());return env;
}
// Fine cell-surface grain, so highlights break up the way they do on living tissue.
export function grain(){
 const n=256,c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d');x.fillStyle='#808080';x.fillRect(0,0,n,n);let s=9;const r=()=>(s=s*16807%2147483647)/2147483647;
 for(let i=0;i<900;i++){const X=r()*n,Y=r()*n,R=4+r()*16,v=r()>.5?255:0,g=x.createRadialGradient(0,0,0,0,0,R);g.addColorStop(0,`rgba(${v},${v},${v},.16)`);g.addColorStop(1,`rgba(${v},${v},${v},0)`);for(const ox of [0,n,-n])for(const oy of [0,n,-n]){if(X+ox<-R||X+ox>n+R||Y+oy<-R||Y+oy>n+R)continue;x.setTransform(1,0,0,1,X+ox,Y+oy);x.fillStyle=g;x.fillRect(-R,-R,R*2,R*2);}}
 const t=new CanvasTexture(c);t.wrapS=t.wrapT=RepeatWrapping;t.repeat.set(4,3);t.anisotropy=4;return t;
}
// Light passing through the thin edge of a membrane.
export function edgeLight(material,color=0xff8f86,strength=.55){
 const tint=new Color(color).multiplyScalar(strength);
 material.onBeforeCompile=sh=>{sh.uniforms.edgeTint={value:tint};sh.fragmentShader='uniform vec3 edgeTint;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n float edge=1.-abs(dot(normalize(normal),normalize(vViewPosition)));totalEmissiveRadiance+=edgeTint*edge*edge*edge;');};
 return material;
}
const wobble=(geometry,k=1)=>{const p=geometry.attributes.position,v=new Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);v.multiplyScalar(1+k*(.05*Math.sin(v.x*4.1+1)+.045*Math.sin(v.y*5.3+2)+.04*Math.sin(v.z*4.7)));p.setXYZ(i,v.x,v.y,v.z);}geometry.computeVertexNormals();return geometry;};

/* A true 3D layer under a flat drawing. Experiments place balls and fibres in ordinary
   canvas coordinates; this lights and renders them as solid objects. */
export function mountLayer(canvas=document.createElement('canvas')){
 const renderer=new WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power',preserveDrawingBuffer:true});
 renderer.outputColorSpace=SRGBColorSpace;renderer.toneMapping=ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
 const scene=new Scene(),camera=new OrthographicCamera(0,1,1,0,-2000,2000),env=studio(renderer),bump=grain();scene.environment=env;
 const key=new DirectionalLight(0xfff1e6,2.5);key.position.set(-.55,.8,.75);scene.add(key);const rim=new DirectionalLight(0x7fd6e6,1.9);rim.position.set(.8,-.15,-.6);scene.add(rim);scene.add(new HemisphereLight(0xa9dbe0,0x3a0a12,.5));
 const ball=new SphereGeometry(1,40,28),bead=new SphereGeometry(1,22,16),cell=wobble(new SphereGeometry(1,72,52)),skins=new Map(),fibres=new Map(),big=[],small=new Map(),halos=[];
 const halo=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,20,64,64,64);g.addColorStop(0,'#fff');g.addColorStop(.35,'#ffffff66');g.addColorStop(1,'#ffffff00');x.fillStyle=g;x.fillRect(0,0,128,128);return new CanvasTexture(c);})();
 const skin=(color,glow=0)=>{const step=Math.round(glow*12),k=color+step;let m=skins.get(k);if(!m){m=edgeLight(new MeshPhysicalMaterial({color,roughness:.36,clearcoat:.7,clearcoatRoughness:.24,envMapIntensity:.42,bumpMap:bump,bumpScale:.35,emissive:0xff8a4a,emissiveIntensity:step/12*.9}),new Color(color).lerp(new Color(0xffffff),.25).getHex(),.38);skins.set(k,m);}return m;};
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

export function mountScene(canvas,{still=false,onPlace}={}) {
 let seed=71;const random=()=>{seed=seed*16807%2147483647;return seed/2147483647;},spread=n=>(random()-.5)*n;
 const renderer=new WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
 renderer.outputColorSpace=SRGBColorSpace;renderer.toneMapping=ACESFilmicToneMapping;renderer.toneMappingExposure=innerWidth<760?1.45:1.2;
 const scene=new Scene(),env=studio(renderer),bump=grain();scene.environment=env;scene.fog=new FogExp2(0x0d2229,.062);
 const camera=new PerspectiveCamera(34,1,.1,80);camera.position.set(0,0,13);
 scene.add(new HemisphereLight(0xa9dbe0,0x3a0a12,1.1));
 const key=new DirectionalLight(0xfff1e6,2.6);key.position.set(-4,6,7);scene.add(key);
 const rim=new DirectionalLight(0x7fd6e6,2.4);rim.position.set(6,-1,-6);scene.add(rim);
 const phone=innerWidth<760;
 const membrane=edgeLight(new MeshPhysicalMaterial({color:0xc9203a,roughness:.38,clearcoat:.6,clearcoatRoughness:.28,envMapIntensity:.7,bumpMap:bump,bumpScale:1.6}),0xff8a80,.42);
 const glowMap=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.25,'#ffd9b0cc');g.addColorStop(1,'#ff6a4a00');x.fillStyle=g;x.fillRect(0,0,64,64);return new CanvasTexture(c);})();
 const world=new Group();scene.add(world);const cells=[],pulses=[];

 function branch(cell,from,direction,length,radius,level){
  const points=[from.clone()],at=from.clone(),heading=direction.clone();
  for(let i=0;i<4;i++){heading.add(new Vector3(spread(.7),spread(.7),spread(.7))).normalize();at.addScaledVector(heading,length/4);points.push(at.clone());}
  const curve=new CatmullRomCurve3(points),detail=phone?20:30,sides=phone?9:14,tube=new TubeGeometry(curve,detail,radius,sides,false);
  // Taper towards the tip.
  const p=tube.attributes.position,ring=sides+1,c=new Vector3(),v=new Vector3();
  for(let i=0;i<=detail;i++){curve.getPointAt(i/detail,c);const k=1-.78*(i/detail);for(let j=0;j<ring;j++){v.fromBufferAttribute(p,i*ring+j).sub(c).multiplyScalar(k).add(c);p.setXYZ(i*ring+j,v.x,v.y,v.z);}}
  tube.computeVertexNormals();cell.add(new Mesh(tube,membrane));
  if(level>0)for(let i=0;i<2;i++)branch(cell,points[2+i],heading.clone().add(new Vector3(spread(1.8),spread(1.8),spread(1.8))).normalize(),length*.62,radius*.5,level-1);
  return curve;
 }
 function neuron(x,y,z,size,axonTo){
  const cell=new Group(),body=new SphereGeometry(1,phone?28:52,phone?20:36),p=body.attributes.position,v=new Vector3();
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const n=1+.09*Math.sin(v.x*4.1+1)+.08*Math.sin(v.y*5.3+2)+.07*Math.sin(v.z*4.7);v.multiplyScalar(n);p.setXYZ(i,v.x,v.y,v.z);}
  body.computeVertexNormals();const soma=new Mesh(body,membrane);cell.add(soma);
  const arms=phone?6:8;
  for(let i=0;i<arms;i++){const a=i/arms*Math.PI*2+spread(.5),dir=new Vector3(Math.cos(a),Math.sin(a),spread(1.2)).normalize();if(axonTo&&dir.dot(axonTo.clone().normalize())>.8)continue;branch(cell,dir.clone().multiplyScalar(.82),dir,2.3+random(),.2,phone?1:2);}
  let axon=null;
  if(axonTo){
   const end=axonTo.clone(),side=new Vector3(-end.y,end.x,spread(2)).normalize();
   axon=new CatmullRomCurve3([end.clone().normalize().multiplyScalar(.8),end.clone().multiplyScalar(.3).addScaledVector(side,.5),end.clone().multiplyScalar(.65).addScaledVector(side,-.45),end]);
   cell.add(new Mesh(new TubeGeometry(axon,phone?70:120,.13,phone?10:16,false),membrane));
   for(let i=0;i<5;i++){const t=.16+i*.17,node=new Mesh(new SphereGeometry(.24,32,22),membrane);node.position.copy(axon.getPointAt(t));node.scale.set(1,1,1.7);node.lookAt(node.position.clone().add(axon.getTangentAt(t)));cell.add(node);} // myelin
   for(let i=0;i<4;i++){const d=end.clone().normalize().add(new Vector3(spread(1.6),spread(1.6),spread(1.6))).normalize();branch(cell,end,d,1,.08,0);}
  }
  cell.position.set(x,y,z);cell.scale.setScalar(size);cell.userData={axon,soma};soma.userData.cell=cells.length;world.add(cell);cells.push(cell);return cell;
 }
 neuron(1.5,.55,0,1.02,new Vector3(-5.3,-2.7,.4));
 neuron(-5.6,2.6,-4.5,1.15,new Vector3(4.2,-1.4,2));
 neuron(6.6,-3.1,-2.5,.9,new Vector3(-3.5,-1.5,-2));
 neuron(-3.8,-3.8,-2.2,.82,new Vector3(3.8,1.9,1));
 neuron(6,4,-7,1.35,new Vector3(-4,-1.5,0));
 if(!phone)neuron(-9,-1.5,-9,1.7,new Vector3(4,2,0));

 const count=phone?60:130,cloud=new InstancedMesh(new SphereGeometry(.05,20,14),new MeshStandardMaterial({color:0xff7d6e,roughness:.35}),count),dummy=new Object3D(),motes=[];
 for(let i=0;i<count;i++)motes.push({p:new Vector3(spread(22),spread(13),spread(14)-2),s:.4+random()*1.8,v:.08+random()*.2});
 scene.add(cloud);
 function fire(i){
  const cell=cells[i];if(!cell?.userData.axon||still)return;
  const glow=new Sprite(new SpriteMaterial({map:glowMap,blending:AdditiveBlending,depthWrite:false,transparent:true}));glow.scale.setScalar(1.5);
  const lamp=phone?null:new PointLight(0xffa56b,14,4,1.6);cell.add(glow);if(lamp)cell.add(lamp);pulses.push({cell,glow,lamp,t:0});wake();
 }

 let width=1,height=1,frame=0,last=0,time=0,visible=true,dead=false,yaw=0,yawTo=0,pitch=0,pitchTo=0,next=1.2;
 function size(){const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;width=r.width;height=r.height;renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(width,height,false);camera.aspect=width/height;camera.position.z=width<height?19:13;camera.updateProjectionMatrix();render();}
 const out=new Vector3();
 function render(){
  world.rotation.set(pitch,yaw,0);world.position.x=width<height?-.9:0;world.position.y=width<height?-1.1:-.25;
  for(const [i,m] of motes.entries()){dummy.position.copy(m.p);dummy.scale.setScalar(m.s);dummy.updateMatrix();cloud.setMatrixAt(i,dummy.matrix);}cloud.instanceMatrix.needsUpdate=true;
  renderer.render(scene,camera);
  if(onPlace){const place=(p)=>{out.copy(p).applyMatrix4(cells[0].matrixWorld).project(camera);return {x:(out.x+1)/2*width,y:(1-out.y)/2*height};};
   onPlace({soma:place(new Vector3()),edge:place(new Vector3(1.1,0,0)),axon:place(cells[0].userData.axon.getPointAt(.55)),end:place(cells[0].userData.axon.getPointAt(1))});}
 }
 function draw(now){
  frame=0;const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;time+=dt;
  yaw+=(yawTo+Math.sin(time*.13)*.16-yaw)*(1-Math.exp(-dt*3));pitch+=(pitchTo+Math.sin(time*.17)*.05-pitch)*(1-Math.exp(-dt*3));
  for(const [i,c] of cells.entries()){c.rotation.z=Math.sin(time*.2+i*2)*.035;c.userData.soma.scale.setScalar(1+Math.sin(time*1.1+i)*.012);}
  for(const m of motes){m.p.x+=m.v*dt;m.p.y+=Math.sin(time*.4+m.s*9)*.05*dt;if(m.p.x>11)m.p.x=-11;}
  for(const p of [...pulses]){p.t+=dt*.62;if(p.t>=1){p.cell.remove(p.glow);p.glow.material.dispose();if(p.lamp)p.cell.remove(p.lamp);pulses.splice(pulses.indexOf(p),1);continue;}const at=p.cell.userData.axon.getPointAt(p.t);p.glow.position.copy(at);p.lamp?.position.copy(at);}
  if(time>next){next=time+2.6;fire(Math.random()*cells.length|0);}
  render();if(!still&&visible&&!document.hidden&&!dead)frame=requestAnimationFrame(draw);
 }
 function wake(){if(!frame&&!still&&visible&&!dead&&!document.hidden){last=performance.now();frame=requestAnimationFrame(draw);}}
 let drag=null;const ray=new Raycaster(),point=new Vector2();
 canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,yaw:yawTo,moved:0};canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x;drag.moved=Math.max(drag.moved,Math.abs(dx)+Math.abs(e.clientY-drag.y));yawTo=drag.yaw+dx/width*2.6;if(still){yaw=yawTo;render();}});
 canvas.addEventListener('pointerup',e=>{if(!drag)return;const tap=drag.moved<8;drag=null;if(!tap)return;const r=canvas.getBoundingClientRect();point.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);ray.setFromCamera(point,camera);const hit=ray.intersectObjects(world.children,true)[0];if(hit){let o=hit.object;while(o&&!cells.includes(o))o=o.parent;fire(cells.indexOf(o));}});
 canvas.addEventListener('pointercancel',()=>{drag=null;});
 const sight=new IntersectionObserver(([x])=>{visible=x.isIntersecting;wake();}),shape=new ResizeObserver(size),shown=()=>wake();
 sight.observe(canvas);shape.observe(canvas);document.addEventListener('visibilitychange',shown);size();wake();
 return {fire:()=>fire(0),destroy(){dead=true;cancelAnimationFrame(frame);sight.disconnect();shape.disconnect();document.removeEventListener('visibilitychange',shown);scene.traverse(o=>o.geometry?.dispose());env.dispose();bump.dispose();renderer.dispose();renderer.forceContextLoss();}};
}
