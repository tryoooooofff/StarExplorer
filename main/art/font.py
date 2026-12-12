"""Generate the preloadable UI subset. Fontsource continues to cover other pilot names."""
import pathlib,subprocess,urllib.request,shutil
P=pathlib.Path
if not P('/tmp/SC.ttf').exists():
    urllib.request.urlretrieve('https://raw.githubusercontent.com/google/fonts/main/ofl/notosanssc/NotoSansSC%5Bwght%5D.ttf','/tmp/SC.ttf')
alltext=''.join(p.read_text() for p in P('src').rglob('*') if p.suffix in ('.ts','.tsx','.css'))
glyphs=''.join(sorted(set(c for c in alltext if ord(c)>127)))
subprocess.run(['pyftsubset','/tmp/SC.ttf','--text='+glyphs,'--flavor=woff2','--layout-features=*','--output-file=public/space/ui.woff2'],check=True)
shutil.copy('node_modules/@fontsource-variable/noto-sans-sc/LICENSE','public/space/OFL-SC.txt')
shutil.copy('node_modules/@fontsource/chakra-petch/LICENSE','public/space/OFL-Chakra.txt')
print(len(glyphs),'UI characters')
