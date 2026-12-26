// Journal des actions réelles du QG, rangé dans le stockage Vercel Blob privé « qg-journal ».
// Un seul fichier (journal.json) avec les 60 dernières actions : 1 lecture par affichage du QG.
const PATH = 'qg/journal.json';
const MAX = 60;

async function blob() { return import('@vercel/blob'); }

async function readJournal() {
  const { get } = await blob();
  try {
    const r = await get(PATH, { access: 'private' });
    if (!r || r.statusCode !== 200) return { events: [], lastDeploy: null };
    const j = JSON.parse(await new Response(r.stream).text());
    return { events: Array.isArray(j.events) ? j.events : [], lastDeploy: j.lastDeploy || null };
  } catch (e) {
    return { events: [], lastDeploy: null };
  }
}

async function writeJournal(j) {
  const { put } = await blob();
  await put(PATH, JSON.stringify(j), {
    access: 'private', addRandomSuffix: false, allowOverwrite: true,
    contentType: 'application/json', cacheControlMaxAge: 60
  });
}

// agent : identifiant de l'agent du QG (audit, opti, fact, comm…) ; texte : action en clair, sans donnée personnelle.
async function addEvent(agent, texte, extra) {
  const j = await readJournal();
  j.events.unshift(Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t: new Date().toISOString(), agent, texte }, extra || {}));
  j.events = j.events.slice(0, MAX);
  await writeJournal(j);
  return j;
}

module.exports = { readJournal, writeJournal, addEvent };
