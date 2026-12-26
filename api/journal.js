// Lecture du journal des actions réelles pour le QG (trustscania.fr/qg).
// Ajoute aussi, une seule fois par version, l'action de Tom quand une nouvelle version du site est en ligne.
const { readJournal, writeJournal } = require('./_journal');

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=120');
  try {
    let j = await readJournal();
    const sha = process.env.VERCEL_GIT_COMMIT_SHA;
    if (process.env.VERCEL_ENV === 'production' && sha && j.lastDeploy !== sha) {
      const msg = String(process.env.VERCEL_GIT_COMMIT_MESSAGE || 'mise à jour du site').split('\n')[0].slice(0, 140);
      j.events.unshift({ id: 'dep-' + sha.slice(0, 8), t: new Date().toISOString(), agent: 'opti', type: 'deploy', texte: 'Met en ligne : ' + msg });
      j.events = j.events.slice(0, 60);
      j.lastDeploy = sha;
      try { await writeJournal(j); } catch (e) { console.error('journal écriture', e && e.message); }
    }
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, events: j.events }));
  } catch (e) {
    console.error('journal', e && e.message);
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, events: [] }));
  }
};
