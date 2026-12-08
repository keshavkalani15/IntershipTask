import fs from 'node:fs';
import ts from 'typescript';

const parsed = ts.parseConfigFileTextToJson('wrangler.jsonc', fs.readFileSync('wrangler.jsonc', 'utf8'));
if (parsed.error) throw new Error('wrangler.jsonc is not valid JSONC.');
const config = parsed.config;
const production = config.env?.production;
const errors = [];
if (production?.name !== config.name) errors.push('Set env.production.name to the same Worker name as the root name.');
const database = production?.d1_databases?.find(binding => binding.binding === 'DB');
if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(database?.database_id ?? '')) {
  errors.push('Replace env.production.d1_databases[0].database_id with your real Cloudflare D1 database ID.');
}
try {
  const url = new URL(production?.vars?.BETTER_AUTH_URL);
  if (url.protocol !== 'https:' || url.origin !== production.vars.BETTER_AUTH_URL || /(^|\.)(example|localhost)(\.|$)/i.test(url.hostname)) {
    errors.push('Set env.production.vars.BETTER_AUTH_URL to your real HTTPS origin, without a trailing slash.');
  }
} catch { errors.push('Set env.production.vars.BETTER_AUTH_URL to your real HTTPS origin.'); }
if (production?.vars?.APP_ENV !== 'production') errors.push('Production APP_ENV must be production.');
if (errors.length) {
  console.error('Cloudflare setup is incomplete:\n' + errors.map(error => `- ${error}`).join('\n'));
  process.exitCode = 1;
} else {
  console.log('Production Worker name, HTTPS origin and D1 ID are configured.');
  console.log('Also configure BETTER_AUTH_SECRET as a Cloudflare runtime secret and complete the one-time database setup.');
}
