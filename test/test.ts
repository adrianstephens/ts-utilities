import * as assert from 'assert';
import * as u from '../src/index';
import * as bits from '../src/bits';
import * as glob from '../src/glob';
import * as obj from '../src/obj';
import * as array from '../src/array';
import * as async from '../src/async';
import * as insensitive from '../src/insensitive';

let failed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
	try {
		await fn();
		console.log(`ok   ${name}`);
	} catch (e) {
		failed++;
		console.log(`FAIL ${name}: ${(e as Error).message}`);
	}
}

(async () => {
	await test('firstOf and lastOf find any of the characters, -1 for none', () => {
		assert.strictEqual(u.firstOf('a;b.c', ';.'), 1);
		assert.strictEqual(u.firstOf('a.b;c', ';.'), 1);
		assert.strictEqual(u.firstOf('abc', ';'), -1);
		assert.strictEqual(u.lastOf('a.b;c.d', ';.'), 5);
		assert.strictEqual(u.lastOf('abc', ';'), -1);
		assert.deepStrictEqual(u.splitFirstOf('ab=c=d', '='), ['ab', 'c=d']);
		assert.deepStrictEqual(u.splitFirstOf('abc', '='), [undefined, 'abc']);
		assert.deepStrictEqual(u.splitLastOf('ab=c=d', '='), ['ab=c', 'd']);
		assert.deepStrictEqual(u.splitLastOf('abc', '='), ['abc', undefined]);
	});

	await test('replace goes through every match, and refuses a regex that would not move on', async () => {
		assert.strictEqual(u.replace('%A% and %B%', /%(\w+)%/g, m => m[1].toLowerCase()), 'a and b');
		const re = /x/g;
		re.lastIndex = 3;
		assert.strictEqual(u.replace('xaxbx', re, () => '-'), '-a-b-', 'from the start, whatever lastIndex was');
		assert.strictEqual(u.replace('abc', /(?:)/g, () => '.'), '.a.b.c.', 'an empty match moves on');
		assert.throws(() => u.replace('aaa', /a/, () => 'b'));
		assert.strictEqual(await u.async_replace('a1b2', /\d/g, async m => `<${m[0]}>`), 'a<1>b<2>');
		assert.strictEqual(await u.async_replace_async('a1b2c', /\d/g, async m => `<${m[0]}>`), 'a<1>b<2>c');
		assert.strictEqual(u.replace_back('a1b2c', /\d/g, (m, right) => `[${m[0]}:${right}]`), 'a[1:b[2:c]]');
	});

	await test('StringParser finds matches from where it is, by index in the subject', () => {
		const p = new u.StringParser('let x = 42;');
		assert.ok(p.skip('let'));
		assert.ok(!p.skip('var'));
		const m = p.exec(/\d+/)!;
		assert.strictEqual(m[0], '42');
		assert.strictEqual(m.index, 8);
		assert.strictEqual(p.remainder(), ';');
		assert.strictEqual(p.match(/x/y), undefined, 'a sticky regex matches only here');
	});

	await test('regex takes out comments and space, and keeps what is put in', () => {
		const re = u.regex`
			# a number
			(\d+)		# digits
			[#]?		# a literal # in a class
			\#			# and escaped
			${0}${/[ab]/}
		`;
		assert.strictEqual(re.source, '(\\d+)[#]?\\#0[ab]');
		assert.ok(re.global);
		assert.strictEqual(u.regex('i')`a`.flags, 'i');
	});

	await test('bits: lowest set and clear, of negatives too; reverse within the bits needed', () => {
		assert.strictEqual(bits.lowestSet(-8), 3);
		assert.strictEqual(bits.lowestSet(12), 2);
		assert.strictEqual(bits.lowestSet(0), -1);
		assert.strictEqual(bits.lowestSet(2 ** 40), 40);
		assert.strictEqual(bits.lowestSet(-(2 ** 40)), 40);
		assert.strictEqual(bits.lowestSet(1n << 2000n), 2000);
		assert.strictEqual(bits.lowestSet(-(1n << 70n)), 70);
		assert.strictEqual(bits.lowestClear(7), 3);
		assert.strictEqual(bits.highestSet(5), 3);
		assert.strictEqual(bits.highestSet(-6), 3);
		assert.strictEqual(bits.countSet(0xff00ff), 16);
		assert.strictEqual(bits.reverse(0b1101), 0b1011);
		assert.strictEqual(bits.reverse(1), 1);
		assert.strictEqual(bits.reverse(0), 0);
		assert.strictEqual(bits.reverse(2 ** 40 + 1), 2 ** 40 + 1);
		assert.strictEqual(bits.reverse(2 ** 40 + 2), 2 ** 39 + 1);
		const naive = (x: bigint) => BigInt('0b' + x.toString(2).split('').reverse().join(''));
		for (const x of [0b110010111n, (1n << 100n) + 12345n, (1n << 1500n) | 0xf0n, 0xffffffffn, 0x1_0000_0001n])
			assert.strictEqual(bits.reverse(x), naive(x), `reverse(${x.toString(16)})`);
	});

	await test('bits: a sparse set holds ranges and goes through them', () => {
		const sp = new bits.SparseBits2();
		sp.setRange(42, 100);
		sp.clearRange(64, 96);
		sp.set(1000);
		const got = [...sp];
		assert.deepStrictEqual(got, [...Array.from({length: 22}, (_, i) => 42 + i), 96, 97, 98, 99, 1000]);
		assert.strictEqual(sp.countSet(), 27);
		assert.strictEqual(sp.nthSet(22), 96);
		assert.ok(sp.test(1000) && !sp.test(64));
	});

	await test('glob: classes, ** as directories, alternatives, anchoring of several', () => {
		const t = (g: string, s: string) => glob.toRe(g).test(s);
		assert.ok(t('[[:alpha:]]*', 'abc'));
		assert.ok(t('[[:alpha:]_]x', '_x'), 'a POSIX class with more');
		assert.ok(!t('[[:digit:]]', 'a'));
		assert.ok(t('[[:print:]]', 'a') && !t('[[:print:]]', '\u0001'));
		assert.ok(t('[!a-c]', 'd') && !t('[!a-c]', 'b'));
		assert.ok(t('a/**/b', 'a/b') && t('a/**/b', 'a/x/y/b'));
		assert.ok(t('**/b.ts', 'b.ts') && t('**/b.ts', 'x/b.ts'));
		assert.ok(t('a/**', 'a') && t('a/**', 'a/b/c') && !t('a/**', 'ab'));
		assert.ok(t('*.ts', 'x.ts') && !t('*.ts', 'd/x.ts'));
		assert.ok(t('?.ts', 'x.ts') && !t('?', '/'));
		assert.ok(t('{a,b{c,d}}.x', 'bd.x') && !t('{a,b}.x', 'c.x'));
		assert.strictEqual(new RegExp(glob.parse('{a,b}')).exec('a')!.length, 1, 'no capturing groups');
		assert.ok(t('a+(b)', 'a+(b)'), 'regex characters are themselves');
		assert.ok(t('\\*', '*') && !t('\\*', 'x'));
		const multi = glob.toReMulti(['a*', '*b']);
		assert.ok(multi.test('ax') && multi.test('xb') && !multi.test('xax'), 'each alternative anchored');
		assert.throws(() => glob.parse('{a,b'));
		assert.throws(() => glob.parse('[[:nope:]]'));
	});

	await test('merge does not change what it is given', () => {
		const a = {x: {y: 1}, list: [1, 2]}, b = {x: {z: 2}, list: [3]};
		const m = obj.merge(a, b);
		assert.deepStrictEqual(m, {x: {y: 1, z: 2}, list: [3]});
		assert.deepStrictEqual(a, {x: {y: 1}, list: [1, 2]});
		assert.deepStrictEqual(b, {x: {z: 2}, list: [3]});
	});

	await test('insensitive Record, Map and Set', () => {
		const r = insensitive.Record<number>({Foo: 1});
		assert.strictEqual(r.foo, 1);
		assert.strictEqual(r.FOO, 1);
		r.bar = 2;
		assert.ok('BAR' in r && 'bar' in r);
		assert.deepStrictEqual(Object.keys(r).sort(), ['BAR', 'FOO']);
		const m = new insensitive.Map([['Key', 1]]);
		assert.strictEqual(m.get('KEY'), 1);
		const s = new insensitive.Set(['A']);
		assert.ok(s.has('a'));
		assert.strictEqual(insensitive.compare('abc', 'ABD'), -1);
	});

	await test('async filter reads a generator once', async () => {
		const g = (function*() { yield 1; yield 2; yield 3; })();
		assert.deepStrictEqual(await async.filter(g, async v => v > 1), [2, 3]);
		assert.deepStrictEqual(await async.map(undefined, async v => v), []);
		assert.deepStrictEqual(await async.mapSerial([1, 2], async (v, i) => v + i), [1, 3]);
	});

	await test('array helpers', () => {
		const a = [1, 2, 3, 4];
		array.rotate(a, 0, 4, 1);
		assert.deepStrictEqual(a, [4, 1, 2, 3]);
		assert.strictEqual(array.lowerBound([1, 3, 5, 7], 5), 2);
		assert.strictEqual(array.max([3, 9, 2]), 9);
		assert.strictEqual(array.argmin([3, 9, 2]), 2);
		assert.ok(array.remove(a, 2) && a.length === 3);
	});

	await test('makeCache keeps anything, under any key; Lazy makes once, undefined too', () => {
		let made = 0;
		const c = u.makeCache(k => (made++, k === 'zero' ? 0 : k.length));
		assert.strictEqual(c.get('constructor'), 11);
		assert.strictEqual(c.get('zero'), 0);
		c.get('zero');
		assert.strictEqual(made, 2);
		let calls = 0;
		const lazy = new u.Lazy(() => { calls++; return undefined; });
		void lazy.value;
		void lazy.value;
		assert.strictEqual(calls, 1);
	});

	console.log(failed ? `${failed} failed` : 'all passed');
	process.exit(failed ? 1 : 0);
})();
