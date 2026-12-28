# 臺南市召會青少年服事入口網站

完全雲端部署（$0 維運成本）的青少年服事入口網站：
- **前端**：GitHub Pages（純 HTML/CSS/JS + Chart.js v4.5.0 含 SRI 完整性驗證，零 build pipeline）
- **後端**：Google Apps Script (GAS) Web App（唯讀掃描 Google Drive `青少年服事` 目錄與 5 大報表試算表）
- **系統資料**：獨立建立於 My Drive 根目錄的「入口網站系統管理表」（對 `青少年服事` 資料夾及既有報表 **100% 唯讀**）

---

## 核心功能

1. **自動對應 Google Drive 目錄樹**：左側邊欄自動呈現 6 大編號分類（`1召會生活`～`6全召會相調`）與無編號資源庫（`高中一週訓練`、`主日/小排聚會信息材料`、`報名網站`、`相簿`），支援任意層級麵包屑與捷徑解析。
2. **五大歸屬型去識別化數據儀表板**：
   - 首頁：`calendar`（青少年行事曆）
   - `1召會生活`：`church-life`（52 週趨勢、多切面分群、照顧區／大區對比、跨期與受浸來源）
   - `2校園經營`：`campus`（未點名警示卡、高中／國中／社區排篩選、每週趨勢與單校追蹤）
   - `4寒暑假行動`：`conference`（19 大區報名人數、身分與性別統計、特會時間表摘要）
   - `5得榮少年`：`derong`（歷期人數與增減率、年日分布、留存率、得少月平均）
3. **跨裝置熱門存取**：首頁「🔥 大家最近常用」依近 30 天時間衰減權重計算 Top 12。
4. **歷史封存預設折疊**：名稱含 `早期資料`、`較早期資料` 或 `2016`～`2023` 的資料夾預設收合，工具列可一鍵切換顯示，全域搜尋（`Ctrl+K`）仍可查到。
5. **資安防護**：共用通行碼僅存於 GAS `ScriptProperties`；強制排除名稱含 `File responses`、`護照` 的敏感節點；所有儀表板輸出皆嚴格去識別化；`<meta name="robots" content="noindex, nofollow">` 防搜尋引擎收錄。

---

## 一、GAS 後端部署教學

