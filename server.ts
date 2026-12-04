import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {createApp} from './server/app.ts';
import {observability} from './server/observability/logger.ts';
import {runPerformanceBenchmark} from './server/services/benchmarkService.ts';

export {createApp};

dotenv.config();

async function startServer() {
  const PORT = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';
  const app = createApp();

  // Execute initial baseline Performance Lab measurement at startup so real evidence is immediately available
  runPerformanceBenchmark(10);

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, {maxAge: '7d'}));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    observability.log('info', 'terra_car_server_started', {
      port: PORT,
      mode: isProd ? 'production' : 'development',
    });
  });
}

// Only bind port when run directly (allows importing createApp in Vitest tests)
const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(process.cwd(), 'server.ts');

if (isDirectExecution) {
  startServer().catch((err) => {
    observability.log('error', 'server_boot_failed', {message: String(err)});
    process.exit(1);
  });
}
