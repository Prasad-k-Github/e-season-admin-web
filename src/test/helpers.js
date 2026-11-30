import { vi } from 'vitest';

/** Replaces fetch. routes: { 'GET /api/x': (body, url) => data | { status, body } }. Unknown routes answer 404. */
export function mockApi(routes) {
  const calls = [];
  globalThis.fetch = vi.fn(async (url, opts = {}) => {
    const u = new URL(url);
    const key = `${opts.method || 'GET'} ${u.pathname}`;
    const body = !opts.body ? undefined
      : (typeof FormData !== 'undefined' && opts.body instanceof FormData)
        ? Object.fromEntries([...opts.body.entries()].map(([k, v]) => [k, typeof v === 'string' ? v : `file:${v.name}`]))
        : JSON.parse(opts.body);
    calls.push({ key, body, search: u.search });
    const handler = routes[key];
    if (!handler) return new Response(JSON.stringify({ error: { code: 'not_found', message: `no mock for ${key}` } }), { status: 404 });
    const out = await handler(body, u);
    const status = out && out.__status ? out.__status : 200;
    return new Response(JSON.stringify(out && out.__status ? out.body : out), { status, headers: { 'content-type': 'application/json' } });
  });
  return calls;
}

export const fail = (status, code, message) => ({ __status: status, body: { error: { code, message } } });

export function signIn(role, fullName = 'Test User') {
  sessionStorage.setItem('eseason_staff', JSON.stringify({ token: 't', staff: { id: 's1', fullName, role } }));
}
