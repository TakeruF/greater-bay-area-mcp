import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import meta from './package.json' with { type: 'json' }

const at = '2027-01-01T02:00'
const calls = [
  [
    'compare_crossings',
    { from: 'hk', to: 'sz', at },
    (d) => d.results.some((x) => x.code === 'LWS' && x.scheduledOpen),
  ],
  ['get_bridge_bus', { from: 'zh', to: 'hk', at }, (d) => d.currency === 'CNY' && d.adult === 63],
  ['plan_crossing', { from: 'hk', to: 'sz', at, openOnly: true }, (d) => d.results.length > 0],
  [
    'search_mainland_trains',
    { to: '广州南', at: '2027-01-02T09:00', preview: true },
    (d) => d.routes.length === 3,
  ],
]
if (process.argv.includes('--live')) {
  const date = new Date(Date.now() + 32 * 3600000).toISOString().slice(0, 10)
  calls.push(
    [
      'get_border_queues',
      { from: 'hk', to: 'sz', traveller: 'visitor' },
      (d) => !d.queueUnavailable && d.results.some((x) => x.queue?.code !== undefined),
    ],
    ['get_east_rail', { station: 'ADM' }, (d) => !!d.asOf && Array.isArray(d.arrivals)],
    [
      'search_mainland_trains',
      {
        to: '广州南',
        toScope: 'station',
        at: date + 'T09:00',
        options: [{ via: 'west_kowloon' }],
        limitPerRoute: 1,
      },
      (d) => d.routes[0].status === 'searched',
    ],
  )
}
const target = process.env.MCP_URL
let server
let url
let token
if (target) {
  url = new URL(target)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === '127.0.0.1'))
    throw Error('Use HTTPS or a local loopback endpoint')
  token = process.env.MCP_TOKEN
} else {
  const { localServer } = await import('./src/local.js')
  token = randomBytes(32).toString('hex')
  server = localServer({ MCP_TOKEN: token })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  url = new URL('http://127.0.0.1:' + server.address().port + '/mcp')
}

const client = new Client(
  { name: 'smoke', version: meta.version },
  { versionNegotiation: { mode: 'auto' } },
)
try {
  await client.connect(
    new StreamableHTTPClientTransport(url, {
      requestInit: {
        redirect: 'error',
        headers: token ? { Authorization: 'Bearer ' + token } : {},
      },
    }),
  )
  const identity = client.getServerVersion()
  if (identity?.name !== meta.name || identity.version !== meta.version)
    throw Error('Unexpected MCP server or version')
  const { tools } = await client.listTools()
  console.log(
    identity.name,
    identity.version,
    client.getNegotiatedProtocolVersion(),
    tools.length,
    'tools',
  )
  if (tools.length !== 6 || !tools.every((t) => t.annotations?.readOnlyHint))
    throw Error('Unexpected tools')
  for (const [name, args, check] of calls) {
    try {
      const result = await client.callTool({ name, arguments: args }, { timeout: 45000 })
      const data = result.structuredContent
      if (result.isError || !data || !check(data)) {
        console.error(
          name,
          'unavailable',
          data?.routes?.[0]?.reason || data?.routes?.[0]?.status || '',
          data?.routes?.[0]?.upstream ?? '',
        )
        process.exitCode = 1
      } else console.log(name, 'OK')
    } catch {
      console.error(name, 'call failed')
      process.exitCode = 1
    }
  }
} finally {
  await client.close()
  server?.close()
}
