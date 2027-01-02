/* The Concept Lab's models: solid objects, softly lit from one side, on true black.
   Each comes from concepts/models as a small mesh with the shading of its folds already measured.
   A studio of soft lights supplies the reflections, and one lamp casts a real shadow. */
import {WebGLRenderer,Scene,PerspectiveCamera,Group,Mesh,Points,Color,Vector3,Matrix4,Object3D,InstancedMesh,BufferGeometry,BufferAttribute,CatmullRomCurve3,SphereGeometry,PlaneGeometry,MeshPhysicalMaterial,MeshBasicMaterial,ShaderMaterial,DirectionalLight,PMREMGenerator,ShaderChunk,CustomToneMapping,PCFSoftShadowMap,SRGBColorSpace,AdditiveBlending,DoubleSide,DynamicDrawUsage} from './vendor/three/three.subset.min.js?v=0.160.0-3';

const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),smooth=t=>t*t*(3-2*t),ease=t=>1-Math.pow(1-clamp(t),3);
const seeded=n=>()=>{n=n*16807%2147483647;return n/2147483647;};
// Film-like response: highlights roll off softly, and black stays exactly black.
ShaderChunk.tonemapping_pars_fragment=ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }','vec3 CustomToneMapping( vec3 color ) { vec3 c = pow( max( AgXToneMapping( color ), 0. ), vec3( 1.22 ) ); float l = dot( c, vec3( .2126, .7152, .0722 ) ); return max( mix( vec3( l ), c, 1.16 ), 0. ); }');

// --- Files --------------------------------------------------------------------
const files=new Map();
async function read(name){
 const r=await fetch('concepts/models/'+name+'.mesh?v=2');if(!r.ok)throw Error('Model unavailable: '+name);
 const b=new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),size=b[0]|b[1]<<8|b[2]<<16,head=JSON.parse(new TextDecoder().decode(b.subarray(4,4+size))),n=head.v;let at=4+size;
 const p=new Float32Array(n*3),m=new Int8Array(n*3),ao=new Uint8Array(n),index=new Uint32Array(head.i);
 for(let k=0;k<3;k++){let v=0;for(let i=0;i<n;i++){let z=0;for(let j=0;j<head.w;j++)z|=b[at+i+j*n]<<(8*j);v+=z&1?-(z+1)/2:z/2;p[i*3+k]=v/32000;}at+=n*head.w;}
 for(let k=0;k<3;k++){let v=0;for(let i=0;i<n;i++){v=v+b[at+i]&255;m[i*3+k]=v;}at+=n;}
 for(let i=0,v=0;i<n;i++)ao[i]=v=v+b[at+i]&255;at+=n;
 let base=0,from=0;const N=head.i;
 const parts=head.parts.map(([object,material,points,count])=>{let top=0;for(let i=from;i<from+count;i++){const x=top-(b[at+i]|b[at+i+N]<<8|b[at+i+2*N]<<16);index[i]=x;if(x===top)top++;}
  const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(p.subarray(base*3,(base+points)*3),3));g.setAttribute('normal',new BufferAttribute(m.subarray(base*3,(base+points)*3),3,true));g.setAttribute('ao',new BufferAttribute(ao.subarray(base,base+points),1,true));g.setIndex(new BufferAttribute(points<65536?Uint16Array.from(index.subarray(from,from+count)):index.slice(from,from+count),1));base+=points;from+=count;return {object,material,geometry:g};});
 return {name,parts,position:p,normal:m,ao,yaw:-head.view[0]*Math.PI/180,pitch:head.view[1]*Math.PI/180};
}
export const load=name=>{if(!files.has(name))files.set(name,read(name).catch(e=>{files.delete(name);throw e;}));return files.get(name);};
export const prepare=names=>Promise.all(names.map(load));

// --- Surfaces -------------------------------------------------------------------
// soft: how far light travels under the surface.  deep: its colour inside a fold.  grain: size and depth of the texture.
const TISSUE={soft:.5,deep:'#8a2417',clearcoat:.4,grain:[26,.1]};
const SURFACES={
 flesh:{color:'#e6a898',roughness:.37,...TISSUE,soft:.6,clearcoat:.55},nerve:{color:'#dcae92',roughness:.42,...TISSUE,deep:'#8a3a20'},deep:{color:'#802e2b',roughness:.36,...TISSUE,deep:'#3a0806',grain:[18,.12]},vein:{color:'#59607d',roughness:.4,...TISSUE,deep:'#1c2036'},gold:{color:'#d6a063',roughness:.42,...TISSUE,deep:'#7a3a12'},fibre:{color:'#e2d4c0',roughness:.45,...TISSUE,deep:'#8a5a3a',clearcoat:.25},
 bone:{color:'#dfd3bf',roughness:.4,soft:.25,deep:'#5e4630',clearcoat:.2,grain:[40,.03]},paper:{color:'#ded5c3',roughness:.8,deep:'#4a3e30'},steel:{color:'#dcdddf',roughness:.2,metalness:1},iron:{color:'#5a5c61',roughness:.36,metalness:.45,clearcoat:.3},brass:{color:'#d9b06f',roughness:.25,metalness:1},ink:{color:'#141416',roughness:.55,clearcoat:.12},
 coral:{color:'#8c2922',roughness:.42,soft:.2,deep:'#2c0605',clearcoat:.2},wood:{color:'#7d5236',roughness:.5,deep:'#1c0d06',clearcoat:.2,wood:1,grain:[9,.05]},leaf:{color:'#5c8a45',roughness:.45,soft:.35,deep:'#16300c'},glass:{clear:1},liquid:{color:'#8f1d18',roughness:.06,transparent:true,opacity:.86,soft:.6,deep:'#3a0604',clearcoat:.6},sand:{color:'#d2a878',roughness:.9,deep:'#5a3818',grain:[90,.35]},rock:{color:'#a9a59d',roughness:.95,deep:'#1c1a18',grain:[46,.3]},ice:{color:'#7fa9bf',roughness:.24,soft:.6,deep:'#1d4058',clearcoat:.6,grain:[9,.05]},snow:{color:'#e9e8e4',roughness:.6,soft:.5,deep:'#6d8ea3',grain:[30,.08]},
 wax:{color:'#ead9bc',roughness:.45,soft:.8,deep:'#c07a3a',clearcoat:.15},flame:{glow:'#ffb060',power:5},lamp:{glow:'#ffe6bd',power:3},blue:{color:'#5d6b80',roughness:.42,deep:'#10151f',clearcoat:.3},iris:{color:'#4d7680',roughness:.35,deep:'#0a1a20',clearcoat:.5},sea:{color:'#33475a',roughness:.3,deep:'#0a1016',clearcoat:.4},cloth:{color:'#7e342e',roughness:.95,deep:'#260806',grain:[120,.3]},cloth2:{color:'#cfc3ae',roughness:.95,deep:'#4a3e30',grain:[120,.3]}};
