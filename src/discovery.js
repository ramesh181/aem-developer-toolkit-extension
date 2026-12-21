// AEM Developer Toolkit v1.1.1 - standalone, best-effort console discovery.
// Requests are made directly by Chrome using the signed-in browser session; no backend is required.
const AEM_KNOWN = [
 ['Sites', 'Sites & DAM', '/sites.html'],
 ['Assets', 'Sites & DAM', '/assets.html'],
 ['Experience Fragments', 'Sites & DAM', '/aem/experience-fragments.html'],
 ['Templates', 'Sites & DAM', '/libs/wcm/core/content/sites/templates.html'],
 ['Projects', 'Sites & DAM', '/projects.html'],
 ['SiteAdmin (Classic UI)', 'Sites & DAM', '/siteadmin'],
 ['DamAdmin (Classic UI)', 'Sites & DAM', '/damadmin'],
 ['CRXDE Lite', 'Admin Console', '/crx/de'],
 ['Package Manager', 'Admin Console', '/crx/packmgr'],
 ['CRX Explorer', 'Admin Console', '/crx/explorer'],
 ['OSGi Web Console', 'Admin Console', '/system/console'],
 ['Bundles', 'Admin Console', '/system/console/bundles'],
 ['Configuration Manager', 'Admin Console', '/system/console/configMgr'],
 ['JMX', 'Admin Console', '/system/console/jmx'],
 ['Sling Logs', 'Admin Console', '/system/console/slinglog'],
 ['Log Support', 'Admin Console', '/system/console/logs'],
 ['Start', 'Miscellaneous', '/welcome'],
 ['Welcome', 'Miscellaneous', '/welcome'],
 ['MiscAdmin', 'Miscellaneous', '/miscadmin'],
 ['Dictionaries', 'Miscellaneous', '/libs/cq/i18n/translator.html'],
 ['DumpLibs', 'Miscellaneous', '/libs/granite/ui/content/dumplibs.html'],
 ['Query Builder', 'Developer Tools', '/libs/cq/search/content/querydebug.html'],
 // ['Explain Query', 'Developer Tools', '/libs/cq/search/content/querydebug.html'],
 ['Workflows', 'Workflow', '/libs/cq/workflow/content/console.html'],
 ['User Manager', 'Security', '/useradmin'],
 ['Tags', 'Miscellaneous', '/tagging'],
 ['Replication Agents', 'Miscellaneous', '/etc/replication.html'],
 ['Tree Activation', 'Miscellaneous', '/etc/replication.html'],
 ['Component Finder', 'Developer Tools', '/libs/wcm/core/content/sites/components.html'],
 ['DAM Schemas', 'Sites & DAM', 'mnt/overlay/dam/gui/content/metadataschemaeditor/schemalist.html'],
 ['Content Fragment Models', 'Sites & DAM', '/libs/dam/cfm/models/console/content/models.html'],
 ['Workflow Models', 'Workflow', '/libs/cq/workflow/admin/console/content/models.html'],
 ['Workflow Instances', 'Workflow', '/libs/cq/workflow/admin/console/content/instances.html'],
 ['Workflow Launchers', 'Workflow', '/libs/cq/workflow/admin/console/content/launchers.html'],
 ['Touch UI Editor', 'Page Actions', '/editor.html'],
 ['Classic UI Editor', 'Page Actions', '/cf'],
 ['ClientLib Debugger', 'Developer Tools', '/libs/granite/ui/content/dumplibs.html']
];
const PROBES = [
 '/libs/granite/ui/content/shell/globalnav.html', '/libs/granite/ui/content/shell/omnisearch.html',
 '/libs/cq/core/content/nav/tools.html', '/libs/cq/core/content/nav/sites.html',
 '/libs/wcm/core/content/sites.html', '/libs/dam/content.html', '/libs/granite/core/content/login.html'
];
const normalizeBase = value => {
 const u = new URL(value);
 if (!['http:', 'https:'].includes(u.protocol)) throw new Error('AEM URL must use HTTP or HTTPS');
 return u.origin;
};
const classify = (name, path) => {
 const x = (name + ' ' + path).toLowerCase();
 if (/workflow/.test(x)) return 'Workflow';
 if (/crx|osgi|bundle|package|jmx|config|log|explorer|useradmin|security/.test(x)) return 'Admin Console';
 if (/site|asset|dam|fragment|template|project/.test(x)) return 'Sites & DAM';
 if (/query|component|clientlib|debug/.test(x)) return 'Developer Tools';
 return 'Discovered';
};

function addCandidate(map, base, name, path, category, source) {
 try {
  const u = new URL(path, base);
  if (u.origin !== base || !/^https?:$/.test(u.protocol)) return;
  const key = u.href;
  const old = map.get(key);
  map.set(key, {
   name: (name || old?.name || u.pathname).trim().slice(0, 100),
   path: key,
   category: category || old?.category || classify(name || '', u.pathname),
   source: source || old?.source || 'Candidate catalog',
   status: 'unverified',
   httpStatus: null,
   detail: 'Not checked yet'
  });
 } catch {}
}
async function requestPage(url, timeoutMs = 7000) {
 const controller = new AbortController();
 const timer = setTimeout(() => controller.abort(), timeoutMs);
 try {
  return await fetch(url, {
   method: 'GET',
   credentials: 'include',
   redirect: 'follow',
   cache: 'no-store',
   headers: {
    Accept: 'text/html,application/json,*/*'
   },
   signal: controller.signal
  });
 } finally {
  clearTimeout(timer);
 }
}

