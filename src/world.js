'use strict';
// Dependency-free perspective WebGL scene. Coordinates: X across the waterfront, Y height, Z along the quay.
const World=(()=>{
const canvas=document.getElementById('world');
const gl=canvas.getContext('webgl',{antialias:true,alpha:false});
const cpu=gl?null:canvas.getContext('2d',{alpha:false});
let cpuMesh=[],cpuLast=0;
const spots={
 mira:{x:-2.3,z:2,n:'Мира',role:'Рыбачка',kind:'trade',shirt:'#d4a449',skin:'#bd785c',hair:'#483229'},
 lev:{x:-3,z:-16,n:'Лев',role:'Поставщик',kind:'trade',shirt:'#617e78',skin:'#d7aa83',hair:'#4e4b46'},
 aya:{x:-3.2,z:-29,n:'Айя',role:'Ныряльщица',kind:'trade',shirt:'#a76460',skin:'#a77260',hair:'#292729'},
 market:{x:4.7,z:-7,n:'Антон',role:'Закупщик рынка',kind:'market',shirt:'#8d987d',skin:'#d1a888',hair:'#493a34'},
 boats:{x:-2.6,z:18,n:'Марек',role:'Прокат лодок',kind:'business',shirt:'#71899f',skin:'#b9896f',hair:'#675245'},
 bar:{x:7,z:2,n:'Ольга',role:'Бар «Соль»',kind:'business',shirt:'#877594',skin:'#c19779',hair:'#5f392c'},
 shop:{x:7.7,z:-21,n:'Денис',role:'Сувенирная лавка',kind:'business',shirt:'#998269',skin:'#ce9c7d',hair:'#544541'},
 hotel:{x:7,z:-36,n:'Вера',role:'Отель «Маяк»',kind:'business',shirt:'#b6c1a8',skin:'#a77861',hair:'#4b3329'}
};
let sref=()=>null, meeting=()=>{}, isMenu=()=>false, x=-.8,z=6.4,yaw=0,pitch=.18, face=0, walk=0, speed=0, talk=null,target=null, last=0, ray=[], movers={}, lastHint='', lastGps='';
const keys=new Set(), touch=new Set(), cols=new Map(), blocks=[], binds={};
const clamp=(t,a,b)=>Math.max(a,Math.min(b,t)),mix=(a,b,t)=>a+(b-a)*t;
const pos=document.getElementById('prompt'), name=document.getElementById('marker'),gps=document.getElementById('gps'),map=document.getElementById('radar');
const mapctx=map.getContext('2d');
const view={eye:[-.1,2.7,11.4],aim:[-.2,1.3,1]};
const forward=(a)=>[Math.sin(a),0,-Math.cos(a)];
const vector=(a,b)=>a.map((v,i)=>v-b[i]);const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const h=Math.hypot(...a)||1;return a.map(v=>v/h)};
const length=(id)=>Math.hypot(spots[id].x-x,spots[id].z-z);
function colour(hex){if(!cols.has(hex))cols.set(hex,[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255));return cols.get(hex)}
let geo=[];
const add=(p,n,c,m)=>geo.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2],m);
function tri(a,b,c,hex,m=0){const n=norm(cross(vector(b,a),vector(c,a))),cl=colour(hex);add(a,n,cl,m);add(b,n,cl,m);add(c,n,cl,m)}
function quad(a,b,c,d,hex,m=0){tri(a,b,c,hex,m);tri(a,c,d,hex,m)}
function box(x,y,z,w,h,d,c,mat=0,angle=0){
 const pts=[[-w/2,0,-d/2],[w/2,0,-d/2],[w/2,0,d/2],[-w/2,0,d/2],[-w/2,h,-d/2],[w/2,h,-d/2],[w/2,h,d/2],[-w/2,h,d/2]],a=Math.cos(angle),b=Math.sin(angle);
 const k=pts.map(([u,v,t])=>[x+u*a+t*b,y+v,z-u*b+t*a]);
 for(const [j,l,n,p] of [[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0],[4,7,6,5],[0,1,2,3]])quad(k[j],k[l],k[n],k[p],c,mat);
}
function pillar(x,y,z,lower,upper,h,hex,n=8){
 const pts=(r,y)=>Array.from({length:n},(_,i)=>[x+Math.cos(i*6.283/n)*r,y,z+Math.sin(i*6.283/n)*r]);
 const a=pts(lower,y),b=pts(upper,y+h);
 for(let i=0;i<n;i++){const j=(i+1)%n;quad(a[i],b[i],b[j],a[j],hex);tri([x,y+h,z],b[j],b[i],hex)}
}
function roof(x,y,z,w,d,h,hex){
 const [l,r,b,k]=[x-w/2,x+w/2,z-d/2,z+d/2];
 quad([l,y,b],[l,y,k],[x,y+h,k],[x,y+h,b],hex,3);
 quad([x,y+h,b],[x,y+h,k],[r,y,k],[r,y,b],hex,3);
 tri([l,y,k],[r,y,k],[x,y+h,k],hex,3);
 tri([r,y,b],[l,y,b],[x,y+h,b],hex,3);
}
function palm(x,z,h,seed){
 pillar(x,0,z,.23,.13,h,'#8e775a',8);
 for(let j=0;j<8;j++){const a=j*Math.PI/4+seed,b=Math.sin(a),c=Math.cos(a),r=2.3+Math.sin(seed+j*5)*.37;
  const p=[x,h,z],tip=[x+b*r,h-.39,z+c*r],m=[x+b*r*.47,h+.48,z+c*r*.47];
  tri(p,[m[0]+c*.27,m[1],m[2]-b*.27],tip,j%2?'#3c5a48':'#547650');
  tri(p,tip,[m[0]-c*.27,m[1]-.12,m[2]+b*.27],'#49684a');
 }
}
function shadow(x,z,rx,rz){for(let j=0;j<16;j++){const a=j*Math.PI/8,b=a+Math.PI/8;tri([x,.025,z],[x+Math.cos(b)*rx,.025,z+Math.sin(b)*rz],[x+Math.cos(a)*rx,.025,z+Math.sin(a)*rz],'#6b6b5c',2)}}
function human(x,z,a,who,t,moving=false,hero=false){
 a=-a;
 const skin=who.skin||'#b78465', top=who.shirt, hair=who.hair||'#453830';
 const sn=Math.sin(a),cs=Math.cos(a),point=(u,v,k)=>[x+u*cs+k*sn,v,z-u*sn+k*cs];
 const b=(dx,dy,dz,w,h,d,col)=>box(x+dx*cs+dz*sn,dy,z-dx*sn+dz*cs,w,h,d,col,0,a);
 const w=moving?Math.sin(t)*.23:0, v=.022*Math.sin(t*.61), pants=hero?'#3b4e56':'#50595b';
 const shell=(rings,col,segments=8)=>{
  const P=rings.map(([x0,y,z0,rx,rz])=>Array.from({length:segments},(_,j)=>{
   const q=j*2*Math.PI/segments;return point(x0+Math.cos(q)*rx,y,z0+Math.sin(q)*rz)
  }));
  for(let k=0;k<P.length-1;k++)for(let j=0;j<segments;j++){
   const h=(j+1)%segments;quad(P[k][j],P[k+1][j],P[k+1][h],P[k][h],col)
  }
  for(const k of [0,P.length-1]){
   const [q,y,d]=rings[k];for(let j=0;j<segments;j++){
    const v=(j+1)%segments;k?tri(point(q,y,d),P[k][v],P[k][j],col):tri(point(q,y,d),P[k][j],P[k][v],col)
   }
  }
 };
 shadow(x+.21,z-.12,.41,.26);
 for(let i of [-1,1]){
  const j=i*.105, dx=w*i, lift=Math.max(0,dx)*.22;
  shell([[j,.115+lift,dx,.065,.078],[j,.43+lift,dx*.62,.082,.084],[j,.74,0,.098,.105],[j,.86,0,.100,.109]],pants,7);
  shell([[j,.018+lift,-.048+dx,.076,.133],[j,.091+lift,-.048+dx,.074,.117],[j,.12+lift,-.018+dx,.060,.080]],'#413d38',8);
  const ax=i*.252, aw=-dx*.55,low=.805+v*.45;
  shell([[ax+i*.017,low,aw,.042,.044],[ax+i*.014,low+.09,aw*.8,.051,.056],[ax,1.10+v,aw*.31,.053,.062]],skin,7);
  shell([[ax,1.066+v,aw*.39,.068,.071],[ax,1.226+v,.008,.075,.082],[i*.185,1.285+v,.014,.080,.086]],top,7);
 }
 shell([[0,.825+v,.015,.175,.101],[0,.97+v,0,.174,.104],[0,1.16+v,0,.225,.124],[0,1.272+v,.01,.208,.110],[0,1.325+v,.013,.10,.079]],top,10);
 shell([[0,1.295+v,0,.066,.059],[0,1.41+v,0,.058,.056]],skin,8);
 shell([[0,1.366+v,-.027,.058,.060],[0,1.414+v,-.021,.096,.085],[0,1.505+v,-.01,.108,.103],[0,1.579+v,0,.102,.094],[0,1.622+v,.006,.068,.070]],skin,10);
 for(const i of [-1,1]){
  shell([[i*.104,1.45+v,.012,.020,.024],[i*.108,1.51+v,.01,.024,.021],[i*.099,1.535+v,.012,.016,.017]],skin,6);
  b(i*.048,1.512+v,-.105,.039,.014,.015,'#e4d8c6');b(i*.051,1.512+v,-.118,.014,.015,.008,'#333635');
  b(i*.049,1.540+v,-.101,.043,.008,.013,hair);
 }
 tri(point(-.023,1.459+v,-.102),point(0,1.482+v,-.147),point(.025,1.459+v,-.102),skin);
 tri(point(0,1.534+v,-.103),point(0,1.482+v,-.147),point(-.023,1.459+v,-.102),skin);
 tri(point(.025,1.459+v,-.102),point(0,1.482+v,-.147),point(0,1.534+v,-.103),skin);
 b(0,1.426+v,-.106,.054,.007,.013,'#946252');
 shell([[0,1.568+v,.016,.114,.10],[0,1.627+v,.012,.108,.103],[0,1.678+v,.012,.065,.074]],hair,10);
 if(who.n==='Мира'||who.n==='Айя'||who.n==='Вера'||who.n==='Ольга'){
  shell([[0,1.255+v,.084,.061,.035],[0,1.453+v,.102,.092,.057],[0,1.586+v,.070,.106,.066]],hair,9);
 }
 if(hero){
  b(0,1.23+v,.119,.265,.27,.11,'#746a57');b(0,.84+v,.008,.341,.047,.209,'#4e4438');
  shell([[0,1.602+v,.002,.122,.109],[0,1.655+v,.008,.118,.10],[0,1.692+v,.013,.086,.080]],'#596461',10);
  b(0,1.608+v,-.13,.185,.021,.141,'#454e4c');
 }
}
function stall(x,z,top){
 box(x,.02,z,2.02,.12,1.6,'#ad9c84',1);box(x,.15,z,1.92,.79,.72,'#a18263',3);
 for(const i of [-.95,.95])for(const j of [-.74,.65])box(x+i,.08,z+j,.11,2.28,.11,'#716955',3);
 for(let i=0;i<8;i++){const j=i/7-.5;box(x+j*1.72,2.32,z,.251,.084,1.83,i%2?top:'#d8cbb1');box(x+j*1.72,2.2,z+.93,.251,.148,.073,i%2?top:'#d8cbb1')}
 for(let j=0;j<4;j++){box(x-.63+j*.42,.97,z,.34,.06,.33,'#686d62');box(x-.63+j*.42,1.035,z,.25,.041,.12,'#b8a795');}
}
function house(x,z,w,d,h,base,shade){
 box(x,0,z,w+.36,.17,d+.42,'#c7b99f',1);
 box(x,.16,z,w,h,d,base,1);
 roof(x,h+.16,z,w+.42,d+.42,1.34,shade);
 blocks.push([x-w/2-.23,x+w/2+.23,z-d/2-.23,z+d/2+.23]);
 for(let f=0;f<Math.floor(h/2.5);f++){
  const y=.78+f*2.39;
  for(let i=0;i<Math.floor(d/1.82);i++){
   const k=z-d/2+.86+i*1.82;
   box(x-w/2-.07,y,k,.10,1.2,.89,'#dfceae');
   box(x-w/2-.13,y+.1,k,.07,1.02,.68,'#454e52');box(x-w/2-.172,y+.11,k,.05,.97,.033,'#b5a68d');
   if(i%2===0)box(x-w/2-.22,y-.10,k,.34,.10,1.0,'#a78d72');
  }
  for(let i=0;i<Math.floor(w/1.75);i++){
   const k=x-w/2+.85+i*1.75;
   box(k,y,z+d/2+.07,.88,1.19,.11,'#d7c6a9');box(k,y+.12,z+d/2+.14,.68,.94,.06,'#54646b');
   box(k,y+.07,z+d/2+.17,.78,.052,.07,'#7f7568');
  }
 }
 box(x-w/2-.18,.1,z,.16,2.19,1.13,'#645a50',3);
 box(x-w/2-.29,2.25,z,.58,.13,1.66,shade,3);
}
function crate(x,y,z,w=.73){box(x,y,z,w,w*.63,w*.74,'#a17a56',3);box(x,y+w*.65,z,w*1.02,.048,w*.77,'#8a6c50',3);for(let i of [-.29,.29])box(x+w*i,y,z+w*.386,w*.08,w*.61,.047,'#76614b')}
function light(x,z){pillar(x,.02,z,.062,.032,4.0,'#685f53',6);box(x-.42,3.98,z,.94,.07,.07,'#686360');box(x-.84,3.87,z,.26,.12,.17,'#e4ce9d')}
function ship(x,z,big,t){
 const y=-.54+.05*Math.sin(t+x),w=big?6.6:1.55,d=big?24:4.9,h=big?1.8:.37;
 const A=[x-w/2,y,z-d/2],B=[x+w/2,y,z-d/2],C=[x+w/2,y,z+d*.33],D=[x,y,z+d*.57],E=[x-w/2,y,z+d*.33];
 const q=[A,B,C,D,E];q.forEach((v,i)=>{const n=q[(i+1)%q.length];quad(v,n,[n[0],n[1]+h,n[2]],[v[0],v[1]+h,v[2]],big?'#485a68':'#3e5e6b',3)});
 box(x,y+h*.94,z-.07,w*.93,.25,d*.83,'#d4c8ad',3);
 if(big){
  box(x,y+h,z-1.6,w*.88,2.1,d*.72,'#ded8c4',1);
  box(x,y+h+2.1,z-2.8,w*.74,1.17,d*.60,'#e8e1cd',1);
  box(x,y+h+3.26,z-4.1,w*.52,1.15,d*.39,'#eee4c6',1);
  box(x,y+h+4.4,z-5.3,1.34,1.52,1.36,'#a46856');
  for(let j=0;j<12;j++){box(x+w*.446,y+h+.96,z-9+j*1.36,.1,.49,.78,'#475964');box(x+w*.374,y+h+2.57,z-9+j*1.11,.1,.38,.64,'#647177');}
 }else{
  box(x,y+h+.22,z-.38,w*.67,.61,1.3,'#e6d9bb',1);box(x,y+h+.64,z+.3,w*.56,.21,.076,'#586b71');pillar(x,y+h+.28,z-1.05,.027,.02,1.25,'#ede1c5',6)
 }
}
function build(){
 box(-52,-1.355,-24,95,.04,140,'#4a7c89',4);
 box(9,-.64,-15.5,29.4,.64,82.0,'#9b9686',1);
 box(-5.4,-.79,-15.4,.66,.82,80,'#807f73',1);
 box(1.1,.008,-15.5,8.8,.008,80,'#676e6a',1);
 box(.2,.017,-15.5,.10,.009,80,'#b7a481',1);
 for(let i=0;i<18;i++)box(3.0,.021,25-i*4.44,.106,.009,2.5,'#c0ac83',1);
 for(const x of [-4.3,5.43])box(x,.014,-15.4,.55,.13,79,'#b9ad93',1);
 for(const z of [-44,-27,-11,6,21]){light(5.5,z);pillar(-5.29,0,z,.18,.16,.65,'#605b52');box(-5.05,.30,z,.68,.078,.22,'#615a54')}
 house(11,2,6.6,6.9,3.0,'#b79982','#876b61');
 house(12,-22,7.0,7.4,3.4,'#c5ad8b','#736966');
 house(12.1,-40,8.3,11.1,6.6,'#d2bf9e','#83736b');
 house(16,-11,10,7.2,5.0,'#a3a59b','#627174');
 for(let i=0;i<12;i++){const a=26+i*7.4;house(a,-10+Math.sin(i*7)*27,5+i%4,8+i%6,4+i%5,'#9eab9b','#737f79');}
 for(let i=0;i<11;i++){const a=i*.69;const x=17+a*6,z=-64-i*5;pillar(x,-1,z,14+i%3*3,0,9+(i*7)%7,'#879689',6)}
 for(const [x,z,h] of [[7,10,5.3],[6.8,-11,5.2],[7,-30,6],[7,-48,5],[16,8,7],[20,-2,7]])palm(x,z,h,x*z*.028);
 for(const [x,z,c] of [[-2.5,1,'#a56b61'],[-3.4,-17.4,'#708b84'],[-3.5,-30.4,'#738e95'],[5,-8.25,'#a99a78'],[-3,17,'#829598']]){
   stall(x,z,c);blocks.push([x-1.08,x+1.08,z-.6,z+.53]);
 }
 for(const [x,z] of [[-4.4,4],[-4.5,-4],[4.4,-1],[5,11],[-4.3,-13],[-4.55,-32],[8,-13],[9,-14],[-4.5,21]]){
  crate(x,0,z);if(Math.abs(x)>4.4)crate(x,.51,z-.055,.56)
 }
 box(-7.3,-.13,18,4.4,.13,3.25,'#8d7863',3);box(-7.5,-.13,-16,4.6,.13,2.9,'#8d7863',3);
 for(const z of [16.5,19.5,-17.4,-14.5])for(const x of [-5.7,-9.6])pillar(x,-.97,z,.14,.12,1.42,'#696052');
 // Sandstone sea wall, a road-facing lighthouse and a working port crane silhouette.
 pillar(4,-.05,-51,1.03,.69,7.9,'#d8c3a2',12);pillar(4,7.84,-51,.91,.91,.30,'#a2755d',12);
 pillar(4,8.13,-51,.61,.55,.72,'#e4c895',12);pillar(4,8.85,-51,.82,.16,.68,'#936d61',12);
 box(-3.8,0,-44.3,.24,7.6,.24,'#777765');box(-6.3,7.44,-44.3,5.23,.19,.20,'#777765');
 box(-8.1,4.73,-44.3,.035,2.82,.035,'#5e655d');
}
const vs=`attribute vec3 p,n,c;attribute float m;uniform mat4 vp; varying vec3 world,norm,col; varying float mat; void main(){world=p;norm=n;col=c;mat=m;gl_Position=vp*vec4(p,1.0);}`;
const fs=`precision mediump float;varying vec3 world,norm,col;varying float mat;uniform vec3 eye;uniform float clock;uniform float mood;
float h(vec2 p){return fract(sin(dot(mod(p,127.0),vec2(23.17,71.25)))*4153.18);}
void main(){vec3 N=normalize(norm);vec3 L=normalize(vec3(-0.55,0.78,0.48));float nd=max(0.0,dot(N,L));vec3 outC=col*(0.66+0.38*nd)*vec3(1.07,1.01,0.95);
 if(mat>0.5&&mat<1.5){float grit=h(floor(vec2(world.x+world.z*.8,world.z+world.y*.9)*37.0));outC*=0.93+grit*.13;}
 if(mat>1.5&&mat<2.5)outC=col*.91;
 if(mat>2.5&&mat<3.5){float seam=step(.94,fract((world.x*.77+world.z*.66+world.y*.14)*5.0));outC*=0.98-seam*.16;}
 if(mat>3.5){float w=sin(world.z*2.34+world.x*.91+clock*.95)*.48+sin(world.x*3.3-world.z*.72-clock*.71)*.27+sin(world.z*5.8+world.x*4.5+clock*1.16)*.12;
   float foam=smoothstep(.54,.82,w);outC=mix(vec3(.21,.43,.48),vec3(.59,.77,.74),foam*.53+.10*nd); }
 float d=distance(eye,world);vec3 fog=mix(vec3(.68,.75,.73),vec3(.78,.68,.55),mood*.31);outC=mix(outC,fog,smoothstep(29.0,135.0,d)*.78);
 gl_FragColor=vec4(outC,1.0);}`;
