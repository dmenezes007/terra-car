import compression from 'compression';
import express from 'express';
import { createApiRouter } from './api/routes.ts';
import { restrictiveCors, securityHeaders } from './security/middleware.ts';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', process.env.VERCEL || process.env.TRUST_PROXY === '1' ? 1 : false);

  app.use(compression());
  app.use(securityHeaders);
  app.use(restrictiveCors);
  app.use(express.json({ limit: '2mb' }));

  // Mount Terra CAR versioned API
  app.use('/api/v1', createApiRouter());

  // Structured 404 for unknown API paths
  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: 'Endpoint de API não encontrado',
      code: 'API_ENDPOINT_NOT_FOUND',
      docs: '/api/v1/openapi.json',
    });
  });

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = (err as {status?: number}).status;
    if (status === 400 || status === 413) {
      res.status(status).json({error: 'Corpo inválido ou acima do limite permitido.'});
      return;
    }
    res.status(500).json({error: 'Falha interna na API', code: 'API_ERROR'});
  });
  return app;
}
