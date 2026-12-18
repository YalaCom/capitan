const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const source=fs.readFileSync(__dirname+'/world.js','utf8');
for(const mode of ['default','gpu-missing','gpu-black','gpu-crash']){
 let host, raf=[], readCount=0, ctxCount=0, painted=0;
 const fn=()=>{};
 function makeCPU(){const blank=(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)});
  return new Proxy({createImageData:blank,getImageData:(_x,_y,w,h)=>blank(w,h),createLinearGradient:()=>({addColorStop:fn}),putImageData:()=>painted++},{get:(t,k)=>t[k]??fn});
 }
 const gl=new Proxy({
  createShader:()=>{if(mode==='gpu-crash')throw Error('mock shader init failure');return {}},
  getShaderPrecisionFormat:()=>({precision:23}),getShaderParameter:()=>true,getProgramParameter:()=>true,
  getUniformLocation:()=>0,getAttribLocation:()=>0,getError:()=>0,NO_ERROR:0,
  readPixels:(_x,_y,_w,_h,_fmt,_type,out)=>{readCount++;out.fill(0)}
 },{get:(t,k)=>t[k]??fn});
 function canvas(id='world',root=false,available=root){
  const n={id,width:128,height:120,clientWidth:320,clientHeight:240,dataset:{},hidden:false,style:{},textContent:'',
   getContext(kind){if(kind==='webgl'){ctxCount++;return available&&mode!=='gpu-missing'?gl:null}return makeCPU()},
   cloneNode(){return canvas(id,true,false)},replaceWith(el){host=el},addEventListener:fn,querySelector(){return {textContent:''}}
  };return n;
 }
 host=canvas('world',true);
 const els={prompt:canvas('prompt'),marker:canvas('marker'),gps:canvas('gps'),radar:canvas('radar'),'render-warning':canvas('render-warning')};
 const document={getElementById:key=>key==='world'?host:els[key],createElement:()=>canvas(),querySelectorAll:()=>[]};
 const context={document,window:{addEventListener:fn},location:{search:mode==='default'?'':'?graphics=webgl'},URLSearchParams,devicePixelRatio:1,
  Game:{cruise:()=>false},CapArt:{tile:'mock',sky:'mock'},Image:function(){},ResizeObserver:function(){this.observe=fn;this.disconnect=fn},
  requestAnimationFrame:f=>raf.push(f),performance:{now:()=>1},setTimeout:fn,console:{warn:fn,error:fn}};
 const world=vm.runInNewContext(source+'\nWorld',context);
 world.init(()=>({owned:{}}),fn,()=>false);
 for(let i=0;i<3;i++){const f=raf.shift();if(f)f(50+i*50)}
 assert.equal(host.dataset.renderer,'software-3d',mode);
 assert.equal(host.dataset.frame,'ready',mode);
 assert(painted>0,mode);
 if(mode==='default')assert.equal(ctxCount,0);
 if(mode==='gpu-black')assert.equal(readCount,1);
 console.log('PASS:',mode,'rendered a frame in compatible 3D');
}
