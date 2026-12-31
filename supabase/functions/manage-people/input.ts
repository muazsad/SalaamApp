import { z } from 'zod';

import { PHONE } from '../_shared/people.ts';

const name = z.string().trim().min(1).max(100);
const ids = z.array(z.uuid()).max(500);

const details = z
  .strictObject({
    full_name: name,
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)).nullable(),
    phone: z.string().regex(PHONE).nullable(),
  })
  .refine(({ email, phone }) => email !== null || phone !== null);

const add = z
  .strictObject({
    action: z.literal('add'),
    details,
    staff: z.strictObject({ display_name: name, is_admin: z.boolean(), class_ids: ids }).nullable(),
    child_ids: ids,
  })
  // Someone who is neither would have a login that opens nothing.
  .refine(({ staff, child_ids }) => staff !== null || child_ids.length > 0)
  // Staff work in the app, so they have to be able to sign in.
  .refine(({ staff, details: { email } }) => staff === null || email !== null);

/** What the app may ask for. Anything else is refused before it reaches the database. */
export const Input = z.discriminatedUnion('action', [
  add,
  z.strictObject({ action: z.literal('change'), person_id: z.uuid(), details }),
  z.strictObject({ action: z.literal('remove'), person_id: z.uuid() }),
]);
