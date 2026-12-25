// Compte les visites de teffy.app : la page, d'où vient la visite et le pays.
// Aucun cookie, rien d'enregistré dans l'appareil, aucun identifiant.
(() => {
  'use strict';
  const U = 'https://fnjvfndpgmgkbnydmhbh.supabase.co', K = 'sb_publishable_mcshox90KPQ3Zjl6LAFCEg_TpMDACrA';   // clé publique seulement
  const n = navigator;
  if (location.hostname !== 'teffy.app' && location.hostname !== 'www.teffy.app') return;
  if (n.webdriver || n.globalPrivacyControl || n.doNotTrack === '1') return;
  const page = { '': 'accueil', confidentialite: 'confidentialite', conditions: 'conditions', 'mentions-legales': 'mentions-legales' }[location.pathname.replace(/index\.html$/, '').replace(/^\/|\/$/g, '')];
  if (!page) return;

  const LIENS = { tiktok: 'tiktok', insta: 'instagram', instagram: 'instagram', youtube: 'youtube', facebook: 'facebook', whatsapp: 'whatsapp', snap: 'snapchat' };
  const SITES = [[/(^|\.)tiktok\.com$/, 'tiktok'], [/(^|\.)instagram\.com$/, 'instagram'], [/(^|\.)google\.[a-z.]+$/, 'google'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'], [/(^|\.)facebook\.com$/, 'facebook'], [/(^|\.)whatsapp\.com$/, 'whatsapp'], [/(^|\.)snapchat\.com$/, 'snapchat'], [/(^|\.)teffy\.app$/, 'interne']];
  const source = () => {
    let h = ''; try { h = new URL(document.referrer).hostname; } catch {}
    if (/(^|\.)teffy\.app$/.test(h)) return 'interne';
    const lien = LIENS[(new URLSearchParams(location.search).get('de') || '').toLowerCase()];
    if (lien) return lien;
    for (const [r, s] of SITES) if (r.test(h)) return s;
    // Le navigateur intégré de ces applis ne dit pas toujours d'où vient la visite.
    if (/TikTok|musical_ly|Bytedance/i.test(n.userAgent)) return 'tiktok';
    if (/Instagram/i.test(n.userAgent)) return 'instagram';
    if (/Snapchat/i.test(n.userAgent)) return 'snapchat';
    if (/FBAN|FBAV/.test(n.userAgent)) return 'facebook';
    return h ? 'autre' : 'direct';
  };
  // Sert seulement si le réseau ne donne pas le pays.
  const ZONES = { FR: 'Europe/Paris', IL: 'Asia/Jerusalem Asia/Tel_Aviv', BE: 'Europe/Brussels', CH: 'Europe/Zurich', LU: 'Europe/Luxembourg', MC: 'Europe/Monaco', GB: 'Europe/London', ES: 'Europe/Madrid Atlantic/Canary', IT: 'Europe/Rome', DE: 'Europe/Berlin', NL: 'Europe/Amsterdam', PT: 'Europe/Lisbon', AT: 'Europe/Vienna', US: 'America/New_York America/Chicago America/Denver America/Los_Angeles America/Phoenix America/Detroit Pacific/Honolulu', CA: 'America/Toronto America/Montreal America/Vancouver America/Edmonton America/Winnipeg America/Halifax', MA: 'Africa/Casablanca', TN: 'Africa/Tunis', DZ: 'Africa/Algiers', RE: 'Indian/Reunion', GP: 'America/Guadeloupe', MQ: 'America/Martinique', BR: 'America/Sao_Paulo', AR: 'America/Argentina/Buenos_Aires', MX: 'America/Mexico_City', AU: 'Australia/Sydney Australia/Melbourne', ZA: 'Africa/Johannesburg', AE: 'Asia/Dubai' };
  const envoyer = () => {
    let pays = '';
    try { const z = Intl.DateTimeFormat().resolvedOptions().timeZone; pays = Object.keys(ZONES).find(p => ZONES[p].split(' ').includes(z)) || ''; } catch {}
    fetch(U + '/rest/v1/rpc/compter', { method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: { apikey: K, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_page: page, p_source: source(), p_pays: pays }) }).catch(() => {});
  };
  document.prerendering ? document.addEventListener('prerenderingchange', envoyer, { once: true }) : envoyer();
})();
