import { ApiError, failure } from '../utils/response.js';

export function notFound(req, res) {
  return failure(res, 404, 'Not found.');
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof ApiError) return failure(res, err.status, err.message, err.errors);
  if (err?.type === 'entity.parse.failed') return failure(res, 400, 'Malformed JSON.');
  if (err?.type === 'entity.too.large') return failure(res, 413, 'Payload too large.');

  console.error(err);
  return failure(res, 500, 'Server error.');
}
