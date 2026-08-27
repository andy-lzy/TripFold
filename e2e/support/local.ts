/**
 * Connection details for the local Supabase stack (`npx supabase start`).
 *
 * These keys are the Supabase CLI's fixed demo keys — byte-identical on every
 * machine and only valid against a local stack — so committing them is safe and
 * intentional. It means e2e needs no secrets, locally or in CI. Never point
 * these at a hosted project.
 */
export const LOCAL_SUPABASE_URL = 'http://127.0.0.1:54321';

export const LOCAL_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';

export const LOCAL_SERVICE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

/**
 * Hard stop against e2e ever touching a hosted project.
 *
 * These tests create users and trips and delete data freely, so pointing them
 * at anything but a loopback stack would be destructive. Called before any
 * fixture does I/O, so a bad edit fails immediately and loudly rather than
 * quietly writing to production.
 */
export function assertLocalOnly(): void {
  const host = new URL(LOCAL_SUPABASE_URL).hostname;
  const loopback = host === '127.0.0.1' || host === 'localhost' || host === '::1';
  if (!loopback) {
    throw new Error(
      `e2e refuses to run against "${LOCAL_SUPABASE_URL}". ` +
        'These tests create and delete data; they may only target a local ' +
        '`supabase start` stack. Never point them at a hosted project.',
    );
  }
  // Swapping in real project keys is the same mistake wearing a hat, so check
  // the issuer rather than the URL alone. The CLI's demo keys are JWTs with
  // iss "supabase-demo"; a hosted project's are issued by its own domain.
  const issuer = JSON.parse(
    Buffer.from(LOCAL_ANON_KEY.split('.')[1], 'base64').toString('utf8'),
  ).iss;
  if (issuer !== 'supabase-demo') {
    throw new Error(
      `e2e key issuer is "${issuer}", expected "supabase-demo" (the local CLI's key). ` +
        'Refusing to run against a non-local project.',
    );
  }
}
