// Dev-only: mint a browser session URL for E2E testing without email.
// Usage: node scripts/e2e-session.mjs <service_key> <anon_key> <email>
const [, , SK, ANON, EMAIL] = process.argv;
const BASE = 'https://pktrtqgkzauuapdfmpkd.supabase.co';

const gen = await fetch(`${BASE}/auth/v1/admin/generate_link`, {
  method: 'POST',
  headers: { apikey: SK, Authorization: `Bearer ${SK}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ type: 'magiclink', email: EMAIL, redirect_to: 'http://localhost:8090' }),
}).then((r) => r.json());

if (!gen.email_otp) {
  console.error('generate_link failed:', JSON.stringify(gen).slice(0, 200));
  process.exit(1);
}

const sess = await fetch(`${BASE}/auth/v1/verify`, {
  method: 'POST',
  headers: { apikey: ANON, 'Content-Type': 'application/json' },
  body: JSON.stringify({ type: 'magiclink', email: EMAIL, token: gen.email_otp }),
}).then((r) => r.json());

if (!sess.access_token) {
  console.error('verify failed:', JSON.stringify(sess).slice(0, 200));
  process.exit(1);
}

process.stdout.write(
  `http://localhost:8090/#access_token=${sess.access_token}` +
    `&refresh_token=${sess.refresh_token}&expires_in=3600&token_type=bearer&type=magiclink`,
);
