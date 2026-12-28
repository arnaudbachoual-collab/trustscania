// Connexion au QG : vérifie le mot de passe et pose le cookie d'accès.
const { creeCookie, motDePasse, pret, egal } = require('./_acces');

const MAX = 8, FENETRE = 15 * 60e3;
const essais = new Map(); // limite par adresse IP (par instance)

module.exports = async (req, res) => {
  const va = (url, cookie) => {
    if (cookie) res.setHeader('Set-Cookie', cookie);
    res.setHeader('Cache-Control', 'private, no-store');
    res.statusCode = 303; res.setHeader('Location', url); res.end();
  };
  if (req.method !== 'POST' || !pret()) return va('/qg');
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'inconnu';
  const now = Date.now();
  const rates = (essais.get(ip) || []).filter(t => now - t < FENETRE);
  if (rates.length >= MAX) return va('/qg?essai=trop');
  let b = req.body;
  if (typeof b === 'string') b = Object.fromEntries(new URLSearchParams(b));
  const saisi = String((b && b.motdepasse) || '').trim().slice(0, 200);
  if (saisi && egal(saisi, motDePasse())) { essais.delete(ip); return va('/qg', creeCookie()); }
  rates.push(now); essais.set(ip, rates);
  await new Promise(r => setTimeout(r, 900)); // ralentit les essais en série
  return va('/qg?essai=non');
};
