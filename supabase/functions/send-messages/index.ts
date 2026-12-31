// Runs every minute, and does what section 5 of docs/SPEC.md says. Supabase does not check a login for
// it (verify_jwt is off in config.jsonc), so it answers only to the secret key named "cron".
import { withSupabase } from '@supabase/server';

import type { Database } from '../../../src/types/database.ts';
import { expoPush, isLocal, pushAddress } from './push.ts';
import { runSender } from './run.ts';

// All that is used of Deno, so that `npm run check` can read this file without Deno's own types.
declare const Deno: { env: { get(name: string): string | undefined } };

const LONGEST_RUN_MS = 40_000; // the next one starts after a minute

const url = Deno.env.get('SUPABASE_URL') ?? '';

/** The local stack has a single secret key, called "default", so there it stands in for "cron". */
function localKeys(): { secretKeys: Record<string, string> } | undefined {
  const { default: only } = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
  return isLocal(url) && only ? { secretKeys: { default: only, cron: only } } : undefined;
}

export default {
  fetch: withSupabase<Database>({ auth: 'secret:cron', errors: { detailed: false }, env: localKeys() }, async (_request, { supabaseAdmin }) => {
    const address = pushAddress(Deno.env.get('PUSH_SERVICE_URL'), url);
    if (address === null) {
      console.error('send-messages: PUSH_SERVICE_URL is missing or not allowed here, so nothing was sent.');
      return Response.json({ failed: ['push_service_url'] }, { status: 500 });
    }
    const push = expoPush({ address, accessToken: Deno.env.get('EXPO_ACCESS_TOKEN'), until: Date.now() + LONGEST_RUN_MS });
    const result = await runSender({ server: supabaseAdmin, push, now: new Date() });
    return Response.json(result, { status: result.failed.length > 0 ? 500 : 200 });
  }),
};
