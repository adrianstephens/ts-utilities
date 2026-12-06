//-----------------------------------------------------------------------------
//	async
//-----------------------------------------------------------------------------

// func of each, all at once
export async function map<T, U>(iterable: Iterable<T> | undefined, func: (v: T, i: number) => Promise<U>): Promise<U[]> {
	return Promise.all(Array.from(iterable ?? [], func));
}

// func of each entry, all at once
export async function mapObject<T, U>(obj: Record<string, T>, func: (x: [k: string, v: T]) => Promise<[k: string, v: U]>): Promise<Record<string, U>> {
	return Object.fromEntries(await Promise.all(Object.entries(obj).map(x => func(x))));
}

// func of each, one after another
export async function mapSerial<T, U>(iterable: Iterable<T> | undefined, func: (v: T, i: number) => Promise<U>): Promise<U[]> {
	const results: U[] = [];
	let i = 0;
	for (const v of iterable ?? [])
		results.push(await func(v, i++));
	return results;
}

// those that func (asked of all at once) keeps
export async function filter<T>(iterable: Iterable<T>, func: (v: T) => Promise<unknown>): Promise<T[]> {
	const values	= Array.from(iterable);		// (read once: a generator cannot be gone through again)
	const keep		= await Promise.all(values.map(func));
	return values.filter((_, i) => keep[i]);
}
