import json
import tempfile
import unittest
from pathlib import Path

from library import local_tracks


class LibraryTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)

    def test_empty(self):
        self.assertEqual(list(local_tracks(self.root)), [])

    def test_nested_and_duplicate_titles(self):
        for author in ("A #1", "B"):
            folder = self.root / author
            folder.mkdir()
            (folder / "夏.MP3").touch()
            (folder / "夏.lrc").write_text(author, encoding="utf8")
        a, b = local_tracks(self.root)
        self.assertNotEqual(a["id"], b["id"])
        self.assertEqual(a["path"], "A%20%231/%E5%A4%8F.MP3")
        self.assertEqual([a["raw"], b["raw"]], ["A #1", "B"])

    def test_song_package(self):
        (self.root / "music.mp3").touch()
        for name, data in [("lyrics.json", {"lines": []}), ("wave.json", [-10]*720),
                           ("track.json", {"artist": "A", "title": "song", "duration": 30})]:
            (self.root / name).write_text(json.dumps(data), encoding="utf8")
        (self.root / "line.lrc").touch()
        item, = local_tracks(self.root)
        self.assertEqual((item["title"], item["artist"], item["duration"]), ("song", "A", 30))
        self.assertIn("lines", item["raw"])
        self.assertEqual(len(item["wave"]), 720)

    def test_single_cover_priority(self):
        for name in ("夏 #1.mp3", "art.png"):
            (self.root / name).touch()
        def cover():
            return next(local_tracks(self.root))["coverPaths"][0]
        self.assertEqual(cover(), "art.png")
        (self.root / "other.jpeg").touch()
        self.assertEqual(next(local_tracks(self.root))["coverPaths"], ["art.png", "other.jpeg"])
        (self.root / "Cover.WEBP").touch()
        self.assertEqual(cover(), "Cover.WEBP")
        (self.root / "夏 #1.JPG").touch()
        self.assertEqual(cover(), "%E5%A4%8F%20%231.JPG")

    def test_cover_boundaries(self):
        for directory in ("a", "b"):
            folder = self.root / directory
            folder.mkdir()
            for name in ("song.mp3", "cover.png", "02 #.webp", "song.JPG"):
                (folder / name).touch()
        (self.root / "elsewhere.jpg").touch()
        for song, folder in zip(local_tracks(self.root), ("a", "b"), strict=True):
            self.assertEqual(song["coverPaths"], [folder + suffix for suffix in
                             ("/song.JPG", "/cover.png", "/02%20%23.webp")])

    def test_multiple_tracks_dont_share_covers(self):
        for name in ("a.mp3", "b.ogg", "a.jpeg", "cover.jpg"):
            (self.root / name).touch()
        a, b = local_tracks(self.root)
        self.assertEqual(a["coverPaths"], ["a.jpeg"])
        self.assertEqual(b["coverPaths"], [])

    def test_no_shared_lyrics_for_multiple_files(self):
        for name in ["one.m4a", "two.flac", "ignored.jpg", "lyrics.json"]:
            (self.root / name).touch()
        (self.root / "one.srt").write_text("one", encoding="utf8")
        a, b = local_tracks(self.root)
        self.assertEqual((a["raw"], b["raw"]), ("one", ""))
        self.assertEqual((a["title"], b["title"]), ("one", "two"))


if __name__ == "__main__":
    unittest.main()
