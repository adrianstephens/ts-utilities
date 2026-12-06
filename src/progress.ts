//-----------------------------------------------------------------------------
// Long work: one function it calls now and then, which checks for cancellation, hands the thread back once the work has had its
// slice, and passes on how far it has got.
//
// - Work that can take more than a moment takes `progress?: Progress` (last, or in its options) and calls
//   `await progress?.(fraction, stage)` per row, item or batch (not per pixel: each call is a promise).
// - `progress()` only yields and checks; a fraction is 0..1 of the whole call (left out, the last one stands); a new stage starts
//   with its fraction unknown unless one is given.
// - Cancelling always throws an AbortError (the signal's reason); callers test it with isAbort() and do not show it as a failure.
// - A Progress is made where the work starts (a page, the VS Code host, an RPC handler) by progress(); work only hands it on,
//   through part() for its sub-steps.
//-----------------------------------------------------------------------------

export interface Progress {
	(fraction?: number, stage?: string): Promise<void>;
	/** for handing the cancellation on: to an RPC, fetch, a worker, GPU submission */
	readonly signal?: AbortSignal;
}

export type Report = (fraction: number | undefined, stage: string | undefined) => void;

export interface ProgressOptions {
	signal?:	AbortSignal;
	/** told how far the work has got: when a stage starts, and at the end of each slice */
	report?:	Report;
	/** milliseconds of work before the thread is handed back (default 15) */
	slice?:		number;
	/** how the thread is handed back (default: a turn of the event loop; a page may wait for a frame) */
	pause?:		() => Promise<void>;
}

const setImmediate_ = (globalThis as {setImmediate?: (f: () => void) => unknown}).setImmediate ?? ((f: () => void) => setTimeout(f, 0));
export const nextTurn = () => new Promise<void>(resolve => setImmediate_(resolve));

/** Does nothing: for work that is not to be watched */
export const idle: Progress = async () => {};

export function isAbort(e: unknown) {
	return (e as Error | undefined)?.name === 'AbortError';
}

/** The Progress to give work, made where it starts */
export function progress({signal, report, slice = 15, pause = nextTurn}: ProgressOptions = {}): Progress {
	let last = Date.now(), at: number | undefined, shown: string | undefined;
	return Object.assign(async (fraction?: number, stage?: string) => {
		signal?.throwIfAborted();
		if (stage !== undefined && stage !== shown) {
			shown	= stage;
			at		= fraction;
			report?.(at, shown);
		} else if (fraction !== undefined) {
			at = fraction;
		}
		if (Date.now() - last > slice) {
			report?.(at, shown);
			await pause();
			signal?.throwIfAborted();
			last = Date.now();
		}
	}, {signal});
}

/** Sub-work that is from..to of the whole (and, given a stage, under that name unless it names its own) */
export function part(p: Progress | undefined, from: number, to: number, stage?: string): Progress {
	return Object.assign(
		(fraction?: number, s?: string) => p ? p(fraction === undefined ? undefined : from + (to - from) * fraction, s ?? stage) : idle(),
		{signal: p?.signal}
	);
}
