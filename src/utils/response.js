export class ApiError extends Error {
  constructor(status, message, errors = {}) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export function success(res, message, data, status = 200) {
  const body = { success: true, message };
  if (data !== undefined) body.data = data;
  return res.status(status).json(body);
}

export function failure(res, status, message, errors = {}) {
  return res.status(status).json({ success: false, message, errors });
}
