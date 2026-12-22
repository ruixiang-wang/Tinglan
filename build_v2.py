"""Build offline web and Windows players with a local music index."""
import json, base64, sys, subprocess, zipfile, os
from pathlib import Path
from urllib.parse import unquote
from library import DEMO, LOCAL, IMAGES, local_tracks, read
p=Path(__file__).resolve().parent
os.chdir(p)
portable='--portable' in sys.argv
out=p/'dist'
out.mkdir(exist_ok=True)
def data(name,mime='image/jpeg'):return 'data:'+mime+';base64,'+base64.b64encode(Path(name).read_bytes()).decode('ascii')
LOCAL.mkdir(parents=True, exist_ok=True)
songs = [] if '--demo-only' in sys.argv else list(local_tracks())
print(f'内置 1 首，本地 {len(songs)} 首')
bundle = {
    'demoCover': data(DEMO/'harbor.jpg'),
    'demo': json.loads(read(DEMO/'track.json')),
    'mp3': data(DEMO/'めぐる季節.mp3', 'audio/mpeg'),
    'wave': json.loads(read(DEMO/'wave.json')),
    'lyrics': json.loads(read(DEMO/'lyrics.json')),
    'local': songs,
}
image_types = {'.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp', '.png':'image/png'}
if '--demo-only' not in sys.argv:
    bundle['demoExtras'] = {file.name:data(file, image_types[file.suffix.lower()])
                            for file in sorted(DEMO.iterdir())
                            if file.suffix.lower() in IMAGES and file.name.lower() != 'harbor.jpg'
                            and file.is_file() and not file.is_symlink()}
if portable:
    types = {'.mp3':'audio/mpeg', '.m4a':'audio/mp4', '.aac':'audio/aac',
             '.wav':'audio/wav', '.flac':'audio/flac', '.ogg':'audio/ogg',
             '.oga':'audio/ogg', '.opus':'audio/ogg', '.weba':'audio/webm',
             '.webm':'audio/webm', **image_types}
    embedded = {}
    for song in songs:
        for url in [song['path'], *song['coverPaths']]:
            if url and url not in embedded:
                file = LOCAL / unquote(url)
                embedded[url] = data(file, types[file.suffix.lower()])
    bundle['embedded'] = embedded
    print('便携版包含本地音频、封面和字幕，请仅在个人设备使用。')
scripts=['icons.js','lyrics.js','player.js','folders.js','studio.js']
template=read('index.html').replace('__CSS__',read('style.css')+'\n'+read('themes.css')).replace('__JS__','\n'.join(map(read,scripts)))
def render(target,assets):
    payload=json.dumps(assets,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
    target.write_text(template.replace('__DATA__',payload),encoding='utf8')

web=out/('Tinglan-Portable.html' if portable else 'Tinglan-V2.html')
render(web,bundle)
# The regular Windows application discovers private files only at runtime.
native=web
if not portable:
    native=out/'Tinglan-App.html'
    app={k:v for k,v in bundle.items() if k!='demoExtras'}
    app['local']=[]
    render(native,app)
if '--html' in sys.argv:sys.exit()
csc=Path(os.environ['WINDIR'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
exe=out/('Tinglan-Portable.exe' if portable else 'Tinglan.exe')
if not Path('Tinglan.ico').exists():
 from PIL import Image, ImageDraw
 im=Image.new('RGBA',(512,512))
 g=ImageDraw.Draw(im)
 g.rounded_rectangle((10,10,501,501),118,fill='#155ba3')
 for i,(a,b) in enumerate([(228,275),(179,310),(103,336),(155,404),(212,350),(151,305),(192,259)]):
  x=82+i*58
  g.rounded_rectangle((x-19,a,x+19,b),19,fill='#fff0c4' if i in [2,3,4] else '#ffffff')
 im.save('Tinglan.ico',sizes=[(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)])
cmd=[str(csc),'/nologo','/codepage:65001','/target:winexe','/platform:x64','/optimize+','/win32manifest:desktop.manifest','/win32icon:Tinglan.ico','/out:'+str(exe),'/resource:'+str(native)+',player.html']
for a in ['System.Windows.Forms','System.Drawing','System.Web.Extensions','System.Core','System']:cmd.append('/r:'+a+'.dll')
for name in ['Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll']:
 if not name.startswith('WebView2Loader'):cmd.append('/r:lib/'+name)
 cmd.append('/resource:lib/'+name+','+name)
cmd.append('/resource:lib/LICENSE.txt,LICENSE.txt')
subprocess.run(cmd+['Desktop.cs','MusicLibrary.cs'],check=True)
with zipfile.ZipFile(out/'Tinglan-V2-source.zip','w',zipfile.ZIP_DEFLATED) as z:
 for name in ['index.html','style.css','themes.css',*scripts,'Desktop.cs','MusicLibrary.cs','desktop.manifest','Tinglan.ico','prepare.py','build_v2.py','library.py','Tinglan.cmd','一键生成听澜.cmd','BuilderCore.cs','TinglanBuilder.cs','LyricsEditor.html','test_library.py','README.md','voice_guide.py','Windows说明.md','test-v2.cjs','test-editor.cjs','AI-AUDIO-SPEC.md','validate_media.py','.gitignore','.gitattributes']:
  if Path(name).exists():z.write(name,name)
 z.writestr('media/local/.gitkeep', b'')
 for name in ['harbor.jpg','track.json','めぐる季節.mp3','lyrics.json','wave.json','score.txt']:
  z.write(DEMO/name)
 for name in ['Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll','LICENSE.txt']:
  z.write(Path('lib')/name)
print(exe)
