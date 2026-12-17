// Consistent error format for the whole API:
//   { "error": { "code": "SOME_CODE", "message": "English text", "fields": [...] } }
// The frontend translates "code" into the user's language.

// Helper to create an error with a status and code: throw new ApiError(404, 'TASK_NOT_FOUND')
class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message || code);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

// Runs when no route matched.
function notFound(req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
}

// Runs when any route throws or calls next(err).
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Bad JSON sent by the client
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Invalid JSON body' } });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body too large' } });
  }
  // Invalid ObjectId in a URL, e.g. /tasks/abc
  if (err.name === 'CastError') {
    return res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid id' } });
  }
  // Duplicate key (unique index), e.g. email already used
  if (err.code === 11000) {
    return res.status(409).json({ error: { code: 'EMAIL_TAKEN', message: 'Email already registered' } });
  }
  if (err.message === 'CORS_NOT_ALLOWED') {
    return res.status(403).json({ error: { code: 'CORS_NOT_ALLOWED', message: 'Origin not allowed' } });
  }
  // Errors we threw on purpose (ApiError) keep their own message; unknown errors are hidden.
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, fields: err.fields } });
  }
  console.error(err);
  res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Something went wrong on the server' } });
}

module.exports = { ApiError, notFound, errorHandler };
