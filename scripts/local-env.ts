import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';

/** Shell values take priority; .dev.vars takes priority over .env. */
export function loadLocalEnvFiles() {
  for (const filename of ['.dev.vars', '.env']) {
    const file = path.resolve(filename);
    if (!fs.existsSync(file)) continue;
    for (const [key, value] of Object.entries(parseEnv(fs.readFileSync(file, 'utf8')))) {
      if (!(key in process.env)) process.env[key] = value;
    }
  }
}
