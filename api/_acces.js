// Accès au QG : un mot de passe unique, rangé dans Vercel (variable QG_MOT_DE_PASSE, jamais dans le code).
// Après connexion, le navigateur garde un cookie signé, valable 90 jours. Changer le mot de passe déconnecte tout le monde.
const { createHmac, createHash, timingSafeEqual } = require('crypto');

const COOKIE = 'qg_acces';
const DUREE = 90 * 24 * 3600; // secondes
const MIN = 12;

const motDePasse = () => (process.env.QG_MOT_DE_PASSE || '').trim();
const pret = () => motDePasse().length >= MIN;
const signe = texte => createHmac('sha256', motDePasse()).update(texte).digest('hex');
const egal = (a, b) => timingSafeEqual(createHash('sha256').update(String(a)).digest(), createHash('sha256').update(String(b)).digest());

function creeCookie() {
  const fin = Math.floor(Date.now() / 1000) + DUREE;
  return `${COOKIE}=${fin}.${signe('qg:' + fin)}; Path=/; Max-Age=${DUREE}; HttpOnly; Secure; SameSite=Lax`;
}

function autorise(req) {
  if (!pret()) return false;
  const m = new RegExp('(?:^|;\\s*)' + COOKIE + '=(\\d{10})\\.([a-f0-9]{64})(?:;|$)').exec(String(req.headers.cookie || ''));
  return !!m && Number(m[1]) > Date.now() / 1000 && egal(m[2], signe('qg:' + m[1]));
}

function refuse(res) {
  res.statusCode = 401;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.end(JSON.stringify({ ok: false, reason: 'acces_refuse' }));
}

module.exports = { autorise, refuse, creeCookie, motDePasse, pret, signe, egal };
