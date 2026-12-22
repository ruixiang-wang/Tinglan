"""Index the local collection without copying its audio into the player."""
import json
import math
import os
from pathlib import Path
from urllib.parse import quote

DEMO = Path("media/meguru-kisetsu")
LOCAL = Path("media/local")
AUDIO = {".mp3", ".m4a", ".aac", ".flac", ".ogg", ".oga", ".opus", ".wav", ".webm", ".weba"}
IMAGES = (".jpg", ".jpeg", ".png", ".webp")
SUBTITLES = (".json", ".lrc", ".srt", ".vtt")


def read(path):
    return Path(path).read_text(encoding="utf-8-sig")


def covers_for(path, images, single):
    """Stay in this directory. In shared folders never borrow another song's art."""
    stem = path.stem.casefold()
    def rank(key):
        name, ext = key
        return (0 if name == stem else 1 if name == "cover" else 2, name, IMAGES.index(ext))
    return [images[key] for key in sorted(images, key=rank)
            if single or key[0] == stem]


def local_tracks(root=LOCAL):
    for directory, dirs, files in os.walk(root):
        dirs.sort()
        folder = Path(directory)
        audio = sorted(folder / f for f in files if Path(f).suffix.lower() in AUDIO)
        images = {}
        for name in sorted(files):
            file = folder / name
            ext = file.suffix.lower()
            if ext in IMAGES and not file.is_symlink() and file.is_file():
                images.setdefault((file.stem.casefold(), ext), file)
        for path in audio:
            if path.is_symlink():
                continue
            relative = path.relative_to(root).as_posix()
            item = dict(id="local:" + relative, path=quote(relative), title=path.stem,
                        artist="本地音乐", album="", duration=0, raw="")
            # Generic companion names are unambiguous only in a single-song folder.
            single = len(audio) == 1
            item["coverPaths"] = [quote(image.relative_to(root).as_posix())
                                  for image in covers_for(path, images, single)]
            if single:
                for name in ("track.json", "wave.json"):
                    file = folder / name
                    if not file.is_file() or file.is_symlink():
                        continue
                    try:
                        data = json.loads(read(file))
                        if name == "wave.json":
                            if not (isinstance(data, list) and len(data) == 720 and
                                    all(type(x) in (float, int) and math.isfinite(x) for x in data)):
                                raise ValueError("无效波形")
                            item["wave"] = data
                        else:
                            for key in ("title", "artist", "album"):
                                if isinstance(data.get(key), str) and data[key].strip():
                                    item[key] = data[key].strip()
                            duration = data.get("duration")
                            if type(duration) in (int, float) and 0 < duration < math.inf:
                                item["duration"] = duration
                    except (OSError, ValueError, AttributeError) as exc:
                        print(f"忽略 {file}: {exc}")

            names = [path.stem + ext for ext in SUBTITLES]
            names = [n for n in names if n not in ("track.json", "wave.json")]
            if single:
                names.extend(["lyrics.json", "karaoke.lrc", "line.lrc", "bilingual.srt"])
            if single and (folder / "score.txt").is_file():
                names.insert(0, "lyrics.json")
            for name in names:
                file = folder / name
                if file.is_file() and not file.is_symlink():
                    try:
                        item["raw"] = read(file)
                        item["lyricsName"] = file.name
                        break
                    except (OSError, UnicodeError) as exc:
                        print(f"忽略 {file}: {exc}")
            yield item
