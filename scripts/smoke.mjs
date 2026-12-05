#!/usr/bin/env node
// End-to-end check of the main rules against a running server (local or JCloud). Needs the seeded accounts.
//   node scripts/smoke.mjs <base-url> <user-password> <admin-password>
// Exit code 1 if any scenario fails. Creates one outfit per run (title "smoke-<time>").
const [base, userPw, adminPw] = process.argv.slice(2)
if (!base || !userPw || !adminPw) {
  console.error('usage: node scripts/smoke.mjs <base-url> <user-password> <admin-password>')
  process.exit(2)
}

async function call(method, path, { token, json } = {}) {
  const res = await fetch(base.replace(/\/$/, '') + path, {
    method,
    headers: {
      ...(json ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: json ? JSON.stringify(json) : undefined,
  })
  const text = await res.text()
  let body
  try {
    body = text ? JSON.parse(text) : undefined
  } catch {
    body = text
  }
  return { status: res.status, body }
}

const login = async (username, password) => (await call('POST', '/api/auth/login', { json: { username, password } })).body?.token
const results = []
function check(name, expected, actual) {
  const ok = expected === actual
  results.push(ok)
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  (expected ${expected}, got ${actual})`)
}

const html = await fetch(base.replace(/\/$/, '') + '/login').then(async (r) => [r.status, (await r.text()).includes('<div id="root">')])
check('health', 200, (await call('GET', '/api/health')).status)
check('SPA route /login serves the app', 'true', String(html[0] === 200 && html[1]))
check('API without token', 401, (await call('GET', '/api/outfits/mine')).status)
check('login with wrong password', 401, (await call('POST', '/api/auth/login', { json: { username: 'user1', password: 'wrong-password' } })).status)

const t1 = await login('user1', userPw)
const t2 = await login('user2', userPw)
const ta = await login('admin', adminPw)
check('login user1/user2/admin', 'true', String(Boolean(t1 && t2 && ta)))

const item = { category: 'TOP', title: 'demo', imageUrl: '/demo/top-1.png', linkUrl: null, price: 1000, x: 0.5, y: 0.3, scale: 1 }
const created = await call('POST', '/api/outfits', { token: t1, json: { title: `smoke-${Date.now()}`, items: [item] } })
check('create outfit (DRAFT)', 201, created.status)
const id = created.body?.id
check('invalid coordinates rejected', 400, (await call('PUT', `/api/outfits/${id}`, { token: t1, json: { title: 'x', items: [{ ...item, x: 5 }] } })).status)
check('other user cannot edit', 403, (await call('PUT', `/api/outfits/${id}`, { token: t2, json: { title: 'x', items: [item] } })).status)
check('other user cannot see a draft', 404, (await call('GET', `/api/outfits/${id}`, { token: t2 })).status)
check('publish', 200, (await call('POST', `/api/outfits/${id}/publish`, { token: t1 })).status)
check('edit after publish rejected', 409, (await call('PUT', `/api/outfits/${id}`, { token: t1, json: { title: 'x', items: [item] } })).status)
check('delete after publish rejected', 409, (await call('DELETE', `/api/outfits/${id}`, { token: t1 })).status)
check('own outfit cannot be liked', 403, (await call('POST', `/api/outfits/${id}/like`, { token: t1 })).status)
check('like', 201, (await call('POST', `/api/outfits/${id}/like`, { token: t2 })).status)
check('second like is a duplicate', 409, (await call('POST', `/api/outfits/${id}/like`, { token: t2 })).status)
check('copy', 201, (await call('POST', `/api/outfits/${id}/copy`, { token: t2 })).status)
check('non-owner non-admin cannot hide', 403, (await call('POST', `/api/outfits/${id}/hide`, { token: t2 })).status)
check('admin hides', 200, (await call('POST', `/api/outfits/${id}/hide`, { token: ta })).status)
check('hidden outfit disappears for others', 404, (await call('GET', `/api/outfits/${id}`, { token: t2 })).status)

const failed = results.filter((r) => !r).length
console.log(failed ? `\n${failed} scenario(s) FAILED` : `\nall ${results.length} scenarios passed`)
process.exit(failed ? 1 : 0)
