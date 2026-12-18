'use strict';
// Exercise the real world rules without opening any localStorage slot.
const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
const noop=()=>{};
const element={addEventListener:noop,getContext:()=>({}),dataset:{},querySelector:()=>({})};
const ctx={document:{getElementById:()=>element},URLSearchParams,location:{search:'?graphics=low'},console};
const source=read('world.js').replace('/* QUARTER */',read('quarter.js'));
const W=vm.runInNewContext(source.replace('return {init,interact,',`return {build,clipWalk,clipCamera,interiors,nearest,goInside,goOutside,roomMesh,roomEntrance,deskZ,
 getArea:()=>room,getLocation:()=>[x,z],setLocation:(a,b)=>{x=a;z=b},path:routeOnLand,
 bounds:blocks,surfaceY,pier,steps:()=>geo.length/30,init,interact,` )+'\nWorld',ctx);
W.build();
function checkPath(goal){
 const path=W.path(goal);
 assert(path.length,'Missing path to '+JSON.stringify(goal));
 for(const [x,z] of path)assert(W.clipWalk(x,z),'Path intersects a collider');
 for(let i=1;i<path.length;i++){
  const [a,b]=path[i-1],[x,z]=path[i];
  for(let n=1;n<5;n++)assert(W.clipWalk(a+(x-a)*n/5,b+(z-b)*n/5),'Blocked edge');
 }
}
assert.equal(Object.keys(W.spots).length,8);
for(const [id,p] of Object.entries(W.spots)){
 W.setLocation(-.19,9.11);checkPath(p);
 W.setLocation(p.x,p.z);
 assert.equal(W.nearest(),id);
 assert(!W.clipWalk(p.x,p.z-1));
 assert(W.clipCamera([p.x,1.67,p.z-3])[2]>=p.z-.35,'camera inside facade');
 const before=W.getLocation();
 W.interact();assert.equal(W.getArea(),id);assert.equal(W.nearest(),'leave');
 const d=W.interiors[id],q=W.deskZ(d)+1.85;
 checkPath({x:0,z:q});W.setLocation(0,q);assert.equal(W.nearest(),id);
 assert(!W.clipWalk(0,W.deskZ(d)+.97),'counter');
 if(id==='mira')checkPath({x:-2.2,z:-4.21});
 checkPath({x:0,z:W.roomEntrance()});W.setLocation(0,W.roomEntrance());
 W.interact();assert.equal(W.getArea(),null);assert.deepEqual(W.getLocation(),before);
}
for(let x=-2.2;x<=2;x+=.05)assert(W.clipWalk(x,2.66),'Obstruction between the shop and street');
W.setLocation(-.19,9.11);checkPath(W.pier);
W.setLocation(-13.55,3.54);checkPath(W.spots.market);
assert(W.clipWalk(-11.1,5.6)&&W.clipWalk(-13.6,4.49));
assert(!W.clipWalk(-11.1,4.4)&&!W.clipWalk(-13.6,2.4)&&!W.clipWalk(-14.83,4.49));
assert(W.surfaceY(-11.1,5.6)<0&&W.surfaceY(-11.1,5.6)>-.39);
assert(W.surfaceY(-2.3,2)>.15);
console.log('PASS: all eight doors, approach/exit, counters, stockroom, camera, pier, ramp, deck and sea bounds',W.steps(),'static triangles');
