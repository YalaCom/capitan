from pathlib import Path
from sys import argv
root=Path(__file__).parent
html=(root/'ui.html').read_text()
scripts='\n'.join((root/n).read_text() for n in ('economy.js','world.js','app.js'))
out=root/'dist'/'index.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html.replace('<!--GAME-->','<script>\n'+scripts+'\n</script>'))
