# 大湾区跨境交通 MCP

简体中文 · [繁體中文](docs/zh-Hant.md) · [English](docs/en.md) · [日本語](docs/ja.md) · [한국어](docs/ko.md)

想知道凌晨从香港去深圳还有哪些口岸开放，或从珠海坐金巴去香港要多少钱？这个非官方、只读的本地 MCP 服务可以比较旅检时间，查询香港一侧的等候情况、东铁线到站预报和港珠澳大桥穿梭巴士票价。无需账号或 API 密钥。

## 快速接入

如需本地 stdio 接入，请在项目根目录使用 Node.js 22 或以上版本执行以下命令。

```sh
npm ci
npm run build
node config.mjs zh-CN
```

将输出的配置合并到客户端的 mcpServers 中，保留其他服务。客户端通过标准输入输出调用 `node dist/server.mjs`。环境变量 MCP_LANG 控制工具说明及默认回复语言。每次调用也可通过 lang 选择 zh-CN、zh-TW、zh-HK、zh-MO、zh-Hans、zh-Hant、en、ja 或 ko。繁体版本使用同一套译文。

## v0.4.0 · Streamable HTTP

同一套工具支持本地 stdio 和远程 `/mcp`。SDK 2.5.0 可处理 MCP 2026-07-28 的 `server/discover` 和 2025-11-25 的 `initialize`。HTTP 请求之间不保存会话。默认使用简体中文，访问 `/mcp?lang=zh-HK` 可切换为繁體中文。工具参数 `lang` 只影响当次回复。

### 在 EdgeOne 部署

1. 在 EdgeOne Makers 中导入本仓库，选择 `main` 分支，从仓库根目录构建。使用中国大陆以外的加速区域。`edgeone.json` 已设置构建命令、静态目录 `public` 和香港云函数区域 `ap-hongkong`。免费版无法切换区域，使用免费版时请删除 `cloudFunctions.overseasRegions`，沿用新加坡默认区域。
2. 在云函数运行环境中设置独立的随机密钥 `MCP_TOKEN`，至少 32 个字符，不含空格。可用 `openssl rand -hex 32` 生成。密钥请保存在密钥管理器中，切勿放入仓库或 URL。按需设置 `MCP_LANG`。
3. 部署后在支持自定义请求头的客户端中选择 Streamable HTTP，填写 `https://你的域名/mcp`，请求头为 `Authorization: Bearer <密钥>`。仅支持固定密钥，不提供 OAuth 登录。直接用浏览器打开地址无法测试工具。

未配置密钥时返回 503，鉴权失败返回 401。若要允许匿名调用，须先在平台设置访问频率限制，再移除密钥并明确配置 `MCP_PUBLIC=true`。请注意第三方接口的使用限制。HTTP 请求体最大为 64 KiB，仅接受无 Origin 或同源请求，不要缓存 `/mcp`。

### 调用测试

```sh
npm run check
npm run smoke -- --live
```

第一条命令构建并运行测试，用临时密钥在本机启动 HTTP 服务并实际调用工具。第二条命令还会查询香港入境处、港铁和 12306。测试远程地址时，请在本机环境配置同一密钥，再执行以下命令并替换示例域名。

```sh
MCP_URL=https://example.org/mcp npm run smoke -- --live
```

可用 `npm run http` 在本机启动服务，默认地址为 `http://127.0.0.1:8787/mcp`，同样需要配置密钥。更新 SDK 时同步修改服务端和客户端的版本，运行 `npm run check` 并检查协商版本。上游数据不可用时，接口测试会报错，不能据此判断列车停运。12306 请求失败时，可查看对应路线的 `upstream`，区分站名表、匿名会话及余票查询阶段的 HTTP 状态或网络故障。

## search_mainland_trains

从香港西九龙出发，或经福田口岸转到深圳北站、福田站。另可选经罗湖前往深圳站。at 是抵达口岸或西九龙站的当地时间。可用 options 为各路线指定不同到达时间及预留分钟数。默认分别预留 60、100、90、75 分钟，包含过关、接驳及候车。这些是可调整的规划假设。未计算出发地到口岸的路程，也未确认接驳班次或实际轮候。

