# Infinite-OT 社畜齊打交 — Cloudflare 免費方案 Beta

原有遊戲素材、單人對戰、過關、觸屏控制與技能保留，好友房間後端改為 SQLite-backed Durable Objects，每個房間一套獨立權威戰鬥引擎。玩家按鍵與狀態快照經 WebSocket 傳輸，建立房間、加入、準備、離開使用 HTTP API。此版不是原 Node.js / Render 版。

## 部署方式（現有 GitHub Infinite-OT repository）
1. 將 infinite-ot-cloudflare.zip 上傳至 GitHub Codespaces repository 根目錄。
2. 在其 Terminal 運行：
   ```bash
   cd /workspaces/Infinite-OT
   unzip infinite-ot-cloudflare.zip
   git add game-cloudflare
   git commit -m "Add Cloudflare multiplayer version"
   git push origin main
   ```
3. Cloudflare dashboard → Compute → Workers & Pages → Create application → GitHub / Import a repository。允許 Cloudflare 存取 Infinite-OT repository。
4. 選擇專案並設定：
   - Worker name: infinite-ot（須與 wrangler.jsonc 的 name 相同）
   - Production branch: main
   - Root directory: game-cloudflare
   - Build command: 留空
   - Deploy command: npx wrangler deploy
   - 確認 Workers Free 方案；不要升級或添加任何付費服務。
5. Save and Deploy。完成後開啟 Dashboard 顯示的 workers.dev 網址。如果提示建立 workers.dev 子網域，按指示設定免費子網域。不要購買域名。
6. 使用兩個獨立瀏覽器或手機測試：建立房號、加入、雙方準備、移動、絕招扣血、再戰與離開。
7. 如果 Git build 無法使用，可用 Wrangler CLI：在 game-cloudflare 目錄安裝 npm 依賴後執行 npx wrangler login 並完成 Cloudflare 授權，再執行 npx wrangler deploy。不要分享 API token。

## 限制
- 使用 Workers Free 與 SQLite-backed Durable Objects；免費用量有上限，超額可能令連線或建房暫停。請先小規模測試，不適合未經壓力測試的大型商業營運。
- 房間不持久保存，玩家離開或斷線 30 秒後可能關閉；閒置大廳 20 分鐘清除。部署／執行環境重啟亦會中斷房間。
- 此版保留即時 60Hz 運算、30Hz 快照；以標準 WebSocket 維持活躍房間，不使用休眠。實際同時房間數、網路延遲及 Cloudflare runtime 仍待測試。
- Node 端自動化測試：npm test。兩個模擬 WebSocket 客戶端已測試同一狀態、扣血、驗證及離房。未在真實 Cloudflare 帳戶部署、未驗收實機瀏覽器。
- 無帳戶、排行榜及永久戰績。未做正式反濫用及壓力測試。

官方：
https://developers.cloudflare.com/workers/ci-cd/builds/
https://developers.cloudflare.com/durable-objects/platform/pricing/
