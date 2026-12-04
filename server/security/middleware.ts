import type {NextFunction, Request, Response} from 'express';
import {observability} from '../observability/logger.ts';

// Allowlist of official public institutional hosts permitted for outbound server verification
export const OFFICIAL_HOST_ALLOWLIST = new Set<string>([
  'servicodados.ibge.gov.br',
  'terrabrasilis.dpi.inpe.br',
  'www.car.gov.br',
  'tiles.openfreemap.org',
]);

export function assertSafeExternalUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Somente protocolo HTTPS é permitido para conectores externos.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    throw new Error('Endereços internos ou privados são bloqueados.');
  }
  if (!OFFICIAL_HOST_ALLOWLIST.has(host)) {
    throw new Error(`Host externo não autorizado pela allowlist institucional: ${host}`);
  }
  return parsed;
}

export function securityHeadersMiddleware(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
  // Content Security Policy compatible with MapLibre WebGL workers, OpenFreeMap tiles, and Google Fonts
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' blob:",
      "worker-src 'self' blob:",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https://tiles.openfreemap.org https://terrabrasilis.dpi.inpe.br",
      "connect-src 'self' https://tiles.openfreemap.org https://servicodados.ibge.gov.br https://terrabrasilis.dpi.inpe.br",
      "object-src 'none'",
      "base-uri 'self'",
    ].join('; ')
  );
  next();
}

export function corsMiddleware(req: Request, res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  const host = req.headers.host;
  const allowedOrigins = new Set<string>([
    process.env.APP_URL || '',
    host ? `http://${host}` : '',
    host ? `https://${host}` : '',
    'http://localhost:3000',
  ]);

  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, If-None-Match');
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

const buckets = new Map<string, RateBucket>();

export function apiRateLimiter(maxRequests = 180, windowMs = 60_000) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const bucket = buckets.get(ip);

    if (!bucket || now > bucket.resetAt) {
      buckets.set(ip, {count: 1, resetAt: now + windowMs});
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(maxRequests - 1));
      next();
      return;
    }

    if (bucket.count >= maxRequests) {
      res.setHeader('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
      res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Limite temporário de requisições excedido. Tente novamente em instantes.',
        },
      });
      return;
    }

    bucket.count += 1;
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - bucket.count)));
    next();
  };
}

export function requestMetricsMiddleware(req: Request, res: Response, next: NextFunction) {
  const start = performance.now();
  const isApi = req.path.startsWith('/api/');
  let bytes = 0;

  const originalSend = res.send.bind(res);
  res.send = ((body?: unknown) => {
    if (typeof body === 'string') {
      bytes = Buffer.byteLength(body, 'utf8');
    } else if (Buffer.isBuffer(body)) {
      bytes = body.length;
    } else if (body !== undefined && body !== null) {
      bytes = Buffer.byteLength(JSON.stringify(body), 'utf8');
    }
    return originalSend(body);
  }) as typeof res.send;

  res.on('finish', () => {
    const duration = performance.now() - start;
    observability.recordRequest(duration, isApi, res.statusCode, bytes);
  });

  next();
}