删除 preview 或设为 false 可通过内置的 [China Rail](https://github.com/TakeruF/china-rail-mcp) 查询 12306，无须额外启动服务器。示例日期需改为售票期内的日期。城市查询按每条路线的一次响应筛选同城到站，可能遗漏其他车站。指定广州南等具体车站时用 toScope=station。onlyAvailable=true 只保留有票席别。sort 可选 arrival、departure 或 fare。每条路线默认返回 3 项，票价仅含铁路段。partial 或 failed 表示查询不完整。运行 node check-live.mjs 可测试香港入境处、港铁和 12306 的公开接口。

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

## 一次比较口岸和接驳交通

plan_crossing 可按口岸到达时间、交通方式和关门前的预留时间筛选。以下示例只显示预计到达时仍开放、且距关门超过 20 分钟的口岸。结果包含接驳路线、来源链接和关门前剩余分钟数。全天开放时 closesInMinutes 为空。

```json
{"from":"hk","to":"sz","at":"2027-01-01T02:45","openOnly":true,"bufferMinutes":20}
```

现在从金钟前往深圳，可改用 `{"from":"hk","to":"sz","traveller":"visitor","station":"ADM"}`。查询实时信息时请省略 at。口岸排队和列车到站预报分别获取，任一接口失效时仍可查看其他结果。接驳路线只是示例，不能据此推断实际到达时间。

## 可以直接这样问

- 2027 年 1 月 1 日凌晨两点，我在香港，哪些去深圳的旅检口岸还开着？
- 我是访港旅客，从深圳回香港，罗湖和福田哪个口岸现在排队更少？
- 金钟站接下来有直达落马洲的列车吗？
- 凌晨四点半从珠海到香港，金巴成人票多少钱？

| 工具 | 输入样例 |
|---|---|
| compare_crossings | `{"from":"hk","to":"sz","at":"2027-01-01T02:00"}` |
| get_border_queues | `{"from":"sz","to":"hk","traveller":"visitor"}` |
| get_east_rail | `{"station":"ADM"}` |
| get_bridge_bus | `{"from":"zh","to":"hk","at":"2026-12-27T04:30"}` |

城市代号为香港 hk、深圳 sz、澳门 mo、珠海 zh。可比较港深、港澳、港珠和珠澳四组双向陆路口岸。at 使用当地时间 UTC+8，省略时取当前时间。青茂口岸有通行资格限制，需传入 includeRestricted=true 才会显示。口岸开放并不保证有交通接驳或符合出入境条件。未计算全程耗时，也未覆盖所有口岸、渡轮及临时变更。

## 数据与边界

- [香港入境处](https://www.immd.gov.hk/eng/contactus/control_points.html)及[澳门特区政府](https://www.cdqq.gov.mo/zh-hant/home-coming/living/transportation/)的旅检时间以 2026-12-26 查阅的资料为准，另收录[本次跨年特别安排](https://www.info.gov.hk/gia/general/202612/23/P2026122300193p.htm)。开门时间计入，关门时间不计入。
- [香港入境处等候情况](https://data.gov.hk/en-data/dataset/hk-immd-set28-land-boundary-control-points-waiting-time)约每 15 分钟更新。visitor 为访港旅客，resident 为香港居民。arrQueue 指入境香港，depQueue 指离境香港。等级只表示大致范围，不能相加或当作精确耗时。fetchedAt 是抓取时间。未提供 Last-Modified 时无法核实数据生成时间。网络或数据异常时仅返回开放时间。西九龙没有此项排队数据。
- [港铁](https://data.gov.hk/en-data/dataset/mtr-data2-nexttrain-data)仅提供近期到站预报。LOW 和 LMC 是港铁站代码，分别对应入境处 LWS 和 LSC。不要用最后一条预报推断末班车。
- [金巴班次](https://www.hzmbus.com/message.html?tab=1)与[票价](https://wx.hzmbus.com/info/customer/fare.html)为静态参考。按出发地货币显示，00:00 至 05:59 为夜间。优惠资格请查运营方说明。
- 仅排队、列车及12306查询联网。前者请求所选旅客类别的整份公开数据，后者发送车站代码。内地列车查询向12306发送日期和车站代码。各实时接口的可用性需在实际部署区域验证。

## 开发

```sh
npm ci
npm run build
npm test
```

源码在 src/。测试使用本地响应样例，涵盖临时延长通关、跨夜、不同旅客类别、数据过期及 MCP stdio 握手。可在有网络的环境用上表参数复查实时接口。
