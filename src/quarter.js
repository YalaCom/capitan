// Coordinates in metres. Shared by the two renderers, navigation and actors.
const pier={x:-9.8,z:5.6,n:'Ласточка',role:'Трап катера'};
const decals=[],catchTray=[],streetLights=[];
const iron='#26454a',ivory='#fff1cc',paint='#167678',oak='#aa7045',rouge='#d74f32';
const post=boatBeam;
const barrier=(x,z,w,d,pad=.2)=>blocks.push([x-w/2-pad,x+w/2+pad,z-d/2-pad,z+d/2+pad]);
function arcWire(a,b,dip,n,light=false){
 let p=a;
 for(let j=1;j<=n;j++){
  const t=j/n,q=a.map((v,k)=>mix(v,b[k],t));q[1]-=4*t*(1-t)*dip;
  post(p,q,.017,iron);
  if(light&&j<n){
   pillar(q[0],q[1]-.11,q[2],.04,.026,.13,iron,6);
   pillar(q[0],q[1]-.2,q[2],.036,.061,.092,'#ffd181',7,12);
   if(j%3===0)streetLights.push([q[0],q[1]-.19,q[2]]);
  }
  p=q;
 }
}
function planter(x,y,z,r){
 pillar(x,y,z,.72*r,r,1.42*r,'#b4603f',12);
 pillar(x,y+r*1.24,z,r*1.07,r*1.07,r*.23,'#e28a5d',12);
 pillar(x,y+r*1.47,z,r*.95,r*.95,.015,'#463635');
 for(let i=0;i<19;i++){
  const a=i*2.39,c=Math.cos(a)*r,s=Math.sin(a)*r;
  const root=[x,y+1.48*r,z],tip=[x+c*(i%2?1.4:.75),root[1]+r*(.72+(i%6)*.32),z+s*1.28];
  const mid=[x+.55*c,root[1]+1.5*r,z+.55*s];
  const A=[mid[0]-s*.3,mid[1]-.12*r,mid[2]+c*.3],B=[mid[0]+s*.3,mid[1]-.12*r,mid[2]-c*.3];
  quad(root,A,tip,mid,i%2?'#638746':'#437344');quad(root,mid,tip,B,i%3?'#8daa4d':'#4c854a');
 }
}
function shopfront(id){
 const p=spots[id],d=interiors[id], x=p.x,w=d.ext,F=p.z-.43,depth=id==='hotel'?6.15:4.7,Z=F-depth*.5;
 const fish=id==='mira',bar=id==='bar',hotel=id==='hotel',grand=id==='market',H=hotel?8.8:grand?5.0:fish?5.9:bar?6.25:4.84;
 const trim=fish?paint:bar?'#984532':d.color,wall=fish?'#ffebbe':bar?'#eca476':grand?'#ebbc89':hotel?'#f4dbb5':'#e7cfaa';
 const b=(u,y,v,a,b,h,c,m=0)=>box(x+u,y,F+v,a,b,h,c,m);
 // Recessed glazing and jambs open onto shallow, furnished displays.
 b(0,0,-depth/2,w+.14,.21,depth+.2,'#ac9276',6);
 b(0,.19,-depth/2-.36,w,H-.19,depth-.72,wall,1);
 b(0,2.38,-.39,w,H-2.37,.78,wall,1);
 b(0,.19,-.66,w-.3,2.22,.07,'#4c3a2a',3);
 for(const side of [-1,1]){
  const X=side*(w*.5-.105),span=w/2-1.09,mid=side*(.8+span/2);
  b(X,.16,-.32,.22,H-.16,.72,wall,1);
  b(side*.731,.17,-.28,.134,2.26,.78,trim,3);
  b(mid,.16,-.295,span+.11,.55,.72,trim,3);
  for(let i=0;i<5;i++)b(mid,.195+i*.097,.071,span+.09,.009,.025,iron);
  b(mid,.715,-.12,span+.19,.091,.53,ivory);
  for(const yy of [.81,1.89,2.31])b(mid,yy,.045,span+.1,.061,.089,trim);
  for(const xx of [-.49,0,.49])b(mid+span*xx,.79,.05,.052,1.57,.097,trim);
  b(mid,.82,.001,span,1.51,.018,'#83bed1',8);
  b(mid,1.39,-.27,span,.058,.49,oak,3);
  for(let i=0;i<6;i++)for(let j=0;j<2;j++){
   const k=x+mid+span*(i-2.5)/6,yy=.83+.63*j,c=[ivory,'#bc7139','#568d7b','#f4bd50'][(i+j)%4];
   if(fish&&j===0){b(k-x,yy,-.24,.25,.12,.32,'#bc8446',3);continue}
   pillar(k,yy,F-.25,.075,.08,.23+i%3*.033,c,9);
   pillar(k,yy+.23+i%3*.033,F-.25,.08,.035,.075,c,9);
  }
  for(let i=0;i<8;i++)b(X,.24+i*.293,.06,.265,.279,.12,i%3?'#e1c49b':'#d6b68e',6);
  // Side wall has separate cornice, windows, shutters and a zinc downpipe.
  const sx=side*(w/2+.033);
  for(let i=0;i<3;i++){
   const k=-1.05-i*1.41;
   b(sx,.97,k,.076,1.22,.85,trim,3);b(sx+side*.053,1.06,k,.034,1.05,.72,'#335769',9);
   b(sx+side*.09,1.51,k,.045,.045,.81,ivory);b(sx+side*.085,.92,k,.19,.09,.99,ivory);
  }
  pillar(x+sx,.26,F+.14,.046,.048,H-.22,'#64706a',9);
  for(let y=.4;y<H;y+=1.13)b(sx,y,.12,.123,.039,.18,iron);
  post([x+sx,.3,F+.14],[x+sx,.17,F+.29],.094,'#61706c');
  if(side===1)for(const y of [2.4,3.37,H-.22])b(0,y,-depth/2,w+.24,.12,depth+.44,ivory,1);
 }
 b(0,.16,-.12,1.38,2.24,.10,trim,3);
 for(let i=-1;i<=1;i++)b(.394*i,.96,-.06,.358,1.21,.04,'#305466',9);
 b(0,.89,-.04,1.33,.06,.09,ivory);b(.48,.82,.016,.045,.37,.09,'#f1bd62',10);
 b(0,.015,.42,1.98,.082,.97,'#c7ae8b',6);b(0,.095,.23,1.78,.09,.72,'#e0cba6',6);
 b(0,2.525,.08,w-.35,.755,.22,iron);b(0,2.585,.205,w-.48,.626,.045,trim,3);
 for(const y of [2.57,3.204])b(0,y,.251,w-.44,.027,.049,'#f4cc82',10);
 decals.push({x,y:2.899,z:F+.284,w:w-.68,h:.56,id,label:d.sign,sub:d.sub});
 // Curved striped awning with rounded valance scallops and folding stays.
 const N=Math.ceil(w*3)|1,S=(w-.08)/N;
 for(let i=0;i<N;i++){
  const u=x-w/2+.04+i*S,clr=i%2?ivory:fish?rouge:trim;
  const profile=[[.04,2.55],[.42,2.545],[.81,2.48],[1.14,2.34],[1.22,2.21]];
  for(let k=1;k<profile.length;k++){
   let [a,b]=profile[k-1],[c,d]=profile[k];
   quad([u,b,F+a],[u,d,F+c],[u+S,d,F+c],[u+S,b,F+a],clr);
  }
  for(let j=0;j<6;j++){
   const pt=q=>[u+q*S/6,2.175-.092*Math.sin(q*Math.PI/6),F+1.22];
   quad([pt(j)[0],2.22,F+1.22],pt(j),pt(j+1),[pt(j+1)[0],2.22,F+1.22],clr);
  }
 }
 for(const s of [-1,1]){
  const a=x+s*(w/2-.12);post([a,1.78,F+.16],[a,2.22,F+1.22],.032,iron);
  planter(x+s*(w/2-.43),.03,F+.63,.264);
  barrier(x+s*(w/2-.43),F+.63,.52,.52);
 }
 // Upper storeys, open shutters, tiled roof and balcony.
 const floors=hotel?2:1,step=(H-3.54)/floors;
 for(let j=0;j<floors;j++){
  const y=3.55+j*step,nn=hotel?4:grand?3:2,h=Math.min(1.48,step-.4);
  for(let i=0;i<nn;i++){
   const u=w*((i+.5)/nn-.5);
   b(u,y,.06,.96,h,.092,ivory);
   b(u,y+.082,.12,.82,h-.16,.051,'#305467',9);
   for(const a of [-1,1]){
    b(u+a*.61,y+.04,.12,.281,h-.055,.135,trim,3);
    for(let k=0;k<8;k++)b(u+a*.61,y+.08+k*(h-.15)/8,.193,.24,.033,.031,iron);
   }
   b(u,y+.04,.166,.035,h-.05,.055,ivory);b(u,y+h*.54,.167,.88,.041,.045,ivory);
   b(u,y-.02,.13,1.07,.108,.39,ivory);
   if(fish||hotel||bar){
    b(u,y-.05,.44,1.72,.1,1,oak,3);
    for(const dy of [.13,.64])b(u,y+dy,.94,1.69,.041,.058,iron);
    for(let k=-6;k<=6;k++)b(u+k*.134,y,.94,.022,.66,.022,iron);
    for(const a of [-1,1])b(u+a*.81,y+.62,.51,.04,.055,.87,iron);
    b(u,y+.33,1.01,1.15,.22,.21,'#ad5939',3);
    for(let k=0;k<15;k++){
     const px=x+u+(k-7)*.078;pillar(px,y+.54,F+1.02,.049,.10,.08+.039*(k%3),'#567e3a',5);
     pillar(px,y+.62+.039*(k%3),F+1.03,.054,.04,.058,k%3?'#f76b55':'#f3bb64',5);
    }
   }
  }
 }
 roof(x,H,Z,w+.52,depth+.65,1.12,'#b75835');
 for(const s of [-1,1]){
  post([x,H+1.13,F+.34],[x+s*(w*.5+.29),H,F+.34],.16,trim);
  for(let k=0;k<13;k++){
   const q=k/13;
   b(s*q*(w*.5+.26),H+1.12*(1-q),-depth/2,.095,.061,depth+.72,'#d67549');
  }
 }
 b(-w*.26,H+.19,-2.62,.45,1.51,.49,'#cc9371',6);b(-w*.26,H+1.67,-2.62,.55,.14,.59,iron);
 barrier(x,Z,w,depth,.23);
}
function displayFish(x,y,z,angle,size){
 if(high){catchTray.push({room:buildingRoom,x,y,z,angle,size});return}
 const p=(u,v,a)=>[x+(Math.cos(angle)*u+Math.sin(angle)*a)*size,y+v,z+(Math.cos(angle)*a-Math.sin(angle)*u)*size];
 for(const s of [-1,1]){
  tri(p(-.27,0,0),p(0,.035,0),p(-.05,0,.082*s),'#669ba2');
  tri(p(-.05,0,.082*s),p(0,.035,0),p(.21,0,0),'#608692');
 }
 tri(p(.16,.008,0),p(.27,.015,-.06),p(.27,.015,.06),'#44717f');
}
let buildingRoom;
function fishHall(id,hit,W,D,H,front){
 const fish=id==='mira';
 // Cold store separated by a tiled partition with an open left-hand passage.
 if(fish){
  box(.84,0,-D+1.03,4.75,H,.12,'#6c9c97',11);hit(.84,-D+1.03,4.75,.12);
  box(-2.99,0,-D+1.03,.42,H,.12,ivory);hit(-2.99,-D+1.03,.42,.12);
  box(-2.16,2.24,-D+1.03,1.32,H-2.24,.12,paint);
  for(const x of [-2.78,-1.54])box(x,0,-D+1.04,.07,2.24,.13,iron);
  for(let i=0;i<5;i++)crate(i*.65-.72,0,-D+.39,.62);
  for(let i=0;i<3;i++)crate(i*.65-.72,.414,-D+.39,.61);
  decals.push({room:id,x:-2.15,y:2.46,z:-D+1.13,w:1.04,h:.24,label:'ЛЁД  /  02'});
 }else{
  for(const s of [-1,1])for(let i=0;i<4;i++){crate(s*2.48,0,-3.96+i*.78,.91);hit(s*2.48,-3.96+i*.78,.94,.7)}
 }
 for(const s of [-1,1]){
  const x=s*(W-.53),z=fish?1.94:-2.85;
  // Upright fridge with seals, compressor vents, ice-blue door and racks.
  box(x,0,z,1.01,2.22,1.32,'#c1d9d4',10);hit(x,z,1.01,1.32);
  box(x-s*.51,.19,z,.046,1.88,1.22,iron);
  box(x-s*.55,.26,z,.035,1.71,1.12,'#75b8bd',8);
  for(let i=0;i<5;i++){
   box(x-s*.53,.39+i*.325,z,.04,.033,1.08,ivory);
   box(x-s*.534,.42+i*.325,z,.04,.154,.83,i%2?'#82beb4':'#dbc090');
  }
  box(x-s*.61,.77,z+.41,.058,.57,.047,iron);
  for(let i=0;i<12;i++)box(x-s*.515,2.09,z-.5+i*.09,.03,.095,.028,iron);
  const a=s*(W-.73),start=fish?-.47:1.08;
  box(a,.02,start,1.33,.78,2.9,paint,11);hit(a,start,1.33,2.9);
  box(a,.8,start,1.38,.08,2.97,'#a1c7ce',10);
  for(let j=-1;j<=1;j++){
   const b=start+j*.945;
   box(a,.89,b,1.22,.07,.87,'#e8ffff');
   for(let i=0;i<32;i++)box(a+Math.sin(i*2.19)*.51,.949,b+Math.sin(i*5.91)*.36,.083,.01+i%4*.007,.072,i%2?'#acd5e9':'#f5fcff',0,i*.8);
   for(let k=-1;k<=1;k++)for(let l of [-1,1])displayFish(a+l*.277,.998,b+k*.225,k*.19+j*.16,.88);
   box(a,.91,b+.435,1.28,.097,.027,ivory,10);
  }
 }
}
function fittings(id,hit,W,D,H,front){
 const d=interiors[id],hotel=id==='hotel',bar=id==='bar';
 if(id==='mira'||id==='market'){
  // Counter scale, weighing pan, buttons, receipt slot and tiled kickboard
  box(0,.06,front+.302,2.12,.73,.067,paint,11);
  box(.59,.95,front,.55,.145,.38,'#9bafaa',10);
  pillar(.59,1.095,front,.091,.1,.049,iron,10);pillar(.59,1.14,front,.172,.252,.069,'#b6cdca',16);
  box(.54,.984,front+.2,.24,.068,.018,'#1d4e4e');
  for(let i=0;i<3;i++)box(.719+i*.045,.995,front+.2,.026,.033,.03,i?ivory:rouge);
  box(-.59,1.0,front,.59,.041,.46,oak,3);displayFish(-.57,1.08,front,.31,.89);
  const bz=id==='mira'?-D+1.14:-D+.13;
  box(.18,1.83,bz,2.32,.62,.063,iron);
  decals.push({room:id,x:.18,y:2.13,z:bz+.043,w:2.14,h:.45,label:id==='mira'?'УТРЕННИЙ УЛОВ':'ПРИЁМКА',sub:id==='mira'?'САРДИНА   /   ТРЕСКА   /   ТУНЕЦ':'РЫБНЫЙ РЫНОК'});
 }
 if(hotel){
  for(let i=-4;i<=4;i++)for(let j=0;j<3;j++){
   box(i*.29,1.26+j*.26,-D+.12,.28,.25,.21,oak,3);pillar(i*.29,1.31+j*.26,-D+.25,.022,.02,.111,'#fac570',6);
  }
  pillar(-.61,.94,front,.12,.042,.118,'#e5a749',16);
 }
 if(bar){
  for(let i=-5;i<=5;i++)for(let j=0;j<3;j++){
   const y=1.1+j*.41;
   if(i===0)box(0,y,-D+.29,3.33,.063,.49,oak,3);
   pillar(i*.29,y+.068,-D+.29,.076,.056,.21,[paint,rouge,'#ac8134'][Math.abs(i+j)%3]);
   pillar(i*.29,y+.28,-D+.29,.032,.029,.094,iron);
  }
 }
 if(id==='shop'||id==='aya')for(let i=0;i<6;i++){
  const x=(i-2.5)*.49;
  box(x,1.1,-D+.17,.436,.63,.096,oak,3);box(x,1.15,-D+.23,.351,.54,.033,i%2?paint:'#d59045');
  pillar(x,1.15,-D+.26,.12,.012,.42,ivory);
 }
 if(id==='boats')for(let i=0;i<4;i++)boatRing(-W+.18,1.42,-2.62+i*1.23,.42,.42,rouge);
 for(const s of [-1,1]){
  let x=s*(hotel?1.38:.97);
  pillar(x,2.38,front,.015,.015,H-2.39,iron,6);pillar(x,2.27,front,.213,.063,.17,bar?'#b16b3f':iron,14);
  pillar(x,2.247,front,.156,.156,.03,'#ffeaba',14);
 }
}
const deck=-.39,shipX=-13.6,shipZ=3.45;
function launch(){
 const X=shipX,Z=shipZ;
 // Planked landing and sloped gangway with a deliberately open starboard rail.
 box(-7.65,-.22,5.6,5.1,.18,2.73,oak,3);
 for(let i=0;i<24;i++)box(-5.3-i*.208,-.061,5.6,.201,.102,2.72,i%3?'#c79360':'#af7949',3);
 for(let s of [-1,1]){
  const z=5.6+s*1.28;
  for(let i=0;i<4;i++){
   const x=-5.49-1.5*i;pillar(x,-1.7,z,.14,.123,2.38,'#76513e',10);pillar(x,.64,z,.14,.139,.064,iron,10);
   if(i<3)arcWire([x,.56,z],[x-1.5,.56,z],.17,6);
  }
  for(const h of [0,.82])post([-10,.04+h,5.6+s*.59],[-12.32,deck+h,5.6+s*.59],.061,ivory);
  for(let i=0;i<=3;i++)pillar(-10-i*.76,.04-.143*i,5.6+s*.59,.028,.028,.82,iron);
 }
 for(let j=0;j<16;j++)box(-10.07-.145*j,-.046-.0268*j,5.6,.148,.079,1.14,j%4?oak:'#edb446',3);
 // Swept stem, hard chine, waterline stripe and cambered foredeck.
 const sections=[[-4.34,.04,.42],[-3.72,.79,.27],[-2.63,1.28,.13],[-1.32,1.54,.06],[.35,1.62,0],[2.12,1.54,0],[3.32,1.32,0]];
 for(const s of [-1,1]){
  const crossSection=([z,w,r])=>[[.45,-1.8],[.87,-1.24],[.94,-1.11],[.96,-1.03],[1,deck+r],[1,deck+r+.075],[.935,deck+r+.075],[.935,deck]].map(([k,y])=>[X+w*s*k,y,Z+z]);
  const ribs=sections.map(crossSection);
  for(let j=1;j<ribs.length;j++){
   const a=ribs[j-1],b=ribs[j];
   for(let k=0;k<7;k++)quad(a[k],b[k],b[k+1],a[k+1],[iron,rouge,ivory,paint,oak,oak,ivory][k]);
   quad([X,deck,a[7][2]],a[7],b[7],[X,deck,b[7][2]],'#c6925c',3);
   if(j<5||s===-1){
    const R=[a[5],b[5]];
    railRun(R,.52,'#d7e3df');railRun(R,.24,'#d7e3df');
   }
  }
  for(let i=0;i<3;i++){
   const x=X+s*(1.59-i*.065),z=Z+.24-i*1.05;
   boatRing(x,deck-.24,z,.258,.258,'#222e34');
   post([x,deck-.13,z],[x,deck+.32,z+.19],.027,ivory);
  }
 }
 box(X,-1.51,Z+3.32,2.66,1.21,.08,paint);boatBench(X,deck+.29,Z+2.99,1.96,.41,0);
 const b=(u,y,v,w,h,d,c,m=0)=>box(X+u,y+deck,Z+v,w,h,d,c,m);
 // Walk-in wheelhouse, windows, binnacle, compass, throttle, VHF and chart.
 b(0,0,-1.28,2.23,.89,.16,ivory);b(0,.84,-1.07,2.25,.13,.62,oak,3);
 for(let s of [-1,1]){
  b(s*1.12,0,-.16,.11,.84,2.34,ivory);b(s*1.12,.84,-.16,.14,.089,2.34,oak,3);
  for(const v of [-1.28,-.16,1.02])b(s*1.12,.92,v,.079,1.19,.079,ivory);
  b(s*.868,0,1.02,.58,2,.105,ivory);
  b(s*.56,.978,-1.27,1.037,1.04,.031,'#96cada',8);
  b(s*1.12,.924,-.17,.026,1.09,2.21,'#96cada',8);
  b(s*.57,0,1.076,.051,2,.06,oak,3);
 }
 b(0,.95,-1.27,.06,1.1,.07,ivory);b(0,2.01,-.19,2.58,.131,2.93,ivory);
 b(0,2.14,-.2,2.38,.053,2.74,paint);
 pillar(X,deck+2.18,Z-.54,.045,.03,1.69,iron);b(0,3.38,-.54,1.41,.054,.084,iron);
 b(-.61,3.44,-.54,.12,.1,.11,rouge);b(.61,3.44,-.54,.12,.1,.11,'#4ca66b');
 b(-.366,.969,-.94,.5,.31,.16,iron);b(-.366,1.01,-.85,.414,.216,.031,'#4db8b5',9);
 for(let i=0;i<7;i++)b(-.536+i*.054,1.032,-.83,.022,.03+.09*Math.sin(i*.68)**2,.01,ivory);
 b(.74,.97,-1,.49,.021,.371,ivory);b(.74,.992,-1,.31,.009,.16,'#88bdba');
 pillar(X+.068,deck+.974,Z-1.08,.087,.07,.092,iron);
 pillar(X+.068,deck+1.066,Z-1.08,.07,.045,.039,'#bbe2cf');
 for(let i=0;i<18;i++){
  const pt=(j,r)=>[X+.22+r*Math.cos(j*Math.PI/9),deck+1.075+r*Math.sin(j*Math.PI/9),Z-.634];
  post(pt(i,.241),pt(i+1,.241),.03,oak);
  if(i%3===0)post(pt(i,0),pt(i,.281),.022,iron);
 }
 post([X+.71,deck+.95,Z-.82],[X+.71,deck+1.21,Z-.73],.026,iron);b(.71,1.19,-.73,.088,.071,.061,rouge);
 boatRing(X+1.199,deck+.64,Z+.07,.344,.344,rouge);
 decals.push({x:X,y:deck+2.03,z:Z+1.282,w:1.04,h:.132,label:'ЛАСТОЧКА',dark:true});
}
function harbourWalk(a,b){
 if(a>=-10.04)return b>4.57&&b<6.63||a>=-9.31&&b>16.78&&b<19.22||a>=-9.46&&b>-17.08&&b<-14.92||a>=-10.04&&b>-35.7&&b<-32.8;
 if(a>=-12.47)return Math.abs(b-5.6)<.43;
 const u=Math.abs(a-shipX),v=b-shipZ;
 return v>=-.54&&v<=2.59&&(v<.76?u<.879:v<1.32?u<.386:u<1.265);
}
function surfaceY(a,b){
 if(room)return 0;
 if(a<-5.1&&b>2&&b<7)return .04-.43*clamp((-a-10)/2.32,0,1);
 for(const p of Object.values(spots)){
  let t=b-p.z;
  if(Math.abs(a-p.x)<.96&&t>-.25&&t<.51)return t<.16?.184:.097;
 }
 return .031;
}
function waterfront(){
 launch();
 // Pier bollards, line coils, a hand trolley, mooring hardware.
 for(const z of [-46,-37,-25,-13,-6,2.86,8.48,14,21]){
  pillar(-5.31,.042,z,.17,.13,.37,iron);
  box(-5.31,.397,z,.31,.092,.59,iron);
 }
 for(let s of [-1,1]){
  arcWire([-5.3,.44,5.6+s*2.7],[-12.12,.15,5.6+s*1.07],.8,14);
  if(s===1)for(let i=0;i<6;i++)box(-7.5+i*.4,-.085,-16,.38,.096,2.89,oak,3);
 }
 for(const z of [3.56,7.77,10.45,-5.7,-23]){
  for(let i=0;i<4;i++){
   const a=4.2+i*.71;
   box(a,.021,z,.53,.031,.081,'#e2cb94');
  }
 }
 for(const z of [4.1,-4,-12.1,-24.3,9.3]){
  const l=z>0?-4.94:-.22;
  for(const a of [l,4.59]){
   pillar(a,.02,z,.053,.04,4.79,iron,7);barrier(a,z,.12,.12);
   pillar(a,4.79,z,.085,.011,.13,'#c28f50');
  }
  arcWire([l,4.74,z],[4.59,4.74,z],.81,14,true);
 }
 // Cafe tables, sloped fabric parasols, chairs, boards.
 for(const [x,z] of [[6.51,4.96],[9.55,5.3],[6.79,8.26]]){
  pillar(x,0,z,.075,.062,.77,iron);pillar(x,.749,z,.62,.62,.061,oak,16);
  pillar(x,.804,z,.026,.026,1.61,iron);
  for(let j=0;j<16;j++){
   const pt=i=>[x+1.34*Math.cos(i*Math.PI/8),2.153,z+1.34*Math.sin(i*Math.PI/8)];
   tri([x,2.65,z],pt(j+1),pt(j),j%4<2?ivory:rouge);
  }
  for(const i of [-1,1]){
   const u=x+i*.859;box(u,.44,z,.45,.06,.441,oak,3);
   for(const s of [-1,1])for(const k of [-1,1])box(u+.19*s,.022,z+.17*k,.034,i===s?.91:.44,.034,iron);
   box(u+.19*i,.76,z,.043,.15,.41,oak,3);
  }
  barrier(x,z,2.14,1.13);
 }
 // Broken foliage silhouettes, headlands and distant sailboats.
 for(let i=0;i<37;i++){
  const a=i*.19,r=73+17*Math.sin(i*12.23),px=r*Math.cos(a),pz=r*Math.sin(a)-15;
  pillar(px,-3,pz,16+i%4,2+i%4,5+Math.sin(i*1.8)*3+(i%6),'#679088',7);
  for(let n=0;n<5;n++)pillar(px+n-2,2,pz+4,.91,0,2+n%3,'#46705d',5);
 }
 for(let i=0;i<8;i++){
  const a=-31-i%4*6,b=31-i*11;box(a,-1.43,b,1.7,.58,4.93,ivory);
  pillar(a,-.88,b,.055,.039,6.51,ivory);
  tri([a,5.49,b],[a,-.27,b],[a+1,-.38,b+2.8],i%3?ivory:rouge);
  tri([a,4.56,b],[a-1,-.26,b-1.94],[a,-.38,b],ivory);
 }
}
function clipCamera(dest){
 const from=[x,1.52+floor,z],walls=room?roomMesh(room).bounds:blocks;
 const at=t=>from.map((v,i)=>mix(v,dest[i],t));
 for(let j=1;j<=36;j++){
  const [a,y,b]=at(j/36);
  const hits=walls.some(([l,r,n,s])=>a>=l&&a<=r&&b>=n&&b<=s&&(!room||y<1.17||r-l<1.36||s-n<.52&&r-l>3));
  if(hits||room&&(Math.abs(a)>interiors[room].w/2-.28||Math.abs(b)>interiors[room].d/2-.31||y>interiors[room].h-.16)||
   !room&&Math.abs(a-shipX)<1.32&&b>2&&b<4.64)return at(Math.max(0,(j-2)/36));
 }
 return dest;
}
function actor(path,rate,seed,shirt,female=false){
 return {x:path[0][0],z:path[0][1],path,i:1,rate,face:0,stay:0,seed,shirt,female,pose:{phase:0,amount:0,stride:1.04,run:0}};
}
const loader=actor([[-9.26,4.98,1.3],[-6.3,4.98],[-5.48,5.63],[-3.63,5.65,1.65],[-5.48,5.63],[-6.3,4.98]],.91,2,'#de7332');
loader.carry=true;
const buyer=actor([[1.25,3.43],[1.24,-1.34,4],[1.25,3.45,3]],.71,7,'#967aba',true);
const locals=[actor([[.84,16],[.88,-33,1],[1.38,-33],[1.38,16,2]],1.15,3,'#81634b',true),
 actor([[2.34,-19],[2.34,11,2],[2.59,11],[2.59,-19,1]],1.24,6,'#91bac6')];
