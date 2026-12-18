"""Offline build. No npm install or network requests at launch."""
from pathlib import Path
import base64,json,re
root=Path(__file__).resolve().parent
def read(n):return (root/n).read_text(encoding='utf-8')
def bundle(n):
    js=read('vendor/'+n+'.js')
    js=js.replace('export function ', 'function ').replace('import {','const {').replace("} from 'three';",'} = THREE;').replace("} from '../utils/BufferGeometryUtils.js';",'} = THREE;')
    return '(()=>{'+re.sub(r'export ({[^}]+});',r'Object.assign(THREE,\1);',js)+'})();'
def b64(n):return base64.b64encode((root/'assets'/n).read_bytes()).decode()
assets={k:'data:image/jpeg;base64,'+b64(n) for k,n in [('tile','port-albedo.jpg'),('sky','port-sky.jpg')]}
assets['models']=b64('quay.glb')
vendor='/*'+read('vendor/LICENSE-three.txt')+'*/\n'+read('vendor/three.min.js')+';\n'+bundle('BufferGeometryUtils')+bundle('GLTFLoader')
world=read('world.js').replace('/* QUARTER */',read('quarter.js'))
code='const CapArt='+json.dumps(assets)+';\n'+'\n'.join([read('economy.js'),read('harbor.js'),world,read('app.js')])
html=read('ui.html').replace('<!--GAME-->','<script>'+vendor.replace('</script','<\\/script')+'</script><script>\n'+code+'\n</script>')
out=root/'dist'/'index.html';out.parent.mkdir(exist_ok=True)
for p in [out,root.parent/'index.html']:p.write_text(html,encoding='utf-8')
print('Built',out,len(html.encode()),'bytes')
