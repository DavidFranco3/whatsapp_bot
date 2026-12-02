import crypto from 'node:crypto';
import { ApiError } from '../utils/errors.js';

function safeEquals(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function extractCredentials(req) {
  const adminHeader = req.get('x-admin-key');
  const apiKeyHeader = req.get('x-api-key');
  const authHeader = req.get('authorization');

  let bearer = null;
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    bearer = authHeader.slice(7).trim();
  }

  return {
    adminKey: adminHeader || null,
    apiKey: apiKeyHeader || null,
    bearer,
  };
}

export function createAuthMiddleware(config, projectService) {
  const isValidAdmin = (candidate) => Boolean(candidate && safeEquals(candidate, config.adminApiKey));

  const requireAdmin = (req, _res, next) => {
    const { adminKey, bearer } = extractCredentials(req);
    if (isValidAdmin(adminKey) || isValidAdmin(bearer)) {
      req.auth = { role: 'admin', project: null };
      return next();
    }
    return next(
      new ApiError(401, 'Se requiere una clave administrativa válida en el encabezado X-Admin-Key.', 'UNAUTHORIZED_ADMIN')
    );
  };

  const requireAuth = async (req, _res, next) => {
    try {
      const { adminKey, apiKey, bearer } = extractCredentials(req);

      if (isValidAdmin(adminKey) || isValidAdmin(bearer)) {
        req.auth = { role: 'admin', project: null };
        return next();
      }

      const candidateKey = apiKey || bearer;
      if (candidateKey) {
        const project = await projectService.findByApiKey(candidateKey);
        if (project) {
          if (!project.active) {
            return next(
              new ApiError(403, `El proyecto '${project.slug}' está desactivado.`, 'PROJECT_INACTIVE')
            );
          }
          req.auth = { role: 'project', project };
          return next();
        }
      }

      return next(
        new ApiError(
          401,
          'Autenticación requerida. Envía X-API-Key (clave del proyecto) o X-Admin-Key.',
          'UNAUTHORIZED'
        )
      );
    } catch (error) {
      return next(error);
    }
  };

  return { requireAdmin, requireAuth };
}

/**
 * Ensures project-scoped keys can only act on their own project, while admin keys can target any project.
 */
export function resolveAuthorizedProjectId(req, requestedProjectId) {
  if (req.auth?.role === 'project') {
    const ownSlug = req.auth.project.slug;
    if (requestedProjectId && requestedProjectId.toLowerCase() !== ownSlug) {
      throw new ApiError(
        403,
        `Tu API Key pertenece al proyecto '${ownSlug}' y no tiene acceso a '${requestedProjectId}'.`,
        'FORBIDDEN_PROJECT'
      );
    }
    return ownSlug;
  }

  if (!requestedProjectId) {
    throw new ApiError(
      400,
      'Cuando usas X-Admin-Key debes especificar el campo "project" (slug del proyecto).',
      'PROJECT_REQUIRED'
    );
  }

  return String(requestedProjectId).trim().toLowerCase();
}
