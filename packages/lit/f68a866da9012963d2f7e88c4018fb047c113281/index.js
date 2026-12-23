import { isAtom, reatomAbstractRender, top } from "@reatom/core";
import { html as html$1, svg as svg$1 } from "lit/html.js";
import { AsyncDirective, directive } from "lit/async-directive.js";
import { noChange } from "lit";
// src/watch.ts
var AtomDirective = class extends AsyncDirective {
	target;
	frame;
	unsubscribe;
	reconnected() {
		this.subscribe();
	}
	disconnected() {
		this.unsubscribe?.();
	}
	subscribe() {
		this.unsubscribe = this.frame?.run(() => this.target?.subscribe((v) => {
			this.setValue(v);
		}));
	}
	render(target, frame) {
		if (this.target !== target) {
			this.unsubscribe?.();
			this.target = target;
			this.frame = frame;
			if (this.isConnected) this.subscribe();
		}
		return noChange;
	}
};
const watchDirective = directive(AtomDirective);
const watch = (target, frame = top()) => watchDirective(target, frame);
// src/html.ts
const withWatch = (coreTag) => (strings, ...values) => {
	return coreTag(strings, ...values.map((v) => {
		return isAtom(v) ? watch(v) : v;
	}));
};
const html = withWatch(html$1);
const svg = withWatch(svg$1);
// src/index.ts
const __inner_update = Symbol("Inner update");
const withReatomElement = (superClass) => {
	return class ReatomLitElement extends superClass {
		__frame;
		__changedProps;
		__abstractRender;
		__unmount;
		constructor(...args) {
			super(...args);
			this.__frame = top();
			this.__abstractRender = reatomAbstractRender({
				frame: this.__frame,
				render: () => super.render(),
				rerender: () => {
					return this.requestUpdate(__inner_update, 1);
				},
				name: "ReatomElement"
			});
		}
		render() {
			const { result } = this.__abstractRender.render(this.__changedProps);
			this.__mount();
			return result;
		}
		__mount() {
			if (this.isConnected) this.__unmount ??= this.__abstractRender.mount();
		}
		shouldUpdate(_changedProperties) {
			_changedProperties.size === 1 && _changedProperties.has(__inner_update);
			this.__changedProps = _changedProperties;
			return true;
		}
		connectedCallback() {
			super.connectedCallback();
			if (this.hasUpdated) this.__mount();
		}
		disconnectedCallback() {
			this.__unmount?.();
			this.__unmount = void 0;
			super.disconnectedCallback();
		}
	};
};
export { html, svg, watch, withReatomElement };

//# sourceMappingURL=index.js.map