/**
 * Input events that must stay inside the admin, including native control
 * events.
 */
const INPUT_EVENTS = [
  'keydown',
  'keyup',
  'keypress',
  'pointerdown',
  'pointerup',
  'pointermove',
  'pointercancel',
  'pointerover',
  'pointerout',
  'pointerenter',
  'pointerleave',
  'pointerrawupdate',
  'gotpointercapture',
  'lostpointercapture',
  'mousedown',
  'mouseup',
  'mousemove',
  'mouseover',
  'mouseout',
  'mouseenter',
  'mouseleave',
  'click',
  'dblclick',
  'auxclick',
  'contextmenu',
  'wheel',
  'mousewheel',
  'touchstart',
  'touchmove',
  'touchend',
  'touchcancel',
  'beforeinput',
  'input',
  'change',
  'compositionstart',
  'compositionupdate',
  'compositionend',
  'copy',
  'cut',
  'paste',
  'dragstart',
  'drag',
  'dragenter',
  'dragleave',
  'dragover',
  'drop',
  'dragend',
  'focus',
  'blur',
  'focusin',
  'focusout',
  'select',
  'selectstart',
] as const

/**
 * Stop input after admin controls have handled it, without cancelling browser
 * defaults (typing, selection, scrolling, clipboard and pointer capture).
 * Ancestor capture listeners have already run when an event reaches this root;
 * a shadow tree cannot isolate those listeners like an iframe can.
 */
export function bindAdminInputBoundary(shadow: ShadowRoot): () => void {
  const stop = (event: Event) => event.stopImmediatePropagation()
  for (const type of INPUT_EVENTS) {
    shadow.addEventListener(type, stop)
    // Composed non-bubbling events (focus/blur) visit the host at AT_TARGET.
    shadow.host.addEventListener(type, stop)
  }
  return () => {
    for (const type of INPUT_EVENTS) {
      shadow.removeEventListener(type, stop)
      shadow.host.removeEventListener(type, stop)
    }
  }
}
