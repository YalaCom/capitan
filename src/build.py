from pathlib import Path
import base64,json
root=Path(__file__).parent
html=(root/'ui.html').read_text()
assets={'tile':root/'assets/port-albedo.jpg','sky':root/'assets/port-sky.jpg'}
codes='const CapArt='+json.dumps({k:'data:image/jpeg;base64,'+base64.b64encode(p.read_bytes()).decode() for k,p in assets.items()})+';\n'
scripts=codes+'\n'.join((root/n).read_text() for n in ('economy.js','world.js','app.js'))
out=root/'dist'/'index.html';out.parent.mkdir(exist_ok=True)
out.write_text(html.replace('<!--GAME-->','<script>\n'+scripts+'\n</script>'))
