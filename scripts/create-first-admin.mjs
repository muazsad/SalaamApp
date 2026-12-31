// Makes the school's first admin and its settings. Run it once per Supabase project, from your own
// computer. Everyone else is added in the app, by an admin. README.md says how to run it.
//
// The secret key can read and change everything, so it is read from the environment and never from
// the command line, which the computer remembers.
import { parseArgs } from 'node:util';

import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

const USAGE = `Usage: node --env-file=.env.admin.local scripts/create-first-admin.mjs \\
  --email EMAIL --name "FULL NAME" --display-name "WHAT PARENTS SEE" --school "SCHOOL NAME" \\
  [--time-zone America/New_York]

SUPABASE_URL and SUPABASE_SECRET_KEY must be set in the environment.`;

const isTimeZone = (name) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: name });
    return true;
  } catch {
    return false;
  }
};

const text = z.string({ error: 'is missing' }).trim().min(1, 'is empty').max(100, 'is too long');
const Input = z.object({
  SUPABASE_URL: z.url({ error: 'is missing or is not an address' }),
  SUPABASE_SECRET_KEY: z.string({ error: 'is missing' }).min(1, 'is missing'),
  '--email': z.string({ error: 'is missing' }).trim().toLowerCase().pipe(z.email('is not an email address')),
  '--name': text,
  '--display-name': text,
  '--school': text,
  '--time-zone': z.string().refine(isTimeZone, 'is not a time zone, such as America/New_York'),
});

function readInput() {
  const option = { type: 'string' };
  const { values } = parseArgs({
    options: {
      email: option,
      name: option,
      'display-name': option,
      school: option,
      'time-zone': { ...option, default: 'America/New_York' },
    },
  });
  const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
  const typed = Object.fromEntries(Object.entries(values).map(([name, value]) => [`--${name}`, value]));
  const input = Input.safeParse({ SUPABASE_URL, SUPABASE_SECRET_KEY, ...typed });
  if (input.success) return input.data;
  throw new Error(input.error.issues.map((issue) => `${issue.path[0]} ${issue.message}`).join('\n'));
}

/** Gives back the data, or stops with what was being done when it failed. */
function check(doing, { data, error }) {
  if (error) throw new Error(`Could not ${doing}: ${error.message}`);
  return data;
}

async function createFirstAdmin(input) {
  const supabase = createClient(input.SUPABASE_URL, input.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const admins = check('look for admins with this key', await supabase.from('staff').select('profile_id').eq('is_admin', true));
  if (admins.length > 0) throw new Error('This school already has an admin, who can add others in the app.');

  // Already confirmed, so that the first code can be sent straight away. There is no password.
  const { user } = check(
    'make the login',
    await supabase.auth.admin.createUser({ email: input['--email'], email_confirm: true }),
  );
  try {
    const profile = { id: user.id, full_name: input['--name'], email: input['--email'] };
    check('save the profile', await supabase.from('profiles').insert(profile));
    // If the settings are already there, they are left as they are.
    const settings = { id: true, school_name: input['--school'], time_zone: input['--time-zone'] };
    check('save the school settings', await supabase.from('school_settings').upsert(settings, { ignoreDuplicates: true }));
    // This comes last: once there is an admin, the database does not let the only one be deleted.
    const staff = { profile_id: user.id, display_name: input['--display-name'], is_admin: true };
    check('make them an admin', await supabase.from('staff').insert(staff));
  } catch (error) {
    // Leave no half-made login. Deleting it also deletes the profile.
    const { error: notRemoved } = await supabase.auth.admin.deleteUser(user.id);
    if (notRemoved) throw new Error(`${error.message}\nThe login could not be removed again: ${notRemoved.message}`);
    throw error;
  }
  return input['--email'];
}

try {
  const email = await createFirstAdmin(readInput());
  console.log(`Done. ${email} can now sign in to the app with a code sent to that address.`);
} catch (error) {
  console.error(`${error.message}\n\n${USAGE}`);
  process.exitCode = 1;
}
