import express from 'express';

export function createMetricsRouter({ metricsService, auth }) {
  const router = express.Router();

  router.get('/', auth.requireAuth, async (req, res, next) => {
    try {
      const projectId =
        req.auth.role === 'project'
          ? req.auth.project.slug
          : req.query.project
            ? String(req.query.project).toLowerCase()
            : null;
      const summary = await metricsService.getSummary({ projectId });
      res.json({ success: true, ...summary });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
