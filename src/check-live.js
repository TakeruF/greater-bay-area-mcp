// A single public, read-only check per source. Never accepts or prints credentials.
import { queues, trains } from './live.js'
import { mainland } from './mainland.js'
const tomorrow = new Date(Date.now() + 32 * 3600000).toISOString().slice(0, 10)
const [q, t, r] = await Promise.all([
  queues({ from: 'hk', to: 'sz', lang: 'en', traveller: 'visitor' }),
  trains({ station: 'ADM', lang: 'en' }),
  mainland({
    to: '广州南',
    toScope: 'station',
    at: tomorrow + 'T09:00',
    options: [{ via: 'west_kowloon' }],
    limitPerRoute: 1,
    lang: 'en',
  }),
])
const report = {
  hongKongImmigration: { ok: !q.queueUnavailable, fetchedAt: q.fetchedAt },
  eastRail: { ok: !t.error, asOf: t.asOf },
  chinaRail: {
    ok: r.routes[0].status === 'searched',
    status: r.routes[0].status,
    reason: r.routes[0].reason,
    upstream: r.routes[0].upstream,
  },
}
console.log(JSON.stringify(report, null, 2))
if (Object.values(report).some((x) => !x.ok)) process.exitCode = 1
