// Ventes Gumroad pour le QG. La clé Gumroad reste dans l'autre projet Vercel (qg-trustscan-ia) :
// on l'interroge de serveur à serveur, avec une preuve signée par le mot de passe commun aux deux projets.
const { autorise, refuse, signe } = require('./_acces');

module.exports = async (req, res) => {
  if (!autorise(req)) return refuse(res);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  let o = { ok: false, reason: 'erreur' };
  try {
    const t = String(Date.now());
    const r = await fetch('https://qg-trustscan-ia.vercel.app/api/stats', { headers: { 'x-qg-heure': t, 'x-qg-preuve': signe('stats:' + t) }, signal: AbortSignal.timeout(12000) });
    o = await r.json();
  } catch (e) { console.error('gumroad', e && e.message); }
  res.statusCode = 200;
  res.end(JSON.stringify(o));
};
