# 大灣區跨境交通 MCP

[简体中文](../README.md) · 繁體中文 · [English](en.md) · [日本語](ja.md) · [한국어](ko.md)

從 GitHub 下載原始碼後，請先在專案根目錄使用 Node.js 22 或以上版本建置。

```sh
npm ci
npm run build
```

支援 stdio 與 Streamable HTTP。使用 `/mcp?lang=zh-HK` 即可切換至繁體中文。 [EdgeOne · v0.4.0](../README.md#v040--streamable-http)

## search_mainland_trains

比較香港西九龍、深圳北、福田及深圳站出發的列車。at 是抵達口岸或西九龍站的當地時間。預設預留 60、100、90、75 分鐘，可用 allowanceMinutes 調整。未計算前往口岸的路程。刪除 preview 並選擇售票期內的日期即可連線查詢。城市查詢可能遺漏其他車站，可用 toScope=station 指定到站。票價僅含火車部分。執行 node check-live.mjs 測試連線。

```json
{
  "to": "广州南",
  "toScope": "station",
  "at": "2026-12-28T09:00",
  "options": [
    {
      "via": "west_kowloon"
    },
    {
      "via": "shenzhen_north",
      "at": "2026-12-28T08:20",
      "allowanceMinutes": 100
    },
    {
      "via": "futian"
    },
    {
      "via": "luohu"
    }
  ],
  "preview": true
}
```

```sh
node check-live.mjs
```

這是非官方、唯讀的本機 MCP 服務，支援比較旅客過關時間、查詢香港一側的輪候情況、港鐵東鐵綫到站預報，以及港珠澳大橋穿梭巴士的班次和車費。

## 接駁方式

使用 Node.js 22 或以上版本。解壓後在專案目錄執行 `node config.mjs zh-HK`，將輸出的服務設定加入用戶端的 mcpServers。毋須安裝相依套件或申請金鑰。用戶端以 stdio 執行 `node dist/server.mjs`。MCP_LANG 設定工具說明與預設輸出，單次查詢可指定 lang。zh-HK、zh-MO、zh-TW 和 zh-Hant 共用繁體中文譯文。

## 例子

- 「元旦凌晨兩點，羅湖口岸還開嗎？」使用 compare_crossings，輸入 `{"from":"hk","to":"sz","at":"2027-01-01T02:00"}`。
- 「我是香港居民，從深圳返港，哪個口岸較少人排隊？」使用 get_border_queues，輸入 `{"from":"sz","to":"hk","traveller":"resident"}`。訪港旅客選 visitor。
- 「金鐘站接下來有沒有直達落馬洲的車？」使用 get_east_rail，輸入 `{"station":"ADM"}`。
- 「凌晨從珠海到香港的金巴車費是多少？」使用 get_bridge_bus，輸入 `{"from":"zh","to":"hk","at":"2026-12-27T04:30"}`。

支援香港 hk、深圳 sz、澳門 mo、珠海 zh 之間的港深、港澳、港珠及珠澳陸路通道。時間採 UTC+8，省略時使用當下時間。青茂口岸只限符合資格的人士通行，預設隱藏，可用 includeRestricted=true 顯示。

## 資料限制

口岸時間及金巴資料於 2026-12-26 查閱，已收錄當次除夕特別安排。營業時間不代表一定有車接駁。票價按出發地貨幣列出。服務不會計算全程時間或判斷入境資格。

輪候情況、到站預報及12306查詢需要連線。香港入境處約每 15 分鐘更新一次，輪候等級只代表大致範圍。港鐵預報不能用來推斷尾班車。即時介面尚待連線驗證，連線失敗時不會產生估算值。[資料來源及開發說明](../README.md#数据与边界)

plan_crossing 可比較口岸接駁交通和距離關閉的剩餘時間。at 是抵達口岸的預計時間。如需查詢即時輪候和直通列車，請省略 at，改用 traveller 和 station。接駁路線僅供參考。

`{"from":"hk","to":"sz","at":"2027-01-01T02:45","openOnly":true,"bufferMinutes":20}`
