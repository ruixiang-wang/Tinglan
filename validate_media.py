"""Check the Japanese karaoke package created by prepare.py. Requires FFmpeg."""
import argparse, csv, json, math, re, subprocess
from pathlib import Path
from prepare import readscore, stamp

def require(condition, message):
    if not condition:
        raise ValueError(message)

def verify(folder, ffmpeg='ffmpeg', score=None, start=None, end=None, core=False):
    def read(f):
        return (folder/f).read_text(encoding='utf-8-sig')
    audio=[f for f in folder.iterdir() if f.is_file() and f.suffix.lower()=='.mp3']
    require(len(audio)==1,'Expected one MP3 per song folder')
    probe=subprocess.run([ffmpeg,'-hide_banner','-nostdin','-i',str(audio[0]),'-map','0:a:0','-f','s16le','-'],stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True)
    info=probe.stderr.decode('utf8','replace')
    fmt=next((s for s in info.splitlines() if 'Audio:' in s),'')
    require(all(x in fmt for x in ['mp3','44100 Hz','stereo','320 kb/s']), 'Expected MP3, 44100 Hz, stereo, 320 kb/s: '+fmt)
    frames=len(probe.stdout)//4
    duration=round(frames/44.1)
    require(frames>0,'Empty recording')
    if start is not None and end is not None:
        require(round(end*44.1)-round(start*44.1)==frames,'Decoded sample count disagrees with crop')
    packet=json.loads(read('lyrics.json'))
    require(packet.get('unit')=='ms','unit must be ms')
    lines=packet['lines']
    require(isinstance(lines,list) and lines,'Expected nonempty lines')
    wave=json.loads(read('wave.json'))
    require(len(wave)==720 and all(type(v) in (float,int) and math.isfinite(v) for v in wave),'Invalid waveform')
    def check_seq(items, lo, hi, where, contiguous=False):
        require(isinstance(items,list) and items, where+' empty')
        prev=lo
        for j,x in enumerate(items):
            a,b=x['start'],x['end']
            require(type(a)==type(b)==int and prev<=a<b<=hi and (not contiguous or a==prev), f'{where} #{j+1} incorrect timing')
            require(isinstance(x['text'],str) and x['text'].strip(),where+' missing text')
            prev=b
        if contiguous:
            require(prev==hi,where+' final boundary differs')
    check_seq(lines,0,duration,'lines')
    count=0
    kana=0
    rows=[]
    plain=[]
    ext=[]
    subs=[]
    for n,line in enumerate(lines,1):
        words=line['words']
        check_seq(words,line['start'],line['end'],f'line {n} words',True)
        require(''.join(x['text'] for x in words)==re.sub(r'\s','',line['text']),f'line {n} text mismatch')
        require(isinstance(line.get('zh'),str),f'line {n} missing zh')
        tag='['+stamp(line['start'])+']'
        plain.append(tag+line['text'])
        if n==len(lines) or lines[n]['start']-line['end']>2500:
            plain.append('['+stamp(line['end'])+']')
        subs.append(f"{n}\n{stamp(line['start'],True)} --> {stamp(line['end'],True)}\n{line['text']}\n{line['zh']}\n")
        syllables=iter(words)
        ext.append(tag+''.join(c if c.isspace() else '<'+stamp(next(syllables)['start'])+'>'+c for c in line['text'])+'<'+stamp(line['end'])+'>')
        for j,w in enumerate(words,1):
            count+=1
            require(len(w['text'])==1,'Expected single-character words')
            check_seq(w['kana'],w['start'],w['end'],f'line {n} word {j}',True)
            for k in w['kana']:
                require(len(k['text'])==1,'Expected single-character kana')
                rows.append([str(x) for x in [n,j,w['text'],w['start']/1000,w['end']/1000,k['text'],k['start']/1000,k['end']/1000,line['text'],line['zh']]])
                kana+=1
    if score:
        require(start is not None,'Provide --start for the untrimmed score')
        require(readscore(score,start,duration)==lines,'Source score does not match lyrics.json')
    if not core:
        for name,expected in [('line.lrc',plain),('karaoke.lrc',ext),('bilingual.srt',subs)]:
            require(read(name).rstrip()=='\n'.join(expected).rstrip(),name+' disagrees with JSON')
        with (folder/'timing.csv').open(encoding='utf-8-sig',newline='') as f:
            require(list(csv.reader(f))[1:]==rows,'timing.csv disagrees with JSON')
    print(f'PASS  {frames} frames, {frames/44100:.3f}s, {len(lines)} lines, {count} characters, {kana} kana; first={lines[0]["start"]}ms, last={lines[-1]["end"]}ms')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('folder',type=Path)
    p.add_argument('--score',type=Path)
    p.add_argument('--start',type=float)
    p.add_argument('--end',type=float)
    p.add_argument('--ffmpeg',default='ffmpeg')
    p.add_argument('--core',action='store_true',help='Only check MP3, lyrics.json and wave.json')
    a=p.parse_args()
    try:
        verify(a.folder,a.ffmpeg,a.score,None if a.start is None else round(a.start*1000),None if a.end is None else round(a.end*1000),a.core)
    except (ValueError, KeyError, TypeError, OSError, StopIteration, subprocess.CalledProcessError) as exc:
        p.exit(1,'FAIL: '+str(exc)+'\n')

