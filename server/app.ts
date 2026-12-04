import compression from 'compression';
import express from 'express';
import {carRouter} from './api/car.ts';
import {apiRouter} from './api/routes.ts';
import {observability} from './observability/logger.ts';
import {
  apiRateLimiter,
  corsMiddleware,
  requestMetricsMiddleware,
  securityHeadersMiddleware,
} from './security/middleware.ts';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(compression());
  app.use(securityHeadersMiddleware);
  app.use(corsMiddleware);
  app.use(requestMetricsMiddleware);
  app.use(express.json({limit: '2mb'}));

  // Terra CAR API v1
  app.use('/api/v1', apiRateLimiter(240, 60_000), apiRouter);
  app.use('/api/v1/car', carRouter);

  // Structured 404 for unknown API paths
  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: {
        code: 'ENDPOINT_NOT_FOUND',
        message: 'Endpoint não encontrado. Consulte /api/v1/openapi.json.',
      },
    });
  });

  // Safe error handler
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    observability.log('error', 'unhandled_server_error', {message: err.message});
    res.status(500).json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Ocorreu um erro interno ao processar a solicitação.',
      },
    });
  });

  return app;
}
