'use strict';
{
if (top !== self) document.documentElement.remove();
const { url: U, cle: K } = window.TEFFY;
const $ = q => document.querySelector(q);
const E = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');

/* ---------- Connexion ---------- */
const CLE = 'coulisses';
let ses = null, enCours = null;
try { ses = JSON.parse(localStorage.getItem(CLE)); } catch {}
const garder = s => {
  ses = s && { a: s.access_token, r: s.refresh_token, x: Date.now() + (s.expires_in - 60) * 1000 };
  try { ses ? localStorage.setItem(CLE, JSON.stringify(ses)) : localStorage.removeItem(CLE); } catch {}
};
const auth = (chemin, corps) => fetch(U + '/auth/v1/' + chemin, {
  method: 'POST', headers: { apikey: K, 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
class Dehors extends Error {}
async function jeton() {
  if (!ses) throw new Dehors();
  if (Date.now() < ses.x) return ses.a;
  enCours ??= (async () => {
    const r = await auth('token?grant_type=refresh_token', { refresh_token: ses.r });
    if (r.status >= 400 && r.status < 500 && r.status != 429) { garder(null); throw new Dehors(); }
    if (!r.ok) throw new Error('serveur');
    garder(await r.json());
  })().finally(() => enCours = null);
  await enCours;
  return ses.a;
}
async function api(chemin, o = {}) {
  const t = await jeton();
  const r = await fetch(U + chemin, { ...o, headers: { apikey: K, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' } });
  if (r.status == 401) { garder(null); throw new Dehors(); }
  if (!r.ok) { const e = await r.json().catch(() => ({})); throw Object.assign(new Error(e.message || 'serveur'), { code: e.code }); }
  return r;
}
const rpc = async (f, corps = {}, vite) => {
  const t = await (await api('/rest/v1/rpc/' + f, { method: 'POST', body: JSON.stringify(corps), keepalive: !!vite })).text();
  return t ? JSON.parse(t) : null;
};
function porte(msg = '') {
  S = null; ST = {}; $('#app').hidden = true; $('#log').hidden = false; $('#to').hidden = true; $('#v').innerHTML = '';
  $('#f1').hidden = false; $('#f2').hidden = true; $('#code').value = ''; $('#er').textContent = msg;
  images.forEach(p => p.then(URL.revokeObjectURL, () => {})); images.clear(); vues.clear();
}
const envoyer = async (f, fn) => {
  const b = f.querySelector('button'); b.disabled = true; $('#er').textContent = '';
  try { await fn(); } catch { $('#er').textContent = 'Pas de connexion. Réessaie.'; } finally { b.disabled = false; }
};
$('#f1').onsubmit = e => { e.preventDefault(); envoyer(e.target, async () => {
  const r = await auth('otp', { email: $('#mail').value.trim(), create_user: false });
  if (r.status == 429) return $('#er').textContent = 'Trop d\'essais. Attends une minute.';
  if (r.status >= 500) return $('#er').textContent = 'Le code n\'est pas parti. Réessaie.';
  // Même réponse si l'adresse est inconnue, pour ne rien révéler.
  $('#f1').hidden = true; $('#f2').hidden = false; $('#code').focus();
}); };
$('#f2').onsubmit = e => { e.preventDefault(); envoyer(e.target, async () => {
  const r = await auth('verify', { type: 'email', email: $('#mail').value.trim(), token: $('#code').value.replace(/\s/g, '') });
  if (!r.ok) return $('#er').textContent = 'Ce code ne marche pas, ou il a expiré.';
  garder(await r.json()); await charger(true);
}); };
$('#re').onclick = () => porte();
async function sortir(msg) {
  if (ses) { try { await api('/auth/v1/logout?scope=local', { method: 'POST' }); } catch {} }
  garder(null); porte(msg);
}
$('#out').onclick = async () => { await valider(); sortir(); };

/* ---------- Données ---------- */
let ST = {}, per = 30;
let S = null, cur = null, fil = '', open = false, q = '', sp = null, att = null, tm = 0;
const images = new Map(), vues = new Set();
const cleR = r => r.genre + r.cible;
async function charger(premier) {
  if (att) return;
  try {
    const d = await rpc('coulisses_voir');
    if (att) return;
    S = d; $('#log').hidden = true; $('#app').hidden = false;
    if (premier || document.activeElement?.id != 's') draw();
    nettoyer(d.restes);
    if (view() == 'statistiques') chargerStats();
  } catch (e) {
    if (e instanceof Dehors) porte(premier ? '' : 'Reconnecte-toi.');
    else if (e.code == '42501' || e.message == 'acces refuse') await sortir('Ce compte n\'a pas accès aux coulisses.');
    else if (!S) porte('Impossible de charger. Recharge la page.');
    else dire('Pas de connexion', false);
  }
}
// Les fichiers des photos supprimées, y compris ceux qu'une coupure aurait laissés.
async function nettoyer(L) {
  if (L.length) for (const seau of ['photos', 'flous'])
    await api('/storage/v1/object/' + seau, { method: 'DELETE', body: JSON.stringify({ prefixes: L }) }).catch(() => {});
}
const lire = chemin => {
  if (!images.has(chemin)) images.set(chemin, api('/storage/v1/object/authenticated/photos/' + chemin.split('/').map(encodeURIComponent).join('/'))
    .then(r => r.blob()).then(b => URL.createObjectURL(b)).catch(e => { images.delete(chemin); throw e; }));
  return images.get(chemin);
};
const oeil = new IntersectionObserver(L => L.forEach(async o => {
  if (!o.isIntersecting) return; const i = o.target; oeil.unobserve(i);
  try { i.src = await lire(i.dataset.c); } catch { if (i.nextElementSibling?.className == 'no') i.nextElementSibling.textContent = 'Photo introuvable'; }
}), { rootMargin: '200px' });
const voirImages = () => { oeil.disconnect(); document.querySelectorAll('img[data-c]').forEach(i => images.has(i.dataset.c) ? images.get(i.dataset.c).then(u => i.src = u, () => {}) : oeil.observe(i)); };

/* ---------- Affichage ---------- */
const I = { sta: '<path d="M5 20v-7M12 20V4M19 20v-11"/>', sig: '<path d="M5 21V4M5 5c5-3 8 3 14 0v9c-6 3-9-3-14 0"/>', blo: '<circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/>', pho: '<rect x="3.5" y="4.5" width="17" height="15" rx="4"/><path d="m4 16 5-5 5 5 2.5-2.5 4 3.5"/>', his: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>', msg: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.500 2.5H10l-5 4v-4.5a2.5 2.5 0 0 1-1-2z"/>', usr: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c1-4.5 4-6 7.5-6s6.5 1.5 7.500 6"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', bin: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>' };
const ic = (k, c = 'ic') => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
const M = { sexuel: 'Nudité ou contenu sexuel', harcelement: 'Harcèlement ou moquerie', haine: 'Haine', violence: 'Violence', identite: 'Se fait passer pour quelqu\'un', spam: 'Publicité ou spam', autre: 'Autre raison' };
const T = { photo: 'Photo', commentaire: 'Commentaire', message: 'Message', profil: 'Compte' };
const LA = { photo: 'la photo', commentaire: 'le commentaire', message: 'le message' };
const AU = { amis: 'Ses amis', amisDamis: 'Les amis de ses amis', monde: 'Tout le monde' };
const V = [['signalements', 'sig', 'Signalements'], ['bloques', 'blo', 'Comptes bloqués'], ['photos', 'pho', 'Photos'], ['statistiques', 'sta', 'Statistiques'], ['historique', 'his', 'Historique']];
const view = () => V.some(v => '#' + v[0] == location.hash) ? location.hash.slice(1) : 'signalements';
const jour = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const heure = d => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const age = d => { const m = Math.max(1, Math.round((Date.now() - new Date(d)) / 6e4)); return m < 60 ? m + ' min' : m < 1440 ? Math.floor(m / 60) + ' h' : Math.floor(m / 1440) + ' j'; };
const lock = t => `<p class="lock">${ic('lock', '')}<span>${t}</span></p>`;
const none = (a, b) => `<div class="none"><h2>${a}</h2>${b}</div>`;
const lettre = p => E(p.replace(/[^a-z0-9]/gi, '')[0] || '?').toUpperCase();
const portrait = r => r.portrait && /^\/9j\/[A-Za-z0-9+/=]+$/.test(r.portrait) ? `<img alt="" src="data:image/jpeg;base64,${r.portrait}">` : '';
function det(r) {
  const k = cleR(r), v = vues.has(k), img = r.genre == 'photo' || portrait(r);
  const note = r.genre == 'message' ? 'Tu vois seulement ce message. Le reste de la conversation reste privé.'
    : r.genre == 'photo' && r.audience && r.audience != 'monde' ? 'Photo réservée aux amis. Tu la vois seulement parce qu\'elle est signalée.' : '';
  const vis = r.genre == 'photo' ? AU[r.audience] : r.genre == 'message' ? (r.groupe ? 'Les membres du groupe' : 'La personne qui l\'a reçu') : r.genre == 'commentaire' ? 'Ceux qui voient la photo' : '';
  return `<div id="dg" class="${img ? '' : 't'}">${img ? `<div class="ph ${v ? '' : 'bl'}">${r.genre == 'photo' ? (r.chemin ? `<img alt="Photo signalée" data-c="${E(r.chemin)}"><span class="no"></span>` : 'Photo déjà supprimée ou remplacée par son auteur') : portrait(r)}${r.chemin || r.portrait ? `<button class="b" data-a="show">${v ? 'Masquer' : 'Voir la photo'}</button>` : ''}</div>` : ''}
<div class="in"><div><h2>${E(M[r.motif] || r.motif)}</h2><p class="m">${T[r.genre]} de @${E(r.pseudo)}, il y a ${age(r.dernier)}</p></div>
${r.texte && r.genre != 'profil' ? `<p class="q">${E(r.texte)}</p>` : ''}<dl><dt>Signalé par</dt><dd>${r.nb} personne${r.nb > 1 ? 's' : ''}</dd>
${r.motifs.length > 1 ? `<dt>Aussi pour</dt><dd>${r.motifs.filter(m => m != r.motif).map(m => E(M[m] || m)).join(', ')}</dd>` : ''}
${r.genre == 'profil' ? `<dt>Nom</dt><dd>${E(r.nom)}</dd>${r.bio ? `<dt>Bio</dt><dd>${E(r.bio)}</dd>` : ''}` : ''}
${vis && r.existe ? `<dt>Visible par</dt><dd>${vis}</dd>` : ''}<dt>Inscrit depuis</dt><dd>${jour(r.inscrit)}</dd><dt>Déjà sanctionné</dt><dd>${r.avant ? r.avant + ' fois' : 'Jamais'}</dd></dl>
${r.existe ? '' : '<p class="m">Déjà supprimé ou remplacé par son auteur.</p>'}${note ? lock(note) : ''}
<div class="ac"><button class="b" data-a="ok">${r.genre == 'profil' || !r.existe ? 'Classer' : 'Laisser en ligne'}</button>${r.genre == 'profil' || !r.existe ? '' : `<button class="b w" data-a="del">Supprimer ${LA[r.genre]}</button>`}${r.suspendu ? '<span class="m">Compte déjà suspendu</span>' : `<button class="b d" data-a="sus" data-q="${E(r.qui)}">Suspendre le compte</button>`}</div></div></div>`;
}
function draw() {
  if (!S) return;
  const w = view(), nb = S.nb;
  $('#nav').innerHTML = V.map(v => `<a href="#${v[0]}" ${v[0] == w ? 'aria-current="page"' : ''}>${ic(v[1], '')}${v[2]}${v[1] == 'sig' && nb ? `<b>${nb}</b>` : ''}</a>`).join('');
  let h = '';
  if (w == 'signalements') {
    const L = S.signalements.filter(r => !fil || r.genre == fil), r = L.find(r => cleR(r) == cur) || L[0];
    if (r && cleR(r) != cur) { cur = cleR(r); open = false; }
    h = `<div class="top"><h1>${nb ? nb + ' à traiter' : 'Signalements'}</h1><div class="f">${[['', 'Tout'], ['photo', 'Photos'], ['commentaire', 'Commentaires'], ['message', 'Messages'], ['profil', 'Comptes']].map(f => `<button data-f="${f[0]}" aria-pressed="${fil == f[0]}">${f[1]}</button>`).join('')}</div></div>` +
      (r ? `<div id="two" class="${open ? 'o' : ''}"><div id="list">${L.map(r => `<button class="it" data-i="${E(cleR(r))}" ${cleR(r) == cur ? 'aria-current="true"' : ''}><span class="th ${vues.has(cleR(r)) ? '' : 'bl'}">${r.genre == 'photo' && r.chemin ? `<img alt="" data-c="${E(r.chemin)}">` : ''}${ic({ photo: 'pho', profil: 'usr' }[r.genre] || 'msg')}</span><span><strong>${E(M[r.motif] || r.motif)}</strong><small>${T[r.genre]} de @${E(r.pseudo)}</small></span><small>${age(r.dernier)}</small></button>`).join('')}</div><div><button class="b" id="back" data-a="back">Retour à la liste</button><div id="det">${det(r)}</div></div></div>` : none('Rien à traiter', 'Les nouveaux signalements arriveront ici.'));
  }
  if (w == 'bloques') h = `<div class="top"><h1>Comptes bloqués</h1></div><section><h2>Suspendus par toi</h2>${S.suspendus.map(s => `<div class="row"><span class="av">${lettre(s.pseudo)}</span><span><strong>@${E(s.pseudo)}</strong><small>${E(M[s.motif] || s.motif)}. ${s.jusqua ? 'Jusqu\'au ' + jour(s.jusqua) : 'Sans date de fin'}.</small></span><button class="b w" data-a="ret" data-q="${E(s.qui)}">Rétablir</button></div>`).join('') || '<p class="m">Aucun compte suspendu.</p>'}<h2>Bloqués par beaucoup de gens</h2><p class="m">Au moins 3 personnes les ont bloqués. Ils peuvent encore publier.</p>${S.bloques.map(s => `<div class="row"><span class="av">${lettre(s.pseudo)}</span><span><strong>@${E(s.pseudo)}</strong><small>Bloqué par ${s.nb} personnes</small></span><button class="b d" data-a="sus" data-q="${E(s.qui)}">Suspendre</button></div>`).join('') || '<p class="m gap">Personne pour l\'instant.</p>'}</section>`;
  if (w == 'photos') h = `<div class="top"><h1>Photos du jour</h1><input id="s" type="search" placeholder="Pseudo ou ville" aria-label="Chercher un pseudo ou une ville" value="${E(q)}"></div>${lock('Ici, seulement les photos publiées pour « Tout le monde ». Celles réservées aux amis restent privées.')}<div id="g" class="gap"></div>`;
  if (w == 'historique') h = `<div class="top"><h1>Historique</h1></div><section>${S.historique.map(l => `<div class="row two2"><span><strong>${E(titre(l))}</strong><small>@${E(l.pseudo)}</small></span><small>${jour(l.fait_a)}, ${heure(l.fait_a)}</small></div>`).join('') || none('Rien pour l\'instant', 'Tes actions s\'afficheront ici.')}</section>`;
  if (w == 'statistiques') h = stats();
  $('#v').innerHTML = h;
  mesurer();
  if (w == 'photos') grille();
  const a = $('nav [aria-current]'); $('#nav').scrollLeft = a.offsetLeft - 60;
  voirImages();
}
const titre = l => l.action == 'suspendre' ? 'Compte suspendu' : l.action == 'retablir' ? 'Compte rétabli' : l.genre == 'profil' ? 'Signalement classé' : T[l.genre] + (l.action == 'supprimer' ? ' supprimé' : ' laissé') + (l.genre == 'photo' ? 'e' : '') + (l.action == 'laisser' ? ' en ligne' : '');
function grille() {
  const L = S.photos.filter(p => (p.pseudo + ' ' + p.ville).toLowerCase().includes(q.toLowerCase().trim()));
  $('#g').innerHTML = L.map(p => `<div><div class="ph"><img alt="Photo de @${E(p.pseudo)}" data-c="${E(p.chemin)}"><span class="no"></span></div><div class="c"><span><strong>@${E(p.pseudo)}</strong><small>${p.ville ? E(p.ville) + ', ' : ''}${heure(p.publiee_a)}</small></span><button class="x" data-a="dph" data-q="${E(p.id)}" aria-label="Supprimer la photo de @${E(p.pseudo)}">${ic('bin', '')}</button></div></div>`).join('') || '<p class="m">Aucune photo.</p>';
  voirImages();
}

/* ---------- Statistiques du site ---------- */
async function chargerStats() {
  const p = per;
  try { ST[p] = await rpc('coulisses_stats', { p_jours: p }); } catch (e) {
    if (e instanceof Dehors) return porte('Reconnecte-toi.');
    return dire('Statistiques indisponibles. Réessaie.', false);
  }
  if (S && view() == 'statistiques' && per == p && !$('.tip')) draw();
}
const NS = { tiktok: 'TikTok', instagram: 'Instagram', google: 'Google', youtube: 'YouTube', facebook: 'Facebook', whatsapp: 'WhatsApp', snapchat: 'Snapchat', direct: 'Lien direct', autre: 'Autres sites' };
const NP = { accueil: 'Accueil', confidentialite: 'Confidentialité', conditions: 'Conditions', 'mentions-legales': 'Mentions légales' };
const nomPays = c => { try { return c ? new Intl.DisplayNames('fr', { type: 'region' }).of(c) : 'Inconnu'; } catch { return c; } };
const nf = x => Number(x).toLocaleString('fr-FR');
// Les dates arrivent en AAAA-MM-JJ : midi évite tout décalage de fuseau.
const court = d => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
const barres = (t, L, nom, reste) => {
  const gris = c => c == '' || c == 'autre' || c == '+';
  L = [...L.filter(x => !gris(x[0])), ...L.filter(x => gris(x[0]))];
  if (L.length > 6) L = [...L.slice(0, 5), ['+', L.slice(5).reduce((a, x) => a + x[1], 0)]];
  const m = Math.max(1, ...L.map(x => x[1]));
  return `<div class="br"><h3>${t}</h3>${L.length ? `<ul>${L.map(([c, n]) => `<li ${gris(c) ? 'class="n"' : ''}><span>${E(c == '+' ? reste : nom(c))}</span><b>${nf(n)}</b><u data-w="${n / m * 100}"></u></li>`).join('')}</ul>` : '<p class="m">Rien pour l\'instant.</p>'}</div>`;
};
function stats() {
  const d = ST[per], tete = `<div class="top"><h1>Statistiques</h1><div class="f">${[7, 30].map(p => `<button data-p="${p}" aria-pressed="${per == p}">${p} jours</button>`).join('')}</div></div>`;
  if (!d) return tete + '<p class="m">Chargement…</p>';
  const J = d.jours, tot = J.reduce((a, x) => a + x.nb, 0), m = Math.max(...J.map(x => x.nb), 1);
  const pas = [1, 2, 5].flatMap(k => [1, 10, 100, 1e3, 1e4, 1e5, 1e6].map(z => k * z)).sort((a, b) => a - b).find(p => m / p <= 2.6), haut = m * 1.02;
  const vues = n => nf(n) + (n > 1 ? ' vues' : ' vue');
  return tete + `<div class="st"><h2>teffy.app</h2><div class="sg"><div><div class="nums"><div><div class="big">${nf(tot)}</div><span class="m">${tot > 1 ? 'vues' : 'vue'} sur ${per} jours</span></div><div><b>${nf(J.at(-1).nb)}</b><span class="m">aujourd'hui</span></div></div>
<div class="ch" role="group" aria-label="Vues par jour">${tot ? [1, 2].filter(k => k * pas <= m).map(k => `<span class="y" data-b="${k * pas / haut * 100}">${nf(k * pas)}</span>`).join('') : ''}${J.map(x => `<button data-n="${vues(x.nb)}" data-j="${court(x.jour)}" aria-label="${court(x.jour)} : ${vues(x.nb)}"><i data-h="${x.nb / haut * 100}"></i></button>`).join('')}</div>
<div class="xs"><span>${court(J[0].jour)}</span><span>${court(J[J.length >> 1].jour)}</span><span>Aujourd'hui</span></div></div>${barres('Pays des visiteurs', d.pays, nomPays, 'Autres ou inconnus')}</div>
<div class="duo">${barres('D\'où ils viennent', d.sources, c => NS[c] || c, 'Autres sites')}${barres('Pages les plus vues', d.pages, c => NP[c] || c, 'Autres')}</div></div>
<p class="ex">${d.debut ? 'Compté depuis le ' + new Date(d.debut + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + '. Les navigateurs qui demandent à ne pas être suivis ne sont pas comptés.' : 'Le compteur vient de démarrer. Les premières visites s\'afficheront ici.'}</p>`;
}
// Tailles posées en JavaScript : la politique de sécurité de la page refuse les styles écrits dans le HTML.
const mesurer = () => {
  document.querySelectorAll('[data-w]').forEach(e => e.style.width = Math.max(1, e.dataset.w) + '%');
  document.querySelectorAll('[data-h]').forEach(e => e.style.height = e.dataset.h + '%');
  document.querySelectorAll('[data-b]').forEach(e => e.style.bottom = e.dataset.b + '%');
};
function bulle(e) {
  $('.tip')?.remove();
  const b = e.target.closest?.('.ch button'); if (!b) return;
  const t = document.createElement('div'), c = b.parentElement;
  t.className = 'tip'; t.innerHTML = '<b></b><span></span>';
  t.children[0].textContent = b.dataset.n; t.children[1].textContent = b.dataset.j; c.append(t);
  t.style.bottom = `calc(${Math.min(100, b.firstChild.offsetHeight / c.offsetHeight * 100)}% + 8px)`;
  t.style.left = Math.max(0, Math.min(c.offsetWidth - t.offsetWidth, b.offsetLeft + b.offsetWidth / 2 - t.offsetWidth / 2)) + 'px';
}

/* ---------- Actions : envoyées au serveur 7 secondes après, le temps de pouvoir annuler ---------- */
function dire(t, annulable) {
  $('#to span').textContent = t; $('#to button').hidden = !annulable; $('#to').hidden = false;
  clearTimeout(tm); tm = setTimeout(() => annulable ? valider() : $('#to').hidden = true, annulable ? 7000 : 5000);
}
async function valider(vite) {
  if (!att) return;
  const a = att; att = null; clearTimeout(tm); $('#to').hidden = true;
  try {
    await rpc(a.f, a.c, vite);
  } catch (e) {
    if (e instanceof Dehors) return porte('Reconnecte-toi. La dernière action n\'est pas passée.');
    dire(e.code == 'P0002' ? 'Déjà supprimé ou déjà traité' : 'La dernière action a échoué. Recharge la page pour vérifier.', false);
  }
  if (!vite) await charger();
}
async function agir(titreA, f, c, local) {
  await valider();
  if (!S) return;
  const avant = JSON.stringify(S);
  local(S); att = { f, c, avant }; open = false; draw(); dire(titreA, true);
}
$('#to button').onclick = () => { if (!att) return; S = JSON.parse(att.avant); att = null; clearTimeout(tm); $('#to').hidden = true; draw(); };
addEventListener('pagehide', () => valider(true));
const oter = k => S => { const n = S.signalements.length; S.signalements = S.signalements.filter(r => cleR(r) != k); S.nb -= n - S.signalements.length; };

$('#v').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  const D = b.dataset, r = S.signalements.find(r => cleR(r) == cur);
  if (D.p) { per = +D.p; draw(); return chargerStats(); }
  if (D.f != null) { fil = D.f; open = false; return draw(); }
  if (D.i) { cur = D.i; open = true; draw(); if (innerWidth <= 860) scrollTo(0, 0); return; }
  const k = r && cleR(r), corps = a => ({ p_genre: r.genre, p_cible: r.cible, p_action: a });
  ({
    back() { open = false; draw(); },
    show() { vues.has(k) ? vues.delete(k) : vues.add(k); draw(); },
    ok() { agir(titre({ action: 'laisser', genre: r.genre }), 'coulisses_traiter', corps('laisser'), oter(k)); },
    del() { agir(titre({ action: 'supprimer', genre: r.genre }), 'coulisses_traiter', corps('supprimer'), S => { oter(k)(S); S.photos = S.photos.filter(p => p.id != r.cible); }); },
    dph() { agir('Photo supprimée', 'coulisses_traiter', { p_genre: 'photo', p_cible: D.q, p_action: 'supprimer' }, S => { S.photos = S.photos.filter(p => p.id != D.q); oter('photo' + D.q)(S); }); },
    ret() { agir('Compte rétabli', 'coulisses_retablir', { p_qui: D.q }, S => S.suspendus = S.suspendus.filter(s => s.qui != D.q)); },
    sus() {
      const sig = view() == 'signalements';
      sp = { qui: D.q, pseudo: sig ? r.pseudo : S.bloques.find(s => s.qui == D.q).pseudo, r: sig ? r : null };
      $('#dt').textContent = 'Suspendre @' + sp.pseudo + ' ?'; $('#dl').showModal();
    }
  })[D.a]?.();
};
$('#v').oninput = e => { if (e.target.id == 's') { q = e.target.value; grille(); } };
$('#dl').onclick = e => {
  const j = e.target.dataset.j; if (j == null) return; $('#dl').close(); if (j == 'x') return;
  const { qui, pseudo, r } = sp, motif = r ? r.motif : 'Bloqué par beaucoup de gens', fin = +j ? new Date(Date.now() + j * 864e5).toISOString() : null;
  agir('Compte suspendu', 'coulisses_suspendre', { p_qui: qui, p_jours: +j || null, p_motif: motif, p_genre: r?.genre ?? null, p_cible: r?.cible ?? null }, S => {
    if (r) oter(cleR(r))(S);
    S.signalements.forEach(x => { if (x.qui == qui) x.suspendu = true; });
    S.bloques = S.bloques.filter(b => b.qui != qui);
    S.suspendus = [{ qui, pseudo, motif, jusqua: fin }, ...S.suspendus.filter(s => s.qui != qui)];
  });
};
addEventListener('hashchange', () => { open = false; draw(); scrollTo(0, 0); if (S && view() == 'statistiques') chargerStats(); });
for (const t of ['pointerover', 'focusin']) $('#v').addEventListener(t, bulle);
$('#v').addEventListener('pointerleave', () => $('.tip')?.remove());
document.addEventListener('visibilitychange', () => { if (!document.hidden && S) charger(); });
setInterval(() => { if (!document.hidden && S && !$('#dl').open) charger(); }, 60000);
ses ? charger(true) : porte();
}
