import { test } from 'node:test'
import assert from 'node:assert/strict'
import { plan } from '../src/plan.js'
import { langs } from '../src/crossings.js'
const a = { from: 'hk', to: 'sz', lang: 'ko', at: '2026-12-31T23:30' }
test('access links, modes, closing buffers and cross-year extensions', async () => {
  const { results } = await plan(a)
  assert.equal(results.find((x) => x.code === 'LWS').closesInMinutes, 210)
  assert.equal(results.find((x) => x.code === 'SBC').closesInMinutes, 1470)
  assert.equal(results.find((x) => x.code === 'HGP').closesInMinutes, null)
  const b = await plan({ ...a, openOnly: true, at: '2027-01-01T02:45', bufferMinutes: 20 })
  assert.deepEqual(
    b.results.map((x) => x.code),
    ['HGP', 'SBC'],
  )
  assert.equal(b.results[0].name, '황강')
  const c = await plan({
    ...a,
    mode: 'rail',
    at: '2026-12-30T22:00',
    openOnly: true,
    bufferMinutes: 30,
  })
  assert.deepEqual(
    c.results.map((x) => x.code),
    ['LWS'],
  )
})
test('both directions, all ports in five languages, bridge bus fares and overnight walk', async () => {
  for (const lang of langs) {
    for (const [from, to] of [
      ['sz', 'hk'],
      ['hk', 'sz'],
      ['mo', 'zh'],
      ['zh', 'mo'],
      ['mo', 'hk'],
      ['hk', 'mo'],
      ['zh', 'hk'],
      ['hk', 'zh'],
    ]) {
      const r = await plan({ from, to, lang, at: '2026-12-27T00:30', includeRestricted: true })
      assert.ok(r.note)
      assert.ok(r.results.every((x) => x.access.label && x.name && x.access.sources.length))
      for (const x of r.results) {
        if (x.code === 'GON') assert.equal(x.closesInMinutes, 30)
        if (x.code === 'HZM') assert.equal(x.shuttle.adult, from === 'zh' ? 63 : 70)
      }
    }
  }
})
test('current East Rail associations and Hong Kong immigration directions are independent', async () => {
  const now = new Date(Date.now() + 28800000).toISOString().slice(0, 19).replace('T', ' ')
  const request = async (url) =>
    url.includes('getSchedule')
      ? {
          data: {
            status: 1,
            data: {
              'EAL-ADM': {
                curr_time: now,
                UP: [
                  { dest: 'LOW', time: now },
                  { dest: 'SHS', time: now },
                ],
              },
            },
          },
        }
      : { data: { LWS: { depQueue: 1, arrQueue: 0 } } }
  const args = { ...a, at: undefined, station: 'ADM', traveller: 'visitor' }
  const r = await plan(args, request)
  const lw = r.results.find((x) => x.code === 'LWS')
  assert.equal(lw.nextDirect.length, 1)
  assert.equal(lw.queue.status, '혼잡')
  assert.equal(lw.nextDirect[0].destination, '로우')
  const fail = await plan(args, async () => {
    throw Error()
  })
  assert.ok(fail.immigration.warning && fail.eastRail.warning && fail.results.length)
})
test('future arrival never attaches current observations', async () => {
  let called = false
  const r = await plan({ ...a, traveller: 'visitor' }, async () => {
    called = true
  })
  assert.ok(r.error)
  assert.equal(called, false)
})
