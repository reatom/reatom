import { action, atom, computed, cssTransition, reatomBoolean, withAbort, withCssTransition, wrap } from "@reatom/core";
import { h, hf, mount } from "@reatom/jsx";
import { photos } from "./photos.js";
const animated = reatomBoolean(true, "animated");
const active = atom(null, "active");
const opened = atom(null, "opened");
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
const decode = (src) => Object.assign(new Image(), { src }).decode();
const show = action(async (photo) => {
  if (photo) active.set(photo);
  await wrap(Promise.all([photo && decode(photo.src), nextFrame()]));
  opened.set(photo);
}, "show").extend(withAbort());
const showAnimated = action((photo) => show(photo), "showAnimated").extend(withCssTransition());
const go = (photo) => (animated() ? showAnimated : show)(photo);
const styles = [
  cssTransition("root", { group: "animation-duration: 320ms;" }),
  cssTransition("photo", {
    group: "animation-duration: 420ms; animation-timing-function: cubic-bezier(.2, .8, .2, 1);"
  })
].join("\n");
const Thumb = ({ photo }) => /* @__PURE__ */ h("button", { class: "thumb", type: "button", "attr:aria-label": `Open ${photo.title}`, "attr:data-id": photo.id, "on:click": () => go(photo) }, /* @__PURE__ */ h(
  "img",
  {
    src: photo.src,
    alt: "",
    style: () => ({ "view-transition-name": active() === photo && !opened() ? "photo" : "none" })
  }
), /* @__PURE__ */ h("span", null, photo.title));
const Viewer = ({ photo }) => /* @__PURE__ */ h(
  "section",
  {
    class: "viewer",
    "attr:role": "dialog",
    "attr:aria-modal": "true",
    "attr:aria-label": photo.title,
    "on:click": () => go(null),
    "on:keydown": (event) => event.key === "Escape" && go(null)
  },
  /* @__PURE__ */ h("img", { src: photo.src, alt: photo.title, style: { "view-transition-name": "photo" } }),
  /* @__PURE__ */ h("div", { class: "caption" }, /* @__PURE__ */ h("div", null, /* @__PURE__ */ h("h2", null, photo.title), /* @__PURE__ */ h("p", null, photo.text)), /* @__PURE__ */ h(
    "button",
    {
      type: "button",
      ref: (element) => {
        element.focus({ preventScroll: true });
        return () => document.querySelector(`[data-id="${photo.id}"]`)?.focus({ preventScroll: true });
      }
    },
    "Close"
  ))
);
const viewer = computed(() => {
  const photo = opened();
  return photo && /* @__PURE__ */ h(Viewer, { photo });
}, "viewer");
const App = () => /* @__PURE__ */ h(hf, null, /* @__PURE__ */ h("style", null, styles), /* @__PURE__ */ h("header", null, /* @__PURE__ */ h("div", null, /* @__PURE__ */ h("h1", null, "Open a picture"), /* @__PURE__ */ h("p", null, /* @__PURE__ */ h("code", null, "withCssTransition()"), " connects the click to the browser's View Transitions.")), /* @__PURE__ */ h("label", { class: "switch" }, /* @__PURE__ */ h("span", null, "Animation"), /* @__PURE__ */ h("input", { type: "checkbox", "attr:role": "switch", "model:checked": animated }))), /* @__PURE__ */ h("p", { class: "note", hidden: "startViewTransition" in document }, "This browser has no View Transitions. The pictures open without an animation, and nothing else changes."), /* @__PURE__ */ h("main", { "attr:inert": () => opened() ? "" : void 0 }, photos.map((photo) => /* @__PURE__ */ h(Thumb, { photo }))), viewer);
mount(document.getElementById("app"), /* @__PURE__ */ h(App, null));