/* Anatomy keeps its natural colours. Every other object is a quiet study piece in
   stone, graphite and steel, so that a page reads as a textbook plate. */
const NATURAL=new Set('brain split neuron cell synapse heart ear eye dna memory voice molecule lungs stomach gut kidney muscle spine cord tongue skin bloodcell artery womb chromosome virus bacteria channel axon cochlea canals rods skull tooth nose circuit'.split(' '));
const STONE={color:'#b9b4ab',roughness:.62,soft:.22,deep:'#2e2a26',clearcoat:.08,grain:[60,.035]},GRAPHITE={color:'#4b4c50',roughness:.42,metalness:.3,deep:'#0a0a0b',clearcoat:.12},ASH={...STONE,color:'#77736c'},STEEL={color:'#b9babd',roughness:.3,metalness:1};
Object.assign(SURFACES,{stone:STONE,graphite:GRAPHITE,ash:ASH,plainsteel:STEEL,glow:{glow:'#fff0dc',power:1.9},star:{star:1},absent:{absent:1}});
const STUDY={flesh:'stone',nerve:'stone',gold:'stone',fibre:'stone',bone:'stone',paper:'stone',snow:'stone',wax:'stone',cloth2:'stone',ice:'stone',sand:'stone',rock:'ash',wood:'ash',coral:'graphite',deep:'graphite',vein:'graphite',cloth:'graphite',leaf:'ash',blue:'graphite',iris:'graphite',sea:'graphite',iron:'graphite',ink:'graphite',liquid:'graphite',brass:'plainsteel',steel:'plainsteel',lamp:'glow'};
const finish=name=>name==='sun'?'star':!NATURAL.has(name);
const NOISE='float cell(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float grit(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(cell(i),cell(i+vec3(1,0,0)),f.x),mix(cell(i+vec3(0,1,0)),cell(i+vec3(1,1,0)),f.x),f.y),mix(mix(cell(i+vec3(0,0,1)),cell(i+vec3(1,0,1)),f.x),mix(cell(i+vec3(0,1,1)),cell(i+vec3(1,1,1)),f.x),f.y),f.z);}float rough3(vec3 p){return grit(p)*.6+grit(p*2.3)*.28+grit(p*5.1)*.12;}';
/* A physical material with three additions: light held in folds, light carried under the
   surface, and a fine texture. `shared` holds the values that change for a whole model. */
