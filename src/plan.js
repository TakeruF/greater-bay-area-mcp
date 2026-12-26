import { compare, bridge, localNow, pick } from './crossings.js'
import { queues, trains } from './live.js'

const td = 'https://www.td.gov.hk/en/transport_in_hong_kong/land_based_cross_boundary_transport/'
const sz =
  'https://ka.sz.gov.cn/szsrmzfkabgswzgkml/szsrmzfkabgswzgkml/qt/gzdt/content/post_11224137.html'
const moBridge = 'https://www.dsat.gov.mo/hzmb/mac_area_info.aspx'
const access = {
  LWS: {
    eastRail: 'LOW',
    shenzhenMetro: [1],
    sources: [td + 'access_to_lo_wu_control_point/index_t.html', sz],
  },
  LSC: {
    eastRail: 'LMC',
    shenzhenMetro: [4, 10],
    sources: [td + 'access_to_lok_ma_chau_spur_line_control_point/?print=1', sz],
  },
  HGP: {
    hkBus: ['B10', 'B11', 'B12', 'B13', 'NB73'],
    shenzhenMetro: [7],
    sources: [td + 'athp/index.html', 'https://ka.sz.gov.cn/bmfw/katgfw/hgkazt/'],
  },
  SBC: {
    hkBus: ['B2', 'B2P', 'B3X'],
    shenzhenMetro: [13],
    sources: [
      td + 'access_to_shenzhen_bay_port/?print=1',
      'https://ka.sz.gov.cn/bmfw/katgfw/szwkazt/index.html',
    ],
  },
  HYW: {
    hkBus: ['B7', 'B8', 'B9'],
    shenzhenMetro: [2],
    sources: [td + 'access_to_heung_yuen_wai_control_point/index.html', sz],
  },
  MKT: {
    shenzhenMetro: [9],
    walkMetresApprox: 500,
    sources: [td + 'access_to_man_kam_to_control_point/index.html', sz],
  },
  WKS: { sources: ['https://www.highspeed.mtr.com.hk/en/guide/destination.html'] },
  HZM: { sources: ['https://www.hzmbus.com/message.html?tab=1'] },
  HQ: { sources: ['https://www.mlm.com.mo/en/station_locationDetail/article/kblxnr4t.html'] },
  GON: {
    sources: [
      'https://www.macaotourism.gov.mo/en/sightseeing/other-attractions/border-gate-portas-do-cerco',
    ],
  },
  QM: { sources: ['https://www.gov.mo/zh-hans/news/531832/'] },
  ZAM: { sources: [moBridge] },
}
const notes = {
  LWS: ['东铁线罗湖站', '東鐵綫羅湖站', 'East Rail at Lo Wu', '東鉄線・羅湖駅', '동철선 로우역'],
  LSC: [
    '东铁线落马洲站',
    '東鐵綫落馬洲站',
    'East Rail at Lok Ma Chau',
    '東鉄線・落馬洲駅',
    '동철선 록마차우역',
  ],
  HGP: [
    '夜间可查沙田方向 NB73',
    '夜間可查沙田方向 NB73',
    'Check NB73 for overnight service to or from Sha Tin',
    '深夜は沙田方面のNB73を確認',
    '심야에는 샤틴 방면 NB73 확인',
  ],
  SBC: [
    '元朗方向可查 B2',
    '元朗方向可查 B2',
    'Check B2 for Yuen Long',
    '元朗方面はB2を確認',
    '윈롱 방면 B2 확인',
  ],
  HYW: [
    '上水 B7，大围 B8',
    '上水 B7，大圍 B8',
    'B7 for Sheung Shui, B8 for Tai Wai',
    '上水方面はB7、大囲方面はB8',
    '셩수이 방면 B7, 타이와이 방면 B8',
  ],
  MKT: [
    '跨境巴士，深圳侧步行至文锦站',
    '跨境巴士，深圳一側步行至文錦站',
    'Cross-border coach and a walk to Wenjin station',
    '越境バスと深圳側の文錦駅までの徒歩移動',
    '국경 버스 이용 후 선전 쪽 원진역까지 도보 이동',
  ],
  WKS: [
    '香港西九龙高铁，须另查车票',
    '香港西九龍高鐵，須另查車票',
    'West Kowloon high-speed rail. Check tickets separately.',
    '西九龍駅の高速鉄道。列車と切符は別途確認',
    '웨스트카오룽 고속철도 승차권 별도 확인',
  ],
  HZM: [
    '港珠澳大桥穿梭巴士',
    '港珠澳大橋穿梭巴士',
    'Bridge shuttle',
    '港珠澳大橋シャトルバス',
    '강주아오 대교 셔틀버스',
  ],
  HQ: [
    '澳门轻轨横琴站',
    '澳門輕軌橫琴站',
    'Macao LRT Hengqin station',
    'マカオLRT横琴駅',
    '마카오 경전철 헝친역',
  ],
  GON: [
    '关闸广场地下巴士总站',
    '關閘廣場地下巴士總站',
    'Border Gate Square underground bus terminal',
    '関閘広場地下バスターミナル',
    '관자 광장 지하 버스 터미널',
  ],
  ZAM: [
    '澳门口岸公共巴士站',
    '澳門口岸公共巴士站',
    'Macao port bus stops',
    'マカオ口岸のバス乗り場',
    '마카오 출입경 심사장 버스 정류장',
  ],
  QM: [
    '青茂口岸周边巴士站',
    '青茂口岸周邊巴士站',
    'Bus stops near Qingmao',
    '青茂口岸周辺バス停',
    '칭마오 주변 버스 정류장',
  ],
}
// Live input is opt-in. A planned border time never triggers a current-status lookup.
export async function plan(args, request) {
  const {
    lang,
    from,
    to,
    station,
    traveller,
    at,
    openOnly = false,
    mode = 'all',
    bufferMinutes = 0,
  } = args
  const eastern = from === 'hk' && to === 'sz'
  if (
    (at && (station || traveller)) ||
    (station && !eastern) ||
    (traveller && ![from, to].includes('hk'))
  )
    return {
      error: pick(lang, [
        '实时参数不能与指定时间同时使用。车站仅用于香港前往深圳，排队数据仅适用于香港口岸。',
        '即時參數不可與指定時間同用。車站只適用於香港往深圳，輪候資料只涵蓋香港口岸。',
        'Live inputs require current time. Station applies to Hong Kong to Shenzhen only. Queues require Hong Kong.',
        '指定時刻と現在の情報は併用できません。駅指定は香港発深圳行き、混雑は香港発着のみです。',
        '실시간 조회는 시각 지정과 함께 사용할 수 없습니다. 역 지정은 홍콩발 선전행에만, 혼잡도는 홍콩 출도착에만 적용됩니다.',
      ]),
    }
  const time = at ?? localNow()
  const base = compare({ ...args, at: time })
  if (base.error) return base
  const [status, rail] = await Promise.all([
    traveller ? queues(args, request) : null,
    station ? trains(args, request) : null,
  ])
  const rows = base.results
    .map((row) => {
      const queue = status?.results?.find((x) => x.code === row.code)?.queue
      const direct =
        access[row.code].eastRail && rail?.arrivals?.filter((x) => x.borderCode === row.code)
      const ok =
        row.scheduledOpen &&
        queue?.code !== 99 &&
        (row.closesInMinutes == null || row.closesInMinutes > bufferMinutes)
      return {
        ...row,
        withinWindow: ok,
        access: { ...access[row.code], label: pick(lang, notes[row.code]) },
        queue,
        ...(direct && { nextDirect: direct }),
        ...(row.code === 'HZM' && { shuttle: bridge({ ...args, at: time }) }),
      }
    })
    .filter((x) => (!openOnly || x.withinWindow) && (mode === 'all' || mode === x.mode))
  // Ties keep the published order. An unknown queue never counts as a short wait.
  const rank = (r) => (r.queue?.typicalMinutes ? r.queue.code : 10)
  rows.sort((x, y) => Number(y.withinWindow) - Number(x.withinWindow) || rank(x) - rank(y))
  return {
    ...base,
    results: rows,
    bufferMinutes,
    ...(status && {
      immigration: {
        traveller,
        source: status.queueSource,
        fetchedAt: status.fetchedAt,
        lastModified: status.lastModified,
        note: status.queueNote,
        warning: status.queueWarning,
      },
    }),
    ...(rail && {
      eastRail: {
        station,
        source: rail.source,
        asOf: rail.asOf,
        warning: rail.error,
        note: rail.note,
      },
    }),
    accessNote: pick(lang, [
      '接驳线路仅供参考，未核实当前班次。预留时间从抵达口岸算起。',
      '接駁路線僅供參考，未核實即時班次。預留時間由抵達口岸起計。',
      'Access routes are examples. Check actual services. The buffer starts at the border.',
      '接続路線は一例です。運行は別途確認してください。余裕時間は口岸到着時から数えます。',
      '연계 교통편은 예시입니다. 실제 운행을 확인하세요. 여유 시간은 심사장 도착 시점부터 계산합니다.',
    ]),
  }
}
