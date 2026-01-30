const AWACY_JSON_URL =
  'https://raw.githubusercontent.com/AreWeAntiCheatYet/AreWeAntiCheatYet/HEAD/games.json';

const STEAM_PROXY_URL = 'http://localhost:8787/owned-games';

const STATUS_ORDER = [
  'Supported',
  'Running',
  'Planned',
  'Broken',
  'Denied',
  'Unknown',
  'Not in AWACY'
];

const STATUS_COLORS = {
  Supported: 'rgb(54, 162, 235)',
  Running: 'rgb(75, 192, 192)',
  Planned: 'rgb(255, 205, 86)',
  Broken: 'rgb(255, 99, 132)',
  Denied: 'rgb(255, 159, 64)',
  Unknown: 'rgb(201, 203, 207)',
  'Not in AWACY': 'rgb(153, 102, 255)'
};

function normalizeStatus(s) {
  if (!s || typeof s !== 'string') return 'Unknown';
  const t = s.trim();
  return STATUS_ORDER.includes(t) ? t : 'Unknown';
}

const el = (id) => document.getElementById(id);

function setMessage(type, text) {
  const msg = el('msg');
  msg.innerHTML = '';
  if (!text) return;
  const div = document.createElement('div');
  div.className = type === 'error' ? 'error' : 'ok';
  div.textContent = text;
  msg.appendChild(div);
}

function clearTableBody(tableId) {
  const tbody = el(tableId).querySelector('tbody');
  tbody.innerHTML = '';
  return tbody;
}

function joinAntiCheats(entry) {
  const ac = entry?.anticheats;
  if (!Array.isArray(ac)) return '';
  return ac
    .map((x) => (typeof x === 'string' ? x : (x?.name ?? '')))
    .filter(Boolean)
    .join(', ');
}

let pieChart = null;
function renderPie(breakdown) {
  const ctx = el('pie').getContext('2d');
  if (pieChart) pieChart.destroy();
  pieChart = new Chart(ctx, {
    type: 'pie',
    data: {
      labels: breakdown.map((x) => x.status),
      datasets: [
        {
          data: breakdown.map((x) => x.count),
          backgroundColor: breakdown.map((x) => STATUS_COLORS[x.status])
        }
      ]
    },
    options: {
      responsive: true,
      plugins: { legend: { position: 'bottom' } }
    }
  });
}

async function fetchJson(url) {
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`HTTP ${r.status} while fetching ${url}`);
  return await r.json();
}

async function loadAwacyIndex() {
  const data = await fetchJson(AWACY_JSON_URL);
  const idx = new Map();
  for (const entry of data) {
    const steamStoreId = entry?.storeIds?.steam;
    if (steamStoreId) idx.set(String(steamStoreId), entry);
  }
  return idx;
}

async function loadOwnedGamesViaProxy(steamid, key) {
  const url = new URL(STEAM_PROXY_URL);
  url.searchParams.set('steamid', steamid);
  url.searchParams.set('key', key);

  const data = await fetchJson(url.toString());
  const games = data?.response?.games;
  if (!Array.isArray(games))
    throw new Error('Unexpected Steam response (response.games missing).');
  return games;
}

function crossReference(ownedGames, awacyIdx) {
  const byStatus = new Map();
  for (const s of STATUS_ORDER) byStatus.set(s, []);
  const notFound = [];

  for (const g of ownedGames) {
    const appid = String(g.appid);
    const steamName = g.name ?? '(no name)';
    const aw = awacyIdx.get(appid);

    if (!aw) {
      notFound.push({ appid, steamName });
      continue;
    }

    const status = normalizeStatus(aw.status);
    const anticheats = joinAntiCheats(aw);
    const slug = aw.slug ?? '';
    const awacyUrl = slug ? `https://areweanticheatyet.com/game/${slug}` : '';

    byStatus
      .get(status)
      .push({ appid, steamName, status, anticheats, awacyUrl });
  }

  return { byStatus, notFound };
}

