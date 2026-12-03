import { z } from 'zod';
import { ApiError } from './response.js';

const field = (label) =>
  z.string({
    required_error: `The ${label} field is required.`,
    invalid_type_error: `The ${label} field must be a string.`,
  });

const email = field('email')
  .trim()
  .toLowerCase()
  .min(1, 'The email field is required.')
  .max(255, 'The email field must not be greater than 255 characters.')
  .email('The email field must be a valid email address.');

export const registerSchema = z.object({
  name: field('name')
    .trim()
    .min(1, 'The name field is required.')
    .max(255, 'The name field must not be greater than 255 characters.'),
  email,
  // bcrypt only uses the first 72 bytes, so longer passwords are rejected instead of silently truncated.
  password: field('password')
    .min(12, 'The password field must be at least 12 characters.')
    .max(72, 'The password field must not be greater than 72 characters.'),
});

export const loginSchema = z.object({
  email,
  password: field('password').min(1, 'The password field is required.'),
});

export function validate(schema, body) {
  const result = schema.safeParse(body ?? {});
  if (result.success) return result.data;
  throw new ApiError(422, 'The given data was invalid.', result.error.flatten().fieldErrors);
}
