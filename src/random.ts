// The 32-bit Mersenne Twister, std::mt19937, and uniform() as std::uniform_real_distribution<double> draws from it, so that numbers
// a C++ program draws from a seed can be drawn again here.
export class MT19937 {
	private mt = new Uint32Array(624);
	private index = 624;

	constructor(seed: number) {
		this.seed(seed);
	}

	seed(seed: number) {
		this.mt[0] = seed >>> 0;
		for (let i = 1; i < 624; i++) {
			const prev = this.mt[i - 1] ^ (this.mt[i - 1] >>> 30);
			this.mt[i] = (Math.imul(1812433253, prev) + i) >>> 0;
		}
		this.index = 624;
	}

	next(): number {
		const mt = this.mt;
		if (this.index >= 624) {
			for (let i = 0; i < 624; i++) {
				const y = (mt[i] & 0x80000000) | (mt[(i + 1) % 624] & 0x7fffffff);
				mt[i] = mt[(i + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
			}
			this.index = 0;
		}
		let y = mt[this.index++];
		y ^= y >>> 11;
		y ^= (y << 7) & 0x9d2c5680;
		y ^= (y << 15) & 0xefc60000;
		y ^= y >>> 18;
		return y >>> 0;
	}

	// std::uniform_real_distribution<double>(min, max)(engine): generate_canonical<double, 53> over a 32-bit engine
	// takes two draws, the first the low-order part, and divides by 2^64. This is libstdc++'s and libc++'s definition
	// (Linux and macOS); MSVC's differs.
	uniform(min: number, max: number): number {
		const low = this.next(), high = this.next();
		let canonical = (low + high * 4294967296) / 18446744073709551616;
		if (canonical >= 1)
			canonical = 1 - Number.EPSILON / 2;
		return canonical * (max - min) + min;
	}
}
