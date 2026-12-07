export function apiNotFound(req, res) {
  res.status(404).json({ message: `API route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(error, _req, res, _next) {
  const statusCode = error.statusCode ?? error.status ?? 500;
  if (statusCode >= 500) console.error('Request failed:', error.name);

  res.status(statusCode).json({
    message:
      error.isOperational
        ? error.message
        : statusCode < 500 ? 'Invalid request.' : 'An unexpected server error occurred.',
  });
}
