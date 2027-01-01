// Runs every minute once texting is switched on (section 23 of docs/SPEC.md). Supabase does not check a login for it
// (verify_jwt is off in config.jsonc), so it answers only to the secret key named "cron".
//
// It is switched off in two places: here, where it refuses to start without its settings, and in the database, where
// private.texting says so.
import { withSupabase } from '@supabase/server';

import type { Database } from '../../../src/types/database.ts';
import { textSettings } from '../_shared/text-settings.ts';
import { codeOf, sendTexts } from './run.ts';
import { twilio } from './twilio.ts';

// All that is used of Deno, so that `npm run check` can read this file without Deno's own types.
declare const Deno: { env: { get(name: string): string | undefined } };

const LONGEST_RUN_MS = 35_000; // one text can take 20 seconds more, and the next run starts after a minute

const url = Deno.env.get('SUPABASE_URL') ?? '';

/** The local stack has a single secret key, called "default", so there it stands in for "cron". */
function localKeys(): { secretKeys: Record<string, string> } | undefined {
  const { default: only } = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
  return url.startsWith('http://') && only ? { secretKeys: { default: only, cron: only } } : undefined;
}

export default {
  fetch: withSupabase<Database>({ auth: 'secret:cron', errors: { detailed: false }, env: localKeys() }, async (_request, { supabaseAdmin }) => {
    const read = textSettings((name) => Deno.env.get(name), url);
    if ('missing' in read) {
      console.error(`send-texts: missing or not allowed here, so nothing was sent: ${read.missing.join(', ')}`);
      return Response.json({ failed: read.missing }, { status: 500 });
    }
    try {
      return Response.json(await sendTexts({ server: supabaseAdmin, service: twilio(read.settings), until: Date.now() + LONGEST_RUN_MS }));
    } catch (error) {
      console.error('send-texts:', codeOf(error)); // never the message, which can hold a name
      return Response.json({ failed: [codeOf(error)] }, { status: 500 });
    }
  }),
};
