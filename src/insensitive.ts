
type string2 = string|istring;

class istring {
	private value: string;
	constructor(value: string)	{ this.value = value.toUpperCase(); }
	get length()				{ return this.value.length;}
	toString() 					{ return this.value; }
	toUpperCase() 				{ return this.value; }
	toLowerCase() 				{ return this.value.toLowerCase(); }
  
	includes(searchString: string2, position?: number)	{ return this.value.includes(searchString.toUpperCase(), position); }
	startsWith(searchString: string2, position?: number)	{ return this.value.startsWith(searchString.toUpperCase(), position); }
	endsWith(searchString: string2, position?: number) 	{ return this.value.endsWith(searchString.toUpperCase(), position); }
	indexOf(searchString: string2, position?: number) 	{ return this.value.indexOf(searchString.toUpperCase(), position); }
	lastIndexOf(searchString: string2, position?: number){ return this.value.lastIndexOf(searchString.toUpperCase(), position); }

	compare(other: string2)		{ const bi = other.toUpperCase(); return this.value < bi ? -1 : this.value > bi ? 1 : 0; }
}

// keeps original string
class istring2 extends istring {
	constructor(private orig: string) { super(orig); }
	toString() 		{ return this.orig; }
}

export function String(value: string) {
	return new istring(value);
}
export function String2(value: string) {
	return new istring2(value);
}

export function compare(a: string2, b: string2) {
	const ai = a.toUpperCase(), bi = b.toUpperCase();
	return ai < bi ? -1 : ai > bi ? 1 : 0;
}

// A record whose keys are matched without regard to case: it is the record given, with its keys made upper case (as every key set through
// it is), so that is what enumerating it gives.
export function Record<T>(obj: Record<string, T>) {
	for (const key of Object.keys(obj)) {
		const upper = key.toUpperCase();
		if (upper !== key) {
			obj[upper] = obj[key];
			delete obj[key];
		}
	}
	return new Proxy(obj, {
		get:		(target, name)				=> typeof name === 'string' ? target[name.toUpperCase()] : (target as any)[name],
		set:		(target, name, value: T)	=> (typeof name === 'string' ? target[name.toUpperCase()] = value : (target as any)[name] = value, true),
		has:		(target, name)				=> (typeof name === 'string' ? name.toUpperCase() : name) in target,
		deleteProperty: (target, name)			=> delete (target as any)[typeof name === 'string' ? name.toUpperCase() : name],
		getOwnPropertyDescriptor: (target, name) => Object.getOwnPropertyDescriptor(target, typeof name === 'string' ? name.toUpperCase() : name),
	});
}

export class Map<T> extends globalThis.Map<string, T> {
	constructor(entries?: Iterable<[string, T]>) {
		super(entries);		// (which adds them through set)
	}
	delete(key: string) 		{ return super.delete(key.toUpperCase()); }
	get(key: string) 			{ return super.get(key.toUpperCase()); }
	has(key: string) 			{ return super.has(key.toUpperCase()); }
	set(key: string, value: T) 	{ return super.set(key.toUpperCase(), value); }
}

export class Set extends globalThis.Set<string> {
	constructor(values?: Iterable<string>) {
		super(values);		// (which adds them through add)
	}
	add(value: string) 			{ return super.add(value.toUpperCase()); }
	delete(value: string)		{ return super.delete(value.toUpperCase()); }
	has(value: string) 			{ return super.has(value.toUpperCase()); }
}