# 王國防線：交接說明（給 ChatGPT 或其他 AI 助手）

> 這份文件讓接手的 AI 快速了解遊戲。請用**繁體中文**回覆 Owen。

## 1. 遊戲是什麼

- 仿 Kingdom Rush 的**瀏覽器塔防遊戲**，主要在手機上玩（直式會自動轉橫、可全螢幕、可加到主畫面）。
- 線上遊玩：https://owen88277.github.io/kingdom-defense/
- Repo：`owen88277/kingdom-defense`，`main` 分支一推上去，GitHub Pages 就會自動部署。
- 純 HTML + Canvas 2D + JavaScript，**沒有框架、沒有建置工具、沒有外部檔案**。音效和音樂都是 Web Audio 即時合成的。

## 2. 檔案

| 檔案 | 用途 |
|---|---|
| `game.html` | **整個遊戲**（約 1.4 MB，2500 行；大部分是內嵌的 base64 WebP 圖片） |
| `index.html` | 小型載入頁：用 fetch 下載 `game.html?v=版本號` 並顯示進度條，下載完再 `document.write` 進來 |
| `manifest.webmanifest`、`icon-*.png` | 手機「加到主畫面」用 |
| `tools/strip_assets.py` | 把 base64 圖片抽掉，產生小檔案方便 AI 編輯；改完再合回去 |
| `tools/update_loader.py` | 改完 `game.html` 後更新 `index.html` 的版本號和檔案大小 |

## 3. 遊戲內容

### 關卡（世界地圖選關，10 關，依序解鎖，1～3 星）
世界地圖是 Owen 畫的台灣風格地圖，從最左邊海岸一路打到台北 101：

1. 西岸礁石（coast）
2. 海邊漁村（village）
3. 海盜碼頭（sea，有水路，海盜船走第二條路線，兵營擋不住船）
4. 南方小鎮（town）
5. 東南山口（mountain，首次出現海盜船長）
6. 龍虎塔（lake）
7. 圓山大飯店（hotel，**最後一波飯店會變身成巨大機器人 Boss「圓山機甲」**：跳到路上、踩扁擋路的士兵、雷射暈眩塔、揍爛附近的塔，血量低於 1/3 會暴怒）
8. 北方森林（forest）
9. 河畔古橋（river）
10. 台北101（city，最終關，三個海盜船長）

**Owen 的場景規則：** 每關整個場景都要像地圖上那個地方（例如 101 關是城市街道和柏油路，海岸是沙灘和海），不是草地上貼一個地標。

### 英雄（開始畫面 `chooseHero` 選擇）
- **騎士 亞瑟**（`HERO_KNIGHT`）：近戰，技能是龍捲風（`castTornado`）。
- **小安＆熊熊**（`HERO_GIRL`）：小安遠程丟星星，粉紅熊熊（`h.bear`）負責擋怪。大絕招「飛龍」：**媽媽騎紅龍噴火**（`castDragon`、`S.dragon`），在地上留下火焰（`S.burns`）。
- **小澈**（`HERO_SHARK`）：鯊魚男孩，拿光劍。每揮 5 次劍會射出一道穿透劍氣（`sharkWave`）。大絕招：連續射出 7 道鯊魚劍氣，留下會減速並持續傷害的藍色漩渦（`castShark`、`drawPools`）。
- 英雄有經驗值和 5 個等級；點英雄再點地面可以移動他。

### 塔（`TOWERS`，3 級 + 第 4 級二選一專精 `SPECS`）
| 塔 | 特色 | 第 4 級專精 |
|---|---|---|
| 弓箭塔 archer | 射速快、可打飛行 | 遊俠藏身處（毒箭）／火槍兵營（超遠＋爆擊） |
| 兵營 barracks | 派 3 名士兵擋路 | 聖騎士團（自我治療）／野蠻人大廳（高傷害） |
| 法師塔 mage | 魔法傷害、無視護甲 | 秘法巫師（機率秒殺）／術士（減速） |
| 砲塔 artillery | 範圍爆炸、打不到飛行 | 巨型火砲／特斯拉塔（閃電連鎖、可打飛行） |

另有法術：援軍（`castReinf`）、隕石（`castMeteor`）。

### 敵人（`ENEMIES`）
哥布林海盜 `goblin`、章魚海怪 `wolf`、獨眼海盜 `shaman`（抗魔法）、海盜鸚鵡 `bat`（飛行）、海盜船 `ship`（走水路）、海盜船長 `ogre`（Boss）、圓山機甲 `robot`（第 7 關 Boss）。
注意：`orc`（舊的骷髏海盜）已被 Owen 刪除，程式在執行時會把 orc 換成獨眼海盜。內部代號（wolf、bat…）是歷史名稱，不要改，很多地方會用到。

## 4. 程式結構（在 `game.html` 裡搜尋這些名稱）