const visitors=['hotel','bar','shop','market'].map((id,j)=>{
 const {x,z}=spots[id],k=1.42+j*.26;
 const a=actor([[-11.53,-34.88+j*.13],[k,-34.88+j*.13],[k,z+1.12],[x,z+1.12,4],[x,z+1.12,2],[k,z+1.12],[k,-34.88+j*.13]],1.18+j*.083,j+11,['#7badbb','#e99a7c','#db6390','#65a28b'][j],j%2===1);
 a.stay=j*2;return a;
});
function advanceActor(p,dt,t){
 const [a,b,delay]=p.path[p.i],dx=a-p.x,dz=b-p.z,d=Math.hypot(dx,dz),pose=p.pose;
 if(isMenu())dt=0;
 const step=p.stay>0?0:Math.min(d,p.rate*dt);
 p.stay-=dt;
 if(d>.007){
  if(p.stay<=0)p.face=turnAngle(p.face,Math.atan2(dx,-dz),1-Math.exp(-dt*9));
  p.x+=dx*step/d;p.z+=dz*step/d;
 }else if(p.stay<=0){
  p.stay=delay||0;p.i=(p.i+1)%p.path.length;

 }
 if(p===loader){
  const pickup=p.i===1,cycleTime=pickup?1.3:1.65;
  p.lifting=p.stay>0?Math.sin(Math.PI*clamp(p.stay/cycleTime,0,1)):0;
  p.carry=pickup?p.stay<cycleTime*.5:p.i===2||p.i===3||p.i===4&&p.stay>cycleTime*.5;
 }
 pose.phase=cycle(pose.phase+step/pose.stride);pose.amount=blendMotion(pose.amount,step>0?1:0,dt);
 human(p.x,p.z,p.face,p,t,pose);
}
function customer(t,dt){advanceActor(buyer,dt,t)}
function promenade(t,dt,cruise){
 advanceActor(loader,dt,t);
 if(loader.carry){
  const f=forward(loader.face),u=loader.x+f[0]*.388,v=loader.z+f[2]*.388;
  box(u,.861-loader.lifting*.45,v,.556,.277,.406,oak,3,-loader.face);box(u,1.112-loader.lifting*.45,v,.584,.069,.439,'#d7ad72',3,-loader.face);
 }else{
  crate(-3.23,.044,5.67,.56);
  if(loader.i===0||loader.i===1)crate(-9.64,.044,4.96,.56);
 }
 for(const p of locals)advanceActor(p,dt,t);
 if(cruise)for(const p of visitors)advanceActor(p,dt,t);
 // Two flapping gulls circle the boats at different heights.
 for(let i=0;i<2;i++){
  const a=t*.22+i*3,k=-10+5*Math.cos(a),v=6+Math.sin(a*2)+i,w=1+11*Math.sin(a);
  for(const s of [-1,1]){
   const wing=[k+s*.48,v+.13+.14*Math.sin(t*5+i),w];
   tri([k,v,w-.15],wing,[k,v,w+.15],ivory);
   tri(wing,[k+s*.76,v+.07+.28*Math.sin(t*5+i),w+.18],[k+s*.23,v+.04,w+.08],'#d7dede');
  }
 }
}
// The harbour blocks reuse the same basic street frontage, with local detailing.
function localDetail(){
 const leaf=(x,y,z,rx,ry,c,seed)=>{
  const rings=[];
  for(let j=0;j<=4;j++){
   const row=[];
   for(let i=0;i<8;i++){
    const a=i*Math.PI/4+j*.22,b=(j-2)*Math.PI/4,r=rx*Math.cos(b)*(1+Math.sin(seed+i*6.86+j*1.35)*.13);
    row.push([x+r*Math.cos(a),y+ry*Math.sin(b),z+r*Math.sin(a)]);
   }
   rings.push(row);
  }
  for(let j=1;j<5;j++)for(let i=0;i<8;i++){
   const n=(i+1)%8;quad(rings[j-1][i],rings[j][i],rings[j][n],rings[j-1][n],c);
  }
 };
 // Irregular crowns, twisted forks and deep shade at street level.
 for(const [x,z,r] of [[5.09,7.37,1],[9.32,3.04,.84],[-4.67,9.98,.83],[3.07,-17,.93],[3.52,-31,1.03]]){
  barrier(x,z,.63,.63);
  pillar(x,.021,z,.44,.49,.5,'#c38b63',12);
  pillar(x,.51,z,.49,.50,.042,ivory,12);
  pillar(x,.55,z,.431,.41,.026,'#60483a');
  pillar(x,.58,z,.13,.087,1.94,'#87674e',9);
  const c=['#619040','#869e3c','#497741','#61803b','#89a64c'];
  for(let i=0;i<7;i++){
   const a=i*2.39+z,b=Math.cos(a)*r,d=Math.sin(a)*r,base=2.49+.43*(i%3);
   post([x,1.79,z],[x+b*.88,base,z+d*.88],.066,'#705a43');
   leaf(x+b*.85,base+.24,z+d*.85,.76*r,.72,c[i%5],i);
   if(high){
    leaf(x+b*.59,base+.81,z+d*.59,.87*r,.69,c[(i+2)%5],i*.31);
    for(let n=0;n<3;n++)leaf(x+1.25*b+.27*Math.cos(n*2),base+.36,z+1.25*d+.33*Math.sin(n*2),.42*r,.36,c[(i+n)%5],z);
   }
  }
  leaf(x,3.72,z,.97*r,.92,'#90ad52',x);
 }
 // The fishmonger's carved sign and chalkboard.
 const X=spots.mira.x,F=spots.mira.z-.43;
 box(X,4.14,F+.158,.93,1.11,.07,iron,3);
 for(let i=0;i<16;i++){
  const p=j=>[X+.303*Math.cos(j*Math.PI/8),4.775+.132*Math.sin(j*Math.PI/8),F+.214];
  tri([X,4.775,F+.239],p(i),p(i+1),ivory);
 }
 tri([X+.18,4.775,F+.223],[X+.388,4.617,F+.223],[X+.388,4.933,F+.223],ivory);
 box(X-.179,4.771,F+.242,.057,.055,.021,iron);
 decals.push({x:X,y:4.39,z:F+.211,w:.62,h:.169,label:'№ 01'});
 const A=X+1.477,Z=F+.53;
 box(A,.18,Z,.625,.78,.062,iron);
 for(const side of [-1,1]){
  box(A+side*.326,.026,Z,.043,.98,.078,oak,3);
  post([A+side*.31,.91,Z],[A+side*.31,.021,Z-.436],.043,oak)
 }
 for(const y of [.14,.937])box(A,y,Z,.692,.049,.091,oak,3);
 decals.push({x:A,y:.708,z:Z+.038,w:.56,h:.14,label:'СЕГОДНЯ'});
 decals.push({x:A,y:.486,z:Z+.038,w:.52,h:.088,label:'САРДИНА'});
 decals.push({x:A,y:.353,z:Z+.038,w:.47,h:.08,label:'ТРЕСКА'});
 barrier(A,Z-.1,.57,.34,.12);
 // Bay-side fish market has a raised, open iron clerestory and trusses.
 const x=spots.market.x,z=spots.market.z-2.85;
 box(x,5.97,z,1.59,.77,4.87,'#518281',9);
 for(let i=-3;i<=3;i++)for(let s of [-1,1])box(x+s*.81,5.93,z+i*.75,.053,.87,.067,iron);
 roof(x,6.69,z,2.1,5.34,.59,iron);
 for(const s of [-1,1])post([x+s*2.78,4.91,z+2.86],[x+s*.91,6.28,z+2.86],.074,iron);
 // Hotel roof deck with a balustrade and striped sun shades.
 for(const s of [-1,1]){
  const hx=spots.hotel.x+s*1.72,hz=spots.hotel.z+.36;
  box(hx,6.04,hz,3.33,.16,1.69,ivory,1);
  for(let j=-5;j<=5;j++)box(hx+j*.314,6.19,hz+.76,.036,.86,.036,iron);
  box(hx,7.035,hz+.76,3.34,.061,.071,iron);
  planter(hx+.95,6.2,hz+.28,.34);
 }
 // Bollard rub marks and missing paint in the edge stripe.
 if(high)for(let i=0;i<91;i++){
  const p=i*.806-49.86;
  box(-5.057,.039,p,.062,.007,.33+.27*Math.sin(i),'#ede1ab');
  if(i%4===0)box(-5.735,-1.27,p,.056,.71,.24,'#61544a',3);
 }
}
