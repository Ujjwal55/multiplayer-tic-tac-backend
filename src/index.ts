import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { setupMatchmaking } from './matchmaking';
import { leaderboardRouter, recordGameResult } from './leaderboard';

const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;

const app = express();
app.use(cors({ origin: process.env.WEB_ORIGIN?.split(',') || '*', credentials: true }));
app.use(express.json());

app.get('/health', (_req, res) => {
	res.json({ status: 'ok' });
});

app.use('/leaderboard', leaderboardRouter());

const httpServer = createServer(app);
const io = new SocketIOServer(httpServer, {
	cors: {
		origin: process.env.WEB_ORIGIN?.split(',') || '*',
		credentials: true,
	},
});

io.on('connection', (socket) => {
	console.log('client connected', socket.id);
	socket.on('disconnect', () => console.log('client disconnected', socket.id));
});

setupMatchmaking(io, (game) => {
  if (!game || !game.players) return;
  const { winner, players } = game;
  // Skip leaderboard updates for AI games
  if (players.X === 'BOT' || players.O === 'BOT') {
    return;
  }
  if (winner === 'DRAW' || winner === null) {
    recordGameResult(players.X, players.O, true);
    return;
  }
  const winnerId = winner === 'X' ? players.X : players.O;
  const loserId = winner === 'X' ? players.O : players.X;
  recordGameResult(winnerId, loserId, false);
});

httpServer.listen(PORT, () => {
	console.log(`Server listening on :${PORT}`);
});
