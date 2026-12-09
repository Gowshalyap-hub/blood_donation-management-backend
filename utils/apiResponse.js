export function sendSuccess(response, statusCode, message, data, meta) {
  const payload = { success: true, message, data };
  if (meta) payload.meta = meta;
  return response.status(statusCode).json(payload);
}

export function sendError(response, statusCode, message, details) {
  const payload = { success: false, message };
  if (details) payload.details = details;
  return response.status(statusCode).json(payload);
}
