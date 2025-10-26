export function bestMoveForAI(board: (null | 'X' | 'O')[], ai: 'X' | 'O', human: 'X' | 'O'): number {
	const winner = calculateWinner(board);
	if (winner) return -1;
	let bestScore = -Infinity;
	let move = -1;
	for (let i = 0; i < 9; i++) {
		if (board[i] === null) {
			board[i] = ai;
			const score = minimax(board, 0, false, ai, human);
			board[i] = null;
			if (score > bestScore) {
				bestScore = score;
				move = i;
			}
		}
	}
	return move;
}

function minimax(board: (null | 'X' | 'O')[], depth: number, isMax: boolean, ai: 'X' | 'O', human: 'X' | 'O'): number {
	const result = calculateWinner(board);
	if (result === ai) return 10 - depth;
	if (result === human) return depth - 10;
	if (result === 'DRAW') return 0;

	if (isMax) {
		let best = -Infinity;
		for (let i = 0; i < 9; i++) {
			if (board[i] === null) {
				board[i] = ai;
				best = Math.max(best, minimax(board, depth + 1, false, ai, human));
				board[i] = null;
			}
		}
		return best;
	} else {
		let best = Infinity;
		for (let i = 0; i < 9; i++) {
			if (board[i] === null) {
				board[i] = human;
				best = Math.min(best, minimax(board, depth + 1, true, ai, human));
				board[i] = null;
			}
		}
		return best;
	}
}

function calculateWinner(board: (null | 'X' | 'O')[]): 'X' | 'O' | 'DRAW' | null {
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
