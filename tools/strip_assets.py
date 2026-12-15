"""把 game.html 裡的 base64 圖片換成短代號，產生給 AI 閱讀/修改的小檔案。
用法：
  python tools/strip_assets.py strip   -> 產生 game.lite.html（約 60KB）+ assets.json
  python tools/strip_assets.py merge   -> 把 game.lite.html 的修改和 assets.json 合回 game.html
"""
import json, re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
FULL, LITE, ASSETS = ROOT/'game.html', ROOT/'game.lite.html', ROOT/'assets.json'
PAT = re.compile(r'data:image/[a-z+]+;base64,[A-Za-z0-9+/=]+')

def strip():
    text = FULL.read_text(encoding='utf-8'); assets = []
    def rep(m):
        assets.append(m.group(0)); return f'@@IMG{len(assets)-1}@@'
    lite = PAT.sub(rep, text)
    LITE.write_text(lite, encoding='utf-8')
    ASSETS.write_text(json.dumps(assets), encoding='utf-8')
    print(f'{LITE.name}: {len(lite):,} chars, {len(assets)} images -> {ASSETS.name}')

def merge():
    assets = json.loads(ASSETS.read_text(encoding='utf-8'))
    lite = LITE.read_text(encoding='utf-8')
    full = re.sub(r'@@IMG(\d+)@@', lambda m: assets[int(m.group(1))], lite)
    FULL.write_text(full, encoding='utf-8'); print(f'{FULL.name}: {len(full):,} chars')

if __name__ == '__main__':
    {'strip': strip, 'merge': merge}[sys.argv[1] if len(sys.argv) > 1 else 'strip']()
