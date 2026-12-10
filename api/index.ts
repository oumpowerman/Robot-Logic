import express from 'express';
import { createApiRouter, type RealtimeNotifier } from '../src/server/routes.ts';
import { ensureDatabaseSchema } from '../src/db/index.ts';

const serverlessHub: RealtimeNotifier = {
  getOnlineCount: () => 1,
  getOpenDuelRooms: () => [],
  broadcastLeaderboardUpdated: () => {},
  broadcastChatMessage: () => {},
};

const CAPACITOR_ALLOWED_ORIGINS = new Set([
  'capacitor://localhost',
  'ionic://localhost',
  'http://localhost',
  'https://localhost',
]);

const app = express();
app.use(express.json({ limit: '1mb' }));

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && CAPACITOR_ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader(
      'Access-Control-Allow-Methods',
      'GET, POST, PATCH, DELETE, OPTIONS'
    );
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
  }
  next();
});

// Ensure PostgreSQL/Supabase tables exist once per serverless cold start when a database URL is attached
app.use(async (_req, _res, next) => {
  try {
    await ensureDatabaseSchema();
  } catch (err) {
    console.error('Serverless DB schema initialization warning:', err);
  }
  next();
});

const apiRouter = createApiRouter(serverlessHub);
app.use('/api', apiRouter);
app.use('/', apiRouter);

export default app;
