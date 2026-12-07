import http from 'http';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Server } from 'socket.io';
import workspacesRouter from './routes/workspaces';
import notebooksRouter from './routes/notebooks';
import ticketsRouter from './routes/tickets';
import aiRouter from './routes/ai';
import { registerSocketHandlers } from './sockets/presence';

dotenv.config();

const PORT = Number(process.env.PORT ?? 3001);
const CLIENT_URL = process.env.CLIENT_URL ?? 'http://localhost:5173';

const app = express();
app.use(cors({ origin: CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '2mb' }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'mindspace-server' });
});

app.use('/api/workspaces', workspacesRouter);
app.use('/api/notebooks', notebooksRouter);
app.use('/api/tickets', ticketsRouter);
app.use('/api/ai', aiRouter);

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: CLIENT_URL,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
  },
});

registerSocketHandlers(io);

httpServer.listen(PORT, () => {
  console.log(`MindSpace server listening on http://localhost:${PORT}`);
});