function surface(name,shared,{instanced=false}={}){
 const s=SURFACES[name]||SURFACES.bone;
 if(s.clear)return new MeshPhysicalMaterial({color:0,roughness:.03,ior:1.5,clearcoat:1,clearcoatRoughness:.02,transparent:true,blending:AdditiveBlending,depthWrite:false,side:DoubleSide,envMapIntensity:.7});
 // Something missing or unknown is only an outline of itself. The sun darkens to its edge, as it does in the sky.
 if(s.absent||s.star){const m=new ShaderMaterial({transparent:!!s.absent,blending:s.absent?AdditiveBlending:1,uniforms:{k:{value:1}},vertexShader:'varying vec3 n,e,at;void main(){at=position;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;gl_Position=projectionMatrix*p;}',
  fragmentShader:NOISE+'uniform float k;varying vec3 n,e,at;void main(){float c=abs(dot(normalize(n),normalize(e)));'+(s.absent?'float d=max(0.,dot(normalize(n),normalize(vec3(-.62,.62,.52))));gl_FragColor=vec4(vec3(.74,.8,.86)*(.045+.09*d+.8*pow(1.-c,2.2))*k,1.);':'float g=rough3(at*14.);vec3 q=mix(vec3(.62,.2,.05),vec3(1.,.86,.62),pow(c,.55))*(.8+.32*g);gl_FragColor=vec4(q*k,1.);')+'}'});m.userData.lum=m.uniforms.k;m.userData.glows=!!s.star;return m;}
 if(s.glow){const m=new MeshBasicMaterial({color:new Color(s.glow).multiplyScalar(s.power)});m.userData.base=m.color.clone();return m;}
 const m=new MeshPhysicalMaterial({color:s.color,roughness:s.roughness,metalness:s.metalness||0,clearcoat:s.clearcoat||0,clearcoatRoughness:.22,transparent:!!s.transparent,opacity:s.opacity??1,side:name==='leaf'||name==='paper'?DoubleSide:0}),own={soft:{value:s.soft||0},deep:{value:new Color(s.deep||'#000')},grain:{value:s.grain||[1,0]},wood:{value:s.wood||0},fire:{value:0},zone:{value:0},lit:{value:0}};
 m.userData.own=own;m.userData.tag=name;m.userData.shared=shared;m.onBeforeCompile=q=>{Object.assign(q.uniforms,own,shared);
  q.vertexShader=(instanced?'varying vec3 vAt;varying float vAo;':'attribute float ao;varying vec3 vAt;varying float vAo;')+'\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vAt=position;vAo='+(instanced?'1.':'ao')+';');
  q.fragmentShader='uniform mat3 normalMatrix;uniform float soft,wood,lum,fire,zone,lit;uniform vec2 grain;uniform vec3 deep,lamp,lampColor;varying vec3 vAt;varying float vAo;'+NOISE+'\n'+q.fragmentShader
   .replace('#include <color_fragment>','#include <color_fragment>\n if(zone>.5||abs(lit)>.01){float k=lit>0.?1.:0.;if(zone>.5){vec2 q=vec2(vAt.z,vAt.y);float back=smoothstep(-.02,.02,-.52-.22*q.y-q.x),front=smoothstep(-.02,.02,q.x-(.02-.22*(q.y-.3))),low=smoothstep(-.02,.02,min(.3-.6*q.x,.17+.4*q.x)-q.y)*smoothstep(.02,-.02,q.x-.52);float t=low*(1.-back),o=back,f=front*(1.-low),p=(1.-front)*(1.-back)*(1.-low);k=zone<1.5?f:zone<2.5?p:zone<3.5?t:zone<4.5?o:f*smoothstep(.36,.42,q.x);}if(lit<0.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33)))*vec3(1.05,.98,.9),.72);diffuseColor.rgb=mix(diffuseColor.rgb*.62,vec3(.82,.13,.11),k*.85);}\n if(wood>.5){float r=grit(vec3(vAt.x*2.,vAt.y*2.,vAt.z*2.)*vec3(1.4,9.,9.)),t=grit(vAt*vec3(5.,60.,60.));diffuseColor.rgb*=.62+.55*r+.2*t;}')
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n if(grain.y>.001){vec3 g=vAt*grain.x;float h=rough3(g),e=.12;vec3 d=vec3(rough3(g+vec3(e,0,0))-h,rough3(g+vec3(0,e,0))-h,rough3(g+vec3(0,0,e))-h)/e;normal=normalize(normal-normalMatrix*d*grain.y);}')
   .replace('#include <aomap_fragment>','vec3 fold=mix(deep,vec3(1.),smoothstep(0.,1.,vAo));reflectedLight.indirectDiffuse*=fold*mix(.35,1.,vAo);reflectedLight.directDiffuse*=mix(fold,vec3(1.),.45);reflectedLight.indirectSpecular*=vAo*vAo;reflectedLight.directSpecular*=mix(.25,1.,vAo);\n#ifdef USE_CLEARCOAT\n clearcoatSpecularIndirect*=vAo*vAo;\n#endif\n float wrap=dot(normal,lamp);reflectedLight.directDiffuse+=(max(0.,(wrap+.5)/1.5)-max(0.,wrap))*soft*fold*diffuseColor.rgb*vec3(1.,.5,.36)*lampColor*.3183*vAo;reflectedLight.directDiffuse+=fire*(vec3(1.,.42,.2)*(.35+1.5*pow(1.-abs(dot(normal,normalize(vViewPosition))),1.5))+diffuseColor.rgb*.8);')
   .replace('#include <opaque_fragment>','#include <opaque_fragment>\n gl_FragColor.rgb*=lum;');};
 m.customProgramCacheKey=()=>'clab'+(instanced?'-i':'');return m;
}
/* The studio, as reflections see it: a tall soft light on the left, a cool strip on the right,
   one behind for the rim, and darkness everywhere else. */
