const World=(()=>{
const canvas=document.getElementById('world'),scene=document.getElementById('scene'),ctx=canvas.getContext('2d',{alpha:false});
const spots={
 mira:{x:-7,z:3,name:'🎣 Мира'},lev:{x:-9,z:-2,name:'⛵ Лев'},aya:{x:-4,z:6.5,name:'🐚 Айя'},
 market:{x:-2,z:0,name:'🪙 Рынок'},boats:{x:6.8,z:6,name:'🛶 Лодки'},bar:{x:6,z:0,name:'🍹 Бар'},shop:{x:1.9,z:-3.5,name:'🎁 Лавка'},hotel:{x:-4.3,z:-5.5,name:'🏨 Отель'}
};
let dims={w:900,h:620,s:18,cy:385},state=()=>null,focus=()=>{},selected='mira',faces=[],px=-4,pz=1,goal=null,frame=0,last=0;
const down=new Set(), pins={};
let yaw=.52,targetYaw=.52;
const ground=(x,z)=>Math.abs(x)<=12&&z>=-8&&z<=5||x>=-5.3&&x<=-2.7&&z>=4.5&&z<=8.3||x>=5.2&&x<=8.2&&z>=4.5&&z<=9;
function projection(v){
 const [x,y,z]=v,s=dims.s;
 return [dims.w*.51+(x*Math.cos(yaw)-z*Math.sin(yaw))*s,dims.cy+(x*Math.sin(yaw)+z*Math.cos(yaw))*.55*s-y*s];
}
const depth=v=>v[0]*Math.sin(yaw)+v[2]*Math.cos(yaw)+v[1]*.54;
const f=(vs,col)=>faces.push({vs,col,d:vs.reduce((s,v)=>s+depth(v),0)/vs.length});
function path(vs,color){ctx.fillStyle=color;ctx.beginPath();vs.forEach((v,j)=>{const [x,y]=projection(v);if(j)ctx.lineTo(x,y);else ctx.moveTo(x,y)});ctx.closePath();ctx.fill()}
function box(x,y,z,a,b,c,palette){
 const l=x-a/2,r=x+a/2,n=z-c/2,k=z+c/2,t=y+b, p=[[l,y,n],[r,y,n],[r,y,k],[l,y,k],[l,t,n],[r,t,n],[r,t,k],[l,t,k]];
 f([p[1],p[2],p[6],p[5]],palette[1]||palette[0]);f([p[2],p[3],p[7],p[6]],palette[2]||palette[0]);f([p[4],p[5],p[6],p[7]],palette[0]);
}
function roof(x,y,z,w,len,h,a,b){
 const l=x-w/2,r=x+w/2,n=z-len/2,k=z+len/2;
 const A=[l,y,n],B=[r,y,n],C=[r,y,k],D=[l,y,k],E=[x,y+h,n],F=[x,y+h,k];
 f([A,D,F,E],a);f([E,F,C,B],b);f([D,C,F],b);
}
function tent(x,z,col){
 box(x,.13,z,2.1,.54,1.1,['#ae7951','#835437','#9c6647']);
 for(const [a,b] of [[-.94,-.46],[.94,-.46],[-.94,.46],[.94,.46]])box(x+a,.1,z+b,.11,1.65,.11,['#fff0c8','#8e5b3e','#bb8253']);
 for(let i=0;i<6;i++)box(x+(i-2.5)*.36,1.72,z,.365,.13,1.2,i%2?[col,'#934b42','#a96148']:['#fff2c4','#bbb388','#ddd1a9']);
 box(x,.72,z+.09,1.35,.10,.55,['#f5c46d','#986548','#b7774f']);
}
function tree(x,z,seed){
 box(x,.03,z,.19,1.15,.19,['#8d643f','#825637','#69492d']);
 const colors=['#67b980','#32856f','#459b77'];
 for(let i=0;i<3;i++){const y=1+i*.36,s=(.76-i*.1)*(1+seed*.12),p=[[x-s,y,z-s],[x+s,y,z-s],[x+s,y,z+s],[x-s,y,z+s]],tip=[x,y+1.08,z];
 f([p[0],p[1],tip],colors[0]);f([p[1],p[2],tip],colors[1]);f([p[2],p[3],tip],colors[2]);f([p[3],p[0],tip],colors[0])}
}
function house(x,z,key,w,l,h,wall,top,accent,active){
 const c=active?accent:'#8b8b73';
 box(x,.03,z,w+.45,.15,l+.4,['#ece1ab','#bf9569','#b18f5d']);
 box(x,.15,z,w,h,l,[wall,'#ba8268','#e6b494']);
 roof(x,h+.14,z,w+.43,l+.37,h*.38,top,active?accent:top);
 const front=z+l/2+.03;
 box(x,.15,front,.57,Math.min(h*.60,.96),.11,['#526969','#3a4e52','#456167']);
 for(let i=0;i<Math.floor(w/.92);i++){
  const a=x+(i-(Math.floor(w/.92)-1)/2)*.92;
  if(Math.abs(x-a)<.42 && h<2.1)continue;
  const y=h>2.1?h*.61:.68;
  box(a,y,front,.50,.53,.085,[c,'#3b5f67',active?'#ffe08a':'#5f7c7b']);
 }
 box(x,Math.min(h-.25,1.36),front+.07,Math.min(w*.68,2.5),.26,.20,[c,'#495f56',c]);
}
function person(x,z,col,t=0,y=.05,hero=false){
 const bob=Math.sin(t)*.05;
 const dark=hero?'#183d47':'#254a51';
 box(x-.142,y,z,.18,.38+bob,.23,[dark,dark,dark]);box(x+.142,y,z,.18,.38-bob,.23,[dark,dark,dark]);
 box(x,y+.35,z,.51,.51,.38,[col,col,'#dd9b62']);box(x,y+.85,z,.37,.31,.33,['#ffd8a4','#d29a68','#f2bc86']);
 box(x,y+1.13,z,.44,.12,.43,[hero?'#faac76':'#f3d171','#c18d59','#e2a35d']);
 if(hero){box(x,y+1.25,z,.21,.08,.20,['#ffce87','#de9059','#ed9d62'])}
}
function boat(x,z,t,big=false){
 const y=Math.sin(t*1.3+x)*.06;
 if(big){
  const vs=[[x-5,y,z-1.6],[x+3.8,y,z-1.6],[x+5,y,z],[x+3.8,y,z+1.8],[x-5,y,z+1.8]];
  f(vs.map(v=>[v[0],v[1]+.56,v[2]]),'#fff3d4');
  for(let i=0;i<vs.length;i++){const a=vs[i],b=vs[(i+1)%vs.length];f([a,b,[b[0],b[1]+.56,b[2]],[a[0],a[1]+.56,a[2]]],i>1?'#465e72':'#587d89')}
  box(x-.4,y+.52,z,7.5,.72,2.8,['#fcf4cd','#b9d1c9','#f6e8c4']);
  box(x-.8,y+1.23,z,5.9,.51,2.0,['#fdf1c7','#a4b9b6','#e8d8ae']);
  box(x-1.3,y+1.71,z,.62,.56,.58,['#ffb070','#a76153','#d68560']);
  for(let j=0;j<9;j++)box(x-3.7+j*.8,y+.72,z+1.43,.34,.19,.05,['#57777e','#57777e','#497888']);
 }else{
  const c=x<0?'#d76245':'#396b91';
  box(x,y+.025,z,2.0,.38,.83,['#fff4c2',c,c]);
  roof(x-1,y+.38,z,.7,.8,.10,'#f8deb4','#b4a07c');
  box(x+.20,y+.42,z,.52,.085,.61,['#a7784f','#af784c','#b87d55']);
  box(x-.37,y+.52,z,.05,.91,.05,['#f8efc5','#a67445','#a67445']);
  f([[x-.35,y+1.41,z],[x-.35,y+.62,z],[x+.30,y+.62,z]],'#fff1c8');
 }
}
function frameDraw(ms){
 const t=ms/1000, dt=Math.min(.04,last? t-last:.017);last=t;
 let a=(down.has('d')||down.has('arrowright')?1:0)-(down.has('a')||down.has('arrowleft')?1:0);
 let b=(down.has('s')||down.has('arrowdown')?1:0)-(down.has('w')||down.has('arrowup')?1:0);
 let moving=!!(a||b);
 if(moving){goal=null;const x=a*Math.cos(yaw)+b*Math.sin(yaw),z=-a*Math.sin(yaw)+b*Math.cos(yaw);if(ground(px+x*dt*5,pz))px+=x*dt*5;if(ground(px,pz+z*dt*5))pz+=z*dt*5}
 if(goal){const vx=goal.x-px,vz=goal.z-pz,len=Math.hypot(vx,vz);if(len<.1)goal=null;else{const step=Math.min(len,dt*9)/len;px+=vx*step;pz+=vz*step;moving=true}}
 yaw+=(targetYaw-yaw)*Math.min(1,dt*5);
 const g=ctx.createLinearGradient(0,0,0,dims.h);g.addColorStop(0,'#a5e0dc');g.addColorStop(.58,'#66c5c6');g.addColorStop(1,'#297d94');ctx.fillStyle=g;ctx.fillRect(0,0,dims.w,dims.h);
 for(let j=0;j<51;j++){
  const x=((j*7.7)%54)-27,z=((j*5.31)%40)-14, a=.34+.22*(1+Math.sin(j*3+t));
  const [u,v]=projection([x,0,z]);ctx.strokeStyle='rgba(230,255,235,'+a*.48+')';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(u,v);ctx.quadraticCurveTo(u+11,v-2,u+23+Math.sin(t+j)*8,v);ctx.stroke();
 }
 faces=[];
 path([[-13,-.02,-8.7],[13,-.02,-8.7],[13,-.02,6.12],[-12.6,-.02,6.14]],'#95d0ad');
 box(0,-.7,-1.7,24.5,.76,14.4,['#d5bb82','#ad8d65','#bba071']);
 path([[-11,.069,-7.2],[11,.069,-7.2],[11,.069,-3.3],[-11,.069,-3.3]],'#b2c88b');
 path([[-11,.067,-.4],[11,.067,-.4],[11,.067,2.35],[-11,.067,2.35]],'#ecd19c');
 // Keep the 2D ground planes as a backdrop, then let furniture and figures occlude one another in 3D.
 const land=faces.splice(0);for(const q of land)path(q.vs,q.col);
 path([[-11,.069,-7.2],[11,.069,-7.2],[11,.069,-3.3],[-11,.069,-3.3]],'#b2c88b');
 path([[-11,.067,-.4],[11,.067,-.4],[11,.067,2.35],[-11,.067,2.35]],'#ecd19c');
 for(let i=0;i<17;i++)box(-11+i*1.37,.07,4.52,1.34,.10,1.18,['#bd8b57','#a67b51','#b08052']);
 for(const x of [-4,6.7]){
  const n=x<0?8:11;
  for(let i=0;i<n;i++)box(x,-.25,4.75+i*.38,2.75,.42,.355,[i%2?'#c29762':'#bc8b56','#846245','#9e7148']);
  for(const z of [5.0,7.15])for(const dx of [-1.25,1.25])box(x+dx,-.35,z,.22,.86,.22,['#a26a43','#785035','#88593b']);
 }
 [[[ -11,-5.7],[ -8,-6.8],[ -1,-6.8],[ 4.5,-6.2],[ 9.5,-4.8],[ 10.1,-6.9],[ 11,2.8]]].flat().forEach(([x,z],i)=>tree(x,z,(i%3)*.33));
 const now=state(), own=now?.owned||{};
 house(-4.3,-5.5,'hotel',4.4,2.75,2.43,'#f5d6a5','#9a7660','#df7657',own.hotel);
 house(1.9,-3.5,'shop',3.3,2.2,1.48,'#ffe7b0','#666f94','#746eb4',own.shop);
 house(6,-.65,'bar',3.7,2.35,1.61,'#f6c995','#8f7562','#d18e55',own.bar);
 tent(-7,2.7,'#e07559');tent(-9,-2.3,'#54938b');tent(-4,6.67,'#758da7');tent(-2,-.08,'#b3a057');tent(6.7,5.95,own.boats?'#599b8d':'#7c8079');
 for(const [x,z] of [[-11,4.1],[-6,4.1],[-.1,4.1],[4.3,4.1],[10,4.1],[-10,1.5],[1,1.4],[9,1.4]])box(x,.05,z,.49,.40,.48,['#d4a25f','#98704d','#b4834f']);
 box(-10.2,.06,-7.2,.9,2.6,.9,['#fff3ce','#be6562','#ecdbb7']);
 box(-10.2,2.66,-7.2,1.01,.31,1.01,['#f0ab67','#a56751','#cc7c56']);
 roof(-10.2,2.95,-7.2,1.06,1.06,.43,'#d26055','#a94c51');
 for(const [x,z,c] of [[-7,3.54,'#84bcaa'],[-9,-1.3,'#97a9d8'],[-4,7.43,'#d9969b'],[-2,1.0,'#70a591']])person(x,z,c,t*.87);
 boat(-10.7,6.8,t);boat(-6.9,8.2,t);boat(5.2,10.4,t);if(own.boats)boat(9.3,7.8,t);
 if(now&&Game.cruise(now)){
  boat(-1.4,12.6,t,true);
  for(let i=0;i<5;i++){const x=((t*.55+i*2.7)%11)-5.5;person(x,3.6+Math.sin(t*.8+i)*.37,['#e2af63','#ca7897','#8d99ce','#a4d17c','#65a5b3'][i],t*10+i)}
 }
 person(px,pz,'#fcaf72',moving?t*19:0,.14,true);
 faces.sort((a,b)=>a.d-b.d);for(const q of faces)path(q.vs,q.col);
 for(const [id,p] of Object.entries(spots)){const [x,y]=projection([p.x,id==='hotel'?3.6:2.16,p.z+.05]);pins[id].style.left=x+'px';pins[id].style.top=y+'px';pins[id].classList.toggle('active',selected===id)}
 frame=requestAnimationFrame(frameDraw);
}
function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
 const d=Math.min(2,window.devicePixelRatio||1);canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
 ctx.setTransform(d,0,0,d,0,0);dims={w,h,s:Math.min(w/31,h/22),cy:h*.56};
}
function travel(id){
 const p=spots[id];if(!p)return;
 selected=id;goal={x:p.x,z:Math.min(p.z+.7,p.z>5?7.95:4.7)};focus(id);
}
function init(gs,fn){
 state=gs;focus=fn;
 for(const [id,p] of Object.entries(spots)){
  const el=document.createElement('button');el.className='pin';el.type='button';el.textContent=p.name;el.setAttribute('aria-label','Перейти: '+p.name);el.addEventListener('click',()=>travel(id));scene.append(el);pins[id]=el;
 }
 new ResizeObserver(resize).observe(scene);resize();
 window.addEventListener('blur',()=>down.clear());
 window.addEventListener('keydown',e=>{
  if(e.target.closest?.('input,select,textarea')||e.ctrlKey||e.altKey||e.metaKey)return;
  const key=e.key.toLowerCase(),v=({ц:'w',ф:'a',ы:'s',в:'d',у:'e',й:'q',к:'r'})[key]||key;
  if(['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright'].includes(v)){e.preventDefault();down.add(v)}
  if(v==='e'&&!e.repeat){let near='mira',dist=Infinity;for(const [id,p] of Object.entries(spots)){const d=Math.hypot(px-p.x,pz-p.z);if(d<dist){dist=d;near=id}}if(dist<3.8)travel(near)}
  if(v==='q')targetYaw=Math.max(.31,targetYaw-.13);if(v==='r')targetYaw=Math.min(.74,targetYaw+.13);
 });
 window.addEventListener('keyup',e=>down.delete(({ц:'w',ф:'a',ы:'s',в:'d'})[e.key.toLowerCase()]||e.key.toLowerCase()));
 frame=requestAnimationFrame(frameDraw);
}
return {init,travel,stop:()=>cancelAnimationFrame(frame)};
})();
