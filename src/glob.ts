//-----------------------------------------------------------------------------
// Glob patterns as regular expressions (with the v flag, for unicode properties and classes within classes)
//
//	*			any characters but /
//	**			any characters, / too; as a whole part of a path (a/**/b, **/b, a/**) also none, so a/**/b matches a/b
//	?			any one character but /
//	[abc] [a-z]	one of those; [!...] or [^...] one not of those; [:alpha:] and the other POSIX classes within
//	{a,b}		either (nested as wanted)
//	\c			c itself
//-----------------------------------------------------------------------------

const posixClasses: Record<string, string> = {
	alnum: 	'[\\p{L}\\p{Nl}\\p{Nd}]',
	alpha: 	'[\\p{L}\\p{Nl}]',
	ascii: 	'[\\x00-\\x7f]',
	blank: 	'[\\p{Zs}\\t]',
	cntrl: 	'\\p{Cc}',
	digit: 	'\\p{Nd}',
	graph: 	'[^\\p{Z}\\p{C}]',
	lower: 	'\\p{Ll}',
	print: 	'\\P{C}',
	punct: 	'\\p{P}',
	space: 	'[\\p{Z}\\t\\r\\n\\v\\f]',
	upper: 	'\\p{Lu}',
	word: 	'[\\p{L}\\p{Nl}\\p{Nd}\\p{Pc}]',
	xdigit: '[A-Fa-f0-9]',
};

// (escaped as the v flag wants: syntax characters outside a class, and those and the reserved punctuators within one)
const escape		= (c: string) => '^$\\.*+?()[]{}|'.includes(c) ? `\\${c}` : c;
const escapeInClass	= (c: string) => '^$\\.*+?()[]{}|/&-!#%,:;<=>@`~'.includes(c) ? `\\${c}` : c;

// the class of a bracket expression that starts at glob[start] ('['), and where it ends; undefined if it is not closed
function bracket(glob: string, start: number): {re: string, end: number} | undefined {
	let i = start + 1;
	const negated = glob[i] === '!' || glob[i] === '^';
	if (negated)
		i++;
	const items: string[] = [];
	for (let first = true; ; first = false) {
		if (i >= glob.length)
			return undefined;
		const c = glob[i];
		if (c === ']' && !first)
			break;
		if (c === '[' && glob[i + 1] === ':') {
			const close = glob.indexOf(':]', i + 2);
			const name = close > 0 ? glob.slice(i + 2, close) : '';
			if (!posixClasses[name])
				throw new Error(`unknown class [:${name}:] in glob ${glob}`);
			items.push(posixClasses[name]);
			i = close + 2;
			continue;
		}
		const ch = c === '\\' && i + 1 < glob.length ? glob[++i] : c;
		i++;
		// a range, unless the - is the last before the ]
		if (glob[i] === '-' && i + 1 < glob.length && glob[i + 1] !== ']') {
			const to = glob[i + 1] === '\\' && i + 2 < glob.length ? glob[i + 2] : glob[i + 1];
			i += glob[i + 1] === '\\' ? 3 : 2;
			items.push(`${escapeInClass(ch)}-${escapeInClass(to)}`);
		} else {
			items.push(escapeInClass(ch));
		}
	}
	return {re: `[${negated ? '^' : ''}${items.join('')}]`, end: i};
}

// the source of a regular expression (for the v flag) that matches what `glob` does
export function parse(glob: string): string {
	let result = '';
	let depth = 0;

	for (let i = 0; i < glob.length; ++i) {
		const c = glob[i];
		switch (c) {
			case '\\':
				result += escape(glob[++i] ?? '\\');
				break;

			case '*':
				if (glob[i + 1] === '*') {
					const whole = (i === 0 || glob[i - 1] === '/') && (i + 2 === glob.length || glob[i + 2] === '/');
					if (whole && glob[i + 2] === '/') {
						result += '(?:.*/)?';		// a/**/b, **/b: any directories, or none
						i += 2;
					} else if (whole && i > 0) {
						result = result.slice(0, -1) + '(?:/.*)?';		// a/**: in a, or a itself
						i += 1;
					} else {
						result += '.*';
						i += 1;
					}
				} else {
					result += '[^\\/]*';
				}
				break;

			case '?':
				result += '[^\\/]';
				break;

			case '[': {
				const b = bracket(glob, i);
				if (b) {
					result += b.re;
					i = b.end;
				} else {
					result += '\\[';
				}
				break;
			}

			case '{':
				++depth;
				result += '(?:';
				break;

			case '}':
				if (depth > 0) {
					--depth;
					result += ')';
				} else {
					result += '\\}';
				}
				break;

			case ',':
				result += depth > 0 ? '|' : ',';
				break;

			default:
				result += escape(c);
		}
	}
	if (depth > 0)
		throw new Error(`unmatched { in glob ${glob}`);
	return result;
}

export function anchoredRe(re: string) {
	return new RegExp(`^(?:${re})$`, 'v');
}

export function toRe(glob: string) {
	return anchoredRe(parse(glob));
}

// any of the globs
export function toReMulti(globs: string[]) {
	return anchoredRe(globs.map(parse).join('|'));
}
