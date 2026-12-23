import { signal } from "@preact/signals-core";
import { STACK, noop, top } from "@reatom/core";
// src/signal.ts
let globalFrame = STACK[0];
function toPreact(target) {
	return target.extend(withPreact()).preact;
}
function withPreact() {
	return (target) => {
		let cached = target;
		if (cached.preact) return { preact: cached.preact };
		let subscription = noop;
		let frame;
		let run = (fn, ...params) => frame && (STACK.length === 0 || STACK.length === 1 && STACK[0] === globalFrame) ? frame.run(fn, ...params) : fn(...params);
		let preact = signal(void 0, {
			watched() {
				if (typeof document !== "undefined") frame = top().root.frame;
				subscription = target.subscribe((state) => {
					descriptor.set.call(preact, state);
				});
			},
			unwatched() {
				frame = void 0;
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
				let state = run(target);
				if (!init) {
					init = true;
					this[accessor] = state;
				} else if (!Object.is(signalState, state)) descriptor.set.call(this, state);
				return descriptor.get.call(this);
			},
			set(value) {
				if (!target.set) throw new Error("Atom is not writable");
				run(target.set, value);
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