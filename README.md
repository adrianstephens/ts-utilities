# @isopodlabs/utilities
[![npm version](https://img.shields.io/npm/v/@isopodlabs/utilities.svg)](https://www.npmjs.com/package/@isopodlabs/utilities)
[![GitHub stars](https://img.shields.io/github/stars/adrianstephens/ts-utilities.svg?style=social)](https://github.com/adrianstephens/ts-utilities)
[![License](https://img.shields.io/npm/l/@isopodlabs/utilities.svg)](LICENSE.txt)

A comprehensive collection of TypeScript utilities for common programming tasks, including array/object manipulation, async operations, bit manipulation, string processing, and more.

##  Support My Work  
If you use this package, consider [buying me a cup of tea](https://coff.ee/adrianstephens) to support future updates!  

## Installation

```bash
npm install @isopodlabs/utilities
```

## Usage

```typescript
import * as utils from '@isopodlabs/utilities';
import { regex, Lazy } from '@isopodlabs/utilities';
import * as glob from '@isopodlabs/utilities/glob';
import * as insensitive from '@isopodlabs/utilities/insensitive';
import { progress, type Progress } from '@isopodlabs/utilities/progress';
```

The package is both CommonJS (`dist/`) and ES modules (`esm/`), so it can be imported in a browser as well as in Node.

## Migrating from 1.x

| 1.x | 2.0 |
|---|---|
| `map`, `filter`, `reduce`, `find`, `forEach` (iterables) | `Array.from(iterable, fn)`, or iterator helpers (`iterable.values().filter(...)`) |
| `iterator.remove` | `array.remove` on an array |
| `partition` | `Object.groupBy` / `Map.groupBy` |
| `lowerBound`, `min`, `max`, `argmin`, `argmax` at the top level | `array.lowerBound` etc. |
| `union`, `difference` | `Set.prototype.union`, `.difference`, `.intersection` |
| `DeferredPromise` | `Promise.withResolvers()` |
| `parallel(...fns)`, `serial(...fns)` | `Promise.all(fns.map(f => f()))`, `async.mapSerial(fns, f => f())` |
| `array.make(n, C)`, `array.lazySlice` | `Array.from({length: n}, () => new C())`, `array.values().drop(a).take(n)` |
| `async.reduce` | a `for await` loop |
| `obj.map`, `obj.filter` | `Object.fromEntries(Object.entries(o).map(...))` |
| `insensitive.Record2` | `insensitive.Record` (keys are kept upper case) |
| `bits.highestClear`, `bits.countClear` | gone: they had no meaning for non-negative numbers |
| `random.seedOf` | gone (it was OpenSCAD's seed hash); `random.MT19937` stays |

Behaviour that changed, as fixes:
- `firstOf`/`lastOf` find the first/last of *any* of the characters, and return -1 for none (so `splitFirstOf`/`splitLastOf` give `undefined` for a missing separator).
- `replace` (and the other replacing functions) throw for a regex without the `g` (or `y`) flag rather than looping forever; `replace` starts from the beginning whatever `lastIndex` was.
- `StringParser.exec` gives the match's index in the whole subject.
- `regex` only takes a `#` as a comment when it is neither escaped nor in a class, and keeps `0` (and a RegExp, as its source) put in with `${}`.
- `bits.lowestSet` is right for negative numbers (and so `lowestClear` for all); `bits.reverse` reverses within the bits a number needs, for numbers and bigints alike.
- `glob`: POSIX classes work (also within a bracket, `[[:alpha:]_]`), `a/**/b` matches `a/b`, `?` does not match `/`, `{a,b}` makes no capturing group, `toReMulti` anchors each pattern, and errors throw rather than being logged. The regexes use the `v` flag.
- `obj.merge` no longer changes the objects it is given, and replaces arrays rather than merging them by index.
- `insensitive.Record` finds keys given in any case.
- `async.filter` works on a generator; `makeCache` and `Lazy` keep falsy and `undefined` values.

## Core Features

### Async Utilities (`async`)

Utilities for working with async operations on iterables:

```typescript
import { async } from '@isopodlabs/utilities';

// Parallel async map
const results = await async.map([1, 2, 3], async (n) => n * 2);

// Serial async map (one at a time)
const results = await async.mapSerial([1, 2, 3], async (n) => n * 2);

// Async filter
const evens = await async.filter([1, 2, 3, 4], async (n) => n % 2 === 0);

// Async map object
const mapped = await async.mapObject(
{ a: 1, b: 2 },
async ([k, v]) => [k, v * 2]
);
```

### Array Utilities (`array`)

```typescript
import { array } from '@isopodlabs/utilities';

// Remove element from array
const arr = [1, 2, 3, 2];
array.remove(arr, 2); // returns true, arr is now [1, 3, 2]

// Compare arrays
array.compare([1, 2], [1, 3]); // returns -1

// Check equality
array.equal([1, 2, 3], [1, 2, 3]); // returns true

// Reverse in place
array.reverse(arr, 0, arr.length - 1);

// Rotate elements
array.rotate(arr, 0, arr.length, 1);

// Binary search lower bound
const index = array.lowerBound([1, 2, 4, 5], 3);

// Find minimum/maximum, and their indices
const minimum = array.min([3, 1, 4, 1, 5]);
const maxIndex = array.argmax([3, 1, 4, 1, 5]);
```

### Object Utilities

```typescript
import { obj } from '@isopodlabs/utilities';

// Deep merge objects (into a new one)
const merged = obj.merge({ a: 1, b: { c: 2 } }, { b: { d: 3 } });

// Clone object with prototype
const copy = obj.clone(original);
```


### String Utilities

```typescript
import { replace, async_replace, firstOf, splitFirstOf, splitLastOf, StringParser } from '@isopodlabs/utilities';

// First of any of the characters (-1 for none)
const i = firstOf('a;b.c', ';.'); // 1

// Advanced replace with callback
const result = replace('hello world', /\w+/g, m => m[0].toUpperCase());

// Async replace
const result = await async_replace('hello world', /\w+/g, async m => m[0].toUpperCase());

// Split on first/last occurrence
const [before, after] = splitFirstOf('a.b.c', '.');
const [before, after] = splitLastOf('a.b.c', '.');

// String parser
const parser = new StringParser('hello world');
parser.skip('hello '); // returns true
parser.match(/\w+/); // returns 'world'
```

### Bit Manipulation (`bits`)

```typescript
import { bits } from '@isopodlabs/utilities';

// Find lowest set bit index
const index = bits.lowestSet32(0b1010); // returns 1

// Find how many bits are needed (highest set bit index + 1)
const index = bits.highestSet32(0b1010); // returns 4

// Count set bits
const count = bits.countSet32(0b1011); // returns 3

// Find nth set bit
const index = bits.nthSet32(0b10101, 2); // finds 3rd set bit

// Works with BigInt too
const high = bits.highestSet(12345678901234567890n);
const count = bits.countSet(12345678901234567890n);
```

### Glob Patterns (`glob`)

Convert glob patterns to regular expressions:

```typescript
import { glob } from '@isopodlabs/utilities';

// Parse glob to regex string
const pattern = glob.parse('src/**/*.ts');

// Create regex from glob
const re = glob.toRe('*.js');

// Multiple globs
const re = glob.toReMulti(['*.js', '*.ts']);

// ** spans directories (or none), [[:class:]] and {a,b} work as in a shell
glob.toRe('src/**/*.{ts,tsx}').test('src/a.ts'); // true
```

### Case-Insensitive Utilities (`insensitive`)

```typescript
import { insensitive } from '@isopodlabs/utilities';

// Case-insensitive string
const str = insensitive.String('Hello');
str.includes('HELLO'); // true

// Case-insensitive map
const map = new insensitive.Map([['Key', 'value']]);
map.get('key'); // 'value'
map.get('KEY'); // 'value'

// Case-insensitive set
const set = new insensitive.Set(['Hello', 'World']);
set.has('hello'); // true

// Case-insensitive record (its keys are made upper case)
const rec = insensitive.Record({ Name: 'John' });
rec['name']; // 'John'
Object.keys(rec); // ['NAME']
```

### Long Work (`progress`)

One function that work calls now and then: it checks for cancellation (throwing the signal's AbortError), gives the thread back once
the work has had its slice (15 ms), and passes on how far the work has got. It is made where the work starts; the work only hands it on.

```typescript
import { progress, part, isAbort, type Progress } from '@isopodlabs/utilities/progress';

async function work(rows: number, p?: Progress) {
	for (let y = 0; y < rows; y++) {
		// ...a row of work...
		await p?.(y / rows, 'rows');
	}
}

const controller = new AbortController();
const p = progress({signal: controller.signal, report: (fraction, stage) => console.log(stage, fraction)});
try {
	await work(1000, part(p, 0, 0.5));		// the first half of the whole
} catch (e) {
	if (!isAbort(e))
		throw e;
}
```

A library that only takes a `Progress` can declare the same interface itself (a function `(fraction?, stage?) => Promise<void>` with an
optional `signal`) rather than depend on this package.

### Additional Utilities

#### `Lazy`

```typescript
import { Lazy, CallCombiner, makeCache } from '@isopodlabs/utilities';

// Lazy evaluation
const lazy = new Lazy(() => expensiveComputation());
const value = lazy.value; // only computed once

// Combine rapid calls
const combiner = new CallCombiner(() => console.log('done'), 100);
combiner.trigger(); // will only call after 100ms of no triggers

```

#### `Simple cache`

```typescript
import { makeCache } from '@isopodlabs/utilities';

// Simple cache
const cache = makeCache(key => loadExpensiveData(key));
const data = cache.get('mykey');
cache.remove('mykey');
cache.clear();
```

#### Regex Template Tag

Create readable regular expressions:

```typescript
import { regex } from '@isopodlabs/utilities';

// Multi-line regex with comments (a # escaped or in a class is kept)
const re = regex`
\d+          # one or more digits
\.           # decimal point
\d{2}        # exactly 2 digits
${/[a-z]+/}   # a RegExp put in is taken as its source
`;

// With custom flags
const re = regex('i')`hello|world`;
```

## API Reference

### Exported Namespaces
- `obj` - Object utilities
- `glob` - Glob pattern utilities
- `bits` - Bit manipulation utilities
- `array` - Array utilities
- `async` - Async map/filter over iterables
- `insensitive` - Case-insensitive string/collection utilities
- `progress` - Progress, cancellation and pacing of long work
- `colors` - Colour names and `lookupColor`
- `random` - `MT19937` (std::mt19937)

### Exported Functions
- Generic: `compare`, `less`, `reverse_compare`, `reverse`
- Array: `array.remove`, `compare`, `equal`, `reverse`, `rotate`, `lowerBound`, `min`, `max`, `argmin`, `argmax`
- Object: `obj.merge`, `isEmpty`, `clone`
- String: `firstOf`, `lastOf`, `replace`, `async_replace`, `async_replace_async`, `replace_back`, `splitFirstOf`, `splitLastOf`, `splitEvery`, `trim0`, `previousChar`, `tag`
- Regex: `regex`, `reDup`
- Cache: `makeCache`, `Memoize`

### Exported Classes
- `Lazy` - Lazy evaluation wrapper
- `CallCombiner` - Debounce/combine rapid calls
- `StringParser` - String parsing helper

## License

This project is licensed under the MIT License.
