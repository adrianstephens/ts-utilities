import * as assert from 'assert';
import { progress, part, isAbort, idle, type Progress } from '../src/progress';

async function busy(ms: number) {
	const end = Date.now() + ms;
	while (Date.now() < end);
}

async function work(p: Progress, steps: number, stage?: string) {
	for (let i = 0; i < steps; i++) {
		await busy(2);
		await p((i + 1) / steps, i === 0 ? stage : undefined);
	}
}

(async () => {
	// reports: at each stage change, and at the end of each slice with the last fraction
	{
		const reports: [number | undefined, string | undefined][] = [];
		const p = progress({report: (f, s) => reports.push([f, s]), slice: 5});
		await p(undefined, 'first');
		await work(p, 10);
		await p(undefined, 'second');
		await work(part(p, 0.5, 1), 10);
		assert.deepStrictEqual(reports[0], [undefined, 'first']);
		const second = reports.findIndex(r => r[1] === 'second');
		assert.ok(second > 1, 'slices reported within the first stage');
		assert.deepStrictEqual(reports[second], [undefined, 'second']);
		assert.ok(reports.length < 20, `throttled (${reports.length} reports for 20 steps)`);
		for (const [f, s] of reports.slice(second + 1)) {
			assert.strictEqual(s, 'second');
			assert.ok(f! > 0.5 && f! <= 1, `part maps into 0.5..1 (${f})`);
		}
		console.log('reports: ok');
	}

	// cancelling throws an AbortError at the next call, and the signal is passed through part()
	{
		const controller = new AbortController();
		const p = progress({signal: controller.signal});
		assert.strictEqual(part(p, 0, 0.5).signal, controller.signal);
		let steps = 0;
		const running = (async () => {
			for (;; steps++) {
				await busy(1);
				await p();
			}
		})();
		setTimeout(() => controller.abort(), 40);
		await running.then(() => assert.fail('not cancelled'), e => assert.ok(isAbort(e), `AbortError (${e})`));
		assert.ok(steps > 5, 'ran until cancelled');
		console.log('cancel: ok');
	}

	// the thread is handed back: a timer gets to run during the work
	{
		let ran = false;
		setTimeout(() => ran = true, 0);
		await work(progress({slice: 5}), 10);
		assert.ok(ran, 'a timer ran during the work');
		console.log('yield: ok');
	}

	// unwatched work
	{
		await work(idle, 3);
		await work(part(undefined, 0, 1, 'x'), 3);
		console.log('idle: ok');
	}
})().catch(e => { console.error(e); process.exit(1); });
