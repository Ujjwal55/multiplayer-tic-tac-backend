import { Server, Socket } from 'socket.io';
import { bestMoveForAI } from './tictactoe_ai';

type HumanPlayer = { kind: 'HUMAN'; id: string; socket: Socket };
type BotPlayer = { kind: 'BOT'; id: string };
type Player = HumanPlayer | BotPlayer;

export type GameState = {
	id: string;
	board: (null | 'X' | 'O')[];
	turn: 'X' | 'O';
	winner: null | 'X' | 'O' | 'DRAW';
	players: { X: Player; O: Player };
};

const waitingQueue: Player[] = [];
const games: Map<string, GameState> = new Map();

export type GameFinished = ReturnType<typeof serializeGame>;

export function setupMatchmaking(io: Server, onGameFinished?: (game: GameFinished) => void) {
	io.on('connection', (socket) => {
        const player: Player = { kind: 'HUMAN', id: socket.id, socket };

		socket.on('queue:join', () => {
			if (waitingQueue.find((p) => p.id === player.id)) return;
			waitingQueue.push(player);
			tryMatch(io);
		});

        socket.on('ai:play', () => {
            const gameId = `ai_${socket.id}_${Date.now()}`;
            const bot: Player = { kind: 'BOT', id: 'BOT' };
            const assignX = Math.random() > 0.5;
            const players = assignX ? { X: player, O: bot } : { X: bot, O: player };
            const game: GameState = { id: gameId, board: Array(9).fill(null), turn: 'X', winner: null, players };
            games.set(gameId, game);
            // Only human joins room
            if (players.X.kind === 'HUMAN') players.X.socket.join(gameId);
            if (players.O.kind === 'HUMAN') players.O.socket.join(gameId);
            io.to(gameId).emit('game:start', serializeGame(game));
            // If bot starts
            maybeBotMove(io, game, onGameFinished);
        });

        socket.on('game:move', ({ gameId, index }: { gameId: string; index: number }) => {
			const game = games.get(gameId);
			if (!game || game.winner) return;
            const symbol =
                (game.players.X.kind === 'HUMAN' && game.players.X.id === socket.id)
                    ? 'X'
                    : (game.players.O.kind === 'HUMAN' && game.players.O.id === socket.id)
                        ? 'O'
                        : null;
			if (!symbol) return;
			if (game.turn !== symbol) return;
			if (index < 0 || index > 8) return;
			if (game.board[index] !== null) return;
			game.board[index] = symbol;
			game.turn = symbol === 'X' ? 'O' : 'X';
				const prevWinner = game.winner;
				game.winner = calculateWinner(game.board);
			io.to(game.id).emit('game:state', serializeGame(game));
				if (game.winner && !prevWinner && onGameFinished) onGameFinished(serializeGame(game));

            // If game not finished and next is bot's turn, let bot move
            if (!game.winner) {
                maybeBotMove(io, game, onGameFinished);
            }
		});

        socket.on('disconnect', () => {
			const idx = waitingQueue.findIndex((p) => p.id === player.id);
			if (idx >= 0) waitingQueue.splice(idx, 1);
			for (const game of games.values()) {
                const isX = game.players.X.kind === 'HUMAN' && game.players.X.id === socket.id;
                const isO = game.players.O.kind === 'HUMAN' && game.players.O.id === socket.id;
                if (isX || isO) {
                    game.winner = isX ? 'O' : 'X';
					io.to(game.id).emit('game:state', serializeGame(game));
				}
			}
		});
	});
}

function tryMatch(io: Server) {
	while (waitingQueue.length >= 2) {
        const p1 = waitingQueue.shift()!;
        const p2 = waitingQueue.shift()!;
		const gameId = `game_${p1.id}_${p2.id}`;
        const players = Math.random() > 0.5 ? { X: p1, O: p2 } : { X: p2, O: p1 };
		const game: GameState = {
			id: gameId,
			board: Array(9).fill(null),
			turn: 'X',
			winner: null,
			players,
		};
		games.set(gameId, game);
        if (p1.kind === 'HUMAN') p1.socket.join(gameId);
        if (p2.kind === 'HUMAN') p2.socket.join(gameId);
		io.to(gameId).emit('game:start', serializeGame(game));
	}
}

function serializeGame(game: GameState) {
	return {
		id: game.id,
		board: game.board,
		turn: game.turn,
		winner: game.winner,
        players: { X: game.players.X.id, O: game.players.O.id },
	};
}

function calculateWinner(board: (null | 'X' | 'O')[]): GameState['winner'] {
	const lines = [
		[0, 1, 2],
		[3, 4, 5],
		[6, 7, 8],
		[0, 3, 6],
		[1, 4, 7],
		[2, 5, 8],
		[0, 4, 8],
		[2, 4, 6],
	];
	for (const [a, b, c] of lines) {
		if (board[a] && board[a] === board[b] && board[a] === board[c]) {
			return board[a];
		}
	}
	if (board.every((c) => c !== null)) return 'DRAW';
	return null;
}

function maybeBotMove(io: Server, game: GameState, onGameFinished?: (game: GameFinished) => void) {
    const currentPlayer = game.turn === 'X' ? game.players.X : game.players.O;
    if (currentPlayer.kind !== 'BOT' || game.winner) return;
    const aiSymbol = game.turn;
    const humanSymbol = aiSymbol === 'X' ? 'O' : 'X';
    const move = bestMoveForAI(game.board.slice(), aiSymbol, humanSymbol);
    if (move === -1) return;
    game.board[move] = aiSymbol;
    game.turn = humanSymbol;
    const prevWinner = game.winner;
    game.winner = calculateWinner(game.board);
    io.to(game.id).emit('game:state', serializeGame(game));
    if (game.winner && !prevWinner && onGameFinished) onGameFinished(serializeGame(game));
}
