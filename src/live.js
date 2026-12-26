import { pick, compare } from './crossings.js'
const missing = [
  '数据暂不可用',
  '資料暫時無法取得',
  'Data unavailable',
  'データ取得不可',
  '현재 정보를 가져올 수 없습니다.',
]
const statuses = {
  0: ['正常', '正常', 'Normal', '通常', '보통'],
  1: ['繁忙', '繁忙', 'Busy', '混雑', '혼잡'],
  2: ['非常繁忙', '非常繁忙', 'Very busy', '大変混雑', '매우 혼잡'],
  4: ['系统维护', '系統維護', 'Maintenance', 'メンテナンス', '시스템 점검 중'],
  99: ['非服务时间', '非服務時間', 'Outside service hours', '時間外', '운영 시간 외'],
}
async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(6500), redirect: 'error' })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  return {
    data: await response.json(),
    fetchedAt: new Date().toISOString(),
    lastModified: response.headers.get('last-modified'),
  }
}
export function interpret(code, traveller, lang) {
  if (!Number.isInteger(code) || !Object.hasOwn(statuses, code))
    return { status: pick(lang, missing) }
  const [normal, busy] = traveller === 'resident' ? [15, 30] : [30, 45]
  return {
    code,
    status: pick(lang, statuses[code]),
    ...(code < 3 && {
      typicalMinutes: { operator: code === 2 ? '>=' : '<', value: code === 0 ? normal : busy },
    }),
  }
}
export async function queues(args, request = get) {
  const { from, to, traveller, lang } = args
  if (![from, to].includes('hk') || from === to)
    return {
      error: pick(lang, [
        '请选择往返香港的路线',
        '請選擇往返香港的路線',
        'Select travel to or from Hong Kong',
        '香港を発着地の一方に指定してください',
        '출발지나 도착지 중 한 곳을 홍콩으로 지정하세요.',
      ]),
    }
  const field = from === 'hk' ? 'depQueue' : 'arrQueue'
  const source =
    'https://secure1.info.gov.hk/immd/mobileapps/2bb9ae17/data/CPQueueTime' +
    (traveller === 'resident' ? 'R' : 'V') +
    '.json'
  const base = compare({ from, to, lang })
  const answer = {
    ...base,
    traveller,
    field,
    queueSource: source,
    queueNote: pick(lang, [
      '只反映香港一侧的等候情况，非精确分钟数。',
      '只反映香港一側的等候情況，並非精確分鐘數。',
      'Hong Kong side only. Typical bands, not precise waits.',
      '香港側の待ち時間の目安です。実測値ではありません。',
      '홍콩 측 심사 대기 시간의 대략적인 범위입니다.',
    ]),
  }
  try {
    const { data, fetchedAt, lastModified } = await request(source)
    answer.fetchedAt = fetchedAt
    answer.lastModified = lastModified
    if (lastModified && Date.now() - Date.parse(lastModified) > 45 * 60000) throw Error('stale')
    const results = base.results.map((row) => ({
      ...row,
      queue: interpret(data[row.code]?.[field], traveller, lang),
    }))
    if (!results.some((row) => row.queue.code !== undefined)) throw Error('schema')
    return { ...answer, results }
  } catch {
    return { ...answer, queueUnavailable: true, queueWarning: pick(lang, missing) }
  }
}
export const stations = {
  ADM: ['金钟', '金鐘', 'Admiralty', '金鐘', '애드미럴티'],
  EXC: ['会展', '會展', 'Exhibition Centre', '会展', '전시센터'],
  HUH: ['红磡', '紅磡', 'Hung Hom', '紅磡', '훙함'],
  MKK: ['旺角东', '旺角東', 'Mong Kok East', '旺角東', '몽콕이스트'],
  KOT: ['九龙塘', '九龍塘', 'Kowloon Tong', '九龍塘', '카오룽통'],
  TAW: ['大围', '大圍', 'Tai Wai', '大囲', '타이와이'],
  SHT: ['沙田', '沙田', 'Sha Tin', '沙田', '샤틴'],
  FOT: ['火炭', '火炭', 'Fo Tan', '火炭', '포탄'],
  RAC: ['马场', '馬場', 'Racecourse', '競馬場', '경마장'],
  UNI: ['大学', '大學', 'University', '大学', '유니버시티'],
  TAP: ['大埔墟', '大埔墟', 'Tai Po Market', '大埔墟', '타이포마켓'],
  TWO: ['太和', '太和', 'Tai Wo', '太和', '타이워'],
  FAN: ['粉岭', '粉嶺', 'Fanling', '粉嶺', '판링'],
  SHS: ['上水', '上水', 'Sheung Shui', '上水', '셩수이'],
  LOW: ['罗湖', '羅湖', 'Lo Wu', '羅湖', '로우'],
  LMC: ['落马洲', '落馬洲', 'Lok Ma Chau', '落馬洲', '록마차우'],
}
export async function trains({ station, lang }, request = get) {
  const source =
    'https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=EAL&sta=' + station + '&lang=en'
  const label = (code) => (Object.hasOwn(stations, code) ? pick(lang, stations[code]) : code)
  try {
    const { data, fetchedAt } = await request(source)
    const service = data.data?.['EAL-' + station]
    if (!service || String(data.status) === '0') throw Error('service')
    const asOf = service.curr_time || data.curr_time
    const epoch = Date.parse(asOf?.replace(' ', 'T') + '+08:00')
    if (!Number.isFinite(epoch) || Math.abs(Date.now() - epoch) > 10 * 60000) throw Error('stale')
    const arrivals = ['UP', 'DOWN'].flatMap((direction) =>
      (service[direction] ?? [])
        .slice(0, 4)
        .filter((item) => item.time && item.dest)
        .map((item) => ({
          direction,
          time: item.time,
          platform: item.plat,
          destination: label(item.dest),
          destinationCode: item.dest,
          borderCode: { LOW: 'LWS', LMC: 'LSC' }[item.dest] ?? null,
        })),
    )
    return {
      station,
      name: label(station),
      source,
      fetchedAt,
      asOf,
      timezone: 'Asia/Hong_Kong',
      arrivals,
      note: pick(lang, [
        '仅为近期到站预报，不是末班车时刻表。',
        '僅為近期到站預報，並非尾班車時間表。',
        'Upcoming arrivals only. No last-train inference.',
        '直近の到着予報です。終電の判定には使えません。',
        '곧 도착할 열차 예보입니다. 막차 시각은 별도로 확인하세요.',
      ]),
    }
  } catch {
    return { error: pick(lang, missing), source }
  }
}
