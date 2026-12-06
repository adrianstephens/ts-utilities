export * from './string.ts';

export * as array from './array.ts';
export * as async from './async.ts';
export * as bits from './bits.ts';
export * as colors from './colors.ts';
export * as glob from './glob.ts';
export * as insensitive from './insensitive.ts';
export * as obj from './obj.ts';
export * as progress from './progress.ts';
export * as random from './random.ts';

//-----------------------------------------------------------------------------
// comparisons
//-----------------------------------------------------------------------------

export function compare<T>(a: T, b: T) : number {
	return a < b ? -1 : a > b ? 1 : 0;
}

export function less<T>(a: T, b: T): boolean {
	return a < b;
}

export function reverse_compare<T>(a: T, b: T) : number {
	return compare(b, a);
}

export function reverse<T,R>(func: (a: T, b: T) => R) {
	return (a: T, b: T) => func(b, a);
}

//-----------------------------------------------------------------------------
// regex functions
//-----------------------------------------------------------------------------

/** A regular expression written over several lines: each line's leading and trailing space is dropped, as is a comment (from a # that is
 *  not escaped or in a class, to the end of its line). What is put in with ${} is taken as it is (a RegExp as its source). Flags are 'g',
 *  or given as regex('gi')`...`. */
export function regex(strings: TemplateStringsArray, ...args: any[]): RegExp
export function regex(flags: string): (strings: TemplateStringsArray, ...args: any[]) => RegExp
export function regex(param: TemplateStringsArray|string, ...args: any[]) {
	const flags = typeof param === 'string' ? param : 'g';
	if (typeof param === 'string')
		return inner;
	return inner(param, ...args);

	function inner(strings: TemplateStringsArray, ...args: any[]): RegExp {
		// the text with a mark where each argument goes, so that comments and space are only looked for in the template's own text
		const text = strings.raw.map((s, i) => i ? `\u0000${i - 1}\u0001${s}` : s).join('');
		let out = '', inClass = false;
		for (let i = 0; i < text.length; i++) {
			const c = text[i];
			if (c === '\\') {
				out += c + (text[++i] ?? '');
			} else if (c === '#' && !inClass) {
				while (i + 1 < text.length && text[i + 1] !== '\n')
					i++;
			} else {
				if (c === '[')
					inClass = true;
				else if (c === ']')
					inClass = false;
				out += c;
			}
		}
		const source = out.split('\n').map(line => line.trim()).join('')
			.replace(/\u0000(\d+)\u0001/g, (_, i) => { const a = args[+i]; return a instanceof RegExp ? a.source : String(a ?? ''); });
		return new RegExp(source, flags);
	}
}

export function reDup(re: RegExp) { return new RegExp(re.source, re.flags); }

//-----------------------------------------------------------------------------
// handy classes and functions
//-----------------------------------------------------------------------------

// a value made the first time it is asked for
export class Lazy<T> {
	private made = false;
	private _value?: T;
	constructor(private factory: () => T) {}
	get value(): T {
		if (!this.made) {
			this._value	= this.factory();
			this.made	= true;
		}
		return this._value!;
	}
	// Add 'then' method only when T is a Promise
	then<U>(this: T extends Promise<infer _R> ? Lazy<T> : never, onFulfilled: (value: T extends Promise<infer R> ? R : never) => U): Promise<U> {
		return (this.value as any).then(onFulfilled);
	}
}

export function Memoize<T>(func: () => T) {
	const lazy = new Lazy(func);
	return () => lazy.value;
}

// calls put off until they stop coming for a while: only the last is made
export class CallCombiner0 {
	private timeout?: ReturnType<typeof setTimeout>;

	combine(delay: number, func: ()=>void) {
		if (this.timeout)
			clearTimeout(this.timeout);
		this.timeout = setTimeout(() => {
			this.timeout = undefined;
			func();
		}, delay);
	}
	pending() : boolean {
		return !!this.timeout;
	}
}
export class CallCombiner extends CallCombiner0 {
	constructor(private func: ()=>void, private delay: number) {
		super();
	}
	trigger() {
		super.combine(this.delay, this.func);
	}
}

// what load makes of each key, made once
export function makeCache<T>(load: (key: string)=>T) {
	const cache = new Map<string, T>();
	return {
		get: 	(key: string) => {
			if (!cache.has(key))
				cache.set(key, load(key));
			return cache.get(key)!;
		},
		remove: (key: string) => cache.delete(key),
		clear:	() => cache.clear(),
	};
}
