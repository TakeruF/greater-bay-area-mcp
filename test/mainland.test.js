import { test } from 'node:test'
import assert from 'node:assert/strict'
import { z } from 'zod'
import { mainland, fields } from '../src/mainland.js'
import { Rail12306Provider } from '../vendor/rail.mjs'
const now = new Date('2026-12-26T02:00:00Z')
const args = (extra = {}) => ({
  ...z.object(fields).parse({ to: '广州', at: '2026-12-28T09:00', ...extra }),
  lang: 'ja',
})
const stations = [
  ['香港西九龙', 'XJA', '香港'],
  ['深圳北', 'IOQ', '深圳'],
  ['福田', 'NZQ', '深圳'],
  ['广州', 'GZQ', '广州'],
  ['广州南', 'IZQ', '广州'],
  ['广州东', 'GGQ', '广州'],
  ['深圳', 'SZQ', '深圳'],
]
const testProvider = (journeys) => ({
  searchStations: async (q) =>
    stations.filter((x) => x.includes(q)).map(([name, code, city]) => ({ name, code, city })),
  groupedQuery: journeys,
})
function row(from, amount, available = true) {
  return {
    trainNumber: 'DEMO',
    departureStation: from.name,
    arrivalStation: '广州南',
    departureTime: '11:00',
    arrivalTime: '11:45',
    durationMinutes: 45,
    seatClasses: [
      {
        seatClass: 'first_class',
        fare: { currency: 'CNY', amount: 210 },
        availability: { status: 'available' },
      },
      {
        seatClass: 'second_class',
        fare: { currency: 'CNY', amount },
        availability: { status: available ? 'available' : 'waitlist' },
      },
    ],
  }
}
test('offline plan, different check-in times, closed border and year rollover', async () => {
  const r = await mainland(
    args({
      preview: true,
      options: [
        { via: 'west_kowloon' },
        { via: 'futian', at: '2026-12-31T22:31' },
        { via: 'luohu', at: '2026-12-31T23:30' },
      ],
    }),
  )
  assert.equal(r.routes[0].earliest, '2026-12-28T10:00')
  assert.equal(r.routes[1].status, 'closed')
  assert.equal(r.routes[2].earliest, '2027-01-01T00:45')
})
test('3 routes sorted by fares without mixing seat availability', async () => {
  const provider = testProvider(async (from) => [
    row(from, { XJA: 160, NZQ: 75, IOQ: 65 }[from.code], from.code !== 'IOQ'),
  ])
  const r = await mainland(args({ seatClass: 'second_class', onlyAvailable: true, sort: 'fare' }), {
    now,
    provider,
  })
  assert.deepEqual(
    r.results.map((x) => x.lowestQuotedCNY),
    [75, 160],
  )
  assert.equal(r.results[0].via, 'futian')
})
test('rate limiting halts further calls and preserves partial results', async () => {
  let called = 0
  const provider = testProvider(async (from) => {
    if (++called > 1) throw Object.assign(new Error('private'), { code: 'RATE_LIMITED' })
    return [row(from, 80)]
  })
  const r = await mainland(args(), { provider, now })
  assert.equal(r.partial, true)
  assert.equal(called, 2)
  assert.equal(r.results.length, 1)
  assert.ok(!JSON.stringify(r).includes('private'))
  assert.equal(r.routes.at(-1).status, 'skipped')
})
test('outside sales window never sends requests or implies no service', async () => {
  const r = await mainland(args({ at: '2027-02-15T08:00' }), { now, provider: {} })
  assert.ok(r.error)
  assert.ok(r.routes.every((x) => x.status === 'not_on_sale'))
})
test('midnight journey keeps date, morning cutoff rejects early train', async () => {
  const provider = testProvider(async (from) => [
    row(from, 110),
    { ...row(from, 95), departureTime: '23:00', arrivalTime: '00:15', durationMinutes: 75 },
  ])
  const r = await mainland(args({ at: '2026-12-31T13:00', options: [{ via: 'shenzhen_north' }] }), {
    now,
    provider,
  })
  assert.deepEqual(
    r.results.map((x) => x.arrival),
    ['2027-01-01T00:15'],
  )
})
test('China Rail parser and request sequence preserve city endpoints, filter unrelated stations', async () => {
  const list = stations
    .map(([name, code, city]) => '@abc|' + name + '|' + code + '|py|xx|0||' + city)
    .join('')
  function raw(from, to) {
    const f = Array(40).fill('')
    Object.assign(f, {
      3: 'G123',
      4: from,
      5: to,
      6: from,
      7: to,
      8: '11:05',
      9: '12:15',
      10: '01:10',
      30: '有',
      39: 'O007450000',
    })
    return f.join('|')
  }
  const provider = new Rail12306Provider(
    async (url) => {
      const u = new URL(url)
      if (u.pathname.endsWith('station_name.js'))
        return new Response("var station_names ='" + list + "'")
      if (u.pathname.endsWith('init'))
        return new Response('ok', { headers: { 'set-cookie': 'test=fixture; Path=/' } })
      assert.equal(u.searchParams.get('leftTicketDTO.from_station'), 'XJA')
      return Response.json({
        status: true,
        data: {
          result: [raw('XJA', 'IZQ'), raw('XJA', 'GGQ'), raw('IOQ', 'IZQ'), raw('XJA', 'SZQ')],
        },
      })
    },
    () => now,
  )
  const r = await mainland(args({ options: [{ via: 'west_kowloon' }] }), { provider, now })
  assert.deepEqual(
    r.results.map((x) => x.to),
    ['广州南', '广州东'],
  )
  assert.equal(r.results[0].lowestQuotedCNY, 74.5)
  const station = await mainland(
    args({ options: [{ via: 'west_kowloon' }], to: '广州南', toScope: 'station' }),
    { provider, now },
  )
  assert.deepEqual(
    station.results.map((x) => x.to),
    ['广州南'],
  )
})
