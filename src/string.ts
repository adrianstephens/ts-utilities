
//-----------------------------------------------------------------------------
//	strings
//-----------------------------------------------------------------------------

// where the first of any of the characters of `find` is in `value`, or -1 if none is
export function firstOf(value: string, find: string): number {
	let index = -1;
	for (const c of find) {
		const i = value.indexOf(c);
		if (i >= 0 && (index < 0 || i < index))
			index = i;
	}
	return index;
}

// where the last of any of the characters of `find` is in `value`, or -1 if none is
export function lastOf(value: string, find: string): number {
	let index = -1;
	for (const c of find)
		index = Math.max(index, value.lastIndexOf(c));
	return index;
}

export function splitFirstOf(value: string, find: string) {
	const index = firstOf(value, find);
	return index === -1 ? [undefined, value] : [value.substring(0, index), value.substring(index + 1)];
}

export function splitLastOf(value: string, find: string) {
	const index = lastOf(value, find);
	return index === -1 ? [value, undefined] : [value.substring(0, index), value.substring(index + 1)];
}

export function splitEvery(s : string, n : number) {
	return Array.from(
		{length: Math.ceil(s.length / n)},
		(_, i) => s.slice(i * n, (i + 1) * n)
	);
}

export function trim0(value: string) {
	const index = value.indexOf('\0');
	return index === -1 ? value : value.substring(0, index);
}

// (the replacing functions go through the matches with exec, which only moves on with a global or sticky regex)
function moving(re: RegExp) {
	if (!re.global && !re.sticky)
		throw new Error(`${re} needs the g flag to be gone through`);
	return re;
}

// every match of `re` in `value` replaced by what `process` makes of it, from the start
export function replace(value: string, re: RegExp, process: (match: RegExpExecArray)=>string): string {
	moving(re).lastIndex = 0;
	let result = "";
	let i = 0;
	for (let m; (m = re.exec(value));) {
		result += value.substring(i, m.index) + process(m);
		i = re.lastIndex;
		if (!m[0].length)
			re.lastIndex++;		// (an empty match would be found again)
	}
	return result + value.substring(i);
}

// As replace, with `process` waited on in turn; it goes on from re.lastIndex (so `process` can itself go on through the rest with the same
// regex, and what is left is taken from where that got to), leaving re.lastIndex at the end
export async function async_replace(value: string, re: RegExp, process: (match: RegExpExecArray)=>Promise<string>): Promise<string> {
	moving(re);
	let result = "";
	let i = re.lastIndex;
	for (let m; (m = re.exec(value));) {
		result += value.substring(i, m.index) + await process(m);
		i = re.lastIndex;
	}
	re.lastIndex = value.length;
	return result + value.substring(i);
}

// As replace, with every `process` started at once and waited on together
export async function async_replace_async(value: string, re: RegExp, process: (match: RegExpExecArray)=>Promise<string>): Promise<string> {
	moving(re).lastIndex = 0;
	const parts: (string | Promise<string>)[] = [];
	let i = 0;
	for (let m; (m = re.exec(value));) {
		parts.push(value.substring(i, m.index), process(m));
		i = re.lastIndex;
		if (!m[0].length)
			re.lastIndex++;
	}
	return (await Promise.all(parts)).join('') + value.substring(i);
}

// Every match replaced, last first: `process` is given what the rest of the string (after the match) has become
export function replace_back(value: string, re: RegExp, process: (match: RegExpExecArray, right:string)=>string): string {
	moving(re);
	const start	= re.lastIndex;
	const m		= re.exec(value);
	if (m) {
		const right	= replace_back(value, re, process);
		return value.substring(start, m.index) + process(m, right);
	}
	re.lastIndex = value.length;
	return value.substring(start);
}

export async function async_replace_back(value: string, re: RegExp, process: (match: RegExpExecArray, right:string)=>Promise<string>): Promise<string> {
	moving(re);
	const start	= re.lastIndex;
	const m		= re.exec(value);
	if (m) {
		const right	= await async_replace_back(value, re, process);
		return value.substring(start, m.index) + await process(m, right);
	}
	re.lastIndex = value.length;
	return value.substring(start);
}

export function tag(strings: TemplateStringsArray, ...keys: any[]) {
	return (...values: any[]) => {
		const dict	= values.at(-1) || {};
		return keys.map((key, i) => (Number.isInteger(key) ? values[key] : dict[key]) + strings[i + 1]).join('');
	};
}

export function previousChar(str: string, pos: number) {
	return pos === 0
		? "\n"
	// check for low surrogate (BMP)
		: (str.charCodeAt(pos - 1) & 0xfc00) === 0xdc00 && (str.charCodeAt(pos - 2) & 0xfc00) === 0xd800
		? str.slice(pos - 2, pos) : str.charAt(pos - 1);
}

export function hasCustomToString(value: any): boolean {
	return value && value.toString !== Object.prototype.toString;
}

export class StringParser {
	constructor(public subject: string, public pos = 0) {}

	remaining() { return this.subject.length - this.pos; }
	remainder() { return this.subject.slice(this.pos); }
	processed() { return this.subject.slice(0, this.pos); }

	peek()		{
		return this.subject[this.pos];
	}
	peekn(n: number) {
		return this.subject.slice(this.pos, this.pos + n);
	}
	get(n: number) {
		const pos = this.pos;
		this.pos = Math.min(pos + n, this.subject.length);
		return this.subject.slice(pos, this.pos);
	}
	skip(c: string) {
		if (this.subject.startsWith(c, this.pos)) {
			this.pos += c.length;
			return true;
		}
		return false;
	}
	expect(c: string) {
		if (!this.skip(c)) 
			throw new Error(`Expected '${c}'`);
	}

	// the next match of `re` from here on (anywhere, not only here: give it a sticky flag for that), moving past it; its index is in the subject
	exec(re: RegExp) {
		const from = re.global || re.sticky ? re : new RegExp(re.source, re.flags + 'g');
		from.lastIndex = this.pos;
		const m = from.exec(this.subject);
		if (m) {
			this.pos = m.index + m[0].length;
			return m;
		}
	}
	match(re: RegExp) {
		return this.exec(re)?.[0];
	}
}
