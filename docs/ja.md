# 大湾区の越境交通 MCP

[简体中文](../README.md) · [繁體中文](zh-Hant.md) · [English](en.md) · 日本語 · [한국어](ko.md)

GitHubから取得した場合は、Node.js 22 以上でプロジェクトのルートから先にビルドしてください。

```sh
npm ci
npm run build
```

stdio と Streamable HTTP に対応しています。日本語で接続する場合は `/mcp?lang=ja` を指定してください。 [EdgeOne · v0.4.0](../README.md#v040--streamable-http)

## search_mainland_trains

西九龍・深圳北・福田・深圳駅発を比較します。at は口岸または西九龍駅への到着予定時刻です。手続き、移動、乗車準備の仮定は順に60・100・90・75分です。allowanceMinutes で変更できます。口岸までの移動時間は含みません。preview を外して発売期間内の日付にすると、内蔵の China Rail から12306に問い合わせます。都市検索は各経路の応答に含まれる駅に限られます。特定の駅を検索する場合は toScope に station を指定します。料金は列車のみです。node check-live.mjs で接続を確認できます。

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

Node.js 22 以上で展開先のディレクトリから `node config.mjs ja` を実行し、出力された設定をクライアントの mcpServers に追加してください。利用時は `node dist/server.mjs` が標準入出力で起動します。npm install や API キーは不要です。既定は簡体字で、MCP_LANG でツール説明と返信言語、lang で呼び出しごとの返信言語を指定できます。

- compare_crossings で香港から深圳へ元日午前2時に通れる口岸を比較します。例は `{"from":"hk","to":"sz","at":"2027-01-01T02:00"}` です。
- get_border_queues は香港側の混雑を調べます。香港居民は resident、旅行者は visitor を traveller に指定します。
- get_east_rail は東鉄線の到着予報を取得します。金鐘駅なら station に ADM を指定します。
- get_bridge_bus は香港と珠海・マカオを結ぶバスの運賃を出発地通貨で返します。

対応区間は香港 hk と深圳 sz・珠海 zh・マカオ mo の各区間、珠海とマカオの間です。時刻は UTC+8 です。青茂は利用資格に制限があり includeRestricted=true で表示します。2026年12月26日確認の通常時間と今回の年越しの特例を収録。通関可能な時間帯だけでは移動全体の所要時間や最終便、入境資格は判断できません。混雑・東鉄線・12306の各照会には通信が必要です。配信元への実接続は未確認です。[出典一覧](../README.md#数据与边界)

plan_crossing で口岸ごとの接続交通と閉鎖までの残り時間を比較できます。at は口岸に到着する予定時刻です。現在の混雑や直通列車を調べる場合は at を省略し、traveller と station を指定します。接続便の運行は別途確認してください。

`{"from":"hk","to":"sz","at":"2027-01-01T02:45","openOnly":true,"bufferMinutes":20}`
