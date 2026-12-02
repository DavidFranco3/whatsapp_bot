import { ZodError } from 'zod';
import { ApiError } from '../utils/errors.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
    code: 'ROUTE_NOT_FOUND',
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: 'Error de validación en los datos enviados.',
      code: 'VALIDATION_ERROR',
      details: err.errors.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  if (err instanceof ApiError) {
    return res.status(err.status).json({
      success: false,
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      error: 'El cuerpo de la petición no es un JSON válido.',
      code: 'INVALID_JSON',
    });
  }

  console.error('[UnhandledError]', err);
  return res.status(500).json({
    success: false,
    error: err?.message || 'Error interno del servidor.',
    code: 'INTERNAL_SERVER_ERROR',
  });
}