function updateUI(ownedCount, byStatus, notFound) {
  let matched = 0;
  for (const s of STATUS_ORDER) {
    if (s === 'Not in AWACY') continue;
    matched += (byStatus.get(s) ?? []).length;
  }
  el('stats').textContent =
    `Owned: ${ownedCount} · Matched: ${matched} · Not in AWACY: ${notFound.length}`;

  const breakdown = [];
  for (const s of STATUS_ORDER) {
    const count =
      s === 'Not in AWACY' ? notFound.length : (byStatus.get(s) ?? []).length;
    if (count > 0) breakdown.push({ status: s, count });
  }

  const countsTbody = clearTableBody('countsTable');
  for (const row of breakdown) {
    const tr = document.createElement('tr');
    const bgColor = STATUS_COLORS[row.status] || STATUS_COLORS['Unknown'];
    tr.innerHTML = `
            <td><span class="pill" style="background-color: ${bgColor}; color: white; border-color: ${bgColor};">${row.status}</span></td><td class="nowrap">${row.count}</td>`;
    countsTbody.appendChild(tr);
  }

  renderPie(breakdown);

  const matchesTbody = clearTableBody('matchesTable');
  const rows = [];
  for (const s of STATUS_ORDER) {
    if (s === 'Not in AWACY') continue;
    rows.push(...(byStatus.get(s) ?? []));
  }
  rows.sort(
    (a, b) =>
      a.status.localeCompare(b.status) || a.steamName.localeCompare(b.steamName)
  );

  for (const r of rows) {
    const tr = document.createElement('tr');
    const bgColor = STATUS_COLORS[r.status] || STATUS_COLORS['Unknown'];
    tr.innerHTML = `
            <td>${r.steamName}</td>
            <td class="nowrap">${r.appid}</td>
            <td class="nowrap"><span class="pill" style="background-color: ${bgColor}; color: white; border-color: ${bgColor};">${r.status}</span></td>
            <td>${r.anticheats}</td>
            <td class="nowrap">${r.awacyUrl ? `<a href="${r.awacyUrl}" target="_blank" rel="noreferrer">Open</a>` : '-'}</td>
          `;
    matchesTbody.appendChild(tr);
  }

  const nfTbody = clearTableBody('notFoundTable');
  notFound.sort((a, b) => a.steamName.localeCompare(b.steamName));
  for (const r of notFound) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.steamName}</td><td class="nowrap">${r.appid}</td>`;
    nfTbody.appendChild(tr);
  }
}

function clearResults() {
  setMessage('', '');
  el('stats').textContent = 'Owned: 0 · Matched: 0 · Not in AWACY: 0';
  clearTableBody('countsTable');
  clearTableBody('matchesTable');
  clearTableBody('notFoundTable');
  if (pieChart) pieChart.destroy();
  pieChart = null;
}

// Load values from query string on page load
(function loadFromQueryString() {
  const params = new URLSearchParams(window.location.search);
  const steamid = params.get('steamid');
  const apikey = params.get('apikey');

  if (steamid) el('steamid').value = steamid;
  if (apikey) el('apikey').value = apikey;
})();

// Save values to query string whenever they change
function updateQueryString() {
  const steamid = (el('steamid').value || '').trim();
  const key = (el('apikey').value || '').trim();

  const params = new URLSearchParams();
  if (steamid) params.set('steamid', steamid);
  if (key) params.set('apikey', key);

  const newUrl = params.toString()
    ? `${window.location.pathname}?${params.toString()}`
    : window.location.pathname;

  window.history.replaceState({}, '', newUrl);
}

el('steamid').addEventListener('input', updateQueryString);
el('apikey').addEventListener('input', updateQueryString);

el('clearBtn').addEventListener('click', clearResults);

el('runBtn').addEventListener('click', async () => {
  setMessage('', '');
  const steamid = (el('steamid').value || '').trim();
  const key = (el('apikey').value || '').trim();

  if (!steamid || !key) {
    setMessage('error', 'SteamID64 and Steam API key are required.');
    return;
  }

  el('runBtn').disabled = true;
  el('runBtn').textContent = 'Working…';

  try {
    setMessage('', 'Loading AWACY list…');
    const awacyIdx = await loadAwacyIndex();

    setMessage('', 'Loading owned games via local proxy…');
    const owned = await loadOwnedGamesViaProxy(steamid, key);

    setMessage('', 'Cross-referencing…');
    const { byStatus, notFound } = crossReference(owned, awacyIdx);

    updateUI(owned.length, byStatus, notFound);

    setMessage(
      '',
      `Done. Loaded ${owned.length} owned games and matched against AWACY.`
    );
  } catch (e) {
    const msg = e?.message ? String(e.message) : String(e);
    setMessage('error', msg);
  } finally {
    el('runBtn').disabled = false;
    el('runBtn').textContent = 'Fetch + Cross-reference';
  }
});
