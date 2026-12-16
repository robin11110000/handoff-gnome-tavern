import { address, chainId, itemId, itemName, packagePath, realmUrl, rpc } from './handoff.mjs';

const get = (id) => document.getElementById(id);
let account = null;
let record = null;
let recordRequest;
let busy = false;

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(text, action, signs = false) {
  const node = element('button', text);
  node.type = 'button';
  node.className = 'button secondary';
  if (action) node.addEventListener('click', action);
  if (signs) {
    node.dataset.sign = '';
    node.disabled = busy;
  }
  return node;
}

function setBusy(value) {
  busy = value;
  for (const control of document.querySelectorAll('[data-sign], #connect')) control.disabled = value;
}

async function read(params, signal) {
  const response = await fetch(`/api/items?${new URLSearchParams(params)}`, { signal });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Could not read the Onyx realm.');
  return result;
}

async function refreshItems() {
  get('refresh').disabled = true;
  get('items-status').textContent = 'Loading Onyx records…';
  try {
    const { items } = await read({});
    get('items').replaceChildren(...items.map(({ id, name }) => {
      const row = element('li');
      row.append(button(name, () => openItem(id)), element('small', id));
      return row;
    }));
    get('items-status').textContent = items.length ? '' : 'No equipment has been registered on Onyx yet.';
  } catch (error) {
    get('items-status').textContent = error.message;
  } finally {
    get('refresh').disabled = false;
  }
}

async function openItem(id, page = 1) {
  id = id.trim();
  if (!itemId.test(id)) {
    get('record-status').textContent = 'Use 3–32 lowercase letters, numbers, or internal hyphens.';
    return;
  }
  recordRequest?.abort();
  const request = new AbortController();
  recordRequest = request;
  record = null;
  get('record').hidden = true;
  get('lookup-id').value = id;
  get('record-status').textContent = 'Reading the item from Onyx…';
  const url = new URL(location.href);
  url.searchParams.set('item', id);
  url.hash = 'app';
  history.replaceState(null, '', url);

  try {
    const item = await read({ id, page }, request.signal);
    if (request.signal.aborted) return;
    record = item;
    get('record-status').textContent = '';
    showRecord(item);
  } catch (error) {
    if (!request.signal.aborted) get('record-status').textContent = error.message;
  }
}

function showRecord(item) {
  get('item-title').textContent = item.name;
  get('realm-item').href = `${realmUrl}:${item.id}${item.page > 1 ? `/${item.page}` : ''}`;
  get('item-custodian').querySelector('dd').textContent = item.custodian;
  get('item-pending').textContent = item.pending
    ? `Proposal ${item.pending.number} is waiting for ${item.pending.to}.`
    : 'No pending handoff.';
  const rows = item.history.map(({ outcome, number, from, to }) => {
    const row = element('li');
    row.append(element('strong', `${outcome} · Proposal ${number}`), element('small', `${from} → ${to}`));
    return row;
  });
  if (item.registeredBy) {
    const row = element('li');
    row.append(element('strong', 'Registered'), element('small', item.registeredBy));
    rows.push(row);
  }
  get('item-history').replaceChildren(...rows);
  const pages = [];
  if (item.page > 1) pages.push(button('Newer records', () => openItem(item.id, item.page - 1)));
  if (item.hasOlder) pages.push(button('Older records', () => openItem(item.id, item.page + 1)));
  get('history-pages').replaceChildren(...pages);
  get('record').hidden = false;
  showActions();
}

function showActions() {
  const actions = get('item-actions');
  actions.replaceChildren();
  if (!record || account?.chainId !== chainId) return;
  const { id, pending, custodian } = record;

  if (!pending && account.address === custodian) {
    const form = element('form');
    const label = element('label', 'Receiving wallet');
    const field = element('input');
    field.required = true;
    field.placeholder = 'g1…';
    field.maxLength = 40;
    field.spellcheck = false;
    label.append(field);
    const submit = button('Propose handoff', null, true);
    submit.type = 'submit';
    form.append(label, submit);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const recipient = field.value.trim();
      if (!address.test(recipient) || recipient === custodian) {
        get('tx-status').textContent = 'Enter a different receiving wallet with a valid g1 address.';
        return;
      }
      send('Propose', [id, recipient], form, custodian);
    });
    actions.append(form);
  }
  if (pending && account.address === pending.to) {
    const args = [id, pending.number];
    actions.append(button('Accept handoff', () => send('Accept', args, null, pending.to), true),
      button('Decline handoff', () => send('Decline', args, null, pending.to), true));
  }
  if (pending && account.address === custodian) {
    actions.append(button('Cancel proposal', () => send('Cancel', [id, pending.number], null, custodian), true));
  }
}

