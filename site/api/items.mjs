import { itemId, packagePath, rpc } from '../handoff.mjs';

function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function render(path) {
  const response = await fetch(rpc, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 'handoff',
      method: 'abci_query',
      params: { path: 'vm/qrender', data: Buffer.from(`${packagePath}:${path}`).toString('base64') },
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('Onyx RPC failed');
  const { result, error } = await response.json();
  const data = result?.response?.ResponseBase;
  if (error || data?.Error || !data?.Data) throw new Error('Onyx realm query failed');
  return Buffer.from(data.Data, 'base64').toString('utf8');
}

// The deployed v1 realm exposes its public records through Render.
function listItems(text) {
  return Array.from(text.matchAll(/^- \[([A-Za-z0-9 -]+)\]\([^\n]+\) · `([a-z0-9-]+)`$/gm),
    ([, name, id]) => ({ name, id }));
}

function itemDetails(text, id, page) {
  const name = text.match(/^# ([A-Za-z0-9 -]+)\n/)?.[1];
  const custodian = text.match(/\*\*Current custodian\*\*\n\n`(g1[a-z0-9]+)`/)?.[1];
  if (!name || !custodian) throw new Error('Unexpected Handoff realm response');

  const pending = text.match(/^Proposal (\d+) is waiting for `(g1[a-z0-9]+)`\./m);
  const history = Array.from(text.matchAll(/^- \*\*(Accepted|Declined|Canceled)\*\* · proposal (\d+) · `(g1[a-z0-9]+)` → `(g1[a-z0-9]+)`$/gm),
    ([, outcome, number, from, to]) => ({ outcome, number, from, to }));
  const registeredBy = text.match(/^- \*\*Registered\*\* by `(g1[a-z0-9]+)`$/m)?.[1] ?? null;
  return {
    id, name, custodian, page, history, registeredBy,
    pending: pending ? { number: pending[1], to: pending[2] } : null,
    hasOlder: text.includes('[Older records]('),
  };
}

export default {
  async fetch(request) {
    if (request.method !== 'GET') {
      return new Response(null, { status: 405, headers: { Allow: 'GET' } });
    }
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const page = searchParams.get('page') ?? '1';
    if ((id !== null && !itemId.test(id)) || !/^[1-9][0-9]{0,8}$/.test(page)) {
      return json({ error: 'Enter a valid item ID and history page.' }, 400);
    }

    try {
      if (!id) return json({ items: listItems(await render('')) });
      const text = await render(`${id}/${page}`);
      if (text.startsWith('# Item or history page not found\n')) {
        return json({ error: 'No item or history page was found on Onyx.' }, 404);
      }
      return json(itemDetails(text, id, Number(page)));
    } catch {
      return json({ error: 'Onyx could not be reached. Try again shortly.' }, 502);
    }
  },
};
