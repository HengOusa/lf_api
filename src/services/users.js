import { supabase } from '../supabase.js';

const PUBLIC_COLUMNS = 'id, name, email, avatar';

export function toResource(user) {
  return { id: String(user.id), name: user.name, email: user.email, avatar: user.avatar ?? null };
}

export async function create({ name, email, password }) {
  const { data, error } = await supabase
    .from('users')
    .insert({ name, email, password })
    .select(PUBLIC_COLUMNS)
    .single();
  if (error) throw error; // code 23505 = duplicate email
  return data;
}

export async function findByEmail(email) {
  const { data, error } = await supabase.from('users').select('*').eq('email', email).maybeSingle();
  if (error) throw error;
  return data;
}

export async function findById(id) {
  const numeric = Number(id);
  if (!Number.isSafeInteger(numeric)) return null;
  const { data, error } = await supabase.from('users').select(PUBLIC_COLUMNS).eq('id', numeric).maybeSingle();
  if (error) throw error;
  return data;
}
