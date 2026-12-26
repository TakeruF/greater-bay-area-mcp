import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { localServer } from '../src/local.js'
import { onRequest } from '../cloud-functions/mcp.js'
import meta from '../package.json' with { type: 'json' }

const token = randomBytes(32).toString('hex')
const auth = { Authorization: 'Bearer ' + token }
const endpoint = 'https://example.org/mcp'
const env = { MCP_TOKEN: token, MCP_PUBLIC: 'false' }
const headers = {
  ...auth,
  accept: 'application/json, text/event-stream',
  'content-type': 'application/json',
}
const post = (body, extra = {}) =>
  onRequest({
    env,
    request: new Request(endpoint, { method: 'POST', headers: { ...headers, ...extra }, body }),
  })

test('access is closed by default, token wins over public mode, origin is validated', async () => {
  const send = (config, h = {}) =>
    onRequest({ env: config, request: new Request(endpoint, { headers: h }) })
  assert.equal((await send({ MCP_TOKEN: '', MCP_PUBLIC: 'false' })).status, 503)
  assert.equal((await send({ MCP_TOKEN: 'short', MCP_PUBLIC: 'true' })).status, 503)
  const refused = await send(env)
  assert.equal(refused.status, 401)
  assert.match(refused.headers.get('www-authenticate'), /^Bearer/)
  assert.equal(
    (await send({ ...env, MCP_PUBLIC: 'true' }, { authorization: 'Bearer ' + '0'.repeat(64) }))
      .status,
    401,
  )
  assert.equal((await send(env, { ...auth, origin: 'https://example.org.invalid' })).status, 403)
  assert.equal((await send(env, { ...auth, origin: 'null' })).status, 403)
  for (const reply of [
    await send(env, { ...auth, origin: 'https://example.org' }),
    await send({ MCP_TOKEN: '', MCP_PUBLIC: 'true' }),
  ]) {
    assert.equal(reply.status, 405)
    assert.equal(reply.headers.get('cache-control'), 'no-store')
  }
})
test('refuse malformed, oversized and inconsistent requests', async () => {
  assert.equal((await post('{')).status, 400)
  assert.equal((await post(JSON.stringify('x'.repeat(65537)))).status, 413)
  const mismatch = await post(
    JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/list',
      params: {
        _meta: {
          'io.modelcontextprotocol/protocolVersion': '2026-07-28',
          'io.modelcontextprotocol/clientCapabilities': {},
        },
      },
    }),
    { 'Mcp-Protocol-Version': '2026-07-28', 'Mcp-Method': 'tools/call' },
  )
  assert.equal(mismatch.status, 400)
  assert.equal((await mismatch.json()).error.code, -32020)
})

async function listen(t) {
  const server = localServer(env)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.close()
    server.closeAllConnections()
  })
  return 'http://127.0.0.1:' + server.address().port + '/mcp'
}
async function connect(url, mode) {
  const client = new Client({ name: 'integration', version: '1' }, { versionNegotiation: { mode } })
  await client.connect(
    new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers: auth } }),
  )
  return client
}
const example = {
  name: 'compare_crossings',
  arguments: { from: 'hk', to: 'sz', at: '2027-01-01T02:00' },
}
const read = (value) => value.results[0].name
const expected = ['羅湖', '罗湖']
const invalid = { ...example.arguments, at: '2026-02-29T01:00' }
for (const [mode, revision] of [
  ['auto', '2026-07-28'],
  ['legacy', '2025-11-25'],
]) {
  test(
    'Streamable HTTP ' + revision + ' lists tools, validates input and isolates languages',
    { timeout: 12000 },
    async (t) => {
      const url = await listen(t)
      await Promise.all(
        ['zh-HK', 'zh-CN'].map(async (lang, i) => {
          const client = await connect(url + '?lang=' + lang, mode)
          try {
            assert.equal(client.getNegotiatedProtocolVersion(), revision)
            assert.equal(client.getServerVersion().version, meta.version)
            const { tools } = await client.listTools()
            assert.equal(tools.length, 6)
            assert.ok(tools.every((x) => x.annotations.readOnlyHint))
            const response = await client.callTool(example)
            assert.ok(!response.isError)
            assert.equal(read(response.structuredContent), expected[i])
            assert.deepEqual(JSON.parse(response.content[0].text), response.structuredContent)
            const bad = await client.callTool({ name: example.name, arguments: invalid })
            assert.equal(bad.isError, true)
          } finally {
            await client.close()
          }
        }),
      )
    },
  )
}
test('HTTP calls distinguish upstream data from a failed live query', async (t) => {
  const url = await listen(t)
  const client = await connect(url, 'auto')
  const original = globalThis.fetch
  let online = true
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const u = new URL(input.url ?? input)
    if (u.hostname === '127.0.0.1') return original(input, init)
    if (!online) throw Error('sensitive details', { cause: { code: 'ENOTFOUND' } })
    if (u.hostname === 'secure1.info.gov.hk') return Response.json({ LWS: { depQueue: 1 } })
    if (u.hostname === 'rt.data.gov.hk') {
      const now = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 19).replace('T', ' ')
      return Response.json({
        status: 1,
        data: { 'EAL-ADM': { curr_time: now, UP: [{ dest: 'LOW', time: now }] } },
      })
    }
    throw Error('Unexpected request')
  })
  try {
    const queues = () =>
      client.callTool({
        name: 'get_border_queues',
        arguments: { from: 'hk', to: 'sz', traveller: 'visitor' },
      })
    const trains = () => client.callTool({ name: 'get_east_rail', arguments: { station: 'ADM' } })
    assert.equal(
      (await queues()).structuredContent.results.find((x) => x.code === 'LWS').queue.code,
      1,
    )
    assert.equal((await trains()).structuredContent.arrivals[0].borderCode, 'LWS')
    online = false
    assert.equal((await queues()).structuredContent.queueUnavailable, true)
    assert.equal((await trains()).isError, true)
    const date = new Date(Date.now() + 32 * 3600000).toISOString().slice(0, 10)
    const result = await client.callTool({
      name: 'search_mainland_trains',
      arguments: { to: '广州南', at: date + 'T09:00' },
    })
    assert.ok(result.isError)
    assert.ok(result.structuredContent.partial)
    assert.deepEqual(result.structuredContent.routes[0].upstream, {
      stage: 'stations',
      network: 'ENOTFOUND',
    })
    assert.ok(!JSON.stringify(result).includes('sensitive details'))
  } finally {
    await client.close()
  }
})