async function refreshAccount() {
  if (typeof window.adena?.GetAccount !== 'function') return null;
  const result = await window.adena.GetAccount();
  account = result.status === 'success' && address.test(result.data?.address) ? result.data : null;
  if (account) {
    get('connect').textContent = 'Refresh wallet';
    get('wallet-status').textContent = account.chainId === chainId
      ? `Connected on Onyx · ${account.address}`
      : `Switch to Onyx (${chainId}) in Adena and refresh. Onyx RPC ${rpc}`;
  }
  showActions();
  return account;
}

async function connect() {
  if (!window.adena) {
    const link = element('a', 'Get Adena');
    link.href = 'https://www.adena.app/';
    get('wallet-status').replaceChildren('Adena was not detected. ', link, ' or open the realm in gnoweb.');
    return;
  }
  if (await refreshAccount()) return;
  const result = await window.adena.AddEstablish('Handoff');
  if (result.status !== 'success' && result.type !== 'ALREADY_CONNECTED') {
    throw new Error(result.message || 'Wallet connection was declined.');
  }
  if (!await refreshAccount()) throw new Error('Unlock or select an account in Adena, then connect again.');
}

async function send(func, args, form = null, expectedSigner = null) {
  if (busy) return;
  setBusy(true);
  get('tx-status').textContent = '';
  try {
    await connect();
    if (!account) return;
    if (account.chainId !== chainId) throw new Error('Switch Adena to Onyx before signing.');
    if (expectedSigner && account.address !== expectedSigner) {
      throw new Error('The active wallet changed. Use the authorized wallet for this handoff.');
    }
    get('tx-status').textContent = 'Review the transaction in Adena.';
    const result = await window.adena.DoContract({ messages: [{
      type: '/vm.m_call',
      value: { caller: account.address, send: '', pkg_path: packagePath, func, args },
    }] });
    if (result.status !== 'success') throw new Error(result.message || 'Adena did not submit the transaction.');
    const receipts = [result.data?.checkTx, result.data?.deliverTx];
    const failure = receipts.find((receipt) => receipt?.error || receipt?.Error || Number(receipt?.code) > 0);
    if (failure) throw new Error(failure.log || failure.Log || 'Onyx rejected the transaction.');
    get('tx-status').textContent = 'Transaction submitted. Refresh to check the confirmed on-chain record.';
    form?.reset();
    await Promise.all([refreshItems(), openItem(args[0])]);
  } catch (error) {
    get('tx-status').textContent = error.message;
  } finally {
    setBusy(false);
  }
}

get('connect').addEventListener('click', async () => {
  setBusy(true);
  try { await connect(); }
  catch (error) { get('wallet-status').textContent = error.message; }
  finally { setBusy(false); }
});
get('refresh').addEventListener('click', () => {
  refreshItems();
  if (get('lookup-id').value) openItem(get('lookup-id').value, record?.page ?? 1);
});
get('lookup').addEventListener('submit', (event) => {
  event.preventDefault();
  openItem(new FormData(event.currentTarget).get('id'));
});
get('register').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const id = data.get('id').trim();
  const name = data.get('title').trim();
  if (!itemId.test(id) || !itemName.test(name)) {
    get('tx-status').textContent = 'Use a lowercase item ID and an equipment name with letters, numbers, spaces, or hyphens.';
    return;
  }
  send('Register', [id, name], form);
});
refreshItems();
const initialItem = new URLSearchParams(location.search).get('item');
if (initialItem) openItem(initialItem);
