'use strict';
// Shared world simulation with Three.js, legacy GL and software rasterization. Coordinates: X across the waterfront, Y height, Z along the quay.
const World=(()=>{
let canvas=document.getElementById('world');
let gl=null,cpu=null,resizeWatcher=null,drag=null, firstGpuFrame=true;
let prog,sky,mesh,dyn,sbuf,count=0,width=1,height=1,vp,basis;
let cpuMesh=[],cpuLast=-Infinity,painted=false;
let cpuWidth=860,cpuBudget=28,cpuFrames=0;
const params=new URLSearchParams(location.search),quality=params.get('graphics')||'auto';
const weak=['low','software','cpu'].includes(quality);
const tryGPU=quality==='classic';
let sunset=false;
let high=null,people=[],boats=[],dots=[],floor=0,firstPerson=false,manualView=false,rangeSetting=3.95;
const player={shirt:'#ca7031',seed:18};
if(weak)cpuWidth=640;
const help=document.getElementById('render-warning');
const boundCanvases=new WeakSet();
const art={tile:null,sky:null,pixels:null,tileGL:null,skyGL:null};
function asset(key){
 const im=new Image();im.onload=()=>{
  art[key]=im;
  if(key==='tile'){
   const c=document.createElement('canvas');c.width=im.width;c.height=im.height;
   const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);
   art.pixels=g.getImageData(0,0,c.width,c.height).data;
  }
  if(gl&&prog){try{textureUpload(key,im);if(art.tile&&art.sky)canvas.dataset.textures='ready';}catch(e){fallback(e)}}
 };im.src=CapArt[key];
}
function textureUpload(key,im){
 const slot=key+'GL', tex=art[slot]||gl.createTexture();
 gl.bindTexture(gl.TEXTURE_2D,tex);
 if(im)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
 else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,255]));
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 if(key==='tile'&&im){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)}
 else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 art[slot]=tex;
}
const spots={
 mira:{x:-2.3,z:2,n:'Мира',role:'Рыбачка',kind:'trade',shirt:'#d4a449',skin:'#bd785c',hair:'#483229'},
 lev:{x:-3,z:-16,n:'Лев',role:'Поставщик',kind:'trade',shirt:'#617e78',skin:'#d7aa83',hair:'#4e4b46'},
 aya:{x:-3.2,z:-29,n:'Айя',role:'Ныряльщица',kind:'trade',shirt:'#a76460',skin:'#a77260',hair:'#292729'},
 market:{x:5.86,z:-7,n:'Антон',role:'Закупщик рынка',kind:'market',shirt:'#8d987d',skin:'#d1a888',hair:'#493a34'},
 boats:{x:-2.6,z:18,n:'Марек',role:'Прокат лодок',kind:'business',shirt:'#71899f',skin:'#b9896f',hair:'#675245'},
 bar:{x:7,z:2,n:'Ольга',role:'Бар «Соль»',kind:'business',shirt:'#877594',skin:'#c19779',hair:'#5f392c'},
 shop:{x:7.7,z:-21,n:'Денис',role:'Сувенирная лавка',kind:'business',shirt:'#998269',skin:'#ce9c7d',hair:'#544541'},
 hotel:{x:7,z:-36,n:'Вера',role:'Отель «Маяк»',kind:'business',shirt:'#b6c1a8',skin:'#a77861',hair:'#4b3329'}
};
let sref=()=>null, meeting=()=>{}, isMenu=()=>false, x=-.19,z=9.11,yaw=-.29,pitch=.062, face=0, walk=0, speed=0, talk=null,target='mira', last=0, ray=[], movers={}, lastHint='', lastGps='';
// Each street entrance leads to a separate, fully navigable interior mesh.
const interiors={
 mira:{sign:'СВЕЖАЯ РЫБА',sub:'ЛАВКА МИРЫ',w:6.4,d:9.6,h:3.13,ext:5.16,color:'#53777a',light:'#edd8a8',style:'fish'},
 lev:{sign:'ПОСТАВЩИКИ',sub:'СКЛАД ЛЬВА',w:7.6,d:10.4,h:3.73,ext:4.55,color:'#738165',light:'#e5d39a',style:'store'},
 aya:{sign:'МОРСКИЕ НАХОДКИ',sub:'МАСТЕРСКАЯ АЙИ',w:7.0,d:9.2,h:3.05,ext:4.1,color:'#67718b',light:'#dcbd91',style:'treasure'},
 market:{sign:'РЫБНЫЙ РЫНОК',sub:'ЦЕНТРАЛЬНАЯ ПРИЁМКА',w:9.4,d:11.0,h:3.5,ext:5.7,color:'#aa725c',light:'#ead1ae',style:'market'},
 boats:{sign:'ПРОКАТ ЛОДОК',sub:'ПРИЧАЛ No. 3',w:6.9,d:9.2,h:3.17,ext:4.1,color:'#5a7889',light:'#ead2a9',style:'boats'},
 bar:{sign:'БАР «СОЛЬ»',sub:'ТАВЕРНА У МОРЯ',w:9.1,d:10.1,h:3.45,ext:6.15,color:'#825d60',light:'#eab77e',style:'bar'},
 shop:{sign:'СУВЕНИРЫ',sub:'ПОДАРКИ БУХТЫ',w:7.7,d:9.6,h:3.11,ext:5.45,color:'#85705d',light:'#e5c998',style:'shop'},
 hotel:{sign:'ОТЕЛЬ «МАЯК»',sub:'ПОРТОВАЯ ГОСТИНИЦА',w:10.4,d:11.8,h:4,ext:7.25,color:'#6e7969',light:'#f1dcb8',style:'hotel'}
};
let room=null,roomReturn=null;
const roomMeshes={},roomSigns={};
const deskZ=d=>-d.d/2+1.6;
const roomNPC=()=>room?{...spots[room],x:0,z:deskZ(interiors[room])}:null;
const roomEntrance=()=>room&&interiors[room].d/2-1.1;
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
function pillar(x,y,z,lower,upper,h,hex,n=8,mat=0){
 const pts=(r,y)=>Array.from({length:n},(_,i)=>[x+Math.cos(i*6.283/n)*r,y,z+Math.sin(i*6.283/n)*r]);
 const a=pts(lower,y),b=pts(upper,y+h);
 for(let i=0;i<n;i++){const j=(i+1)%n;quad(a[i],b[i],b[j],a[j],hex,mat);tri([x,y+h,z],b[j],b[i],hex,mat)}
}
function roof(x,y,z,w,d,h,hex){
 const [l,r,b,k]=[x-w/2,x+w/2,z-d/2,z+d/2];
 quad([l,y,b],[l,y,k],[x,y+h,k],[x,y+h,b],hex,3);
 quad([x,y+h,b],[x,y+h,k],[r,y,k],[r,y,b],hex,3);
 tri([l,y,k],[r,y,k],[x,y+h,k],hex,3);
 tri([r,y,b],[l,y,b],[x,y+h,b],hex,3);
}
function palm(x,z,h,seed){
 barrier(x,z,.38,.38);
 pillar(x,0,z,.23,.13,h,'#8e775a',8);
 for(let j=0;j<8;j++){const a=j*Math.PI/4+seed,b=Math.sin(a),c=Math.cos(a),r=2.3+Math.sin(seed+j*5)*.37;
  const p=[x,h,z],tip=[x+b*r,h-.39,z+c*r],m=[x+b*r*.47,h+.48,z+c*r*.47];
  tri(p,[m[0]+c*.27,m[1],m[2]-b*.27],tip,j%2?'#3c5a48':'#547650');
  tri(p,tip,[m[0]-c*.27,m[1]-.12,m[2]+b*.27],'#49684a');
 }
}
function shadow(x,z,rx,rz){for(let j=0;j<16;j++){const a=j*Math.PI/8,b=a+Math.PI/8;tri([x,.025,z],[x+Math.cos(b)*rx,.025,z+Math.sin(b)*rz],[x+Math.cos(a)*rx,.025,z+Math.sin(a)*rz],'#6b6b5c',2)}}
const cycle=x=>x-Math.floor(x);
const turnAngle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
const blendMotion=(n,k,dt)=>n+(k-n)*(1-Math.exp(-dt*12));
// Walk cycles advance by ground distance, not time; on the support leg the foot
// moves opposite the body, while knee IK supplies anatomically plausible flexion.
function gait(p,stride,run,amount){
 const contact=mix(.63,.48,run),arc=stride*contact;
 if(p<contact)return [(p/contact-.5)*arc*amount,.0,Math.sin(p/contact*Math.PI)*.009*amount];
 const t=(p-contact)/(1-contact), eased=t*t*(3-2*t);
 return [(.5-eased)*arc*amount,Math.pow(Math.sin(Math.PI*t),1.25)*mix(.12,.22,run)*amount,0];
}
function solveKnee(A,B,len1,len2){
 const dvec=vector(B,A), axis=norm(dvec), dist=clamp(Math.hypot(...dvec),.05,len1+len2-.002);
 const along=(len1*len1-len2*len2+dist*dist)/(2*dist);
 const bend=norm([axis[0]*axis[2],axis[1]*axis[2],-1+axis[2]*axis[2]]);
 const height=Math.sqrt(Math.max(0,len1*len1-along*along));
 return A.map((v,i)=>v+axis[i]*along+bend[i]*height);
}
function human(x,z,a,who,t,pose=null,hero=false){
 const baseY=hero?floor:surfaceY(x,z),startMesh=geo.length,legs=[];
 if(!hero)dots.push([x,z]);
 if(!hero&&Math.hypot(x-view.eye[0],z-view.eye[2])>(high?39:19))return;
 a=-a;
 const skin=who.skin||'#b78465', top=who.shirt, hair=who.hair||'#453830';
 const sn=Math.sin(a),cs=Math.cos(a);
 const phase=pose?.phase||0,run=pose?.run||0,amount=pose?.amount||0,stride=pose?.stride||1.35;
 const weight=Math.sin(6.283185*phase)*amount, cadence=t+(who.seed||0)*.417;
 const breath=Math.sin(cadence*2.9)*.004;
 const bob=amount*(.012-mix(.024,.043,run)*(1-Math.cos(phase*Math.PI*4))*.5);
 const lean=amount*mix(.021,.088,run);
 const posture=(u,v,k)=>[u+weight*.012*v,v,k-lean*Math.max(0,v-.77)];
 const point=(u,v,k)=>{[u,v,k]=posture(u,v,k);return[x+u*cs+k*sn,v,z-u*sn+k*cs]};
 const b=(dx,dy,dz,w,h,d,col)=>{const P=point(dx,dy,dz);box(P[0],P[1],P[2],w,h,d,col,0,a)};
 const v=breath+bob-(who.lifting||0)*.123, pants=hero?'#3b4e56':'#50595b';
 const blink=cycle((cadence+(who.seed||0)*.71)/(3.8+(who.seed||0)%3*.49));
 const eyeOpen=blink<.061?Math.max(.09,Math.abs(blink-.028)*34):1;
 const gaze=who.talking?0:Math.sin(cadence*.82);
 const mouth=who.talking?.35+Math.max(0,Math.sin(cadence*10.4))*.55:0;
 const makeShell=(P,col,outside=true)=>{
  const segments=P[0].length;
  for(let k=0;k<P.length-1;k++)for(let j=0;j<segments;j++){
   const h=(j+1)%segments;quad(P[k][j],P[k+1][j],P[k+1][h],P[k][h],col)
  }
  for(const k of [0,P.length-1]){
   const C=P[k].reduce((sum,Q)=>sum.map((x,i)=>x+Q[i]/segments),[0,0,0]);
   for(let j=0;j<segments;j++){const h=(j+1)%segments;k?tri(C,P[k][h],P[k][j],col):tri(C,P[k][j],P[k][h],col)}
  }
 };
 const shell=(rings,col,segments=8)=>{
  const P=rings.map(([x0,y,z0,rx,rz])=>Array.from({length:segments},(_,j)=>{
   const q=j*2*Math.PI/segments;return point(x0+Math.cos(q)*rx,y,z0+Math.sin(q)*rz)
  }));
  makeShell(P,col);
 };
 const bone=(A,B,r0,r1,col,segments=7)=>{
  const axis=norm(vector(B,A)),right=norm(cross(axis,Math.abs(axis[2])>.94?[1,0,0]:[0,0,1])),back=cross(right,axis);
  const P=[A,B].map((C,k)=>Array.from({length:segments},(_,j)=>{
   const t=j*2*Math.PI/segments,radius=k?r1:r0;return point(...C.map((n,i)=>n+radius*(Math.cos(t)*right[i]+Math.sin(t)*back[i])))
  }));
  makeShell(P,col);
 };
 if(!high)shadow(x+.13,z-.06,.38,.22);
 for(let i of [-1,1]){
  const p=cycle(phase+(i===1?.5:0));
  const [offset,lift,roll]=gait(p,stride,run,amount);
  const x0=i*.109, ank=[x0+offset*(pose?.side||0),.105+lift,offset*(pose?.along??1)], hip=[i*.09,.864+v,weight*i*.019];
  // Hold a planted foot in world space even while strafing, slowing or turning.
  if(pose){
   const feet=pose.feet||(pose.feet={}),contact=p<mix(.63,.48,run);
   let foot=feet[i];
   const ground=()=>({x:x+ank[0]*cs+ank[2]*sn,z:z-ank[0]*sn+ank[2]*cs});
   if(!foot||!contact||Math.hypot(x-foot.x,z-foot.z)>.57)foot=feet[i]=ground();
   if(contact&&amount>.03){
    ank[0]=(foot.x-x)*cs-(foot.z-z)*sn;ank[2]=(foot.x-x)*sn+(foot.z-z)*cs;
   }else if(amount<=.03)feet[i]=ground();
  }
  const knee=solveKnee(hip,ank,.429,.435);
  if(!high){
  bone(ank,knee,.064,.083,pants);
  bone(knee,hip,.084,.104,pants);
  shell([[ank[0],.019+lift+roll,ank[2]-.048,.074,.131],[ank[0],.081+lift,ank[2]-.049,.073,.116],[ank[0],.121+lift,ank[2]-.013,.062,.083]],'#413d38',8);
  }
  const sway=-Math.sin(2*Math.PI*(p-.1))*amount, ax=i*.226;
  const handFidget=who.talking&&i===1?(Math.sin(cadence*3)-.2)*.052:Math.sin(cadence*1.54+i)*.010;
  const S=[ax,1.257+v,.007+weight*i*.014], E=[i*.261,1.053+v+amount*run*.052,sway*mix(.10,.19,run)+.026];
  const W=[i*.277+handFidget,.865+v+.09*amount*run+Math.abs(sway)*.035,sway*mix(.179,.292,run)-.014+(who.talking&&i===1?handFidget:0)];
  if(who.carry){
   E[2]=-.14;E[1]=.974;W[2]=-.39;W[1]=.975-(who.lifting||0)*.45;W[0]=i*.282;
  }else if(who.talking&&i===1){
   E[2]=-.16;W[2]=-.37;W[1]=1.20+Math.sin(cadence*3.4)*.058+(who.reaction===1?.068:0);
  }
  if(high){legs.push({hip,knee,ank,S,E,W});continue}
  const cuff=E.map((n,j)=>mix(S[j],n,.60));
  bone(cuff,S,.074,.082,top);
  bone(E,cuff,.053,.063,skin);
  bone(W,E,.040,.054,skin);
  bone([W[0],W[1]-.064,W[2]-.01],W,.033,.040,skin,6);
 }
 if(high){people.push({x,y:baseY,z,face:-a,who,hero,pose,legs,v,weight,lean,cadence,eyeOpen});return}
 shell([[0,.825+v,.015,.175,.101],[0,.97+v,0,.174,.104],[0,1.16+v,0,.225,.124],[0,1.272+v,.01,.208,.110],[0,1.325+v,.013,.10,.079]],top,10);
 shell([[0,1.295+v,0,.066,.059],[0,1.41+v,0,.058,.056]],skin,8);
 shell([[0,1.366+v,-.027,.058,.060],[0,1.414+v,-.021,.096,.085],[0,1.505+v,-.01,.108,.103],[0,1.579+v,0,.102,.094],[0,1.622+v,.006,.068,.070]],skin,10);
 for(const i of [-1,1]){
  shell([[i*.104,1.45+v,.012,.020,.024],[i*.108,1.51+v,.01,.024,.021],[i*.099,1.535+v,.012,.016,.017]],skin,6);
  b(i*.048,1.512+v,-.105,.039,.003+.011*eyeOpen,.015,eyeOpen<.25?hair:'#e4d8c6');if(eyeOpen>.25)b(i*.049+gaze*.005,1.512+v,-.118,.013,.014*eyeOpen,.008,'#333635');
  b(i*.049,1.540+v,-.101,.043,.008,.013,hair);
 }
 tri(point(-.023,1.459+v,-.102),point(0,1.482+v,-.147),point(.025,1.459+v,-.102),skin);
 tri(point(0,1.534+v,-.103),point(0,1.482+v,-.147),point(-.023,1.459+v,-.102),skin);
 tri(point(.025,1.459+v,-.102),point(0,1.482+v,-.147),point(0,1.534+v,-.103),skin);
 b(0,1.426+v,-.106,.052,.006+mouth*.011,.014,who.talking?'#704942':'#946252');
 shell([[0,1.568+v,.016,.114,.10],[0,1.627+v,.012,.108,.103],[0,1.678+v,.012,.065,.074]],hair,10);
 if(who.n==='Мира'||who.n==='Айя'||who.n==='Вера'||who.n==='Ольга'){
  shell([[0,1.255+v,.084,.061,.035],[0,1.453+v,.102,.092,.057],[0,1.586+v,.070,.106,.066]],hair,9);
 }
 if(hero){
  b(0,1.20+v,.121,.257,.27,.105,'#746a57');b(0,.84+v,.008,.341,.047,.209,'#4e4438');
  for(const k of [-.106,.106])b(k,1.19+v,-.112,.028,.23,.034,'#5e574c');
  shell([[0,1.602+v,.002,.122,.109],[0,1.655+v,.008,.118,.10],[0,1.692+v,.013,.086,.080]],'#596461',10);
  b(0,1.608+v,-.13,.185,.021,.141,'#454e4c');
 }
 for(let j=startMesh+1;j<geo.length;j+=10)geo[j]+=baseY;
}
/* QUARTER */
function roomPlan(id){
 const d=interiors[id],W=d.w*.5,D=d.d*.5,H=d.h, m=d.color, floor=d.style==='hotel'||d.style==='bar'?'#908071':'#a9a28d';
 const solid=[];
 const hit=(x,z,w,dep)=>solid.push([x-w*.5-.12,x+w*.5+.12,z-dep*.5-.12,z+dep*.5+.12]);
 const B=(x,y,z,w,h,dep,color,mat=0)=>box(x,y,z,w,h,dep,color,mat);
 // Closed envelope has normals facing into the room because each wall is itself a box.
 B(0,-.17,0,d.w+.30,.17,d.d+.30,d.style==='fish'?'#d3dadd':floor,d.style==='bar'||d.style==='hotel'?3:d.style==='fish'||d.style==='market'?11:6);
 B(0,H,0,d.w+.32,.17,d.d+.30,'#a99d87',1);
 for(const side of [-1,1]){
  B(side*(W+.09),0,0,.18,H,d.d+.2,'#b1aa94',1);
  B(side*(W-.036),0,0,.07,1.06,d.d,m,3);
  B(side*(W-.061),1.035,0,.115,.068,d.d,'#c9b894');
  B(0,0,side*(D+.08),d.w+.22,H,.19,'#b8aa8a',1);
  B(0,0,side*(D-.035),d.w,.98,.07,m,3);
  B(0,.955,side*(D-.042),d.w,.073,.12,'#c9b894');
 }
 // Exit and interior safety signs are above a visible real door.
 B(0,.013,D-.069,1.31,2.38,.14,'#897660',3);
 B(0,.08,D-.163,1.11,2.18,.08,m,3);
 B(0,1.28,D-.215,.78,.85,.017,'#849b92');
 B(-.41,.84,D-.224,.10,.060,.094,'#d9b786');
 B(0,2.38,D-.22,.82,.23,.09,'#678e61');
 B(0,.006,D-.64,1.54,.013,.94,'#66675a',3);
 for(let i=0;i<Math.floor(d.d/2.5);i++){
  const z=-D+1.35+2.55*i;
  B(0,H-.18,z,1.35,.20,.32,'#78755d');
  B(0,H-.241,z,1.210,.047,.236,d.light);
 }
 function workTable(x,z,w,dep=.84){
  B(x,.82,z,w,.16,dep,m,3);
  for(const a of [-1,1])for(const b of [-1,1])B(x+a*(w*.5-.13),0,z+b*(dep*.5-.13),.125,.82,.123,'#766853',3);
  hit(x,z,w,dep);
 }
 function bookcase(x,z,len){
  const u=Math.sign(x)||1;
  B(x,0,z,.53,2.49,len,'#776750',3);
  for(let n=0;n<4;n++){
   const k=.23+n*.58;
   B(x-u*.31,k,z,.64,.073,len,'#be9a71',3);
   for(let q=0;q<Math.floor(len/.32)-1;q++){
    const Z=z-len*.5+.21+q*.32;const hue=[m,'#9f875e','#a27965','#808a74'][(n+q)%4];
    B(x-u*.387,k+.073,Z,.28,.16+(n*11+q*7)%7*.027,.21,hue,3);
   }
  }
  hit(x-u*.16,z,.85,len);
 }
 function vessel(x,y,z,r,color){pillar(x,y,z,r*.72,r,.16,color,8)}
 function iceBox(x,z){
  B(x,.12,z,1.24,.68,.76,'#738e91',1);B(x,.82,z,1.27,.065,.79,'#abb7a8');B(x,.62,z+.405,.35,.069,.061,'#625f50');hit(x,z,1.26,.78);
 }
 function lampWall(x,z){
  const rx=Math.sign(x);B(x,2.27,z,.10,.35,.22,'#7a7866');
  B(x-rx*.093,2.294,z,.086,.30,.145,d.light);
 }
 for(const side of [-1,1])for(const z of [-D+1.05,D-1.04])lampWall(side*(W-.1),z);
 const L=-W+.75,R=W-.75,front=-D+2.57;
 if(d.style==='fish'||d.style==='market'){
  fishHall(id,hit,W,D,H,front);
 }else if(d.style==='store'){
  bookcase(L-.24,-.05,d.d-2.95);bookcase(R+.24,-.05,d.d-2.95);
  for(const x of [L,R]){crate(x,.04,2.15,1);crate(x,.69,2.17,.77);hit(x,2.15,1,.75);}
  workTable(R-.75,-2.16,1.14,1.78);for(let n=0;n<3;n++)crate(R-.75,1,-2.76+n*.5,.53);
 }else if(d.style==='treasure'||d.style==='shop'){
  for(const x of [L,R]){
   bookcase(x,1.37,2.46);workTable(x,-1.62,1.25,1.85);
   B(x,1.0,-1.62,1.23,.055,1.81,'#7e968c');
   for(let i=0;i<4;i++){const z=-2.29+i*.42;vessel(x-.2,1.07,z,.13,['#d5ac6d','#ba8c80','#c8aaa0','#8e948c'][i]);B(x+.20,1.072,z,.22,.07,.19,'#bd9c66',3);}
  }
 }else if(d.style==='boats'){
  bookcase(R,1.25,2.4);workTable(R,-1.28,1.21,2.6);
  for(let q=0;q<4;q++)B(R,1.0,-2.18+q*.48,.86,.075,.233,'#a89a7b',3);
  const x=L+.10,z=-.35;
  const a=[x-.42,.36,z-1.46],b=[x+.42,.36,z-1.46],c=[x+.5,.36,z+1.25],e=[x,.56,z+1.8],f=[x-.5,.36,z+1.25];
  const bow=[a,b,c,e,f];
  for(let i=0;i<5;i++){const A=bow[i],Bv=bow[(i+1)%5];quad(A,Bv,[Bv[0],Bv[1]+.28,Bv[2]],[A[0],A[1]+.28,A[2]],'#a18064',3);}
  B(x,.367,z,.77,.15,2.34,'#c5aa81',3);B(x,.63,z,.86,.072,.16,'#a38c6a',3);B(x,.081,z-.81,1.14,.28,.14,'#716955',3);B(x,.081,z+.81,1.14,.28,.14,'#716955',3);hit(x,z,1.14,3.35);
 }else if(d.style==='bar'){
  bookcase(R,-D+1.97,3.52);workTable(R-.60,-1.69,1.21,3.09);
  for(let j=0;j<7;j++){const z=-2.86+j*.37;pillar(R-.71,1.0,z,.062,.047,.39,['#819975','#9a724d','#b29164'][j%3],7);}
  for(const z of [-1.1,1.68]){
   pillar(L+.22,0,z,.075,.085,.74,'#696453');pillar(L+.22,.78,z,.53,.53,.087,'#a48966',12);hit(L+.22,z,1.06,1.06);
   for(const e of [-.83,.83]){pillar(L+.22,0,z+e,.082,.080,.41,'#716452');pillar(L+.22,.44,z+e,.25,.25,.105,m,10);hit(L+.22,z+e,.48,.48);}
  }
 }else{
  const couch=(x,z)=>{B(x,.14,z,1.1,.42,2.10,'#7d7568',3);B(x,.56,z,.86,.22,1.77,m);B(x+.48,.15,z,.17,.90,2.13,'#68796e');for(const off of [-.98,.98])B(x,.38,z+off,1.05,.31,.15,'#77745e');hit(x,z,1.14,2.1)};
  couch(R-.22,1.28);couch(L+.22,1.28);
  for(const x of [L,R]){vessel(x,.05,-2.38,.30,'#a18263');pillar(x,.2,-2.38,.08,.05,.79,'#768474');pillar(x,.99,-2.38,.30,.18,.23,'#83936d',8);}
  B(0,.003,1.15,2.12,.011,4.4,'#a58967',3);B(0,.016,1.15,1.91,.013,4.13,'#a88a64',3);
  bookcase(R,-D+1.36,2.05);
 }
 // Shopkeeper's desk: approach from the central aisle. NPC stands behind it.
 if(d.style==='hotel'||d.style==='bar'){
  B(-.02,.04,front,2.8,.83,.73,m,3);B(-.02,.82,front,2.92,.109,.89,'#a08a6b',3);hit(0,front,2.84,.77);
  B(.75,.933,front,.26,.18,.23,'#b59d6e');
 }else{
  B(0,.018,front,2.15,.84,.59,m,3);B(0,.87,front,2.29,.072,.74,'#b3a68a',6);hit(0,front,2.2,.62);
  if(!['mira','market'].includes(id))B(.49,.95,front,.42,.18,.32,'#878575',1);
 }
 fittings(id,hit,W,D,H,front);return solid;
}
function roomMesh(id){
 const pack=roomMeshes[id];if(pack)return pack;
 const prev=geo;geo=[];
 buildingRoom=id;const bounds=roomPlan(id),data=new Float32Array(geo);geo=prev;
 return roomMeshes[id]={data,bounds,buffer:null};
}
function ensureRoomBuffer(){
 const d=roomMesh(room);if(!d.buffer){d.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,d.buffer);gl.bufferData(gl.ARRAY_BUFFER,d.data,gl.STATIC_DRAW)}
 return d;
}
function stretchEye(my){
 movers.hero=null;floor=surfaceY(x,z);radarRoute=null;
 view.eye=my.slice();view.aim=[x,1.4,z-3];
}
function goInside(id){
 route(id);
 roomReturn={x,z,yaw,face,pitch};
 room=id;roomMesh(id);
 x=0;z=interiors[id].d/2-1.18;yaw=0;face=0;pitch=.12;
 canvas.dataset.interior=id;
 stretchEye([.54,1.94,z+.77]);keys.clear();touch.clear();
}
function goOutside(){
 if(!roomReturn)return;
 ({x,z,yaw,face,pitch}=roomReturn);
 room=null;roomReturn=null;delete canvas.dataset.interior;keys.clear();touch.clear();
 const F=forward(yaw);stretchEye([x-F[0]*2.5,2.06,z-F[2]*2.5]);
}
function signElement(id){
 if(roomSigns[id])return roomSigns[id];
 const d=interiors[id],el=document.createElement('div'), label=document.createElement('strong'), sub=document.createElement('small');
 el.setAttribute('aria-hidden','true');el.dataset.storefront=id;
 el.style.cssText='position:absolute;z-index:1;pointer-events:none;display:none;transform-origin:center;overflow:hidden;text-align:center;line-height:1.04;color:#fff4d5;font:800 16px/1 system-ui,sans-serif;letter-spacing:.045em;text-shadow:0 2px 3px #1c2927;transform:translate(-50%,-50%);white-space:nowrap;';
 label.textContent=d.sign;sub.textContent=d.sub;sub.style.cssText='display:block;color:#f0d7a7;letter-spacing:.13em;font-weight:690;margin-top:3px;opacity:.9;';
 el.append(label,sub);canvas.parentElement.append(el);
 return roomSigns[id]=el;
}
function drawSigns(){
 if(high)return;
 for(const [id,p] of Object.entries(spots)){
  const el=signElement(id),d=interiors[id],posZ=p.z-.059;
  if(room||talk||!basis||basis.e[2]<posZ||Math.hypot(basis.e[0]-p.x,basis.e[2]-posZ)>29){el.style.display='none';continue;}
  // Hide a sign when another store or wall blocks the viewing ray.
  let occluded=false;for(let k=1;k<11;k++){
   const f=k/11,A=mix(basis.e[0],p.x,f),B=mix(basis.e[2],posZ,f);
   if(blocks.some(q=>A>q[0]&&A<q[1]&&B>q[2]&&B<q[3])){occluded=true;break;}
  }
  if(occluded){el.style.display='none';continue;}
  const radius=(d.ext-.48)*.5,L=screen([p.x-radius,2.86,posZ]),R=screen([p.x+radius,2.86,posZ]),C=screen([p.x,2.86,posZ]),T=screen([p.x,3.13,posZ]),B=screen([p.x,2.59,posZ]);
  if(!L||!R||!C||!T||!B||C[0]<-10||C[0]>110||C[1]<-10||C[1]>110){el.style.display='none';continue;}
  const w=Math.hypot((R[0]-L[0])*canvas.clientWidth*.01,(R[1]-L[1])*canvas.clientHeight*.01);
  const h=Math.abs(B[1]-T[1])*canvas.clientHeight*.01;
  if(w<43||h<8){el.style.display='none';continue;}
  const angle=Math.atan2((R[1]-L[1])*canvas.clientHeight,(R[0]-L[0])*canvas.clientWidth);
  el.style.display='block';el.style.width=w*.94+'px';el.style.fontSize=Math.min(h*.59,w/(d.sign.length*.65))+'px';el.lastChild.style.fontSize=h*.22+'px';el.lastChild.style.marginTop=h*.06+'px';
  el.style.left=C[0]+'%';el.style.top=C[1]+'%';el.style.transform='translate(-50%,-50%) rotate('+angle+'rad)';
 }
}
function house(x,z,w,d,h,base,shade){
 box(x,0,z,w+.36,.17,d+.42,'#c7b99f',6);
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
// Boat coordinates are lofted from waterline, chine, sheer and deck
// contours. Cache immutable meshes: the renderer only translates them as they bob.
const boatMeshes=new Map();
function boatBeam(a,b,wide,hex){
 const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],d=Math.hypot(dx,dy,dz)||1;
 const f=[dx/d,dy/d,dz/d],right=norm(cross(Math.abs(f[1])>.94?[1,0,0]:[0,1,0],f)),up=cross(f,right);
 const ring=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>p.map((c,i)=>c+(right[i]*u+up[i]*v)*wide*.5));
 const A=ring(a),B=ring(b);
 for(let i=0;i<4;i++){const j=(i+1)%4;quad(A[i],A[j],B[j],B[i],hex)}
 quad(B[0],B[1],B[2],B[3],hex);
}
function boatRing(x,y,z,rx,ry,hex,center='#26373b'){
 // Port-facing life buoy with molded inner edge, not a painted disk.
 const R=Array.from({length:10},(_,i)=>Math.PI*2*i/10);
 const at=(a,k,w)=>[x+w,y+Math.cos(a)*rx*k,z+Math.sin(a)*ry*k];
 for(let i=0;i<R.length;i++){
  const a=R[i],b=R[(i+1)%R.length], c=i%3===0?'#ead9b5':hex;
  quad(at(a,.61,.039),at(b,.61,.039),at(b,1,.039),at(a,1,.039),c);
  if(i%2===0)quad(at(a,1,.039),at(b,1,.039),at(b,1,-.027),at(a,1,-.027),c);
 }
}
function boatBench(x,y,z,w,d,dir,wood='#ad8357'){
 const x0=x-hypotBenchOffset(w,dir),zz=z;
 box(x,y,zz,w,.10,d,'#727660');
 for(const k of [-.30,.30])box(x+k*w,y-.27,zz,.07,.29,d*.76,'#555b55');
 box(x,y+.10,zz,w*.98,.09,d,wood,3);
 box(x0,y+.12,zz+d*.44,w,.32,.052,wood,3);
}
function hypotBenchOffset(w,angle){return Math.sin(angle)*w*.1}
function hullLoft(big,tour){
 const w=big?6.95:tour?2.16:2.05, length=big?26.4:tour?5.7:5.25;
 const steer=big?[
  [0,.541],[.230,.500],[.359,.422],[.447,.323],[.492,.179],[.502,-.029],[.486,-.281],[.411,-.461],[.260,-.503],[-.260,-.503],[-.411,-.461],[-.486,-.281],[-.502,-.029],[-.492,.179],[-.447,.323],[-.359,.422],[-.230,.500]
 ]:[
  [0,.563],[.200,.486],[.340,.398],[.452,.271],[.493,.114],[.482,-.126],[.432,-.359],[.310,-.468],[-.310,-.468],[-.432,-.359],[-.482,-.126],[-.493,.114],[-.452,.271],[-.340,.398],[-.200,.486]
 ];
 const free=big?2.26:tour?.64:.70;
 const layers=[[-.42,.65,.95],[.060,.91,.983],[free*.57,.98,.997],[free,1,1]];
 const rings=layers.map(([y,wk,lk],j)=>steer.map(([x,z])=>[x*w*wk,y+(j>=2?Math.pow(Math.max(0,z),2)*(big?1:.51):0),z*length*lk]));
 const livery=big?'#303b4e':tour?'#277e88':'#456883', mid=big?'#425770':tour?'#5ea1a5':'#6a8ca2';
 for(let i=0;i<steer.length;i++){
  const j=(i+1)%steer.length;
  quad(rings[0][i],rings[0][j],rings[1][j],rings[1][i],big?'#854c49':'#414950');
  quad(rings[1][i],rings[1][j],rings[2][j],rings[2][i],livery);
  const a=rings[2][i],b=rings[2][j],d=rings[3][i],c=rings[3][j];
  quad(a,b,c,d,mid);
  const s=a.map((v,k)=>v*.17+d[k]*.83),t=b.map((v,k)=>v*.17+c[k]*.83);
  quad([s[0]*1.004,s[1],s[2]*1.002],[t[0]*1.004,t[1],t[2]*1.002],[c[0]*1.004,c[1],c[2]*1.002],[d[0]*1.004,d[1],d[2]*1.002],'#e1dbbf');
 }
 const top=rings[3];
 for(let i=0;i<top.length;i++){const j=(i+1)%top.length;tri([0,free-.019,0],top[i],top[j],big?'#b9a480':tour?'#bba27b':'#9f8b70',3)}
 return {free,top,length,w};
}
function railRun(points,y,shade,step=1){
 for(let i=0;i<points.length-1;i++){
  const a=points[i],b=points[i+1];
  boatBeam([a[0],a[1]+y,a[2]],[b[0],b[1]+y,b[2]],.036,shade);
  if(i%step===0)boatBeam(a,[a[0],a[1]+y,a[2]],.030,shade);
 }
}
function linerDeck(level,lo,hi,hx){
 // Open promenades with real floor recesses and furniture. The longer side
 // elevations alternate glazed rooms, balcony openings, and solid pilasters.
 box(0,level-.06,(lo+hi)/2,hx*2+.23,.07,hi-lo+.1,'#d7c6a9',3);
 box(0,level,(lo+hi)/2,hx*.63,1.26,hi-lo-.36,'#b4aba0',0);
 for(const side of [-1,1]){
  const X=side*hx,core=side*(hx-.37), length=hi-lo;
  box(X,level,(lo+hi)/2,.106,.24,length,'#d3c8b3');
  box(X,level+1.18,(lo+hi)/2,.111,.23,length,'#d9d4bf');
  const count=8;
  for(let i=0;i<count;i++){
   const k=lo+.1+(length-.2)*i/count, span=(length-.2)/count;
   box(X,level+.225,k,.135,.99,.14,'#e2dac7');
   if(i%3===1){
    box(core,level+.26,k+span*.49,.075,.079,span*.78,'#8a6e52',3);
    box(core,level+.04,k+span*.49,.27,.25,span*.57,'#ad936f');
    box(X+side*.105,level+.57,k+span*.49,.039,.037,span-.13,'#c7cdbc');
   }else{
    box(core,level+.27,k+span*.49,.059,.84,span-.21,i%2===0?'#6e868a':'#748792');
    box(core+side*.05,level+.27,k+span*.49,.023,.82,.057,'#c9cbba');
   }
  }
  box(X,level+.22,hi-.07,.155,1.01,.14,'#e3dac6');
  railRun(Array.from({length:7},(_,i)=>[side*(hx+.25),level+.08,lo+(hi-lo)*i/6]),.62,'#9b9e91');
 }
 box(0,level+1.37,(lo+hi)/2,hx*2+.31,.126,hi-lo+.29,'#e0d5bd');
 for(const z of [lo+.3,hi-.3]){
  box(0,level,z,hx*1.86,.28,.13,'#ded2ba');
  for(const x of [-hx*.83,hx*.83])box(x,level+.24,z,.135,.95,.129,'#d9d2c0');
 }
}
function dressedLiner(h){
 const {free:y,top}=h;
 // Gunwale detail, teak promenade, staggered bridge and radar/spreaders.
 railRun(top.concat([top[0]]),.55,'#acb8b4',2);
 for(const side of [-1,1]){
  for(let i=0;i<4;i++)boatRing(side*2.88,y+.67,-7.0+i*4,.225,.225,'#c46752');
  for(let i=0;i<3;i++){
   const z=-9.65+i*.78;
   box(side*1.55,y+.06,z,.62,.045,.36,'#aa8d64',3);
   boatBeam([side*1.23,y+.14,z-.19],[side*1.23,y+.43,z+.15],.09,'#cba77a');
  }
  for(const z of [-5.62,3.98]){
   const X=side*3.13;
   box(X,y+1.54,z,.64,.26,1.57,'#bc7355');
   boatBeam([X,y+1.67,z-.62],[X,y+2.10,z-.62],.05,'#666966');
   boatBeam([X,y+1.67,z+.62],[X,y+2.10,z+.62],.05,'#666966');
  }
 }
 linerDeck(y+.08,-9.6,6.45,2.52);
 linerDeck(y+1.57,-8.7,5.08,2.15);
 const bridge=y+3.06;
 box(0,bridge,-1.23,3.63,.18,4.59,'#d2c4ac');
 box(0,bridge+.14,-1.06,3.19,.84,3.80,'#bdb4a7');
 const rz=.87,z1=1.42;
 quad([-1.57,bridge+.48,rz],[1.57,bridge+.48,rz],[1.13,bridge+1.07,z1],[-1.13,bridge+1.07,z1],'#63838a');
 for(const j of [-.81,0,.81])boatBeam([j,bridge+.49,rz+.011],[j*.79,bridge+1.071,z1+.011],.052,'#e1d5bc');
 box(0,bridge+.99,-.9,3.73,.14,4.69,'#e6d9c1');
 pillar(0,bridge+1.12,-4.41,.63,.54,1.26,'#a97a64',10);
 pillar(0,bridge+2.33,-4.41,.54,.56,.11,'#645a53',10);
 boatBeam([0,bridge+1.05,-.27],[0,bridge+2.63,-.27],.075,'#828783');
 boatBeam([-.69,bridge+2.26,-.27],[.69,bridge+2.26,-.27],.056,'#8b8b78');
 box(0,bridge+2.31,-.27,1.13,.089,.29,'#c8d0c3');
 for(const a of [-1,1]){
  box(a*.69,y+.19,8.0,.62,.23,1.1,'#75837d');
  box(a*.69,y+.42,8.0,.34,.12,.58,'#b2b5a3');
  // Ladder at the working foredeck.
  for(let k=0;k<4;k++)box(a*.59,y+.18+k*.14,7.36+k*.17,.49,.078,.22,'#a48665',3);
 }
}
function fishingCabin(h,tour,variant){
 const y=h.free, shade=tour?'#c5c6ab':'#d7cbb0', metal='#7c8e8d';
 const L=tour?-.95:-.80, R=.59,W=tour?.84:.77;
 // Open starboard boarding side; interior floor, helm, handmade upholstered
 // bench, bulkhead cupboard and window frames are actual overlapping meshes.
 box(0,y+.025,(L+R)/2,1.5,.075,R-L+.24,'#ae906b',3);
 box(-W,y+.073,(L+R)/2,.084,.48,R-L,'#bbb69e');
 box(0,y+.07,R,1.54,.46,.085,'#cdc3a7');
 for(const X of [-W,W])for(const Z of [L,R])boatBeam([X,y+.111,Z],[X*.89,y+1.42,Z-.065],.056,metal);
 boatBeam([-W,y+.76,L],[-W,y+.76,R],.052,metal);
 boatBeam([-W*.92,y+1.42,L-.046],[-W*.92,y+1.42,R-.046],.068,shade);
 boatBeam([W*.92,y+1.42,L-.046],[W*.92,y+1.42,R-.046],.068,shade);
 const z1=R+.18,z2=R-.055;
 quad([-W,y+.72,z1],[W,y+.72,z1],[W*.89,y+1.38,z2],[-W*.89,y+1.38,z2],'#799497');
 boatBeam([0,y+.73,z1+.017],[0,y+1.39,z2+.017],.039,metal);
 boatBeam([-W,y+.71,z1],[W,y+.71,z1],.046,shade);
 box(0,y+1.41,(L+R)/2-.051,W*1.98,.085,R-L+.30,shade);
 const back=tour?-1.48:-1.35;
 boatBench(0,y+.36,back,1.19,.45,0,tour?'#baad93':'#9f9580');
 box(-.49,y+.09,.22,.38,.55,.44,'#91785a',3);
 box(-.49,y+.637,.27,.42,.04,.47,'#586b64');
 box(-.48,y+.679,.30,.23,.033,.15,'#849b92');
 // Twelve low-cost shaped accessories: reel, insulated fish box, locker,
 // bumper, boarding ladder, cleats, anchor roller, grab rail, nav lights.
 pillar(-.49,y+.69,.21,.10,.10,.033,'#646862',8);
 box(.36,y+.15,back+.11,.39,.33,.32,'#d6d1b6');
 box(.36,y+.475,back+.11,.42,.045,.345,'#7f9691');
 box(-.38,y+.075,1.74,.44,.28,.45,'#a68d6e',3);
 box(-.38,y+.35,1.74,.48,.055,.49,'#cab994');
 box(0,y+.069,2.07,.33,.075,.45,'#667575');
 for(const X of [-1,1])for(const Z of [-1.83,1.73]){
  box(X*(tour?.82:.74),y+.041,Z,.14,.123,.18,'#8e9282');
  box(X*(tour?.82:.74),y+.165,Z,.22,.043,.19,'#9e9e89');
 }
 const c=tour?'#b76149':variant==='fish-alt'?'#477265':'#687f8c';
 for(const z of [-1.53,1.13])pillar(tour?.96:.92,y-.34,z,.132,.132,.39,c,8);
 boatRing(.83,y+.62,back-.039,.21,.21,'#c96f52');
 const p=h.top;railRun([p[13],p[14],p[0],p[1],p[2]],.26,'#98a7a5');
 const mZ=-.18;
 boatBeam([0,y+1.46,mZ],[0,y+(tour?1.84:2.06),mZ],.044,'#9ea697');
 boatBeam([-.34,y+1.67,mZ],[.34,y+1.67,mZ],.038,'#9ea697');
 box(-.36,y+1.63,mZ,.09,.07,.098,'#b65c53');
 box(.36,y+1.63,mZ,.09,.07,.098,'#7d9d7e');
 if(!tour){
  const c0=[-.50,y+.18,-1.96], c1=[-.50,y+1.53,-1.96], s=[.43,y+1.38,-1.96];
  boatBeam(c0,c1,.048,'#796d5d');boatBeam(c1,s,.040,'#796d5d');
  for(let j=0;j<4;j++)boatBeam([s[0]-j*.11,s[1]+j*.014,s[2]],[s[0]-j*.11,y+.21,s[2]],.018,'#968b71');
 }
}
function ship(x,z,big,t){
 const variant=big?'liner':z>13?'rental':z<-17?'fish-alt':'fish',tour=variant==='rental';
 let mesh=boatMeshes.get(variant);
 if(!mesh){
  const before=geo;geo=[];
  const h=hullLoft(big,tour);
  if(big)dressedLiner(h);else fishingCabin(h,tour,variant);
  mesh=new Float32Array(geo);boatMeshes.set(variant,mesh);geo=before;
 }
 const y=-1.315+Math.sin(t*(big?.85:1.26)+x*.33)* (big?.035:.055);
 if(high){boats.push({id:x+'|'+z,mesh,x,z,y});return}
 for(let i=0;i<mesh.length;i+=10){
  geo.push(mesh[i]+x,mesh[i+1]+y,mesh[i+2]+z,mesh[i+3],mesh[i+4],mesh[i+5],mesh[i+6],mesh[i+7],mesh[i+8],mesh[i+9]);
 }
}
function castShadow(x,z,w,d,height){
 // Project port fixtures onto the quay along the same low sun as the sky.
 const qx=height*.64,qz=-height*.72,y=.037;
 const l=x-w*.5,r=x+w*.5,n=z-d*.5,k=z+d*.5;
 quad([l,y,k],[r,y,k],[r+qx,y,n+qz],[l+qx,y,n+qz],'#23313d',7);
}
// Industrial breakwater and the passenger apron, separate from the playable stores.
function portLandmarks(){
 // Long sea wall with a narrow walkway, moulded coping and alternating masonry courses.
 box(-20.0,-1.34,-54.4,22.0,1.51,2.4,'#a59d89',6);
 box(-20.0,.17,-54.4,22.2,.23,2.61,'#beb099',1);
 box(-20.0,.40,-55.47,22.2,.60,.36,'#a79c86',6);
 for(let i=0;i<8;i++){
   const x=-29.3+2.6*i;
   box(x,.40,-55.45,.53,.81,.58,'#b3a68e',6);
   box(x,1.21,-55.45,.71,.12,.72,'#bfb299',1);
 }
 box(-28.5,.4,-54.2,2.48,2.23,1.94,'#d0b596',6);
 roof(-28.5,2.62,-54.2,2.73,2.3,.79,'#74534d');
 box(-28.45,.61,-53.18,.71,1.56,.12,'#66574a',3);
 pillar(-27.6,2.69,-54.1,.19,.083,.50,'#756b5a',8);
 // A real working apron behind the ferry berth: warehouse doors, lane buffers,
 // bins of net floats, containers, and stairs from the seawall to the dock.
 box(-8.1,-.77,-34.2,4.59,.70,4.25,'#958a76',6);
 box(-8.1,-.075,-34.2,4.69,.13,4.37,'#a79478',3);
 for(let i=0;i<4;i++){const y=-.52+i*.15;box(-5.83-i*.35,y,-34.2,.38,.16,1.28,'#a59278',6)}
 for(const z of [-32.58,-36.04]){
  pillar(-10.23,-.81,z,.17,.15,1.13,'#6d6656',8);
  box(-10.23,.25,z,.37,.09,.35,'#9b8063',3);
  box(-9.85,.042,z,.45,.36,.48,'#897361',3);
  box(-9.83,.43,z,.32,.13,.40,'#b5a47f',3);
 }
 // Closed ballast loading spot. Solid architectural silhouettes, no hollow prop grid.
 for(const [x,z,c] of [[-2.8,-47.07,'#687d78'],[-3.0,-50.1,'#95776a']]){
  barrier(x,z,1.55,2.61);box(x,.03,z,1.51,1.36,2.58,c,1);box(x,1.39,z,1.61,.083,2.69,'#958e7b',1);
  box(x-.8,.03,z, .10,1.52,2.70,'#7c7568');
  for(let i=0;i<7;i++)box(x+.79,.22,z-1.10+i*.354,.05,.97,.060,c);
  box(x,.11,z+1.317,1.0,1.02,.08,'#413e37',3);
 }
}
function build(){
 box(-52,-1.355,-24,95,.04,140,'#4a7c89',4);
 box(9,-1.61,-15.5,29.4,1.61,82.0,'#a49d89',6);
 box(-5.4,-1.62,-15.4,.66,1.65,80,'#a39c83',6);
 box(1.93,.008,-15.5,3.54,.013,80,'#8e9490',5);
 for(let i=0;i<25;i++)box(1.93,.024,25-i*3.27,.064,.006,1.14,'#f3dba7');
 for(const a of [.13,3.72])box(a,.012,-15.4,.15,.046,79,'#d7c8aa',6);
 for(const b of [-44,-27,-14,6,21]){light(3.96,b);barrier(3.96,b,.13,.13)}
 house(14,3,5.1,7.1,3.2,'#b79982','#876b61');
 house(15,-24,5.6,7.0,3.6,'#c5ad8b','#736966');
 house(16,-41,5.9,9.1,5.0,'#d2bf9e','#83736b');
 house(16,-11,10,7.2,5.0,'#a3a59b','#627174');
 for(let i=0;i<12;i++){const a=26+i*7.4;house(a,-10+Math.sin(i*7)*27,5+i%4,8+i%6,4+i%5,'#9eab9b','#737f79');}
 for(let i=0;i<11;i++){const a=i*.69;const x=17+a*6,z=-64-i*5;pillar(x,-1,z,14+i%3*3,0,9+(i*7)%7,'#879689',6)}
 for(const [x,z,h] of [[7,10,5.3],[3.15,-12.58,5.2],[7,-30,6],[7,-48,5],[16,8,7],[20,-2,7]])palm(x,z,h,x*z*.028);
 for(const id of Object.keys(spots))shopfront(id);
 waterfront();localDetail();
 for(const [a,b] of [[-4.5,-4],[4.4,-1],[5,11],[-4.3,-13],[-4.55,-32],[8,-13],[9,-14],[-4.5,21]]){
  crate(a,0,b);if(Math.abs(a)>4.4)crate(a,.51,b-.055,.56);barrier(a,b,.72,.56);
 }
 for(const [x,z,r] of [[4.7,9,0],[4.5,-18,.4],[-3.4,14,.2],[-3.3,-13,.5],[6.8,-28,0]]){
  barrier(x,z,.37,.37);pillar(x,.03,z,.18,.18,.74,'#787f75',10);pillar(x,.76,z,.19,.177,.054,'#908a78',10);
 }

 box(-7.3,-.13,18,4.4,.13,3.25,'#b29776',3);box(-7.5,-.13,-16,4.6,.13,2.9,'#b29776',3);
 for(const z of [16.5,19.5,-17.4,-14.5])for(const x of [-5.7,-9.6])pillar(x,-.97,z,.14,.12,1.42,'#696052');
 // Sandstone sea wall, a road-facing lighthouse and a working port crane silhouette.
 barrier(4,-51,2,2);barrier(-3.8,-44.3,.28,.28);pillar(4,-.05,-51,1.03,.69,7.9,'#d8c3a2',12);pillar(4,7.84,-51,.91,.91,.30,'#a2755d',12);
 pillar(4,8.13,-51,.61,.55,.72,'#e4c895',12);pillar(4,8.85,-51,.82,.16,.68,'#936d61',12);
 box(-3.8,0,-44.3,.24,7.6,.24,'#777765');box(-6.3,7.44,-44.3,5.23,.19,.20,'#777765');
 box(-8.1,4.73,-44.3,.035,2.82,.035,'#5e655d');
 portLandmarks();
 for(const [x,z,w,d,h] of [[-2.5,1,1.96,1.5,2.3],[-3.4,-17.4,1.96,1.5,2.3],[-3.5,-30.4,1.96,1.5,2.3],[5,-8.25,1.96,1.5,2.3],[-3,17,1.96,1.5,2.3],[7,10,1.8,2,4.5],[6.8,-11,1.8,2,4.4],[7,-30,1.5,1.8,5.3]])castShadow(x,z,w,d,h);
}
const vs=`attribute vec3 p,n,c;attribute float m;uniform mat4 vp; varying vec3 world,norm,col; varying float mat; void main(){world=p;norm=n;col=c;mat=m;gl_Position=vp*vec4(p,1.0);}`;
const fs=`precision highp float;varying vec3 world,norm,col;varying float mat; uniform vec3 eye;uniform float clock;uniform float mood;uniform sampler2D albedo;uniform float artReady;
vec2 coord(vec3 p,vec3 n){return abs(n.y)>.54?p.xz:abs(n.x)>.54?p.zy:p.xy;}
vec3 tiled(vec2 uv,vec2 cell){return texture2D(albedo,cell+vec2(.004)+fract(uv)*.492).rgb;}
void main(){vec3 N=normalize(norm);vec3 L=normalize(vec3(-0.49,0.67,0.50));float nd=max(0.0,dot(N,L));float d=distance(eye,world);
 vec3 sun=vec3(1.20,1.06,.87),fill=vec3(.69,.77,.83);
 vec3 outC=col*(fill+sun*.38*nd);vec2 uv=coord(world,N);vec3 tex=vec3(.56);float strength=0.0;
 if(mat>.5&&mat<1.5){tex=tiled(uv*.38,vec2(.5,0.));strength=.81;}
 if(mat>2.5&&mat<3.5){tex=tiled(uv*.63,vec2(0.,.5));strength=.91;}
 if(mat>4.5&&mat<5.5){tex=tiled(uv*.25,vec2(0.,0.));strength=.96;}
 if(mat>5.5&&mat<6.5){tex=tiled(uv*.42,vec2(.5,.5));strength=.88;}
 if(strength>0.0)outC*=mix(vec3(1.),tex*1.35+.24,strength*artReady*(1.0-smoothstep(37.,95.,d)));
 if(mat>1.5&&mat<2.5)outC=col*.79;
 if(mat>3.5&&mat<4.5){
   float px=world.x,pz=world.z;
   float w=sin(pz*2.08+px*.83+clock*.95)*.38+sin(px*4.3-pz*.59-clock*.71)*.30+sin(pz*7.8+px*5.4+clock*1.16)*.14;
   float f=pow(1.0-max(0.0,normalize(eye-world).y),3.2);
   float glint=smoothstep(.45,.79,w)*exp(-abs(px*.09-pz*.066+1.4)*.43);
   outC=mix(vec3(.12,.33,.41),vec3(.56,.69,.70),f*.7)+vec3(.88,.70,.42)*glint*.34;
 }
 vec3 fog=vec3(.70,.77,.78);outC=mix(outC,fog,smoothstep(34.0,148.0,d)*.78);
 gl_FragColor=mat>6.5?vec4(.11,.16,.19,.32):vec4(clamp(outC,0.0,1.0),1.0);}
`;
const skyVs='attribute vec2 v; varying vec2 uv; void main(){uv=v;gl_Position=vec4(v,0.,1.);}';
const skyFs=`precision mediump float;varying vec2 uv;uniform float heading;uniform float horizon;uniform float artReady;uniform sampler2D skyArt;
void main(){
 float y=clamp(.92-(uv.y-horizon)*.73,0.,1.);float x=fract(.53+uv.x*.20+heading*.159);
 vec3 base=mix(vec3(.90,.79,.66),vec3(.36,.57,.70),1.0-y);
 vec3 c=mix(base,texture2D(skyArt,vec2(x,y)).rgb,artReady*.97);
 float glow=exp(-length(vec2(uv.x+.61+sin(heading)*.32,uv.y-.60))*3.8);
 gl_FragColor=vec4(c+vec3(.21,.12,.04)*glow,1.);}
`;
function compile(v,f){
 const shaders=[];for(const [kind,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const s=gl.createShader(kind);gl.shaderSource(s,kind===gl.FRAGMENT_SHADER&&!(gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision)?src.replace('precision highp','precision mediump'):src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));shaders.push(s)}
 const p=gl.createProgram();for(const sh of shaders)gl.attachShader(p,sh);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const out={p};for(const k of ['vp','clock','eye','mood','heading','horizon','albedo','skyArt','artReady'])out[k]=gl.getUniformLocation(p,k);for(const k of ['p','n','c','m','v'])out[k]=gl.getAttribLocation(p,k);return out;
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
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h||!(gl||cpu||high))return;
 const d=cpu?Math.min(1.05,cpuWidth/w,cpuWidth*.75/h):Math.min(1.65,devicePixelRatio||1);width=canvas.width=Math.round(w*d);height=canvas.height=Math.round(h*d);if(gl)gl.viewport(0,0,width,height);if(high)high.resize(width,height);
}
function clipWalk(a,b){
 if(room){
  const d=interiors[room];
  if(a< -d.w*.5+.24||a>d.w*.5-.24||b< -d.d*.5+.24||b>d.d*.5-.24)return false;
  if(Math.hypot(a,b-deskZ(d))<.38)return false;
  return !roomMesh(room).bounds.some(t=>a>t[0]&&a<t[1]&&b>t[2]&&b<t[3]);
 }
 if(a<-5.05)return harbourWalk(a,b);
 if(a>18.6||b<-51||b>23)return false;
 return !blocks.some(t=>a>t[0]&&a<t[1]&&b>t[2]&&b<t[3]);
}
function nearest(){
 if(room){
  const n=roomNPC();if(Math.hypot(x,z-roomEntrance())<1.17)return 'leave';
  return z>=n.z+.7&&Math.hypot(x-n.x,z-n.z)<2.79?room:null
 }
 if(Math.abs(z-5.6)<.95&&x<-8.62)return x<-11.24?'ashore':'aboard';
 let found=null,best=1.69;for(const id in spots){const d=length(id);if(z>=spots[id].z-.24&&d<best){best=d;found=id}}return found}
