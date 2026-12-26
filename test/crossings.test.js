import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compare, bridge, langs } from '../src/crossings.js'
import { interpret, queues, trains } from '../src/live.js'
const hk = { from: 'hk', to: 'sz', lang: 'zh-CN', traveller: 'visitor' }
const open = (at, code) => compare({ ...hk, at }).results.find((x) => x.code === code).scheduledOpen
test('passenger hours including exact boundaries, holidays and restrictions', () => {
  assert.ok(!open('2026-12-31T00:00', 'SBC'))
  assert.ok(open('2027-01-01T04:00', 'SBC'))
  assert.ok(open('2027-01-01T02:59', 'LWS'))
  assert.ok(!open('2027-01-01T03:00', 'LWS'))
  assert.ok(!open('2027-01-02T22:30', 'LSC'))
  assert.ok(open('2027-01-02T06:30', 'LSC'))
  const mac = { from: 'zh', to: 'mo', lang: 'en', at: '2027-01-03T00:59' }
  assert.ok(compare(mac).results.find((s) => s.code === 'GON').scheduledOpen)
  assert.ok(!compare(mac).results.some((s) => s.code === 'QM'))
  assert.ok(
    compare({ ...mac, includeRestricted: true }).results.find((s) => s.code === 'QM').restriction,
  )
  assert.ok(compare({ ...mac, from: 'sz' }).error)
})
test('shuttle currency, night rates and invalid pair', () => {
  const a = { ...hk, to: 'mo', at: '2027-02-01T05:59' }
  assert.equal(bridge(a).adult, 70)
  assert.equal(bridge({ ...a, at: '2027-02-01T06:00' }).adult, 65)
  assert.equal(bridge({ ...a, from: 'zh', to: 'hk' }).adult, 63)
  assert.equal(bridge({ ...a, from: 'mo', to: 'hk' }).currency, 'MOP')
  assert.ok(bridge(hk).error)
})
test('ImmD direction, passenger bands, known and unexpected status', async () => {
  const stub = async (source) => ({
    data: { LWS: { arrQueue: 1, depQueue: 2 } },
    fetchedAt: new Date().toISOString(),
  })
  const a = await queues(hk, stub)
  assert.match(a.queueSource, /V.json$/)
  assert.equal(a.results.find((s) => s.code === 'LWS').queue.typicalMinutes.value, 45)
  const b = await queues({ ...hk, from: 'sz', to: 'hk', traveller: 'resident' }, stub)
  assert.match(b.queueSource, /R.json$/)
  assert.equal(b.results.find((s) => s.code === 'LWS').queue.typicalMinutes.value, 30)
  for (const lang of langs) {
    assert.ok(interpret(0, 'visitor', lang).status)
    for (const code of [4, 99, 3, null])
      assert.equal(interpret(code, 'visitor', lang).typicalMinutes, undefined)
  }
})
test('network failure and stale upstream never produce a synthetic queue', async () => {
  for (const request of [
    async () => {
      throw Error()
    },
    async () => ({ data: { LWS: { depQueue: 1 } }, lastModified: '2020-01-01' }),
    async () => ({ data: {} }),
  ]) {
    const a = await queues(hk, request)
    assert.ok(a.queueUnavailable)
    assert.ok(a.results.every((s) => !s.queue))
  }
})
test('East Rail distinguishes Lo Wu and Lok Ma Chau from short turns', async () => {
  const now = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 19).replace('T', ' ')
  const args = { station: 'ADM', lang: 'en' }
  const feed = {
    data: {
      status: 1,
      data: {
        'EAL-ADM': { curr_time: now, UP: ['LOW', 'LMC', 'SHS'].map((dest) => ({ dest, time: now })) },
      },
    },
  }
  assert.deepEqual(
    (await trains(args, async () => feed)).arrivals.map((t) => t.borderCode),
    ['LWS', 'LSC', null],
  )
  assert.ok((await trains(args, async () => ({ data: { status: 0 } }))).error)
})
