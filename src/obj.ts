//-----------------------------------------------------------------------------
//	objects
//-----------------------------------------------------------------------------

function isPlain(value: unknown): value is Record<string, any> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// The objects merged deeply, later ones winning, into a new object: nested objects are merged, anything else (arrays included) is
// replaced. None of those given is changed.
export function merge(...list: Record<string, any>[]): Record<string, any> {
	function recurse(target: Record<string, any>, source: Record<string, any>) {
		for (const key in source) {
			const value = source[key];
			target[key] = isPlain(value) ? recurse(isPlain(target[key]) ? target[key] : {}, value) : value;
		}
		return target;
	}
	return list.reduce((merged, r) => recurse(merged, r), {});
}

export function isEmpty(obj: object): boolean {
	return Object.keys(obj).length === 0;
}

// a shallow copy, of the same prototype
export function clone<T extends object>(obj: T): T {
	return Object.assign(Object.create(Object.getPrototypeOf(obj)), obj);
}