function interact(){
 const id=nearest();if(!id||isMenu()||talk||crossing)return;
 if(id==='leave'){goOutside();return;}
 if(id==='aboard'||id==='ashore'){
  const shore=id==='ashore';crossing={from:x,z,goal:shore?-9.22:-13.55,shore};
  yaw=face=shore?Math.PI/2:-Math.PI/2;pitch=.12;keys.clear();touch.clear();return;
 }
 if(!room){goInside(id);return;}
 talk=id;keys.clear();touch.clear();meeting(id);
}
function afterTalk(){talk=null;keys.clear();touch.clear()}
const destinations={...spots,pier};
let crossing=null;
function route(id){if(id in destinations){target=id;radarRoute=null;lastGps='';return true}return false}
let radarRoute=null,radarDrawAt=-Infinity,pointerDenied=false,pointerBound=false,bigMap=false;
function enlarge(){bigMap=!bigMap;if(bigMap)releaseMouse();map.parentElement?.classList.toggle('expanded',bigMap);map.width=map.height=bigMap?920:348;radarDrawAt=-Infinity}
map.addEventListener('click',e=>{
 if(bigMap&&!room){
  const r=map.getBoundingClientRect(),a=1+83*((e.clientX-r.left)/r.width-.5),b=-14+83*((e.clientY-r.top)/r.height-.5);
  for(const [id,p] of Object.entries(destinations)){
   if(Math.abs(p.x-a)<3.15&&Math.abs(p.z-(id==='pier'?b:b+1.9))<3.12){route(id);break}
  }
 }
 enlarge();
});
function routeOnLand(destination){
 const step=room?.25:.5,width=room?46:70,height=room?53:151,left=room?-5.75:-15,top=room?-6.5:-51;
 const pt=k=>[left+k%width*step,top+Math.floor(k/width)*step];
 const idx=(c,r)=>r*width+c;
 const grid=new Int8Array(width*height);
 const open=k=>{if(grid[k])return grid[k]>0;const [u,v]=pt(k);grid[k]=clipWalk(u,v)?1:-1;return grid[k]>0};
 const cell=(x,z)=>{
  const c=Math.round((x-left)/step),r=Math.round((z-top)/step);
  let nearest=-1,d=100;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const C=c+i,R=r+j,k=idx(C,R);
   if(C<0||R<0||C>=width||R>=height||!open(k))continue;
   const [u,v]=pt(k),n=(u-x)**2+(v-z)**2;if(n<d){nearest=k;d=n}
  }
  return nearest;
 };
 const start=cell(x,z),end=cell(destination.x,destination.z);
 if(start<0||end<0)return [];
 const stamp=room+'|'+start+'|'+end+'|'+blocks.length;
 if(radarRoute?.stamp===stamp)return radarRoute.points;
 const size=width*height,cost=new Float32Array(size),prev=new Int16Array(size),queue=[start],seen=new Uint8Array(size);
 cost.fill(Infinity);prev.fill(-1);cost[start]=0;
 const gx=end%width,gy=Math.floor(end/width);
 const estimate=k=>Math.hypot(k%width-gx,Math.floor(k/width)-gy);
 while(queue.length){
  let j=0;
  for(let i=1;i<queue.length;i++)if(cost[queue[i]]+estimate(queue[i])<cost[queue[j]]+estimate(queue[j]))j=i;
  const cur=queue.splice(j,1)[0];if(seen[cur])continue;if(cur===end)break;seen[cur]=1;
  const col=cur%width,row=Math.floor(cur/width);
  for(const [dc,dr] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]){
   const C=col+dc,R=row+dr,k=idx(C,R);
   if(C<0||R<0||C>=width||R>=height||seen[k]||!open(k))continue;
   if(dc&&dr&&(!open(idx(C,row))||!open(idx(col,R))))continue;
   const next=cost[cur]+(dc&&dr?Math.SQRT2:1);
   if(next<cost[k]){cost[k]=next;prev[k]=cur;queue.push(k)}
  }
 }
 const points=[];
 if(start===end||prev[end]!==-1){
  for(let k=end;k!==-1;k=prev[k])points.push(pt(k));
  points.reverse();
 }
 radarRoute={stamp,points};return points;
}
function drawMap(){
 if(!mapctx||!map)return;
 const time=performance.now();if(time-radarDrawAt<64)return;radarDrawAt=time;
 const g=mapctx,w=map.width,h=map.height,k=w/(bigMap?470:174);
 const inside=room&&interiors[room],scale=inside?Math.min(w/(inside.w+2),h/(inside.d+3)):bigMap?w/83:w/28;
 const cx=room?0:bigMap?1:x,cz=room?0:bigMap?-14:z;
 const pr=(a,b)=>[w/2+(a-cx)*scale,h/2+(b-cz)*scale];
 function area(a,b,c,d,fill,edge){
  const [u,v]=pr(a,b);g.fillStyle=fill;g.fillRect(u,v,(c-a)*scale,(d-b)*scale);
  if(edge){g.strokeStyle=edge;g.lineWidth=.76*k;g.strokeRect(u,v,(c-a)*scale,(d-b)*scale)}
 }
 function label(u,v,str,color,size=10){
  g.font='bold '+size*k+'px system-ui';g.textAlign='center';g.textBaseline='middle';
  g.lineWidth=2.3*k;g.strokeStyle='#1b3444';g.strokeText(str,u,v);g.fillStyle=color;g.fillText(str,u,v);
 }
 function pin(a,b,r,fill){
  g.beginPath();g.arc(...pr(a,b),r*k,0,Math.PI*2);g.fillStyle=fill;g.fill();g.strokeStyle='#153348';g.lineWidth=1.16*k;g.stroke();
 }
 g.fillStyle=room?'#19303c':'#185069';g.fillRect(0,0,w,h);
 if(inside){
  const A=inside.w/2,B=inside.d/2;
  area(-A,-B,A,B,'#9bafa9','#dbf3ee');
  for(const [a,c,b,d] of roomMesh(room).bounds)area(a,b,c,d,'#53686c','#b2c7b9');
  area(-.74,B-.29,.74,B+.076,'#fbd47e');label(...pr(0,B+.59),'ВЫХОД','#ffe69c');
  label(w/2,10*k,inside.sign,'#f5f8ee',9);
 }else{
  area(-31,-55,-9,-53,'#bfac8b','#dac59c');
  area(-11,-55,-5.7,25,'#256d80');area(-5.71,-55,24,25,'#95a8a4','#f3e5b9');
  area(.1,-55,3.71,25,'#475e6a');
  for(let i=-54;i<24;i+=3.27)area(1.82,i,2.01,i+1.6,'#d8dcc7');
  for(const [a,b,c,d] of [[-10.14,4.22,-5.1,6.96],[-12.42,5.04,-10,6.16],[-9.5,16.38,-5.1,19.63],[-9.8,-17.45,-5.2,-14.55],[-10.4,-36.2,-5.15,-32.1]]){
   area(a,b,c,d,'#c38e65','#ffe3b4');
  }
  for(const [a,b,r,l] of [[shipX,shipZ,1.54,3.5],[-11,20,1,2.6],[-10.5,12,1,2.6],[-10.9,-12,1,2.6],Game.cruise(sref())?[-15.3,-28,3.4,13]:[-11.9,-28,1,2.6]]){
   g.beginPath();g.moveTo(...pr(a,b-l*1.17));for(const q of [[a+r,b-l*.54],[a+r,b+l],[a-r,b+l],[a-r,b-l*.54]])g.lineTo(...pr(...q));g.closePath();g.fillStyle='#f0e2c6';g.fill();
   area(a-r*.74,b-l*.41,a+r*.74,b+l*.24,'#467086');
  }
  for(const [a,c,b,d] of blocks){
   if(a>23)continue;
   const f=c-a>3?.66:.12;
   area(a,b,c,d,'#3b5155');area(a+f,b-f,c+f,d-f,c-a>3?'#718388':'#617977','#b0c2ba');
   if(c-a>3){
    area(a+f,b-f,c+f,b+.18,'#bac9bc');
    g.beginPath();g.moveTo(...pr(a,d));g.lineTo(...pr(a+f,d-f));g.lineTo(...pr(c+f,d-f));g.lineTo(...pr(c,d));g.closePath();g.fillStyle='#414f58';g.fill();
    area(a+f,(b+d)/2-f,c+f,(b+d)/2-f+.14,'#a7b5ac');
   }
  }
  const short={mira:'Рыба',market:'Рынок',bar:'Бар',hotel:'Отель',boats:'Прокат',shop:'Лавка',lev:'Склад',aya:'Айя'};
  for(const [id,p] of Object.entries(destinations)){
   if(id!=='pier')area(p.x-.57,p.z-.41,p.x+.57,p.z+.075,'#fff2bf');
   label(...pr(p.x,id==='pier'?p.z+2.36:p.z-2.67),short[id]||'Трап',target===id?'#ffde82':'#f1f9f8',bigMap?11:9);
  }
  label(12*k,13*k,'С','#ffffff');
  if(bigMap){
   label(w*.172,h*.32,'БУХТА','#bfdbe4',14);label(w*.172,h*.36,'МАЯКА','#bfdbe4',14);
   label(w*.5,h-10*k,'Нажми на заведение или трап, чтобы проложить маршрут','#fff',11);
   label(...pr(3,-51),'Маяк','#ffe7a4',10);
  }
 }
 const leaving=room&&target!==room;
 const goal=room?{x:0,z:leaving?roomEntrance():deskZ(inside)+1.85}:destinations[target];
 if(goal){
  const pts=routeOnLand(goal),line=[[x,z],...pts,[goal.x,goal.z]];
  let distance=0;
  if(pts.length){
   g.beginPath();g.moveTo(...pr(x,z));
   for(let j=1;j<line.length;j++){
    const [a,b]=line[j];distance+=Math.hypot(a-line[j-1][0],b-line[j-1][1]);g.lineTo(...pr(a,b));
   }
   g.lineCap='round';g.lineJoin='round';g.lineWidth=4.8*k;g.strokeStyle='#1f4052';g.stroke();g.lineWidth=2.66*k;g.strokeStyle='#ffd064';g.stroke();
  }
  pin(goal.x,goal.z,4.3,'#ffb541');
  const str=(leaving?'Выход':room?spots[room].n:goal.n)+(pts.length?' · '+Math.round(distance)+' м':'');
  if(str!==lastGps){gps.textContent=str;lastGps=str}
 }
 for(const [a,b] of dots)pin(a,b,2.54,'#77f1df');
 g.save();g.translate(...pr(x,z));g.rotate(face);
 g.beginPath();g.moveTo(0,-8*k);g.lineTo(5.5*k,5.7*k);g.lineTo(0,3.36*k);g.lineTo(-5.5*k,5.7*k);g.closePath();
 g.strokeStyle='#153248';g.lineWidth=2.4*k;g.stroke();g.fillStyle='#fff';g.fill();g.restore();
}
function tick(ms){
 const t=ms*.001,dt=Math.min(.075,last?t-last:.016);last=t;
 const drive=movers.hero||(movers.hero={vx:0,vz:0,run:0,amount:0,phase:0,stride:1.29});
 if(crossing&&!isMenu()){
  const dx=crossing.goal-x,dz=5.6-z,dist=Math.hypot(dx,dz),step=Math.min(1,dt*1.53/Math.max(.001,dist));
  if(Math.abs(dz)>.04){z+=Math.sign(dz)*Math.min(Math.abs(dz),dt*1.55)}
  else{x+=dx*step;z=5.6}
  drive.phase=cycle(drive.phase+dt*1.53/1.29);drive.amount=1;drive.along=1;drive.side=0;drive.run=0;drive.vx=drive.vz=0;
  if(dist<.042){yaw=face=crossing.shore?Math.PI/2:0;crossing=null;drive.feet=null}
 }else if(!talk&&!isMenu()){
  const down=k=>keys.has(k)||touch.has(k);
  if(down('q'))yaw-=dt*1.4;if(down('r'))yaw+=dt*1.4;
  face=yaw; // The avatar faces the view; A/D strafe, and S backs up without flipping it.
  const F=forward(yaw),R=[Math.cos(yaw),0,Math.sin(yaw)];
  const a=Number(down('d')||down('arrowright'))-Number(down('a')||down('arrowleft')), b=Number(down('w')||down('arrowup'))-Number(down('s')||down('arrowdown')), len=Math.hypot(a,b)||1;
  drive.run=blendMotion(drive.run,down('shift')&&(a||b)?1:0,dt);
  const rate=mix(2.84,5.25,drive.run),strafe=a*.85,forwardStep=b*(b<0?.72:1);
  const tx=(strafe*R[0]+forwardStep*F[0])*rate/len,tz=(strafe*R[2]+forwardStep*F[2])*rate/len;
  drive.vx=blendMotion(drive.vx,tx,dt);drive.vz=blendMotion(drive.vz,tz,dt);
  const ox=x,oz=z,nx=x+drive.vx*dt,nz=z+drive.vz*dt;
  if(clipWalk(nx,z))x=nx;else drive.vx=0;
  if(clipWalk(x,nz))z=nz;else drive.vz=0;
  const covered=Math.hypot(x-ox,z-oz);

  if(covered>.00005){
   drive.along=((x-ox)*F[0]+(z-oz)*F[2])/covered;
   drive.side=-((x-ox)*R[0]+(z-oz)*R[2])/covered;
  }
  drive.stride=mix(1.29,1.79,drive.run);
  const spin=Math.min(.29,Math.abs(yaw-(drive.oldYaw??yaw)));drive.oldYaw=yaw;
  drive.phase=cycle(drive.phase+Math.max(covered/drive.stride,spin*.48));
  drive.amount=blendMotion(drive.amount,clamp(Math.max(covered/(rate*.78),spin*.096)/Math.max(.001,dt),0,1),dt);
 }else{
  drive.vx=0;drive.vz=0;drive.amount=blendMotion(drive.amount,0,dt);drive.run=blendMotion(drive.run,0,dt);
 }
 if(talk||isMenu()){document.body?.classList.remove('photo');releaseMouse();keys.clear();touch.clear();if(bigMap)enlarge()}
 floor=blendMotion(floor,surfaceY(x,z),dt);
 people=[];boats=[];dots=[];
 const cur=nearest();
 if(params.has('diagnostics')){
   canvas.dataset.position=[x,z,yaw,face,floor].map(v=>v.toFixed(3)).join(',');
   canvas.dataset.view=talk?'talk':firstPerson?'first':'third';
   canvas.dataset.near=cur||'';canvas.dataset.crossing=crossing?'1':'0';
 }
 const msg=cur&&!talk&&!isMenu()&&!crossing?(cur==='aboard'?'Подняться на «Ласточку»':cur==='ashore'?'Вернуться на причал':cur==='leave'?'Выйти на улицу':room?'Поговорить · '+spots[cur].n:'Войти · '+interiors[cur].sign):'';
 if(msg!==lastHint){lastHint=msg;pos.hidden=!msg;pos.querySelector('span').textContent=msg;}
 if((gl&&prog)||cpu||high){
  let E,T;
  firstPerson=!talk&&(manualView||(!room&&x<-11.9&&z<5.12));
  if(talk){
   const p=roomNPC()||spots[talk],dir=norm([x-p.x,0,z-p.z]),rr=[dir[2],0,-dir[0]];
   E=[p.x+dir[0]*1.42+rr[0]*.216,1.565,p.z+dir[2]*1.42+rr[2]*.216];
   const offset=isMenu()&&canvas.clientWidth>790?.401:.018;
   T=[p.x+rr[0]*offset,1.359,p.z+rr[2]*offset];
  }else{
   const F=forward(yaw),side=[Math.cos(yaw),0,Math.sin(yaw)];
   const range=room?2.45:rangeSetting,off=room?.43:.66;
   E=[x-F[0]*range+side[0]*off,floor+(room?1.83:1.955)+pitch*2.15,z-F[2]*range+side[2]*off];
   T=[x+F[0]*4+side[0]*off*.68,floor+1.46-pitch*3.4,z+F[2]*4+side[2]*off*.68];
   if(!firstPerson)E=clipCamera(E);
   if(firstPerson||Math.hypot(E[0]-x,E[2]-z)<.85){
    firstPerson=true;E=[x,floor+1.54,z];T=[x+F[0]*4,floor+1.5-pitch*4-(!room&&x<-12&&z<5.12?.95:0),z+F[2]*4];
   }
  }
  const b=firstPerson?1:1-Math.exp(-dt*(talk?11:21));
  view.eye=view.eye.map((v,i)=>mix(v,E[i],b));view.aim=view.aim.map((v,i)=>mix(v,T[i],b));
  if(!talk&&!firstPerson)view.eye=clipCamera(view.eye);
  camera();if(gl&&prog){gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.useProgram(sky.p);gl.bindBuffer(gl.ARRAY_BUFFER,sbuf);gl.enableVertexAttribArray(sky.v);gl.vertexAttribPointer(sky.v,2,gl.FLOAT,false,0,0);gl.uniform1f(sky.heading,yaw);gl.uniform1f(sky.horizon,basis.f[1]*.79);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,art.skyGL);gl.uniform1i(sky.skyArt,0);gl.uniform1f(sky.artReady,art.sky?1:0);gl.drawArrays(gl.TRIANGLES,0,6);gl.disableVertexAttribArray(sky.v);
  gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(prog.p);
  gl.uniformMatrix4fv(prog.vp,false,vp);gl.uniform3fv(prog.eye,view.eye);gl.uniform1f(prog.clock,t%1000);gl.uniform1f(prog.mood,0.35);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,art.tileGL);gl.uniform1i(prog.albedo,0);gl.uniform1f(prog.artReady,art.tile?1:0);
  if(room){const rd=ensureRoomBuffer();draw(rd.buffer,rd.data.length/10)}else draw(mesh,count);}
  geo=[];
  if(!talk&&!firstPerson)human(x,z,face,player,t,drive,true);
  if(room){
   const p=spots[room],n=roomNPC();
   const idle=Math.sin(t*.61)*.10,on=talk===room,look=Math.hypot(x-n.x,z-n.z)<4?Math.atan2(x-n.x,n.z-z):Math.PI+idle;
   p.angle=turnAngle(p.angle??Math.PI,look,1-Math.exp(-dt*(on?7.2:2.2)));p.talking=on;
   human(n.x,n.z,p.angle,p,t);if(room==='mira'&&!talk)customer(t,dt);
  }else{
   ship(-11,20,false,t);ship(-10.5,12,false,t);ship(-10.9,-12,false,t);
   const model=sref();if(model?.owned.boats)ship(-13.5,14,false,t);
   const cruise=model&&Game.cruise(model);
   if(cruise){ship(-15.3,-28,true,t);box(-11.25,.04,-34.2,2.4,.08,1.6,oak,3)}
   else ship(-11.9,-28,false,t);
   promenade(t,dt,cruise);
  }
  if(high)high.draw({view,x,z,t,room,talk,sunset,streetLights,base:room?roomMesh(room).data:cpuMesh,geo,decals,fish:catchTray,people,boats,light:interiors[room]?.light});
  if(gl&&prog){gl.bindBuffer(gl.ARRAY_BUFFER,dyn);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(geo),gl.DYNAMIC_DRAW);draw(dyn,geo.length/10);
   if(firstGpuFrame){
    const err=gl.getError();if(err!==gl.NO_ERROR)throw new Error('WebGL first frame: '+err);
    const sample=new Uint8Array(4);gl.readPixels(width>>1,height>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample);
    if(sample[0]+sample[1]+sample[2]<4)throw new Error('WebGL first frame returned black');
    firstGpuFrame=false;canvas.dataset.frame='ready';
   }
  }
  else if(cpu&&t-cpuLast>1/28){
   const start=performance.now();drawSoftware(t);cpuLast=t;
   const cost=Math.max(0,performance.now()-start);cpuBudget=cpuBudget*.93+cost*.07;
   if(!weak&&++cpuFrames%48===0){
    const limit=cpuBudget>38?Math.max(640,cpuWidth-65):cpuBudget<19?Math.min(1050,cpuWidth+70):cpuWidth;
    if(limit!==cpuWidth){cpuWidth=limit;reshape();}
   }
  }
  drawSigns();
  name.hidden=true;
 }
 drawMap();
}
// Hardware-independent renderer: per-pixel Z test and perspective-correct
// texture coordinates, rather than painter sorting intersecting triangles.
const cellCache=new WeakMap();
function cells(v){
 if(cellCache.has(v))return cellCache.get(v);
 const parts=new Map();
 for(let i=0;i<v.length;i+=30){
  const x0=v[i],z0=v[i+2],x1=v[i+10],z1=v[i+12],x2=v[i+20],z2=v[i+22];
  const bucket=Math.max(Math.abs(x0-x1),Math.abs(z0-z1),Math.abs(x0-x2),Math.abs(z0-z2))>4?'wide':Math.floor(x0/4)+','+Math.floor(z0/4);
  if(!parts.has(bucket))parts.set(bucket,{vec:[],x:Math.floor(x0/4)*4+2,z:Math.floor(z0/4)*4+2,wide:bucket==='wide'});
  const data=parts.get(bucket).vec;
  for(let j=i;j<i+30;j++)data.push(v[j]);
 }
 const list=[...parts.values()];for(const c of list)c.vec=new Float32Array(c.vec);
 cellCache.set(v,list);return list;
}
let renderTarget,zbuf, rgba, rgba8, skyCache, skyCtx;
function drawSoftware(t){
 const g=cpu,w=width,h=height,{f,r,u,s,a,e}=basis;
 if(!renderTarget||renderTarget.width!==w||renderTarget.height!==h){
  renderTarget=g.createImageData(w,h);rgba8=renderTarget.data;rgba=new Uint32Array(rgba8.buffer);
  zbuf=new Float32Array(w*h);skyCache=document.createElement('canvas');skyCache.width=w;skyCache.height=h;skyCtx=skyCache.getContext('2d',{willReadFrequently:true});
 }
 zbuf.fill(0);
 if(art.sky){
  const shift=Math.round((Math.sin(yaw)*.5+.5)*(art.sky.width*.19));
  const sh=art.sky.height*.87, sy=clamp(art.sky.height*.06+f[1]*art.sky.height*.14,0,art.sky.height-sh);
  const horizon=Math.max(h*.31,h*(.58+.59*f[1]));
  skyCtx.drawImage(art.sky,shift,sy,art.sky.width*.78,sh,0,0,w,horizon);
  skyCtx.drawImage(art.sky,shift,sy+sh-2,art.sky.width*.78,2,0,horizon-.25,w,h-horizon+.25);
 }else{
  const c=skyCtx.createLinearGradient(0,0,0,h);c.addColorStop(0,'#6995a9');c.addColorStop(1,'#e2cbab');skyCtx.fillStyle=c;skyCtx.fillRect(0,0,w,h);
 }
 rgba8.set(skyCtx.getImageData(0,0,w,h).data);
 const pix=art.pixels;
 const packing=(r,g,b)=>(255<<24)|(b<<16)|(g<<8)|r;
 const cam=(v,i,n,sc)=>{
  const X=v[i],Y=v[i+1],Z=v[i+2],x=X-e[0],y=Y-e[1],z=Z-e[2];
  return [x*r[0]+y*r[1]+z*r[2],x*u[0]+y*u[1]+z*u[2],x*f[0]+y*f[1]+z*f[2],
   (n===0?Z:X)*sc,(n===1?Z:Y)*sc];
 };
 const project=p=>{const inv=1/p[2];return [w*.5*(1+p[0]*s/a*inv),h*.5*(1-p[1]*s*inv),inv,p[3]*inv,p[4]*inv]};
 function raster(a,b,c,mat,red,green,blue,d,phase){
   const area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(Math.abs(area)<.30)return;
   const lowx=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),highx=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],c[0])));
   const lowy=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),highy=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],c[1])));
   if(lowx>highx||lowy>highy)return;
   const fog=clamp((d-34)/155,0,.68),R=red*(1-fog),G=green*(1-fog),B=blue*(1-fog),F0=178*fog,F1=194*fog,F2=196*fog;
   const istex=pix&&(mat===1||mat===3||mat===5||mat===6)&&d<77;
   const iswater=mat===4,shade=mat===7,ox=mat===1||mat===6?256:0,oy=mat===3||mat===6?256:0;
   const strength=istex?.92*(1-clamp((d-37)/48,0,.92)):0;
   const fx=(b[1]-c[1])/area,fy=(c[0]-b[0])/area,gx=(c[1]-a[1])/area,gy=(a[0]-c[0])/area;
   const flat=packing(clamp(R+F0,0,255)|0,clamp(G+F1,0,255)|0,clamp(B+F2,0,255)|0);
   for(let y=lowy;y<=highy;y++){
    let A=fx*(lowx+.5-b[0])+fy*(y+.5-b[1]), Bc=gx*(lowx+.5-c[0])+gy*(y+.5-c[1]),off=y*w+lowx;
    for(let x=lowx;x<=highx;x++,off++,A+=fx,Bc+=gx){
     const C=1-A-Bc;if(A<-.00001||Bc<-.00001||C<-.00001)continue;
     const z=A*a[2]+Bc*b[2]+C*c[2];if(z<=zbuf[off])continue;zbuf[off]=z;
     if(shade){const q=rgba[off];rgba[off]=packing(12+(q&255)*.69|0,17+((q>>>8)&255)*.71|0,23+((q>>>16)&255)*.72|0);continue}
     if(!istex&&!iswater){rgba[off]=flat;continue}
     const uu=(A*a[3]+Bc*b[3]+C*c[3])/z,vv=(A*a[4]+Bc*b[4]+C*c[4])/z;
     if(iswater){
      const U=uu*3.1,V=vv*3.1;
      const rip=Math.sin(U*4.0+V*1.8+phase)*.34+Math.sin(U*2.5-V*6.2-phase*.77)*.28+Math.sin(U*8.6+V*4.9+phase*.49)*.16;
      const ref=clamp(.9-1/Math.max(3,10*z+3),.25,.91),gold=Math.max(0,(rip-.44))*Math.max(.15,1-Math.abs(U*.08+V*.042+1.15)*.15);
      rgba[off]=packing(45+ref*47+gold*130|0,94+ref*51+gold*116|0,116+ref*50+gold*69|0);
     }else{
      const k=((oy+1+(((vv-Math.floor(vv))*253)|0))*512+ox+1+(((uu-Math.floor(uu))*253)|0))*4;
      const s0=(1-strength)+strength*(pix[k]*.00527+.24),s1=(1-strength)+strength*(pix[k+1]*.00527+.24),s2=(1-strength)+strength*(pix[k+2]*.00527+.24);
      rgba[off]=packing(clamp(R*s0+F0,0,255)|0,clamp(G*s1+F1,0,255)|0,clamp(B*s2+F2,0,255)|0);
     }
    }
   }
 }
 function paint(v){
  for(let i=0;i<v.length;i+=30){
   const mat=v[i+9],nx=v[i+3],ny=v[i+4],nz=v[i+5];
   if(mat!==2&&(e[0]-v[i])*nx+(e[1]-v[i+1])*ny+(e[2]-v[i+2])*nz<-.004) continue;
   if(mat===8)continue;
   if(mat!==4&&Math.abs(v[i]-e[0])+Math.abs(v[i+2]-e[2])>24){
    const len=Math.abs(v[i]-v[i+20])+Math.abs(v[i+1]-v[i+21])+Math.abs(v[i+2]-v[i+22]);
    if(len<.19)continue;
   }
   const n=Math.abs(ny)>.54?1:Math.abs(nx)>.54?0:2,sc=mat===3?.63:mat===1?.38:mat===6?.42:mat===4?.32:.25;
   let q=[cam(v,i,n,sc),cam(v,i+10,n,sc),cam(v,i+20,n,sc)];
   if(q.every(p=>p[2]<.16)||q.every(p=>p[2]>158))continue;
   if(q.some(p=>p[2]<.16)){
    const out=[];for(let j=0;j<3;j++){const A=q[j],B=q[(j+1)%3];if(A[2]>=.16)out.push(A);if((A[2]>=.16)!==(B[2]>=.16)){const k=(.16-A[2])/(B[2]-A[2]);out.push(A.map((z,i)=>mix(z,B[i],k)))}}
    q=out;if(q.length<3)continue;
   }
   const d=q.reduce((u,p)=>u+p[2],0)/q.length, pp=q.map(project);
   const K=Math.max(0,nx*-.49+ny*.67+nz*.50),light=mat===2?.75:1;
   const red=255*v[i+6]*(.69+.45*K)*light,green=255*v[i+7]*(.77+.40*K)*light,blue=255*v[i+8]*(.83+.33*K)*light;
   for(let j=1;j<pp.length-1;j++)raster(pp[0],pp[j],pp[j+1],mat,red,green,blue,d,t*1.19);
  }
 }
 for(const tile of cells(room?roomMesh(room).data:cpuMesh)){
  const dx=tile.x-e[0],dz=tile.z-e[2],dist=dx*f[0]+dz*f[2];
  if(tile.wide||dist>-7&&Math.abs(dx*r[0]+dz*r[2])<Math.max(0,dist)*a/s+9)paint(tile.vec);
 }
 paint(geo);g.putImageData(renderTarget,0,0);if(!canvas.dataset.frame)canvas.dataset.frame='ready';
 if(art.tile&&art.sky&&!painted){painted=true;canvas.dataset.textures='ready';}
}
function draw(buffer,n){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);for(const [k,size,o] of [['p',3,0],['n',3,12],['c',3,24],['m',1,36]]){gl.enableVertexAttribArray(prog[k]);gl.vertexAttribPointer(prog[k],size,gl.FLOAT,false,40,o)}gl.drawArrays(gl.TRIANGLES,0,n);}
function steerLook(dx,dy,scale=1){
 if(crossing||talk||isMenu()||!Number.isFinite(dx)||!Number.isFinite(dy))return;
 yaw+=dx*.0049*scale;face=yaw;
 pitch=clamp(pitch+dy*.0037*scale,-.25,.62);
}
function releaseMouse(){
 if(document.pointerLockElement===canvas&&typeof document.exitPointerLock==='function'){
  try{document.exitPointerLock()}catch{}
 }
}
function bindPointer(){
 if(boundCanvases.has(canvas))return;boundCanvases.add(canvas);
 const surface=canvas;
 surface.addEventListener('wheel',e=>{
  if(!room&&!talk&&!isMenu()){rangeSetting=clamp(rangeSetting+Math.sign(e.deltaY)*.38,2.7,6.6);e.preventDefault()}
 },{passive:false});
 if(!pointerBound){
  pointerBound=true;
  document.addEventListener?.('mousemove',e=>{if(document.pointerLockElement===canvas)steerLook(e.movementX,e.movementY)});
  document.addEventListener?.('pointerlockchange',()=>{
   const locked=document.pointerLockElement===canvas;
   document.body?.classList.toggle('mouselook',locked);
   drag=null;
  });
  document.addEventListener?.('pointerlockerror',()=>{
   pointerDenied=true;document.body?.classList.add('mouse-drag-only');
  });
  window.addEventListener('blur',releaseMouse);
 }
 surface.addEventListener('pointerdown',e=>{
  if(bigMap||talk||isMenu()||e.button!==0&&e.pointerType==='mouse')return;
  if(document.pointerLockElement===surface)return;
  drag=[e.clientX,e.clientY];
  if(e.isTrusted)surface.setPointerCapture?.(e.pointerId);
  if(e.pointerType==='mouse'&&!e.altKey&&!pointerDenied&&typeof surface.requestPointerLock==='function'){
   try{
    const pending=surface.requestPointerLock();
    pending?.catch?.(()=>{pointerDenied=true;document.body?.classList.add('mouse-drag-only')});
   }catch{pointerDenied=true;document.body?.classList.add('mouse-drag-only')}
  }
 });
 surface.addEventListener('pointermove',e=>{
  if(!drag||talk||isMenu()||document.pointerLockElement===surface)return;
  steerLook(e.clientX-drag[0],e.clientY-drag[1],e.pointerType==='touch'?1.17:1);
  drag=[e.clientX,e.clientY];
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(type,()=>{drag=null});
}
function watchSize(){
 resizeWatcher?.disconnect();
 if(typeof ResizeObserver==='function'){resizeWatcher=new ResizeObserver(reshape);resizeWatcher.observe(canvas)}
 reshape();
}
function software(){
 cpu=canvas.getContext('2d',{alpha:false});
 if(!cpu)throw new Error('Canvas 2D context unavailable');
 if(!cpuMesh.length){blocks.length=0;geo=[];build();cpuMesh=new Float32Array(geo);}
 canvas.dataset.renderer='software-3d';watchSize();
}
function fallback(error){
 console.warn('Capitan graphics switched to software:',error);
 if(!gl&&cpu&&!high)return;
 if(high){try{high.dispose()}catch{}high=null}
 for(const id in roomMeshes)delete roomMeshes[id];
 blocks.length=decals.length=catchTray.length=streetLights.length=0;cpuMesh=[];buildingRoom=null;
 const old=canvas;canvas=old.cloneNode(false);delete canvas.dataset.frame;delete canvas.dataset.textures;delete canvas.dataset.models;delete canvas.dataset.engine;old.replaceWith(canvas);
 gl=null;prog=null;drag=null;cpuLast=-Infinity;painted=false;
 software();bindPointer();
 canvas.dataset.reason=String(error?.message||error).replace('Error creating WebGL context.','WebGL недоступен').replace("Can't find variable: THREE","Модуль Three.js не загружен").slice(0,160);
 if(help){help.textContent='Совместимый 3D · '+canvas.dataset.reason;help.hidden=false;setTimeout(()=>{if(canvas.dataset.frame==='ready')help.hidden=true},2600);}
}
function fail(error){
 console.error('Capitan scene:',error);
 if(help){help.textContent='Не удалось отрисовать сцену. Перезагрузи страницу (F5). Сохранение не затронуто.';help.hidden=false;}
}
function run(ms){
 try{tick(ms);}
 catch(error){
  if(gl||high){try{fallback(error)}catch(e){fail(e);return}}
  else{fail(error);return}
 }
 requestAnimationFrame(run);
}
function init(state,fn,menu){
 sref=state;meeting=fn;isMenu=menu;
 try{
  if(!weak&&!tryGPU){
   if(typeof Harbor!=='function')throw Error('Three.js недоступен');
   high=Harbor(canvas,art,fallback);
   geo=[];build();cpuMesh=new Float32Array(geo);geo=[];
   canvas.dataset.renderer='three';watchSize();
   canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();fallback('Потерян контекст WebGL')},{once:true});
  }
  if(tryGPU){gl=canvas.getContext('webgl',{antialias:true,alpha:false});if(!gl)throw Error('WebGL недоступен')}
  if(gl){
   prog=compile(vs,fs);sky=compile(skyVs,skyFs);textureUpload('tile');textureUpload('sky');
   geo=[];build();cpuMesh=new Float32Array(geo);mesh=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,mesh);gl.bufferData(gl.ARRAY_BUFFER,cpuMesh,gl.STATIC_DRAW);count=cpuMesh.length/10;
   dyn=gl.createBuffer();sbuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,sbuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),gl.STATIC_DRAW);
   canvas.dataset.renderer='webgl';
   canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();try{fallback('context lost')}catch(e){fail(e)}},{once:true});
   watchSize();
  }else if(!high)software();
 }catch(e){try{fallback(e)}catch(f){fail(f)}}
 window.addEventListener('resize',reshape);
 const alias={ц:'w',ф:'a',ы:'s',в:'d',у:'e',й:'q',к:'r'};
 window.addEventListener('keydown',e=>{if(e.target.closest?.('input,select,textarea')||e.ctrlKey||e.altKey||e.metaKey)return;
  const k=alias[e.key.toLowerCase()]||e.key.toLowerCase();
  if(['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright','shift','q','r'].includes(k)&&!talk&&!isMenu()){e.preventDefault();keys.add(k)}
  if(k==='e'&&!e.repeat&&!bigMap)interact();
  if(e.code==='KeyL'&&!e.repeat&&!talk&&!isMenu()&&high)sunset=!sunset;
  if(e.code==='KeyP'&&!e.repeat&&!talk&&!isMenu())document.body.classList.toggle('photo');
  if(e.code==='KeyV'&&!e.repeat&&!talk&&!isMenu())manualView=!manualView;
  if(e.code==='KeyM'&&!e.repeat&&!talk&&!isMenu())enlarge();
  if(e.key==='Escape'){document.body.classList.remove('photo');releaseMouse();if(bigMap)enlarge()}
 });
 window.addEventListener('keyup',e=>keys.delete(alias[e.key.toLowerCase()]||e.key.toLowerCase()));
 window.addEventListener('blur',()=>{keys.clear();touch.clear()});
 bindPointer();
 for(const el of document.querySelectorAll('[data-move]')){
  el.addEventListener('pointerdown',e=>{el.setPointerCapture(e.pointerId);touch.add(el.dataset.move)});
  for(const k of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(k,()=>touch.delete(el.dataset.move));
 }
 pos.addEventListener('click',interact);asset('tile');asset('sky');
 // Paint immediately even if an embedded tab initially throttles animation frames.
 if(canvas.clientWidth&&canvas.clientHeight&&(gl||cpu||high))run(performance.now());
 else requestAnimationFrame(run);
}
function react(id,branch){spots[id].reaction=branch;spots[id].start=last}
return {init,interact,afterTalk,route,spots,react,diagnostics:()=>[canvas.dataset.renderer,canvas.dataset.reason].filter(Boolean).join(' · ')};
})();
