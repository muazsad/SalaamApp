// The three logins of the test site. Everyone may use them, so the password is no secret: it is in the
// page that every visitor loads. It opens nothing but made-up data, in one database that is emptied and
// filled again every night (supabase/test-site). No other database has these logins with this password.

export const PASSWORD = 'made-up-data-open-to-everyone';

export const LOGINS = [
  { label: 'Try as teacher', email: 'kareem@example.com' },
  { label: 'Try as parent', email: 'parent01@example.com' },
  { label: 'Try as admin', email: 'admin@example.com' },
] as const;
