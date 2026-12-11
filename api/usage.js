/**
 * Limite quotidienne par utilisateur (jeton d'équipe ou jeton client)
 *  - 1 unité = 1 appel /api/llm (une question à un canal) ou 1 suggestion de prompts.
 *    Une étude de 10 prompts sur 5 canaux = 50 unités.
 *  - Clients : `dailyLimit` dans config/clients.json, sinon CLIENT_DAILY_LIMIT (défaut 150, soit 3 études de 10 prompts).
 *  - Jeton d'équipe : TEAM_DAILY_LIMIT (défaut 1000 ; 0 = illimité).
 *  - Remise à zéro à minuit, heure de Paris. Compteurs en mémoire : un redémarrage Render les remet à zéro.
 *  - Alerte (api/alerts.js) la première fois qu'un utilisateur atteint sa limite dans la journée.
 */
const { notify } = require('./alerts.js');

const counters = new Map(); // `${jour}|${utilisateur}` -> unités consommées
const today = () => new Date().toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' }); // AAAA-MM-JJ

function limitOf(access) {
  if (access.role === 'client') {
    if (Number.isFinite(access.dailyLimit)) return access.dailyLimit;
    return parseInt(process.env.CLIENT_DAILY_LIMIT || '150', 10) || 150;
  }
  const v = parseInt(process.env.TEAM_DAILY_LIMIT ?? '1000', 10);
  return Number.isFinite(v) ? v : 1000;
}
const userKey = (access) => access.role === 'client' ? `client:${access.id}` : 'team';
const userLabel = (access) => access.role === 'client' ? access.name : "jeton d'équipe";

function usageOf(access) {
  const day = today();
  const used = counters.get(`${day}|${userKey(access)}`) || 0;
  const limit = limitOf(access);
  return { day, used, limit: limit > 0 ? limit : null, remaining: limit > 0 ? Math.max(0, limit - used) : null };
}

/** À appeler après checkAuth. Consomme `units` ou répond 429 et renvoie false. */
function consume(req, res, units = 1) {
  const access = req.geoAccess;
  const u = usageOf(access);
  if (u.limit !== null && u.used + units > u.limit) {
    notify(`limit:${u.day}:${userKey(access)}`, `Limite quotidienne atteinte : ${userLabel(access)}`,
      `${userLabel(access)} a atteint sa limite de ${u.limit} analyses pour aujourd'hui (${u.day}).\n` +
      `Elle se remet à zéro à minuit. Pour la changer : dailyLimit dans config/clients.json, ` +
      `ou CLIENT_DAILY_LIMIT / TEAM_DAILY_LIMIT sur Render.`).catch(() => {});
    res.status(429).json({
      error: 'Daily limit', code: 'daily_limit', ...u,
      message: `Limite quotidienne atteinte (${u.limit} analyses par jour). Elle se remet à zéro à minuit.`
    });
    return false;
  }
  counters.set(`${u.day}|${userKey(access)}`, u.used + units);
  for (const k of counters.keys()) if (!k.startsWith(u.day)) counters.delete(k);
  return true;
}

module.exports = { consume, usageOf };
