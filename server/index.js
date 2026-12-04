import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { setGlobalDispatcher, EnvHttpProxyAgent } from 'undici';
import { createApp } from './app.js';
import { configuration } from './helseid.js';
import { createHelseIdClient } from './auth.js';
import { createConnectionSettings } from './connection-settings.js';
import { attachBrowserAssets } from './browser-assets.js';

if (process.env.HTTPS_PROXY || process.env.HTTP_PROXY) setGlobalDispatcher(new EnvHttpProxyAgent());
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dev = process.argv.includes('--dev');
const port = Number(process.env.PORT || 3010);
const host = process.env.HOST || '127.0.0.1';
if (!['127.0.0.1', '::1', 'localhost'].includes(host)) throw new Error('Denne enkeltbrukerklienten må bindes til loopback. Bruk lokal kjøring eller SSH-tunnel.');
const settings = await createConnectionSettings({ directory: path.join(root, 'secrets') });
const scope = process.env.HELSEID_SKJEMA_SCOPE?.trim();
const base = configuration();
const documentClient = scope ? createHelseIdClient({ ...base, scope,
  mode: process.env.HELSEID_SKJEMA_AUTH_MODE || 'client_credentials',
  clientId: process.env.HELSEID_SKJEMA_CLIENT_ID || base.clientId,
  keyFile: process.env.HELSEID_SKJEMA_PRIVATE_KEY_FILE || base.keyFile,
  keyId: process.env.HELSEID_SKJEMA_KEY_ID || base.keyId,
  algorithm: process.env.HELSEID_SKJEMA_SIGNING_ALG || base.algorithm,
  audience: process.env.HELSEID_SKJEMA_TTT_AUDIENCE || base.audience,
  apiKey: process.env.HELSEID_SKJEMA_TTT_API_KEY || base.apiKey,
  parent: process.env.HELSEID_SKJEMA_ORGNR_PARENT || base.parent,
  child: process.env.HELSEID_SKJEMA_ORGNR_CHILD || base.child,
  multiTenant: process.env.HELSEID_SKJEMA_MULTI_TENANT == null ? base.multiTenant : process.env.HELSEID_SKJEMA_MULTI_TENANT === 'true',
}) : undefined;
function launchOrigin(value) {
  if (!value) return undefined;
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/'
      || !url.hostname.includes('.') || url.hostname.endsWith('.invalid'))
    throw new Error('SKJEMA_LAUNCH_ORIGIN må være en godkjent, ren HTTPS-origin for leverandørens testmiljø.');
  return url.origin;
}
const launchOrigins = { test01: launchOrigin(process.env.SKJEMA_LAUNCH_ORIGIN_TEST01), test02: launchOrigin(process.env.SKJEMA_LAUNCH_ORIGIN_TEST02) };
const app = createApp({ origin: process.env.APP_ORIGIN || `http://localhost:${port}`, dev,
  client: settings.client, saveSettings: settings.save, documentClient, launchOrigins });
const vite = await attachBrowserAssets(app, { root, dev });
const server = app.listen(port, host);
server.once('listening', () => console.log(`Testklient: http://localhost:${port} · Helsenorge Test01 / Test02`));
server.once('error', async error => {
  console.error(error.code === 'EADDRINUSE'
    ? `Kunne ikke starte: port ${port} er allerede i bruk.\n`
      + `Hvis testklienten allerede kjører, åpne http://localhost:${port}.\n`
      + 'For å starte på nytt: stopp den gamle kjøringen med Ctrl+C i terminalen, og kjør startkommandoen igjen.\n'
      + 'Hvis en annen app bruker porten, velg en annen PORT og tilsvarende APP_ORIGIN i .env.'
    : 'Kunne ikke starte den lokale appserveren. Kontroller vertsnavn og port.');
  await vite?.close();
  process.exit(1);
});
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, async () => {
  await vite?.close(); server.close(() => process.exit(0));
});