function statusFor(response, requestedUrl) {
 const finalUrl = response.url || requestedUrl;
 const login = /login|saml|authorize|oauth/i.test(finalUrl);
 if (login || response.redirected) return {
  status: 'redirected',
  detail: login ? 'Redirected to an authentication page' : 'Request followed a redirect',
  finalUrl
 };
 if (response.status === 401 || response.status === 403) return {
  status: 'blocked',
  detail: 'Authentication or authorization required'
 };
 if (response.status === 404 || response.status === 410) return {
  status: 'not-found',
  detail: 'Endpoint not found'
 };
 if (response.ok) return {
  status: 'reachable',
  detail: 'HTTP ' + response.status
 };
 return {
  status: 'error',
  detail: 'HTTP ' + response.status
 };
}
async function checkCandidate(item, base) {
 try {
  const response = await requestPage(item.path);
  const result = statusFor(response, item.path);
  return {
   ...item,
   ...result,
   httpStatus: response.status
  };
 } catch (error) {
  return {
   ...item,
   status: error.name === 'AbortError' ? 'timeout' : 'unverified',
   detail: error.name === 'AbortError' ? 'Request timed out' : 'Could not verify (network, CORS, or browser policy)'
  };
 }
}

function extractLinks(body, base, source, map) {
 const doc = new DOMParser().parseFromString(body, 'text/html');
 doc.querySelectorAll('a[href],button[data-href], [data-path]').forEach(el => {
  const href = el.getAttribute('href') || el.getAttribute('data-href') || el.getAttribute('data-path');
  const label = (el.textContent || el.getAttribute('title') || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 100);
  if (!href || !label || href.startsWith('#') || /^javascript:/i.test(href)) return;
  try {
   const u = new URL(href, base);
   if (u.origin === base && (/\.html?$/i.test(u.pathname) || /\/system\/console|\/crx\//i.test(u.pathname))) addCandidate(map, base, label, u.href, classify(label, u.pathname), source);
  } catch {}
 });
}

function walkJson(node, base, map, depth = 0) {
 if (depth > 7 || !node || typeof node !== 'object') return;
 if (Array.isArray(node)) {
  node.slice(0, 150).forEach(v => walkJson(v, base, map, depth + 1));
  return;
 }
 const name = node['jcr:title'] || node.title || node.text || node.label;
 const path = node.href || node.url || node.path;
 if (typeof name === 'string' && typeof path === 'string' && path.startsWith('/')) addCandidate(map, base, name, path, classify(name, path), 'Sling JSON');
 Object.values(node).slice(0, 150).forEach(v => walkJson(v, base, map, depth + 1));
}
async function discoverAem(rawBase) {
 const base = normalizeBase(rawBase),
     map = new Map();
 AEM_KNOWN.forEach(([n, c, p]) => addCandidate(map, base, n, p, c, 'Built-in catalog'));
 const probeResults = [];
 await Promise.all(PROBES.map(async path => {
  const url = new URL(path, base).href;
  try {
   const r = await requestPage(url);
   const outcome = statusFor(r, url);
   probeResults.push({
    path,
    status: outcome.status,
    httpStatus: r.status,
    detail: outcome.detail
   });
   if (!r.ok || outcome.status === 'redirected') return;
   const body = (await r.text()).slice(0, 900000);
   extractLinks(body, base, 'Granite navigation', map);
   const ct = r.headers.get('content-type') || '';
   if (/json/i.test(ct)) {
    try {
     walkJson(JSON.parse(body), base, map)
    } catch {}
   }
  } catch (e) {
   probeResults.push({
    path,
    status: e.name === 'AbortError' ? 'timeout' : 'unverified',
    httpStatus: null,
    detail: 'Probe could not be completed'
   });
  }
 }));
 // Verify every candidate independently; a successful navigation probe does not imply every link is available.
 const candidates = [...map.values()];
 const checked = [];
 for (let i = 0; i < candidates.length; i += 8) {
  checked.push(...await Promise.all(candidates.slice(i, i + 8).map(c => checkCandidate(c, base))));
 }
 const unique = [...new Map(checked.map(c => [c.path, c])).values()];
 const counts = unique.reduce((a, c) => (a[c.status] = (a[c.status] || 0) + 1, a), {});
 return {
  consoles: unique,
  report: {
   baseUrl: base,
   scannedAt: new Date().toISOString(),
   candidateCount: unique.length,
   counts,
   probes: probeResults,
   limitations: ['Discovery is best-effort and limited to resources visible to the signed-in user.', 'A 200 response is a reachability signal, not proof that the page is a functional console.', 'Some AEMaaCS, Publish, and Dispatcher deployments intentionally hide or block administrative paths.', 'No permission checks are bypassed and no repository-wide crawl is performed.']
  }
 };
}
