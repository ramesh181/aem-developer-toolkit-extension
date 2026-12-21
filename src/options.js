const $ = id => document.getElementById(id);
let instances = [];
const esc = s => String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
} [c]));
async function load() {
    const d = await chrome.storage.local.get(['instances']);
    instances = d.instances || [];
    render()
}

function render() {
    $('instances').innerHTML = instances.length ? instances.map(i => `<div class="instance-item"><div><strong>${esc(i.name)}</strong><div class="muted">${esc(i.type)} · ${esc(i.url)}</div></div><button class="danger" data-remove="${esc(i.id)}">Remove</button></div>`).join('') : '<p class="muted">No AEM instances configured.</p>';
    $('instances').querySelectorAll('[data-remove]').forEach(b => b.onclick = async () => {
        instances = instances.filter(i => i.id !== b.dataset.remove);
        const d = await chrome.storage.local.get(['activeInstance', 'catalogs']);
        delete(d.catalogs || {})[b.dataset.remove];
        await chrome.storage.local.set({
            instances,
            catalogs: d.catalogs
        });
        if (d.activeInstance === b.dataset.remove) await chrome.storage.local.set({
            activeInstance: instances[0]?.id || null
        });
        render()
    })
}
$('instanceForm').onsubmit = async e => {
    e.preventDefault();
    try {
        const url = new URL($('url').value.trim());
        if (!['http:', 'https:'].includes(url.protocol)) throw Error('Use HTTP or HTTPS');
        const granted = await chrome.permissions.request({
            origins: [url.origin + '/*']
        });
        if (!granted) {
            alert('Host access is required to discover consoles on this AEM instance.');
            return
        }
        const item = {
            id: crypto.randomUUID(),
            name: $('name').value.trim(),
            url: url.origin,
            type: $('type').value
        };
        instances.push(item);
        await chrome.storage.local.set({
            instances,
            activeInstance: item.id
        });
        e.target.reset();
        render();
        alert('Instance saved. Open the extension popup to discover consoles.')
    } catch (err) {
        alert(err.message)
    }
};
load();