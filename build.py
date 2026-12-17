"""Builds index.html (the whole game in one file) from the files in src/."""
from pathlib import Path
src = Path(__file__).parent / "src"
head = (src / "head.html").read_text()
js = (src / "levels.js").read_text() + "\n" + (src / "game.js").read_text()
i = head.index("<main>")
page = (
    '<!doctype html>\n<html lang="en"><head><meta charset="utf-8">'
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
    + head[:i] + "<style>body{margin:0}</style></head><body>\n" + head[i:]
    + "<script>\n" + js + "</script>\n</body></html>\n"
)
(Path(__file__).parent / "index.html").write_text(page)
print("Built index.html", len(page), "bytes")