function studio(renderer){
 const room=new Scene(),panel=(x,y,z,w,h,k,c)=>{const m=new Mesh(new PlaneGeometry(w,h),new MeshBasicMaterial({color:new Color(c).multiplyScalar(k),side:DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);room.add(m);};
 panel(-6,5.4,3.4,4.4,6,8.5,'#fff3e6');panel(7,1.6,-1.8,1.7,8,7.5,'#e6eeff');panel(-.6,5.4,-6,8,2.2,7,'#fff0e0');panel(1.2,.4,9,8,4.5,.8,'#f6f3f0');panel(0,-7,0,12,12,.16,'#ffe9d4');
 const make=new PMREMGenerator(renderer),map=make.fromScene(room,.025,.1,40);make.dispose();room.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});return map;
}
function begin(canvas,options){const r=new WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',...options});r.outputColorSpace=SRGBColorSpace;r.toneMapping=CustomToneMapping;r.toneMappingExposure=1.12;return r;}

/* A scene is a few models that say one thing together.
     pill synapse   side by side           pill>synapse    one leads to the other
     cat|dog        one against the other  mask*3          several of one kind
     brain:frontal  one part of it in colour   books?  in clear glass: missing, or not known */
export const parse=scene=>[...(' '+scene).matchAll(/([ >|])([a-z]+)(?::([a-z]+))?(\?)?(?:\*(\d))?/g)].map(([,join,name,part='',clear,count],i)=>({join:i?join:'',name,part,clear:!!clear,count:+count||1}));
const SIGNS=new Set(['up','down','loop','stamp','pen','lens']);
// Where several of one kind stand: across, up, and how large.
const GROUPS={1:[[0,0]],2:[[-.52,.2],[.52,-.2]],3:[[-.62,-.36],[0,.5],[.62,-.36]],4:[[-.56,.46],[.56,.46],[-.56,-.5],[.56,-.5]],5:[[-.74,.48],[.74,.48],[0,0],[-.74,-.48],[.74,-.48]]},SMALL={1:1,2:.72,3:.6,4:.56,5:.44};
/* The room a model takes on the page, at its best angle and a little to either side of it. */
function extent(data){if(data.room)return data.room;const P=data.position,n=P.length/3,step=Math.max(1,n/1500|0),box=[9,-9,9,-9],cp=Math.cos(data.pitch),sp=Math.sin(data.pitch);for(const turn of [-.35,0,.35]){const c=Math.cos(data.yaw+turn),s=Math.sin(data.yaw+turn);for(let i=0;i<n;i+=step){const x=P[i*3],y=P[i*3+1],z=P[i*3+2],a=x*c+z*s,d=y*cp-(z*c-x*s)*sp;if(a<box[0])box[0]=a;if(a>box[1])box[1]=a;if(d<box[2])box[2]=d;if(d>box[3])box[3]=d;}}return data.room=box;}
/* Set the models of a scene out in a row, as close as their outlines allow. */
function arrange(list,data,arrow){
 const cast=[],plain=list.every(i=>SIGNS.has(i.name));let x=0,top=0;
 list.forEach((item,k)=>{
  const d=data[k],[l,r,b,t]=extent(d),size=SMALL[item.count]*(SIGNS.has(item.name)&&!plain?.72:1),spots=GROUPS[item.count],half=(r-l)/2,tall=(t-b)/2,wide=Math.max(...spots.map(p=>p[0]))*Math.min(1,half+.12)+half*size,high=Math.max(...spots.map(p=>Math.abs(p[1])))+tall*size;
  if(item.join==='>'){cast.push({name:'arrow',data:arrow,x:x+.72,y:0,s:.46,sign:true});x+=1.44;}else if(item.join==='|'){cast.push({x:x+.42,y:0,s:1});x+=.84;}else if(item.join)x+=.24;
  for(const [a,c] of spots)cast.push({name:item.name,clear:item.clear,data:d,part:item.part,x:x+wide+a*Math.min(1,half+.12)-(l+r)/2*size,y:c-(b+t)/2*size,s:size});
  x+=wide*2;top=Math.max(top,high);});
 for(const c of cast)c.x-=x/2;return {cast,half:[x/2,top]};
}

/* A model on a canvas.
   scene     a scene, in place of one model
   shape     name of the first model      lights   how many concepts have a place on the brain
   part      one region of the brain, shown in colour
   frame     function(w,h) giving {x,y,r} in pixels */
export function mountModel(canvas,{scene:story='',shape='brain',still=false,lights=0,frame,onHover,onPick,onFrame,onReady,part=''}={}){
 const renderer=begin(canvas,{alpha:false});renderer.setClearColor(0x000000,1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=PCFSoftShadowMap;
 const scene=new Scene(),camera=new PerspectiveCamera(24,1,.1,60),room=studio(renderer),brain=lights>0,lamp=new DirectionalLight('#fff2e4',3.1),lampAt=new Vector3(-.62,.62,.52).normalize(),share={lamp:{value:new Vector3()},lampColor:{value:new Color('#fff2e4').multiplyScalar(3.1)}};
 camera.position.z=10;scene.environment=room.texture;lamp.castShadow=true;lamp.shadow.mapSize.set(2048,2048);lamp.shadow.radius=5;lamp.shadow.bias=-.0006;lamp.shadow.normalBias=.02;scene.add(lamp,lamp.target);
 let width=1,height=1,raf=0,last=0,time=0,visible=true,dead=false,vel=0,pvel=0,drag=null,hover=-1,mask=null,frames=0,slow=0,level=1,held=false,face=null,yaw=0,pitch=0,rest=[0,0],bodies=[],main=null,ready=false,seat=null,wanted=shape,cast=null,half=null;
 const v=new Vector3(),eye=new Vector3();
 // Every model is a group of parts that share one brightness, so it can come out of the dark.
 function body(data,study=finish(data.name)){
  const group=new Group(),lum={value:1},made=new Map(),parts={},glows=[];group.matrixAutoUpdate=true;
  for(const p of data.parts){let m=made.get(p.material);if(!m){m=surface(study==='absent'?'absent':study==='star'?'star':study&&STUDY[p.material]||p.material,{...share,lum});made.set(p.material,m);if(m.userData.base)glows.push(m);if(m.userData.lum)m.userData.lum=(m.uniforms.k=lum);}
   const mesh=new Mesh(p.geometry,m),solid=m.blending!==AdditiveBlending&&!m.userData.base&&!m.userData.lum;mesh.castShadow=solid;mesh.receiveShadow=solid;mesh.frustumCulled=false;if(!parts[p.object]){parts[p.object]=new Group();group.add(parts[p.object]);}parts[p.object].add(mesh);}
  scene.add(group);const own={group,parts,data,at:0,leaving:0,made,set(k){lum.value=k;for(const m of glows)m.color.copy(m.userData.base).multiplyScalar(k*k);group.visible=k>.004;for(const m of made.values())if(m.blending===AdditiveBlending)m.envMapIntensity=.7*k;},drop(){scene.remove(group);for(const p of data.parts)p.geometry.dispose();for(const m of made.values())m.dispose();}};own.set(0);return own;
 }
 // Places for the concepts: the crowns of the folds, evenly spread, so that a chapter keeps together.
 function seats(data,n){
  const r=seeded(17),P=data.position,N=data.normal,pool=[];let count=0;for(const p of data.parts){const c=p.geometry.attributes.position.count;if(p.object.startsWith('cortex'))for(let i=count;i<count+c;i++)if(data.ao[i]>150)pool.push(i);count+=c;}
  for(let i=pool.length;i>1;){const j=r()*i--|0;[pool[i],pool[j]]=[pool[j],pool[i]];}
  let gap=.075,got=[];for(let tries=0;tries<30;tries++){const grid=new Map();got=[];for(const i of pool){const x=P[i*3],y=P[i*3+1],z=P[i*3+2],a=Math.floor(x/gap),b=Math.floor(y/gap),c=Math.floor(z/gap);let ok=true;for(let u=-1;u<2&&ok;u++)for(let w=-1;w<2&&ok;w++)for(let q=-1;q<2&&ok;q++)for(const j of grid.get((a+u)+','+(b+w)+','+(c+q))||[]){const X=P[j*3]-x,Y=P[j*3+1]-y,Z=P[j*3+2]-z;if(X*X+Y*Y+Z*Z<gap*gap){ok=false;break;}}if(!ok)continue;const k=a+','+b+','+c;grid.has(k)?grid.get(k).push(i):grid.set(k,[i]);got.push(i);if(got.length===n)break;}if(got.length>=n)break;gap*=.93;}
  while(got.length<n)got.push(pool[got.length%pool.length]);
  return got.map(i=>{const x=P[i*3],y=P[i*3+1],z=P[i*3+2],band=Math.min(17,Math.floor((1-z)*9)),a=Math.atan2(x,y);return [band*10+(band%2?-a:a),x,y,z,N[i*3]/127,N[i*3+1]/127,N[i*3+2]/127];}).sort((a,b)=>a[0]-b[0]).map(q=>q.slice(1));
 }
 // Small beads mark the concepts that are being pointed at or searched for. Otherwise there are none.
 let beads=null,level_=null,hue=null;
 function mark(){const g=new BufferGeometry(),p=new Float32Array(lights*3);seat.forEach((s,i)=>p.set([s[0]+s[3]*.012,s[1]+s[4]*.012,s[2]+s[5]*.012],i*3));g.setAttribute('position',new BufferAttribute(p,3));level_=new BufferAttribute(new Float32Array(lights),1);hue=new BufferAttribute(new Float32Array(lights),1);level_.setUsage(DynamicDrawUsage);hue.setUsage(DynamicDrawUsage);g.setAttribute('level',level_);g.setAttribute('hue',hue);
  beads=new Points(g,new ShaderMaterial({transparent:true,depthWrite:false,uniforms:{size:{value:1}},vertexShader:'attribute float level,hue;uniform float size;varying float a,h;void main(){a=level;h=hue;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=size*(.55+.45*level)*(1.+hue*.7);if(level<.01)gl_Position=vec4(2.,2.,2.,1.);}',
   fragmentShader:'varying float a,h;void main(){vec2 q=gl_PointCoord*2.-1.;float d=length(q);if(d>1.)discard;float z=sqrt(max(0.,1.-min(1.,d*d*1.25))),s=.5+.55*dot(normalize(vec3(q.x,-q.y,z)),normalize(vec3(-.5,.7,.6)));vec3 c=mix(vec3(1.,.36,.32),vec3(1.,.97,.92),h)*s;gl_FragColor=vec4(mix(vec3(.08,.01,.01),c,smoothstep(1.,.8,d)),a*smoothstep(1.,.86,d));}'}));beads.frustumCulled=false;beads.renderOrder=5;main.group.add(beads);}

 // One region of the brain in colour. For an inner part, the half in front of it is taken away.
 const ZONES={frontal:1,parietal:2,temporal:3,occipital:4,prefrontal:5};
 function single(b,part){
  for(const name of Object.keys(b.parts)){const own=name===part||name.startsWith(part+'.')||part==='right'&&name==='cortex.R'||part==='hypothalamus'&&name==='pituitary'||part==='midbrain'&&name==='peduncle';
   if(ZONES[part]&&name.startsWith('cortex'))paintPart(b,name,ZONES[part],0);else paintPart(b,name,0,own?1:-1);}
  if(!ZONES[part]&&part!=='right'&&part!=='cerebellum'&&b.parts['cortex.R'])b.parts['cortex.R'].visible=false;
  if(part==='midbrain'||part==='hypothalamus')for(const n of ['hippocampus.R','amygdala.R'])if(b.parts[n])b.parts[n].visible=false;
 }
 function paintPart(b,name,zone,lit){b.parts[name].children.forEach(m=>{const from=m.material,to=surface(from.userData.tag,from.userData.shared);to.userData.own.zone.value=zone;to.userData.own.lit.value=lit;m.material=to;b.made.set(name,to);});}
 const settle=b=>{rest=[b.data.yaw,b.data.pitch];};
 async function play(){
  const list=parse(story),[arrow,...data]=await Promise.all([list.some(i=>i.join==='>')?load('arrow'):null,...list.map(i=>load(i.name))]);if(dead)return;
  ({cast,half}=arrange(list,data,arrow));let n=0;
  for(const c of cast){c.at=still?-9:time+n++*.13;if(c.data){c.body=body(c.data,c.clear?'absent':undefined);bodies.push(c.body);if(c.part)single(c.body,c.part);}else{c.line=new Mesh(new PlaneGeometry(.014,1.5),new MeshBasicMaterial({color:'#5a534c'}));scene.add(c.line);}}
  rest=[0,0];ready=true;onReady?.(api);refresh();
 }
 async function start(){
  if(story)return play();
  const first=await load(shape);if(dead)return;main=body(first);bodies.push(main);if(part)single(main,part);settle(main);yaw=rest[0];pitch=rest[1];main.at=still?-9:time;ready=true;
  if(brain){seat=seats(first,lights);mark();}
  if(!dead){onReady?.(api);refresh();}
 }
 function size(){const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;width=r.width;height=r.height;renderer.setPixelRatio(Math.min(devicePixelRatio||1,[1,1,1.5,2][Math.round(level*3)]||1));renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();paint(0);}
 function place(b,x,y,s,ry,rx){b.group.position.set(x,y,0);b.group.scale.setScalar(s);b.group.rotation.set(rx,ry,0);}
 function paint(dt){
  if(!ready){renderer.clear();return;}
  const view=cast?{x:width/2,y:height/2,r:1}:frame(width,height),px=2*Math.tan(camera.fov*Math.PI/360)*10/height,X=(view.x-width/2)*px,Y=(height/2-view.y)*px,R=view.r*px;let reach=R*1.15,cx=X,cy=Y;
  if(cast){
   const k=Math.min(width*.468/half[0],height*.475/half[1])*px;reach=k*Math.max(...half)*1.04;
   for(const c of cast){const e=ease((time-c.at)/.8),x=c.x*k,y=c.y*k;
    if(c.line){c.line.position.set(x,y,0);c.line.scale.set(k,k*e,1);continue;}
    c.body.set(e);place(c.body,x,y,c.s*k*(.9+.1*e),c.data.yaw+(c.sign?0:yaw+(still?0:Math.sin(time*.42)*.3)-(1-e)*.6),c.data.pitch+(c.sign?0:pitch));}
  }else if(brain){
   place(main,X,Y,R,yaw,pitch);main.set(ease((time-main.at)/1.6));
   {const q=dt?1-Math.exp(-dt*12):1,L=level_.array,H=hue.array;for(let i=0;i<lights;i++){const on=i===hover?1:mask&&mask[i]===1?.9:0;L[i]+=(on-L[i])*q;H[i]+=((i===hover?1:0)-H[i])*q;}level_.needsUpdate=hue.needsUpdate=true;beads.material.uniforms.size.value=(view.dot||8)*renderer.getPixelRatio();}
  }else for(const b of [...bodies]){const into=ease((time-b.at)/.9),out=b.leaving?clamp((time-b.leaving)/.35):0,e=into*(1-smooth(out));b.set(e);if(out>=1){b.drop();bodies.splice(bodies.indexOf(b),1);continue;}
    place(b,X,Y,R*(.93+.07*e),(b===main?yaw:b.data.yaw)+(still?0:Math.sin(time*.42)*.42)-(1-into)*.55+out*.4,b===main?pitch:b.data.pitch);}
  // The shadow camera follows the model, so its detail is never wasted on empty space.
  lamp.target.position.set(cx,cy,0);lamp.position.copy(lampAt).multiplyScalar(8).add(lamp.target.position);const s=lamp.shadow.camera;if(Math.abs(s.right-reach)>.01){s.left=s.bottom=-reach;s.right=s.top=reach;s.near=Math.max(.1,8-reach*1.4);s.far=8+reach*1.6;s.updateProjectionMatrix();}
  camera.updateMatrixWorld();share.lamp.value.copy(lampAt).transformDirection(camera.matrixWorldInverse);
  renderer.render(scene,camera);onFrame?.(project);
 }
 // Where a place on the model falls on the page, and whether it faces the viewer.
 function project(p){if(!main)return {x:0,y:0,z:0};v.set(p[0],p[1],p[2]);main.group.updateMatrixWorld();v.applyMatrix4(main.group.matrixWorld);const z=(v.z-main.group.position.z)/main.group.scale.x;v.project(camera);return {x:(v.x+1)/2*width,y:(1-v.y)/2*height,z};}
 /* For labels round the model: the point of its surface that each direction on the page reaches. */
 function anchors(directions){const P=main.data.position,m=new Matrix4().makeRotationX(main.data.pitch).multiply(new Matrix4().makeRotationY(main.data.yaw)),best=directions.map(()=>[-9,null]),n=P.length/3,step=Math.max(1,n/9000|0);for(let i=0;i<n;i+=step){v.set(P[i*3],P[i*3+1],P[i*3+2]).applyMatrix4(m);directions.forEach(([x,y],k)=>{const along=v.x*x+v.y*y,off=Math.abs(v.x*y-v.y*x),s=Math.min(along,.72)-off*.9+v.z*.3;if(s>best[k][0])best[k]=[s,[P[i*3],P[i*3+1],P[i*3+2]]];});}return best.map(b=>b[1]);}
 function near(x0,y0){let best=-1,d=34*34;if(!seat)return -1;const m=main.group.matrixWorld;for(let i=0;i<lights;i++){const s=seat[i];eye.set(s[3],s[4],s[5]).transformDirection(m);if(eye.z<.12||(mask&&mask[i]!==1))continue;v.set(s[0],s[1],s[2]).applyMatrix4(m);const z=(v.z-main.group.position.z)/main.group.scale.x;v.project(camera);const x=(v.x+1)/2*width-x0,y=(1-v.y)/2*height-y0,q=x*x+y*y-z*180;if(x*x+y*y<34*34&&q<d){d=q;best=i;}}return best;}
 function tick(t){raf=0;const gap=(t-last)/1000,dt=clamp(gap,0,.05);last=t;time+=dt;
  if(!drag){yaw+=vel*dt;pitch=clamp(pitch+pvel*dt,-.9,.9);vel*=Math.exp(-dt*2.4);pvel*=Math.exp(-dt*3);const q=1-Math.exp(-dt*4);if(face!=null)yaw+=(face-yaw)*q;else if(brain&&!still&&hover<0&&!held)yaw+=dt*.1;}
  // A slow graphics chip gets a coarser picture rather than fewer frames.
  if(++frames>12&&level>.4){if(gap>.023)slow++;else if(slow)slow-=.5;if(slow>14){slow=0;level-=1/3;if(level<.5){lamp.shadow.mapSize.set(1024,1024);lamp.shadow.map?.dispose();lamp.shadow.map=null;}size();}}
  if(held&&!drag)time-=dt;
  paint(dt);if((!still||drag||Math.abs(vel)>.001)&&visible&&!dead&&!document.hidden)raf=requestAnimationFrame(tick);}
 function wake(){if(!raf&&!dead&&visible&&!document.hidden){last=performance.now();raf=requestAnimationFrame(tick);}}
 const refresh=()=>still?paint(0):wake();
 const spot=e=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];},setHover=(i,touch=false)=>{if(i===hover)return;hover=i;canvas.style.cursor=i>=0?'pointer':'';onHover?.(i,i>=0?project(seat[i]):null,touch);refresh();};
 canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,yaw,pitch,moved:0,t:performance.now(),lx:e.clientX};face=null;vel=pvel=0;});
 canvas.addEventListener('pointermove',e=>{if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved=Math.max(drag.moved,Math.abs(dx)+Math.abs(dy));if(drag.moved<6)return;if(!canvas.hasPointerCapture(e.pointerId))canvas.setPointerCapture(e.pointerId);setHover(-1);const t=performance.now(),d=Math.max(8,t-drag.t);vel=vel*.6+(e.clientX-drag.lx)*.0062/(d/1000)*.4;drag.t=t;drag.lx=e.clientX;yaw=drag.yaw+dx*.0062;pitch=clamp(drag.pitch+dy*.004,-.9,.9);refresh();}else if(onHover&&e.pointerType!=='touch')setHover(near(...spot(e)));});
 const drop=e=>{if(!drag)return;const tap=drag.moved<6&&e.type==='pointerup';if(performance.now()-drag.t>90)vel=0;vel=still?0:clamp(vel,-4,4);drag=null;if(tap&&onPick){const i=near(...spot(e));
  // A finger cannot point first: the first tap gives the name, the second opens it.
  if(e.pointerType==='touch'&&i!==hover)setHover(i,true);else if(i>=0)onPick(i);}refresh();};
 canvas.addEventListener('pointerup',drop);canvas.addEventListener('pointercancel',drop);canvas.addEventListener('pointerleave',e=>{if(!drag&&e.pointerType!=='touch')setHover(-1);});
 const sight=new IntersectionObserver(([x])=>{visible=x.isIntersecting;wake();}),sized=new ResizeObserver(size),shown=()=>wake();sight.observe(canvas);sized.observe(canvas);document.addEventListener('visibilitychange',shown);
 const api={
  form(name){if(name===wanted)return;wanted=name;load(name).then(d=>{if(dead||wanted!==name)return;if(main)main.leaving=still?-9:time;main=body(d);main.at=still?-9:time+.12;bodies.push(main);settle(main);yaw=rest[0];pitch=rest[1];face=null;vel=0;refresh();}).catch(()=>{});},
  mask(m){mask=m;refresh();},hold(on){held=on;if(on)vel=pvel=0;},project,anchors,
  // Turn part of the way towards one side, or back to the front.
  face(a){face=a==null?rest[0]:rest[0]+a;if(still)yaw=face;refresh();},
  destroy(){dead=true;cancelAnimationFrame(raf);sight.disconnect();sized.disconnect();document.removeEventListener('visibilitychange',shown);for(const b of [...bodies])b.drop();cast?.forEach(c=>{c.line?.geometry.dispose();c.line?.material.dispose();});beads?.geometry.dispose();beads?.material.dispose();room.dispose();lamp.shadow.map?.dispose();renderer.dispose();renderer.forceContextLoss();}};
 size();wake();return start().then(()=>api);
}

