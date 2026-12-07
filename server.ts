import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response } from 'express';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const isProduction = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      service: 'jelajah-unj',
      env: isProduction ? 'production' : 'development',
    });
  });

  if (isProduction) {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');

    app.use(
      express.static(distDir, {
        maxAge: '1h',
        index: 'index.html',
      }),
    );

    app.use((req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Endpoint tidak ditemukan' });
        return;
      }
      if (!fs.existsSync(indexHtmlPath)) {
        res.status(503).send('Build aplikasi belum tersedia.');
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`Jelajah UNJ server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err: unknown) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
