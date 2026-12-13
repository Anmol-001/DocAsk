import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import multer from 'multer';
import documentRoutes from './routes/documentRoutes';
import retrievalRoutes from './routes/retrievalRoutes';
import qaRoutes from './routes/qaRoutes';
import authRoutes from './routes/authRoutes';

/**
 * Express's 'trust proxy' setting. Render (and most hosts) put one proxy in front of the
 * app; without trusting it, every request appears to come from the proxy's address and
 * the rate limiters treat all users as one. Override with TRUST_PROXY (a hop count,
 * "false", or an Express trust value such as "loopback").
 */
export function trustProxySetting(value = process.env.TRUST_PROXY): number | string | boolean {
  if (value === undefined || value.trim() === '') return 1;
  const v = value.trim();
  if (v === 'false') return false;
  if (/^\d+$/.test(v)) return Number(v);
  return v;
}

export function createApp() {
  const app = express();
  app.set('trust proxy', trustProxySetting());

  app.use(cors({
    allowedHeaders: ['Content-Type', 'Authorization']
  }));
  app.use(express.json());

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/documents', documentRoutes);
  app.use('/api/retrieval', retrievalRoutes);
  app.use('/api/qa', qaRoutes);

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'DocAsk API is running' });
  });

  // The address the server sees for the caller. Compare it with https://api.ipify.org
  // to confirm TRUST_PROXY is right (the rate limiters key on this value).
  app.get('/api/ip', (req, res) => {
    res.json({ ip: req.ip });
  });

  // Unknown API routes get JSON, not Express's HTML page.
  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use(errorHandler);
  return app;
}

/** Turn every error into a JSON response the frontend can show. */
function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: 'That file is too large. The maximum size is 10 MB.' });
    } else {
      res.status(400).json({ error: err.message });
    }
    return;
  }

  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'The request body is not valid JSON.' });
    return;
  }

  const status = Number(err?.status || err?.statusCode);
  if (status >= 400 && status < 500) {
    res.status(status).json({ error: err.expose === false ? 'Bad request' : err.message });
    return;
  }

  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
}
