import { Router } from 'express';
import { Pool } from 'pg';

export type LeaderboardEntry = {
	playerId: string;
	wins: number;
	losses: number;
	draws: number;
};

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
async function initPg(retries = 20, delayMs = 1500): Promise<void> {
	for (let i = 0; i < retries; i++) {
		try {
			await pool.query(`
				CREATE TABLE IF NOT EXISTS leaderboard (
					playerId TEXT PRIMARY KEY,
					wins INTEGER NOT NULL DEFAULT 0,
					losses INTEGER NOT NULL DEFAULT 0,
					draws INTEGER NOT NULL DEFAULT 0
				);
			`);
			return;
		} catch (e) {
			if (i === retries - 1) throw e;
			await new Promise((r) => setTimeout(r, delayMs));
		}
	}
}
void initPg();

export async function recordGameResult(winnerId: string | null, loserId: string | null, draw: boolean) {
	if (draw) {
		if (winnerId) await increment(winnerId, 'draws');
		if (loserId && loserId !== winnerId) await increment(loserId, 'draws');
		return;
	}
	if (winnerId) await increment(winnerId, 'wins');
	if (loserId) await increment(loserId, 'losses');
}

type NumericStatField = Exclude<keyof LeaderboardEntry, 'playerId'>;
async function increment(playerId: string, field: NumericStatField) {
	await pool.query(
		`INSERT INTO leaderboard (playerId, wins, losses, draws)
		 VALUES ($1, $2, $3, $4)
		 ON CONFLICT (playerId)
		 DO UPDATE SET ${field} = leaderboard.${field} + 1`,
		[playerId, 0, 0, 0]
	);
}

export function leaderboardRouter() {
	const router = Router();
	router.get('/', async (_req, res) => {
		const { rows } = await pool.query<LeaderboardEntry>(
			`SELECT playerId, wins, losses, draws FROM leaderboard ORDER BY wins DESC, draws DESC LIMIT 100`
		);
		res.json(rows);
	});
	router.get('/:playerId', async (req, res) => {
		const { rows } = await pool.query<LeaderboardEntry>(
			`SELECT playerId, wins, losses, draws FROM leaderboard WHERE playerId = $1`,
			[req.params.playerId]
		);
		const row = rows[0];
		if (!row) return res.status(404).json({ error: 'not found' });
		res.json(row);
	});
	return router;
}
