import { z } from 'zod'
import { Rail12306Provider, ticketQueryWindow } from '../vendor/rail.mjs'
import { pick, compare } from './crossings.js'

const metro =
  'https://jtys.sz.gov.cn/zwgk/ztzl/ggqsydw/jt/dt/ywxx/dtxlxx/content/post_11086812.html'
const routes = {
  west_kowloon: {
    port: 'WKS',
    from: '香港西九龙',
    allowance: 60,
    source: 'https://www.highspeed.mtr.com.hk/en/guide/process-departure.html',
    route: [
      '西九龙站内办理手续',
      '西九龍站內辦理手續',
      'Clear formalities at West Kowloon',
      '西九龍駅構内で出境・入境手続き',
      '웨스트카오룽역에서 출입경 수속',
    ],
  },
  shenzhen_north: {
    port: 'LSC',
    from: '深圳北',
    allowance: 100,
    source: metro,
    route: [
      '福田口岸乘地铁4号线到深圳北站',
      '福田口岸乘地鐵4號線到深圳北站',
      'Futian Checkpoint → Metro 4 → Shenzhen North',
      '福田口岸から地下鉄4号線で深圳北駅へ',
      '푸톈 출입경 심사장 → 지하철 4호선 → 선전북역',
    ],
  },
  futian: {
    port: 'LSC',
    from: '福田',
    allowance: 90,
    source: metro,
    route: [
      '福田口岸乘4号线到市民中心，换2号线到福田站',
      '福田口岸乘4號線到市民中心，轉2號線到福田站',
      'Metro 4 from Futian Checkpoint, change at Civic Center to line 2 for Futian',
      '福田口岸から4号線に乗り、市民中心で2号線に乗り換えて福田駅へ',
      '푸톈 출입경 심사장에서 4호선 탑승 후 시민중심역에서 2호선으로 환승해 푸톈역 하차',
    ],
  },
  luohu: {
    port: 'LWS',
    from: '深圳',
    allowance: 75,
    source: 'https://ka.sz.gov.cn/bmfw/katgfw/lhkazt/',
    route: [
      '罗湖口岸步行至深圳站',
      '羅湖口岸步行至深圳站',
      'Walk from Luohu to Shenzhen Station',
      '羅湖口岸から深圳駅へ徒歩',
      '뤄후 출입경 심사장에서 선전역까지 도보',
    ],
  },
}
const alias = {
  廣州: '广州',
  広州: '广州',
  广州南站: '广州南',
  廣州南: '广州南',
  広州南: '广州南',
  廣州東: '广州东',
  廣州北: '广州北',
  광저우: '广州',
  광저우남역: '广州南',
  베이징: '北京',
  상하이: '上海',
  난징: '南京',
  우한: '武汉',
  武漢: '武汉',
  長沙: '长沙',
  重慶: '重庆',
  廈門: '厦门',
  蘇州: '苏州',
  昆明: '昆明',
  鄭州: '郑州',
  西安: '西安',
  廣州南站: '广州南',
}
const notice = [
  '预留时间是可调的规划假设，含过关、接驳和候车。未核实市内交通或实际排队。价格仅含所列火车票。城市查询只列单次响应中的同城车站，可能不全。',
  '預留時間是可調整的規劃假設，含過關、接駁及候車。未核實市內交通或實際輪候。票價僅含所列列車。城市查詢只列單次回應中的同城車站，可能不全。',
  'Allowances are adjustable estimates for clearance, transfers and boarding. Local transport and queues are unverified. Rail fares only. City results may omit stations absent from the response.',
  '手続き・移動・乗車準備の時間は変更可能な仮定です。実際の混雑や接続交通は未確認です。料金は列車のみで、都市検索では応答に含まれない駅が漏れることがあります。',
  '여유 시간은 수속·이동·탑승을 위한 가정값입니다. 실제 혼잡도와 연계 교통은 확인되지 않았습니다. 요금은 열차만 포함하며 도시 검색에서 일부 역이 빠질 수 있습니다.',
]
const invalid = [
  '请检查城市、车站、日期或网络状态，失败不代表无车。',
  '請檢查城市、車站、日期或網絡狀態，查詢失敗不代表沒有班次。',
  'Check the destination, date or network. A failed lookup does not establish that no trains run.',
  '駅・都市名、日付、通信状況をご確認ください。検索失敗は運休を意味しません。',
  '도시명, 역명, 날짜 또는 네트워크를 확인하세요. 조회 실패가 운행 중단을 뜻하지는 않습니다.',
]
const dateTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/)
  .refine((v) => z.iso.date().safeParse(v.slice(0, 10)).success)
