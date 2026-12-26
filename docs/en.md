# Greater Bay Area MCP

[简体中文](../README.md) · [繁體中文](zh-Hant.md) · English · [日本語](ja.md) · [한국어](ko.md)

Build the GitHub checkout from the project root with Node.js 22 or later.

```sh
npm ci
npm run build
```

Both stdio and Streamable HTTP are supported. Use `/mcp?lang=en` for English. [EdgeOne · v0.4.0](../README.md#v040--streamable-http)

## search_mainland_trains

Compare trains from West Kowloon, Shenzhen North, Futian or Shenzhen Station. Set at to the local time you reach each crossing. Default allowances of 60, 100, 90 and 75 minutes are planning assumptions for clearance, transfer and boarding. They exclude travel to the crossing. Use allowanceMinutes to adjust them. Remove preview and choose a date within the ticket window for a live search through the bundled China Rail provider. City matching uses one response per route and can miss stations. Use toScope=station for an exact destination. Prices are rail-only CNY. A partial result may omit routes. Run node check-live.mjs for an optional connectivity check.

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

This unofficial, read-only server compares passenger crossing hours and checks Hong Kong immigration queues, MTR East Rail arrivals and bridge shuttle fares. No account or API key is required.

## Connect

With Node.js 22 or later, run `node config.mjs en` in the extracted directory. Merge the printed entry into your client's mcpServers. The client starts `node dist/server.mjs` over stdio without npm install. MCP_LANG selects tool descriptions and default output. Override individual calls with lang.

| Tool | Example |
|---|---|
| compare_crossings | `{"from":"hk","to":"sz","at":"2027-01-01T02:00"}` |
| get_border_queues | `{"from":"sz","to":"hk","traveller":"visitor"}` |
| get_east_rail | `{"station":"ADM"}` |
| get_bridge_bus | `{"from":"zh","to":"hk","at":"2026-12-27T04:30"}` |

Compare Hong Kong (hk) with Shenzhen (sz), Macao (mo) or Zhuhai (zh), or Macao with Zhuhai, in either direction. Times use UTC+8 and default to now. Restricted Qingmao is hidden unless includeRestricted is true. Select resident for Hong Kong residents and visitor for visitors.

Queue, train and mainland rail lookups use the network. Immigration bands cover the Hong Kong side and refresh about every 15 minutes. A missing feed leaves the hours available. Near-term arrivals cannot establish the last train. Live endpoints still need online verification. Schedules and local departure-currency fares were checked on 26 December 2026. The 2026 New Year's Eve exception is included. Confirm changes, travel eligibility and onward transport separately. No end-to-end journey estimates. [Sources](../README.md#数据与边界)

Use plan_crossing to compare local connections and time left until the passenger hall closes. Set at to your expected arrival at the crossing. To query current queues and trains instead, omit at and use traveller and station. The buffer starts at the border. Access routes do not confirm onward services.

`{"from":"hk","to":"sz","at":"2027-01-01T02:45","openOnly":true,"bufferMinutes":20}`
