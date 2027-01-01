// Runs inside Maestro. Throws away older emails to this person, so that the next one holds the new code.
const INBOX = 'http://127.0.0.1:54324/api/v1';
const deleted = http.delete(`${INBOX}/search?query=${encodeURIComponent(`to:${EMAIL}`)}`);
if (!deleted.ok) throw new Error(`The test inbox answered ${deleted.status}.`);
