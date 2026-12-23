import { signal } from "@preact/signals-core";
import { noop } from "@reatom/core";
// src/signal.ts
function toPreact(target) {
	return target.extend(withPreact()).preact;
}
function withPreact() {
	return (target) => {
		let cached = target;
		if (cached.preact) return { preact: cached.preact };
		let subscription = noop;
		let preact = signal(void 0, {
			watched() {
				subscription = target.subscribe((state) => {
					descriptor.set.call(preact, state);
				});
			},
			unwatched() {
				subscription();
			},
			name: target.name
		});
		let descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(preact), "value");
		let accessor;
		if ("_value" in preact) accessor = "_value";
		else if ("v" in preact) accessor = "v";
		else throw new Error("Unknown value accessor");
		let init = false;
		Object.defineProperty(preact, "value", {
			get() {
				let signalState = this[accessor];
				let state = target();
				if (!init) {
					init = true;
					this[accessor] = state;
				} else if (!Object.is(signalState, state)) descriptor.set.call(this, state);
				return descriptor.get.call(this);
			},
			set(value) {
				if (!target.set) throw new Error("Atom is not writable");
				target.set(value);
				return descriptor.set.call(this, value);
			},
			configurable: true,
			enumerable: false
		});
		return { preact };
	};
}
export { toPreact, withPreact };

//# sourceMappingURL=signal.js.map