const skyVs='attribute vec2 v; varying vec2 uv; void main(){uv=v;gl_Position=vec4(v,0.,1.);}';
const skyFs=`precision mediump float;varying vec2 uv;uniform float heading;
void main(){float y=clamp(uv.y*.65+.39,0.,1.);vec3 c=mix(vec3(.92,.83,.68),vec3(.39,.60,.69),y);float b=abs(uv.x+.55+sin(heading)*.23);float d=length(vec2(b*.95,uv.y-.64));c+=vec3(.46,.29,.09)*exp(-d*4.0)+vec3(.43,.34,.23)*(1.0-smoothstep(.041,.045,d));gl_FragColor=vec4(c,1.);}`;
let prog,sky,mesh,dyn,sbuf, count=0,width=1,height=1,vp,basis;
function compile(v,f){
 const shaders=[];for(const [kind,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));shaders.push(s)}
 const p=gl.createProgram();for(const sh of shaders)gl.attachShader(p,sh);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const out={p};for(const k of ['vp','clock','eye','mood','heading'])out[k]=gl.getUniformLocation(p,k);for(const k of ['p','n','c','m','v'])out[k]=gl.getAttribLocation(p,k);return out;
}
function aspect(){return width/height}
function camera(){
 let e=view.eye,f=norm(vector(view.aim,e)),r=norm(cross(f,[0,1,0])),u=cross(r,f),s=1/Math.tan(.53),a=aspect(), n=.10,q=190;
 basis={f,r,u,s,a,e};
 const M=new Float32Array(16), A=-(q+n)/(q-n),B=-2*q*n/(q-n);
 for(let i=0;i<3;i++){M[i*4]=r[i]*s/a;M[i*4+1]=u[i]*s;M[i*4+2]=-f[i]*A;M[i*4+3]=f[i]}
 M[12]=-dot(e,r)*s/a;M[13]=-dot(e,u)*s;M[14]=dot(e,f)*A+B;M[15]=-dot(e,f);
 vp=M;
}
function screen(p){
 const {e,f,r,u,s,a}=basis,v=vector(p,e),d=dot(v,f);if(d<=.12)return null;
 return [50+50*dot(v,r)*s/(d*a),50-50*dot(v,u)*s/d,d];
}
function reshape(){
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h||!(gl||cpu))return;
 const d=Math.min(1.65,devicePixelRatio||1);width=canvas.width=Math.round(w*d);height=canvas.height=Math.round(h*d);if(gl)gl.viewport(0,0,width,height);
}
function clipWalk(a,b){
 if(a<-4.95||a>18.6||b<-51||b>23)return false;
 return !blocks.some(t=>a>t[0]&&a<t[1]&&b>t[2]&&b<t[3]);
}
function nearest(){let found=null,best=3.0;for(const id in spots){const d=length(id);if(d<best){best=d;found=id}}return found}
function interact(){
 const id=nearest();if(id&&!isMenu()&&!talk){talk=id;keys.clear();touch.clear();meeting(id)}
}
function afterTalk(){talk=null;keys.clear();touch.clear()}
function route(id){if(id in spots){target=id;gps.textContent='Маршрут: '+spots[id].n+' · следуй за отметкой';return true}return false}
function drawMap(){
 if(!mapctx)return;
 const g=mapctx,w=map.width,h=map.height;g.clearRect(0,0,w,h);g.fillStyle='#19282cd9';g.fillRect(0,0,w,h);
 const a=u=>(u+14)*w/35,b=v=>(v+53)*h/79;
 g.fillStyle='#446068';g.fillRect(0,0,a(-5),h);
 g.fillStyle='#64685f';g.fillRect(a(-5),0,a(7)-a(-5),h);
 g.fillStyle='#a5a18e';g.fillRect(a(-2),0,1,h);
 for(const id in spots){const p=spots[id];g.fillStyle=id===target?'#fed186':'#b2c4ac';g.fillRect(a(p.x)-2,b(p.z)-2,4,4)}
 g.save();g.translate(a(x),b(z));g.rotate(face);g.fillStyle='#fff4dc';g.beginPath();g.moveTo(0,-6);g.lineTo(3.8,3.8);g.lineTo(-3.8,3.8);g.closePath();g.fill();g.restore();
}
function run(ms){
 const t=ms*.001,dt=Math.min(.05,last?t-last:.016);last=t;
 if(!talk&&!isMenu()){
  const down=k=>keys.has(k)||touch.has(k), F=forward(yaw), R=[Math.cos(yaw),0,Math.sin(yaw)];
  if(down('q'))yaw-=dt*1.4;if(down('r'))yaw+=dt*1.4;
  const a=Number(down('d')||down('arrowright'))-Number(down('a')||down('arrowleft')), b=Number(down('w')||down('arrowup'))-Number(down('s')||down('arrowdown')), len=Math.hypot(a,b)||1;
  const vx=(a*R[0]+b*F[0])/len,vz=(a*R[2]+b*F[2])/len;
  const step=(down('shift')?6.8:3.85)*dt;
  if((a||b)&&clipWalk(x+vx*step,z))x+=vx*step;if((a||b)&&clipWalk(x,z+vz*step))z+=vz*step;
  if(a||b){const aim=Math.atan2(vx,-vz), dd=Math.atan2(Math.sin(aim-face),Math.cos(aim-face));face+=dd*Math.min(dt*12,1)}
  speed=mix(speed,a||b?1:0,Math.min(dt*9,1));walk+=speed*dt*(down('shift')?13:9);
 }
 const cur=nearest();
 const msg=cur&&!talk&&!isMenu()?spots[cur].n+' · '+spots[cur].role:'';
 if(msg!==lastHint){lastHint=msg;pos.hidden=!msg;pos.querySelector('span').textContent=msg;}
 if(target){const p=spots[target],d=length(target),s='Метка: '+p.n+' · '+Math.round(d)+' м';if(s!==lastGps){lastGps=s;gps.textContent=s}}
 if((gl&&prog)||cpu){
  let E,T;
  if(talk){
   const p=spots[talk],dir=norm([x-p.x,0,z-p.z]),rr=[dir[2],0,-dir[0]];
   E=[p.x+dir[0]*2.12+rr[0]*.41,1.70,p.z+dir[2]*2.12+rr[2]*.41];T=[p.x+.055,1.43,p.z];
  }else{
   const F=forward(yaw),side=[Math.cos(yaw),0,Math.sin(yaw)];
   E=[x-F[0]*4.35+side[0]*.76,2.22+pitch*2.9,z-F[2]*4.35+side[2]*.76];
   T=[x+F[0]*6.25+side[0]*.62,1.62-pitch*3.1,z+F[2]*6.25+side[2]*.62];
  }
  const b=Math.min(1,dt*(talk?7.2:10));view.eye=view.eye.map((v,i)=>mix(v,E[i],b));view.aim=view.aim.map((v,i)=>mix(v,T[i],b));
  camera();if(gl&&prog){gl.disable(gl.DEPTH_TEST);gl.useProgram(sky.p);gl.bindBuffer(gl.ARRAY_BUFFER,sbuf);gl.enableVertexAttribArray(sky.v);gl.vertexAttribPointer(sky.v,2,gl.FLOAT,false,0,0);gl.uniform1f(sky.heading,yaw);gl.drawArrays(gl.TRIANGLES,0,6);gl.disableVertexAttribArray(sky.v);
  gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.useProgram(prog.p);
  gl.uniformMatrix4fv(prog.vp,false,vp);gl.uniform3fv(prog.eye,view.eye);gl.uniform1f(prog.clock,t%1000);gl.uniform1f(prog.mood,0.35);
  draw(mesh,count);}
  geo=[];
  if(!talk)human(x,z,face,{shirt:'#9b856a'},walk,speed>.14,true);
  for(const [id,p] of Object.entries(spots))human(p.x,p.z,talk===id?Math.atan2(x-p.x,p.z-z):.2,p,t*.4);
  ship(-11,20,false,t);ship(-10.5,12,false,t);ship(-9.8,-13,false,t);ship(-11.9,-28,false,t);
  const model=sref();if(model?.owned.boats)ship(-13,15,false,t);if(model&&Game.cruise(model)){
   ship(-15.3,-26,true,t);
   for(let j=0;j<6;j++){const q=(t*(.55+j*.02)+j*8)%54-32;human(2.4+Math.sin(j*7)*2,q,.08,{shirt:['#c09c7f','#8ca7a1','#9d8eaf'][j%3]},t*6+j,true)}
  }
  if(gl&&prog){gl.bindBuffer(gl.ARRAY_BUFFER,dyn);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(geo),gl.DYNAMIC_DRAW);draw(dyn,geo.length/10);}
  else if(cpu&&t-cpuLast>1/32){drawSoftware(t);cpuLast=t;}
  const dest=target||cur||'mira',p=spots[dest],proj=screen([p.x,2.12,p.z]);
  if(proj&&!talk&&!isMenu()){
   name.hidden=false;name.style.left=clamp(proj[0],7,93)+'%';name.style.top=clamp(proj[1],12,77)+'%';const value=p.n+' · '+Math.round(proj[2])+' м';if(name.textContent!==value)name.textContent=value;
  }else name.hidden=true;
 }
 drawMap();requestAnimationFrame(run);
}
// Same perspective scene for browsers without WebGL. Triangles are near-plane
// clipped in camera space and drawn far-to-near. Simulation/input are shared.
function drawSoftware(t){
 const g=cpu,w=width,h=height,{f,r,u,s,a,e}=basis;
 const bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#83a8b2');bg.addColorStop(.51,'#d7c8aa');bg.addColorStop(1,'#899083');g.fillStyle=bg;g.fillRect(0,0,w,h);
 const sunX=w*(.19+Math.sin(yaw)*.12),sunY=h*.19;
 const sun=g.createRadialGradient(sunX,sunY,0,sunX,sunY,h*.17);sun.addColorStop(0,'#fff4cd');sun.addColorStop(.23,'#fff3c880');sun.addColorStop(1,'#f8e0b000');g.fillStyle=sun;g.fillRect(0,0,w,h);
 const fill=[],ground=[];
 const tx=(v,i)=>{const a=v[i]-e[0],b=v[i+1]-e[1],c=v[i+2]-e[2];return [a*r[0]+b*r[1]+c*r[2],a*u[0]+b*u[1]+c*u[2],a*f[0]+b*f[1]+c*f[2]]};
 function collect(v,staticGeo){
  for(let i=0;i<v.length;i+=30){
   const mat=v[i+9],n=[v[i+3],v[i+4],v[i+5]];
   if(mat!==2&&(e[0]-v[i])*n[0]+(e[1]-v[i+1])*n[1]+(e[2]-v[i+2])*n[2]<-.004) continue;
   let q=[tx(v,i),tx(v,i+10),tx(v,i+20)];if(q.every(p=>p[2]<.16)||q.every(p=>p[2]>158))continue;
   if(q.some(p=>p[2]<.16)){
    const out=[];for(let j=0;j<3;j++){const A=q[j],B=q[(j+1)%3];if(A[2]>=.16)out.push(A);if((A[2]>=.16)!==(B[2]>=.16)){const k=(.16-A[2])/(B[2]-A[2]);out.push([mix(A[0],B[0],k),mix(A[1],B[1],k),.16])}}
    q=out;if(q.length<3)continue;
   }
   const d=q.reduce((sum,p)=>sum+p[2],0)/q.length;
   const projected=q.map(p=>[w*(.5+.5*p[0]*s/(a*p[2])),h*(.5-.5*p[1]*s/p[2])]);
   if(projected.every(p=>p[0]<0)||projected.every(p=>p[0]>w)||projected.every(p=>p[1]<0)||projected.every(p=>p[1]>h))continue;
   const light=.66+.38*Math.max(0,dot(n,[-.49,.70,.43])),fog=clamp((d-28)/111,0,.68);
   const vcol=mat===4?[.34,.57,.60]:[v[i+6],v[i+7],v[i+8]];
   const rgb=vcol.map((c,j)=>Math.round(255*clamp(mix(c*light*[1.07,1.01,.95][j],[.70,.73,.68][j],fog),0,1)));
   const color='rgb('+rgb.join(',')+')';
   (staticGeo&&i<6*360?ground:fill).push({projected,d,color});
  }
 }
 collect(cpuMesh,true);collect(geo,false);
 const use=q=>{
  g.beginPath();q.projected.forEach((v,i)=>i?g.lineTo(...v):g.moveTo(...v));g.closePath();g.fillStyle=q.color;g.fill();
 };
 for(const q of ground)use(q);
 // Near-shore surface detail, projected in world coordinates.
 g.strokeStyle='#c1e1d34b';g.lineWidth=1.1;
 for(let i=0;i<64;i++){const x=-6-(i*3.93)%44,z=28-(i*2.88)%105;
  const A=screen([x,-1.23,z]),B=screen([x+.69+Math.sin(t+i)*.18,-1.23,z-.12]);if(!A||!B||A[2]<1||A[2]>108)continue;
  const X=A[0]*w*.01,Y=A[1]*h*.01;g.beginPath();g.moveTo(X,Y);g.lineTo(B[0]*w*.01,B[1]*h*.01);g.stroke();
 }
 fill.sort((a,b)=>b.d-a.d);for(const q of fill)use(q);
}
function draw(buffer,n){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);for(const [k,size,o] of [['p',3,0],['n',3,12],['c',3,24],['m',1,36]]){gl.enableVertexAttribArray(prog[k]);gl.vertexAttribPointer(prog[k],size,gl.FLOAT,false,40,o)}gl.drawArrays(gl.TRIANGLES,0,n);}
function init(state,fn,menu){
 sref=state;meeting=fn;isMenu=menu;
 if(gl){try{
  prog=compile(vs,fs);sky=compile(skyVs,skyFs);geo=[];build();mesh=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,mesh);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(geo),gl.STATIC_DRAW);count=geo.length/10;
  dyn=gl.createBuffer();sbuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,sbuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),gl.STATIC_DRAW);
  new ResizeObserver(reshape).observe(canvas);reshape();canvas.dataset.renderer='webgl';
 }catch(e){prog=null;canvas.dataset.renderer='error';gps.textContent='WebGL недоступен. Проверь аппаратное ускорение браузера.';console.error(e)}}
 else if(cpu){geo=[];build();cpuMesh=new Float32Array(geo);canvas.dataset.renderer='software-3d';new ResizeObserver(reshape).observe(canvas);reshape();}
 else gps.textContent='Браузер не смог открыть 3D-сцену.';
 const alias={ц:'w',ф:'a',ы:'s',в:'d',у:'e',й:'q',к:'r'};
 window.addEventListener('keydown',e=>{if(e.target.closest?.('input,select,textarea')||e.ctrlKey||e.altKey||e.metaKey)return;
  const k=alias[e.key.toLowerCase()]||e.key.toLowerCase();
  if(['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright','shift','q','r'].includes(k)&&!talk&&!isMenu()){e.preventDefault();keys.add(k)}
  if(k==='e'&&!e.repeat)interact();
 });
 window.addEventListener('keyup',e=>keys.delete(alias[e.key.toLowerCase()]||e.key.toLowerCase()));
 window.addEventListener('blur',()=>{keys.clear();touch.clear()});
 let drag=null;
 canvas.addEventListener('pointerdown',e=>{if(talk||isMenu())return;drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(!drag||talk||isMenu())return;yaw+=(e.clientX-drag[0])*.0054;pitch=clamp(pitch+(e.clientY-drag[1])*.0038,-.25,.62);drag=[e.clientX,e.clientY]});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{drag=null});
 for(const el of document.querySelectorAll('[data-move]')){
  el.addEventListener('pointerdown',e=>{el.setPointerCapture(e.pointerId);touch.add(el.dataset.move)});
  for(const k of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(k,()=>touch.delete(el.dataset.move));
 }
 pos.addEventListener('click',interact);requestAnimationFrame(run);
}
return {init,interact,afterTalk,route,spots};
})();
