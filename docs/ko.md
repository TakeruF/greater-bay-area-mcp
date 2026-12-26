# 홍콩·선전·마카오·주하이 출입경 교통 MCP

[简体中文](../README.md) · [繁體中文](zh-Hant.md) · [English](en.md) · [日本語](ja.md) · 한국어

GitHub에서 받은 소스는 프로젝트 루트에서 Node.js 22 이상으로 먼저 빌드하세요.

```sh
npm ci
npm run build
```

stdio 및 Streamable HTTP를 지원합니다. 한국어로 연결하려면 `/mcp?lang=ko`를 사용하세요. [EdgeOne · v0.4.0](../README.md#v040--streamable-http)

## search_mainland_trains

웨스트카오룽, 선전북, 푸톈, 선전역 출발 열차를 비교합니다. at은 심사장이나 웨스트카오룽역에 도착할 현지 시각입니다. 수속과 이동에 각각 60분, 100분, 90분, 75분을 가정하며 allowanceMinutes로 바꿀 수 있습니다. 심사장까지 가는 시간은 제외됩니다. preview를 삭제하고 발매 기간 내의 날짜로 바꾸면 실제 조회를 요청합니다. 도시 검색에는 일부 역이 빠질 수 있습니다. 도착역 지정 시 toScope를 station으로 설정하세요. 운임은 열차 구간만 포함합니다. node check-live.mjs로 연결을 확인할 수 있습니다.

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

홍콩과 선전·주하이·마카오 사이, 마카오와 주하이 사이의 육로 출입경 심사장 운영 시간과 연계 교통편을 비교합니다. 로그인이나 API 키가 필요 없는 비공식 조회 전용 서비스입니다.

## 연결

Node.js 22 이상에서 압축을 푼 폴더로 이동해 `node config.mjs ko`를 실행하세요. 출력된 항목을 클라이언트의 mcpServers에 추가하면 `node dist/server.mjs`가 표준 입출력으로 실행됩니다. 추가 패키지는 필요 없습니다. 기본 언어는 중국어 간체입니다. MCP_LANG으로 도구 설명과 기본 응답 언어를 정하고, 요청별로 lang을 지정할 수 있습니다.

## 예시

| 도구 | 입력 |
|---|---|
| plan_crossing | `{"from":"hk","to":"sz","at":"2027-01-01T02:45","openOnly":true,"bufferMinutes":20}` |
| compare_crossings | `{"from":"mo","to":"zh","at":"2026-12-31T23:30"}` |
| get_border_queues | `{"from":"sz","to":"hk","traveller":"visitor"}` |
| get_east_rail | `{"station":"ADM"}` |
| get_bridge_bus | `{"from":"zh","to":"hk","at":"2026-12-28T04:30"}` |

홍콩은 hk, 선전은 sz, 마카오는 mo, 주하이는 zh입니다. at은 현지 시각(UTC+8)으로 입력한 심사장 도착 예정 시각입니다. 위 예시는 마감까지 20분 넘게 남은 심사장만 표시합니다. 홍콩에서 선전으로 갈 때 at을 생략하고 station에 ADM, traveller에 visitor를 지정하면 애드미럴티역의 직통 열차 예보와 홍콩 측 혼잡도도 함께 조회합니다. 홍콩 주민은 resident를 선택하세요.

심사장 운영 시간과 셔틀버스 운임은 2026년 12월 26일에 확인한 참고 자료입니다. 운임은 출발지 통화 기준입니다. 실시간 혼잡도, 도착 예보 및 12306 조회에는 인터넷 연결이 필요하며 실제 서버 연결은 아직 검증되지 않았습니다. 전체 이동 시간, 입경 자격, 막차 및 실제 운행 여부는 별도로 확인하세요. [자료 출처](../README.md#数据与边界)