/* The same matter under a drawing. Experiments place cells and fibres in ordinary canvas
   coordinates; here each one is a solid thing under the same lamp, and a firing cell lights up. */
export async function mountLayer(canvas=document.createElement('canvas')){
 const cell=await load('cell'),renderer=begin(canvas,{alpha:true}),room=studio(renderer),scene=new Scene(),camera=new PerspectiveCamera(20,1,10,9000),stage=new Group(),lamp=new DirectionalLight('#fff2e4',3.1),lampAt=new Vector3(-.5,.66,.56).normalize(),share={lamp:{value:lampAt},lampColor:{value:new Color('#fff2e4').multiplyScalar(3.1)},lum:{value:1}};
 lamp.position.copy(lampAt);scene.environment=room.texture;scene.add(stage,lamp);
 const round=new SphereGeometry(1,48,32),lump=new SphereGeometry(1,72,48),white=g=>{const n=g.attributes.position.count;g.setAttribute('ao',new BufferAttribute(new Uint8Array(n).fill(255),1,true));return g;};white(round);white(lump);
 {const p=lump.attributes.position,v=new Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);v.multiplyScalar(1+.012*Math.sin(v.x*4.1+1)+.012*Math.sin(v.y*5.3+2)+.01*Math.sin(v.z*4.7));p.setXYZ(i,v.x,v.y,v.z);}lump.computeVertexNormals();}
 const MOST=1200,small=new InstancedMesh(new SphereGeometry(1,20,14),surface('bone',share,{instanced:true}),MOST),shade=new Color(),thing=new Object3D();small.material.color.set('#fff');small.frustumCulled=false;small.setColorAt(0,shade);small.instanceColor.setUsage(DynamicDrawUsage);small.instanceMatrix.setUsage(DynamicDrawUsage);stage.add(small);
 const pools={orb:[],nerve:[]},used={orb:0,nerve:0},fibres=new Map();let W=1,H=1,ratio=1,tick=0,few=0;
 const take=(kind,geometry)=>{let m=pools[kind][used[kind]];if(!m){m=new Mesh(geometry,surface(kind==='nerve'?'nerve':'flesh',share));m.frustumCulled=false;stage.add(m);pools[kind].push(m);}used[kind]++;m.visible=true;return m;},dress=(m,color,glow,organic=true)=>{if(m.tone!==color){m.tone=color;m.material.color.set(color).multiplyScalar(.8);}const o=m.material.userData.own;o.fire.value=clamp(glow);o.soft.value=organic?.5:.25;o.grain.value=organic?[16,.09]:[1,0];};
 return {canvas,
  sway(a,b){stage.rotation.set(b,a,0);},time(){},
  begin(w,h,k=1){if(w!==W||h!==H||k!==ratio){W=w;H=h;ratio=k;renderer.setPixelRatio(k);renderer.setSize(w,h,false);camera.aspect=w/h;camera.position.set(0,0,h/2/Math.tan(Math.PI/18));camera.updateProjectionMatrix();}used.orb=used.nerve=few=0;tick++;},
  orb(X,Y,rx,ry,color,glow,glowColor,organic,turn=0){
   if(!organic&&Math.max(rx,ry)<16&&few<MOST){thing.position.set(X-W/2,H/2-Y,0);thing.scale.set(rx,ry,Math.min(rx,ry));thing.updateMatrix();small.setMatrixAt(few,thing.matrix);small.setColorAt(few++,shade.set(color).multiplyScalar(.8));return;}
   const m=take('orb',round);m.geometry=organic?lump:round;dress(m,color,glow,organic);m.position.set(X-W/2,H/2-Y,0);m.scale.set(rx,ry,Math.min(rx,ry));m.rotation.set(turn*.35,turn,0);
  },
  // A whole nerve cell. `skip` is the side left free for an axon.
  nerve(X,Y,r,color,glow,skip,reach,t){const m=take('nerve',cell.parts[0].geometry);dress(m,color,glow);const s=r/.36;m.position.set(X-W/2,H/2-Y,0);m.scale.set(s*(skip===Math.PI?-1:1)*(.8+.2*reach),s*(.8+.2*reach),s);m.rotation.set(Math.sin(t*.4)*.05,Math.sin(t*.31)*.12,0);},
  tube(points,width,color,tip){
   const id=color+'|'+tip+'|'+width.toFixed(1)+'|'+points.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')+'|'+W+'|'+H;let f=fibres.get(id);
   if(!f){
    const curve=new CatmullRomCurve3(points.map(([x,y,z=0])=>new Vector3(x-W/2,H/2-y,z))),n=Math.round(clamp(curve.getLength()/7,8,120)),R=18,p=new Float32Array((n+1)*(R+1)*3),q=new Float32Array(p.length),index=[],c=new Vector3(),t=new Vector3(),a=new Vector3(),b=new Vector3();
    for(let i=0,k=0;i<=n;i++){const u=i/n;curve.getPointAt(u,c);curve.getTangentAt(u,t);a.set(0,0,1).cross(t).normalize();b.crossVectors(t,a);const w=width/2*(1-(1-tip)*Math.pow(u,.8));for(let j=0;j<=R;j++,k+=3){const e=j/R*TAU,C=Math.cos(e),S=Math.sin(e);q.set([a.x*C+b.x*S,a.y*C+b.y*S,a.z*C+b.z*S],k);p.set([c.x+q[k]*w,c.y+q[k+1]*w,c.z+q[k+2]*w],k);if(i<n&&j<R){const o=i*(R+1)+j;index.push(o,o+R+1,o+1,o+1,o+R+1,o+R+2);}}}
    const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(p,3));g.setAttribute('normal',new BufferAttribute(q,3));g.setIndex(index);white(g);f=new Mesh(g,surface('nerve',share));f.material.side=DoubleSide;f.material.color.set(color);f.material.userData.own.grain.value=[1,0];f.frustumCulled=false;stage.add(f);fibres.set(id,f);
   }
   f.seen=tick;
  },
  end(){for(const k in pools)for(let i=used[k];i<pools[k].length;i++)pools[k][i].visible=false;for(const [k,f] of fibres)if(f.seen!==tick){stage.remove(f);f.geometry.dispose();f.material.dispose();fibres.delete(k);}small.count=few;small.instanceMatrix.needsUpdate=small.instanceColor.needsUpdate=true;renderer.render(scene,camera);},
  destroy(){scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});round.dispose();lump.dispose();room.dispose();renderer.dispose();renderer.forceContextLoss();}};
}