1. 前往 [Google Apps Script](https://script.google.com/) 建立一個新專案（建議命名：`臺南青少年服事入口網站 API`）。
2. 將本專案的 [`gas/Code.gs`](gas/Code.gs) 全文複製貼上至預設的 `Code.gs` 並儲存。
3. 設定**共用通行碼**（**切勿硬寫進程式碼**）：
   - 左側點選 **「專案設定（齒輪）」** → **「指令碼屬性」** → **「新增指令碼屬性」**
   - 屬性名稱：`PORTAL_PASSCODE`
   - 屬性值：填入服事者共用通行碼（建議至少 8 碼以上）→ 儲存。
4. 執行初始化函式 **`setupSystem`**：
   - 回到編輯器上方函式下拉選單，選擇 `setupSystem`，點擊 **「執行」** 並完成 Google 授權。
   - 系統會自動在您的 **My Drive 根目錄**建立「入口網站系統管理表」（內含 `設定`、`置頂`、`忽略列表`、`存取紀錄`、`目錄快取` 五個分頁），絕不會寫入 `青少年服事` 資料夾。
   - 同時自動註冊兩個時間驅動觸發器：每 30 分鐘執行 `syncDriveTree`、每日清理超過 60 天的存取紀錄。
5. 部署為 **Web App**：
   - 右上角 **「部署」** → **「新增部署作業」** → 類型選擇 **「網頁應用程式」**
   - 執行身分：**我**
   - 誰可以存取：**所有人**（API 已由 `PORTAL_PASSCODE` 驗證保護）
   - 點擊 **「部署」**，複製產生的 `https://script.google.com/macros/s/.../exec` 網址。

> **額外資安建議**：請同步於 Google Drive 中，針對包含護照上傳照片的資料夾單獨取消「知道連結即可檢視」共用權限。

---

## 二、GitHub Pages 前端上線教學

1. 開啟 [`config.js`](config.js)，將 `apiUrl` 欄位填入上一步取得的 GAS Web App `/exec` 網址。
2. 將專案推送至 GitHub 儲存庫。
3. 前往 GitHub Repository → **Settings** → **Pages**：
   - Source：`Deploy from a branch`
   - Branch：`main` / `/ (root)` → **Save**。
4. 等待約 30～60 秒後，即可透過 `https://<user>.github.io/<repo>/` 存取網站，並於手機 LINE / Safari / Chrome 實測登入與瀏覽。

---

## 三、每學期換季維護（免改程式碼）

開啟 My Drive 根目錄的「**入口網站系統管理表**」，直接編輯以下兩個分頁即可：

- **`設定` 分頁**（欄位：`key`、`value`、`description`）：
  - `ANNOUNCEMENT`：首頁公告橫幅文字
  - `CALENDAR_SHEET_ID`：行事曆試算表 ID
  - `CALENDAR_STAFF_TAB`：最新學期行事曆分頁（服事者版）
  - `CALENDAR_YOUTH_TAB`：最新學期行事曆分頁（青少年版）
  - `CONFERENCE_SHEET_ID`：當期特會試算表 ID（換季只需改此格）
  - `CONFERENCE_TITLE`：當期特會標題
  - `CAMPUS_TERM_TAB`：校園排最新學期分頁名稱
  - `CHURCH_LIFE_PERIOD`：召會生活儀表板期別標籤
- **`置頂` 分頁**（欄位：`fileId`、`order`、`note`）：
  - 填入想在首頁「📌 管理者置頂焦點」顯示的檔案 `fileId`、排序值 `order`（支援小數如 `1.5` 方便隨時插隊）與備註 `note`。
  - 若留空所有置頂列，首頁會自動隱藏該區塊不留白。
- **`忽略列表` 分頁**（欄位：`id`、`note`）：
  - `setupSystem()` 會自動將系統管理表本身 ID 填入此分頁（冪等不重複）。
  - 填入要從網站目錄隱藏的檔案、資料夾或捷徑 ID（若填資料夾 ID，將跳過整個資料夾與所有子檔案，且熱門存取排行亦會一併排除）。
  - 既有部署更新後，重跑一次 `setupSystem()`（或手動新增名為 `忽略列表` 的分頁並填入標題 `id`、`note`）即可啟用。

修改完成後，於網站右上角 **⚙️ 設定 → 立即同步**（或等待 30 分鐘自動排程）即可更新。

---

## 四、本機離線預覽與驗證

當 `config.js` 的 `apiUrl` 為空字串時，網站會自動進入**離線預覽模式**（載入 `config.js` 內建的去識別化範例快照，不彈出通行碼鎖）。

```powershell
# 啟動本機靜態伺服器
python serve.py

# 語法檢查
node --check app.js; node --check dashboard.js; node --check config.js

# 執行自動化測試
node tests/verify_gas.mjs
node tests/verify_dashboard.mjs
```

---

## 五、檔案結構

| 檔案 | 用途 |
| :--- | :--- |
| `index.html` | 網站骨架、FOUC 防閃爍、Chart.js CDN（SRI）、3 個原生 `<dialog>`、手機底部導覽 |
| `styles.css` | Operate 模式設計系統、深淺色主題、儀表板與行事曆樣式、RWD 斷點 |
| `app.js` | GAS API 客戶端、`stale-while-revalidate` 快取、側邊欄、首頁 7 區塊、任意層級瀏覽、搜尋 |
| `dashboard.js` | 5 大歸屬型子儀表板註冊表與 Chart.js 圖表渲染互動 |
| `config.js` | `PORTAL_CONFIG`（`apiUrl` 與離線預覽去識別化快照） |
| `gas/Code.gs` | Google Apps Script 後端 API（唯讀掃描 Drive 與 5 大報表） |
| `tests/` | GAS 純邏輯測試、儀表板測試與本機 `mock_gas_server.mjs` |
