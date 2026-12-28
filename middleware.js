// Porte d'entrée du QG : sans cookie d'accès valable, on n'affiche que la page de connexion.
// Les données (/api/journal, /api/ventes, /api/gumroad) vérifient aussi l'accès de leur côté.
export const config = { matcher: ['/qg', '/qg/:path*'] };

const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

async function valable(cookie, mdp) {
  const m = /(?:^|;\s*)qg_acces=(\d{10})\.([a-f0-9]{64})(?:;|$)/.exec(cookie || '');
  if (!m || Number(m[1]) <= Date.now() / 1000) return false;
  const enc = new TextEncoder();
  const cle = await crypto.subtle.importKey('raw', enc.encode(mdp), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const attendu = hex(await crypto.subtle.sign('HMAC', cle, enc.encode('qg:' + m[1])));
  let diff = 0;
  for (let i = 0; i < 64; i++) diff |= attendu.charCodeAt(i) ^ m[2].charCodeAt(i);
  return diff === 0;
}

const page = (corps) => `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>QG TrustScan IA</title><link rel="icon" href="/favicon.png">
<style>*{box-sizing:border-box;margin:0}body{min-height:100vh;display:grid;place-items:center;padding:20px;background:radial-gradient(900px 700px at 90% 0,#173a86,#071233 70%);color:#fff;font:18px/1.5 "Source Sans 3",system-ui,sans-serif}
main{width:min(100%,400px)}img{width:56px;height:56px}h1{font-size:32px;line-height:1.1;margin:18px 0 8px}p{color:#C4D2F2}form{margin-top:24px;display:grid;gap:12px}label{font-weight:700}
input{width:100%;min-height:54px;padding:0 16px;border:2px solid transparent;border-radius:10px;font:inherit;color:#0E2350;background:#fff}button{min-height:54px;border:0;border-radius:10px;background:#2F6BFF;color:#fff;font:700 18px system-ui,sans-serif;cursor:pointer}
:focus-visible{outline:3px solid #FFE45C;outline-offset:2px}.err{background:#FFE45C;color:#0E2350;border-radius:10px;padding:10px 14px;margin-top:20px;font-weight:600}</style></head>
<body><main><img src="/logo.svg" alt=""><h1>QG TrustScan IA</h1>${corps}</main></body></html>`;

export default async function middleware(req) {
  const mdp = (process.env.QG_MOT_DE_PASSE || '').trim();
  const headers = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Frame-Options': 'DENY' };
  if (mdp.length < 12) return new Response(page(`<p>Le QG est fermé pour l'instant. ${mdp ? 'Le mot de passe rangé dans Vercel est trop court : il en faut un de 12 caractères ou plus.' : 'Le mot de passe n\'est pas encore rangé dans Vercel.'}</p>`), { status: 503, headers });
  if (await valable(req.headers.get('cookie'), mdp)) return;
  const essai = new URL(req.url).searchParams.get('essai');
  const err = essai === 'trop' ? 'Trop d\'essais. Attendez 15 minutes avant de recommencer.' : essai ? 'Ce mot de passe n\'est pas le bon.' : '';
  return new Response(page(`<p>Réservé à l'équipe.</p>${err ? `<p class="err" role="alert">${err}</p>` : ''}
<form method="post" action="/api/qg-acces"><label for="m">Mot de passe</label><input id="m" name="motdepasse" type="password" autocomplete="current-password" required autofocus><button>Entrer dans le QG</button></form>`), { status: 401, headers });
}
