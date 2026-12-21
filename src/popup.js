const $ = id => document.getElementById(id);
let instances = [],
    active = null,
    consoles = [],
    category = 'All',
    report = null,
    favorites = [];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
} [c]));
async function load() {
    const d = await chrome.storage.local.get(['instances', 'activeInstance', 'catalogs', 'reports', 'favorites']);
    instances = d.instances || [];
    active = d.activeInstance || instances[0]?.id || null;
    favorites = d.favorites || [];
    renderInstances();
    if (active) {
        const i = instances.find(x => x.id === active);
        if (i) {
            consoles = (d.catalogs || {})[active] || [];
            report = (d.reports || {})[active] || null;
            render();
            $('instanceMeta').textContent = `${i.type} · ${new URL(i.url).origin}`
        }
    }
}

function renderInstances() {
    $('instanceSelect').innerHTML = instances.map(i => `<option value="${esc(i.id)}" ${i.id===active?'selected':''}>${esc(i.name)} · ${esc(i.type)}</option>`).join('') || '<option value="">No instances configured</option>';
}

function statusLabel(s) {
    return ({
        reachable: 'Reachable',
        blocked: 'Restricted',
        redirected: 'Redirected',
        'not-found': 'Not found',
        timeout: 'Timed out',
        error: 'HTTP error',
        unverified: 'Unverified'
    })[s] || 'Unverified';
}

function render() {
    const q = $('search').value.toLowerCase();
    const showFav = $('favoritesOnly').checked;
    const filtered = consoles.filter(c => (category === 'All' || c.category === category) && (!showFav || favorites.includes(c.path)) && (`${c.name} ${c.path} ${c.category} ${c.status}`).toLowerCase().includes(q));
    const cats = ['All', ...new Set(consoles.map(c => c.category))];
    $('categories').innerHTML = cats.map(c => `<button class="chip ${c===category?'active':''}" data-category="${esc(c)}">${esc(c)}</button>`).join('');
    $('categories').querySelectorAll('button').forEach(b => b.onclick = () => {
        category = b.dataset.category;
        render()
    });
    const groups = {};
    filtered.forEach(c => (groups[c.category] ??= []).push(c));
    $('consoleList').innerHTML = Object.keys(groups).length ? Object.entries(groups).map(([g, items]) => `<section><h3 class="group-title">${esc(g)} · ${items.length}</h3>${items.map(c=>`<div class="console"><div class="info"><strong>${esc(c.name)}</strong><small>${esc(new URL(c.path).pathname)} · ${esc(c.source||'Catalog')}</small><span class="status status-${esc(c.status||'unverified')}">${esc(statusLabel(c.status))}${c.httpStatus?' · '+c.httpStatus:''}</span></div><button class="favorite ${favorites.includes(c.path)?'is-fav':''}" data-fav="${esc(c.path)}" title="Toggle favorite">${favorites.includes(c.path)?'★':'☆'}</button><button data-open="${esc(c.path)}" title="Open console">↗</button></div>`).join('')}</section>`).join('') : '<div class="empty">No matching consoles. Try another search or run discovery.</div>';
    $('consoleList').querySelectorAll('[data-open]').forEach(b => b.onclick = () => chrome.tabs.create({
        url: b.dataset.open
    }));
    $('consoleList').querySelectorAll('[data-fav]').forEach(b => b.onclick = async () => {
        const p = b.dataset.fav;
        favorites = favorites.includes(p) ? favorites.filter(x => x !== p) : [...favorites, p];
        await chrome.storage.local.set({
            favorites
        });
        render()
    });
    updateReport();
}

function updateReport() {
    if (!report) {
        $('report').textContent = 'No discovery report yet.';
        return;
    }
    const c = report.counts || {};
    $('report').textContent = `${report.candidateCount} candidates · ${c.reachable||0} reachable · ${c.blocked||0} restricted · ${c.redirected||0} redirected · ${c['not-found']||0} not found · ${c.unverified||0} unverified`;
}

function setStatus(s) {
    $('status').textContent = s;
}
async function discover() {
    const i = instances.find(x => x.id === active);
    if (!i) return setStatus('Add an instance in Settings first.');
    setStatus('Discovering and checking candidates…');
    $('refresh').disabled = true;
    try {
        const result = await discoverAem(i.url);
        consoles = result.consoles;
        report = result.report;
        const d = await chrome.storage.local.get(['catalogs', 'reports']);
        const catalogs = d.catalogs || {},
            reports = d.reports || {};
        catalogs[active] = consoles;
        reports[active] = report;
        await chrome.storage.local.set({
            catalogs,
            reports
        });
        render();
        setStatus(`Scan complete · ${consoles.length} candidates checked`);
    } catch (e) {
        setStatus('Discovery failed: ' + e.message);
    } finally {
        $('refresh').disabled = false;
    }
}
$('refresh').onclick = discover;
$('search').oninput = render;
$('favoritesOnly').onchange = render;
$('instanceSelect').onchange = async e => {
    active = e.target.value;
    await chrome.storage.local.set({
        activeInstance: active
    });
    category = 'All';
    await load()
};
$('addInstance').onclick = () => chrome.tabs.create({
    url: chrome.runtime.getURL('options.html')
});
$('settings').onclick = () => chrome.tabs.create({
    url: chrome.runtime.getURL('options.html')
});
$('showReport').onclick = () => {
    $('reportPanel').hidden = !$('reportPanel').hidden
};
load();