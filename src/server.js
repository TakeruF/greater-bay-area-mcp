#!/usr/bin/env node
import { z } from 'zod'
import { serve } from './mcp.js'
import { langs, compare, bridge } from './crossings.js'
import { stations, queues, trains } from './live.js'

import { mainland, fields as railFields, descriptions as railDescriptions } from './mainland.js'
import { plan } from './plan.js'
const city = z
  .enum(['hk', 'sz', 'mo', 'zh'])
  .describe('hk 香港 Hong Kong · sz 深圳 Shenzhen · mo 澳门 Macau · zh 珠海 Zhuhai')
const at = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/)
  .refine((s) => z.iso.date().safeParse(s.slice(0, 10)).success)
  .optional()
  .describe('当地时间 YYYY-MM-DDTHH:mm (UTC+8), default now')
await serve(
  'greater-bay-area-mcp',
  langs,
  [
    [
      'compare_crossings',
      [
        '按当地时间比较两地陆路旅检口岸，含已收录的特殊安排。',
        '按當地時間比較兩地陸路旅檢口岸，含已收錄的特別安排。',
        'Compare passenger crossing hours, including recorded exceptions.',
        '指定時刻の旅客通関時間を比較します。',
        '지정한 시각에 이용할 수 있는 출입경 심사장을 비교합니다.',
      ],
      {
        from: city,
        to: city,
        at,
        includeRestricted: z
          .boolean()
          .default(false)
          .describe('含有资格限制的青茂口岸 / include restricted Qingmao'),
      },
      compare,
    ],
    [
      'get_border_queues',
      [
        '查询香港入境处当前口岸等候情况，按通行方向及旅客身份区分。',
        '查詢香港入境處目前口岸等候情況，按通行方向及旅客身分區分。',
        'Current Hong Kong queues by direction and traveller type.',
        '香港の口岸別の混雑状況を旅客区分と方向別に取得します。',
        '여행자 구분과 이동 방향에 따라 홍콩 출입경 심사장별 혼잡도를 조회합니다.',
      ],
      {
        from: city,
        to: city,
        traveller: z.enum(['visitor', 'resident']).describe('访港旅客 visitor / 香港居民 resident'),
      },
      queues,
      true,
    ],
    [
      'get_bridge_bus',
      [
        '查港珠澳大桥穿梭巴士票价和班距。',
        '查詢港珠澳大橋穿梭巴士票價及班次。',
        'Bridge shuttle fares and intervals for Hong Kong to/from Macao or Zhuhai.',
        '香港とマカオ・珠海を結ぶシャトルバスの運賃・間隔を確認します。',
        '홍콩과 마카오 또는 주하이를 잇는 셔틀버스의 요금과 배차 간격을 확인합니다.',
      ],
      { from: z.enum(['hk', 'mo', 'zh']), to: z.enum(['hk', 'mo', 'zh']), at },
      bridge,
    ],
    [
      'get_east_rail',
      [
        '查询港铁东铁线近期到站列车，标记直达罗湖或落马洲的班次。',
        '查詢港鐵東鐵綫即將到站的列車，標示直達羅湖或落馬洲的班次。',
        'Upcoming MTR East Rail trains, including direct trains to the border.',
        '東鉄線の直近の到着予報と口岸直通の有無を取得します。',
        '동철선 도착 예정 열차와 로우·록마차우 직통 여부를 조회합니다.',
      ],
      {
        station: z.enum(Object.keys(stations)).describe(
          Object.entries(stations)
            .map(([k, v]) => k + ' ' + v[0] + ' ' + v[2])
            .join(' / '),
        ),
      },
      trains,
      true,
    ],
    [
      'plan_crossing',
      [
        '比较口岸、接驳线路及关门前的剩余时间。at 为预计抵达口岸的时间，仅查当前情况时可选 traveller 或 station。',
        '比較口岸、接駁路線及關閉前剩餘時間。at 為預計抵達口岸時間，只有查詢現況才可選 traveller 或 station。',
        'Compare crossings, access routes and time to closure. Use at for border arrival, or omit it for live traveller and station options.',
        '口岸到着時刻と接続交通、閉鎖までの時間を比較します。現在の情報を取得するときはatを省略してください。',
        '심사장별 연계 교통편과 마감까지 남은 시간을 비교합니다. 실시간 조회 시 at을 생략하세요.',
      ],
      {
        from: city,
        to: city,
        at,
        mode: z.enum(['all', 'rail', 'road', 'walk', 'bridge', 'hsr']).default('all'),
        openOnly: z.boolean().default(false),
        bufferMinutes: z.number().int().min(0).max(1440).default(0),
        includeRestricted: z.boolean().default(false),
        traveller: z.enum(['visitor', 'resident']).optional(),
        station: z
          .enum(Object.keys(stations))
          .optional()
          .describe('东铁线出发站 / East Rail origin, HK to Shenzhen only'),
      },
      plan,
      true,
    ],
    ['search_mainland_trains', railDescriptions, railFields, mainland, true],
  ],
  {
    ko: {
      at: '현지 시각 YYYY-MM-DDTHH:mm (UTC+8)',
      from: '출발지 hk 홍콩, sz 선전, mo 마카오, zh 주하이',
      to: '도착지 hk 홍콩, sz 선전, mo 마카오, zh 주하이',
      traveller: 'visitor 방문객, resident 홍콩 주민',
      station: Object.entries(stations)
        .map(([key, row]) => key + ' ' + row[4])
        .join(' / '),
      includeRestricted: '이용 자격에 제한이 있는 칭마오 포함',
      bufferMinutes: '마감 전 필요한 여유 시간(분)',
      openOnly: '여유 시간을 충족하는 심사장만 표시',
    },
  },
)
