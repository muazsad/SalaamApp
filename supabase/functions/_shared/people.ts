// What the app asks of manage-people and delete-my-account, and what they answer. The app and the
// Edge Functions both load this file, so it imports nothing.

/** Who someone is and how to reach them. At least one of email and phone is needed. */
export type Details = {
  full_name: string;
  /** What they sign in with. Null for a parent who only gets texts. */
  email: string | null;
  /** Such as "+14135550123". */
  phone: string | null;
};

/** What makes someone a teacher. */
export type Staff = {
  /** What parents see, such as "Ustadh Kareem". */
  display_name: string;
  is_admin: boolean;
  class_ids: string[];
};

export type NewPerson = {
  details: Details;
  /** Null for someone who only is a parent. */
  staff: Staff | null;
  /** The children of a parent. */
  child_ids: string[];
};

export type PeopleRequest =
  | ({ action: 'add' } & NewPerson)
  | { action: 'change'; person_id: string; details: Details }
  | { action: 'remove'; person_id: string };

/** Why nothing was done. "failed" means that the server could not do it now, and trying again may help. */
export type PeopleProblem =
  | 'not_admin'
  | 'invalid'
  | 'email_taken'
  | 'phone_taken'
  | 'email_needed'
  | 'last_admin'
  | 'not_found'
  | 'failed';

/** The same rule as in the database: a plus, the country, and at most 15 digits. */
export const PHONE = /^\+[1-9][0-9]{7,14}$/;

/** The code of the database's own rule that the school keeps an active admin (migration 0003). */
export const LAST_ADMIN = 'CP001';

/** What the database says to a session that has ended (`check_session`, migration 0021). */
export const SESSION_ENDED = 'PT401';

/** Whether the school would be left without an admin if this person went. */
export const isOnlyAdmin = (personId: string, activeAdmins: readonly { profile_id: string }[]): boolean =>
  activeAdmins.length === 1 && activeAdmins[0].profile_id === personId;
