import express from 'express';
import { createApiRouter, type RealtimeNotifier } from '../src/server/routes.ts';
import { ensureDatabaseSchema } from '../src/db/index.ts';

const serverlessHub: RealtimeNotifier = {
  getOnlineCount: () => 1,
  getOpenDuelRooms: () => [],
  broadcastLeaderboardUpdated: () => {},
  broadcastChatMessage: () => {},
};

const app = express();
app.use(express.json({ limit: '1mb' }));

// Ensure PostgreSQL tables exist once per serverless cold start when a database URL is attached
app.use(async (_req, _res, next) => {
  try {
    await ensureDatabaseSchema();
  } catch (err) {
    console.error('Vercel DB schema initialization warning:', err);
  }
  next();
});

const apiRouter = createApiRouter(serverlessHub);
app.use('/api', apiRouter);
app.use('/', apiRouter);

export default app;
