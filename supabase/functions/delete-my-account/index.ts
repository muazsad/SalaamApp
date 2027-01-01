// Deletes the login and the personal details of whoever asks, and nobody else's: it takes no input.
// The students' records stay with the school.
import { withSupabase } from '@supabase/server';

import type { Database } from '../../../src/types/database.ts';
import { isOnlyAdmin, type PeopleProblem, SESSION_ENDED } from '../_shared/people.ts';

const refuse = (problem: PeopleProblem, status: number) => Response.json({ problem }, { status });

export default {
  fetch: withSupabase<Database>({ auth: 'user', errors: { detailed: false } }, async (request, { supabase, supabaseAdmin, userClaims }) => {
    if (!userClaims || request.method !== 'POST') return refuse('invalid', 400);
    // Asked as the caller, because the database refuses a session that has ended. Otherwise whoever had a mistyped
    // address could still delete the account after it was corrected. A login that is gone already is fine.
    const asked = await supabase.rpc('server_time');
    if (asked.error) return asked.error.code === SESSION_ENDED ? refuse('invalid', 401) : refuse('failed', 500);
    const { data: admins, error } = await supabaseAdmin.from('staff').select('profile_id').eq('is_admin', true).eq('is_active', true);
    if (error) return refuse('failed', 500);
    if (isOnlyAdmin(userClaims.id, admins)) return refuse('last_admin', 409);
    // Deleting the login also deletes the profile, the staff row, the links to children, the phones
    // and the messages.
    const deleted = await supabaseAdmin.auth.admin.deleteUser(userClaims.id);
    if (deleted.error && deleted.error.code !== 'user_not_found') return refuse('failed', 500);
    return Response.json({ person_id: userClaims.id });
  }),
};
