"""改完 game.html 後執行：更新 index.html 裡的版本號(v=)與檔案大小(SIZE)，讓手機不會讀到舊快取。
用法：python tools/update_loader.py"""
import hashlib, re, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
data = (ROOT/'game.html').read_bytes()
ver, size = hashlib.sha1(data).hexdigest()[:10], len(data)
idx = ROOT/'index.html'; s = idx.read_text(encoding='utf-8')
s = re.sub(r"game\.html\?v=[0-9a-f]+", f"game.html?v={ver}", s)
s = re.sub(r"SIZE=\d+", f"SIZE={size}", s)
idx.write_text(s, encoding='utf-8'); print('index.html ->', ver, size)
