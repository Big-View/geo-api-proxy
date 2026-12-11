/**
 * Alertes de l'équipe Big View
 *  - Envoi par e-mail via l'API Brevo (BREVO_API_KEY) et/ou par webhook (ALERT_WEBHOOK_URL :
 *    Slack, Google Chat, Make… reçoivent { text }). Sans l'un ni l'autre : journal Render seulement.
 *  - Une même alerte (clé) n'est renvoyée qu'après ALERT_COOLDOWN_HOURS (défaut 6 h).
 *
 * Variables d'environnement :
 *   BREVO_API_KEY         clé API Brevo (e-mail transactionnel)
 *   ALERT_EMAIL           destinataire(s), séparés par des virgules (défaut florent.buil@big-view.fr)
 *   ALERT_FROM            expéditeur validé dans Brevo (défaut : le premier destinataire)
 *   ALERT_WEBHOOK_URL     webhook optionnel
 *   ALERT_COOLDOWN_HOURS  délai avant de renvoyer la même alerte (défaut 6)
 */
const DEFAULT_TO = 'florent.buil@big-view.fr';
const PROVIDER_NAMES = { openai: 'ChatGPT (OpenAI)', anthropic: 'Claude (Anthropic)', google: 'Gemini (Google)', perplexity: 'Perplexity', google_overviews: 'Google Overviews (SerpAPI)' };

const lastSent = new Map(); // clé -> horodatage

async function notify(key, subject, text) {
  const cooldown = (parseFloat(process.env.ALERT_COOLDOWN_HOURS || '6') || 6) * 3600 * 1000;
  const now = Date.now();
  if (lastSent.has(key) && now - lastSent.get(key) < cooldown) return false;
  lastSent.set(key, now);
  console.error(`🚨 [ALERTE] ${subject} — ${text.replace(/\s+/g, ' ').slice(0, 300)}`);

  const jobs = [];
  if (process.env.BREVO_API_KEY) {
    const to = String(process.env.ALERT_EMAIL || DEFAULT_TO).split(',').map(s => s.trim()).filter(Boolean);
    const from = process.env.ALERT_FROM || to[0];
    jobs.push(fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: from, name: 'Outil GEO Big View' },
        to: to.map(email => ({ email })),
        subject: `[Outil GEO] ${subject}`,
        textContent: text
      })
    }).then(async r => { if (!r.ok) throw new Error(`Brevo ${r.status}: ${(await r.text()).slice(0, 200)}`); }));
  }
  if (process.env.ALERT_WEBHOOK_URL) {
    jobs.push(fetch(process.env.ALERT_WEBHOOK_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: `[Outil GEO] ${subject}\n${text}` })
    }).then(r => { if (!r.ok) throw new Error(`Webhook ${r.status}`); }));
  }
  const results = await Promise.allSettled(jobs);
  for (const r of results) if (r.status === 'rejected') console.error('⚠️ [ALERTE] envoi impossible :', r.reason && r.reason.message);
  return true;
}

/**
 * Erreur d'un fournisseur qui bloque l'outil (quota, crédit, facturation, clé refusée),
 * par opposition à une erreur passagère (limite de débit, surcharge, 5xx).
 * Renvoie 'quota' | 'key' | null.
 */
function blockingKind(message) {
  const m = String(message || '');
  if (/insufficient_quota|exceeded your (current )?quota|quota exceeded|credit balance|insufficient (credits|balance|funds)|billing|payment required|\b402\b|RESOURCE_EXHAUSTED|run out of searches|searches? (limit|left)|plan.*limit/i.test(m)) return 'quota';
  if (/\b401\b|invalid.{0,20}api.?key|api key not valid|incorrect api key|authentication|unauthori[sz]ed|permission denied|key not configured|API_KEY_INVALID/i.test(m)) return 'key';
  return null;
}

/** À appeler sur chaque erreur d'un fournisseur : alerte l'équipe si l'outil est bloqué. */
function providerFailure(provider, message, who) {
  const kind = blockingKind(message);
  if (!kind) return null;
  const name = PROVIDER_NAMES[provider] || provider;
  const what = kind === 'quota' ? 'quota ou crédit épuisé' : 'clé API refusée ou absente';
  notify(`${kind}:${provider}`, `${name} bloqué : ${what}`,
    `L'outil GEO ne peut plus interroger ${name} : ${what}.\n\n` +
    `Erreur renvoyée : ${String(message).slice(0, 500)}\n` +
    `Utilisateur concerné : ${who || 'inconnu'}\n\n` +
    (kind === 'quota'
      ? `À faire : recharger le crédit ou relever le quota sur la console du fournisseur.`
      : `À faire : vérifier la clé dans les variables d'environnement Render.`) +
    `\nCette alerte ne sera pas renvoyée avant ${process.env.ALERT_COOLDOWN_HOURS || 6} h.`
  ).catch(e => console.error('⚠️ [ALERTE]', e.message));
  return kind;
}

module.exports = { notify, blockingKind, providerFailure, PROVIDER_NAMES };
