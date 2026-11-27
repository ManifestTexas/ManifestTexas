// Public settings the browser needs. The anon key is meant to be public; row-level security protects the data.
import { env, json, paymentsReady } from '../lib/server.js';

export function GET() {
  const key = env('STRIPE_SECRET_KEY');
  return json({
    supabaseUrl: env('SUPABASE_URL') || null,
    supabaseAnonKey: env('SUPABASE_ANON_KEY') || null,
    payments: paymentsReady() ? (key.startsWith('sk_live_') || key.startsWith('rk_live_') ? 'live' : 'test') : null
  });
}
