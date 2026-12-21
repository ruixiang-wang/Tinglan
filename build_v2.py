"""Build offline web and Windows players with a local music index."""
import json, base64, sys, subprocess, zipfile, os
from pathlib import Path
from library import DEMO, LOCAL, local_tracks, read
p=Path(__file__).resolve().parent
os.chdir(p)
out=p/'dist'
out.mkdir(exist_ok=True)
def data(name,mime='image/jpeg'):return 'data:'+mime+';base64,'+base64.b64encode(Path(name).read_bytes()).decode('ascii')
LOCAL.mkdir(parents=True, exist_ok=True)
songs = [] if '--demo-only' in sys.argv else list(local_tracks())
print(f'内置 1 首，本地 {len(songs)} 首')
bundle = {
    'pics': [data('harbor.jpg'), data('oldcover.jpg')],
    'demo': json.loads(read(DEMO/'track.json')),
    'mp3': data(DEMO/'めぐる季節.mp3', 'audio/mpeg'),
    'wave': json.loads(read(DEMO/'wave.json')),
    'lyrics': json.loads(read(DEMO/'lyrics.json')),
    'local': songs,
}
scripts=['icons.js','lyrics.js','player.js','studio.js']
html=read('index.html').replace('__CSS__',read('style.css')+'\n'+read('themes.css')).replace('__JS__','\n'.join(map(read,scripts))).replace('__DATA__',json.dumps(bundle,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c'))
web=out/'Tinglan-V2.html'
web.write_text(html,encoding='utf8')
if '--html' in sys.argv:sys.exit()
csc=Path(os.environ['WINDIR'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
exe=out/'Tinglan.exe'
if not Path('Tinglan.ico').exists():
 from PIL import Image, ImageDraw
 im=Image.new('RGBA',(512,512))
 g=ImageDraw.Draw(im)
 g.rounded_rectangle((10,10,501,501),118,fill='#155ba3')
 for i,(a,b) in enumerate([(228,275),(179,310),(103,336),(155,404),(212,350),(151,305),(192,259)]):
  x=82+i*58
  g.rounded_rectangle((x-19,a,x+19,b),19,fill='#fff0c4' if i in [2,3,4] else '#ffffff')
 im.save('Tinglan.ico',sizes=[(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)])
cmd=[str(csc),'/nologo','/codepage:65001','/target:winexe','/platform:x64','/optimize+','/win32manifest:desktop.manifest','/win32icon:Tinglan.ico','/out:'+str(exe),'/resource:'+str(web)+',player.html']
for a in ['System.Windows.Forms','System.Drawing','System.Web.Extensions','System.Core','System']:cmd.append('/r:'+a+'.dll')
for name in ['Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll']:
 if not name.startswith('WebView2Loader'):cmd.append('/r:lib/'+name)
 cmd.append('/resource:lib/'+name+','+name)
cmd.append('/resource:lib/LICENSE.txt,LICENSE.txt')
subprocess.run(cmd+['Desktop.cs'],check=True)
with zipfile.ZipFile(out/'Tinglan-V2-source.zip','w',zipfile.ZIP_DEFLATED) as z:
 for name in ['index.html','style.css','themes.css',*scripts,'Desktop.cs','desktop.manifest','Tinglan.ico','prepare.py','build_v2.py','library.py','Tinglan.cmd','test_library.py','harbor.jpg','oldcover.jpg','README.md','voice_guide.py','Windows说明.md','test-v2.cjs','AI-AUDIO-SPEC.md','validate_media.py','.gitignore','.gitattributes']:
  if Path(name).exists():z.write(name,name)
 z.writestr('media/local/.gitkeep', b'')
 for name in ['track.json','めぐる季節.mp3','lyrics.json','wave.json','score.txt']:
  z.write(DEMO/name)
 for name in ['Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll','LICENSE.txt']:
  z.write(Path('lib')/name)
print(exe)
