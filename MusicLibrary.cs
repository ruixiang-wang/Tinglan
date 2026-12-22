using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Text;

// Keep disk paths inside the host. Web messages can request sidecars only by indexed song ID.
public sealed class DiskSong {
 public string id, path, title, metadata, version, audioVersion, lyricsName;
 public string[] coverPaths;
 public Dictionary<string,string> covers;
 internal FileInfo lyrics, wave;
 public object Details(){
  return new {type="details",id,version,raw=MusicLibrary.Read(lyrics,5242880),wave=MusicLibrary.Read(wave,131072)};
 }
}

public sealed class MusicLibrary {
 public readonly List<DiskSong> Songs=new List<DiskSong>();
 public readonly Dictionary<string,DiskSong> ById=new Dictionary<string,DiskSong>();
 public readonly Dictionary<string,string> DemoImages=new Dictionary<string,string>();
 public int Skipped;
 static readonly string[] Audio={".mp3",".m4a",".aac",".flac",".ogg",".oga",".opus",".wav",".webm",".weba"};
 static readonly string[] Images={".jpg",".jpeg",".png",".webp"};
 static readonly string[] Subtitles={".json",".lrc",".srt",".vtt"};
 static readonly string[] Shared={"lyrics.json","karaoke.lrc","line.lrc","bilingual.srt"};
 static readonly StringComparer Names=StringComparer.OrdinalIgnoreCase;
 static string Stem(FileInfo f){return Path.GetFileNameWithoutExtension(f.Name);}
 static bool Image(FileInfo f){return Images.Contains(f.Extension,Names);}
 static bool Regular(FileSystemInfo f){return (f.Attributes&FileAttributes.ReparsePoint)==0;}
 static string Revision(FileInfo f){return f==null?"":f.LastWriteTimeUtc.Ticks+"-"+f.Length;}
 internal static string Read(FileInfo file,int limit){
  if(file==null)return "";
  try{
   if(file.Length>limit||!Regular(new FileInfo(file.FullName)))return "";
   using(var stream=new FileStream(file.FullName,FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete))
   using(var reader=new StreamReader(stream,Encoding.UTF8,true)){
    if(stream.Length>limit)return "";
    return reader.ReadToEnd();
   }
  }catch(IOException){return "";}catch(UnauthorizedAccessException){return "";}
 }
 static string Url(string name){return String.Join("/",name.Split('/').Select(Uri.EscapeDataString));}
 public static MusicLibrary Scan(string root,string demo,bool useDefault){
  var result=new MusicLibrary();
  var folder=new DirectoryInfo(root);
  string prefix=folder.FullName.TrimEnd(Path.DirectorySeparatorChar)+Path.DirectorySeparatorChar;
  result.Visit(folder,prefix,useDefault?"local:":"local:"+prefix.ToUpperInvariant(),true);
  if(Directory.Exists(demo)){
   try{
    foreach(var file in new DirectoryInfo(demo).GetFiles().Where(Regular).Where(Image).OrderBy(Stem,Names))
     result.DemoImages[file.Name]=Revision(file);
   }catch(IOException){result.Skipped++;}catch(UnauthorizedAccessException){result.Skipped++;}
  }
  return result;
 }
 void Visit(DirectoryInfo folder,string prefix,string scope,bool top){
  try{
   var files=folder.GetFiles().Where(Regular).OrderBy(f=>f.Name,Names).ToArray();
   var audio=files.Where(f=>Audio.Contains(f.Extension,Names)).ToArray();
   if(audio.Length>0){
    var byName=new Dictionary<string,FileInfo>(Names);
    foreach(var f in files)byName[f.Name]=f;
    Func<string,FileInfo> get=name=>byName.ContainsKey(name)?byName[name]:null;
    Func<FileInfo,string> relative=f=>f.FullName.Substring(prefix.Length).Replace(Path.DirectorySeparatorChar,'/');
    bool single=audio.Length==1;
    var pictures=files.Where(Image).ToLookup(Stem,Names);
    foreach(var file in audio){
     string stem=Stem(file),name=relative(file);
     var paths=new List<string>();
     var item=new DiskSong{id=scope+name,path=Url(name),title=stem,audioVersion=Revision(file),
                           covers=new Dictionary<string,string>()};
     var choices=single?files.Where(Image):pictures[stem];
     foreach(var image in choices.OrderBy(x=>Names.Equals(Stem(x),stem)?0:Names.Equals(Stem(x),"cover")?1:2)
                .ThenBy(Stem,Names).ThenBy(x=>Array.IndexOf(Images,x.Extension.ToLowerInvariant()))){
      var key=Url(relative(image));paths.Add(key);item.covers[key]=Revision(image);
     }
     item.coverPaths=paths.ToArray();
     item.lyrics=Subtitles.Select(ext=>stem+ext).Where(n=>!Names.Equals(n,"track.json")&&!Names.Equals(n,"wave.json"))
                         .Select(get).FirstOrDefault(f=>f!=null);
     if(single){
      item.metadata=Read(get("track.json"),65536);
      item.wave=get("wave.json");
      if(item.lyrics==null)item.lyrics=Shared.Select(get).FirstOrDefault(f=>f!=null);
     }
     // A Tinglan score and lyrics.json form one editable pair.
     if(single&&get("score.txt")!=null&&get("lyrics.json")!=null)item.lyrics=get("lyrics.json");
     item.lyricsName=item.lyrics==null?"":item.lyrics.Name;
     item.version=item.lyricsName+":"+Revision(item.lyrics)+":"+Revision(item.wave);
     Songs.Add(item);ById.Add(item.id,item);
    }
   }
   foreach(var child in folder.GetDirectories().Where(Regular).OrderBy(d=>d.Name,Names))
    Visit(child,prefix,scope,false);
  }catch(IOException){if(top)throw;Skipped++;}catch(UnauthorizedAccessException){if(top)throw;Skipped++;}
 }
}
