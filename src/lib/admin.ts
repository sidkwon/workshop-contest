export const ADMIN_EMAILS = [
  "sinjoongk@google.com",
  "admin@sinjoongk.altostrat.com",
];

export function isAdmin(email?: string | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.toLowerCase());
}
