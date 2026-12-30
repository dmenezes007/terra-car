import type { NextFunction, Request, Response } from 'express';

const ALLOWED_EXTERNAL_HOSTS = new Set<string>([
  'servicodados.ibge.gov.br',
  'apisidra.ibge.gov.br',
  'geoserver.funai.gov.br',
  'dados.mma.gov.br',
  'tiles.openfreemap.org',
  'terrabrasilis.dpi.inpe.br',
]);

export function validateExternalUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Somente requisições HTTPS são permitidas para fontes externas.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    throw new Error('Acesso a endereços internos ou privados bloqueado.');
  }
  if (!ALLOWED_EXTERNAL_HOSTS.has(host)) {
    throw new Error(`Host externo não autorizado na allowlist: ${host}`);
  }
  return parsed;
}

export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
  // CSP tailored for React + WebGL + MapLibre + OpenFreeMap + Google Fonts fallback
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https://tiles.openfreemap.org https://terrabrasilis.dpi.inpe.br",
      "connect-src 'self' ws: wss: data: blob: https://servicodados.ibge.gov.br https://tiles.openfreemap.org https://terrabrasilis.dpi.inpe.br https://fonts.googleapis.com https://fonts.gstatic.com",
      "worker-src 'self' blob:",
    ].join('; '),
  );
  next();
}

export function restrictiveCors(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  const host = req.headers.host || '';
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host || origin === process.env.APP_URL) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, If-None-Match');
      }
    } catch {
      // Ignore malformed origin header
    }
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();

export function createRateLimiter(maxPerMinute: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = (req.ip || req.socket.remoteAddress || 'unknown') + ':' + (req.path.startsWith('/car/tiles/') ? 'tiles' : req.path.split('/')[1]?.slice(0, 32));
    const now = Date.now();
    const bucket = rateBuckets.get(key);

    if (!bucket || now > bucket.resetAt) {
      if (rateBuckets.size >= 10000) {
        for (const [id, entry] of rateBuckets) if (entry.resetAt <= now) rateBuckets.delete(id);
        if (rateBuckets.size >= 10000) {
          res.setHeader('Retry-After', '60');
          res.status(429).json({code: 'RATE_LIMIT_EXCEEDED'});
          return;
        }
      }
      rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      res.setHeader('X-RateLimit-Limit', String(maxPerMinute));
      res.setHeader('X-RateLimit-Remaining', String(maxPerMinute - 1));
      next();
      return;
    }

    bucket.count += 1;
    res.setHeader('X-RateLimit-Limit', String(maxPerMinute));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxPerMinute - bucket.count)));

    if (bucket.count > maxPerMinute) {
      res.setHeader('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
      res.status(429).json({
        error: 'Limite de requisições excedido',
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000),
      });
      return;
    }
    next();
  };
}
