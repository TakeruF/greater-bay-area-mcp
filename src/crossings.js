// Passenger clearance only. All times are local to the Greater Bay Area.
export const langs = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']
export const pick = (lang, row) => row[langs.indexOf(lang)]
const hk = 'https://www.immd.gov.hk/eng/contactus/control_points.html'
const mo = 'https://www.cdqq.gov.mo/zh-hant/home-coming/living/transportation/'
const nye = 'https://www.info.gov.hk/gia/general/202612/23/P2026122300193p.htm'
export const stamp = '2026-12-26'
const ports = [
  [
    'LWS',
    'hk',
    'sz',
    '06:30',
    '24:00',
    'rail',
    ['罗湖', '羅湖', 'Lo Wu / Luohu', '羅湖', '로우 / 뤄후'],
  ],
  [
    'LSC',
    'hk',
    'sz',
    '06:30',
    '22:30',
    'rail',
    [
      '落马洲支线 / 福田',
      '落馬洲支線 / 福田',
      'Lok Ma Chau Spur Line / Futian',
      '落馬洲支線・福田',
      '록마차우 지선 / 푸톈',
    ],
  ],
  ['HGP', 'hk', 'sz', '00:00', '24:00', 'road', ['皇岗', '皇崗', 'Huanggang', '皇崗', '황강']],
  [
    'SBC',
    'hk',
    'sz',
    '06:30',
    '24:00',
    'road',
    ['深圳湾', '深圳灣', 'Shenzhen Bay', '深圳湾', '선전만'],
  ],
  [
    'HYW',
    'hk',
    'sz',
    '07:00',
    '22:00',
    'road',
    [
      '香园围 / 莲塘',
      '香園圍 / 蓮塘',
      'Heung Yuen Wai / Liantang',
      '香園囲・蓮塘',
      '헝윈와이 / 롄탕',
    ],
  ],
  [
    'MKT',
    'hk',
    'sz',
    '07:00',
    '22:00',
    'road',
    ['文锦渡', '文錦渡', 'Man Kam To', '文錦渡', '만캄토 / 원진두'],
  ],
  [
    'WKS',
    'hk',
    'sz',
    '06:30',
    '23:30',
    'hsr',
    [
      '香港西九龙（高铁）',
      '香港西九龍（高鐵）',
      'Hong Kong West Kowloon (HSR)',
      '香港西九龍（高速鉄道）',
      '홍콩 웨스트카오룽 고속철도역',
    ],
  ],
  [
    'HZM',
    'hk',
    'mo',
    '00:00',
    '24:00',
    'bridge',
    [
      '港珠澳大桥（港澳）',
      '港珠澳大橋（港澳）',
      'HZMB Hong Kong–Macao',
      '港珠澳大橋（香港・マカオ）',
      '강주아오 대교 (홍콩–마카오)',
    ],
  ],
  [
    'HZM',
    'hk',
    'zh',
    '00:00',
    '24:00',
    'bridge',
    [
      '港珠澳大桥（港珠）',
      '港珠澳大橋（港珠）',
      'HZMB Hong Kong–Zhuhai',
      '港珠澳大橋（香港・珠海）',
      '강주아오 대교 (홍콩–주하이)',
    ],
  ],
  [
    'GON',
    'mo',
    'zh',
    '06:00',
    '01:00',
    'walk',
    ['关闸 / 拱北', '關閘 / 拱北', 'Border Gate / Gongbei', '関閘・拱北', '관자 / 궁베이'],
  ],
  ['HQ', 'mo', 'zh', '00:00', '24:00', 'walk', ['横琴', '橫琴', 'Hengqin', '横琴', '헝친']],
  [
    'ZAM',
    'mo',
    'zh',
    '08:00',
    '22:00',
    'walk',
    [
      '大桥珠澳旅检大厅',
      '大橋珠澳旅檢大廳',
      'HZMB Zhuhai–Macao passenger hall',
      '港珠澳大橋（珠海・マカオ旅客ホール）',
      '강주아오 대교 주하이–마카오 여객 심사장',
    ],
  ],
  ['QM', 'mo', 'zh', '00:00', '24:00', 'walk', ['青茂', '青茂', 'Qingmao', '青茂', '칭마오']],
]
export function localNow() {
  return new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 16)
}
export function isOpen(start, end, time) {
  return start < end ? time >= start && time < end : time >= start || time < end
}
const unsupported = [
  '暂不支持该城市组合',
  '暫不支援此城市組合',
  'City pair outside coverage',
  '対象外の都市の組み合わせです',
  '지원하지 않는 도시 조합입니다.',
]
export function compare({ from, to, at = localNow(), lang, includeRestricted = false }) {
  const time = at.slice(11)
  const matches = ports.filter(([, a, b]) => (a === from && b === to) || (a === to && b === from))
  if (!matches.length) return { error: pick(lang, unsupported) }
  const results = []
  for (const [code, a, , start, end, mode, names] of matches) {
    if (code === 'QM' && !includeRestricted) continue
    const special = ['LWS', 'SBC'].includes(code) && at.startsWith('2027-01-01')
    const open = special ? (code === 'LWS' ? '03:00' : '06:30') : null
    const scheduledOpen = isOpen(start, end, time) || (special && time < open)
    const minute = (value) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3))
    let closesInMinutes = null
    if (scheduledOpen && !(start === '00:00' && end === '24:00')) {
      closesInMinutes = (minute(end) - minute(time) + 1440) % 1440
      if (special && time < open && code === 'LWS') closesInMinutes = 180 - minute(time)
      if (at.startsWith('2026-12-31') && code === 'LWS') closesInMinutes += 180
      if (at.startsWith('2026-12-31') && code === 'SBC') closesInMinutes += 1440
    }
    results.push({
      closesInMinutes,
      code,
      name: pick(lang, names),
      mode,
      regularHours: start + '–' + end,
      scheduledOpen,
      ...(special && { extraWindow: '00:00–' + open, announcement: nye }),
      ...(at.startsWith('2026-12-31') && ['SBC', 'LWS'].includes(code) && { announcement: nye }),
      ...(code === 'QM' && {
        restriction: pick(lang, [
          '仅限符合条件的内地及港澳居民',
          '僅限符合條件的內地及港澳居民',
          'Eligible mainland, Hong Kong and Macao residents only',
          '利用条件を満たす中国本土・香港・マカオ居民に限定',
          '자격 요건을 충족한 중국 본토·홍콩·마카오 주민만 이용할 수 있습니다.',
        ]),
      }),
      source: a === 'hk' ? hk : mo,
    })
  }
  return {
    from,
    to,
    at: at + '+08:00',
    checked: stamp,
    results: results.sort((a, b) => Number(b.scheduledOpen) - Number(a.scheduledOpen)),
    note: pick(lang, [
      '仅比较旅检开放时间，不代表有车、可入境或全程最快。临时调整请查官方公告。',
      '僅比較旅檢開放時間，不代表有車、可入境或全程最快。臨時調整請查官方公告。',
      'Passenger hall hours only. Check special notices, eligibility and transport separately. No journey time estimate.',
      '旅客通関の予定時間です。臨時変更、利用資格、交通機関の運行は別途確認してください。所要時間の比較は含みません。',
      '여객 출입경 심사장 운영 시간입니다. 임시 변경, 이용 자격 및 교통편은 별도로 확인하세요. 전체 이동 시간은 포함되지 않습니다.',
    ]),
  }
}
export function bridge({ from, to, at = localNow(), lang }) {
  if (![from, to].includes('hk') || ![from, to].some((city) => ['mo', 'zh'].includes(city)))
    return { error: pick(lang, unsupported) }
  const night = at.slice(11) < '06:00'
  const [currency, dayFare, nightFare] = {
    zh: ['CNY', 58, 63],
    hk: ['HKD', 65, 70],
    mo: ['MOP', 65, 70],
  }[from]
  return {
    from,
    to,
    at: at + '+08:00',
    checked: stamp,
    currency,
    adult: night ? nightFare : dayFare,
    concession: Math.ceil((night ? nightFare : dayFare) / 2),
    night,
    intervalMinutes: night ? { typical: [15, 30] } : { peak: [5, 5], offPeak: [10, 15] },
    note: pick(lang, [
      '金巴全天运营，票价按出发口岸币种列出，班距仅供参考。',
      '金巴全天營運，票價按出發口岸幣別列出，班距僅供參考。',
      '24-hour bridge shuttle. Fares in local departure currency. Scheduled frequency only.',
      '24時間運行のシャトルバスです。出発地通貨での運賃と運行間隔の目安を表示します。',
      '24시간 운행하는 셔틀버스입니다. 요금은 출발지 통화 기준이며 배차 간격은 참고용입니다.',
    ]),
    sources: [
      'https://wx.hzmbus.com/info/customer/fare.html',
      'https://www.hzmbus.com/message.html?tab=1',
    ],
  }
}
