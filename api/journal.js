// Lecture du journal des actions réelles pour le QG (trustscania.fr/qg).
// Ajoute aussi, une seule fois par version, l'action de Tom quand une nouvelle version du site est en ligne.
const { readJournal, markDeploy } = require('./_journal');
const { autorise, refuse } = require('./_acces');

module.exports = async (req, res) => {
  if (!autorise(req)) return refuse(res);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  try {
    const sha = process.env.VERCEL_GIT_COMMIT_SHA;
    if (process.env.VERCEL_ENV === 'production' && sha) {
      const msg = String(process.env.VERCEL_GIT_COMMIT_MESSAGE || 'mise à jour du site').split('\n')[0].slice(0, 140);
      try { await markDeploy(sha, 'Met en ligne : ' + msg); } catch (e) { console.error('journal déploiement', e && e.message); }
    }
    const j = await readJournal();
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, events: j.events }));
  } catch (e) {
    console.error('journal', e && e.message);
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: false, events: [] }));
  }
};
