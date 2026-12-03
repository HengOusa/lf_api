import 'dotenv/config';

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters.');

export const config = {
  supabaseUrl: required('SUPABASE_URL'),
  supabaseKey: required('SUPABASE_SERVICE_ROLE_KEY'),
  jwtSecret,
  jwtTtl: Number(process.env.JWT_TTL_MINUTES || 15) * 60,                 // seconds
  jwtRefreshTtl: Number(process.env.JWT_REFRESH_TTL_MINUTES || 43200) * 60, // seconds
  corsOrigins: (process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean),
  port: Number(process.env.PORT || 8000),
};
