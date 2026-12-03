import { supabase } from '../supabase.js';

const WINDOW_MS = 60_000;
const MAX_PER_EMAIL_IP = 5;
const MAX_PER_IP = 30;

const since = () => new Date(Date.now() - WINDOW_MS).toISOString();

async function check(filters, max) {
  let query = supabase
    .from('login_attempts')
    .select('created_at', { count: 'exact' })
    .gte('created_at', since())
    .order('created_at', { ascending: true })
    .limit(1);
  for (const [column, value] of Object.entries(filters)) query = query.eq(column, value);

  const { data, count, error } = await query;
  if (error) throw error;
  if ((count ?? 0) < max) return 0;

  const oldest = new Date(data[0].created_at).getTime();
  return Math.max(1, Math.ceil((oldest + WINDOW_MS - Date.now()) / 1000));
}

/** Returns 0 if allowed, otherwise the number of seconds to wait. */
export async function retryAfter(email, ip) {
  const [perEmail, perIp] = await Promise.all([
    check({ email, ip }, MAX_PER_EMAIL_IP),
    check({ ip }, MAX_PER_IP),
  ]);
  return Math.max(perEmail, perIp);
}

export async function recordFailure(email, ip) {
  const { error } = await supabase.from('login_attempts').insert({ email, ip });
  if (error) throw error;
}

export async function clear(email, ip) {
  await supabase.from('login_attempts').delete().eq('email', email).eq('ip', ip);
}
