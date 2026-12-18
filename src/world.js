'use strict';
// Dependency-free perspective WebGL scene. Coordinates: X across the waterfront, Y height, Z along the quay.
const World=(()=>{
let canvas=document.getElementById('world');
let gl=null,cpu=null,resizeWatcher=null,drag=null, firstGpuFrame=true;
let prog,sky,mesh,dyn,sbuf,count=0,width=1,height=1,vp,basis;
let cpuMesh=[],cpuLast=-Infinity,painted=false;
const tryGPU=new URLSearchParams(location.search).get('graphics')==='webgl';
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
 const v=breath+bob, pants=hero?'#3b4e56':'#50595b';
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
 shadow(x+.21,z-.12,.41,.26);
 for(let i of [-1,1]){
  const p=cycle(phase+(i===1?.5:0));
  const [offset,lift,roll]=gait(p,stride,run,amount);
  const x0=i*.109, ank=[x0,.105+lift,offset], hip=[i*.09,.83+v,weight*i*.019], knee=solveKnee(hip,ank,.405,.415);
  bone(ank,knee,.064,.083,pants);
  bone(knee,hip,.084,.104,pants);
  shell([[x0,.019+lift+roll,offset-.048,.074,.131],[x0,.081+lift,offset-.049,.073,.116],[x0,.121+lift,offset-.013,.062,.083]],'#413d38',8);
  const sway=-Math.sin(2*Math.PI*(p-.1))*amount, ax=i*.226;
  const handFidget=who.talking&&i===1?(Math.sin(cadence*3)-.2)*.052:Math.sin(cadence*1.54+i)*.010;
  const S=[ax,1.257+v,.007+weight*i*.014], E=[i*.261,1.053+v+amount*run*.052,sway*mix(.10,.19,run)+.026];
  const W=[i*.277+handFidget,.865+v+.09*amount*run+Math.abs(sway)*.035,sway*mix(.179,.292,run)-.014+(who.talking&&i===1?handFidget:0)];
  const cuff=E.map((n,j)=>mix(S[j],n,.60));
  bone(cuff,S,.074,.082,top);
  bone(E,cuff,.053,.063,skin);
  bone(W,E,.040,.054,skin);
  bone([W[0],W[1]-.064,W[2]-.01],W,.033,.040,skin,6);
 }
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
}
// Tourists have individual walking speed, bidirectional promenade routes, rest
// times and eased turnarounds. They do not spawn at frame time or teleport.
const visitors=Array.from({length:6},(_,j)=>({
 x:.82+j*.55,z:-23+j*7.9,direction:j%2===0?-1:1,face:j%2===0?0:Math.PI,
 rate:.99+j*.074,phase:j*.381,amount:0,stay:j*.26,shirt:['#c09c7f','#8ca7a1','#9d8eaf','#b26953','#637b80','#a3946b'][j],
 skin:['#ad7959','#b98665','#d5a581','#98684f','#d3ac85','#8f644e'][j],seed:11+j
}));
function promenade(t,dt){
 for(let j=0;j<visitors.length;j++){
  const p=visitors[j], min=-35+j*.89,max=9+j*.96;
  if(p.stay>0){p.stay-=dt;p.amount=blendMotion(p.amount,0,dt)}
  else{
   const edge=p.direction<0?min:max,remain=Math.abs(p.z-edge);
   const easing=clamp(remain/.85,.16,1),step=Math.min(remain,p.rate*easing*dt);
   p.z+=p.direction*step;p.phase=cycle(p.phase+step/1.05);p.amount=blendMotion(p.amount,easing,dt);
   if(remain<.095){p.direction*=-1;p.stay=1.3+(j%3)*.51}
  }
  p.face=turnAngle(p.face,p.direction<0?0:Math.PI,1-Math.exp(-dt*3.1));
  human(p.x+.14*Math.sin(p.z*.15+j),p.z,p.face,p,t,{phase:p.phase,amount:p.amount,stride:1.05,run:0});
 }
}
function stall(x,z,top){
 box(x,.02,z,2.02,.12,1.6,'#ad9c84',1);box(x,.15,z,1.92,.79,.72,'#ae987b',3);
 for(const i of [-.95,.95])for(const j of [-.74,.65])box(x+i,.08,z+j,.11,2.28,.11,'#716955',3);
 for(let i=0;i<8;i++){const j=i/7-.5;box(x+j*1.72,2.32,z,.251,.084,1.83,i%2?top:'#d8cbb1');box(x+j*1.72,2.2,z+.93,.251,.148,.073,i%2?top:'#d8cbb1')}
 for(let j=0;j<4;j++){box(x-.63+j*.42,.97,z,.34,.06,.33,'#686d62');box(x-.63+j*.42,1.035,z,.25,.041,.12,'#b8a795');}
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
function castShadow(x,z,w,d,height){
 // Project port fixtures onto the quay along the same low sun as the sky.
 const qx=height*.64,qz=-height*.72,y=.037;
 const l=x-w*.5,r=x+w*.5,n=z-d*.5,k=z+d*.5;
 quad([l,y,k],[r,y,k],[r+qx,y,n+qz],[l+qx,y,n+qz],'#23313d',7);
}
function build(){
 box(-52,-1.355,-24,95,.04,140,'#4a7c89',4);
 box(9,-.64,-15.5,29.4,.64,82.0,'#a49d89',6);
 box(-5.4,-.79,-15.4,.66,.82,80,'#a39c83',6);
 box(1.1,.008,-15.5,8.8,.008,80,'#878d84',5);
 box(.2,.017,-15.5,.10,.009,80,'#b7a481',1);
 for(let i=0;i<18;i++)box(3.0,.021,25-i*4.44,.106,.009,2.5,'#c0ac83',1);
 for(const x of [-4.3,5.43])box(x,.014,-15.4,.55,.13,79,'#c7af91',6);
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
 // Harbour detailing: concrete kerb, painted edge bands, timber and rail.
 for(let i=0;i<18;i++){
  const z=24-i*4.29;
  box(-4.75,.012,z,1.04,.024,1.19,i%2?'#948365':'#baaa87',6);
  box(-5.25,.04,z,.10,.055,1.2,i%2?'#e1c59a':'#777260');
  if(i%3!==0){
   box(-5.18,.05,z,.054,.83,.056,'#65695c');
   box(-5.18,.86,z-1.10,.045,.047,2.24,'#847861');
  }
 }
 for(const z of [-43,-24,-5,13]){
  for(let i=0;i<4;i++)box(3.55+i*.30,.024,z,.15,.014,.66,'#ccb78e');
 }
 for(const [x,z,r] of [[4.7,9,0],[4.5,-18,.4],[-3.4,14,.2],[-3.3,-13,.5],[6.8,-28,0]]){
  pillar(x,.03,z,.18,.18,.74,'#787f75',10);pillar(x,.76,z,.19,.177,.054,'#908a78',10);
 }
 for(const [x,z,n] of [[9.5,-10,5],[9.2,6,3],[7.7,-28,4],[12,-34,5]]){
  for(let i=0;i<n;i++)box(x+i*.08,.13+i*.08,z+.38+i*.12,1.05,.08,.28,'#a7987f',6);
 }
 box(-7.3,-.13,18,4.4,.13,3.25,'#b29776',3);box(-7.5,-.13,-16,4.6,.13,2.9,'#b29776',3);
 for(const z of [16.5,19.5,-17.4,-14.5])for(const x of [-5.7,-9.6])pillar(x,-.97,z,.14,.12,1.42,'#696052');
 // Sandstone sea wall, a road-facing lighthouse and a working port crane silhouette.
 pillar(4,-.05,-51,1.03,.69,7.9,'#d8c3a2',12);pillar(4,7.84,-51,.91,.91,.30,'#a2755d',12);
 pillar(4,8.13,-51,.61,.55,.72,'#e4c895',12);pillar(4,8.85,-51,.82,.16,.68,'#936d61',12);
 box(-3.8,0,-44.3,.24,7.6,.24,'#777765');box(-6.3,7.44,-44.3,5.23,.19,.20,'#777765');
 box(-8.1,4.73,-44.3,.035,2.82,.035,'#5e655d');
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
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h||!(gl||cpu))return;
 const d=cpu?Math.min(.86,760/w,570/h):Math.min(1.65,devicePixelRatio||1);width=canvas.width=Math.round(w*d);height=canvas.height=Math.round(h*d);if(gl)gl.viewport(0,0,width,height);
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
function tick(ms){
 const t=ms*.001,dt=Math.min(.05,last?t-last:.016);last=t;
 const drive=movers.hero||(movers.hero={vx:0,vz:0,run:0,amount:0,phase:0,stride:1.29});
 if(!talk&&!isMenu()){
  const down=k=>keys.has(k)||touch.has(k);
  if(down('q'))yaw-=dt*1.4;if(down('r'))yaw+=dt*1.4;
  const F=forward(yaw),R=[Math.cos(yaw),0,Math.sin(yaw)];
  const a=Number(down('d')||down('arrowright'))-Number(down('a')||down('arrowleft')), b=Number(down('w')||down('arrowup'))-Number(down('s')||down('arrowdown')), len=Math.hypot(a,b)||1;
  drive.run=blendMotion(drive.run,down('shift')&&(a||b)?1:0,dt);
  const rate=mix(2.84,5.25,drive.run),tx=(a*R[0]+b*F[0])*rate/len,tz=(a*R[2]+b*F[2])*rate/len;
  drive.vx=blendMotion(drive.vx,tx,dt);drive.vz=blendMotion(drive.vz,tz,dt);
  const ox=x,oz=z,nx=x+drive.vx*dt,nz=z+drive.vz*dt;
  if(clipWalk(nx,z))x=nx;else drive.vx=0;
  if(clipWalk(x,nz))z=nz;else drive.vz=0;
  const covered=Math.hypot(x-ox,z-oz);
  if(covered>.001){const aim=Math.atan2(x-ox,oz-z);face=turnAngle(face,aim,1-Math.exp(-dt*12))}
  drive.stride=mix(1.29,1.79,drive.run);
  drive.phase=cycle(drive.phase+covered/drive.stride);
  drive.amount=blendMotion(drive.amount,clamp(covered/dt/(rate*.89),0,1),dt);
 }else{
  drive.vx=0;drive.vz=0;drive.amount=blendMotion(drive.amount,0,dt);drive.run=blendMotion(drive.run,0,dt);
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
  camera();if(gl&&prog){gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.useProgram(sky.p);gl.bindBuffer(gl.ARRAY_BUFFER,sbuf);gl.enableVertexAttribArray(sky.v);gl.vertexAttribPointer(sky.v,2,gl.FLOAT,false,0,0);gl.uniform1f(sky.heading,yaw);gl.uniform1f(sky.horizon,basis.f[1]*.79);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,art.skyGL);gl.uniform1i(sky.skyArt,0);gl.uniform1f(sky.artReady,art.sky?1:0);gl.drawArrays(gl.TRIANGLES,0,6);gl.disableVertexAttribArray(sky.v);
  gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(prog.p);
  gl.uniformMatrix4fv(prog.vp,false,vp);gl.uniform3fv(prog.eye,view.eye);gl.uniform1f(prog.clock,t%1000);gl.uniform1f(prog.mood,0.35);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,art.tileGL);gl.uniform1i(prog.albedo,0);gl.uniform1f(prog.artReady,art.tile?1:0);
  draw(mesh,count);}
  geo=[];
  if(!talk)human(x,z,face,{shirt:'#9b856a',seed:18},t,drive,true);
  let index=0;
  for(const [id,p] of Object.entries(spots)){
   const on=talk===id, close=length(id)<6.0;
   if(p.seed===undefined){p.seed=2+index*3;p.angle=.18+Math.sin(index*1.8)*.16}
   const idle=.18+Math.sin(index*1.8)*.16+Math.sin(t*.53+index*1.9)*.20;
   const look=(on||close)?Math.atan2(x-p.x,p.z-z):idle;
   p.angle=turnAngle(p.angle,look,1-Math.exp(-dt*(on?7.2:2.2)));p.talking=on;
   human(p.x,p.z,p.angle,p,t);
   index++;
  }
  ship(-11,20,false,t);ship(-10.5,12,false,t);ship(-9.8,-13,false,t);ship(-11.9,-28,false,t);
  const model=sref();if(model?.owned.boats)ship(-13,15,false,t);if(model&&Game.cruise(model)){
   ship(-15.3,-26,true,t);
   promenade(t,dt);
  }
  if(gl&&prog){gl.bindBuffer(gl.ARRAY_BUFFER,dyn);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(geo),gl.DYNAMIC_DRAW);draw(dyn,geo.length/10);
   if(firstGpuFrame){
    const err=gl.getError();if(err!==gl.NO_ERROR)throw new Error('WebGL first frame: '+err);
    const sample=new Uint8Array(4);gl.readPixels(width>>1,height>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample);
    if(sample[0]+sample[1]+sample[2]<4)throw new Error('WebGL first frame returned black');
    firstGpuFrame=false;canvas.dataset.frame='ready';
   }
  }
  else if(cpu&&t-cpuLast>1/25){drawSoftware(t);cpuLast=t;}
  const dest=target||cur||'mira',p=spots[dest],proj=screen([p.x,2.12,p.z]);
  if(proj&&!talk&&!isMenu()){
   name.hidden=false;name.style.left=clamp(proj[0],7,93)+'%';name.style.top=clamp(proj[1],12,77)+'%';const value=p.n+' · '+Math.round(proj[2])+' м';if(name.textContent!==value)name.textContent=value;
  }else name.hidden=true;
 }
 drawMap();
}
// Hardware-independent renderer: per-pixel Z test and perspective-correct
// texture coordinates, rather than painter sorting intersecting triangles.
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
 paint(cpuMesh);paint(geo);g.putImageData(renderTarget,0,0);if(!canvas.dataset.frame)canvas.dataset.frame='ready';
 if(art.tile&&art.sky&&!painted){painted=true;canvas.dataset.textures='ready';}
}
function draw(buffer,n){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);for(const [k,size,o] of [['p',3,0],['n',3,12],['c',3,24],['m',1,36]]){gl.enableVertexAttribArray(prog[k]);gl.vertexAttribPointer(prog[k],size,gl.FLOAT,false,40,o)}gl.drawArrays(gl.TRIANGLES,0,n);}
function bindPointer(){
 if(boundCanvases.has(canvas))return;boundCanvases.add(canvas);
 canvas.addEventListener('pointerdown',e=>{if(talk||isMenu())return;drag=[e.clientX,e.clientY];canvas.setPointerCapture?.(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(!drag||talk||isMenu())return;yaw+=(e.clientX-drag[0])*.0054;pitch=clamp(pitch+(e.clientY-drag[1])*.0038,-.25,.62);drag=[e.clientX,e.clientY]});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{drag=null});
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
 if(!gl&&cpu)return;
 const old=canvas;canvas=old.cloneNode(false);delete canvas.dataset.frame;delete canvas.dataset.textures;old.replaceWith(canvas);
 gl=null;prog=null;drag=null;cpuLast=-Infinity;painted=false;
 software();bindPointer();
 if(help){help.textContent='Включён совместимый режим 3D.';help.hidden=false;setTimeout(()=>{if(canvas.dataset.frame==='ready')help.hidden=true},2600);}
}
function fail(error){
 console.error('Capitan scene:',error);
 if(help){help.textContent='Не удалось отрисовать сцену. Перезагрузи страницу (F5). Сохранение не затронуто.';help.hidden=false;}
}
function run(ms){
 try{tick(ms);}
 catch(error){
  if(gl){try{fallback(error)}catch(e){fail(e);return}}
  else{fail(error);return}
 }
 requestAnimationFrame(run);
}
function init(state,fn,menu){
 sref=state;meeting=fn;isMenu=menu;
 try{
  if(tryGPU)gl=canvas.getContext('webgl',{antialias:true,alpha:false});
  if(gl){
   prog=compile(vs,fs);sky=compile(skyVs,skyFs);textureUpload('tile');textureUpload('sky');
   geo=[];build();cpuMesh=new Float32Array(geo);mesh=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,mesh);gl.bufferData(gl.ARRAY_BUFFER,cpuMesh,gl.STATIC_DRAW);count=cpuMesh.length/10;
   dyn=gl.createBuffer();sbuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,sbuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),gl.STATIC_DRAW);
   canvas.dataset.renderer='webgl';
   canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();try{fallback('context lost')}catch(e){fail(e)}},{once:true});
   watchSize();
  }else software();
 }catch(e){try{if(gl)fallback(e);else fail(e)}catch(f){fail(f)}}
 window.addEventListener('resize',reshape);
 const alias={ц:'w',ф:'a',ы:'s',в:'d',у:'e',й:'q',к:'r'};
 window.addEventListener('keydown',e=>{if(e.target.closest?.('input,select,textarea')||e.ctrlKey||e.altKey||e.metaKey)return;
  const k=alias[e.key.toLowerCase()]||e.key.toLowerCase();
  if(['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright','shift','q','r'].includes(k)&&!talk&&!isMenu()){e.preventDefault();keys.add(k)}
  if(k==='e'&&!e.repeat)interact();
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
 if(canvas.clientWidth&&canvas.clientHeight&&(gl||cpu))run(performance.now());
 else requestAnimationFrame(run);
}
return {init,interact,afterTalk,route,spots};
})();
