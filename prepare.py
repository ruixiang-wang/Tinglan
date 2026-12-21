"""Trim an audio file and align optional Japanese score. Python 3.10+, FFmpeg."""
import argparse, json, subprocess, tempfile, shutil, math
from pathlib import Path
from array import array
from sys import byteorder

def readscore(file, start, duration):
    lines=[]
    source=file.read_text(encoding='utf-8-sig').splitlines()
    if '# timebase=trimmed' in source:
        start=0
    for no,raw in enumerate(source,1):
        if not raw.strip() or raw.startswith('#'): continue
        text,k,t,zh=raw.split('|')
        chars=[ch for ch in text if not ch.isspace()]
        times=[int(x)*10-start for x in t.split()]
        if len(chars)!=len(k.split()) or len(times)!=sum(len(s) for s in k.split())+1:
            raise ValueError(f'第 {no} 行字数、读音组或时间点数不匹配')
        if not (0<=times[0]<times[-1]<=duration and all(a<b for a,b in zip(times,times[1:])) and (not lines or times[0]>=lines[-1]["end"])):
            raise ValueError(f'第 {no} 行时间重叠、逆序或超出裁剪区间')
        idx=0
        words=[]
        for ch,reading in zip(chars,k.split()):
            notes=[dict(text=c,start=times[idx+i],end=times[idx+i+1]) for i,c in enumerate(reading)]
            words.append(dict(text=ch,start=notes[0]['start'],end=notes[-1]['end'],kana=notes))
            idx+=len(reading)
        lines.append(dict(text=text,zh=zh,start=times[0],end=times[-1],words=words))
    return lines

def export(lines,folder):
    (folder/'lyrics.json').write_text(json.dumps(dict(unit='ms',lines=lines),ensure_ascii=False,indent=2),encoding='utf8')
    print(len(lines),'lines',sum(len(l['words']) for l in lines),'characters',sum(len(c['kana']) for l in lines for c in l['words']),'kana')

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('audio',type=Path,nargs='?')
    p.add_argument('--lyrics-only',action='store_true',help='Use timestamps from the finished MP3, never re-encode audio')
    p.add_argument('--cover',type=Path,help='Copy the original picture to the track folder')
    p.add_argument('--ffmpeg',default='ffmpeg')
    p.add_argument('--start',type=float)
    p.add_argument('--end',type=float)
    p.add_argument('--out',type=Path,default=Path('result'))
    p.add_argument('--score',type=Path)
    p.add_argument('--title', help='Song title and output MP3 basename (default: input stem)')
    p.add_argument('--artist', default='')
    p.add_argument('--album', default='')
    p.add_argument('--gain-db', type=float, default=0, help='Optional fixed gain in dB')
    a=p.parse_args()
    if a.lyrics_only:
        if not a.score or a.audio or a.start is not None or a.end is not None or a.cover:
            p.error('请使用 --lyrics-only --score 成品母稿 --out 已裁剪目录，无需再传音频、图片或起止秒数')
        folder=a.out
        if len(list(folder.glob('*.mp3')))!=1 or not (folder/'wave.json').is_file():
            p.error('请先完成音频裁剪和波形导出')
        if (folder/'lyrics.json').exists() or (folder/'score.txt').exists():
            p.error('请先备份并移出旧的 lyrics.json 和 score.txt，脚本不会覆盖已有文件')
        meta=json.loads((folder/'track.json').read_text(encoding='utf-8-sig'))
        lines=readscore(a.score,0,round(meta['duration']*1000))
        if not lines:
            p.error('母稿中没有字幕')
        source=a.score.read_text(encoding='utf-8-sig')
        if '# timebase=trimmed' not in source.splitlines():
            source='# timebase=trimmed\n'+source
        (folder/'score.txt').write_text(source,encoding='utf8')
        export(lines,folder)
        return
    if not a.audio:
        p.error('缺少音频文件')
    if a.cover and (not a.cover.is_file() or a.cover.suffix.lower() not in ('.jpg','.jpeg','.png','.webp')):
        p.error('封面应为 JPG、PNG 或 WebP 文件')
    title=a.title or a.audio.stem
    if not title.strip() or any(c in title for c in '/\\') or not math.isfinite(a.gain_db):
        p.error('请检查曲名和增益')
    filename=title+'.mp3'
    def run(*args):
        return subprocess.check_output([a.ffmpeg,'-nostdin','-v','error',*args])
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/'samples.raw'
        run('-i',a.audio,'-vn','-ac','2','-ar','44100','-f','f32le',path)
        data=array('f',path.read_bytes())
        if byteorder!='little':data.byteswap()
        duration=len(data)/88200
        def db(v):
            return 10*math.log10(sum(x*x for x in v)/max(1,len(v))+1e-14)
        print(f'Duration {duration:.6f} s; RMS in dBFS per 100 ms')
        for i in sorted(set(range(0,min(30,math.ceil(duration*10))))|set(range(max(0,math.ceil(duration*10)-30),math.ceil(duration*10)))):
            print(f'{i/10:7.1f} {db(data[i*8820:(i+1)*8820]):6.1f}')
        if a.start is None or a.end is None: return
        start,end=round(a.start*1000),round(a.end*1000)
        if not 0<=start<end<=duration*1000+0.1:raise ValueError('裁剪范围超出音频')
        length=end-start
        lines=readscore(a.score,start,length) if a.score else []
        folder=a.out
        folder.mkdir(exist_ok=True,parents=True)
        names=[filename,'track.json','score.txt','wave.json','lyrics.json']
        if a.cover:
            art='cover'+a.cover.suffix.lower()
            names.append(art)
        if any((folder/n).exists() for n in names):raise FileExistsError('请换一个输出目录，以保留已有成品')
        l,r=round(start*44.1),round(end*44.1)
        filt=f'atrim=start_sample={l}:end_sample={r},asetpts=PTS-STARTPTS,afade=t=in:ns=220,afade=t=out:ss={max(0,r-l-2646)}:ns=2646'
        if a.gain_db:
            filt+=f',volume={a.gain_db}dB'
        tags=['-metadata','title='+title]
        for key,value in [('artist',a.artist),('album',a.album)]:
            if value:tags.extend(['-metadata',key+'='+value])
        target=Path(tmp)/filename
        run('-f','f32le','-ar','44100','-ac','2','-i',path,'-i',a.audio,'-map','0:a','-map_metadata','1',*tags,'-af',filt,'-c:a','libmp3lame','-b:a','320k','-write_xing','1',target)
        check=run('-i',target,'-f','s16le','-ac','2','-ar','44100','-')
        if len(check)!=4*(r-l):raise ValueError('导出后采样数异常，请检查 FFmpeg 版本')
        print(f'Decoded {len(check)//4} frames, {len(check)/176400:.6f} s')
        shutil.copyfile(target,folder/filename)
        metadata=dict(title=title, artist=a.artist, album=a.album, duration=length/1000)
        (folder/'track.json').write_text(json.dumps(metadata,ensure_ascii=False,indent=2),encoding='utf8')
        if a.cover:shutil.copyfile(a.cover,folder/art)
        if a.score:shutil.copyfile(a.score,folder/'score.txt')
        peak=[]
        for i in range(720):
            s=l+(r-l)*i//720
            e=l+(r-l)*(i+1)//720
            peak.append(round(db(data[2*s:e*2:8])+a.gain_db,2))
        (folder/'wave.json').write_text(json.dumps(peak))
        if lines:export(lines,folder)
if __name__=='__main__':main()
