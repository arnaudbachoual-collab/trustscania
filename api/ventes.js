// Ventes Stripe pour le QG : commandes payées sur les 30 derniers jours (aucune donnée client renvoyée).
// La clé est une clé Stripe restreinte en lecture seule, rangée dans la variable STRIPE_LECTURE_KEY (réglée dans Vercel).
const { autorise, refuse } = require('./_acces');

module.exports = async (req, res) => {
  if (!autorise(req)) return refuse(res);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, max-age=120');
  const key = process.env.STRIPE_LECTURE_KEY;
  const send = (o) => { res.statusCode = 200; res.end(JSON.stringify(o)); };
  if (!key) return send({ ok: false, reason: 'cle_manquante' });
  // N'accepte qu'une clé restreinte (rk_) du vrai compte (live) : ni clé de test, ni clé secrète complète.
  if (!/^rk_live_/.test(key.trim())) return send({ ok: false, reason: /^sk_/.test(key.trim()) ? 'cle_trop_puissante' : /_test_/.test(key) ? 'cle_de_test' : 'cle_non_reconnue' });
  try {
    const since = Math.floor((Date.now() - 30 * 864e5) / 1000);
    let sessions = [], after = null;
    for (let i = 0; i < 10; i++) {
      const u = new URL('https://api.stripe.com/v1/checkout/sessions');
      u.searchParams.set('limit', '100');
      u.searchParams.set('status', 'complete');
      u.searchParams.set('created[gte]', String(since));
      u.searchParams.append('expand[]', 'data.line_items');
      if (after) u.searchParams.set('starting_after', after);
      const r = await fetch(u, { headers: { Authorization: 'Bearer ' + key.trim() } });
      if (!r.ok) return send({ ok: false, reason: 'stripe_' + r.status });
      const j = await r.json();
      sessions = sessions.concat(j.data || []);
      if (!j.has_more || !j.data.length) break;
      after = j.data[j.data.length - 1].id;
    }
    const paid = sessions.filter(s => s.payment_status === 'paid' && s.amount_total > 0);
    const fmt = c => (c / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' €';
    send({
      ok: true,
      ventes30: paid.length,
      ca30: Math.round(paid.reduce((t, s) => t + s.amount_total, 0)) / 100,
      recentes: paid.slice(0, 10).map(s => {
        const li = (s.line_items && s.line_items.data && s.line_items.data[0]) || {};
        return { id: s.id, t: new Date(s.created * 1000).toISOString(), produit: String(li.description || 'Commande').slice(0, 80), prix: fmt(s.amount_total) };
      })
    });
  } catch (e) {
    console.error('ventes', e && e.message);
    send({ ok: false, reason: 'erreur' });
  }
};
