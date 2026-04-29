// Manejo centralizado de errores y respuestas 404
function notFoundHandler(_req, res, _next) {
  res.status(404).json({ error: 'Recurso no encontrado' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  console.error('[ERROR]', err);
  if (err.name === 'ZodError') {
    return res.status(400).json({ error: 'Datos inválidos', details: err.issues });
  }
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    error: err.message || 'Error interno del servidor',
  });
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = { notFoundHandler, errorHandler, HttpError };
