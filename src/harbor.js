'use strict';
// Three owns only the image. Navigation, saves, interactions and world coordinates stay in World.
function Harbor(canvas,art,fail){
 const T=THREE;
 const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'});
 const gl=renderer.getContext();
 renderer.debug.onShaderError=(gl,program,vertex,fragment)=>{
  throw Error('Ошибка шейдера Three.js · '+(gl.getProgramInfoLog(program)||gl.getShaderInfoLog(fragment)||gl.getShaderInfoLog(vertex)));
 };
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene(),eye=new T.PerspectiveCamera(54,1,.045,196);
 let dusk=0;
 const skyColor=new T.Color(0xfde5bf);
 scene.background=skyColor;scene.fog=new T.FogExp2(0xf5dfbd,.013);
 const hemi=new T.HemisphereLight(0xfffcf4,0xb6b8bf,1.77),sun=new T.DirectionalLight(0xffe6bc,2.38);
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
 Object.assign(sun.shadow.camera,{left:-14,right:14,bottom:-14,top:14,near:1,far:74});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.019;sun.shadow.bias=-.00026;
 scene.add(hemi,sun,sun.target);
 const lamp=(x,y,z,c,p,dist)=>{let l=new T.PointLight(c,p,dist,2);l.position.set(x,y,z);scene.add(l);return l};
 const lampA=lamp(-1.6,2.49,-1,0xffdea6,0,7),lampB=lamp(1.65,2.52,1.4,0xffecc5,0,8);
 const tex=new T.TextureLoader().load(CapArt.sky);tex.colorSpace=T.SRGBColorSpace;
 const sky=new T.Mesh(new T.SphereGeometry(162,48,22),new T.ShaderMaterial({
  uniforms:{sky:{value:tex},evening:{value:0}},side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform float evening;uniform sampler2D sky;varying vec3 dir;
  void main(){
   vec3 v=normalize(dir);float y=smoothstep(-.05,.86,v.y);
   vec3 haze=vec3(.87,.86,.752);
   vec3 cloud=texture2D(sky,vec2(.5+atan(v.x,-v.z)*.15915494,clamp(.19+v.y*1.04,.04,.99))).rgb;
   vec3 c=mix(haze,mix(vec3(.16,.42,.71),cloud,.78),smoothstep(-.05,.295,v.y));
   c=mix(c,mix(vec3(1.,.352,.126),cloud*vec3(.68,.35,.63),smoothstep(.0,.48,v.y)),evening);
   float sun=max(0.,dot(v,normalize(vec3(-.72,.47,.51))));
   gl_FragColor=vec4(c+vec3(1.,.79,.42)*(.39*pow(sun,9.)+pow(sun,190.)),1.);
   #include <colorspace_fragment>
  }`
 }));sky.renderOrder=-2;scene.add(sky);
 const mirror=new T.PerspectiveCamera(),rt=new T.WebGLRenderTarget(440,272);
 const waves=new T.ShaderMaterial({
  uniforms:{clock:{value:0},reflection:{value:rt.texture},size:{value:new T.Vector2()}},
  vertexShader:`varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
  fragmentShader:`varying vec3 wp;uniform float clock;uniform sampler2D reflection;uniform vec2 size;
   float hash(vec2 p){return fract(sin(dot(p,vec2(71.37,153.63)))*23703.17);}
   float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
   }
   void main(){
    vec2 p=wp.xz;float t=clock;
    float a=noise(p*vec2(2.,6.)+vec2(t*.54,t*.34))-.5,b=noise(p*vec2(6.,2.)-vec2(t*.72,t*.22))-.5;
    float w=sin(p.x*3.+p.y*2.+t)*.048;
    vec3 n=normalize(vec3(a*.37+w,1.,b*.29+w));
    vec3 V=normalize(cameraPosition-wp);
    vec2 uv=gl_FragCoord.xy/size;
    vec3 refl=texture2D(reflection,vec2(uv.x,1.-uv.y)+n.xz*vec2(.066,.142)).rgb;
    float f=.19+.68*pow(1.-max(0.,dot(V,n)),3.);
    vec3 ocean=mix(vec3(.009,.17,.205),vec3(.025,.41,.42),.34+a*.42+b*.18+.21*sin(p.y*.49+p.x*.2));
    float foam=min(abs(p.x+5.73),min(abs(length((p-vec2(-13.6,3.55))*vec2(1.,.4))-1.4),max(abs(p.y-5.6)-1.4,abs(p.x+7.82)-2.5)));
    float white=(1.-smoothstep(.0,.32,abs(foam)+a*.35))*smoothstep(-.26,.41,b+a);
    float glint=pow(max(0.,dot(reflect(-V,n),normalize(vec3(-.78,.38,.48)))),212.);
    vec3 c=mix(ocean,refl,f)+glint*vec3(2.,1.45,.82)+white*.74;
    gl_FragColor=vec4(mix(c,vec3(.77,.75,.66),smoothstep(27.,110.,distance(wp,cameraPosition))),1.);
    #include <colorspace_fragment>
   }`
 });
 const water=new T.Mesh(new T.PlaneGeometry(149,198),waves);water.rotation.x=-Math.PI/2;water.position.set(-80.22,-1.315,-8);scene.add(water);
 const batches=new Map(),materials=[],models={},actors=new Map();
 let pending=true,tileLoaded=false,current,first=true,lastMirror=-100;
 const alloy=new T.MeshStandardMaterial({vertexColors:true,metalness:.22,roughness:.48,side:T.DoubleSide});
 const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.77,side:T.DoubleSide});
 new T.GLTFLoader().parse(Uint8Array.from(atob(CapArt.models),c=>c.charCodeAt(0)).buffer,'',result=>{
  result.scene.traverse(n=>{if(n.isMesh)models[n.name]=n.geometry});
  if(!models.SkipperBody||!models.Mackerel){fail(Error('GLB: нет моделей'));return}
  pending=false;canvas.dataset.models='ready';
 },fail);
 function mat(k){
  if(materials[k])return materials[k];
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:k===10?.24:k===9?.15:.85,metalness:k===10?.52:0,side:T.DoubleSide});
  if(k===8){m.transparent=true;m.opacity=.16;m.depthWrite=false;m.roughness=.12}
  if(k===9||k===8){
   m.onBeforeCompile=shader=>{shader.uniforms.seaSky={value:tex};shader.fragmentShader='uniform sampler2D seaSky;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 refV=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float f=1.-abs(dot(normal,normalize(vViewPosition)));
    vec3 reflected=texture2D(seaSky,vec2(.5+atan(refV.x,-refV.z)*.15915,clamp(.18+refV.y,.04,.97))).rgb;
    outgoingLight=mix(outgoingLight,reflected,.29+.57*f);
    #include <opaque_fragment>`)};
  }
  if(k===12){m.emissive.set(0xffbc53);m.emissiveIntensity=.1}
  return materials[k]=m;
 }
 // Derive tangent-space relief from the bundled CC0 atlas. Keep albedo in sRGB.
 function textureMaps(){
  if(!art.tile||tileLoaded)return;
  tileLoaded=true;
  for(const [k,l,t] of [[1,256,0],[3,0,256],[5,0,0],[6,256,256],[11,256,0]]){
   const c=document.createElement('canvas');c.width=c.height=256;
   const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(art.tile,l,t,256,256,0,0,256,256);
   if(k===11){
    g.fillStyle='#f8fbf8';g.fillRect(0,0,256,256);
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){
     g.fillStyle=['#bed5d2','#accdc7','#bbdad4','#d4e5e0'][(i*3+j*j+i*j)%4];g.fillRect(32*i+1,32*j+1,30,30);
    }
   }
   const pix=g.getImageData(0,0,256,256).data,grad=new Uint8Array(256*256*4);
   const v=(x,y)=>pix[((x&255)+256*(y&255))*4];
   for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    let i=4*(x+y*256),u=v(x-1,y)-v(x+1,y),r=v(x,y+1)-v(x,y-1),len=127/Math.hypot(u,r,85);
    grad[i]=128+u*len;grad[i+1]=128+r*len;grad[i+2]=128+85*len;grad[i+3]=255;
   }
   const normal=new T.DataTexture(grad,256,256);normal.flipY=true;normal.generateMipmaps=true;
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
   for(const a of [normal,map]){
    a.wrapS=a.wrapT=T.RepeatWrapping;a.anisotropy=4;a.minFilter=T.LinearMipMapLinearFilter;a.magFilter=T.LinearFilter;a.needsUpdate=true;
   }
   const m=mat(k);m.map=map;m.normalMap=normal;m.normalScale.setScalar(k===5?.29:k===6?.69:.47);m.needsUpdate=true;
  }
  canvas.dataset.textures='ready';
 }
 function geometry(data,name){
  const group=new T.Group(),pieces=new Map(),tint=new T.Color();
  for(let i=0;i<data.length;i+=30){
   const m=data[i+9];if(m===2||m===4||m===7)continue;
   if(!pieces.has(m))pieces.set(m,{p:[],n:[],c:[],uv:[]});
   const q=pieces.get(m),s=({1:.39,3:.53,5:.255,6:.35,11:.58})[m]||1;
   let gain=({1:1.55,3:1.94,5:4.1,6:2.1,11:1.13})[m]||1;
   tint.setRGB(data[i+6],data[i+7],data[i+8],T.SRGBColorSpace).multiplyScalar(gain);
   for(let j=i;j<i+30;j+=10){
    let x=data[j],y=data[j+1],z=data[j+2],nx=data[j+3],ny=data[j+4],nz=data[j+5];
    q.p.push(x,y,z);q.n.push(nx,ny,nz);
    const ao=m===1||m===11?.72+.28*Math.min(1,Math.max(0,y*1.4)):1;
    q.c.push(tint.r*ao,tint.g*ao,tint.b*ao);
    q.uv.push((Math.abs(nx)>.54?z:x)*s,(Math.abs(ny)>.54?z:y)*s);
   }
  }
  for(const [k,v] of pieces){
   const g=new T.BufferGeometry();
   for(const [key,a] of [['position',v.p],['color',v.c],['normal',v.n],['uv',v.uv]])g.setAttribute(key,new T.Float32BufferAttribute(a,key==='uv'?2:3));
   const obj=new T.Mesh(g,mat(k));obj.castShadow=k!==8&&k!==5;obj.receiveShadow=true;group.add(obj);
  }
  group.name=name;scene.add(group);return group;
 }
 function sign(s){
  const c=document.createElement('canvas');c.width=1024;c.height=192;
  const g=c.getContext('2d');g.textAlign='center';g.textBaseline='middle';
  g.fillStyle=s.dark?'#16363d':'#fff4d2';g.font='900 100px sans-serif';g.fillText(s.label,512,s.sub?66:99,985);
  if(s.sub){g.font='bold 43px sans-serif';g.fillStyle='#ffdda6';g.fillText(s.sub.split('').join(' '),512,152,958)}
  const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
  const m=new T.Mesh(new T.PlaneGeometry(s.w,s.h),new T.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false}));
  m.position.set(s.x,s.y,s.z);return m;
 }
 function part(node,key,material=cloth){
  const m=new T.Mesh(models[key],material);m.castShadow=true;m.receiveShadow=true;node.add(m);return m;
 }
 const DOWN=new T.Vector3(0,-1,0);
 function bone(node,A,B){
  const delta=new T.Vector3().fromArray(B);node.position.fromArray(A);delta.sub(node.position);
  node.scale.y=delta.length();node.quaternion.setFromUnitVectors(DOWN,delta.normalize());
 }
 function person(a,t){
  const {who,hero,pose,legs}=a,role=hero?'Skipper':who.n==='Мира'?'Mira':['Ольга','Айя','Вера'].includes(who.n)||who.female?'Woman':'Man';
  let rig=actors.get(who);
  if(!rig){
   const g=new T.Group(),body=part(g,role+'Body'),head=part(g,role+'Head'),eyes=part(head,'Eyes');
   const limbs=[0,1].map(()=>['Jeans','Shin','Boot',role+'Sleeve',role+'Wrist',role+'Hand'].map(k=>part(g,k)));
   if(!hero&&role!=='Mira'){
    const c=new T.Color(who.shirt),base=new T.Color(role==='Man'?0x497883:0xea956b);
    const shirt=cloth.clone();shirt.color.setRGB(c.r/base.r,c.g/base.g,c.b/base.b);
    body.material=shirt;for(const arm of limbs)arm[3].material=shirt;
   }
   scene.add(g);actors.set(who,rig={g,body,head,eyes,mouth:part(head,'Mouth'),limbs});
  }
  const {g,body,head,eyes,mouth,limbs}=rig;
  g.visible=true;g.position.set(a.x,a.y,a.z);g.rotation.y=-a.face;
  const reaction=who.reaction||0,nod=(t-(who.start||0)),r=Math.exp(-Math.max(0,nod)*1.3);
  body.position.set(0,.872+a.v,0);body.rotation.set(-a.lean,.07*a.weight,-.032*a.weight);
  head.position.set(.007*a.weight,1.473+a.v,-a.lean*.52);
  head.rotation.set(.027*Math.sin(t*2.7)+(who.talking?r*Math.sin(nod*8)*.21:0),
   who.talking?(reaction===1?.26*r*Math.sin(nod*11):.026*Math.cos(t*2)):.075*Math.sin(a.cadence),reaction===2?.18*r:0);
  mouth.position.set(0,-.052,-.119);
  mouth.scale.y=1+(who.talking&&nod<3.2?.9*Math.abs(Math.sin(t*8.15)):0);
  eyes.scale.y=a.eyeOpen;eyes.position.y=.022*(1-a.eyeOpen);
  for(let j=0;j<2;j++){
   const [thigh,calf,foot,arm,wrist,hand]=limbs[j],{hip,knee,ank,S,E,W}=legs[j];
   bone(thigh,hip,knee);bone(calf,knee,ank);foot.position.fromArray(ank);
   foot.rotation.y=(j?-.1:.1);foot.rotation.x=Math.max(0,ank[1]-.12)*-.78;
   bone(arm,S,E);bone(wrist,E,W);hand.position.fromArray(W);
  }
 }
 // Reuse static ship buffers while the hull follows the swell.
 const fleet=new Map();
 function draw(frame){
  const {view,x,z,t,room,base,geo,decals,fish,people,boats,light,cruise}=frame;
  textureMaps();
  if(!batches.has(room)){
   const group=geometry(base,room||'Quay');
   for(const s of decals)if((s.room||null)===room)group.add(sign(s));
   batches.set(room,group);
  }
  if(!pending&&!batches.get(room).userData.dressed){
   const group=batches.get(room);group.userData.dressed=true;
   for(const item of fish)if(item.room===room){const m=part(group,'Mackerel',alloy);m.scale.setScalar(item.size);m.rotation.y=item.angle;m.position.set(item.x,item.y,item.z)}
  }
  for(const [id,g] of batches)g.visible=room===id;
  for(const v of fleet.values())v.visible=false;
  for(const b of boats){
   if(!fleet.has(b.id))fleet.set(b.id,geometry(b.mesh,b.id));
   let o=fleet.get(b.id);o.visible=true;o.position.set(b.x,b.y,b.z);o.rotation.z=.017*Math.sin(t+b.z);
  }
  for(const a of actors.values())a.g.visible=false;
  if(!pending)for(const a of people)person(a,t);
  if(current){scene.remove(current);for(const n of current.children)n.geometry.dispose();current=null}
  if(geo.length)current=geometry(geo,'Moving cargo');
  const inside=!!room;
  dusk+=((frame.sunset?1:0)-dusk)*.092;
  sky.material.uniforms.evening.value=dusk;
  if(materials[12])materials[12].emissiveIntensity=.1+dusk*2.7;
  scene.fog.color.setRGB(.916,.759-dusk*.485,.547-dusk*.429);
  eye.aspect=canvas.width/canvas.height;eye.fov=frame.talk?37:inside?61:54;eye.updateProjectionMatrix();
  eye.position.fromArray(view.eye);eye.lookAt(...view.aim);sky.position.copy(eye.position);sky.visible=!inside;
  const warm=room==='bar'||room==='hotel';
  hemi.intensity=inside?(warm?1.27:1.83):1.88-1.23*dusk;
  sun.color.setRGB(1,.795-.472*dusk,.492-.378*dusk);sun.intensity=inside?0:2.38-.36*dusk;sun.castShadow=!inside;
  sun.target.position.set(x,0,z);sun.position.set(x-19,26-18*dusk,z+17-29*dusk);
  lampA.color.set(warm?0xffae63:room==='mira'?0xe0faff:light||0xffde9d);
  lampB.color.set(warm?0xffd392:room==='mira'?0xffe9bb:0xe6f3ff);
  lampA.intensity=inside?10:0;lampB.intensity=inside?12:0;
  if(inside){lampA.position.set(-.56,2.44,-2.16);lampB.position.set(1,2.55,1.58)}
  if(!inside){
   const nearest=frame.streetLights.slice().sort((a,b)=>Math.hypot(a[0]-x,a[2]-z)-Math.hypot(b[0]-x,b[2]-z));
   for(const [i,l] of [lampA,lampB].entries()){
    const p=nearest[i*2];if(!p)continue;
    l.position.fromArray(p);l.color.set(0xffbb60);l.intensity=25*dusk;
   }
  }
  if(!inside&&t-lastMirror>1/24){
   lastMirror=t;water.visible=false;mirror.copy(eye);mirror.position.y=-2.63-eye.position.y;
   mirror.lookAt(view.aim[0],-2.63-view.aim[1],view.aim[2]);
   renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(rt);renderer.render(scene,mirror);
   renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=true;
  }
  water.visible=!inside;waves.uniforms.clock.value=t%2048;waves.uniforms.size.value.set(canvas.width,canvas.height);
  renderer.render(scene,eye);
  if(first){
   const p=new Uint8Array(4);gl.readPixels(canvas.width>>1,canvas.height>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);
   if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR||p[0]+p[1]+p[2]<4)throw Error('WebGL: пустой первый кадр');
   first=false;canvas.dataset.frame='ready';
  }
 }
 return {draw,resize:(w,h)=>renderer.setSize(w,h,false),dispose:()=>{rt.dispose();renderer.dispose()}};
}
