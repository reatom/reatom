import { ReatomError, STACK, assert, computed, isAtom, wrap } from "@reatom/core";
import { customRef, hasInjectionContext, inject, onScopeDispose } from "vue";
// src/index.ts
const ReatomContextKey = "ReatomContextKey";
const createReatomVue = (frame) => (app) => {
	app.provide(ReatomContextKey, frame);
};
const useFrame = () => {
	const frame = inject(ReatomContextKey) ?? STACK[0];
	assert(frame, "the root is not set, you probably forgot to specify the  provider", ReatomError);
	return frame;
};
const useAction = (fn) => {
	const frame = useFrame();
	return wrap(fn, frame);
};
function reatomRef(target) {
	if (!isAtom(target)) target = computed(target);
	if (!isAtom(target)) throw 42;
	const frame = hasInjectionContext() ? inject(ReatomContextKey, null) : null;
	const run = (fn, ...params) => frame && STACK[STACK.length - 1]?.root !== frame.root ? frame.run(fn, ...params) : fn(...params);
	let trigger;
	const ref = customRef((track, _trigger) => {
		trigger = _trigger;
		return {
			get() {
				track();
				return run(target);
			},
			set(next) {
				run(target.set, next);
				_trigger();
			}
		};
	});
	const unsubscribe = run(() => target.subscribe(() => trigger()));
	onScopeDispose(unsubscribe);
	return ref;
}
export { createReatomVue, reatomRef, useAction, useFrame };

//# sourceMappingURL=index.js.map