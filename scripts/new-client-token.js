/**
 * Génère un jeton d'accès client pour l'outil GEO.
 *   node scripts/new-client-token.js [PRÉFIXE]
 * Affiche le jeton (à transmettre au client, à ne jamais committer) et son empreinte SHA-256
 * à copier dans config/clients.json (champ tokenSha256).
 * Alphabet sans caractères ambigus (pas de 0/O, 1/l/I) : ~124 bits d'aléa pour 25 caractères.
 */
const crypto = require('crypto');

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const prefix = (process.argv[2] || 'GEO').toUpperCase().replace(/[^A-Z0-9]/g, '');

function group(n) {
  let s = '';
  while (s.length < n) {
    const b = crypto.randomBytes(1)[0];
    if (b < 248) s += ALPHABET[b % ALPHABET.length]; // 248 = 8 × 31 : pas de biais
  }
  return s;
}

const token = [prefix, group(5), group(5), group(5), group(5), group(5)].join('-');
const hash = crypto.createHash('sha256').update(token).digest('hex');

console.log(`Jeton (à transmettre au client, ne pas committer) : ${token}`);
console.log(`tokenSha256 (pour config/clients.json)           : ${hash}`);