| 名稱 | 說明 |
|---|---|
| `LEVELS` | 10 關的資料：`name`、`desc`、`theme`、`gold`（起始金錢）、`routes`（路徑點座標，畫面 960×600）、`spots`（可蓋塔的位置）、`waves`、`heroSpawn`、`mapPos`（在世界地圖上的位置）、`hp`（敵人血量倍率）、`boss` |
| `waves` 格式 | 每波是一個陣列，每筆 `['敵人代號', 數量, 間隔秒, 延遲秒]`，例如 `['goblin',10,1,0]` |
| `THEMES` + `paintLand` | 每關的場景主題（地面、道路、裝飾物） |
| `ENEMIES` / `TOWERS` / `SPECS` | 數值平衡都在這裡 |
| `HERO_KNIGHT` / `HERO_GIRL` / `HERO_SHARK` | 英雄數值；邏輯在 `updateHero`、`updateGirl`、`updateBear`、`updateShark` |
| `update(dt)` / `render()` / `frame()` | 主迴圈：更新 → 繪圖 |
| `S` | 目前這一局的全部狀態（金錢、生命、敵人、塔、特效…），`reset()` 會重建 |
| `SPR` | 塔的圖片（base64），每關不同造型：`archer0..2`、`mage0..2` 等 |
| `PUPS` | **角色紙偶**：knight、guard（士兵）、goblin、parrot、octo、dragon、deckhand（獨眼海盜／船長）、pship（海盜船）、shark。每個部位有 `s`（圖片）、`ox/oy/w/h`，`piv` 是關節轉軸 |
| `PUP` | 小安（`g_*`）和熊熊（`b_*`）的紙偶部位 |
| `pupHuman` / `pupParrot` / `pupOcto` / `pupDragon` / `pupShip` | 讓紙偶部位依轉軸擺動，做出走路、攻擊動畫 |
| `drawGirlPup` / `drawBearPup` | 小安和熊熊的動畫 |
| `BOSSART` + `updateHotelBoss` / `drawHotelBoss` | 飯店變身機器人（5 段變身圖 + 機器人部位） |
| `LMS` | 地標圖片（101、圓山大飯店、龍虎塔） |
| `RIGS` / `drawRig` / `knight()` / `drawSailor` 等 | **舊的手繪程式角色，現在只當備用**，圖片沒載入時才會用到 |
| 音效 | `sfx(name)`、`musicTick()`，全部合成，沒有音檔 |

### 存檔（localStorage）
- `td-progress`：每關星數，例如 `{"0":3,"1":2}`；`unlocked()` 依此決定開到第幾關。
- `td-sound`：音效開關。
- `td-dev-unlock`：開發者面板的「全部解鎖」。
- 開發者面板（🛠 按鈕）：解鎖全部關卡、跳到任何一關或最後一波、設定金錢。測試很好用。

## 5. Owen 的美術規則（最重要）

**所有角色、怪物、塔都必須用 Owen 自己提供的圖片剪出來，切成可動的部位（頭、身體、手、腳等），再用程式讓部位轉動做出動畫。不要自己用程式畫角色，也不要用 AI 生成的圖。**

新增角色的流程：
1. Owen 提供圖片。
2. 去背，把角色切成部位（頭、身體、前手、後手、前腳、後腳…），存成透明背景的 WebP。
3. 每個部位轉成 base64，加進 `PUPS`，記下偏移 `ox/oy/w/h` 和關節轉軸 `piv`（例如手臂的轉軸在肩膀）。
4. 在 `PUP_ORDER` 加上繪製順序（後面的手腳先畫）。
5. 用 `pupHuman('名稱', {mv, walk, atk}, 高度)` 之類的函式畫出來。

## 6. 部署步驟

```bash
git clone https://github.com/owen88277/kingdom-defense.git
cd kingdom-defense
# 修改 game.html …
python tools/update_loader.py      # 一定要做：更新 index.html 的版本號，否則手機會讀到舊版
git add -A && git commit -m "說明這次改了什麼"
git push origin main               # 約 1 分鐘後 GitHub Pages 自動更新
```
本機測試：直接用瀏覽器開 `game.html`，或在資料夾執行 `python -m http.server` 再開 `http://localhost:8000/`。

## 7. 用 ChatGPT 編輯這個大檔案的訣竅

`game.html` 有 1.4 MB，其中約 1.2 MB 是 base64 圖片，**不要把整個檔案貼給 ChatGPT**，也不要讓它「重新輸出整個檔案」，圖片會被截斷或弄壞。

建議做法：
1. 執行 `python tools/strip_assets.py strip`，會產生 `game.lite.html`（約 240 KB，圖片換成 `@@IMG12@@` 這種代號）和 `assets.json`。
2. 只把**要改的那一段**貼給 ChatGPT（用上面第 4 節的名稱搜尋，例如只貼 `LEVELS` 或 `updateShark`）。
3. 請 ChatGPT 回覆「**把這段舊程式換成這段新程式**」的形式，而不是整個檔案。
4. 在 `game.lite.html` 套用修改後，執行 `python tools/strip_assets.py merge` 合回 `game.html`。
5. **不要動 `@@IMG數字@@` 代號**，也不要改 `PUPS` 裡的 `ox/oy/w/h/piv`，除非是在調整紙偶。
6. 每改一次就在瀏覽器測一下，打開開發者工具 Console 看有沒有錯誤。

新增圖片時：把 PNG/JPG 去背轉成 WebP，再轉成 `data:image/webp;base64,...` 字串，放進 `SPR` 或 `PUPS`。Python 範例：
```python
import base64; s = "data:image/webp;base64," + base64.b64encode(open("part.webp","rb").read()).decode()
```

## 8. 歷史重點（避免重做或改回去）
- 角色曾經是程式畫的關節人偶，Owen 覺得不像他的畫，所以**全部改成用他的圖剪成紙偶**。
- 女孩英雄原名小莉，已改名**小安**。
- 骷髏海盜已被刪除。
- 第 2 關曾有兩條路，後來合併成一條；第 3 關（碼頭）保留水路給海盜船。
- claude.ai 的分享連結在 Owen 的 Android Chrome 上打不開，所以一律用 GitHub Pages 網址。
