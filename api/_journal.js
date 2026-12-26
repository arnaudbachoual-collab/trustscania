// Journal des actions réelles du QG, rangé dans le stockage Vercel Blob privé « qg-journal ».
// Chaque action est un fichier à part (jamais d'écrasement, même si deux actions arrivent en même temps).
// Le contenu de l'action est encodé dans le nom du fichier : une seule opération « list » suffit pour tout relire.
const PREFIX = 'qg/ev/';
const MAX = 60;
const BIG = 9999999999999;

async function blob() { return import('@vercel/blob'); }

const enc = o => Buffer.from(JSON.stringify(o), 'utf8').toString('base64url');
const dec = s => { try { return JSON.parse(Buffer.from(s, 'base64url').toString('utf8')); } catch (e) { return null; } };

// Anciennes actions (avant le passage à un fichier par action), lues une fois par instance.
let legacy = null;
async function readLegacy(get) {
  if (legacy) return legacy;
  try {
    const r = await get('qg/journal.json', { access: 'private' });
    legacy = r && r.statusCode === 200 ? (JSON.parse(await new Response(r.stream).text()).events || []) : [];
  } catch (e) { legacy = []; }
  return legacy;
}

async function readJournal() {
  const { list, get } = await blob();
  try {
    const r = await list({ prefix: PREFIX, limit: MAX });
    const seen = new Set();
    const events = (r.blobs || [])
      .map(b => { const m = /~([A-Za-z0-9_-]+)\.e$/.exec(b.pathname); return m ? dec(m[1]) : null; })
      .concat(await readLegacy(get))
      .filter(e => e && e.id && !seen.has(e.id) && seen.add(e.id))
      .sort((a, b) => new Date(b.t) - new Date(a.t))
      .slice(0, MAX);
    return { events };
  } catch (e) {
    console.error('journal lecture', e && e.message);
    return { events: [] };
  }
}

// agent : identifiant de l'agent du QG (audit, prosp, opti, fact, comm…) ; texte : action en clair, sans donnée personnelle.
async function addEvent(agent, texte, extra) {
  const { put } = await blob();
  const now = Date.now();
  const ev = Object.assign({ id: now.toString(36) + Math.random().toString(36).slice(2, 6), t: new Date(now).toISOString(), agent, texte: String(texte).slice(0, 200) }, extra || {});
  const name = PREFIX + String(BIG - now).padStart(13, '0') + '-' + ev.id + '~' + enc(ev) + '.e';
  await put(name, '1', { access: 'private', addRandomSuffix: false, contentType: 'text/plain' });
  return ev;
}

// Une seule action « Tom met en ligne » par version du site.
async function markDeploy(sha, texte) {
  const { list, put } = await blob();
  const r = await list({ prefix: 'qg/dep/' + sha, limit: 1 });
  if (r.blobs && r.blobs.length) return false;
  await put('qg/dep/' + sha, '1', { access: 'private', addRandomSuffix: false, contentType: 'text/plain' });
  await addEvent('opti', texte, { type: 'deploy', id: 'dep-' + sha.slice(0, 8) });
  return true;
}

module.exports = { readJournal, addEvent, markDeploy };