const defaults = ['west_kowloon', 'shenzhen_north', 'futian'].map((via) => ({ via }))
export const fields = {
  to: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .describe('内地城市或车站 / Mainland city, exact station or code'),
  toScope: z.enum(['city', 'station']).default('city'),
  at: dateTime.describe(
    '预计到达口岸时间 / Arrival at border or West Kowloon, YYYY-MM-DDTHH:mm UTC+8',
  ),
  options: z
    .array(
      z.object({
        via: z.enum(Object.keys(routes)),
        at: dateTime.optional(),
        allowanceMinutes: z.number().int().min(1).max(480).optional(),
      }),
    )
    .min(1)
    .max(4)
    .refine((a) => new Set(a.map((x) => x.via)).size === a.length)
    .default(defaults),
  sort: z.enum(['arrival', 'departure', 'fare']).default('arrival'),
  seatClass: z
    .enum([
      'second_class',
      'first_class',
      'business',
      'premium_first',
      'hard_seat',
      'hard_sleeper',
      'soft_sleeper',
      'soft_seat',
      'standing',
      'dynamic_sleeper',
      'advanced_soft_sleeper',
      'other',
    ])
    .optional(),
  onlyAvailable: z.boolean().default(false),
  limitPerRoute: z.number().int().min(1).max(10).default(3),
  preview: z
    .boolean()
    .default(false)
    .describe('仅生成换乘计划，不联网 / Show search windows offline'),
}
export const descriptions = [
  '从香港经西九龙、福田口岸或罗湖查内地列车、余票和票价。at 为到达口岸的时间，可逐路线调整。',
  '從香港經西九龍、福田口岸或羅湖查內地列車、餘票和票價。at 是抵達口岸的時間，可逐條路線調整。',
  'Compare mainland trains, fares and seats via West Kowloon, Futian Checkpoint or Lo Wu. Specify when you reach each crossing.',
  '香港西九龍発と福田口岸・羅湖経由の中国本土行き列車、残席、運賃を比較します。at は口岸到着予定時刻です。',
  '홍콩 웨스트카오룽 출발과 푸톈·뤄후 경유 열차의 시간, 잔여 좌석과 요금을 비교합니다. at은 심사장 도착 시각입니다.',
]
const plus = (at, min) => new Date(Date.parse(at + ':00Z') + min * 60000).toISOString().slice(0, 16)
function windows(args) {
  return args.options.map(({ via, at = args.at, allowanceMinutes = routes[via].allowance }) => {
    const r = routes[via],
      border = compare({ from: 'hk', to: 'sz', at, lang: args.lang }).results.find(
        (x) => x.code === r.port,
      )
    const earliest = plus(at, allowanceMinutes)
    const status = !border.scheduledOpen
      ? 'closed'
      : border.closesInMinutes !== null && border.closesInMinutes <= allowanceMinutes
        ? 'insufficient_margin'
        : 'ready'
    return {
      via,
      at,
      port: r.port,
      portName: border.name,
      hours: border.regularHours,
      closesInMinutes: border.closesInMinutes,
      portSource: border.announcement || border.source,
      station: r.from,
      access: pick(args.lang, r.route),
      source: r.source,
      allowanceMinutes,
      earliest,
      status,
    }
  })
}
function fail(code) {
  throw Object.assign(new Error(code), { code })
}
async function resolve(provider, to, scope) {
  const q = Object.hasOwn(alias, to) ? alias[to] : to
  const matches = await provider.searchStations(q)
  const exact = matches.filter((x) =>
    [x.name, x.code, x.pinyin].some((v) => v?.toLowerCase() === q.toLowerCase()),
  )
  if (scope === 'station') {
    if (exact.length !== 1) fail(exact.length ? 'AMBIGUOUS_STATION' : 'STATION_NOT_FOUND')
    return { anchor: exact[0], accepted: exact }
  }
  const cities = new Set(matches.some((x) => x.city === q) ? [q] : exact.map((x) => x.city))
  if (cities.size !== 1) fail(cities.size ? 'AMBIGUOUS_CITY' : 'CITY_NOT_FOUND')
  const [city] = cities
  const accepted = (await provider.searchStations(city)).filter((x) => x.city === city)
  const anchor = accepted.find((x) => x.name === city) || exact[0] || accepted[0]
  if (!anchor) fail('CITY_NOT_FOUND')
  return { anchor, accepted }
}
async function lookup(provider, route, destination) {
  const origin = await resolve(provider, route.station, 'station')
  return provider.groupedQuery(
    origin.anchor,
    destination.anchor,
    destination.accepted,
    route.earliest.slice(0, 10),
  )
}
function format(j, route, args) {
  const departure = route.earliest.slice(0, 10) + 'T' + j.departureTime
  if (
    departure < route.earliest ||
    j.departureStation !== route.station ||
    !Number.isInteger(j.durationMinutes) ||
    j.durationMinutes <= 0
  )
    return []
  if (route.port === 'WKS' && departure >= plus(route.at, route.closesInMinutes)) return []
  const seats = j.seatClasses.filter(
    (s) =>
      (!args.seatClass || args.seatClass === s.seatClass) &&
      (!args.onlyAvailable || s.availability?.status === 'available'),
  )
  if ((args.seatClass || args.onlyAvailable) && !seats.length) return []
  const fares = seats
    .filter((s) => s.fare?.currency === 'CNY' && Number.isFinite(s.fare.amount))
    .map((s) => s.fare.amount)
  const arrival = plus(departure, j.durationMinutes)
  if (arrival.slice(11) !== j.arrivalTime) return []
  return [
    {
      via: route.via,
      train: j.trainNumber,
      from: route.station,
      to: j.arrivalStation,
      departure,
      arrival,
      durationMinutes: j.durationMinutes,
      lowestQuotedCNY: fares.length ? Math.min(...fares) : null,
      seats: seats.map(({ seatClass, fare, availability }) => ({
        seatClass,
        fare,
        status: availability?.status ?? 'unknown',
        count: availability?.count,
      })),
      retrievedAt: j.retrievedAt,
    },
  ]
}
export async function mainland(args, dependencies = {}) {
  const routes = windows(args)
  const response = {
    timezone: 'UTC+08:00',
    destination: args.to,
    toScope: args.toScope,
    preview: args.preview,
    routes,
    results: [],
    note: pick(args.lang, notice),
    official: 'https://www.12306.cn/',
  }
  if (args.preview) return response
  const now = dependencies.now ?? new Date()
  const deadline = AbortSignal.timeout(30000)
  // 仅报告请求阶段和状态，避免记录请求参数、Cookie 或上游正文。
  let diagnostic
  async function request(url, init) {
    const path = new URL(url).pathname
    const stage = path.endsWith('station_name.js')
      ? 'stations'
      : path.endsWith('/init')
        ? 'session'
        : 'tickets'
    try {
      const result = await fetch(url, { ...init, signal: AbortSignal.any([init.signal, deadline]) })
      diagnostic = { stage, httpStatus: result.status }
      return result
    } catch (error) {
      const code = error.cause?.code
      const allowed = [
        'ENOTFOUND',
        'EAI_AGAIN',
        'ECONNRESET',
        'ECONNREFUSED',
        'UND_ERR_CONNECT_TIMEOUT',
        'CERT_HAS_EXPIRED',
        'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
        'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
      ]
      diagnostic = {
        stage,
        network: allowed.includes(code)
          ? code
          : error.name === 'TimeoutError'
            ? 'TIMEOUT'
            : 'UNAVAILABLE',
      }
      throw error
    }
  }
  const provider = dependencies.provider ?? new Rail12306Provider(request, () => now)
  let destination, blocked
  const cmp = (x, y) =>
    (args.sort === 'fare'
      ? (x.lowestQuotedCNY ?? Infinity) - (y.lowestQuotedCNY ?? Infinity)
      : args.sort === 'departure'
        ? x.departure.localeCompare(y.departure)
        : 0) ||
    x.arrival.localeCompare(y.arrival) ||
    x.departure.localeCompare(y.departure)
  for (const r of routes) {
    if (r.status !== 'ready') continue
    const date = r.earliest.slice(0, 10)
    const window = ticketQueryWindow(date, now)
    if (window.status !== 'queryable') {
      r.status = window.status
      r.queryableThrough = window.lastQueryableDate
      continue
    }
    if (blocked || deadline.aborted) {
      r.status = 'skipped'
      r.reason = blocked || 'TIMEOUT'
      continue
    }
    diagnostic = undefined
    try {
      destination ??= await resolve(provider, args.to, args.toScope)
      response.requestStation = destination.anchor.name
      const rows = await lookup(provider, r, destination)
      const candidates = rows
        .flatMap((j) => format(j, r, args))
        .filter((j) => Date.parse(j.departure + ':00+08:00') >= now.getTime())
        .sort(cmp)
      r.status = 'searched'
      r.matchCount = candidates.length
      r.returnedStations = [...new Set(rows.map((x) => x.arrivalStation))]
      response.results.push(...candidates.slice(0, args.limitPerRoute))
    } catch (e) {
      r.status = 'failed'
      r.reason = /^[A-Z_]+$/.test(e.code) ? e.code : 'PROVIDER_UNAVAILABLE'
      if (diagnostic && /^(UPSTREAM_|RATE_LIMITED|NETWORK_TIMEOUT)/.test(r.reason))
        r.upstream = diagnostic
      if (
        !destination ||
        ['RATE_LIMITED', 'NETWORK_TIMEOUT', 'UPSTREAM_QUERY_REJECTED'].includes(r.reason)
      )
        blocked = r.reason
    }
  }
  response.results.sort(cmp)
  if (routes.some((r) => ['failed', 'skipped', 'sales_closed', 'not_on_sale'].includes(r.status))) {
    response.partial = true
    response[routes.some((r) => r.status === 'searched') ? 'warning' : 'error'] = pick(
      args.lang,
      invalid,
    )
  }
  return response
}
