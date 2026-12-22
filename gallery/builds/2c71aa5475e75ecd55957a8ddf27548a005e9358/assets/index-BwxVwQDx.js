(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n)}})();var e=`modulepreload`,t=function(e,t){return new URL(e,t).href},n={},r={},i=function(e){return e.pathname.endsWith(`.css`)},a=function(e,t,n){if(t in e)return e[t];let r=n();if(!r){e[t]=void 0;return}let i=r.then(()=>{e[t]=void 0},n=>{throw delete e[t],n});return e[t]=i,i},o=function(o,s,c){let l=Promise.resolve();if(s&&s.length>0){let o,u=document.querySelector(`meta[property=csp-nonce]`),d=u?.nonce||u?.getAttribute(`nonce`);l=function(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}(s.map(s=>{var l;s=t(s,c);let u=(l=s,import.meta.resolve?new URL(import.meta.resolve(l)):new URL(l,import.meta.url)),f=i(u);return a(n,u.href,()=>{if(o===void 0){o={all:new Set,styles:new Set};let e=document.getElementsByTagName(`link`);for(let t=e.length-1;t>=0;t--){let n=e[t];o.all.add(n.href),n.rel===`stylesheet`&&o.styles.add(n.href)}}let t=f?o.styles:o.all,n=f?r[u.href]:void 0;if(!n&&t.has(u.href))return;let i=document.createElement(`link`);if(i.rel=f?`stylesheet`:e,f||(i.as=`script`),i.crossOrigin=``,i.href=u.href,d&&i.setAttribute(`nonce`,d),n&&delete r[u.href],n?.isConnected?n.replaceWith(i):document.head.appendChild(i),f)return new Promise((e,t)=>{let n=a=>{i.removeEventListener(`load`,n),i.removeEventListener(`error`,n),a.type===`error`?(r[u.href]=i,t(Error(`Unable to preload CSS for ${u}`))):e(a)};i.addEventListener(`load`,n),i.addEventListener(`error`,n)})})}).filter(e=>e!==void 0))}function u(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return l.then(e=>{for(let t of e||[])t.status===`rejected`&&u(t.reason);return o().catch(u)})},s=`1001`;function c(){let e=globalThis.__REATOM;return e===void 0?(e={version:s,extensions:[]},globalThis.__REATOM=e,e):(Array.isArray(e)&&(e={version:s,extensions:e},globalThis.__REATOM=e),e)}function l(e,t){let n=c();return n[e]??=t()}var u=(e,t)=>{let{state:n}=I();n.pushQueue(e,t),n.scheduled||(n.scheduled=!0,queueMicrotask(n.notify))},d=()=>{let{state:e}=I(),t=0,n=0,r=0,i=0;for(;;){let a;if(t<e.hook.length)a=e.hook[t++];else if(n<e.compute.length)a=e.compute[n++];else if(r<e.cleanup.length)a=e.cleanup[r++];else if(i<e.effect.length)a=e.effect[i++];else break;try{a()}catch(e){console.error(`Unhandled error in Reatom queue!`),console.log(e)}}e.hook=[],e.compute=[],e.cleanup=[],e.effect=[],e.scheduled=!1},f=e=>ge(e)&&!e.__reatom.reactive,p=e=>t=>{let n=t.__reatom.middlewares.indexOf(et);if(!f(t)||n===-1)throw new A(`withActionMiddleware can only be applied to actions`);return t.__reatom.middlewares.splice(n,0,e(t)),tt(t),t};function m(e,t=N(`action`,e.name)){return lt({initState:[],computed:e,reactive:!1},t)}function h(e){return t=>{let n=typeof e==`function`?e(t):e,r={};for(let e in n)r[e]=m(n[e],`${t.name}.${e}`);return r}}function g(e,t,n=Error){if(!e)throw new n(t)}var _=()=>{},v=(e,...t)=>e,y=(e=0)=>new Promise(t=>ie(t,e)),b=e=>typeof e==`object`&&!!e,x=e=>(typeof e==`object`||typeof e==`function`)&&e!==null&&`~standard`in e,S=(e,t,n=Object.is)=>{if(Object.is(e,t))return!0;if(!b(e)||!b(t)||e.__proto__!==t.__proto__||e instanceof Error||e instanceof Promise)return!1;if(Symbol.iterator in e){let r=e instanceof Map?(e,t)=>n(e[0],t[0])&&n(e[1],t[1]):n,i=e[Symbol.iterator](),a=t[Symbol.iterator]();for(;;){let e=i.next(),t=a.next();if(e.done||t.done||!r(e.value,t.value))return e.done&&t.done}}if(e instanceof Date)return e.getTime()===t.getTime();if(e instanceof RegExp)return String(e)===String(t);for(let r in e)if(!(r in t)||!n(e[r],t[r]))return!1;return Object.keys(e).length===Object.keys(t).length},C=(e,t)=>{let n=new WeakMap,r=(e,t)=>{if(b(e)&&b(t)){let r=n.get(e);if(r?.has(t))return!0;r||n.set(e,r=new WeakSet),r.add(t)}return S(e,t,r)};return S(e,t,r)},ee=Object.assign,w=l(`utils_randomImpl`,()=>({rand:(e=0,t=2**53-1-1)=>Math.floor(Math.random()*(t-e+1))+e})),T=(e,t)=>w.rand(e,t),te=Object.prototype.toString;[].toString;var E=l(`utils_abortErrorOrdinal`,()=>({n:0})),ne=e=>{let t;return e instanceof Error&&e.name===`AbortError`||(e instanceof Error?(t={cause:e},e=e.message):e=b(e)?te.call(e):String(e),e+=` [#${++E.n}]`,typeof DOMException>`u`?(e=Error(e,t),e.name=`AbortError`):e=ee(new DOMException(e,`AbortError`),t)),e},re=e=>{if(e?.signal.aborted)throw ne(e.signal.reason)},D=e=>e instanceof Error&&e.name===`AbortError`,O=(e=``,t)=>{let n=ne(e);throw t?.abort(n),n},ie=Object.assign((...e)=>{let t=globalThis.setTimeout(...e);return typeof t==`number`?t:Object.assign(t,{toJSON(){return-1}})},globalThis.setTimeout),ae=2**31-1,k=(e,t)=>{let n=!1;for(let r=0;r<e.length;r++)n?e[r-1]=e[r]:e[r]===t&&(n=!0);return n&&e.pop(),n},oe=e=>e,A=class extends Error{},se=c();if(se.version!==`1001`)throw new A(`can't use different versions of the library. Loaded: ${se.version}, duplicated: ${s}`);var ce=se.extensions,le=l(`namedCounter`,()=>({n:0})),ue=l(`setParamsSlot`,()=>({current:null})),de=l(`anonymousAtomNames`,()=>({enabled:!1})),j=l(`stackFrames`,()=>[]);function fe(e,...t){try{return j.push(this),e(...t)}finally{j.pop()}}function pe(e,t){let n=e.__reatom;if(I.count===1)return n._frame;let r=t.store.get(e);return r===void 0&&n._frame?.root===t&&(r=n._frame,t.store.set(e,r),n._frame=void 0),r}function me(e){let t=e.atom.__reatom;if(I.count===1)t._frame=e;else{let n=t._frame;n!==void 0&&n.root!==e.root&&(n.root.store.set(n.atom,n),t._frame=void 0),e.root.store.set(e.atom,e)}}function he(e){let t=e.pubs.slice();return t[0]=null,e={error:e.error,state:e.state,"var#abort":void 0,atom:e.atom,pubs:t,subs:e.subs,run:fe,root:e.root},me(e),e}var ge=e=>typeof e==`function`&&`__reatom`in e;function _e(e){for(let t=0;t<e.subs.length;t++){let n=e.subs[t];if(`__reatom`in n){let t=I.count===1?n.__reatom._frame:pe(n,e.root);n.__reatom.processing>0&&t.subs.length>0&&(u(()=>{he(pe(n,e.root))},`compute`),n.__reatom.processing++),t.pubs[0]===null?n.__reatom.processing>0&&_e(t):_e(he(t))}else u(n,`compute`)}}function ve(e,t,n){if(n.has(e))return!1;n.add(e);for(let r=1;r<e.pubs.length;r++){let i=e.pubs[r];if(i.subs.length===0&&(i.atom===t||ve(i,t,n)))return!0}return!1}function ye(e){for(let t=j.length-2;t>=0;t--){let n=j[t];if(n.atom.__reatom.reactive&&n.atom.__reatom.processing===0)break;n.atom.__reatom.linking&&ve(n,e,new Set)&&n.atom.__reatom.processing++}}function be(e){let{pubs:t,atom:n}=e;for(let e=1;e<t.length;e++){let r=t[e];r.subs.push(n)===1&&(r.atom.__reatom.onConnect!==void 0&&u(r.atom.__reatom.onConnect,`effect`),be(r))}}function M(e,t){for(let n=t.length-1;n>0;n--){let r=t[n],i=r.subs.lastIndexOf(e);if(i!==-1){if(i===r.subs.length-1)r.subs.pop(),r.subs.length===0&&(r.atom.__reatom.onConnect!==void 0&&u(r.atom.__reatom.onConnect.abort,`effect`),M(r.atom,r.pubs));else{let t=r.subs.findLastIndex(t=>t!==e);t===-1&&(t=i),r.subs[i]=r.subs[t],r.subs.splice(t,1)}}}}function xe(e,t){let n=t.length!==e.pubs.length;for(let r=1;!n&&r<t.length;r++)n=t[r].atom!==e.pubs[r].atom;n&&(be(e),M(e.atom,t))}var Se=e=>!!pe(e,L().root)?.subs.length,Ce=(e,t)=>{let n=pe(e,t.root);return n===void 0&&(n={error:null,state:[],"var#abort":void 0,atom:e,pubs:[t.root.frame],subs:[],run:fe,root:t.root},me(n)),t.atom.__reatom.linking&&t.pubs.push(n),n};function we(e,t){let n=f(this),r=L(),i;try{r.root.frame.run(()=>{n?Ce(this,r):this()})}catch(e){if(t)i=e;else if(!(e instanceof Promise)&&!D(e))throw e}let a=pe(this,r.root),o=i!==void 0,s=()=>{if(a.subs.length!==0)try{if((n||!Object.is(a.state,this())||o)&&e){o=!1;let t=a=pe(this,r.root),i=a.state;u(()=>{t===a&&(n?i.forEach(({payload:t,params:n})=>a.run(e,t,n)):a.run(e,i))},`effect`)}}catch(e){if(!t)throw e;o=!0;let n=a=pe(this,r.root);u(()=>{n===a&&a.run(t,e)},`effect`)}};return a.subs.push(s)===1&&(a.atom.__reatom.onConnect!==void 0&&u(a.atom.__reatom.onConnect,`effect`),xe(a,[null])),i===void 0?e&&!n&&a.run(e,a.state):a.run(t,i),()=>{let e=a.subs.lastIndexOf(s);if(e!==-1&&(e===a.subs.length-1?a.subs.pop():a.subs.splice(e,1),a.subs.length===0)){j.push(r.root.frame);try{a.atom.__reatom.onConnect!==void 0&&u(a.atom.__reatom.onConnect.abort,`effect`),M(this,pe(this,r.root).pubs)}finally{j.pop()}}}}var N=(e,t)=>`${t||e}#${++le.n}`;function Te(e,t,n){let r=!1;e:for(let i=n;i<t.length;i++){let{error:a,state:o,atom:s}=t[i],c=o,l=a,u=I.count===1?s.__reatom._frame:pe(s,e.root);if(u.atom.__reatom.processing>0&&Object.is(u.state,o))r=!0,e.pubs.push(t[i]);else{if(u.pubs.length===1||u.pubs[0]!==null&&u.subs.length!==0)c=u.state,l=u.error;else{try{c=s()}catch(e){l=e}u=I.count===1?s.__reatom._frame:pe(s,e.root),l=u.error}if(!Object.is(o,c)||!Object.is(a,l)){if(r){e.pubs.push(u);continue}for(let n=i+1;n<t.length;n++){let i=t[n],a=I.count===1?i.atom.__reatom._frame:pe(i.atom,e.root);if(a.atom.__reatom.processing>0&&Object.is(a.state,i.state)){r=!0,e.pubs.push(u);continue e}}return n===1?e.pubs=[null]:e.pubs.length=n,!0}e.pubs.push(u)}}return!1}function Ee(e,...t){let n=j[j.length-1],r=t.length>0,{state:i,pubs:a}=n,o=a[0]===null,s=a.length!==1,c=n.subs.length!==0,l=e!==oe,u=l&&!s,d=i,f=l&&(o||s&&!c)&&(!s||(n.pubs=[null],Te(n,a,1)));for(;r||f;){if(f){f=!1,n.pubs=[null];try{n.atom.__reatom.linking=!0,n.state=d=e(d),n.error=null}finally{n.atom.__reatom.linking=!1,n.pubs[0]??=n.root.frame,n.subs.length!==0&&xe(n,a)}}if(r){r=!1;let e=t[0];d=n.state=typeof e==`function`?e(d):e,n.error=null,n.pubs[0]=j[j.length-2],f=u&&!Object.is(i,n.state)}}if(n.error!=null)throw n.error;return d}function et(e,...t){let n=j[j.length-1];return n.pubs=[j[j.length-2]],u(()=>n.state=[],`cleanup`),n.state=[...n.state,{params:t,payload:e(...t)}]}var tt=e=>{let{middlewares:t}=e.__reatom,n=t[0];for(let e=1;e<t.length;e++)n=t[e].bind(null,n);e.__reatom.pipeline=n};function nt(e,t,n){let r=j[j.length-2],i=j[j.length-1],a=i.atom,o=a.__reatom,{reactive:s}=o,c=!s||t!==null,{error:l,state:u}=i,d=i.pubs[0]===null,f=i.pubs.length!==1,p=i.subs.length!==0,m=i.state instanceof ct;if(o.processing===0&&(c||d||f&&!p)||!l&&m){let f=10;for(;f--;){d||(j[j.length-1]=i=he(i)),s&&o.processing++;try{m&&(i.state=i.state.initState()),m=!1,i.state=n?(s?Ee:et)(e,...t??[]):t===null?e():e.apply(null,t),i.error=null}catch(e){i.error=e??new A(`Unknown error`),m&&(i.state=void 0)}i.pubs[0]??=r.root.frame,!c&&r.atom.__reatom.linking&&r.pubs.push(i);let h=!Object.is(u,i.state)||!Object.is(l,i.error);if((c||!d)&&p&&h&&_e(i),c&&h&&ye(a),s&&(o.processing--,o.processing>0&&(o.processing=0,!c))){if(f===0)throw new A(`Stuck in recursion`);i.pubs[0]=null,d=!0,r.atom.__reatom.linking&&r.pubs.pop()}else break}}else r.atom.__reatom.linking&&r.pubs.push(i);if(i.error!=null)throw i.error;return i.state}function rt(e,...t){return nt(e,t.length>0?t:null,!1)}function it(){return`[Atom ${this.name}]`}function at(){return this()}var ot=(e,t,n=!1)=>{let r=e;return r.extend=dt,r.set=n?function(...t){if(t.length===0)throw new A(`Missing payload`);return ue.current=t,e()}:void 0,r.subscribe=we.bind(r),r.__reatom={reactive:t.reactive,middlewares:t.middlewares,pipeline:null,writable:n,processing:0,linking:!1,onConnect:void 0,_frame:void 0},r.toString=it,r.toJSON=at,r},st=(e,...t)=>{if(t.length===0)throw new A(`Missing payload`);return ue.current=t,e()},ct=class{initState;constructor(e){this.initState=e,this.initState=e}},lt=(e,t=N(`atom`,e?.computed?.name))=>{de.enabled&&(t=`anonymous`);let n=ot(function(){let r=n.__reatom,{reactive:i}=r;if(i&&!ue.current&&arguments.length)throw new A(`Can't call atom "${t}" with arguments, use .set instead`);let a=ue.current;if(!i){a=[];for(let e=0;e<arguments.length;e++)a.push(arguments[e])}let o=a!=null;if(ue.current=null,o&&!r.writable)throw new A(`Computed can't accept parameters`);let s=L(),c=I.count===1?r._frame:pe(n,s.root);if(c===void 0){if(i&&r.processing>0)throw new A(`Cyclic initialization`);typeof(c={error:null,state:e.initState,"var#abort":void 0,atom:n,pubs:[null],subs:[],run:fe,root:s.root}).state==`function`&&(c.state=new ct(c.state)),me(c)}try{j.push(c);let e;return e=r.pipeline===null?nt(r.middlewares[0],o?a:null,!0):o?a.length===1?r.pipeline(a[0]):r.pipeline.apply(null,a):r.pipeline(),i?e:e.at(-1).payload}finally{j.pop()}},{reactive:e.reactive??!0,middlewares:[e.computed??oe,e.reactive===!1?et:Ee,rt]},e.writable??!0);return t&&Object.defineProperty(n,"name",{value:t,configurable:!0}),e.middlewares&&(n.__reatom.middlewares=e.middlewares,tt(n)),ce.length===0?n:n.extend(...ce)},P=(e,t)=>lt({initState:e},t),F=(e,t)=>(function(e){if(typeof e!=`function`)throw new A(`function expected`)}(e),lt({computed:e,writable:!1},t)),I=l(`context`,()=>{let e=ot(function(){return L().root.frame},{reactive:!1,middlewares:[oe]});return e.count=0,e.start=(t=L)=>{e.count++;let n={error:null,state:{store:new WeakMap,frames:new WeakMap,inits:new WeakMap,memoKey:new WeakMap,scheduled:!1,notify:d,hook:[],compute:[],cleanup:[],effect:[],pushQueue(e,t){this[t].push(e)},frame:void 0},"var#abort":void 0,atom:e,pubs:[null],subs:[],run:fe,root:void 0};return n.root=n.state,n.state.frame=n,n.state.notify=R(d,n),n.run(t)},e.reset=()=>{let t=e();(t.root=t.state=e.start().state).frame=t},e}),ut=e=>pe(e,L().root),L=()=>{if(j.length===0)throw new A(`missing async stack`);return j[j.length-1]},R=(e,t=L())=>t.run.bind(t,e);j.push(I.start());function dt(...e){for(let t of e){let e=t(this);if(this!==e){if(ge(e))throw new A(`extension can not change the atom reference, use middleware instead`);if(!e)throw new A(`extension can not return nothing`);for(let t in e){if(t in this&&this[t]!==e[t])throw new A(`extension can not override existing methods: ${t}`);this[t]=e[t]}}}return this}var ft=(e,t=`invalidation`)=>n=>{let r=e(n);if(typeof r!=`function`)throw new A(`function expected`);let{middlewares:i,reactive:a}=n.__reatom,o=t===`read`?i.length:t===`computed`?i.indexOf(a?Ee:et):i.indexOf(rt);return i.splice(o===-1?i.length:o,0,r),tt(n),n},pt=e=>{if(typeof e!=`function`)throw new A(`function expected`);return ft(t=>(t.__reatom.writable=!0,(n,...r)=>t.__reatom.reactive&&r.length===0?n():n(e(...r))))},mt=Symbol.for(`reatom.onAbortSubscriptionChange`),ht=(e=L())=>{let t=e.root.frames.get(e.atom);return t||e.root.frames.set(e.atom,t={prev:null,next:e}),t.next!==e&&(t.prev=t.next,t.next=e),t.prev},gt=class{_findReactiveStartIndex=0;create;name;constructor(e){this.name=e?.name?`var#${e.name}`:N(`var`),this.create=e?.create??v,this.run=m((e,t,...n)=>{if(e===void 0)throw new A(`Variable value cannot be undefined`);return L()[this.name]=e,t(...n)},`${this.name}.run`),this.createAndRun=m((e,...t)=>(L()[this.name]=this.create(),e(...t)),`${this.name}.createAndRun`),this.spawn=m((e,...t)=>e(...t),`${this.name}.spawn`)}get(e){return this.find(v,e)}require(e){let t=this.find(v,e);if(t===void 0)throw new A(`Variable is not set`);return t}run;createAndRun;spawn;first(e=L()){return e[this.name]}has(e){return this.find(void 0,e)!==void 0}find(e=e=>e,t=L()){let n=e(t[this.name]);if(n!==void 0||t.atom===this.spawn)return n;for(let n=t.atom.__reatom.reactive?this._findReactiveStartIndex:0;n<t.pubs.length;n++){let r=t.pubs[n];if(r!==null&&r.atom!==I){let t=this.find(e,r);if(t!==void 0)return t}}}set(...e){return L()[this.name]=this.create(...e)}},_t=(...e)=>{typeof e[0]!=`function`&&e.unshift(v);let[t,n]=e;if(n===`abort`)throw new A(`This name is reserved for internal abort variable`);return new gt({create:t,name:n})},vt=_t(`_wrap`),z=(e,t=L())=>{let{root:n}=t;if(typeof e==`function`){B.throwIfAborted(t);let r=function(...r){return t.run(()=>(n!==n.frame.root&&O(`context reset`),B.throwIfAborted(t),e(...r)))};return vt.first(t)?.(r)??r}e instanceof Promise||(e=Promise.resolve(e));let r,i,a=e=>{r&&(r.controller.signal.aborted&&i?.catch(_),r.unsubscribe()),queueMicrotask(()=>void j.push(t)),e(),queueMicrotask(()=>void j.pop())},o=!1;return i=new Promise(async(t,s)=>{try{r=B.subscribe(e=>{i&&(a(()=>s(e)),a=_)});let o=await e;n!==n.frame.root&&O(`context reset`),a(()=>t(o))}catch(e){D(e)&&(o=!0,i?.catch(_)),a(()=>s(e))}}),o&&i.catch(_),i},yt,bt=class extends AbortController{name;spawned;constructor(e,t=!1){super(),this.name=e,this.spawned=t}abort(e){super.abort(D(e)?e:ne(`${this.name} ${String(e)}`))}},B=new class extends gt{_findReactiveStartIndex=1;find(e,t){let n;return super.find(t=>(n=e?e(t):t)!==void 0||t?.spawned?!0:void 0,t),n}constructor(){super({name:`abort`,create:e=>{let t=new bt(L().atom.name);return e instanceof bt?e:e instanceof AbortController?Object.assign(e,{name:t.name,abort:t.abort,spawned:!1}):t}}),this.createAndRun.extend(p(()=>(e,...t)=>{let n=e(...t);return n instanceof Promise?Object.assign(n,{controller:this.require()}):n}))}subscribe(e){let t=L(),n=t[`var#abort`]??this.set(),r=new AbortController,i=()=>r.abort(yt??=ne(`unsubscribe`)),a=R(function(t){i(),n.abort(t.reason),e?.(t.reason)},t),o=[],s=e=>a(e.target);return r.signal.addEventListener(`abort`,()=>{for(let e of o)e.signal.removeEventListener(`abort`,s),e[mt]?.(-1);o.length=0},{once:!0}),this.find(e=>{if(e?.signal.aborted)throw a(e.signal),n.signal.reason;e&&(o.push(e),e.signal.addEventListener(`abort`,s),e[mt]?.(1))}),{controller:n,unsubscribe:i,[Symbol.dispose]:i,[Symbol.asyncDispose]:i,listenerController:r}}throwIfAborted(e){this.find(re,e)}},V=(e,...t)=>{let n=L().atom.__reatom,{linking:r}=n;if(!r)return e(...t);try{return n.linking=!1,e(...t)}finally{n.linking=r}},xt=e=>{if(!e.__reatom.reactive)throw new A(`Only reactive atoms can be reset`);let t=ut(e);t&&(he(t).pubs.splice(1),t.subs.length>0&&_e(t))},St=e=>(xt(e),e()),Ct=e=>t=>(Object.assign(t,{fromJSON:e}),t),wt=e=>t=>(Object.assign(t,{toJSON:()=>e(t())}),t),Tt=e=>e instanceof Map?e:new Map(e),Et=(e=new Map,t=N(`mapAtom`))=>{let n=Tt(e);return P(n,t).extend(e=>({setState(t){return typeof t==`function`&&(t=t(e())),st(e,()=>Tt(t))}})).extend(e=>Object.assign(e,{set:m((t,n)=>e.setState(e=>{let r=e.get(t);return Object.is(r,n)&&(n!==void 0||e.has(t))?e:new Map(e).set(t,n)}),`${e.name}.set`)})).extend(h(e=>({getOrCreate:(t,n)=>{let r=e();if(r.has(t))return r.get(t);let i=n();return e.set(t,i),i},delete:t=>e.setState(e=>{if(!e.has(t))return e;let n=new Map(e);return n.delete(t),n}),clear:()=>e.setState(new Map),reset:()=>e.setState(n)}))).extend(e=>({size:F(()=>e().size,`${e.name}.size`)})).extend(Ct(e=>{if(!Array.isArray(e))throw new A(`Map snapshot should be an array of entries.`);return new Map(e)})).extend(wt(e=>[...e]))},en=-1,tn=e=>e instanceof Promise,nn=l(`cacheVar`,()=>_t((e,t=!1,n)=>({isCached:!0,isSWR:t,payload:e&&e.version>0?{value:e.value}:void 0,promise:n}),`cache`)),rn=({ignoreAbort:e,initData:t=!0,length:n=5,paramsLength:r,staleTime:i=3e5,swr:a,withPersist:o,paramsToKey:s,isEqual:c=C}={})=>t=>{if(`cacheAtom`in t)throw new A(`cacheAtom already attached to the target`);let l=e=>a===void 0?e.length===0:!!a,u=t=>e??(t.length===0||l(t));i!==1/0&&(i=Math.min(ae,i));let d=s?(e,t=V(E))=>{let n=s(e);return{cached:t.get(n),key:n}}:(e,t=V(E))=>{for(let[n,r]of t)if(c(n,e))return{cached:r,key:n};return{cached:void 0,key:e}},m=(e=V(E))=>{for(let n of e.values())if(n.version>0&&(!t||n.lastUpdate>t.lastUpdate))var t=n;return t},g=e=>{for(let[r,i]of e)if(!n||n.lastUpdate>i.lastUpdate)var t=r,n=i;n&&e.delete(t)},v=(e,t=i)=>{let n=i===1/0?en:ie(R(()=>{E().get(e)?.clearTimeoutId===n&&E.delete(e)}),t);return n.unref?.(),n},y=e=>r===void 0?e:e.slice(0,r),b=e=>{let t=[];for(let n of e.pubs)n!==null&&n.atom!==I&&t.push(n.state);return y(t)},x=e=>{if(e){if(e.promise)return!u(e.params)&&(e.controller.signal.aborted||e.controller!==B.get())?void 0:{result:e.promise};if(e.version>0)return{result:e.isAsync??ee(t)?Promise.resolve(e.value):e.value}}},S=()=>B.get()??B.set(new bt(`${t.name}.withCache`)),ee=e=>`onFulfill`in e&&typeof e.onFulfill==`function`,w=(e,t)=>{let n=t.promise;tn(n)&&n.then(R(n=>{E().get(e)===t&&(!u(t.params)&&t.controller.signal.aborted?t.version>0?E.set(e,{...t,promise:void 0}):E.delete(e):E.set(e,{...t,promise:void 0,value:n,version:t.version+1}))}),R(()=>{E().get(e)===t&&(t.version>0?E.set(e,{...t,promise:void 0}):E.delete(e))}))},T=(e,t,r,i,a)=>{t&&clearTimeout(t.clearTimeoutId);let o=tn(i),s={clearTimeoutId:v(e),isAsync:o,promise:o?i:void 0,value:o?t?.value:i,version:o?t?.version??0:(t?.version??0)+1,controller:a,lastUpdate:Date.now(),params:r},c=E.set(e,s);return c.size>n&&g(c),o&&w(e,s),s},te=(e,t,n,r,i)=>B.spawn(T,e,t,n,r,i),E=t.cacheAtom=Et([],`${t.name}._cacheAtom`).extend(h(()=>({setWithParams:(e,n)=>{e=y(e);let{cached:r,key:i}=d(e);r&&clearTimeout(r.clearTimeoutId),E.set(i,{clearTimeoutId:v(i),isAsync:r?.isAsync??ee(t),promise:void 0,value:n,version:r?r.version+1:1,controller:new AbortController,lastUpdate:Date.now(),params:e})},deleteWithParams:e=>{let{cached:t,key:n}=d(y(e));t&&E.delete(n)},invalidate:()=>{if(t.__reatom.reactive)return E.clear(),St(t);let e=m();return E.clear(),e?t(...e.params):null}}))).extend(()=>({options:{ignoreAbort:e,length:n,paramsLength:r,staleTime:i,swr:a??!1,withPersist:o}}));return o&&E.extend(o({key:E.name,fromSnapshot:(e,t=new Map)=>{if(e.length<=t?.size&&e.every(([,{params:e,value:n}])=>{let{cached:r}=d(e,t);return!!r&&C(r.value,n)}))return t;let n=new Map(e);for(let[e,t]of n)i-(Date.now()-t.lastUpdate)<=0?n.delete(e):(clearTimeout(t.clearTimeoutId),t.clearTimeoutId=v(e,i-(Date.now()-t.lastUpdate)));for(let[e,r]of t)if(r.promise){let{cached:t}=d(r.params,n);t?t.promise=r.promise:n.set(e,r)}return n},time:Math.min(i,ae),toSnapshot:e=>[...e].filter(([,e])=>!e.promise)})),f(t)?(t.extend(p(()=>function(e,...t){let n=y(t),r=l(n),{cached:i,key:a}=d(n),o=x(i);if(i?.promise&&o)return nn.set(),o.result;if(o&&!r)return nn.set(i),o.result;let s=e(...t),c=B.get()??S();return T(a,i,n,s,c),o&&nn.set(i,!0,tn(s)?s:void 0),s})),{cacheAtom:E}):(t.extend(ft(()=>e=>{let t=L(),n=S(),r=e(),i=B.get()??n,a=b(t),o=l(a),{cached:s,key:c}=d(a),u=x(s);return u?(o&&!s?.promise?te(c,s,a,r,i):(tn(r)&&r.catch(_),i.abort(`cache`),B.set()),nn.set(s,o&&!s?.promise,o&&!s?.promise&&tn(r)?r:void 0),u.result):(T(c,s,a,r,i),r)},`computed`)),{cacheAtom:E})},an=l(`connectLogger_stateLogMap`,()=>new Map),on=m((...e)=>e,`LOG`).extend(e=>({state(t,n){return an.has(t)&&Object.is(an.get(t),n)||(an.set(t,n),e(t,n)),n},label:m((e,...t)=>(typeof e==`string`||console.log(new A(`LOG label must be a string`)),t),`LOG.label`)})),sn=e=>b(e)||typeof e==`function`,cn=(e,t)=>{if(e.length!==t.length)return!1;for(let n=0;n<e.length;n++)if(e[n]!==t[n])return!1;return!0},ln=Symbol(`Reatom linked list commit`),un=0,dn=()=>++un,fn=Object.freeze([]),pn=new WeakMap,mn=(e,t)=>{let n=pn.get(e);if(!n||n.gen!==t)return;let r=n.pending;n.pending=[];for(let e=0;e<r.length;e+=2){let t=r[e],n=r[e+1];t.changes=[];let i=t[ln];i&&(i.changes=null,i.prev=void 0);let a=n?.[ln];a&&(a.prev===i&&(a.prev=void 0),a.closed=!0)}},hn=(e,t)=>{let{root:n}=L(),r=pn.get(n);r||pn.set(n,r={gen:0,scheduled:!1,pending:[]}),r.pending.push(e,t),r.gen++,r.scheduled||(r.scheduled=!0,u(()=>{r.scheduled=!1;let e=r.gen;u(()=>mn(n,e),`effect`)},`cleanup`))},gn=(e,t)=>{if(e===t.version)return fn;if(e===void 0)return null;let n=t[ln];if(!n||!n.changes)return null;if(n.base===e)return n.changes;let r=[n.changes];for(;n=n.prev;){if(!n.changes)return null;if(r.push(n.changes),n.base===e){let e=[];for(let t=r.length;t--;)for(let n of r[t])e.push(n);return e}}return null},_n=Object.freeze({shift:0,appended:!1,prepended:-1}),vn=Object.freeze({shift:0,appended:!0,prepended:-1}),yn=Object.freeze({shift:null,appended:!1,prepended:-1}),bn=(e,t)=>{if(e===t)return _n;let n=gn(e.version,t);if(!n)return yn;let r=e.tail,i=!0,a=!0,o=0;for(let e of n)if(e.kind!==`insert`||(i&&e.after===r?r=e.nodes[e.nodes.length-1]:i=!1,a&&e.after===null?o+=e.nodes.length:a=!1,!i&&!a))return yn;return i?vn:{shift:o,appended:!1,prepended:o}},xn=(e,t,n,r)=>{if(t<0||t>=e.size)return null;let i=n?Math.abs(t-r):1/0,a=e.size-1-t,o,s;i<=t&&i<=a?(o=n,s=r):t<=a?(o=e.head,s=0):(o=e.tail,s=e.size-1);let c=er(e).LL_NEXT,l=er(e).LL_PREV;for(;s<t;)o=o[c],s++;for(;s>t;)o=o[l],s--;return o},Sn=(e,t,n)=>{let r=[];for(let i=t;i!==null&&r.length<n;i=i[er(e).LL_NEXT])r.push(i);return r},Cn=Symbol(`Reatom linked list owner`),wn=Symbol(`Reatom linked list root`),Tn=Symbol(`Reatom linked list links`),En=e=>e,er=e=>En(e)[Tn],tr=(e,t)=>t[er(typeof e==`function`?e():e).LL_NEXT]??null,nr=(e,t)=>t[er(typeof e==`function`?e():e).LL_PREV]??null,rr=new WeakMap,ir=0,ar=e=>({LL_PREV:Symbol(`Reatom linked list ${e}prev`),LL_NEXT:Symbol(`Reatom linked list ${e}next`),[Cn]:Symbol(`Reatom linked list ${e}owner`)}),or=e=>{let{root:t}=L(),n=rr.get(t);return n||rr.set(t,n=++ir),{[Tn]:e,[wn]:n,head:null,tail:null,size:0,version:dn(),changes:[]}},sr=e=>{let t=[],n=e[ln];return{...e,version:dn(),changes:t,[ln]:{base:e.version,changes:t,prev:n&&!n.closed&&n.changes?n:void 0}}},cr=(e,t)=>{if(!t)return!1;let n=er(e),r=t[n.LL_PREV];return(r?r[n.LL_NEXT]:e.head)===t&&t[n[Cn]]===En(e)[wn]},lr=(e,t)=>{let n=t[er(e)[Cn]];if(n&&n!==En(e)[wn])throw new A(`A linked list node cannot be shared across contexts. Create a fresh node per context.`);return n},ur=(e,t,n)=>{let r=e,i=t,a=n,o=er(r).LL_PREV,s=er(r).LL_NEXT;if(i!==a){if(lr(r,i)||(i[er(r)[Cn]]=En(r)[wn]),a){let e=a[s];i[o]=a,i[s]=e,a[s]=i,e&&(e[o]=i),r.tail===a&&(r.tail=i)}else i[o]=null,i[s]=r.head,r.head&&(r.head[o]=i),r.tail||=i,r.head=i;r.size++}},dr=(e,t)=>{let n=e,r=t,i=er(n).LL_PREV,a=er(n).LL_NEXT;n.head===r?n.head=r[a]:r[i]!==null&&(r[i][a]=r[a]),n.tail===r?n.tail=r[i]:r[a]!==null&&(r[a][i]=r[i]),r[i]=null,r[a]=null,n.size--},fr=(e,t,n)=>{if(t===n)return;let r=er(e).LL_PREV,i=t[r],a=n[r];a===t?(dr(e,t),ur(e,t,n)):i===n?(dr(e,n),ur(e,n,t)):(dr(e,t),dr(e,n),ur(e,t,a),ur(e,n,i))},pr=e=>{let t=er(e).LL_PREV,n=er(e).LL_NEXT,r=e.head;for(e.head=null,e.tail=null,e.size=0;r;){let e=r[n];r[t]=null,r[n]=null,r=e}},mr=(e,t,n)=>{for(let r of t)ur(e,r,n),n=r},hr=(e,t)=>{for(let n of t)dr(e,n)},gr=(e,t,n)=>{let r=er(e).LL_PREV,i=er(e).LL_NEXT,a=t[0],o=t[t.length-1],s=a[r],c=o[i];s?s[i]=c:e.head=c,c?c[r]=s:e.tail=s;let l=n?n[i]:e.head;a[r]=n,o[i]=l,n?n[i]=a:e.head=a,l?l[r]=o:e.tail=o},_r=(e,t)=>{switch(t.kind){case`insert`:mr(e,t.nodes,t.after);break;case`move`:gr(e,t.nodes,t.after);break;case`remove`:hr(e,t.nodes);break;case`swap`:fr(e,t.a,t.b);break;case`clear`:pr(e)}},vr=(e,t)=>{_r(e,t),e.changes.push(t)},yr=(e,t,n)=>{for(let r=0;r<t.length;r++){let i=t[r];if((n?tr(e,n):e.head)===i)n=i;else{if(cr(e,i))vr(e,{kind:`move`,nodes:[i],after:n});else{let a=[i];for(;r+1<t.length&&!cr(e,t[r+1]);)a.push(t[++r]);vr(e,{kind:`insert`,nodes:a,after:n})}n=t[r]}}},br=(e,t)=>{let n=new Set(t);if(n.size!==t.length)throw new A(`A derived list must contain distinct nodes.`);let r=[];for(let t=e.head;t;t=tr(e,t))n.has(t)||r.push(t);r.length&&vr(e,{kind:`remove`,nodes:r}),yr(e,t,null)},xr=(e,t)=>{let{head:n}=e,r=er(e).LL_NEXT,i=[],a=0;for(;n;)t!==void 0&&t[a]!==n&&(t=void 0),i.push(n),n=n[r],a++;return i.length===t?.length?t:i},Sr=(e,t,n,r)=>{let i=Object.assign(t?sr(t):or(e),n);return r(i),t&&!i.changes.length?Object.assign(t,n):(t&&hn(t,i),i)},Cr=e=>({has:t=>cr(e(),t),array:F(t=>xr(e(),t),`${e.name}.array`),__reatomLinkedList:!0}),wr=e=>Object.assign(e,Cr(e)),Tr=e=>e?.__reatomLinkedList===!0,Er=(e,t)=>e.splice(0).forEach(e=>e.abort(t)),ei=(e=`last-in-win`)=>t=>{let n=new WeakSet,r=()=>mi(`withAbort`,()=>({activeControllers:[],lastFirstInWin:null})),i=(i,...a)=>{let o=L(),s=ht(o),c=s&&B.first(s),l=o.state,d=r(),f=d.activeControllers;e===`first-in-win`&&f.length>0&&O(`first-in-win processing`);let p=B.set(new bt(`${t.name}.withAbort`)),m=0;p[mt]=e=>{(m+=e)===0&&k(f,p)};let h,g=!1;t.__reatom.reactive&&n.delete(o),c&&e===`last-in-win`&&!t.__reatom.reactive&&Er(f,`concurrent`);try{l=i(...a)}catch(e){h=e,g=!0}if(c&&e===`last-in-win`&&t.__reatom.reactive&&!n.has(o)){if(B.set(c),g)throw h;return l}if(g)throw h;f.push(p),e===`first-in-win`&&(d.lastFirstInWin=p);let v=t.__reatom.reactive?l:l.at(-1)?.payload;if(v instanceof Promise){let n=!1,r;r=new Promise(async(t,i)=>{let a;try{a=B.subscribe(e=>{v.catch(_),r?.catch(_),i(e)});let e=await v;m===0&&k(f,p),re(a.controller),a.unsubscribe(),t(e)}catch(e){m===0&&k(f,p),D(e)&&(n=!0,r?.catch(_)),a?.unsubscribe(),i(e)}e===`finally`&&queueMicrotask(()=>p.abort(`finally`))}),n&&r.catch(_),t.__reatom.reactive?l=r:l.at(-1).payload=r}else m===0&&u(()=>{m===0&&k(f,p)},`effect`);return l};return t.__reatom.reactive&&ft(()=>(t,...i)=>{let a=L(),o=ht(a),s=o&&B.first(o);return e===`last-in-win`&&s&&Er(r().activeControllers,`concurrent`),n.add(a),t(...i)},`computed`)(t),ft(()=>i)(t),{abort:m(n=>{let i=ut(t),a=i?.run(r),o=a?.activeControllers;o&&o.length!==0||(e===`first-in-win`?a?.lastFirstInWin&&(o=[a.lastFirstInWin]):i?.[`var#abort`]&&(o=[i[`var#abort`]])),o&&Er(o,n||`abort`)},`${t.name}._abort`)}},ti=e=>{if(typeof e!=`function`)throw new A(`function expected`);return ft(()=>function(t,...n){let r=L(),i=r.state,a={state:i};return u(()=>{Object.is(i,a.state)||r.run(e,a.state,i)},`hook`),a.state=t(...n),a.state})},ni=e=>{if(typeof e!=`function`)throw new A(`function expected`);return ft(t=>{if(t.__reatom.reactive)throw new A(`withCallHook can be used only with actions`);return function(t,...n){let r=L(),i=r.state,a={state:i};return u(()=>{if(!Object.is(i,a.state))for(let t=i?.length??0;t<a.state.length;t++){let{params:n,payload:i}=a.state[t];r.run(e,i,n)}},`hook`),a.state=t(...n),a.state}})},ri=(e,t)=>{let{middlewares:n}=e.__reatom,r=new Set(n);e.extend(ni(t));let i=n.find(e=>!r.has(e));if(!i)throw new A(`Failed to add call hook`);return()=>{let t=n.indexOf(i);t!==-1&&(n.splice(t,1),tt(e))}},ii=(e,{tail:t=!0}={})=>ft(()=>function(n,r){if(t)r=n(r),r=e(r);else{let t=L(),i=ht(t)?.pubs,a=!i;r=e(t.state);let o=!a&&i.length>t.pubs.length&&Te(t,i,t.pubs.length);(a||o)&&(r=n(r))}return r},`computed`),ai=e=>t=>((t.__reatom.onConnect??=m(_,`${t.name}.withConnectHook`).extend(ei())).extend(ni(async()=>{try{let n=e(t);n instanceof Promise&&(n=await z(n)),typeof n==`function`&&B.subscribe(()=>B.spawn(n))}catch(e){if(!D(e))throw e}})),t),oi=e=>ai(t=>()=>e(t)),si=()=>e=>{let{subscribe:t}=e;return e.subscribe=m(n=>{let r,i=B.subscribe(()=>r?.());return r=t.call(e,n),()=>{r(),i.controller.abort(`unsubscribe`)}},`${e.name}._subscribe`),e},ci=e=>{let t={};return ft(()=>function(n,...r){let i=L();return i.root.inits.has(t)||(i.root.inits.set(t,null),i.state=typeof e==`function`?e(i.state,...r):e),n(...r)})},li=(e,t=`hook`)=>ci(n=>{let r=L();return u(()=>r.run(e,r.state,r.atom),t),n}),ui=(e=S)=>t=>(g(t?.__reatom?.reactive===!0,`withMemo can be used only with atoms`,A),t.extend(ft(()=>function(t,...n){let r=L().state,i=t(...n);return e(r,i)?r:i}))),di=e=>{if(!sn(e))throw new A(`A linked list mapper must return an object or function.`);return e};function fi(e,t,n={}){let{name:r=N(`${e.name}.reatomListMap`),cache:i=!0,...a}=typeof n==`string`?{name:n}:n;if(!(`__reatomLinkedList`in e))return pi(e.items,t,r);let o=ar(`map `),s=Symbol(`Reatom linked list map origin`);return wr(F(n=>{let r=e();if(n?.sourceVersion===r.version)return n;let c=gn(n?.sourceVersion,r),l=c?.length??0;for(;l&&c[l-1].kind!==`clear`;)l--;let u=!i&&l?new WeakMap:n?.models??new WeakMap,d,f=e=>d?.has(e)?d.get(e):u.get(e),p=e=>{let r=f(e);if(!r){r=di(V(t,e));let i=r[s];if(i&&i!==e&&f(i)===r)throw new A(`A linked list mapper must return distinct nodes.`);u===n?.models?(d??=new Map).set(e,r):u.set(e,r),r[s]=e}return r};return Sr(o,n,{sourceVersion:r.version,models:u},e=>{if(c){l&&e.size&&e.changes.push({kind:`clear`});for(let t=l;t<c.length;t++){let r=c[t];if(e.changes.push(r.kind===`swap`?{kind:`swap`,a:p(r.a),b:p(r.b)}:r.kind===`clear`?r:r.kind===`remove`?{kind:`remove`,nodes:r.nodes.map(p)}:{kind:r.kind,nodes:r.nodes.map(p),after:r.after&&p(r.after)}),!i&&r.kind===`remove`)for(let e of r.nodes)u===n?.models?(d??=new Map).set(e,void 0):u.delete(e)}l&&a.onClear?.(e);for(let t of e.changes)_r(e,t)}else{let t=[];for(let e=r.head;e;e=tr(r,e))t.push(p(e));if(br(e,t),!i){for(let t of e.changes)if(t.kind===`remove`)for(let e of t.nodes)u.delete(e[s])}}if(d)for(let[e,t]of d)t?u.set(e,t):u.delete(e);for(let t of e.changes)if(t.kind===`swap`)a.onSwap?.(t);else if(t.kind!==`clear`)for(let e of t.nodes)t.kind===`move`?a.onMove?.(e):t.kind===`remove`?a.onRemove?.(e,e[s]):a.onCreate?.(e)})},r))}var pi=(e,t,n)=>{let r=ar(`window `);return wr(F(n=>{let i=e();return Sr(r,n,{items:i},e=>{let r=new Map,a;if(n){let e=n.tail;for(let t=n.items.length;t--;){let i=n.items[t],o=r.get(i);o&&(a??=new Map).set(e,o),r.set(i,e),e=nr(n,e)}}br(e,i.map(e=>{let n=r.get(e);if(!n)return di(V(t,e));let i=a?.get(n);return i?r.set(e,i):r.delete(e),n}))})},n))},mi=(e,t)=>{let n=L(),r=n.root.memoKey,i=r.get(n.atom);return i===void 0&&r.set(n.atom,i={}),e in i?i[e]:i[e]=t()},hi=new WeakMap,gi=(e,t=()=>!1,n)=>{let r=L();if(r.atom===I)throw new A(`memo can be used only inside atoms or actions`);let i=n!==void 0;if(!n){n=e.toString();let t=hi.get(r);if(t?.pubs!==r.pubs&&(t={pubs:r.pubs,sources:{}},hi.set(r,t)),n in t.sources)throw new A(`multiple memo with the same "toString" representation is not possible`);t.sources[n]=!0}return mi(n,()=>{let a=!0;return F(n=>{let r=e(n),i=a||!t(r,n)?r:n;return a=!1,i},i?`${r.atom.name}._memo#${n}`:N(`${r.atom.name}._memo`))})()},_i=(e,t,n)=>{if(typeof e!=`number`||Number.isNaN(e))throw new A(`The "${t}" of the view "${n}" should be a number, received "${String(e)}".`);return e>0?Math.floor(e):0},vi=new WeakMap;function yi(e,t,n=N(`${e.name}.view`)){let r=Tr(e),i=F(i=>{let a=e(),o=t.offset(),s=t.limit(),c=_i(o,`offset`,n),l=_i(s,`limit`,n),u,d,f,p;if(r){let e=a;u=e.size,d=Math.min(c,u);let t=i&&vi.get(i),n=t?bn(t.list,e).shift:null,r=xn(e,d,n===null?null:t.node,n===null?0:t.offset+n);r&&(p={list:e,offset:d,node:r}),f=Sn(e,r,l)}else{let e=a;u=e.length,d=Math.min(c,u),f=e.slice(d,d+l)}let m={items:f,offset:d,size:u};return i&&cn(i.items,f)&&(m=i.offset===d&&i.size===u?i:{items:i.items,offset:d,size:u}),p&&vi.set(m,p),m},n),a=F(()=>i().items,`${n}.items`);return i.extend(()=>({items:a}))}var bi=Object.freeze([]),xi=Object.freeze([]),Si=(e,t)=>sn(t)?e.objects.get(t):e.primitives.get(t),Ci=(e,t,n)=>sn(t)?e.objects.set(t,n):e.primitives.set(t,n),wi=e=>typeof e==`number`&&e>=0&&e!==1/0,Ti=(e,t)=>Math.min(Math.max(0,e),t),Ei=(e,t)=>{let n=Math.floor(e/t);return(n+1)*t<=e?n+1:n*t>e?n-1:n},ea=(e,t)=>{let n=Math.max(0,e);return t<=0?0:n<t?n:Math.max(0,t-1)},ta=(e,t)=>e&&cn(e,t)?e:t,na=(e,t)=>{let{anchorIndex:n}=e,r=e.anchorItem??e.source[n];if(n<t.length&&t[n]===r)return n;let i=t.indexOf(r);return i>=0?i:Math.min(n,t.length-1)};function ra(e,t,n=N(`${e.name}.virtual`)){let{itemSize:r,overscan:i=1}=t,a=typeof r==`number`||ge(r),o=Tr(e),s=()=>{let e=ge(t.columns)?t.columns():t.columns??1;if(!Number.isSafeInteger(e)||e<1)throw new A(`The "columns" of the virtual "${n}" should be a positive integer.`);return e};typeof t.columns==`number`&&s();let c=()=>{let e=ge(r)?r():r;if(typeof e!=`number`||!(e>0&&e!==1/0))throw new A(`The "itemSize" of the virtual "${n}" should be a positive number, received "${String(e)}".`);return e};if(typeof r==`number`&&c(),typeof i!=`number`||!(i>=0))throw new A(`The "overscan" of the virtual "${n}" should be a non-negative number, received "${i}".`);let l=Math.floor(i),u=(e,t)=>{if(typeof e!=`number`||Number.isNaN(e))throw new A(`The "${t}" of the virtual "${n}" should be a number, received "${String(e)}".`);return e>0?e:0},d=(e,t,n)=>{let r=0;if(o){let i=e;for(let e=i.head,a=0;e;e=tr(i,e),a++){let i=t(e,a);if(n(e,a,r,i))return{index:a,start:r,size:i};r+=i}return null}let i=e;for(let e=0;e<i.length;e++){let a=t(i[e],e);if(n(i[e],e,r,a))return{index:e,start:r,size:a};r+=a}return null},f=P(t.viewportSize??0,`${n}.viewportSize`),p=()=>u(f(),`viewportSize`),h=t.stickToEnd??P(!1,`${n}.stickToEnd`),g=P({offset:0},`${n}._scrollRequest`),_=P(()=>({objects:new WeakMap,primitives:new Map,hasMeasured:!1,pending:new Map}),`${n}._measured`),v=F(t=>{let i=e(),u=_(),f=s();if(f>1&&(!a||u.hasMeasured))throw new A(`Multiple columns in the virtual "${n}" require a uniform itemSize.`);let m=a?c():void 0,v=p(),y=h(),b=g(),x=o?i:null,S=x?null:i,C=x?x.size:S.length,ee=!t||t.request!==b,w=t&&t.source!==i?t.turn:void 0,T=!1,te=(e,t)=>{if(m!==void 0)return m;let i=L().pubs.length,a=r(e);if(L().pubs.length>i&&(T=!0),!wi(a))throw new A(`The size of the item ${t} in the virtual "${n}" should be a non-negative finite number, received "${String(a)}".`);return a},E=(e,t)=>Si(u,e)??te(e,t),ne=e=>sn(e)&&cr(x,e),re=e=>(u.pending.clear(),{source:i,count:C,columns:f,uniformSize:m,isReactive:T,request:b,turn:ee?b.turn:t.source===i?t.turn:void 0,headNode:null,headIndex:0,windowCount:0,beforeSize:0,windowSize:0,scrollOffset:0,items:bi,windowSizes:xi,anchorItem:void 0,anchorIndex:-1,anchorOffset:0,...e,totalSize:Math.max(0,e.totalSize??0)});if(C===0)return re({});let D=t?.source===i,O=x&&t?t.source:null,ie=x&&O&&!D?bn(O,x):null,ae=!!ie?.appended,k=ie?.prepended??-1,oe=x&&O&&!D?gn(O.version,x):null,se=t?.scrollOffset??0,ce=!!t&&!y&&!ee&&!w&&t.anchorIndex>=0&&(se>0||t.columns>1&&t.anchorIndex>0||x!==null&&k>0),le=(e,t)=>w&&!ee?w===`next`?0:t:Ti(y?t:ee?b.offset:e,t);if(m!==void 0&&!u.hasMeasured){let e=Math.ceil(C/f),n=e*m,r=ee?b.index??-1:-1,i=se;if(ce&&t){let e=t.anchorIndex;D||(e=x?k>0?e+k:ae?e:ne(t.anchorItem)?d(x,()=>0,e=>e===t.anchorItem).index:Math.min(e,C-1):na(t,S)),r=e,i=Math.floor(e/f)*m+ea(t.anchorOffset,m)}let a=le(i,Math.max(0,n-v)),o=Math.min(e,Ei(a,m)),s=Math.min(n,a+v),c=Ei(s,m),u=Math.min(e,c+Number(c*m<s)),p=Math.max(0,o-l),h=Math.min(e,u+l),g=Math.min(C,p*f),_=Math.min(C,h*f)-g,y=v>0&&o<e;Math.floor(r/f)!==o&&(r=o*f);let w=null,T;if(x){let e=t?.headNode?D||ae?0:k>0?k:null:null;w=xn(x,g,e===null?null:t.headNode,e===null?0:t.headIndex+e),T=ta(t?.items,Sn(x,w,_))}return re({headNode:w,headIndex:g,windowCount:_,beforeSize:p*m,windowSize:(h-p)*m,totalSize:n,scrollOffset:a,...T&&{items:T,anchorItem:y?T[r-g]:void 0},anchorIndex:y?r:-1,anchorOffset:y?Math.max(0,a-o*m):0})}let ue=0,de=null,j=se,fe,pe,me=!!t&&t.count>0&&!t.isReactive&&t.uniformSize===m&&(x?D||ae||k>0&&!!t.headNode:D),he=!1;if(me){let e=t.totalSize,n=t.headIndex,r=t.beforeSize,i=t.anchorIndex,a,o=t.scrollOffset,s=!0,c=x&&!D&&u.pending.size?new Set:null;if(x&&!D){pe=new Map;for(let t of oe)if(t.kind===`insert`){for(let n of t.nodes){let t=E(n,0);if(T){s=!1;break}pe.set(n,t),e+=t,c?.add(n),k>0&&(r+=t,ce&&(o+=t))}if(!s)break}k>0&&(n+=k,ce&&(i+=k))}let l=(t,n,s,c)=>{e+=t,c&&(r+=t),ce&&(c||s>=0&&s<i?o+=t:s===i&&(a=n))};if(s)for(let[e,r]of u.pending){let i=Si(u,e);if(x){if(c?.has(e)||!ne(e))continue;let a=t.items.indexOf(e);if(a<0){s=!1;break}let o=r??t.uniformSize??t.windowSizes[a]??te(e,n+a);if(T){s=!1;break}i!==o&&l(i-o,i,n+a,!1)}else{let n=r;for(let r=0;r<C;r++){if(S[r]!==e)continue;let a=r-t.headIndex;if(n??=t.uniformSize??(a>=0&&a<t.windowSizes.length?t.windowSizes[a]:void 0)??te(e,r),T){s=!1;break}l(i-n,i,r,r<t.headIndex)}if(!s)break}}s&&(ue=e,a!==void 0&&(o+=ea(t.anchorOffset,a)-t.anchorOffset),j=o,(!x||t.headNode)&&(de={node:x?t.headNode:null,index:n,start:r}),he=!0)}if(!he){fe=[];let e=ce&&t&&x&&ne(t.anchorItem)?t.anchorItem:null,n=ce&&t?x?Math.min(t.anchorIndex,C-1):na(t,S):-1;d(i,(e,t)=>{let n=E(e,t);return fe.push(n),ue+=n,n},(r,i,a,o)=>(ce&&(e?r===e:i===n)&&(de={node:x?r:null,index:i,start:a},j=a+ea(t?.anchorOffset??0,o)),!1))}let ge=he?t.headIndex+(k>0?k:0):-1,_e=(e,n)=>{if(fe)return fe[n];let r=Si(u,e);if(r!==void 0)return r;let i=pe?.get(e);if(i!==void 0)return i;if(ge>=0){let e=n-ge;if(e>=0&&e<t.windowSizes.length)return t.windowSizes[e]}return te(e,n)},ve=le(ce?j:se,Math.max(0,ue-v)),ye=de?Math.abs(ve-de.start):1/0,be=ue-ve,[M,xe,Se]=ye<=ve&&ye<=be?[de.index,de.start,de.node]:ve<=be?[0,0,x?x.head:null]:[C,ue,null],Ce=(e,t)=>x?e:S[t],we=()=>{M--,x&&(Se=Se?nr(x,Se):x.tail),xe-=_e(Ce(Se,M),M)};for(;M>0&&xe>ve;)we();for(M===0&&(xe=0);M<C;){let e=_e(Ce(Se,M),M);if(xe+e>ve)break;xe+=e,M++,x&&(Se=tr(x,Se))}let[N,Te,Ee]=[M,xe,Se];for(let e=0;e<l&&M>0;e++)we();let[et,tt,nt]=[M,Se,M===0||xe<0?0:xe],rt=[],it=[],at=0,ot=nt,st=()=>{let e=Ce(Se,M),t=_e(e,M);rt.push(e),it.push(t),at+=t,ot+=t,x&&(Se=tr(x,Se)),M++};for(;M<N;)st();for(ot=Te;M<C&&ot<ve+v;)st();for(let e=0;e<l&&M<C;e++)st();let ct=v>0&&N<C;return re({headNode:x&&et<C?tt:null,headIndex:et,windowCount:rt.length,beforeSize:nt,windowSize:at,totalSize:et===0&&rt.length===C?at:ue,scrollOffset:ve,items:ta(t?.items,rt),windowSizes:it,anchorItem:ct?Ce(Ee,N):void 0,anchorIndex:ct?N:-1,anchorOffset:ct?Math.max(0,ve-Te):0})},`${n}._core`),y=F(e=>{let t=v();return t.items.length===t.windowCount?t.items:ta(e,t.source.slice(t.headIndex,t.headIndex+t.windowCount))},`${n}.items`),b=F(e=>{let t=v(),n=y();return e?.items===n&&e.offset===t.headIndex&&e.size===t.count?e:{items:n,offset:t.headIndex,size:t.count}},n),x=F(()=>v().totalSize,`${n}.totalSize`),S=F(()=>v().scrollOffset,`${n}.scrollOffset`),C=F(e=>{let t=v(),n=t.beforeSize,r=Math.max(0,t.totalSize-n-t.windowSize);return e?.before===n&&e.after===r?e:{before:n,after:r}},`${n}.padding`),ee=F(()=>Math.min(0,p()-v().windowSize),`${n}.stickyInset`),w=m(e=>{e=u(e,`offset`);let{paging:n}=t;if(!n)return g.set({offset:e}),S();let r=v(),i=p(),a=r.totalSize-i,o=e>r.scrollOffset?`next`:`prev`,s=o===`next`?e>=a-.5:e===0,c=!r.turn&&s&&a>0&&i>0&&r.scrollOffset!==Ti(e,a)&&!n[o].disabled();return g.set({offset:e,turn:c?o:r.turn}),c&&(v(),n[o]()),S()},`${n}.scrollTo`),T=m((e,t)=>{if(!wi(t))throw new A(`The measured size in the virtual "${n}" should be a non-negative finite number, received "${String(t)}".`);let r=_(),i=Si(r,e);if(!(i===void 0?a&&t===c():i===t)){if(s()>1)throw new A(`Multiple columns in the virtual "${n}" require a uniform itemSize.`);r.pending.has(e)||r.pending.set(e,i),Ci(r,e,t),_.set({...r,hasMeasured:!0})}},`${n}.measure`),te=(e,t,n)=>{let r=Math.max(0,t-p()),i=Ti(e,r);i<r&&h()&&h.set(!1),n===void 0?w(i):(g.set({offset:i,index:n}),S())},E=(e,t,n)=>{let i=_(),a=e.uniformSize!==void 0&&!i.hasMeasured,s=a?()=>e.uniformSize:t=>Si(i,t)??e.uniformSize??r(t);if(t<0){if(o){if(!sn(n)||!cr(e.source,n))return null;let r=e.items.length===e.windowCount?e.items.indexOf(n):-1;if(r<0){let r=d(e.source,s,e=>e===n);if(!r||e.columns===1)return r;t=r.index}else t=e.headIndex+r}else if((t=e.source.indexOf(n))<0)return null}if(a)return{index:t,start:Math.floor(t/e.columns)*e.uniformSize,size:e.uniformSize};let c=t-e.headIndex;if(e.items.length===e.windowCount&&c>=0&&c<e.windowCount){let n=e.beforeSize;for(let t=0;t<c;t++)n+=e.windowSizes[t]??s(e.items[t]);return{index:t,start:n,size:e.windowSizes[c]??s(e.items[c])}}return d(e.source,s,(e,n)=>n===t)},ne=(e,t,n)=>{if(!t)return;let{start:r,size:i}=t,a=r+i,o=p(),s=e.scrollOffset,c=n===`start`?r:n===`end`?a-o:n===`center`?(r+a-o)/2:r<s?r:a>s+o?Math.min(r,a-o):void 0;c!==void 0&&te(c,e.totalSize)},re=m((e,t=`start`)=>{let n=v();n.count&&ne(n,E(n,Math.min(n.count-1,Math.floor(u(e,`index`)))),t)},`${n}.scrollToIndex`),D=m((e,t=`start`)=>{let n=v();n.count&&ne(n,E(n,-1,e),t)},`${n}.scrollToItem`),O=()=>{let e=v();return e.anchorIndex<0?null:{item:e.anchorItem??e.source[e.anchorIndex],index:e.anchorIndex,offset:e.anchorOffset}},ie=m(e=>{let t=v();if(!t.count)return void w(0);let n=Math.min(Math.max(0,Math.floor(e.index)),t.count-1),r=E(t,-1,e.item)??E(t,n);te(r.start+ea(e.offset,r.size),t.totalSize,r.index)},`${n}.restoreAnchor`),ae=(e,{observeViewport:n=!0}={})=>{let r=e.style.overflowAnchor;e.style.overflowAnchor=`none`;let i=e.scrollTop,a=0,o=z(()=>{let t=e.clientHeight;t>0&&t!==f()&&f.set(t)}),s=z(()=>{let n=e.scrollTop;if(n===i)return;let r=e.scrollHeight-e.clientHeight;if(a&&i>r&&Math.abs(n-r)<1){i=n;return}let o=n>i;i=n;let s=i>=r-1;h()&&!s?h.set(!1):t.stickToEnd&&!h()&&s&&o&&h.set(!0),i!==S()&&w(i)}),c=z(()=>{a=0;let t=S();Math.abs(t-i)<1||(e.scrollTop=t,i=e.scrollTop)}),l=n?new ResizeObserver(o):null;l&&(o(),l.observe(e)),e.addEventListener(`scroll`,s,{passive:!0});let u,d=v.subscribe(n=>{let{uniformSize:r,columns:o,scrollOffset:l}=n,d=u;u=n;let f=d&&(r!==d.uniformSize||o!==d.columns),p=t.paging&&n.source!==d?.source;if(f||p||l!==d?.scrollOffset){if(Math.abs(l-i)<1)a&&=(cancelAnimationFrame(a),0);else if(a&&cancelAnimationFrame(a),a=requestAnimationFrame(c),f){let t=a;queueMicrotask(z(()=>{if(a!==t)return;let n=e.scrollTop,c=e.scrollHeight-e.clientHeight;if(n!==i&&!(i>c&&Math.abs(n-c)<1)){let e=d.uniformSize;if(!e||!r||h())return s();let t=Ei(n,e),i=t*d.columns,a=ea(n-t*e,r);te(Math.floor(i/o)*r+a,v().totalSize,i)}e.scrollTop=S(),i=e.scrollTop}))}}});return()=>{a&&cancelAnimationFrame(a),a=0,d(),l?.disconnect(),e.removeEventListener(`scroll`,s),e.style.overflowAnchor=r}};return b.extend(()=>({items:y,scrollOffset:S,scrollTo:w,viewportSize:f,stickToEnd:h,totalSize:x,padding:C,stickyInset:ee,measure:T,scrollToIndex:re,scrollToItem:D,captureAnchor:O,restoreAnchor:ie,bindScroller:ae}))}var ia=(e,t)=>{if(!e.__reatom.reactive)throw new A(`atom expected`);let n=L();g(n.atom.__reatom.linking,`invalid context`,A);let r=(ht(n)?.pubs??[null])[n.pubs.length];e();let i=ut(e);i.atom===r?.atom?Object.is(i.state,r.state)||V(t,i.state,r.state,!1):V(t,i.state,void 0,!0)},aa=e=>{if(e.__reatom.reactive)throw new A(`action expected`);let t=L(),n=(t.atom.__reatom.linking?ht(t)?.pubs??[null]:[null])[t.pubs.length],r=Ce(e,t);return r.atom===n?.atom?Object.is(r.state,n.state)?[]:r.state.slice(n.state.length):r.state},oa=(e,t)=>{if(!t){let n=L();t=N(n.atom===I?`effect`:`${n.atom.name}.effect`,e.name)}let n=F(()=>{if(gi(()=>void aa(n.subscribe)),ut(n.subscribe)?.[`var#abort`]?.signal.aborted)return;let t=e();return t instanceof Promise&&t.catch(e=>{if(!D(e)&&!(e instanceof Promise))throw e}),t},t).extend(ei(),si());return n.extend(e=>({unsubscribe:e.subscribe()}))},sa=e=>t=>{let n=P(()=>typeof e==`function`?e(R(()=>void t(),I())):e,`${t.name}._producer`);return t.extend(ft(()=>function(e,...t){let r=L(),{state:i}=r,a=i,o=!ut(n),s=n();return o&&`initState`in s&&(i=a=r.state=s.initState),s.getState?(i=s.getState(),Object.is(a,i)?i=e(...t):(i=e(()=>i),L().pubs[0]=ut(n),(t.length>0||j[j.length-2].atom.__reatom.linking)&&(i=e(...t)))):i=e(...t),s.next&&!Object.is(a,i)&&u(()=>s.next(i),`effect`),i},`read`),ai(()=>n().subscribe?.(R(e=>{t.set(e)},I()))))};function ca(e,t=N(`reatomObservable`)){return P(void 0,t).extend(sa(e))}var la=l(`takeOrdinal`,()=>({n:0}));function ua(e,t,n){let r=typeof t==`function`?t:(n=t,null);n=`${L().atom.name||`root`}.take${n?`.${n}`:`#${++la.n}`}`;let i=ge(e)?e:F(e,`${n}.selector`),a=R(m((e,t)=>t,n)),o,s=null,c=new Promise((e,t)=>{a(`start`,i.name),o=F(async()=>{let n=o===void 0;try{let t;if(i.__reatom.reactive)t=i();else{let[e]=aa(i);e&&(t=e.payload)}if(n&&!r)return;t instanceof Promise&&(t=await t),r&&(t=r(t)),n&&(s={kind:`fulfilled`,value:t},a(`resolve`,t)),e(t)}catch(e){e instanceof Promise?e.catch(_):D(e)||(n&&(s={kind:`rejected`,value:e},a(`reject`,e)),n&&r)||t(e)}},`${n}.computed`).extend(si()).subscribe()});if(c.then(e=>{o?.(),s||a(`resolve`,e)}).catch(e=>{o?.(),D(e)?(c.catch(_),a(`abort`,e)):s||a(`reject`,e)}),s){if(s.kind===`fulfilled`)return s.value;if(s.kind===`rejected`)throw s.value}return c}var da=e=>e instanceof Error?e:Error(String(e)),fa={isPending:!1,isFulfilled:!1,isRejected:!1,isSettled:!1,isFirstPending:!1,isEverPending:!1,isEverSettled:!1,isSWR:!1,data:void 0,error:void 0},pa=()=>e=>{let t=e,n=()=>t.data?.(),r=()=>t.error?.(),i=e=>r()??(e!=null&&!D(e)&&!(e instanceof Promise)?da(e):void 0),a=()=>mi(`meta`,()=>({lastSettledStatus:null,uniqueKey:{}})),o=P(()=>e.data?{...fa,data:n()}:fa,`${e.name}.status`).extend(e=>({reset:m(()=>e.set(()=>{let e=a();return e.lastSettledStatus=null,e.uniqueKey={},{...fa,data:n()}}),`${e.name}.reset`)}),ii(s=>{let c=a(),{uniqueKey:l}=c,u=(f(e)?aa(e).map(e=>e.payload):[e()]).filter(e=>e instanceof Promise),d=ut(e),p=d&&nn.first(d),m=!!p?.isSWR;return(p?.isSWR&&p.promise?[p.promise]:p?[]:u).forEach(e=>{m||(s={isPending:!0,isFulfilled:!1,isRejected:!1,isSettled:!1,isFirstPending:!s.isEverPending,isEverPending:!0,isEverSettled:s.isEverSettled,isSWR:!1,data:n(),error:r()}),e.then(R(()=>{l===a().uniqueKey&&(c.lastSettledStatus=`fulfilled`,o.set(()=>{let e=(t.pending?.()??0)>0;return{isPending:e,isFulfilled:!e,isRejected:!1,isSettled:!e,isFirstPending:!1,isEverPending:!0,isEverSettled:!0,isSWR:!1,data:n(),error:void 0}}))}),R(e=>{if(l!==a().uniqueKey)return;let s=(t.pending?.()??0)>0,u=D(e),{lastSettledStatus:d}=c;u||(c.lastSettledStatus=`rejected`),o.set(t=>{let a=n();return u?t.isEverSettled&&!s?{isPending:s,isFulfilled:d===`fulfilled`,isRejected:d===`rejected`,isSettled:!0,isFirstPending:!1,isEverPending:!0,isEverSettled:!0,isSWR:!1,data:a,error:r()}:{isPending:s,isFulfilled:!1,isRejected:!1,isSettled:!1,isFirstPending:!1,isEverPending:!0,isEverSettled:t.isEverSettled,isSWR:!1,data:a,error:r()}:{isPending:s,isFulfilled:!1,isRejected:!s,isSettled:!s,isFirstPending:!1,isEverPending:!0,isEverSettled:!0,isSWR:!1,data:a,error:i(e)}})}))}),m?{...s,isSWR:!0,data:n(),error:r()}:{...s,isSWR:!1,data:n(),error:r()}}),ui());return e.extend(ft(()=>function(e,...t){let{state:n}=L(),r=e(...t);return Object.is(n,r)||u(o,`compute`),r})),{status:o}},ma=l(`withAsync_defaultStatus`,()=>F(()=>{throw new A(`status is turned off by default, you need to activate it explicitly in options`)},`defaultStatus`).extend(e=>({reset:m(()=>e(),`${e.name}.reset`)}))),ha=e=>t=>{if(`cacheAtom`in t)throw new A(`can not attach withAsync after withCache, you need to reorder them`);let{parseError:n=e=>e instanceof Error?e:Error(String(e)),emptyError:r,resetError:i=`onCall`,status:a=!1,cacheParams:o=!1}=e??{},s=m((e,t)=>(i===`onFulfill`&&d.set(r),l({payload:e,params:t})),`${t.name}.onFulfill`),c=m((e,t)=>(D(e)||d.set(e=n(e)),l({error:e,params:t})),`${t.name}.onReject`),l=m(e=>(u.set(e=>e-1),e),`${t.name}._onSettle`),u=lt({computed(e=0){if(t.__reatom.reactive)ia(t,()=>{let n=ut(t);n&&nn.first(n)||e++});else{let n=aa(t),r=ut(t),i=r&&nn.first(r);n.length!==0&&!i&&(e+=n.length)}return e}},`${t.name}._pending`),d=lt({initState:r,computed:t.__reatom.reactive?e=>(t(),e):void 0},`${t.name}._error`),f=F(()=>u()===0,`${t.name}.ready`),p=P(()=>{if(!o)throw new A(`You should enable params caching in the options to use retry.`);return null},`${t.name}._params`),h=m(()=>{if(t.__reatom.reactive)return xt(t),t();{let e=p();if(!e)throw new A(`Nothing to retry, params is empty`);return t(...e)}},`${t.name}.retry`),g=new WeakSet,_=(e,...n)=>{o&&p.set(n);let a=e(...n),f=a,m=L();if(t.__reatom.reactive)for(let e of m.pubs)e!==null&&e.atom!==I&&n.push(e.state);else f=a.at(-1)?.payload;if(!(f instanceof Promise))throw new A(`promise expected`);let h=nn.first(),_=h!==void 0,v=h?.isSWR?h.promise:_?void 0:f,y=v!==void 0&&!g.has(v);return _&&g.add(f),h?.payload&&(u.set(e=>e+1),s(h.payload.value,n)),y&&(g.add(v),v.then(R(e=>{h&&u.set(e=>e+1),B.spawn(s,e,n)},m),R(e=>{h&&u.set(e=>e+1),D(e)?B.spawn(l,{error:e,params:n}):B.spawn(c,e,n)},m))),!_&&y&&!u.__reatom.processing&&St(u),t.__reatom.reactive||(a.at(-1).payload=f),!_&&y&&i===`onCall`&&d.set(r),a};return t.extend(ft(()=>_,t.__reatom.reactive?`invalidation`:`read`),()=>({ready:f,onFulfill:s,onReject:c,onSettle:l,pending:u,error:d,params:p,retry:h}),a?pa():()=>({status:ma}))};function ga(e={}){let{initState:t,mapPayload:n=v,...r}=e;return e=>{let i=lt({initState:typeof t==`function`?()=>t:t,computed(t){return e.__reatom.reactive&&e().catch(_),aa(o.onFulfill).forEach(({payload:{payload:e,params:r}})=>{t=n(e,r,t)}),t}},`${e.name}.data`).extend(h(e=>({reset:()=>e.set(()=>t)}))),a=m(()=>{xt(e),i.reset()},`${e.name}.reset`),o=e.extend(()=>({data:i,reset:a}),ei(),ha(r));return o.onFulfill.extend(ni(()=>i())),e}}var _a=(e=!1,t=N(`booleanAtom`))=>P(e,t).extend(h(t=>({toggle:()=>t.set(e=>!e),setTrue:()=>t.set(!0),setFalse:()=>t.set(!1),reset:()=>t.set(e)}))),va=(e,t={})=>{let{name:n=N(`enumAtom`),format:r=`camelCase`,initState:i=e[0]}=typeof t==`string`?{name:t}:t;if(!i)throw new A(`enum "${n}" must have at least one variant`);return P(i,n).extend(ft(t=>(n,...r)=>{let i=n(...r);if(!e.includes(i))throw new A(`invalid enum value "${i}" for "${t.name}" enum`);return i})).extend(h(e=>({reset:()=>e.set(i)})),h(t=>e.reduce((e,n)=>{let i=n.replace(/^./,e=>`set`+(r===`camelCase`?e.toUpperCase():`_${e}`));return e[i]=()=>t.set(n),e},{})),()=>({enum:Object.fromEntries(e.map(e=>[e,e]))}))},ya=(e=0,t=N(`numberAtom`))=>P(e,t).extend(h(t=>({increment:(e=1)=>t.set(t=>t+e),decrement:(e=1)=>t.set(t=>t-e),random:(e,n)=>t.set(T(e,n)),reset:()=>t.set(e)}))),ba=e=>e instanceof Set?e:new Set(e),xa=(e=new Set,t=N(`setAtom`))=>{let n=ba(e);return P(n,t).extend(pt(e=>typeof e==`function`?e:ba(e))).extend(h(e=>({add:t=>e.set(e=>e.has(t)?e:new Set(e).add(t)),delete:t=>e.set(e=>{if(!e.has(t))return e;let n=new Set(e);return n.delete(t),n}),toggle:t=>e.set(e=>{if(!e.has(t))return new Set(e).add(t);let n=new Set(e);return n.delete(t),n}),clear:()=>e.set(e=>e.size===0?e:new Set),reset:()=>e.set(n)}))).extend(e=>({size:F(()=>e().size,`${e.name}.size`)})).extend(Ct(e=>{if(!Array.isArray(e))throw new A(`Set snapshot should be an array.`);return new Set(e)})).extend(wt(e=>[...e]))},Sa=e=>Number.isFinite(e)&&e>=0,Ca=e=>{if(!Number.isFinite(e)||e<=0)throw new A(`interval must be a positive finite number`)},wa=(e={})=>{let{name:t=N(`timerAtom`),interval:n=1e3,resetProgress:r=!0}=typeof e==`string`?{name:e}:e,i=ya(n,`${t}.interval`),a=_a(!1,`${t}._paused`),o=P(0,`${t}._target`),s=P(0,`${t}._duration`),c=P(0,`${t}._pauseFrom`),l=P(null,`${t}._progressSnap`),u=P(null,`${t}._activeRun`),d=P(Date.now(),t),f=F(()=>a(),`${t}.paused`);a.extend(ti(e=>{if(e){c.set(Date.now());return}let t=c();t&&(o.set(e=>e>0?e+(Date.now()-t):0),c.set(0))}));let p=F(()=>{let e=o();if(e<=0)return 0;let t=c();return Math.max(0,Math.round(e-(t||d())))},`${t}.remains`),h=F(()=>{let e=l();if(e!==null)return e;let t=s();if(t<=0)return 0;let n=Math.min(1,Math.max(0,1-p()/t));return Math.round(n*100)/100},`${t}.progress`),g=F(()=>p()<=0?`idle`:f()?`paused`:`running`,`${t}.status`),_=F(()=>g()!==`idle`,`${t}.isCounting`),v=F(()=>g()===`running`,`${t}.isRunning`),b=F(()=>g()===`paused`,`${t}.isPaused`),x=e=>{let t=e===`stop`;l.set(t&&!r?h():null),t&&r&&s.set(0),o.set(0),c.set(0),a.setFalse()},S=m(async()=>{for(;;){if(a()){await z(ua(a));continue}let e=o()-Date.now();if(e<=0)break;let t=i();Ca(t);let n=e<t?e:e%t||t;await z(y(Math.min(ae,n))),d.set(Date.now())}return d.set(Date.now()),u.set(null),x(`complete`),`complete`},`${t}._run`).extend(ei()),C=m(async(e,t=0)=>{if(!Sa(e)||!Sa(t))throw new A(`duration and passed time must be non-negative finite numbers`);let n=i();if(Ca(n),e<n)throw new A(`delay less than interval`);if(e<t)throw new A(`passed more than delay`);let r={settleReason:null},f=u();f&&(f.settleReason=`replaced`),u.set(r);let p=Date.now();l.set(null),d.set(p),s.set(e),o.set(p+e-t),c.set(0),a.setFalse();try{return await z(S())}catch(e){if(r.settleReason)return r.settleReason;throw u()===r&&(u.set(null),x(`stop`)),e}},`${t}.start`),ee=m(()=>{let e=u();e&&(e.settleReason=`stopped`,u.set(null),S.abort(`stopped`)),x(`stop`)},`${t}.stop`),w=m(()=>{p()>0&&a.setTrue()},`${t}.pause`),T=m(()=>{p()>0&&a.setFalse()},`${t}.resume`),te=m(()=>{p()>0&&a.toggle()},`${t}.toggle`);return d.extend(()=>({remains:p,progress:h,interval:i,paused:f,status:g,isCounting:_,isRunning:v,isPaused:b,start:C,stop:ee,pause:w,resume:T,toggle:te}))},Ta=e=>typeof e==`object`&&!!e&&`id`in e&&`timestamp`in e&&`version`in e&&`to`in e;function Ea(e,t){if(!Ta(e))throw new A(`Wrong persist record in ${t??`storage`}`)}var eo=e=>{let t=P(()=>{let t=new Map,n=t=>{console.warn(`Error in storage ${e.name}`),console.log(t)};return{name:e.name,cache:t,get(r){try{let i=t.get(r.key);if(i!==void 0){if(i===null)return null;if(i.to>Date.now())return i;t.delete(r.key)}let a=e.get({...r,cache:t});if(a instanceof Promise)return a.then(R(e=>{let n=e&&e.to>=Date.now()?e:null;return t.has(r.key)||t.set(r.key,n),n})).catch(e=>(n(e),t.has(r.key)||t.set(r.key,null),null));let o=a;return!o||o.to<Date.now()?null:(t.set(r.key,o),o)}catch(e){return n(e),null}},set(r,i){try{t.set(r.key,i);let a=e.set({...r,cache:t},i);return a instanceof Promise?a.catch(n):a}catch(e){n(e)}},clear(r){try{t.delete(r.key);let i=e.clear?.({...r,cache:t});return i instanceof Promise?i.catch(n):i}catch(e){n(e)}},subscribe:e.subscribe&&function(n,r){try{return e.subscribe({...n,cache:t},R(e=>{if(e===null){t.delete(n.key),r(e);return}let i=t.get(n.key);i&&i.timestamp>e.timestamp||(t.set(n.key,e),r(e))},L().root.frame))}catch(t){return console.warn(`Error in storage ${e.name}`),console.log(t),_}}}},`storageAtom#${e.name}`);return Object.assign(function(n){return r=>{if(!r.__reatom.reactive)throw new A(`withPersist can only be used with atoms`);let{fromSnapshot:i=r.fromJSON??(e=>e),migration:a,subscribe:o=!!e.subscribe,time:s=2**53-1,toSnapshot:c=()=>r.toJSON(),version:l=0,schema:u,...d}=typeof n==`string`?{key:n}:n,{key:f}=d;if(!f)throw Error(`missed key`);let p=d;p={...p,version:l};let m=()=>st(r,e=>e),h=(e=null,t)=>{if(!e||Date.now()>e.to)return t;if(l!==e.version){if(a===void 0)return t;t=a(e,l)}else t=i(e.data);if(u){let e=u[`~standard`].validate(t);if(e instanceof Promise)throw new A(`Async validation is not supported`);if(e.issues)throw TypeError(`Invalid state: ${JSON.stringify(e.issues,null,2)}`);t=e.value}return t},g=e=>{let t=Date.now();return{data:c(e),id:T(),timestamp:t,to:Math.min(t+s,2**53-1),version:l}};if(o){function e(e,...n){let r=L(),i=t(),a=mi(`persist#${i.name}`,()=>({persistRecord:null,initState:r.state})),o=i.get(p);if(a.persistRecord!==o){let e=a.persistRecord;a.persistRecord=o,o instanceof Promise?o.then(R(m,r.root.frame)):o?r.state=h(o,r.state):e!=null&&!(e instanceof Promise)&&(r.state=a.initState)}let{state:s}=r,c=e(...n);return Object.is(s,c)||i.set(p,g(c)),c}r.extend(ft(()=>e))}else r.extend(ci(function(e){let n=t().get(p);return n instanceof Promise?(n.then(R(()=>{let n=t().get(p);n&&!(n instanceof Promise)&&Object.is(V(r),e)&&st(r,e=>h(n,e))}),_),e):h(n,e)}),ft(()=>function(e,...n){let{state:r}=L(),i=e(...n);return Object.is(r,i)||t().set(p,g(i)),i}));return o&&r.extend(ai(()=>t().subscribe?.(p,m))),r}},{storageAtom:t})},to=({name:e,mutable:t=!0,snapshot:n={},subscribe:r=!0})=>{let i=Date.now(),a=2**53-1,o=Object.entries(n).reduce((e,[t,n])=>(e[t]={data:n,id:0,timestamp:i,to:a,version:0},e),{}),s=P(()=>({...o}),`${e}._snapshotAtom`).extend(pt(e=>{let t=L().state;typeof e==`function`&&(e=e(t));for(let n in e){let r=e[n];r!==t[n]&&c().get(n)?.forEach(e=>e(r))}return{...e}})),c=P(()=>new Map,`${e}._listenersAtom`);return{name:e,cache:new Map,get:e=>s()[e.key]??null,set:(e,n)=>{t?(s()[e.key]=n,c().get(e.key)?.forEach(e=>e(n))):s.set(t=>({...t,[e.key]:n}))},subscribe:r?function(e,t){let n=c();return n.set(e.key,(n.get(e.key)??new Set).add(t)),()=>{let r=n.get(e.key);r&&(r.delete(t),r.size===0&&n.delete(e.key))}}:void 0,snapshotAtom:s}},no=(()=>{try{return globalThis.BroadcastChannel?(new globalThis.BroadcastChannel(``).close(),!0):!1}catch{return!1}})(),ro=e=>{if(typeof e!=`function`)return()=>e;let t;return()=>t??=e()},io=l(`persistIndexedDbLazy`,()=>({promise:null,module:null})),ao=()=>(io.promise||=o(()=>import(`./dist-BHfqpwqX.js`).then(e=>io.module=e,()=>(console.warn(`idb-keyval not available - using memory storage fallback`),io.module=null)),[],import.meta.url),io.promise),oo=(()=>{try{return!!globalThis.indexedDB&&no}catch{return!1}})()?((e,t)=>{let n=ro(t),r=e=>n().postMessage(e),i,a=async()=>{let t=await ao();return t?i??=t.createStore(e,`atoms`):null};return eo({name:`withIndexedDb`,get(){return null},async set({key:e},t){try{let n=await ao(),i=await a();n&&i&&(await n.set(e,t,i),r({key:e,rec:t,_type:`push`}))}catch(e){console.warn(`Failed to write to IndexedDB:`,e)}},async clear({key:e}){try{let t=await ao(),n=await a();t&&n&&(await t.del(e,n),r({key:e,rec:null,_type:`push`}))}catch(e){console.warn(`Failed to clear from IndexedDB:`,e)}},subscribe({key:e},t){let i=n=>{if(n.data.key===e)try{n.data._type===`pull`?(async()=>{try{let t=await ao(),n=await a();if(t&&n){let i=await t.get(e,n);i&&r({_type:`push`,key:e,rec:i})}}catch{}})():n.data._type===`push`&&t(n.data.rec)}catch(e){console.warn(`Failed to handle IndexedDB broadcast message:`,e)}};return n().addEventListener(`message`,i),(async()=>{try{let n=await ao(),r=await a();if(n&&r){let i=await n.get(e,r);i&&t(i)}}catch(e){console.warn(`Failed to load from IndexedDB:`,e)}})(),()=>n().removeEventListener(`message`,i)}})})(`reatom_default`,()=>new globalThis.BroadcastChannel(`reatom_withIndexedDb_default`)):eo(to({name:`withIndexedDb`})),H=(()=>{try{return!!globalThis.localStorage}catch{return!1}})()?((e,t)=>eo({name:e,get({key:e}){let n=t.getItem(e);if(n){let r=JSON.parse(n);return r.to<Date.now()?(t.removeItem(e),null):r}return null},set({key:e},n){t.setItem(e,JSON.stringify(n))},clear({key:e}){t.removeItem(e)},subscribe({key:n},r){let i=i=>{if(i.key===n&&(i.storageArea==null||i.storageArea===t)){if(i.newValue===null)r(null);else try{let t=JSON.parse(i.newValue);Ea(t,e),r(t)}catch{}}};return globalThis.addEventListener?.(`storage`,i,!1),()=>globalThis.removeEventListener?.(`storage`,i,!1)}}))(`withLocalStorage`,globalThis.localStorage):eo(to({name:`withLocalStorage`})),so=(e,t,n,r)=>{if(!n)return new Promise(n=>{let i=so(e,t,e=>{i(),n(e)},r)});if(r?.signal?.aborted)return _;let i=L(),a=i.atom===I?``:`${i.atom.name}.`;a+=`_onEvent.${Object.getPrototypeOf(e).constructor.name}.${t}`;let{listenerController:o,unsubscribe:s}=B.subscribe();r?.signal?.addEventListener(`abort`,s,o);let c=z(m(e=>(r?.once&&s(),n(e)),a));return e.addEventListener(t,c,{...r,signal:o.signal}),s},co=`http://localhost/`,U=P(null,`urlAtom`).extend(ft(()=>(e,...t)=>e(...t)??U.init()),li(()=>{for(let[,e]of Object.entries(U.routes))e.loader()},`effect`),pt((e,t=!1)=>{let n=L().state,r=typeof e==`function`?e(n??U.init()):e;return r.href===n?.href?n:(n!==r&&(u(()=>{for(let[,e]of Object.entries(U.routes))e.loader()},`compute`),j[j.length-2]?.atom!==U.syncFromSource&&U.sync()(r,t)),r)}),()=>({catchLinks:P(!0,`urlAtom.catchLinks`),init:m(()=>typeof window>`u`?(console.warn(`window is undefined, you should setup urlAtom manually.`),new URL(co)):(so(window,`popstate`,()=>U.syncFromSource(new URL(window.location.href),!0)),so(window.document.body,`click`,e=>{if(!U.catchLinks())return;let t=e.target instanceof Element?e.target.closest(`a`):null;if(t&&e.button===0&&t.target!==`_blank`&&t.origin===window.location.origin&&t.rel!==`external`&&t.rel!==`nofollow`&&!t.download&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();let n=window.location.hash,{hash:r,href:i}=U.syncFromSource(new URL(t.href));history.pushState({},``,i),n!==r&&u(()=>{window.dispatchEvent(new HashChangeEvent(`hashchange`))},`effect`)}}),new URL(window.location.href)),`urlAtom.init`).extend(ei()),sync:P(()=>(e,t)=>{setTimeout(()=>{t?history.replaceState({},``,e.href):history.pushState({},``,e.href)},0)},`urlAtom.sync`),pattern:`/`,routes:{}})).extend(h(e=>({go(t,n){return e.set(e=>new URL(t,e),n)},syncFromSource(e,t){return U.set(e,t)}}))),lo=e=>(b(e)||x(e))&&`decode`in e&&`encode`in e,uo=e=>typeof e==`function`&&!x(e),fo=(e,t,n)=>{let r=e[`~standard`].validate(t);if(function(e){if(e instanceof Promise)throw Error(`Async search validation is not supported`)}(r),r.issues)throw Error(`Invalid ${n}: ${JSON.stringify(r.issues,null,2)}`);return r.value},po=(e,t,n)=>uo(e)?e(t):fo(e,t,n),mo=e=>{let t=+!!e.startsWith(`:`),n=e.endsWith(`?`)?-1:void 0;return t||n?e.slice(t,n):e},ho=e=>e?`cachedParams`in e&&e.cachedParams?e.cachedParams:e===U?null:ho(e.parent):null,go=(e,t,n)=>{e&&e!==U&&(`cachedParams`in e&&e.cachedParams&&e.cachedParams!==n&&e.cachedParams.set(t),`parent`in e&&e.parent&&go(e.parent,t,n))},_o=(e,t)=>t===``||t===`/`||e===t||e.startsWith(`${t}/`),vo=(e=>{let t=e,n;return r=>t!==e&&t===r?n:(t=r,n=e(r))})(e=>e.split(`/`).filter(Boolean)),yo=e=>vo(e).map((e,t,n)=>{let r=e.startsWith(`:`);return{name:mo(e),param:r,optional:r&&e.endsWith(`?`)&&t===n.length-1}}),bo=e=>new Set(e.filter(e=>e.param).map(e=>e.name)),xo=(e,t,n)=>{let r=vo(t),i=e.at(-1)?.optional===!0;if(r.length<e.length-+!!i)return null;let a={};for(let t=0;t<e.length;t++){let n=e[t],i=r[t];if(!(i===void 0&&n.optional)){if(i===void 0)return null;if(n.param)try{a[n.name]=decodeURIComponent(i)}catch{return null}else if(n.name!==i)return null}}return{exact:n&&e.length===0?!0:r.length===e.length||i&&r.length===e.length-1,params:a}},So=(e,t,n)=>{let r=``;for(let{name:i,optional:a,param:o}of e){if(!o){r+=`/${i}`;continue}let e=t[i];if(e!=null)r+=`/${encodeURIComponent(String(e))}`;else if(!a)throw Error(`Missing param "${i}" for route ${n}`)}return r},Co=(e,t)=>Object.fromEntries([...t].filter(t=>t in e).map(t=>[t,e[t]])),wo=e=>function(t,n){let r=typeof t==`string`?{path:t}:t,{path:i=``,params:a,search:o,loader:s=v,render:c,layout:l,exactRender:u}=r,d=lo(a),f=uo(a),p=lo(o),h=l??u===!1;if(i.startsWith(`/`))throw Error(`Subpath should not start with "/", it included automatically`);let g=!(`path`in r),y=e.pattern;for(let e of[`/`,`?`])y.endsWith(e)&&(y=y.slice(0,-1));let b=`${y}/${i}`;n=n?N(n):N(h?`route.layout`:`route`)+b;let S=yo(b),ee=yo(i),w=bo(S),T=bo(ee),te=ho(e),E=f?P(null,`${n}._cachedParams`):te,ne=e=>{if(!a)return e;if(lo(a)&&!x(a))throw Error(`Invalid params for route ${b}`);let t=po(a,e,`params`);if(t===null){if(E)return{};throw Error(`Invalid params for route ${b}`)}return t},re=e=>{if(!a)return e;if(!d)return ne(e);try{return a.encode(Co(e,T))}catch(t){if(!x(a))throw t;return ne(e)}},D=e=>ee.length===0?``:So(ee,re(e??{}),b),O=t=>{let n=D(t);if(e===U)return n||`/`;let r=e.pathnameBuilder(t);return n===``?r:r===`/`?n:`${r.replace(/\/$/,``)}${n}`},ie=e=>{if(!o)return null;if(!p)return fo(o,e,`search`),e;try{return o.encode(e)}catch(t){if(!x(o))throw t;return fo(o,e,`search`),e}},ae=(e,t)=>{if(!t)return e;let n=new URLSearchParams;for(let[e,r]of Object.entries(t))w.has(e)||r==null||n.set(e,String(r));let r=n.toString();return r?`${e}?${r}`:e},k=(e={})=>{let t=e??{};return ae(O(t),ie(t))},oe=(e,t)=>{let n=new URL(t,e),r=g;return r&&_o(e.pathname,n.pathname)&&(n.pathname=e.pathname),r&&!o&&n.pathname===e.pathname&&n.search===``&&(n.search=e.search),n},se=F(async()=>{let t=de();if(!t){let e=B.first();throw e.abort(`unmatch`),e.signal.reason}let n=s(t);return`loader`in e&&(n instanceof Promise&&n.catch(_),await z(e.loader())),await n},`${n}.loader`).extend(ga({status:!0})),ce=F(t=>{if(`match`in e&&!e.match())return null;let n=U(),r=xo(S,n.pathname,g);if(!r)return null;let i=r.params,s=e!==U&&`match`in e?e():null;s&&(i={...s,...i});let c=f?E?.()??null:null,l,u;c&&(i={...c,...i});try{if(!a)l=i;else if(f){let e=po(a,i,`params`);if(e===null)return null;l=e}else{let e=Co(i,T),t=d?a.decode(e):po(a,e,`params`);if(t===null)return null;l={...i,...t}}if(o){let e=Object.fromEntries(n.searchParams);u=p?o.decode(e):fo(o,e,`search`)}}catch{return null}if(u){let e={...l};for(let t in u){if(t in e&&!(c&&t in c))throw new A(`Params collision for "${t}" in route ${b}`);e[t]=u[t]}l=e}let m=t?.params&&C(t.params,l)?t.params:l;return t?.exact===r.exact&&t.params===m?t:{exact:r.exact,params:m}},`${n}._match`),le=F(()=>de()!==null&&(ce()?.exact??!1),`${n}.exact`),ue=m((t,n=!1)=>{let r=k(t);return U.set(n=>(E?.set(t),E!==te&&go(e,t,E),oe(n,r)),n)},`${n}.go`).extend(t=>({relative:m((n,r=!1)=>{if(e===U)return t(n,r);let i=e;if(!i.match()||i()===null)throw new A(`Cannot navigate relative: parent route is not matched`);let a={...i()},o={...n??{}};for(let e of Object.keys(a))Object.prototype.hasOwnProperty.call(o,e)&&delete o[e];return t({...a,...o},r)},`${t.name}.relative`)})),de=F(e=>{let t=ce();return t?C(e,t.params)?e:t.params:null},n).extend(t=>{let r=wo(t),i={},a=F(()=>de()!==null,`${n}.match`),o=F(()=>{let e=[];for(let t in i){let n=i[t],r=n.render();r==null?!n.layout&&n.match()&&e.push(...n.outlet()):e.push(r)}return e},`${n}._outlet`),s=F(()=>c?(h?a():le())?c(de):null:(a(),null),`${n}._render`);return{go:ue,loader:se,exact:le,layout:h,exactRender:!h,match:a,pattern:b,path:k,routes:i,outlet:o,render:s,parent:e,pathnameBuilder:O,cachedParams:E??(`cachedParams`in e?e.cachedParams:void 0),reatomRoute:r}});return e.routes[n]=U.routes[n]=de,E&&E!==te&&de.extend(ft(()=>(e,...t)=>{let n;try{return n=e(...t)}catch(e){throw n=null,e}finally{n===null&&E()!==null&&E.set(null)}})),de},To=wo(U),Eo=P(()=>{let e=I();u(async()=>{for(;;)await new Promise(e=>requestAnimationFrame(e)),e.run(()=>{Eo.set(e=>{let t=performance.now();return{timestamp:t,delta:t-e.timestamp}})})},`effect`);let t=performance.now();return{timestamp:t,delta:t}},`_rAF`),es=(e,t=N(`mediaQuery#${e}`))=>{let n=P(()=>globalThis.matchMedia?.(e),`${t}._mediaQueryList`);return ca(()=>({getState:()=>n().matches,subscribe:e=>{let t=n(),r=so(t,`change`,()=>e(t.matches));return e(t.matches),r}}),t).extend(()=>({query:e,mediaQueryList:n}))},ts=new Set([`height`,`high`,`low`,`optimum`,`results`,`size`,`span`,`start`,`width`,`form`,`list`,`download`,`href`,`role`]),ns=new Set(`allowfullscreen.allowpaymentrequest.async.attributionsrc.autofocus.autoplay.browsingtopics.capture.checked.compact.controls.credentialless.crossorigin.declare.default.defer.disabled.disablepictureinpicture.disableremoteplayback.formnovalidate.hidden.inert.ismap.itemscope.loop.multiple.muted.nomodule.novalidate.open.playsinline.readonly.required.reversed.scoped.selected.shadowrootclonable.shadowrootdelegatesfocus.shadowrootserializable.virtualkeyboardpolicy.webkitdirectory`.split(`.`)),rs=new Set([`dragover`,`gesturechange`,`mousemove`,`mouseout`,`mouseover`,`pointermove`,`pointerout`,`pointerover`,`pointerrawupdate`,`scroll`,`scrollsnapchanging`,`touchmove`,`wheel`]),is=m(e=>e,`jsx.error`),as=e=>{let t=P(()=>e().document.head.appendChild(e().document.createElement(`style`)).sheet);return Object.assign(()=>V(t),{set:t.set})},{inlineStyles:os,hName:ss,metaSymbol:cs,boundaryCurrent:ls,dom:us,stylesheet:ds}=l(`jsx`,()=>{let e=P(globalThis.window,`jsx.DOM`),t=P(()=>Symbol(),`jsx.metaSymbol`);return{inlineStyles:{count:0,ids:{},sheets:new WeakMap},hName:{current:``},metaSymbol:()=>ut(t)?.state??V(t),boundaryCurrent:{current:void 0},dom:e,stylesheet:as(e)}}),fs=(e,t=N(`classNameAtom`))=>F(()=>ps(e),t),ps=e=>{let t=``;if(typeof(e=ms(e))==`string`)t=e;else if(Array.isArray(e))for(let n=0;n<e.length;n++){let r=ps(e[n]);t=hs(t,r)}else if(b(e))for(let n in e)ms(e[n])&&(t=hs(t,n));return t},ms=e=>{for(;typeof e==`function`;)e=e();return e},hs=(e,t)=>(t!==``&&(e+=e===``?t:` `+t),e),gs=l(`jsx.cssVars`,()=>new Map),_s=/^[a-zA-Z_][\w-]*$/,vs=new Set([`initial`,`inherit`,`unset`,`revert`,`revert-layer`,`default`]),ys=(e,t)=>{if(!_s.test(t)||vs.has(t.toLowerCase()))throw new A(`cssVar "${e}": "${t}" is not a valid CSS identifier`)},bs=(e,t)=>{let n=`--reatom-${e}`,r=t.join(` | `);for(let n of[e,...t])ys(e,n);let i=gs.get(n);if(i!==void 0&&i!==r)throw new A(`cssVar "${e}" is already defined as "${i}", got "${r}". Rename it, or reload the page after changing its values.`);gs.set(n,r);let a=P(null,`jsx.cssVar.${e}._declaredSheet`),o=e=>`style(${n}: ${e})`;return{property:n,style:o,container:(...e)=>{let[t,...n]=e;return n.length?`@container (${e.map(e=>o(e)).join(` or `)})`:`@container ${o(t)}`},var:()=>`var(${n})`,provide:i=>{let o=ds();return V(a)!==o&&(a.set(o),o.insertRule(`@property ${n}{syntax:'${r}';inherits:true;initial-value:${t[0]}}`)),{[`css:reatom-${e}`]:i}}}},xs=P(!0,`jsx.DEBUG`),Ss=(e,t)=>`${ss.current}.${e.nodeName.toLowerCase()}._${t}`,Cs=(e,t,n,r)=>{let i=t.nodeName.toLowerCase(),a=e?`${e}.${i}`:i,o=r.name&&r.name!==`on:${n}`?r.name:n;return`${a}${rs.has(n)?`._`:`.`}${o}`},ws=m((e,t,n,r)=>{/\._/.test(e)||on.label(e,t,n);try{let i=r(t);return i?.then?.(void 0,t=>{nc(t,`event`,e,n)}),i}catch(t){throw nc(t,`event`,e,n),t}},`jsx._event`),Ts=(e,t)=>e?(e.push(t),e):[t],Es=e=>({boundary:void 0,subscribes:e,unsubscribes:void 0,mount:void 0,unmount:void 0,mounted:!1,suspended:!1}),ec=e=>e[cs()]??=Es(),tc=e=>{let t=cs(),n=e;for(;n;){let e=n[t]?.boundary;if(e)return e;n=n.parentNode}},nc=(e,t,n,r)=>{if(D(e))return;is({error:e,phase:t,name:n,node:r});let i=r&&tc(r)||ls.current;if(i)i(e);else if(!(e instanceof Promise)&&r){let e=r.ownerDocument?.defaultView?.Element,t=e&&r instanceof e?r:r.parentElement;return t?.setAttribute(`data-reatom-error`,``),t??void 0}},rc=e=>void e?.removeAttribute(`data-reatom-error`),ic=(e,t)=>{let n=cs(),r=e[n];r===void 0?e[n]=r=Es([t]):r.subscribes=Ts(r.subscribes,t),e.isConnected&&(r.unsubscribes=Ts(r.unsubscribes,t()))},ac=(e,t,n)=>{try{n()}catch(n){nc(n,e,t.nodeName.toLowerCase(),t)}},oc=(e,t)=>{let n=[],r=[],i=null,a=e;for(;;){if(a){let e=a[t];if(e&&!e.unsubscribes?.length&&(e.suspended=!1,e.subscribes))for(let t of e.subscribes)try{e.unsubscribes=Ts(e.unsubscribes,t())}catch(e){nc(e,`mount`,a.nodeName.toLowerCase(),a)}r.push(i,a),i=null,a=a.firstChild;continue}let e=r.pop();i=r.pop(),e[t]?.mounted===!1&&n.push(e);let o=r[r.length-1];if(!o)break;e.parentNode===o&&(i=e),a=i?i.nextSibling:o.firstChild}for(let e of n){let n=e[t];n.mounted||(n.mounted=!0,ac(`ref`,e,()=>{let t=n.mount?.(e);typeof t==`function`&&(n.unmount=t)}))}},sc=(e,t)=>{let n=[],r;for(e.reverse();r=e.pop();){let i=r[t];if(i){n.push(r);let e=i.unmount;e&&(i.unmount=void 0,ac(`ref`,r,()=>e(r)))}for(r=r.lastChild;r;r=r.previousSibling)e.push(r)}for(;r=n.pop();){let e=r[t],n;if(e.mounted||e.unsubscribes?.length){for(;n=e.unsubscribes?.pop();)ac(`mount`,r,n);e.mounted=!1,e.suspended=!0}}},cc=e=>typeof e==`boolean`||e===``||e==null,lc=(e,t,n)=>{if(Array.isArray(n))for(let r=0;r<n.length;r++)lc(e,t,n[r]);else Tr(n)?pc(e,t,n):ge(n)?t.append(dc(e,n)):typeof n==`function`?lc(e,t,F(n,Ss(t,`children`))):cc(n)||t.append(n)},uc=e=>(typeof e==`string`||typeof e==`number`||typeof e==`bigint`)&&!cc(e),dc=(e,t)=>{let n;try{n=V(t)}catch(n){return fc(e,t,void 0,n)}if(uc(n)){let r=e.document.createTextNode(String(n)),i,a=e=>{i=nc(e,`children`,t.name,r)};return ic(r,()=>t.subscribe(a=>{i=rc(i),Object.is(n,n=a)||(typeof a==`string`||typeof a==`number`||typeof a==`bigint`?r.data=String(a):cc(a)?r.data=``:r.replaceWith(fc(e,t,a)))},a)),r}return fc(e,t,n)},fc=(e,t,n,r)=>{let i=_c(e,t.name),{start:a,end:o,update:s}=i.__reatomFragment,c,l=e=>{c=nc(e,`children`,t.name,a)};if(r!==void 0)l(r);else try{n===void 0&&(n=V(t));let r=e.document.createDocumentFragment();lc(e,r,n),o.before(r)}catch(e){l(e)}return ic(a,()=>t.subscribe(e=>{c=rc(c),Object.is(n,n=e)||s(e)},l)),i},pc=(e,t,n)=>{let r,i=new Set,a=e=>mc(e)?e.__reatomFragment.start:e,o=e=>mc(e)?e.__reatomFragment.end:e,s=e=>{if(mc(e)){let t=e.__reatomFragment;t.update(),t.start.remove(),t.end.remove()}else e.parentNode===t&&t.removeChild(e);i.delete(e)},c=(n,r)=>{let s=e.document.createDocumentFragment();for(let e of n){gc(e);let t=a(e),n=o(e);for(;t;){let e=t.nextSibling;if(s.appendChild(t),t===n)break;t=e}i.add(e)}t.insertBefore(s,r)},l=n=>{if(r===n)return;let l=e.document.activeElement,u=l&&`selectionStart`in l?[l.selectionStart,l.selectionEnd,l.selectionDirection]:null,d=gn(r?.version,n);if(d)for(let e of d)switch(e.kind){case`insert`:case`move`:c(e.nodes,e.after?o(e.after).nextSibling:t.firstChild);break;case`remove`:for(let t of e.nodes)s(t);break;case`clear`:if(i.size===t.childNodes.length)t.textContent=``,i.clear();else for(let e of i)s(e);break;case`swap`:{let t=e.a,n=e.b,r=o(t).nextSibling,i=o(n).nextSibling;r===a(n)?c([n],a(t)):i===a(t)?c([t],a(n)):(c([t],i),c([n],r))}}else{let e=[];for(let t=n.head;t;t=tr(n,t))e.push(t);let r=new Set(e);for(let e of i)r.has(e)||s(e);let l=t.firstChild;for(let t of e)a(t)!==l&&c([t],l),l=o(t).nextSibling}l?.isConnected&&e.document.activeElement!==l&&(l.focus({preventScroll:!0}),u&&u[0]!==null&&l.setSelectionRange(u[0],u[1],u[2]??void 0)),r=n};ic(t,()=>n.subscribe(e=>l(e))),r||l(V(n))},mc=e=>!!e&&`__reatomFragment`in e,hc=(e,t)=>{let n=_c(e,``);return n.__reatomFragment.recipe=t,lc(e,n,t),n.append(n.__reatomFragment.end),n},gc=e=>{e.nodeType!==1&&g(e.nodeType!==11||`__reatomFragment`in e,`native fragment is not supported`,A)},_c=(e,t)=>{let n=e.document.createDocumentFragment(),r=e.document.createComment(t),i=r.cloneNode(),a;return n.__reatomFragment={start:r,end:i,update:o=>{if(r.nextSibling&&r.nextSibling!==i){let t=e.document.createRange();t.setStartAfter(r),t.setEndBefore(i),t.deleteContents()}try{lc(e,n,o),r.after(n),a=rc(a)}catch(e){a=nc(e,`children`,t,r)}}},n.append(r,i),n},vc=(e,t,n)=>{let r=n[`model:field`]!=null&&typeof n.ref==`function`?n.ref:void 0;for(let i in n)(i!==`ref`||r===void 0)&&(i===`model:field`?bc(e,t,n[i],r):Cc(e,t,i,n[i]))},yc=(e,t,n)=>{let r=t;Cc(e,t,`on:submit`,e=>{e.preventDefault(),n.submit()});let i=()=>{let e=!n.submit.ready();r.toggleAttribute(`data-submitting`,e),r.classList.toggle(`is-submitting`,e);let t=n.submitted();r.toggleAttribute(`data-submitted`,t),r.classList.toggle(`is-submitted`,t);let i=!!n.submit.error();r.toggleAttribute(`data-submit-error`,i),r.classList.toggle(`has-submit-error`,i)};ic(t,()=>{let e=n.submit.ready.subscribe(i),t=n.submitted.subscribe(i),r=n.submit.error.subscribe(i);return()=>{e(),t(),r()}}),i()},bc=(e,t,n,r)=>{let i=V(n.value),a=typeof i==`boolean`?`checkbox`:typeof i==`number`?`number`:`text`;t instanceof e.HTMLInputElement&&(a===`checkbox`?Ec(e,t,`attr:type`,`checkbox`):a===`number`&&Ec(e,t,`attr:type`,`number`)),Cc(e,t,`on:input`,e=>{let t=e.target;if(!t.validity?.badInput){if(a===`checkbox`)n.change(t.checked);else if(a===`number`){let e=t.valueAsNumber;n.change(Number.isNaN(e)?void 0:e)}else n.change(t.value)}}),Cc(e,t,`on:blur`,n.focus.out),Cc(e,t,`on:focus`,n.focus.in),ic(t,()=>n.value.subscribe(n=>a===`checkbox`?Ec(e,t,`checked`,n):Ec(e,t,`value`,n??``))),ic(t,()=>n.disabled.subscribe(n=>Ec(e,t,`prop:disabled`,n))),ec(t).mount=()=>{n.elementRef.set(t);let e=r?.(t);return t=>{n.elementRef.set(void 0),typeof e==`function`&&e(t)}}},xc=0,Sc=(e,t,n)=>{if(!(typeof n==`function`||ge(n))){vc(e,t,n);return}let r=[],i=()=>{for(let e=r.length-1;e>=0;e--)r[e]();r=[]},a,o=n=>{a=rc(a),i();let o=ec(t),s=o.subscribes?.length??0,c=o.unsubscribes?.length??0;xc++;try{vc(e,t,n)}finally{xc--}o.subscribes&&(o.subscribes.length=s),r=o.unsubscribes?.splice(c)??[]};ic(t,()=>{let e=(ge(n)?n:F(n,Ss(t,`$spread`))).subscribe(o,e=>{a=nc(e,`prop`,Ss(t,`$spread`),t)});return()=>{i(),e()}})},Cc=(e,t,n,r)=>{if(n===`children`||n===`element`||r===void 0)return;if(n===`ref`){ec(t).mount=()=>r(t);return}if(n.startsWith(`on:`)){n=n.slice(3);let e,i=ss.current,a=ec(t),{frame:o}=L().root,s=s=>{a.suspended||o.run(ws,e??=Cs(i,t,n,r),s,t,r)};t.addEventListener(n,s),xc>0&&ic(t,()=>(t.addEventListener(n,s),()=>t.removeEventListener(n,s)));return}if(n===`$spread`){Sc(e,t,r);return}if(typeof r!=`function`&&typeof r!=`object`&&!n.startsWith(`model:`)){try{Ec(e,t,n,r)}catch(e){if(n===`innerHTML`||n===`prop:innerHTML`)throw e;nc(e,`prop`,Ss(t,n),t)}return}let i,a=e=>{i=nc(e,`prop`,Ss(t,n),t)},o=r=>{try{Ec(e,t,n,r),i=rc(i)}catch(e){if(n===`innerHTML`||n===`prop:innerHTML`)throw e;a(e)}};n===`class`||n===`className`?typeof r==`object`||typeof r==`function`?ic(t,()=>fs(r).subscribe(o,a)):o(r):n===`model`&&t.nodeName.toUpperCase()===`FORM`?yc(e,t,r):(n.startsWith(`model:`)&&(n=n.slice(6),Cc(e,t,`on:input`,e=>{if(!e.target.validity.badInput){let t=e.target[n];r.set(t==null||Number.isNaN(t)?void 0:t)}})),ge(r)&&!f(r)?ic(t,()=>r.subscribe(o,a)):typeof r==`function`?ic(t,()=>F(r,Ss(t,n)).subscribe(o,a)):o(r))},wc=e=>{let t=os.sheets??=new WeakMap,n=t.get(e);if(n)return n;n=new Set,t.set(e,n);for(let t=0;t<e.cssRules.length;t++){let r=e.cssRules.item(t)?.cssText.match(/data-reatom-style="([^"]+)"/);r?.[1]&&n.add(r[1])}return n},Tc=e=>{let t=os.ids[e];t||=os.ids[e]=`_`+ ++os.count;let n=ds(),r=wc(n);return r.has(t)||(r.add(t),n.insertRule(`[data-reatom-style="${t}"]{${e}}`)),t},Ec=(e,t,n,r)=>{if(n.startsWith(`css:`))el(t.style,`--`+n.slice(4),r==null?r:String(r));else if(n===`css`)t.setAttribute(`data-reatom-style`,Tc(r));else if(n===`style`){if(b(r))for(let e in r)el(t.style,e,r[e]);else typeof r==`string`?t.style.cssText=r:t.removeAttribute(`style`)}else if(n.startsWith(`style:`))el(t.style,n.slice(6),r);else if(n.startsWith(`class:`))t.classList.toggle(n.slice(6),!!r);else if(n.startsWith(`prop:`)){if(n===`prop:innerHTML`&&t.childElementCount)throw new A("Can only set one of `children` or `innerHTML`.");t[n.slice(5)]=r}else if(!ts.has(n)&&t instanceof e.HTMLElement&&(n in t||n===`class`)){if(n===`class`?n=`className`:n===`valueAsNumber`&&(n=`value`),n===`innerHTML`&&t.childElementCount)throw new A("Can only set one of `children` or `innerHTML`.");t[n]=r==null&&n!==`valueAsDate`?``:r}else{n===`className`?n=`class`:n.startsWith(`attr:`)&&(n=n.slice(5));let e=ns.has(n);r==null||e&&r===!1?t.removeAttribute(n):t.setAttribute(n,e&&r===!0?``:r)}},el=(e,t,n)=>{n==null?e.removeProperty(t):e.setProperty(t,n)},tl,nl=!1,W=(e,t,...n)=>{let r=tl??ut(us)?.state??V(us),i;if(ge(e))return dc(r,e);if(e===rl)return hc(r,n.length===1?n[0]:n);if(t??={},typeof e==`function`){if(n.length&&(t.children=n),e===al)i=t.element,t.element=void 0;else{let n=ss.current,i=tl,a=nl;try{return ss.current=e.name,tl=r,nl=i?a:!!(ut(xs)?.state??V(xs)),e(t)}finally{ss.current=n,tl=i,nl=a}}}else i=e.startsWith(`svg:`)?r.document.createElementNS(`http://www.w3.org/2000/svg`,e.slice(4)):r.document.createElement(e),ss.current&&(tl?nl:ut(xs)?.state??V(xs))&&i.setAttribute(`data-reatom-name`,ss.current);return`children`in t&&(n=t.children),lc(r,i,n),vc(r,i,t),i},rl=()=>{},il=(e,t)=>{let n=us(),r=cs(),i=e=>{let t=[];for(let n of e){let e=n.removedNodes;for(let n=0;n<e.length;n++)e[n].isConnected||t.push(e[n])}sc(t,r);for(let t of e){let e=t.addedNodes;for(let t=0;t<e.length;t++)e[t].isConnected&&oc(e[t],r)}},a=new n.MutationObserver(R(i));return a.observe(e.parentElement,{childList:!0,subtree:!0}),e.append(t),{unmount:R(()=>{i(a.takeRecords()),a.disconnect(),sc([t],r),t.remove()})}},al=e=>e.element,ol=new URL(`Landscape_1-sFxMi6VU.jpg`,import.meta.url).href,sl=new URL(`Landscape_2-Dzd17DGS.jpg`,import.meta.url).href,cl=new URL(`Landscape_3-fIRyk2d9.jpg`,import.meta.url).href,ll=new URL(`Landscape_4-DAgJvY3V.jpg`,import.meta.url).href,ul=new URL(`Landscape_5-Cz_dssnG.jpg`,import.meta.url).href,dl=new URL(`Landscape_6-BqlfCfQX.jpg`,import.meta.url).href,fl=new URL(`Landscape_7-CwaT5wa2.jpg`,import.meta.url).href,pl=new URL(`Landscape_8-D1zmu76G.jpg`,import.meta.url).href,ml=new URL(`Portrait_1-BT4Ccp1J.jpg`,import.meta.url).href,hl=new URL(`Portrait_2-WfflJ_6V.jpg`,import.meta.url).href,gl=new URL(`Portrait_3-CRiKRqPp.jpg`,import.meta.url).href,_l=new URL(`Portrait_4-BEdVMbiV.jpg`,import.meta.url).href,vl=new URL(`Portrait_5-DnxdDraE.jpg`,import.meta.url).href,yl=new URL(`Portrait_6-DFA2ikd7.jpg`,import.meta.url).href,bl=new URL(`Portrait_7-Boeeu_h9.jpg`,import.meta.url).href,xl=new URL(`Portrait_8-BevL0jJJ.jpg`,import.meta.url).href,Sl=new URL(`clock-06xUw8Yg.gif`,import.meta.url).href,Cl=new URL(`ExifTool-CelsiJk1.jpg`,import.meta.url).href,wl=new URL(`XMP-BU0SwkoL.jpg`,import.meta.url).href,Tl=new URL(`shapes_and_text-DTboMpR2.svg`,import.meta.url).href,El=new URL(`animated-avif-DU_qtOy9.avif`,import.meta.url).href,eu=new URL(`alpha_filter_0_method_0-C3b0Vg74.webp`,import.meta.url).href,tu=new URL(`lossless1-DYjFFhkE.webp`,import.meta.url).href,nu=new URL(`test-CTe2W3yz.webp`,import.meta.url).href,ru=new URL(`repetition3-DlmG_GoL.avif`,import.meta.url).href,iu=new URL(`Landscape_1-BvgqbFmn.jpg`,import.meta.url).href,au=new URL(`Landscape_2-BU7sOJYV.jpg`,import.meta.url).href,ou=new URL(`Landscape_3-CmeNDlgh.jpg`,import.meta.url).href,su=new URL(`Landscape_4-D2Lt3J4E.jpg`,import.meta.url).href,cu=new URL(`Landscape_5-zJtaFejj.jpg`,import.meta.url).href,lu=new URL(`Landscape_6-BHRCR78h.jpg`,import.meta.url).href,uu=new URL(`Landscape_7-CbYnJsfN.jpg`,import.meta.url).href,du=new URL(`Landscape_8-CiiMmHQy.jpg`,import.meta.url).href,fu=new URL(`Landscape_1-DgWkJg56.jpg`,import.meta.url).href,pu=new URL(`Landscape_2-DAd0EVab.jpg`,import.meta.url).href,mu=new URL(`Landscape_3-B2iQ5kdb.jpg`,import.meta.url).href,hu=new URL(`Landscape_4-B-QRwdAj.jpg`,import.meta.url).href,gu=new URL(`Landscape_5-Sk9mkO-Y.jpg`,import.meta.url).href,_u=new URL(`Landscape_6-CriOw41K.jpg`,import.meta.url).href,vu=new URL(`Landscape_7-BUvixKZJ.jpg`,import.meta.url).href,yu=new URL(`Landscape_8-CahK6HTo.jpg`,import.meta.url).href,bu=new URL(`001.opaque.monob-DIeRKY5E.png`,import.meta.url).href,xu=new URL(`004.opaque.gray16be-CzXrDDBl.png`,import.meta.url).href,Su=new URL(`006.opaque.pal8-tI1RIMIL.png`,import.meta.url).href,Cu=new URL(`007.opaque.rgb24-iCi4Gh2z.png`,import.meta.url).href,wu=new URL(`008.opaque.rgba-0xGzP_FH.png`,import.meta.url).href,Tu=new URL(`010.opaque.rgba64be-CpFMG8O-.png`,import.meta.url).href,Eu=new URL(`011.transparent.ya8-D0KYS5o1.png`,import.meta.url).href,ed=new URL(`013.transparent.rgba-wyFnciMz.png`,import.meta.url).href,td=new URL(`015.colorkey.ya8-DbnOAKgr.png`,import.meta.url).href,nd=new URL(`018.colorkey.rgba-BK9b3Vwr.png`,import.meta.url).href,rd=new URL(`019.colorkey.rgba64be-CiGEgglX.png`,import.meta.url).href,id=new URL(`img-001-DN4yBaeo.avif`,import.meta.url).href,ad=new URL(`img-001-Bxpj8FES.jpg`,import.meta.url).href,od=new URL(`img-001-CoWYM2Zk.png`,import.meta.url).href,sd=new URL(`img-001-DgMMQQYt.webp`,import.meta.url).href,cd=new URL(`JP-konnichiwa-D8fehYLx.png`,import.meta.url).href,ld=new URL(`SC-test-cZvJOq0G.png`,import.meta.url).href,ud=new URL(`large--A_49eXj.png`,import.meta.url).href,dd=new URL(`moss-CaMEXpbI.jpg`,import.meta.url).href,fd=new URL(`pngtest_16bit-CxQ6lcWZ.png`,import.meta.url).href,pd=new URL(`unpremult-BWD8hIxw.png`,import.meta.url).href,md=new URL(`574-purple-cast-Btb_7ThJ.dng`,import.meta.url).href,hd=new URL(`RAW_OLYMPUS_C5050Z-Dh_Y_reB.ORF`,import.meta.url).href,gd=new URL(`RX700064-DtstULKz.ARW`,import.meta.url).href,_d=new URL(`DSC_0073-s0fNzhOD.NEF`,import.meta.url).href,vd={version:1,entries:[{tier:`tier-a`,dest:`bmp/rgb24-2x2.bmp`,generated:`bmp24-2x2`,license:`Public Domain`,source:`Generated locally for bmpsuite-style 24-bit RGB smoke test`,sha256:`408a32b09c0919e2b28cef2f0971cabbd1d476f979436392fe98ab6ef06bfc01`,size:70},{tier:`tier-a`,dest:`exif/Landscape_1.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Landscape_1.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`a23b1b0eac8c5ee5ae0373d07984b8d57df152e6be363d2ab77b304285bcad81`,size:347327},{tier:`tier-a`,dest:`exif/Landscape_2.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Landscape_2.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`4fdadb01889abd7df4bfd24c4c3e9d12017ae8d9b21851fcabd4279f9500f925`,size:349209},{tier:`tier-a`,dest:`exif/Landscape_3.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Landscape_3.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`b151bf11b88398f7358a3a74bf8b7f96b9e436f3d4bb2f86034d1c412039d2d3`,size:348796},{tier:`tier-a`,dest:`exif/Landscape_4.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Landscape_4.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`74e91f96c3b9464890a82650043f6a53dd141167854f8197b3f7997ba0e6fcc9`,size:348052},{tier:`tier-a`,dest:`exif/Landscape_5.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Landscape_5.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`5fbfecd9244a37dd0826df446de84365295ad14d592ab7e6d1bf8b73fc364cff`,size:351275},{tier:`tier-a`,dest:`exif/Landscape_6.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Landscape_6.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`9b344e9f0c869d8637ea22e672df9451d8d3cc1d2d0b291af3b284e538e5f124`,size:352727},{tier:`tier-a`,dest:`exif/Landscape_7.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Landscape_7.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`a502346769a6adcf0a2f01bc20454eee008fbe859b7f31be29557a1a50f90a98`,size:351856},{tier:`tier-a`,dest:`exif/Landscape_8.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Landscape_8.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`b89a4185fc8b8daa9313cb29957fc950e903e11714519af18862fb67417c39c2`,size:352067},{tier:`tier-a`,dest:`exif/Portrait_1.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Portrait_1.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`2d8247813c4cedbfcbec5205963655cce449a0286399c5a0128fae4dc9ec50ce`,size:245684},{tier:`tier-a`,dest:`exif/Portrait_2.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Portrait_2.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`a673062f30e7d39f50d0568abf6fe26430831bbc6d4154f28dc67c444d31ace5`,size:246915},{tier:`tier-a`,dest:`exif/Portrait_3.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Portrait_3.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`e4ca468a3be28da2dc6b0f6701c12dcd9be3c7ef37eb5425187b2ca3ef542ba5`,size:247276},{tier:`tier-a`,dest:`exif/Portrait_4.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Portrait_4.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`de5acdae6b89e635f6bf7d6da8a53fd8a1759b3319951b9d545d3fc839b97833`,size:246554},{tier:`tier-a`,dest:`exif/Portrait_5.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Portrait_5.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`468714af3b15d491e4de6a48d491404ad45956fb2e28ed6deaf6a3e47f488b14`,size:251487},{tier:`tier-a`,dest:`exif/Portrait_6.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Portrait_6.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`eb1f8c59199fc7d27361cb1bb9b82cb91f77cc0bd2934be516bcebb2e2eb9d33`,size:251800},{tier:`tier-a`,dest:`exif/Portrait_7.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Portrait_7.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`5d5de444365e3ff99c6c92fbe1db3034b535fb0fef14d8bc3f56f43b616269c2`,size:250892},{tier:`tier-a`,dest:`exif/Portrait_8.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Portrait_8.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`66b38ab2c7fbd6850d5a5d2aa953b144acd8226056ee5b7fa2355d4d90c015eb`,size:251978},{tier:`tier-a`,dest:`gif/clock.gif`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/animated/clock.gif`,license:`BSD-3-Clause`,source:`nomacs/formats_testset animated/clock.gif`,sha256:`a1aff87d433d4f5066e46c4dd5617008e202bad7cfb90fcea22769bfaf5ce4c3`,size:26371},{tier:`tier-a`,dest:`metadata/ExifTool.jpg`,url:`https://raw.githubusercontent.com/exiftool/exiftool/master/t/images/ExifTool.jpg`,license:`Artistic-2.0`,source:`exiftool/exiftool t/images/ExifTool.jpg`,sha256:`fdca3287a21453b51e250e67aba836d560e6043559a6e37acb429a03e720e412`,size:26106},{tier:`tier-a`,dest:`metadata/GPS.jpg`,url:`https://raw.githubusercontent.com/exiftool/exiftool/master/t/images/GPS.jpg`,license:`Artistic-2.0`,source:`exiftool/exiftool t/images/GPS.jpg`,sha256:`4fb0a681632d618a2a35f463127e3e39ab5eac683f88e7945f9b3ea82692d843`,size:2133},{tier:`tier-a`,dest:`metadata/XMP.jpg`,url:`https://raw.githubusercontent.com/exiftool/exiftool/master/t/images/XMP.jpg`,license:`Artistic-2.0`,source:`exiftool/exiftool t/images/XMP.jpg`,sha256:`8b39cd1636913ef5027dd6816b006a3942e6df5377aa2ebfcf082916e9859b39`,size:10314},{tier:`tier-a`,dest:`png/basn0g01.png`,url:`http://www.schaik.com/pngsuite/basn0g01.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`c8b1364d7771dd2f5a1b2d7d633abcf3f48dafee608558ecd2e5fc98f61894cd`,size:164},{tier:`tier-a`,dest:`png/basn0g02.png`,url:`http://www.schaik.com/pngsuite/basn0g02.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`ca172e92d179c77b3d321ad501e452a59bdaafafde8ebd74fd0669c4eae58efc`,size:104},{tier:`tier-a`,dest:`png/basn0g04.png`,url:`http://www.schaik.com/pngsuite/basn0g04.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`fb2d42c4c8f5c51590e675994a9b0c718fbf71c80e28142f231cfa7c5b0e26e8`,size:145},{tier:`tier-a`,dest:`png/basn0g08.png`,url:`http://www.schaik.com/pngsuite/basn0g08.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`268d061075d1dd2eeec62b31303d09f6998549e1bfb447a5f09c80a2b0978ac3`,size:138},{tier:`tier-a`,dest:`png/basn0g16.png`,url:`http://www.schaik.com/pngsuite/basn0g16.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`1a1fe155f40c11d79350b3f84c7eb2b29719037e57073cb7ae2ab9e8323f9360`,size:167},{tier:`tier-a`,dest:`png/basn2c08.png`,url:`http://www.schaik.com/pngsuite/basn2c08.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`c90e86090a625661b19960cafdde6e347d6e32d73837aaae533f66dd3f099506`,size:145},{tier:`tier-a`,dest:`png/basn2c16.png`,url:`http://www.schaik.com/pngsuite/basn2c16.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`1e1c28ec0ee5da6224404b4005076dd30e2335a1a80c0ca722046a245c4a2b3b`,size:302},{tier:`tier-a`,dest:`png/basn3p01.png`,url:`http://www.schaik.com/pngsuite/basn3p01.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`c2d7cd682df5f74506b33a5d70c344aaee248fda79fdfef8e873426fd6f2b75b`,size:112},{tier:`tier-a`,dest:`png/basn3p02.png`,url:`http://www.schaik.com/pngsuite/basn3p02.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`0466bb7ed9984cf03b70704564bcffab1df8ec0e8167473ba0f75e4fedce5a8f`,size:146},{tier:`tier-a`,dest:`png/basn3p04.png`,url:`http://www.schaik.com/pngsuite/basn3p04.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`e1fc7be978d3149b98533d0076245ae64353b7967290f4204c1282ecb4ec1aba`,size:216},{tier:`tier-a`,dest:`png/basn4a08.png`,url:`http://www.schaik.com/pngsuite/basn4a08.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`7be24b618bfd437b921ae0caf9341d112338c6290cc62466deb19d2c7a512968`,size:126},{tier:`tier-a`,dest:`png/basn6a08.png`,url:`http://www.schaik.com/pngsuite/basn6a08.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`559c594166eb156f461c9beff0f053196730dc998fdb0d2b801c89e6680860a5`,size:184},{tier:`tier-a`,dest:`svg/shapes_and_text.svg`,url:`https://raw.githubusercontent.com/woelper/oculante/master/tests/shapes_and_text.svg`,license:`MIT`,source:`woelper/oculante tests/shapes_and_text.svg`,sha256:`fb13c4630e813d7db5b0c0506b50db137a49de81682cb4de8410fdbc120bfb8a`,size:4944},{tier:`tier-a`,dest:`web/animated-avif.avif`,url:`https://raw.githubusercontent.com/web-platform-tests/wpt/master/images/animated-avif.avif`,license:`BSD-3-Clause`,source:`web-platform-tests/wpt images/`,sha256:`3a2c003a8d37698316986e9c48361cda37bb24ef35ae947b84074757bf4c7eb8`,size:42404},{tier:`tier-a`,dest:`web/apng.png`,url:`https://raw.githubusercontent.com/web-platform-tests/wpt/master/images/apng.png`,license:`BSD-3-Clause`,source:`web-platform-tests/wpt images/`,sha256:`76c3568f8dbf0adcdf15d8a42acd96815ccf317d566118d569c218725167d0a0`,size:259},{tier:`tier-a`,dest:`web/green.avif`,url:`https://raw.githubusercontent.com/web-platform-tests/wpt/master/images/green.avif`,license:`BSD-3-Clause`,source:`web-platform-tests/wpt images/`,sha256:`5fb76c8dba2312deea9b8a63dc04aad67919b4a0ff454de75eb1adde39138951`,size:320},{tier:`tier-a`,dest:`web/green.png`,url:`https://raw.githubusercontent.com/web-platform-tests/wpt/master/images/green.png`,license:`BSD-3-Clause`,source:`web-platform-tests/wpt images/`,sha256:`c27973460bbd796574d9623ec70089128996119ba715d27c22938dbfdf9ecf80`,size:87},{tier:`tier-a`,dest:`web/transparent.png`,url:`https://raw.githubusercontent.com/web-platform-tests/wpt/master/images/transparent.png`,license:`BSD-3-Clause`,source:`web-platform-tests/wpt images/`,sha256:`096b4a4ab29b143c791cb6292dccb353d27c32cfbea1829ef08814d0926db298`,size:100},{tier:`tier-a`,dest:`web/webp-animated.webp`,url:`https://raw.githubusercontent.com/web-platform-tests/wpt/master/images/webp-animated.webp`,license:`BSD-3-Clause`,source:`web-platform-tests/wpt images/`,sha256:`292753f066add623af1e30bbeeca58f15b3d6d1052e12b13e30f21f8d3c14505`,size:340},{tier:`tier-a`,dest:`webp/alpha_filter_0_method_0.webp`,url:`https://raw.githubusercontent.com/webmproject/libwebp-test-data/main/alpha_filter_0_method_0.webp`,license:`BSD-3-Clause`,source:`webmproject/libwebp-test-data`,sha256:`150ff79f16e254281153d7e75e5968663c7f83ae58217b36c12d11088045eb07`,size:22038},{tier:`tier-a`,dest:`webp/lossless1.webp`,url:`https://raw.githubusercontent.com/webmproject/libwebp-test-data/main/lossless1.webp`,license:`BSD-3-Clause`,source:`webmproject/libwebp-test-data`,sha256:`5eaf3d3e7f7a38487afa8d3f91062167eb061cd6a5dfa455d24a9a2004860311`,size:15368},{tier:`tier-a`,dest:`webp/test.webp`,url:`https://raw.githubusercontent.com/webmproject/libwebp-test-data/main/test.webp`,license:`BSD-3-Clause`,source:`webmproject/libwebp-test-data`,sha256:`a3665d7a6fd48ff60137ae29ac6792207aed3f768c2c05ef324f64c78352d5a5`,size:4928},{tier:`tier-b`,dest:`avif/colors-animated-8bpc.avif`,url:`https://raw.githubusercontent.com/AOMediaCodec/libavif/main/tests/data/colors-animated-8bpc.avif`,license:`BSD-2-Clause`,source:`AOMediaCodec/libavif tests/data`,sha256:`2f8683d21725261f37f86e115f0c212cc52d0fefd3a2ddfcc4fa648c1859906d`,size:1235},{tier:`tier-b`,dest:`avif/repetition3.avif`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/AVIF/repetition3.avif`,license:`BSD-3-Clause`,source:`nomacs/formats_testset AVIF/repetition3.avif`,sha256:`d2fed02a979d8007ff2e94602960f297a34aefd75ef95ed02832a7ea157e141b`,size:5707},{tier:`tier-b`,dest:`corrupt/Bad_height.bmp`,url:`https://raw.githubusercontent.com/image-rs/image/main/tests/bad/bmp/Bad_height.bmp`,license:`MIT OR Apache-2.0`,source:`image-rs/image tests/bad/bmp`,sha256:`e7744aab98041f77feb9ee80b1225c0bfe1dd48aa4331dd200b774e06ae2b753`,size:128},{tier:`tier-b`,dest:`corrupt/Bad_shortfile.bmp`,url:`https://raw.githubusercontent.com/image-rs/image/main/tests/bad/bmp/Bad_shortfile.bmp`,license:`MIT OR Apache-2.0`,source:`image-rs/image tests/bad/bmp`,sha256:`7402abcfcaa49130f51bf3a19293c1a3e7e2488cfa51a9e44527db6e8cfa7aeb`,size:273},{tier:`tier-b`,dest:`corrupt/Bad_smile-incorrect-image-length.ico`,url:`https://raw.githubusercontent.com/image-rs/image/main/tests/bad/ico/Bad_smile-incorrect-image-length.ico`,license:`MIT OR Apache-2.0`,source:`image-rs/image tests/bad/ico`,sha256:`ebee9654386a65a46cafc2ff3dbd91e4d3ad05442164322f0e432aae5ff43a50`,size:772},{tier:`tier-b`,dest:`corrupt/Bad_width.bmp`,url:`https://raw.githubusercontent.com/image-rs/image/main/tests/bad/bmp/Bad_width.bmp`,license:`MIT OR Apache-2.0`,source:`image-rs/image tests/bad/bmp`,sha256:`2f973cc0c224b008261c22028a292ed7539961a423cbf88464a5a79fffb15337`,size:128},{tier:`tier-b`,dest:`corrupt/hpredict_cmyk.tiff`,url:`https://raw.githubusercontent.com/image-rs/image/main/tests/bad/tiff/TODO%20hpredict_cmyk.tiff`,license:`MIT OR Apache-2.0`,source:`image-rs/image tests/bad/tiff`,sha256:`f28f444f89bd0f2e89482eac5e2eff11b5f7638f70d7fe69722043a9658300d9`,size:2668},{tier:`tier-b`,dest:`exif/Landscape_1.jpg`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/orientation/with-thumb/Landscape_1.jpg`,license:`BSD-3-Clause`,source:`nomacs/formats_testset orientation/with-thumb`,sha256:`589cdcccf73638335c868ac77d12520ddfa05e29fddcbf3870bd7ba799ca4c84`,size:351989},{tier:`tier-b`,dest:`exif/Landscape_2.jpg`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/orientation/with-thumb/Landscape_2.jpg`,license:`BSD-3-Clause`,source:`nomacs/formats_testset orientation/with-thumb`,sha256:`4de1be7d2b533ee108950fc0a4c647d7a948b239c5cbf77e4d9a39f3e3373d50`,size:353909},{tier:`tier-b`,dest:`exif/Landscape_3.jpg`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/orientation/with-thumb/Landscape_3.jpg`,license:`BSD-3-Clause`,source:`nomacs/formats_testset orientation/with-thumb`,sha256:`bf01fe6fcfc8b49662498c1563926b40905a79e95f2cb5e707fe3bd4b68f6f81`,size:353474},{tier:`tier-b`,dest:`exif/Landscape_4.jpg`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/orientation/with-thumb/Landscape_4.jpg`,license:`BSD-3-Clause`,source:`nomacs/formats_testset orientation/with-thumb`,sha256:`ecc7d8cdceaf42b59778de310933c1ebe45c5daffda1274f2200301054bab654`,size:352734},{tier:`tier-b`,dest:`exif/Landscape_5.jpg`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/orientation/with-thumb/Landscape_5.jpg`,license:`BSD-3-Clause`,source:`nomacs/formats_testset orientation/with-thumb`,sha256:`d86339a4e7bd4a85fe6f6dc3acd0568ebfaa2e9b4e64e1f8de29d70731247528`,size:360097},{tier:`tier-b`,dest:`exif/Landscape_6.jpg`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/orientation/with-thumb/Landscape_6.jpg`,license:`BSD-3-Clause`,source:`nomacs/formats_testset orientation/with-thumb`,sha256:`61156e6df58d006c39fc286436dd26960529f172b56fa06882d9e7bcf0745385`,size:361585},{tier:`tier-b`,dest:`exif/Landscape_7.jpg`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/orientation/with-thumb/Landscape_7.jpg`,license:`BSD-3-Clause`,source:`nomacs/formats_testset orientation/with-thumb`,sha256:`40d5132bceb2f28367ac9c02a3851b006e0f94d1c0590608ac4112f4387163fc`,size:360672},{tier:`tier-b`,dest:`exif/Landscape_8.jpg`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/orientation/with-thumb/Landscape_8.jpg`,license:`BSD-3-Clause`,source:`nomacs/formats_testset orientation/with-thumb`,sha256:`3b60f86b3dbc491a7b91c019101afe0363efdcf376b06647121097c3e7b562b6`,size:360915},{tier:`tier-b`,dest:`orient-sharp/Landscape_1.jpg`,url:`https://raw.githubusercontent.com/lovell/sharp/main/test/fixtures/Landscape_1.jpg`,license:`Apache-2.0`,source:`lovell/sharp test/fixtures`,sha256:`87ea27ba9f24cb133251850a7ebd11427ba5e4be0a3a8534a58b00041b2db06d`,size:139435},{tier:`tier-b`,dest:`orient-sharp/Landscape_2.jpg`,url:`https://raw.githubusercontent.com/lovell/sharp/main/test/fixtures/Landscape_2.jpg`,license:`Apache-2.0`,source:`lovell/sharp test/fixtures`,sha256:`47aa72c02bd24b17db58cd8e25a57dd97f54abc9461fc1fb8bf2d8889d8494a5`,size:137359},{tier:`tier-b`,dest:`orient-sharp/Landscape_3.jpg`,url:`https://raw.githubusercontent.com/lovell/sharp/main/test/fixtures/Landscape_3.jpg`,license:`Apache-2.0`,source:`lovell/sharp test/fixtures`,sha256:`533f2e6d35a62e9bc144dbb3921a9b2105cf2498eaafb10812f197e6108bd758`,size:140965},{tier:`tier-b`,dest:`orient-sharp/Landscape_4.jpg`,url:`https://raw.githubusercontent.com/lovell/sharp/main/test/fixtures/Landscape_4.jpg`,license:`Apache-2.0`,source:`lovell/sharp test/fixtures`,sha256:`552568f6965f76c94fced5cd3286775fcc7746fbc796f7a7ab8e7c8d533b666c`,size:140588},{tier:`tier-b`,dest:`orient-sharp/Landscape_5.jpg`,url:`https://raw.githubusercontent.com/lovell/sharp/main/test/fixtures/Landscape_5.jpg`,license:`Apache-2.0`,source:`lovell/sharp test/fixtures`,sha256:`592f903706fe4b215a08adbd0ed8b62d28aad4e6532ee13777f4aa12787f54a7`,size:137611},{tier:`tier-b`,dest:`orient-sharp/Landscape_6.jpg`,url:`https://raw.githubusercontent.com/lovell/sharp/main/test/fixtures/Landscape_6.jpg`,license:`Apache-2.0`,source:`lovell/sharp test/fixtures`,sha256:`a05082c57819232106a0612f57268efab011f7a2a477483b878a2b4509cd8e59`,size:137628},{tier:`tier-b`,dest:`orient-sharp/Landscape_7.jpg`,url:`https://raw.githubusercontent.com/lovell/sharp/main/test/fixtures/Landscape_7.jpg`,license:`Apache-2.0`,source:`lovell/sharp test/fixtures`,sha256:`e5273d4ea5fddcaf27fefc7ea4162c2b3c77ad056e2d8d65a5d61787b5b15db4`,size:140645},{tier:`tier-b`,dest:`orient-sharp/Landscape_8.jpg`,url:`https://raw.githubusercontent.com/lovell/sharp/main/test/fixtures/Landscape_8.jpg`,license:`Apache-2.0`,source:`lovell/sharp test/fixtures`,sha256:`5b5c9979cbf6077e97894488be20c849b5eb008fe685c0cb75060c4ab6812ce0`,size:141286},{tier:`tier-b`,dest:`png-formats/001.opaque.monob.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/001.opaque.monob.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`91fb5bc23e1b2bfcb84b296cfe47212b316d3373c12de1533eec9b876203e49c`,size:5017},{tier:`tier-b`,dest:`png-formats/004.opaque.gray16be.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/004.opaque.gray16be.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`3fa421bd8824a738ce7322c9766bbc8a0d3a7c1da64921318921d4083958bc9f`,size:274209},{tier:`tier-b`,dest:`png-formats/006.opaque.pal8.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/006.opaque.pal8.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`1a1a19996bdfd6fa648128b44f6e03d18f7feaba00479a9bda9829bae155540d`,size:443885},{tier:`tier-b`,dest:`png-formats/007.opaque.rgb24.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/007.opaque.rgb24.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`bc2e15da7444100f87b0bbc94098eb791ea80815571383f129422e339834b648`,size:74868},{tier:`tier-b`,dest:`png-formats/008.opaque.rgba.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/008.opaque.rgba.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`2160e05ffb90eb176e4b2f273cfd007ed5b28025154826a48f6d92d8134697f2`,size:93132},{tier:`tier-b`,dest:`png-formats/010.opaque.rgba64be.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/010.opaque.rgba64be.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`6b4f0e2ceff816ceacdee00bd8ab58d07a85beb97a5f59b11d0f24339687a00b`,size:206758},{tier:`tier-b`,dest:`png-formats/011.transparent.ya8.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/011.transparent.ya8.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`26514e28b19d483c694ea5cb98b75bf791f9b1b2ce1bdc059608cbe256d30a39`,size:99291},{tier:`tier-b`,dest:`png-formats/013.transparent.rgba.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/013.transparent.rgba.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`6035a003322175764c375006b0980dd29bf64059c107b4e5d5170ccfa4e721c6`,size:122064},{tier:`tier-b`,dest:`png-formats/015.colorkey.ya8.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/015.colorkey.ya8.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`aa2305a787157949432f789bdcfafa7bdf36b46803dc6b45acc00eef40969634`,size:17662},{tier:`tier-b`,dest:`png-formats/018.colorkey.rgba.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/018.colorkey.rgba.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`5eadd681968a5869654822f73ed8e178c2ed95fceab449502f42d2a2a5ee1c45`,size:25428},{tier:`tier-b`,dest:`png-formats/019.colorkey.rgba64be.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/019.colorkey.rgba64be.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`e08ef58c04fa5df61016373ea4fa471a3a7950f9579e6be5b045d864fe846c2b`,size:34596},{tier:`tier-b`,dest:`rotations/img-001.avif`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/exiftool-rotations/img-001.avif`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/exiftool-rotations`,sha256:`a0e55e36104b005d97cbf1cbe6315b739f7c56d077f3cfcc62302f98892ba3b3`,size:5041},{tier:`tier-b`,dest:`rotations/img-001.jpg`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/exiftool-rotations/img-001.jpg`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/exiftool-rotations`,sha256:`7f47d0690614d05239a39eb003b1a3809bb72c38c9a7a4bbec92f4e1cc960baa`,size:82076},{tier:`tier-b`,dest:`rotations/img-001.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/exiftool-rotations/img-001.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/exiftool-rotations`,sha256:`5e20e39acbf667354736d6e0f0a6a39f850e47187771bb2a56983cfeb0d6e5c6`,size:284225},{tier:`tier-b`,dest:`rotations/img-001.webp`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/exiftool-rotations/img-001.webp`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/exiftool-rotations`,sha256:`b91ad8555da85a9081b358cb8c7647e8cbe6572a048a9f116c20e25e0c4ed303`,size:19482},{tier:`tier-b`,dest:`stress/AR-ar-test.png`,url:`https://raw.githubusercontent.com/woelper/oculante/master/tests/AR-%D8%A7%D8%AE%D8%AA%D8%A8%D8%A7%D8%B1.png`,license:`MIT`,source:`woelper/oculante tests/AR-اختبار.png`,sha256:`44167134b21d762b0d9e4d3671d588555b96e83003d41f51e57a8d69cd7465fa`,size:2818},{tier:`tier-b`,dest:`stress/JP-konnichiwa.png`,url:`https://raw.githubusercontent.com/woelper/oculante/master/tests/JP-%E3%81%93%E3%82%93%E3%81%AB%E3%81%A1%E3%81%AF.png`,license:`MIT`,source:`woelper/oculante tests/JP-こんにちは.png`,sha256:`74d74246783876d229f74c5ecd881be8e0db65699669a0c0b7f85d27aabb5e0b`,size:4931},{tier:`tier-b`,dest:`stress/large.png`,url:`https://raw.githubusercontent.com/woelper/oculante/master/tests/large.png`,license:`MIT`,source:`woelper/oculante tests/large.png`,sha256:`353ffd9663eddee4736ae3313bd63184698785b82bb0a77f4ec90b42726eccf2`,size:9107013},{tier:`tier-b`,dest:`stress/moss.jpg`,url:`https://raw.githubusercontent.com/woelper/oculante/master/tests/moss.jpg`,license:`MIT`,source:`woelper/oculante tests/moss.jpg`,sha256:`30e0ae982ace5aa695af884bec3e6134c2b2c9b21ce8f5c309f79cd915e39648`,size:144120},{tier:`tier-b`,dest:`stress/pngtest_16bit.png`,url:`https://raw.githubusercontent.com/woelper/oculante/master/tests/pngtest_16bit.png`,license:`MIT`,source:`woelper/oculante tests/pngtest_16bit.png`,sha256:`79afc15836828e6d81c49eff3fc6c27dc832b8abac402b8d84544b1a7341033c`,size:1640030},{tier:`tier-b`,dest:`stress/SC-test.png`,url:`https://raw.githubusercontent.com/woelper/oculante/master/tests/SC-%E6%B8%AC%E8%A9%A6.png`,license:`MIT`,source:`woelper/oculante tests/SC-測試.png`,sha256:`f62cfe03579a3d10aa9cba6768fa59c3b20e94498a7119246360b853ebd7b1d0`,size:5256},{tier:`tier-b`,dest:`stress/unpremult.png`,url:`https://raw.githubusercontent.com/woelper/oculante/master/tests/unpremult.png`,license:`MIT`,source:`woelper/oculante tests/unpremult.png`,sha256:`f2e0e7730075befa2322226410e3db9a5e48c1a6f9e2dd3a330ef21b9ed42492`,size:314397},{tier:`tier-c`,dest:`dng/574-purple-cast.dng`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/nomacs-issues/574.purple%20cast.dng`,license:`BSD-3-Clause`,source:`nomacs/formats_testset nomacs-issues/574.purple cast.dng`,sha256:`ee5beedfe1a130e9244800c0ff62ecee5629415cfc00ebf82a30b109ad2588f7`,size:0xa25a50},{tier:`tier-c`,dest:`pixls/RAW_OLYMPUS_C5050Z.ORF`,pixlsGitPath:`Olympus/C5050Z/RAW_OLYMPUS_C5050Z.ORF`,license:`CC0`,source:`raw.pixls.us data.lfs.git Olympus/C5050Z/RAW_OLYMPUS_C5050Z.ORF`,sha256:`f4b013e78204ebaadd740d93416080856b3c51ec154760e2e2de0e552873044a`,size:7457792},{tier:`tier-c`,dest:`pixls/RX700064.ARW`,pixlsGitPath:`SONY/DSC-RX100M7A/RX700064.ARW`,license:`CC0`,source:`raw.pixls.us data.lfs.git SONY/DSC-RX100M7A/RX700064.ARW`,sha256:`80adbc5b1cb3342058d5998cf2eda1e6b408565169462d6d26dfe02f0c140b30`,size:21021696},{tier:`tier-c`,dest:`raw/DSC_0073.NEF`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/RAW/DSC_0073.NEF`,license:`BSD-3-Clause`,source:`nomacs/formats_testset RAW/DSC_0073.NEF`,sha256:`b6cc380a6ef820eb784c28902fe4b172474c3827c937862392364b8936c934e3`,size:23321088}]}.entries;function yd(e){return e?vd.filter(t=>t.tier===e):vd}function bd(e){switch(e.toLowerCase().split(`.`).pop()){case`jpg`:case`jpeg`:return`image/jpeg`;case`png`:return`image/png`;case`gif`:return`image/gif`;case`webp`:return`image/webp`;case`avif`:return`image/avif`;case`bmp`:return`image/bmp`;case`svg`:return`image/svg+xml`;case`dng`:return`image/x-adobe-dng`;case`cr2`:return`image/x-canon-cr2`;case`nef`:return`image/x-nikon-nef`;case`arw`:return`image/x-sony-arw`;case`orf`:return`image/x-olympus-orf`;case`tiff`:case`tif`:return`image/tiff`;case`ico`:return`image/x-icon`;default:return`application/octet-stream`}}function xd(e){return function(e){let t=e.replace(/\\/g,`/`),n=t.lastIndexOf(`/`);return n===-1?t:t.slice(n+1)}(e)}function Sd(e){let t=e.replace(/\\/g,`/`),n=t.lastIndexOf(`/`);return n===-1?`.`:t.slice(0,n)}var Cd=Object.assign({"./images/tier-a/bmp/rgb24-2x2.bmp":`data:image/bmp;base64,Qk1GAAAAAAAAADYAAAAoAAAAAgAAAAIAAAABABgAAAAAABAAAAATCwAAEwsAAAAAAAAAAAAAAAD/AP8AAAD/AAAA//8AAA==`,"./images/tier-a/exif/Landscape_1.jpg":ol,"./images/tier-a/exif/Landscape_2.jpg":sl,"./images/tier-a/exif/Landscape_3.jpg":cl,"./images/tier-a/exif/Landscape_4.jpg":ll,"./images/tier-a/exif/Landscape_5.jpg":ul,"./images/tier-a/exif/Landscape_6.jpg":dl,"./images/tier-a/exif/Landscape_7.jpg":fl,"./images/tier-a/exif/Landscape_8.jpg":pl,"./images/tier-a/exif/Portrait_1.jpg":ml,"./images/tier-a/exif/Portrait_2.jpg":hl,"./images/tier-a/exif/Portrait_3.jpg":gl,"./images/tier-a/exif/Portrait_4.jpg":_l,"./images/tier-a/exif/Portrait_5.jpg":vl,"./images/tier-a/exif/Portrait_6.jpg":yl,"./images/tier-a/exif/Portrait_7.jpg":bl,"./images/tier-a/exif/Portrait_8.jpg":xl,"./images/tier-a/gif/clock.gif":Sl,"./images/tier-a/metadata/ExifTool.jpg":Cl,"./images/tier-a/metadata/GPS.jpg":`data:image/jpeg;base64,/9j/4QQyRXhpZgAASUkqAAgAAAAPAA4BAgAPAAAAwgAAAA8BAgAJAAAA0gAAABABAgANAAAA3AAAABIBAwABAAAAAQAAABoBBQABAAAA6gAAABsBBQABAAAA8gAAACgBAwABAAAAAgAAADEBAgAUAAAA+gAAADIBAgAUAAAADgEAADsBAgAMAAAAIgEAABMCAwABAAAAAgAAABQCBQAGAAAALgEAAJiCAgAbAAAAXgEAAGmHBAABAAAAegEAACWIBAABAAAACAMAALADAABDb21tdW5pY2F0aW9ucwAARlVKSUZJTE0AAEZpbmVQaXhTMVBybwAALAEAAAEAAAAsAQAAAQAAAEFkb2JlIFBob3Rvc2hvcCA3LjAAMjAwMjowNzoxOSAxMzoyODoxMABJYW4gQnJpdHRvbgAAAAAAAQAAAP8AAAABAAAAgAAAAAEAAAD/AAAAAQAAAIAAAAABAAAA/wAAAAEAAABpYW4gQnJpdHRvbiAtIEZyZWVGb3RvLmNvbQAAGACdggUAAQAAAKACAAAiiAMAAQAAAAQAAAAniAMAAQAAAAAAAAAAkAcABAAAADAyMDADkAIAFAAAAKgCAAAEkAIAFAAAALwCAAABkQcABAAAAAECAwABkgoAAQAAANACAAACkgUAAQAAANgCAAADkgoAAQAAAOACAAAEkgoAAQAAAOgCAAAHkgMAAQAAAAUAAAAJkgMAAQAAAAAAAAAKkgUAAQAAAPACAAAAoAcABAAAADAxMDABoAMAAQAAAAEAAAACoAQAAQAAAGAJAAADoAQAAQAAAEAGAAAOogUAAQAAAPgCAAAPogUAAQAAAAADAAAQogMAAQAAAAIAAAAXogMAAQAAAAIAAAAAowcAAQAAAAAAAAABowcAAQAAAAAAAAAAAAAAAAAGQAAAAGQyMDAyOjA3OjEzIDE1OjU4OjI4ADIwMDI6MDc6MTMgMTU6NTg6MjgAAAAATAAAAAgAAABgAAAADAAABBoAAABk////vgAAAGQAAAAAAAAAAQAADQwAAAABAAANDAAAAAEHAAAAAQAEAAAAAgAAAAEAAgACAAAATgAAAAIABQADAAAAYgMAAAMAAgACAAAAVwAAAAQABQADAAAAegMAAAcABQADAAAAkgMAABIAAgAGAAAAqgMAAAAAAAA2AAAAAQAAADIXAABkAAAAAAAAAAEAAAABAAAAAQAAAG0VAABkAAAAAAAAAAEAAAAOAAAAAQAAADoAAAABAAAAGAAAAAEAAABXR1M4NAAGAAMBAwABAAAABgAAABoBBQABAAAA/gMAABsBBQABAAAABgQAACgBAwABAAAAAgAAAAECBAABAAAADgQAAAICBAABAAAAHAAAAAAAAABIAAAAAQAAAEgAAAABAAAAPER1bW15IHRodW1ibmFpbCBpbWFnZSBkYXRhPv/tAS5QaG90b3Nob3AgMy4wADhCSU0EBAAAAAABEhwCAAACAAIcAngADkNvbW11bmljYXRpb25zHAJ6AAtJYW4gQnJpdHRvbhwCaQAOQ29tbXVuaWNhdGlvbnMcAlAAC0lhbiBCcml0dG9uHAJVAAxQaG90b2dyYXBoZXIcAm4AC0lhbiBCcml0dG9uHAJzAAxGcmVlRm90by5jb20cAgUADkNvbW11bmljYXRpb25zHAI3AAgyMDAyMDYyMBwCWgABIBwCXwABIBwCZQAOVW5pdGVkIEtpbmdkb20cAg8AA0JVUxwCFAAOQ29tbXVuaWNhdGlvbnMcAgoAATUcAhkADkNvbW11bmljYXRpb25zHAJ0ABppYW4gQnJpdHRvbiAtIEZyZWVGb3RvLmNvbQD/2wCEAAMCAwMDAgMDAwMEAwMEBQcFBQQEBQkGBwUHCgkLCwoJCgoLDRAOCwwPDAoKDhMODxAREhISCw0TFRMRFRAREhEBAwQEBQQFCAUFCBEMCgwREREREREREREREREREREREREREREREREREREREREREREREREREREREREREREREREREf/EAaIAAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKCwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoLEAACAQMDAgQDBQUEBAAAAX0BAgMABBEFEiExQQYTUWEHInEUMoGRoQgjQrHBFVLR8CQzYnKCCQoWFxgZGiUmJygpKjQ1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4eLj5OXm5+jp6vHy8/T19vf4+foRAAIBAgQEAwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBCBRCkaGxwQkjM1LwFWJy0QoWJDThJfEXGBkaJicoKSo1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoKDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uLj5OXm5+jp6vLz9PX29/j5+v/AABEIAFAAeAMBIgACEQEDEQH/2gAMAwEAAhEDEQA/APyqooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooA//Z`,"./images/tier-a/metadata/XMP.jpg":wl,"./images/tier-a/png/basn0g01.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgAQAAAABbAUdZAAAABGdBTUEAAYagMeiWXwAAAFtJREFUeJwtzLEJAzAMBdHr0gSySiALejRvkBU8gsGNCmFFB1Hx4IovqurSpIRszqklUwbnUzRXEuIRsiG/SyY9G0JzJSVei9qynm9qyjBpLp0pYW7pbzBl8L8fEIdJL9AvFMkAAAAASUVORK5CYII=`,"./images/tier-a/png/basn0g02.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgAgAAAAAcoT2JAAAABGdBTUEAAYagMeiWXwAAAB9JREFUeJxjYAhd9R+M8TCIUMIAU4aPATMJH2OQuQcAvUl/gYsJiakAAAAASUVORK5CYII=`,"./images/tier-a/png/basn0g04.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgBAAAAACT4cgpAAAABGdBTUEAAYagMeiWXwAAAEhJREFUeJxjYGAQFFRSMjZ2cQkNTUsrL2cgQwCV29FBjgAqd+ZMcgRQuatWkSOAyt29mxwBVO6ZM+QIoHLv3iVHAJX77h0ZAgAfFO4B6v9B+gAAAABJRU5ErkJggg==`,"./images/tier-a/png/basn0g08.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAAAAABWESUoAAAABGdBTUEAAYagMeiWXwAAAEFJREFUeJxjZGAkABQIyLMMBQWMDwgp+PcfP2B5MBwUMMoRkGdkonlcDAYFjI/wyv7/z/iH5nExGBQwyuCVZWQEAFDl/nE14thZAAAAAElFTkSuQmCC`,"./images/tier-a/png/basn0g16.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgEAAAAAAGgflrAAAABGdBTUEAAYagMeiWXwAAAF5JREFUeJzV0jEKwDAMQ1E5W+9/xtygk8AoezLVKgSj2Y8/OICnuFcTE2OgOoJgHQiZAN2C9kDKBOgW3AZCJkC3oD2QMgG6BbeBkAnQLWgPpExgP28H7E/0GTjPfwAW2EvYX64rn9cAAAAASUVORK5CYII=`,"./images/tier-a/png/basn2c08.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAABGdBTUEAAYagMeiWXwAAAEhJREFUeJzt1cEJADAMAkCF7JH9t3ITO0Qr9KH4zuErtA0EO4AKFPgcoO3kfUx4QIECD0qHH8KEBxQo8KB0OCOpQIG7cHejwAGCsfleD0DPSwAAAABJRU5ErkJggg==`,"./images/tier-a/png/basn2c16.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgEAIAAACsiDHgAAAABGdBTUEAAYagMeiWXwAAAOVJREFUeJzVlsEKgzAQRKfgQX/Lfrf9rfaWHgYDkoYmZpPMehiGReQ91qCPEEIAPi/gmu9kcnN+GD0nM1/O4vNad7cC6850KHCiM5fz7fJwXdEBYPOygV/o7PICeXSmsMA/dKbkGShD51xsAzXo7DIC9ehMAYG76MypZ6ANnfNJG7BAZx8uYIfOHChgjR4F+MfuDx0AtmfnDfREZ+8m0B+9m8Ao9Chg9x0Yi877jTYwA529WWAeerPAbPQoUH8GNNA5r9yAEjp7sYAeerGAKnoUyJ8BbXTOMxvwgM6eCPhBTwS8oTO/5kL+Xge7xOwAAAAASUVORK5CYII=`,"./images/tier-a/png/basn3p01.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgAQMAAABJtOi3AAAABGdBTUEAAYagMeiWXwAAAAZQTFRF7v8iImb/bBrSJgAAABVJREFUeJxj4AcCBjTiAxCgEwOkDgC7Hz/Bk4JmWQAAAABJRU5ErkJggg==`,"./images/tier-a/png/basn3p02.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgAgMAAAAOFJJnAAAABGdBTUEAAYagMeiWXwAAAANzQklUAQEBfC53ggAAAAxQTFRFAP8A/wAA//8AAAD/ZT8rugAAACJJREFUeJxj+B+6igGEGfAw8MnBGKugLHwMqNL/+BiDzD0AvUl/geqJjhsAAAAASUVORK5CYII=`,"./images/tier-a/png/basn3p04.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgBAMAAACBVGfHAAAABGdBTUEAAYagMeiWXwAAAANzQklUBAQEd/i1owAAAC1QTFRFIgD/AP//iAD/Iv8AAJn//2YA3QD/d/8A/wAAAP+Z3f8A/wC7/7sAAET/AP9E0rBJvQAAAEdJREFUeJxj6OgIDT1zZtWq8nJj43fvZs5kIEMAlSsoSI4AKtfFhRwBVO7du+QIoHEZyBFA5SopkSOAyk1LI0cAlbt7NxkCAODE6tEPggV9AAAAAElFTkSuQmCC`,"./images/tier-a/png/basn4a08.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAQAAADZc7J/AAAABGdBTUEAAYagMeiWXwAAADVJREFUeJxj/M/AwAGFnGg0MSKcLN8ZKAMsP4a+AaNhMBoGVDFgNBBHw4AqBowG4mgYUMMAAN8qIH3E64XIAAAAAElFTkSuQmCC`,"./images/tier-a/png/basn6a08.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAABGdBTUEAAYagMeiWXwAAAG9JREFUeJzt1jEKgDAMRuEnZGhPofc/VQSPIcTdxUV4HVLoUCj8H00o2YoBMF57fpz/ujODHXUFRwPKBqj5DVigB041HiJ9gFyCVOMbsEIPXNwuAHkgiJL/4qABNqB7QAeUPBAE2QAZUDZAfwEb8ABSIBqcFg+4TAAAAABJRU5ErkJggg==`,"./images/tier-a/svg/shapes_and_text.svg":Tl,"./images/tier-a/web/animated-avif.avif":El,"./images/tier-a/web/apng.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGQAAAAyCAMAAACd646MAAAABlBMVEUA/wD/AADRm0quAAAACGFjVEwAAAACAAAAAYSKo+YAAAAaZmNUTAAAAAAAAABkAAAAMgAAAAAAAAAAAAsD6AAAIMBffwAAACxJREFUWIXtzTEBAAAMAiDtX9oMe3ZBAdIHkUgkEolEIpFIJBKJRCKRSCQ3A8NiE4mJlBuzAAAAGmZjVEwAAAABAAAAZAAAADIAAAAAAAAAAAALA+gAALuztasAAAAgZmRBVAAAAAJYhe3BMQEAAADCoPVPbQ0PoAAAAACAPwMTugAB1UHFNwAAAABJRU5ErkJggg==`,"./images/tier-a/web/green.avif":`data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAAD5bWV0YQAAAAAAAAAvaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAFBpY3R1cmVIYW5kbGVyAAAAAA5waXRtAAAAAAABAAAAHmlsb2MAAAAARAAAAQABAAAAAQAAASEAAAAfAAAAKGlpbmYAAAAAAAEAAAAaaW5mZQIAAAAAAQAAYXYwMUNvbG9yAAAAAGppcHJwAAAAS2lwY28AAAAUaXNwZQAAAAAAAAACAAAAAgAAABBwaXhpAAAAAAMICAgAAAAMYXYxQ4EADAAAAAATY29scm5jbHgAAgACAAIAAAAAF2lwbWEAAAAAAAAAAQABBAECgwQAAAAnbWRhdAoJAAAAAAZ//MAgMhIQAMAAAAKAAAIDUu3nF/L+deA=`,"./images/tier-a/web/green.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGQAAAAyAQMAAACQ++z9AAAAA1BMVEUA/wA0XsCoAAAAD0lEQVQoFWNgGAWjYGgCAAK8AAEb3eOQAAAAAElFTkSuQmCC`,"./images/tier-a/web/transparent.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGQAAAAyAQMAAACQ++z9AAAAA1BMVEUAAACnej3aAAAAAXRSTlMAQObYZgAAAA9JREFUKM9jYBgFo2BoAgACvAABbZIddAAAAABJRU5ErkJggg==`,"./images/tier-a/web/webp-animated.webp":`data:image/webp;base64,UklGRkwBAABXRUJQVlA4WAoAAAASAAAACgAAHAAAQU5JTQYAAAAAAP//AABBTk1GWgAAAAAAAAAAAAoAABwAAOgDAABWUDhMQgAAAC8KAAcAFyAWTOb/hJzGOI7j/AeOBkWxrVRXO1CCFETw24corsn5ViaI6L+AoMgBO9CcLF51lQXOjyUjLuM2FRcMDUFOTUZaAAAAAQAABQAABgAAEAAA9AEAAFZQOExCAAAALwYABAAXIBBIUl5kfoFAkvIiMwsEkpgHmXn+A38VKIpsp0mj3jGBmu4vxwwyiYmI/k8AgJLV151VJfgHnnCbO2EgQU5NRlwAAAABAAABAAAGAAAPAADoAwAAVlA4TEQAAAAvBsADABcgEEhiHmR+gUCS8iIzCwSSmAeZef4DfxUoahvJud7+Q2LQXOW3z9XCPBQR/U8JOoxGow4J7k9/88PDw83TAw==`,"./images/tier-a/webp/alpha_filter_0_method_0.webp":eu,"./images/tier-a/webp/lossless1.webp":tu,"./images/tier-a/webp/test.webp":nu,"./images/tier-b/avif/colors-animated-8bpc.avif":`data:image/avif;base64,AAAALGZ0eXBhdmlzAAAAAGF2aWZhdmlzbXNmMWlzbzhtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAAD/wAAACcAAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAJYAAACWAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQAMAAAAABNjb2xybmNseAABAA0ABoAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAAtltb292AAAAeG12aGQBAAAAAAAAAOEeaPkAAAAA4R5o+QAAAB4AAAAAAAAABQABAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAACWXRyYWsAAABodGtoZAEAAAEAAAAA4R5o+QAAAADhHmj5AAAAAQAAAAAAAAAAAAAABQAAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAEAAAAAAlgAAAJYAAAAAACxlZHRzAAAAJGVsc3QBAAAAAAAAAQAAAAAAAAAFAAAAAAAAAAAAAQAAAAABvW1kaWEAAAAsbWRoZAEAAAAAAAAA4R5o+QAAAADhHmj5AAAAHgAAAAAAAAAFVcQAAAAAAChoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAbGliYXZpZgAAAAFhbWluZgAAABR2bWhkAAAAAQAAAAAAAAAAAAAAJGRpbmYAAAAcZHJlZgAAAAAAAAABAAAADHVybCAAAAABAAABIXN0YmwAAACVc3RzZAAAAAAAAAABAAAAhWF2MDEAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAlgCWAEgAAABIAAAAAAAAAAEKQU9NIENvZGluZwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY//8AAAAMYXYxQ4EADAAAAAATY29scm5jbHgAAQANAAaAAAAAEGNjc3QAAAAAfAAAAAAAABhzdHRzAAAAAAAAAAEAAAAFAAAAAQAAABxzdHNjAAAAAAAAAAEAAAABAAAABQAAAAEAAAAoc3RzegAAAAAAAAAAAAAABQAAACcAAABxAAAABQAAAB4AAAAZAAAAFHN0Y28AAAAAAAAAAQAAA/8AAAAUc3RzcwAAAAAAAAABAAAAAQAAANxtZGF0EgAKDgAAAAO8rKm18iAhoNCAMhMQAIOAAACAAAAA68WmLgwN0VFAEgAyIygE4EAAACNDMAAAQAAEAAAI5GaQkUd/bswFI5vBHMZ0y37gMiMoAuCAAACjRMAAAEgABAAAJmbJSe35/O0RIFSFz19JmBBbIDIjMAPCAACBRoyAAACQAAgAHzrN8rMpo3C2RLHZWpMfPFZgFMQSABoBqBIAMhowBkQJgAFGjIAAAJAACAAzocBgRoYgfc/0/BIAMhUwCAARMAFGjIAAAJAACACzLt4uzyA=`,"./images/tier-b/avif/repetition3.avif":ru,"./images/tier-b/corrupt/Bad_height.bmp":`data:image/bmp;base64,Qk2AAAAAAAAAAE4AAAAoAAAABgAAAP///38BAAgAAAAAADIAAAASCwAAEgsAAAYAAAAGAAAAAAAAAP///wD/AAAAAP8AAAAA/wD///8AAgICAgICAAACAgICAgIFAAMDAwMDAwUAAwMDAwMDBQAEBAQEBAQFAAQEBAQEBAUAAAA=`,"./images/tier-b/corrupt/Bad_shortfile.bmp":`data:image/bmp;base64,Qk0+BAAAAAAAAD4AAAAoAAAAfwAAAEAAAAABAAEAAAAAAAAEAAATCwAAEwsAAAIAAAAAAAAAAAAAAP///wAAAAFXAAAAAAAAAX8AAAAAAAKqqgAAAioAAqqrIiIiIgAABF8AAAAAAAAFXwAAAAAAiKqqAAiIigCIqq6IiIiIAAABVwAAAAAAAAF/AAAAAAACqqoAACKqACKqqyIioqIAAARdAAAAAAAABN8AAAAAAIiqqoCAiKoAiKqqiIiIiAAAAVcAAAAAAAABfwAAAAAAAqqqAAACqgACqqsiIiIiAAAEXwAAAAAAAAVfAAAAAACIqqoACIiKAIiqroiIiIgAAAFXAAAAAAAAAX8AAAAAACKq`,"./images/tier-b/corrupt/Bad_smile-incorrect-image-length.ico":`data:image/x-icon;base64,AAABAAEAICAQAAAAAAB0AQAAFgAAACgAAAAgAAAAQAAAAAEABAAAAAAAhgIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAACAAAAAgIAAgAAAAIAAgACAgAAAgICAAMDAwAAAAP8AAP8AAAD//wD/AAAA/wD/AP//AAD///8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAALu7u7sAAAAAAAAAAAAAC7u7u7u7u7AAAAAAAAAAALu7u7u7u7u7AAAAAAAAALu7u7u7u7u7u7sAAAAAAAu7u7u7u7u7u7u7sAAAAAC7u7u7sAAAALu7u7sAAAAAu7u7sAu7u7sAu7u7AAAAC7u7uwC7u7u7sAu7u7AAALu7u7ALu7u7u7sAu7u7AAC7u7uwu7u7u7u7sLu7uwAAu7u7C7u7u7u7u7sLu7sAC7u7uwu7u7u7u7u7C7u7sAu7u7sLu7u7u7u7uwu7u7ALu7u7u7u7u7u7u7u7u7uwC7u7u7u7u7u7u7u7u7u7sAu7u7u7u7u7u7u7u7u7u7ALu7u7u7ALu7uwC7u7u7uwC7u7u7sAALu7AAC7u7u7sAu7u7u7AAC7uwAAu7u7u7AAu7u7uwAAu7sAALu7u7sAALu7u7sAALu7AAC7u7u7AAC7u7u7AAC7uwAAu7u7uwAAC7u7u7ALu7uwC7u7u7AAAAC7u7u7u7u7u7u7u7sAAAAAu7u7u7u7u7u7u7u7AAAAAAu7u7u7u7u7u7u7sAAAAAAAu7u7u7u7u7u7uwAAAAAAAAC7u7u7u7u7uwAAAAAAAAAAC7u7u7u7u7AAAAAAAAAAAAAAu7u7uwAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/8A///4AB//4AAH/8AAA/+AAAH/AAAA/gAAAHwAAAA8AAAAOAAAABgAAAAYAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAAGAAAABgAAAAcAAAAPAAAAD4AAAB/AAAA/4AAAf/AAAP/4AAH//gAH///AP/ygAAAAQAA==`,"./images/tier-b/corrupt/Bad_width.bmp":`data:image/bmp;base64,Qk2AAAAAAAAAAE4AAAAoAAAA////fwYAAAABAAgAAAAAADIAAAASCwAAEgsAAAYAAAAGAAAAAAAAAP///wD/AAAAAP8AAAAA/wD///8AAgICAgICAAACAgICAgIFAAMDAwMDAwUAAwMDAwMDBQAEBAQEBAQFAAQEBAQEBAUAAAA=`,"./images/tier-b/corrupt/hpredict_cmyk.tiff":`data:image/tiff;base64,SUkqABAJAACAACBP+BQWDQeEQmFQuGQ2HQ+IRGJROEwSBgEIBCDRqFRyEx6ESCDyCRQYHwuSwWUwKSSiXR2XwkAgAAv94QWLBB/xgATcABGTwUEQah0KTUSkQUD0mBUGBUWn0wAU4AVCqwal0aC1SrV2j1qo0qpSp3zMAu+fACLCCdxp3wIIgB4ywFQYFwa6wW7wW8wK+gC9367XjCXrCwLAgC/4m/4vD4DH46CgWEPgHz57BGygAJt+02u2gB73AAPOWAB7XAGYOC6vDa2Da6BVnT2LYbfEbHWWHa7PdbjIcDE1aBPsFW8APQGz5/gnN53PwIYaHkXHUgCNaOf8mWbIAA3fwLwcDxwLveUAd4ExuDeuC+jvefw9/5+j3QZ8AyfPfnQJ7gUnx5s0mYUGe6IAOmnjtLifDTwa7Z6tOei4Ko9ELPY8iDQulT6w1Dytw+8UQvog57AY5B6gW/YEOQfQEJ8frnQJAycIEIDQuuuMJuwAB8tI66NRyuSWJAqkixHI8OPfDCmyZEjeqnJz0IEeTLoEezjoEekAIEfADuQeL9OK46ZiCX8Dxunh/R+059NI7TstJHaNJ8CK4oKCSDTugU8xAgs9gBPrSTwr9Bz5PSDUFKKDnkCEwTEAB6v65IEp8fIDORLafAOATNzNA4oRw0kHo0flRtPBbUNOeTSOQCAKoMCaDApWNaoLWCC1lW9E1sgVcIFXVgIQd4Ip8eAHOQecuUpTMXoEfQCOQe9nAAfEyAALxX1A0J+tJU0eW67dSWq0kfR5Ha41ZHh1rgC6DXcgoMINeSC3ggQLXegwM3zeqDXwg51gq5B3gdY0ToEeoDwDFktWofYBuQfYCU3iCZ2zA4wNDCLtzXHk3Y40591PHkhTmADqgAdKWA4g2WIKD2W5iguXIFmGZoMDaEHQC6fHWzSBHdSB4Sy0tqHuArkH4ASfHrTGEaWgYFs2QJPwOODQ3QAGPo0iy462AGRO3cyNbC61VtIdzTnIuASIMEqDbagoTbhtyDBGhBxA45Bzgknx1WQgWh6ZpEqYVK/COSAy0rOgR58UgR3xOmZVkfqzQ2+uNv1LQ0ebKAHNa00mv1TdSNHY0huJYGaDdWgoadYgwZIQa4SJ8cQKORv6fHbSZ48fSOnNRifDuQgifHxaKBHz4YAAJaPJ8rGoAD/jTSY6jWO0BzeQR5zHPtP71xtM7Z1NOZq4Cqg30oL9aDGCGbkG0CyfHMBrkHZah7eTSPmHr/bSmmP7JmT4fanSCtQAAOdqRMxwCAQO9Qni4S4kzR410AC4SQQTNO9ktUGzSQYbAuU07KBVksIsQYQIVSfDWZ+AAdbhgADycQPUAZPmlHIH6AF48Bnmk2IETM5A+IakCH84wxUPgAACYqACBqBxHuXW8lAuIAopAAevEk0kFCNQULiAM05lDtlZI0RwuL6ydE0IKIEAEKgADWJ+W9djhlWOEQjENU0Bluw6XJAYAhaibwULeg2Iaa3GF1h9FRio4AAQOelE8nkfTtk5jRJE08XjtxUR5JAuMkCNSWLiUUjR4y4r/I07I7YAIUyLlU9MgUJQADBAA/AAA2gAPzAAOY75b3TrONS8lCLw5flvjuTeYMkybsih5Ekm45zAFlkVIwgZAhPxQO3FqLE1ZKmkk4800kYjFGkPGRpWh227o8le60AAlnVhWAAKogQaiBPnB/PEgQ1wAO1AAOIADuAAPlYKAAdoAD+lzcehFp0vSbmpcIRYm6DXko+eHH158JXozRABNMnkngARga4aSjk3IwxfNIe4jQDjSJ9I0zmU7tCCjEbeQIU7bQggAF+QILJAnUg8IENsAAKacECn03qBKgSbz+LeTdLiEXCKscNQot6E3fk0LeaZx5b3JUUQOK80LnpvRgg0jyrwAJvF5Lia6MZpJSVAZoNdmgyGbAAFmyx1b5wABNIE2sHFQKe13AAzZtYAB0AAZ5C6N4AG0piqRVMqpNzRuEmGpEADTkItQIJAuNTVXpC/NCx+KZp5MFxm8VmT5py9lxpMjxXSd2dkFHCvYbS9AADKtgLxdwKAADYIEEQgTKgbECsC3OwAAAP27AAvRlVhGBMnABP8m7B0IuGNMwxCazmRMQhC8MpbFQvAAW1Zk0Nn6NzZpCjwopcS80lNIUEjjASCjoWCOCcYABurBGmsEYSsG2upAAD4gS7AWkCoDOWgIICBOnXpQFXC7LlLFJ7cuxSXEJn9umTdNzyTRrOQamS7d3aLDPs3N2kR25QFXO3OFEid1iEFHWoIc6exxKCG8U4a6exlJ5BCAAb5Are2Gr3coERAi5s2bSvu5SuG04oSodgt5c0xIRwlQIm6PmnITS4UtToAaZpnelh4nl4Lz3hO3SSgU4DaqNIKO0pw6yPDnKcOc8o3iPDXKcM0jS+5mSxcDj0ueP8G5ENNkQuauCbq6LnacnyrErGpSzlShtYslnpmOYosuWUDjfNDFzMBGrRTfR4e5O6VSCjxPKO88o7TyjlI8OY2Q4jyjdPKNU8AHQADjIECtxoAJymmZsaYDSWgAUq0HrdO5pigmmtOXNVVzjAWMKqW9NyzluoytsjSi2lieaerEae8uJCOImIKPI8o8DZDuPKOw2Q6dT6rPKNw2Q4T1swn1cI/099fa71/r5eBppxoTT6aYjiE7TmmLyjtBqYjRn9NGlw0yA9poHHfpc0mX6wrVNkPMwKYSCjwMC0Egu5tQm0G6R4dptBvGyGwatfD5QAW2O5nxCaukfTlJuUFH2+1A6+I4hEoKEzxoRKKjtkWizvk3IIjJWRnnpcPJ5tvEbYC+j0MCsrb/Fy+jvL6O0wI6y+joMCOUvo4S+jbLurR04AKXoRuGqqlRqV6IRVwalXSEU7mpKCam06ETxmpNdUpK6XSp0JjeAHo6Bx/mhT+l0py0yC+KSuVAdJTh6FQHkVAeJtBylQHNmkqA6CoeXr7PkgVKkGr0QarhBuvUh+iUWj60/Be/LwLmXlBp7vZ9+KLsglhZYgeE8NOawxK81EKHOSscZK+QkFGsSsZZVCBYEkUQgGuQCEAqzzzIhGssGkHyIWlXf2VefewaAEmcSIOkU/N+f9H6f1frIUQEBUAAAEDAAEAAAAgAAAAAQEDAAEAAAAgAAAAAgEDAAUAAAAiCgAAAwEDAAEAAAAFAAAABgEDAAEAAAAFAAAACgEDAAEAAAABAAAAEQEEAAEAAAAIAAAAEgEDAAEAAAABAAAAFQEDAAEAAAAFAAAAFgEDAAEAAAAgAAAAFwEEAAEAAAAICQAAGgEFAAEAAAASCgAAGwEFAAEAAAAaCgAAHAEDAAEAAAABAAAAKAEDAAEAAAACAAAAKQEDAAIAAAAAAAEAPQEDAAEAAAACAAAAPgEFAAIAAABcCgAAPwEFAAYAAAAsCgAATAEDAAEAAAABAAAAUgEDAAEAAAACAAAAAAAAAEgAAAABAAAASAAAAAEAAAAIAAgACAAIAAgAhetRAAAAgADD9agAAAAAAs3MTAAAAAABzcxMAAAAgADNzEwAAAAAAo/C9QAAAAAQNxqgAAAAAAIrhwoAAAAgAA==`,"./images/tier-b/exif/Landscape_1.jpg":iu,"./images/tier-b/exif/Landscape_2.jpg":au,"./images/tier-b/exif/Landscape_3.jpg":ou,"./images/tier-b/exif/Landscape_4.jpg":su,"./images/tier-b/exif/Landscape_5.jpg":cu,"./images/tier-b/exif/Landscape_6.jpg":lu,"./images/tier-b/exif/Landscape_7.jpg":uu,"./images/tier-b/exif/Landscape_8.jpg":du,"./images/tier-b/orient-sharp/Landscape_1.jpg":fu,"./images/tier-b/orient-sharp/Landscape_2.jpg":pu,"./images/tier-b/orient-sharp/Landscape_3.jpg":mu,"./images/tier-b/orient-sharp/Landscape_4.jpg":hu,"./images/tier-b/orient-sharp/Landscape_5.jpg":gu,"./images/tier-b/orient-sharp/Landscape_6.jpg":_u,"./images/tier-b/orient-sharp/Landscape_7.jpg":vu,"./images/tier-b/orient-sharp/Landscape_8.jpg":yu,"./images/tier-b/png-formats/001.opaque.monob.png":bu,"./images/tier-b/png-formats/004.opaque.gray16be.png":xu,"./images/tier-b/png-formats/006.opaque.pal8.png":Su,"./images/tier-b/png-formats/007.opaque.rgb24.png":Cu,"./images/tier-b/png-formats/008.opaque.rgba.png":wu,"./images/tier-b/png-formats/010.opaque.rgba64be.png":Tu,"./images/tier-b/png-formats/011.transparent.ya8.png":Eu,"./images/tier-b/png-formats/013.transparent.rgba.png":ed,"./images/tier-b/png-formats/015.colorkey.ya8.png":td,"./images/tier-b/png-formats/018.colorkey.rgba.png":nd,"./images/tier-b/png-formats/019.colorkey.rgba64be.png":rd,"./images/tier-b/rotations/img-001.avif":id,"./images/tier-b/rotations/img-001.jpg":ad,"./images/tier-b/rotations/img-001.png":od,"./images/tier-b/rotations/img-001.webp":sd,"./images/tier-b/stress/AR-ar-test.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAMAAABrrFhUAAABbmlDQ1BpY2MAACiRdZG7S0JxFMc/amGU4ZBQhIODPQaFKIjGssFFQswgq0Wvr8DH5V4lpDVoaRAaopZeQ/9BrUFrQRAUQURra68l5HauCkroufzu+fD9ne/h3HPBGsopeb1nHvKFkhYJBjyrsTWP/R0Lw7iYwB1XdHUhHA7RNX4epVriwW/26l7XMQaSKV0BS5/wrKJqJWGZhtBWSTV5T9ilZONJ4RNhnyYDCt+aeqLBbyZnGvxlshaNLILV7OnJtHGijZWslheeFPbmc2WlOY/5JY5UYWVZ8qgcNzoRggTwkKDMJjlK+CUXZGedfVN13xJF8SjyVqmgiSNDVrw+UcvSNSU5LXpKnhwVc+//96mnZ6Yb3R0B6H01jM8xsO9DrWoYv6eGUTsD2wtcF1r+ouxp7lv0akvzHoNzBy5vWlriAK52YeRZjWvxumSTY02n4eMCBmMwdA/9641dNe85f4LotvyiOzg8gnGpd278ASieaBwZywVTAAAACXBIWXOiFS48AAAAAQHhTTfXAAABvFBMVEUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwwcT5+fn4+Pj4+Pj29vb39/f19fX29vb09PT19fUAZzYAZjYAZjYAZjYAaDcQXzQAAAAEk1IIjlE+dUqgKCjU8ObY7eXY7uUAAAAAikgAi0oAjEoAjUsAjkoAjksAj0sAj0wAkEsAkEwAkk0NAgIOAgIOhkkOh0kOi0sPAgIPAwMQAgIQhUgVg0gqd0QzcEE0ckM1cUM1ckI1ckM2cUOePzSfGB6fPzSfQzagGB6gGR6hPjPIKCzKKS3KKi7LKS3LKi7MKC3MKS3OJy3ZHCXZHCbaIivcHijcMTncMjrdMTrdMjrdMjvdMzvdNT7eHyneMjvgHyriIy3jHSrjHirjISzjIy3kHSrkIy3nwsH2ycv2ycz2ysz2ys32y832y87///98S6+5AAAAS3RSTlMAAQIDBAUGBwoLDQ4QExQWGBocHh8iIyUoKSstLzEzNDc5Oj0+QEJERkhJTE5PUlNVV1np6err7Ozt7e7u+vv8/f39/v7+/v7+/v78RFrSAAAHG0lEQVR42u2dQW/bVhCEd5a0K4dxIiUp0IOTCPol7bk/sr+ph6KHooeiQFsgNiXbaYIi5k4PpGQ7sSiJImOuuJ8vSWAS2uHsvMdHhU8kCIIgCIIgCIIgCIIgCIIgCIIgCIIgCIIgCIIgCIIgCIIgCIIgCILggEAHv9kX2F5Z8KgAtxIB21WP6sdT+eXPJg2wRfkQAAJ4MgFFSCEprJcAG+uHKEoB4MoBLAWgVUZoJgAEUACqlRUcNYBQzEga6xTApvpVgQR3ewD9d/9tB7AgzWoUSDfUn0BVAWipgB8BSCGNhJmgINhAAAgSRaKAKlC6wEMQshSApJoREMp6BdJ6/wMpVKEKhUolgYcEIMVoBGiCG6itU6DWAVBNoEtWHuhxG/BWANLMABOxRNaPBGldPGpZfaJJpYDK7VCInlYvIqQYaWZmBcp/0EIetkBdCyigUE00rTQopwLouQNYTgLMrLACNyJCNag1aYEEgGr6/dzv3d7PNySQcN0l07opEABVTfT01K8AK+uuye+aDAAUUFVNpnJ84VWAhEoalHg4A7R2EKgkWEyziVsHqFaF7NgCZdaVPSCL2dhrF1QdsDa405q74PIWUFVF8reFXPt1QHlD/+BAqDURgHIyqCoi+Wxy6lQAKGT93fyGewFAABURyZ0moVaXf+dhUMq7P6yUc5qEy7u4dRLoprUSQKsjfSbhKv/RZD3g/gTCZRLec/FuDriVYfmnfDaZ+GuBDRmxRQ/d/iWfnr50GAL7CPDZwYszj0mIxgLgi0dC770lITb0QbrrCf3OCRuH4OcKOEzCVgWQfOYvCfcR4MspVO4pCTetY2uTk76fnj49FAekjY5azORoPpgMgO8kRBcOEMnf3OjFQBywRoGzbDJoAQ4lCdPmhx5GEuoex+Z+14pbcYBI/rY4vhiwAw4iCfcTQN5Pe//ckJ0KIIvZq8lwM6DMAbm5HrIA3pNQ9z9FPs1Oh+wAkcVU/K6SaRsnWXh9ctqWAJLPXp0OuAVcJ6G2dJ7c67do2hJAFlOf3yVrTQCvSZi2d6p89sfRX0MWQPKz30j2oqzl/xjjVxVALn/4c/Gp0F5d4d+/pgByecb5fzbYFhCRq6nIBxuwADI/M18KtN6w17PJWIcsgMxfn2Q6ZAHk6u34iQ42A9wlYRcCuErCbrzqKAk7+ph+krCrT+kmCdOuTuwlCTsTQOav+5GEeJwWEJErF0nY5Sd0kYSdfkAPSZh2enYHSditAL1JwkdqARG5evPtBEMWQGzU79cPddwCki2uFzZgAbL88vJmwCGYXV7NPw14GMzO/817Xn+nAmTn73tff5ejQLb42P/6O3RAll/O+19/dw5wkH+dOsBD/nXpgOz844WL+jsSILv8+K4v9fMRWiA7v577uP7dOCDLP7ipvwsHZBdXfurvQIDs/KOj+ttvgT7l32M4wFP+deEAV/nXgQNO3l3nNzJcAXD5q3l7CX+bAtjTF78k3rYhaFEAO3mOH3tX4E9fLQTtm7G/XThadABPniUO62/NARw9O5IBC2BHTutvqQXs5AV81t+OA2w09lp/Kw7gyfPEa/1tOICjZ6kMWIC+5x86bgHH+deKA+xo7Lr+fR3gOv9acIDv/NtfAL/zv3ZawEaTRAYsgB29UBmwAByND6D+5gJwNE4OoP7GIWhHzw6i/m0cQN/518nj8cPIv+YC2PH4UOrfQoAvN6qzE0f5xw090OBK2uhA8q9hC9joJQ6n/t0dYEcvDqn+DQ7gF/t32/HEV/7xto5GLfDZq2hc5d+DFezcAvfEc5l/9a82Snc5gcf84z5vlWXFsv70ORxe/3s17OIArk6wyj+H6z+rz7/zvsNcbl9O83b/c2/YLq//2h3otX4WeWsfr+tfyxJ23ny9Ooo0M8/zPzOrCuFOu86W2zeLkTQTsXTidP5nRtKEXDMfqM0AodDMCrFjt+u/hZlVpeyaARSjGc3M0onb9X+zsooGowBpShoKPHG8/lEUZROsmwqs72wg0VQ1SZLkO4UoE0oi27yl8rGBiBSCAibk30VRFGY3VjysQFo7ghSgQeSfJFFd7WEuvf4yKJdDn5mZldWTBXceBkVooAlMREhVhVZ7Mff+9o9C0mhmhRVlBtB2zwCICWClFxTqpP5bBcoAL1PQ1vVuWn8iW8UhdLkFb/8dUM17jNUwVhgbtQCq+pWEqd25/uh1BNzpAhqNy6nA7g4oFVABAXNy/e95YBWG6+8FsGFAgUKhutrA3MeEeKmA0IzGmvo3FQQBFICu/O/EAVUXVHOgmsnLpnogEKhotYe3r3UQiomx/uHQ5pIgS/97McBdC3DTs7EtCqrq9jEHuH8vWymxpwCr3/K1IlC7ErirAP7K36r4IAiCIAiCIAiCIAiCIAiCIAiCIAiCIAiCIAiCIAiCIAiCIAiCIDhA/gdfFy88GdI7+gAAAABJRU5ErkJggg==`,"./images/tier-b/stress/JP-konnichiwa.png":cd,"./images/tier-b/stress/SC-test.png":ld,"./images/tier-b/stress/large.png":ud,"./images/tier-b/stress/moss.jpg":dd,"./images/tier-b/stress/pngtest_16bit.png":fd,"./images/tier-b/stress/unpremult.png":pd,"./images/tier-c/dng/574-purple-cast.dng":md,"./images/tier-c/pixls/RAW_OLYMPUS_C5050Z.ORF":hd,"./images/tier-c/pixls/RX700064.ARW":gd,"./images/tier-c/raw/DSC_0073.NEF":_d});function wd(e,t){let n=t.replace(/\\/g,`/`),r=Cd[`./images/${e}/${n}`];if(!r)throw Error(`Missing fixture asset URL for ${e}/${n}`);return r}function Td(e){return{kind:`directory`,name:e,getDirectoryHandle:()=>Promise.reject(Error(`Not implemented`)),getFileHandle:()=>Promise.reject(Error(`Not implemented`)),removeEntry:()=>Promise.reject(Error(`Not implemented`)),resolve:()=>Promise.reject(Error(`Not implemented`)),keys:async function*(){},values:async function*(){},entries:async function*(){},isSameEntry:()=>Promise.resolve(!1)}}function Ed(e,t){let n=xd(t),r=bd(n),i=wd(e,t);return{kind:`file`,name:n,getFile:async()=>{let e=await(await fetch(i)).blob();return new File([await e.arrayBuffer()],n,{type:r,lastModified:17e11})},isSameEntry:()=>Promise.resolve(!1)}}function ef(e,t){let n=xd(e.dest);return{id:`fixture-${e.sha256.slice(0,12)}`,name:n,path:t,relativePath:t?`${t}/${n}`:n,fileInfo:{name:n,size:e.size,type:bd(n),lastModified:17e11},fileHandle:Ed(e.tier,e.dest)}}function tf(e,t,n){if(!n)return e;let r=t.get(n);if(r)return r;let i=n.split(`/`),a=``,o=e;for(let e of i){a=a?`${a}/${e}`:e;let n=t.get(a);if(n){o=n;continue}let r={name:e,path:a,handle:Td(e),images:[],children:[],imageCount:0};o.children.push(r),t.set(a,r),o=r}return o}function nf(e,t=``){let n=t.replace(/\\/g,`/`).replace(/\/$/,``),r=n?xd(n):`Fixtures`,i={name:r,path:``,handle:Td(r),images:[],children:[],imageCount:0},a=new Map([[``,i]]);for(let t of yd(e)){let e=t.dest.replace(/\\/g,`/`);if(n&&e!==n&&!e.startsWith(`${n}/`))continue;let r=Sd(n?e.slice(n.length).replace(/^\//,``):e),o=r===`.`?``:r;tf(i,a,o).images.push(ef(t,o));let s=o;for(;;){let e=a.get(s);if(!e)break;e.imageCount+=1;let t=s.lastIndexOf(`/`);if(t===-1)break;s=s.slice(0,t)}}return i}var rf=`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
`,af=e=>e instanceof HTMLElement?e.isContentEditable?!0:e.closest(`button, [data-ui], a, input, textarea, select, [role="button"]`)!==null:!1,of=e=>({"on:keydown":t=>{t.target===t.currentTarget&&(t.key===`Enter`||t.key===` `)&&(t.preventDefault(),t.stopPropagation(),e())}}),sf=(e,t)=>({tabindex:0,"aria-label":e,...of(t)}),cf=(e,{stopPropagation:t=!0}={})=>({"on:mousedown":n=>{n.button===0&&(t&&n.stopPropagation(),e())},"on:click":e=>{e.preventDefault(),t&&e.stopPropagation()},"on:keydown":n=>{n.repeat||n.key!==`Enter`&&n.key!==` `||(n.preventDefault(),t&&n.stopPropagation(),e())}}),lf=(e,{mode:t=`click`,disabled:n,stopPropagation:r=!1,onBefore:i}={})=>{let a=()=>{n?.()||(i?.(),e())};if(t===`press`){let e=cf(a,{stopPropagation:r}),t=!1;return{"on:mousedown":r=>{n?.()||r.button===0&&(t=!0,e[`on:mousedown`](r))},"on:click":i=>{n?.()?(i.preventDefault(),r&&i.stopPropagation()):t?(t=!1,e[`on:click`](i)):(r&&i.stopPropagation(),a())},"on:keydown":t=>{n?.()||e[`on:keydown`](t)}}}return{"on:click":t=>{n?.()||(r&&t.stopPropagation(),i?.(),e())}}},uf=[`--shadow-clearance`,`--blueprint-viewer-surface`,`--glass-rim`,`--glass-rim-strong`,`--glass-specular`,`--glass-lens-shadow`],df=[`action`,`quiet`,`choice`,`switch`],ff=[`app`,`viewer`],pf=(e,t)=>{let n=`--ui-${e}-${t}`;return`
    --_fg: var(${n}-rest-fg);
    --_bg: var(${n}-rest-bg);
    --_border: var(${n}-rest-border);
    --_shadow: var(${n}-rest-shadow);
    --_image: var(${n}-rest-image);
    --_hover-fg: var(${n}-hover-fg);
    --_hover-bg: var(${n}-hover-bg);
    --_hover-border: var(${n}-hover-border);
    --_hover-shadow: var(${n}-hover-shadow);
    --_hover-image: var(${n}-hover-image);
    --_press-fg: var(${n}-press-fg);
    --_press-bg: var(${n}-press-bg);
    --_press-border: var(${n}-press-border);
    --_press-shadow: var(${n}-press-shadow);
    --_press-image: var(${n}-press-image);
    --_selected-fg: var(${n}-selected-fg);
    --_selected-bg: var(${n}-selected-bg);
    --_selected-border: var(${n}-selected-border);
    --_selected-shadow: var(${n}-selected-shadow);
    --_selected-image: var(${n}-selected-image);
    --_selected-hover-fg: var(${n}-selected-hover-fg);
    --_selected-hover-bg: var(${n}-selected-hover-bg);
    --_selected-hover-border: var(${n}-selected-hover-border);
    --_selected-hover-shadow: var(${n}-selected-hover-shadow);
    --_selected-hover-image: var(${n}-selected-hover-image);
    --_selected-press-fg: var(${n}-selected-press-fg);
    --_selected-press-bg: var(${n}-selected-press-bg);
    --_selected-press-border: var(${n}-selected-press-border);
    --_selected-press-shadow: var(${n}-selected-press-shadow);
    --_selected-press-image: var(${n}-selected-press-image);
    --_disabled-fg: var(${n}-disabled-fg);
    --_disabled-bg: var(${n}-disabled-bg);
    --_disabled-border: var(${n}-disabled-border);
    --_disabled-shadow: var(${n}-disabled-shadow);
    --_disabled-image: var(${n}-disabled-image);
    --_focus-color: var(${n}-focus-color);
    --_focus-width: var(${n}-focus-width);
    --_focus-offset: var(${n}-focus-offset);
    --_focus-style: var(${n}-focus-style);
    --_radius: var(${n}-radius);
    --_border-width: var(${n}-border-width);
    --_border-style: var(${n}-border-style);
    --_gap: var(${n}-gap);
    --_icon-size: var(${n}-icon-size);
    --_font-family: var(${n}-font-family);
    --_font-weight: var(${n}-font-weight);
    --_letter-spacing: var(${n}-letter-spacing);
    --_text-transform: var(${n}-text-transform);
    --_duration: var(${n}-duration);
    --_easing: var(${n}-easing);
  `},mf=(e,t)=>{let n=`--ui-${e}-${t}`;return`
    --_pad-x: var(${n}-pad-x);
    --_pad-y: var(${n}-pad-y);
    --_min-height: var(${n}-min-height);
    --_font-size: var(${n}-font-size);
  `},hf=()=>ff.flatMap(e=>df.map(t=>{let n=t===`switch`?`[data-ui="switch"][data-ui-surface="${e}"]`:`[data-ui="button"][data-ui-role="${t}"][data-ui-surface="${e}"]`,r=t===`switch`?mf(e,t):``;return`${n} { ${pf(e,t)}${r} }`})).join(`
`),gf=e=>e===`sm`?`
      --_min-height: 28px;
      --_pad-x: 10px;
      --_pad-y: 5px;
    `:e===`lg`?`
      --_min-height: 48px;
      --_pad-x: 26px;
      --_pad-y: 13px;
      --_font-size: 16px;
    `:e===`icon`?`
      width: var(--_min-height);
      height: var(--_min-height);
      min-width: 0;
      min-height: 0;
      padding: 0;
    `:``,_f=(e,t,n,r)=>`${mf(e,t)}${gf(n)}${r??``}`,vf=`color var(--_duration) var(--_easing),
      background-color var(--_duration) var(--_easing),
      background-image var(--_duration) var(--_easing),
      border-color var(--_duration) var(--_easing),
      box-shadow var(--_duration) var(--_easing)`,yf=()=>`
  ${hf()}

  [data-ui="button"],
  [data-ui="switch"] {
    appearance: none;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--_fg);
    background-color: var(--_bg);
    background-image: var(--_image);
    border: var(--_border-width) var(--_border-style) var(--_border);
    border-radius: var(--_radius);
    box-shadow: var(--_shadow);
    line-height: 1;
    cursor: pointer;
    outline: none;
    font-family: var(--_font-family);
    font-size: var(--_font-size);
    font-weight: var(--_font-weight);
    letter-spacing: var(--_letter-spacing);
    text-transform: var(--_text-transform);
    transition: ${vf};
  }

  :where([data-ui="button"], [data-ui="switch"]) {
    gap: var(--_gap);
    min-height: var(--_min-height);
    padding: var(--_pad-y) var(--_pad-x);
  }

  [data-ui="button"] svg {
    flex-shrink: 0;
    width: var(--_icon-size);
    height: var(--_icon-size);
  }

  [data-ui="button"][data-ui-slot="overlay"][data-ui-surface] {
    transition: none;
    --_fg: var(--ui-overlay-rest-fg);
    --_bg: var(--ui-overlay-rest-bg);
    --_border: var(--ui-overlay-rest-border);
    --_shadow: var(--ui-overlay-rest-shadow);
    --_image: var(--ui-overlay-rest-image);
    --_hover-fg: var(--ui-overlay-hover-fg);
    --_hover-bg: var(--ui-overlay-hover-bg);
    --_hover-border: var(--ui-overlay-hover-border);
    --_hover-shadow: var(--ui-overlay-hover-shadow);
    --_hover-image: var(--ui-overlay-hover-image);
    --_press-fg: var(--ui-overlay-press-fg);
    --_press-bg: var(--ui-overlay-press-bg);
    --_press-border: var(--ui-overlay-press-border);
    --_press-shadow: var(--ui-overlay-press-shadow);
    --_press-image: var(--ui-overlay-press-image);
    --_selected-fg: var(--ui-overlay-selected-fg);
    --_selected-bg: var(--ui-overlay-selected-bg);
    --_selected-border: var(--ui-overlay-selected-border);
    --_selected-shadow: var(--ui-overlay-selected-shadow);
    --_selected-image: var(--ui-overlay-selected-image);
    --_selected-hover-fg: var(--ui-overlay-selected-hover-fg);
    --_selected-hover-bg: var(--ui-overlay-selected-hover-bg);
    --_selected-hover-border: var(--ui-overlay-selected-hover-border);
    --_selected-hover-shadow: var(--ui-overlay-selected-hover-shadow);
    --_selected-hover-image: var(--ui-overlay-selected-hover-image);
    --_selected-press-fg: var(--ui-overlay-selected-press-fg);
    --_selected-press-bg: var(--ui-overlay-selected-press-bg);
    --_selected-press-border: var(--ui-overlay-selected-press-border);
    --_selected-press-shadow: var(--ui-overlay-selected-press-shadow);
    --_selected-press-image: var(--ui-overlay-selected-press-image);
  }

  [data-ui="button"][data-ui-selected="true"],
  [data-ui="switch"][data-ui-selected="true"] {
    color: var(--_selected-fg);
    background-color: var(--_selected-bg);
    background-image: var(--_selected-image);
    border-color: var(--_selected-border);
    box-shadow: var(--_selected-shadow);
  }

  @media (hover: hover) and (pointer: fine) {
    [data-ui="button"]:hover:not(:disabled):not([data-ui-selected="true"]),
    [data-ui="switch"]:hover:not(:disabled):not([data-ui-selected="true"]) {
      color: var(--_hover-fg);
      background-color: var(--_hover-bg);
      background-image: var(--_hover-image);
      border-color: var(--_hover-border);
      box-shadow: var(--_hover-shadow);
    }

    [data-ui="button"][data-ui-selected="true"]:hover:not(:disabled),
    [data-ui="switch"][data-ui-selected="true"]:hover:not(:disabled) {
      color: var(--_selected-hover-fg);
      background-color: var(--_selected-hover-bg);
      background-image: var(--_selected-hover-image);
      border-color: var(--_selected-hover-border);
      box-shadow: var(--_selected-hover-shadow);
    }
  }

  [data-ui="button"]:active:not(:disabled):not([data-ui-selected="true"]),
  [data-ui="switch"]:active:not(:disabled):not([data-ui-selected="true"]) {
    color: var(--_press-fg);
    background-color: var(--_press-bg);
    background-image: var(--_press-image);
    border-color: var(--_press-border);
    box-shadow: var(--_press-shadow);
  }

  [data-ui="button"][data-ui-selected="true"]:active:not(:disabled),
  [data-ui="switch"][data-ui-selected="true"]:active:not(:disabled) {
    color: var(--_selected-press-fg);
    background-color: var(--_selected-press-bg);
    background-image: var(--_selected-press-image);
    border-color: var(--_selected-press-border);
    box-shadow: var(--_selected-press-shadow);
  }

  [data-ui="button"]:disabled,
  [data-ui="switch"]:disabled {
    color: var(--_disabled-fg);
    background-color: var(--_disabled-bg);
    background-image: var(--_disabled-image);
    border-color: var(--_disabled-border);
    box-shadow: var(--_disabled-shadow);
    cursor: not-allowed;
    opacity: 0.62;
  }

  [data-ui="button"]:focus-visible,
  [data-ui="switch"]:focus-visible {
    outline: var(--_focus-width) var(--_focus-style) var(--_focus-color);
    outline-offset: var(--_focus-offset);
  }

  [data-ui="switch"] {
    --_switch-width: var(--ui-app-switch-width, 40px);
    --_switch-height: var(--ui-app-switch-height, 22px);
    --_switch-knob-size: var(--ui-app-switch-knob-size, 18px);
    --_knob: var(--ui-app-switch-knob);
    --_knob-checked: var(--ui-app-switch-knob-checked);
    --_inner-height: max(0px, calc(var(--_switch-height) - (2 * var(--_border-width))));
    --_knob-fit: min(var(--_switch-knob-size), max(0px, calc(var(--_inner-height) - 2px)));
    --_knob-inset: max(1px, calc((var(--_inner-height) - var(--_knob-fit)) / 2));
    position: relative;
    width: var(--_switch-width);
    height: var(--_switch-height);
    min-height: var(--_switch-height);
    padding: 0;
    flex-shrink: 0;
    border-radius: var(--_radius);
  }

  [data-ui="switch"][data-ui-surface="viewer"] {
    --_switch-width: var(--ui-viewer-switch-width, 40px);
    --_switch-height: var(--ui-viewer-switch-height, 22px);
    --_switch-knob-size: var(--ui-viewer-switch-knob-size, 18px);
    --_knob: var(--ui-viewer-switch-knob);
    --_knob-checked: var(--ui-viewer-switch-knob-checked);
  }

  [data-ui="switch"]::after {
    content: '';
    position: absolute;
    top: 50%;
    left: var(--_knob-inset);
    width: var(--_knob-fit);
    height: var(--_knob-fit);
    border-radius: inherit;
    background: var(--_knob);
    box-shadow: 0 2px 6px var(--shadow);
    transform: translateY(-50%);
    transition: transform var(--_duration) var(--_easing), background-color var(--_duration) var(--_easing);
    pointer-events: none;
  }

  [data-ui="switch"][data-ui-selected="true"]::after {
    background: var(--_knob-checked);
    transform: translate(
      calc(var(--_switch-width) - var(--_knob-fit) - (2 * var(--_knob-inset)) - (2 * var(--_border-width))),
      -50%
    );
  }

  @media (prefers-reduced-motion: reduce) {
    [data-ui="button"],
    [data-ui="switch"],
    [data-ui="switch"]::after {
      transition: none;
    }
  }

  @media (forced-colors: active) {
    [data-ui="button"],
    [data-ui="switch"] {
      color: ButtonText;
      background-color: ButtonFace;
      background-image: none;
      border-color: ButtonText;
    }
    [data-ui="button"][data-ui-selected="true"],
    [data-ui="switch"][data-ui-selected="true"] {
      color: HighlightText;
      background-color: Highlight;
      border-color: Highlight;
    }
    [data-ui="button"]:focus-visible,
    [data-ui="switch"]:focus-visible {
      outline-color: Highlight;
      box-shadow: none;
    }
    [data-ui="button"]:disabled,
    [data-ui="switch"]:disabled {
      border-color: GrayText;
      color: GrayText;
    }
  }
`,bf=`gallery-control-recipe`,xf=()=>{if(typeof document>`u`)return;let e=document.getElementById(bf),t=yf();if(e instanceof HTMLStyleElement){e.textContent=t;return}let n=document.createElement(`style`);n.id=bf,n.textContent=t,document.head.append(n)};xf();var Sf=e=>typeof e==`function`?e():e===!0,Cf=({label:e,onClick:t,appearance:n=`action`,surface:r=`app`,size:i=`md`,disabled:a,selected:o,selection:s,title:c,expanded:l,bracket:u,describedBy:d,slot:f,activation:p=`click`,stopPropagation:m=!1,onBefore:h,type:g=`button`,css:_,ref:v,children:y})=>{let b=lf(t,{mode:p,disabled:()=>Sf(a),stopPropagation:m,onBefore:h}),x=o===void 0?void 0:()=>Sf(o),S=s??(o===void 0?void 0:`pressed`);return W(`button`,{type:g,"data-ui":`button`,"data-ui-role":n,"data-ui-surface":r,"data-ui-size":i,"data-terminal-bracket":u?`true`:void 0,"data-ui-slot":f,"attr:aria-describedby":d,"attr:data-ui-selected":x,role:S===`checked`?`checkbox`:void 0,"aria-pressed":S===`pressed`?x:void 0,"aria-checked":S===`checked`?x:void 0,"attr:aria-current":S===`current`?()=>x?.()?`true`:void 0:void 0,"aria-label":e,title:c??(i===`icon`?e:void 0),"aria-expanded":l===void 0?void 0:()=>Sf(l),"prop:disabled":()=>Sf(a),css:_f(r,n,i,_),ref:v,...b},y??e)},wf=({size:e=`sm`,selection:t=`pressed`,...n})=>W(Cf,{appearance:`choice`,size:e,selection:t,...n}),G=({appearance:e=`quiet`,size:t=`icon`,children:n,...r})=>W(Cf,{appearance:e,size:t,...r},n),Tf=({label:e,checked:t,onToggle:n,disabled:r,surface:i=`app`})=>{let a=()=>Sf(t),o=lf(n,{mode:`click`,disabled:()=>Sf(r)});return W(`label`,{css:`
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 0;
        cursor: pointer;
        font-size: 13px;
        color: var(--text-primary);
      `},W(`span`,null,e),W(`button`,{type:`button`,"data-ui":`switch`,"data-ui-surface":i,role:`switch`,"aria-label":e,"aria-checked":a,"attr:data-ui-selected":a,"prop:disabled":()=>Sf(r),...o}))};function Ef(e){switch(e){case`dng`:case`arw`:case`cr2`:case`nef`:case`orf`:case`sr2`:return!0;default:return!1}}var ep=32768,tp=512e3;function np(e){return Math.min(e,tp)}var rp={0:`GPS Version ID`,1:`GPS Latitude Ref`,2:`GPS Latitude`,3:`GPS Longitude Ref`,4:`GPS Longitude`,5:`GPS Altitude Ref`,6:`GPS Altitude`,7:`GPS Time Stamp`,8:`GPS Satellites`,9:`GPS Status`,10:`GPS Measure Mode`,11:`GPS DOP`,12:`GPS Speed Ref`,13:`GPS Speed`,14:`GPS Track Ref`,15:`GPS Track`,16:`GPS Img Direction Ref`,17:`GPS Img Direction`,18:`GPS Map Datum`,19:`GPS Dest Latitude Ref`,20:`GPS Dest Latitude`,21:`GPS Dest Longitude Ref`,22:`GPS Dest Longitude`,23:`GPS Dest Bearing Ref`,24:`GPS Dest Bearing`,25:`GPS Dest Distance Ref`,26:`GPS Dest Distance`,27:`GPS Processing Method`,28:`GPS Area Information`,29:`GPS Date Stamp`,30:`GPS Differential`,31:`GPS Horizontal Positioning Error`},ip={1:`Interop Index`,2:`Interop Version`,4096:`Related Image File Format`,4097:`Related Image Width`,4098:`Related Image Height`},ap={254:`Subfile Type`,255:`Old Subfile Type`,256:`Image Width`,257:`Image Height`,258:`Bits Per Sample`,259:`Compression`,262:`Photometric Interpretation`,263:`Thresholding`,264:`Cell Width`,265:`Cell Length`,266:`Fill Order`,269:`Document Name`,270:`Image Description`,271:`Make`,272:`Model`,273:`Strip Offsets`,274:`Orientation`,277:`Samples Per Pixel`,278:`Rows Per Strip`,279:`Strip Byte Counts`,280:`Min Sample Value`,281:`Max Sample Value`,282:`X Resolution`,283:`Y Resolution`,284:`Planar Configuration`,285:`Page Name`,286:`X Position`,287:`Y Position`,288:`Free Offsets`,289:`Free Byte Counts`,290:`Gray Response Unit`,291:`Gray Response Curve`,292:`T4Options`,293:`T6Options`,296:`Resolution Unit`,297:`Page Number`,300:`Color Response Unit`,301:`Transfer Function`,305:`Software`,306:`Modify Date`,315:`Artist`,316:`Host Computer`,317:`Predictor`,318:`White Point`,319:`Primary Chromaticities`,320:`Color Map`,321:`Halftone Hints`,322:`Tile Width`,323:`Tile Length`,324:`Tile Offsets`,325:`Tile Byte Counts`,326:`Bad Fax Lines`,327:`Clean Fax Data`,328:`Consecutive Bad Fax Lines`,330:`Sub IFD`,332:`Ink Set`,333:`Ink Names`,334:`Numberof Inks`,336:`Dot Range`,337:`Target Printer`,338:`Extra Samples`,339:`Sample Format`,340:`S Min Sample Value`,341:`S Max Sample Value`,342:`Transfer Range`,343:`Clip Path`,344:`X Clip Path Units`,345:`Y Clip Path Units`,346:`Indexed`,347:`JPEG Tables`,351:`OPI Proxy`,400:`Global Parameters IFD`,401:`Profile Type`,402:`Fax Profile`,403:`Coding Methods`,404:`Version Year`,405:`Mode Number`,433:`Decode`,434:`Default Image Color`,435:`T82Options`,437:`JPEG Tables`,512:`JPEG Proc`,513:`Thumbnail Offset`,514:`Thumbnail Length`,515:`JPEG Restart Interval`,517:`JPEG Lossless Predictors`,518:`JPEG Point Transforms`,519:`JPEGQ Tables`,520:`JPEGDC Tables`,521:`JPEGAC Tables`,529:`Y Cb Cr Coefficients`,530:`Y Cb Cr Sub Sampling`,531:`Y Cb Cr Positioning`,532:`Reference Black White`,559:`Strip Row Counts`,700:`Application Notes`,771:`Rendering Intent`,999:`USPTO Miscellaneous`,18246:`Rating`,18247:`XP_DIP_XML`,18248:`Stitch Info`,18249:`Rating Percent`,20481:`Resolution X Unit`,20482:`Resolution Y Unit`,20483:`Resolution X Length Unit`,20484:`Resolution Y Length Unit`,20485:`Print Flags`,20486:`Print Flags Version`,20487:`Print Flags Crop`,20488:`Print Flags Bleed Width`,20489:`Print Flags Bleed Width Scale`,20490:`Halftone LPI`,20491:`Halftone LPI Unit`,20492:`Halftone Degree`,20493:`Halftone Shape`,20494:`Halftone Misc`,20495:`Halftone Screen`,20496:`JPEG Quality`,20497:`Grid Size`,20498:`Thumbnail Format`,20499:`Thumbnail Width`,20500:`Thumbnail Height`,20501:`Thumbnail Color Depth`,20502:`Thumbnail Planes`,20503:`Thumbnail Raw Bytes`,20504:`Thumbnail Length`,20505:`Thumbnail Compressed Size`,20506:`Color Transfer Function`,20507:`Thumbnail Data`,20512:`Thumbnail Image Width`,20513:`Thumbnail Image Height`,20514:`Thumbnail Bits Per Sample`,20515:`Thumbnail Compression`,20516:`Thumbnail Photometric Interp`,20517:`Thumbnail Description`,20518:`Thumbnail Equip Make`,20519:`Thumbnail Equip Model`,20520:`Thumbnail Strip Offsets`,20521:`Thumbnail Orientation`,20522:`Thumbnail Samples Per Pixel`,20523:`Thumbnail Rows Per Strip`,20524:`Thumbnail Strip Byte Counts`,20525:`Thumbnail Resolution X`,20526:`Thumbnail Resolution Y`,20527:`Thumbnail Planar Config`,20528:`Thumbnail Resolution Unit`,20529:`Thumbnail Transfer Function`,20530:`Thumbnail Software`,20531:`Thumbnail Date Time`,20532:`Thumbnail Artist`,20533:`Thumbnail White Point`,20534:`Thumbnail Primary Chromaticities`,20535:`Thumbnail Y Cb Cr Coefficients`,20536:`Thumbnail Y Cb Cr Subsampling`,20537:`Thumbnail Y Cb Cr Positioning`,20538:`Thumbnail Ref Black White`,20539:`Thumbnail Copyright`,20624:`Luminance Table`,20625:`Chrominance Table`,20736:`Frame Delay`,20737:`Loop Count`,20738:`Global Palette`,20739:`Index Background`,20740:`Index Transparent`,20752:`Pixel Units`,20753:`Pixels Per Unit X`,20754:`Pixels Per Unit Y`,20755:`Palette Histogram`,28672:`Sony Raw File Type`,28688:`Sony Tone Curve`,28721:`Vignetting Correction`,28722:`Vignetting Corr Params`,28724:`Chromatic Aberration Correction`,28725:`Chromatic Aberration Corr Params`,28726:`Distortion Correction`,28727:`Distortion Corr Params`,28728:`Sony Raw Image Size`,29456:`Black Level`,29459:`WB_RGGB Levels`,29895:`Sony Crop Top Left`,29896:`Sony Crop Size`,32781:`Image ID`,32931:`Wang Tag1`,32932:`Wang Annotation`,32933:`Wang Tag3`,32934:`Wang Tag4`,32953:`Image Reference Points`,32954:`Region Xform Tack Point`,32955:`Warp Quadrilateral`,32956:`Affine Transform Mat`,32995:`Matteing`,32996:`Data Type`,32997:`Image Depth`,32998:`Tile Depth`,33300:`Image Full Width`,33301:`Image Full Height`,33302:`Texture Format`,33303:`Wrap Modes`,33304:`Fov Cot`,33305:`Matrix World To Screen`,33306:`Matrix World To Camera`,33405:`Model2`,33421:`CFA Repeat Pattern Dim`,33422:`CFA Pattern2`,33423:`Battery Level`,33424:`Kodak IFD`,33432:`Copyright`,33434:`Exposure Time`,33437:`F Number`,33445:`MD File Tag`,33446:`MD Scale Pixel`,33447:`MD Color Table`,33448:`MD Lab Name`,33449:`MD Sample Info`,33450:`MD Prep Date`,33451:`MD Prep Time`,33452:`MD File Units`,33550:`Pixel Scale`,33589:`Advent Scale`,33590:`Advent Revision`,33628:`UIC1Tag`,33629:`UIC2Tag`,33630:`UIC3Tag`,33631:`UIC4Tag`,33723:`IPTC NAA`,33918:`Intergraph Packet Data`,33919:`Intergraph Flag Registers`,33920:`Intergraph Matrix`,33921:`INGR Reserved`,33922:`Model Tie Point`,34016:`Site`,34017:`Color Sequence`,34018:`IT8Header`,34019:`Raster Padding`,34020:`Bits Per Run Length`,34021:`Bits Per Extended Run Length`,34022:`Color Table`,34023:`Image Color Indicator`,34024:`Background Color Indicator`,34025:`Image Color Value`,34026:`Background Color Value`,34027:`Pixel Intensity Range`,34028:`Transparency Indicator`,34029:`Color Characterization`,34030:`HC Usage`,34031:`Trap Indicator`,34032:`CMYK Equivalent`,34118:`SEM Info`,34152:`AFCP_IPTC`,34232:`Pixel Magic JBIG Options`,34263:`JPL Carto IFD`,34264:`Model Transform`,34306:`WB_GRGB Levels`,34310:`Leaf Data`,34377:`Photoshop Settings`,34665:`Exif Offset`,34675:`ICC_Profile`,34687:`TIFF_FX Extensions`,34688:`Multi Profiles`,34689:`Shared Data`,34690:`T88Options`,34732:`Image Layer`,34735:`Geo Tiff Directory`,34736:`Geo Tiff Double Params`,34737:`Geo Tiff Ascii Params`,34750:`JBIG Options`,34850:`Exposure Program`,34852:`Spectral Sensitivity`,34853:`GPS Info`,34855:`ISO`,34856:`Opto Electric Conv Factor`,34857:`Interlace`,34858:`Time Zone Offset`,34859:`Self Timer Mode`,34864:`Sensitivity Type`,34865:`Standard Output Sensitivity`,34866:`Recommended Exposure Index`,34867:`ISO Speed`,34868:`ISO Speed Latitudeyyy`,34869:`ISO Speed Latitudezzz`,34908:`Fax Recv Params`,34909:`Fax Sub Address`,34910:`Fax Recv Time`,34929:`Fedex EDR`,34954:`Leaf Sub IFD`,36864:`Exif Version`,36867:`Date Time Original`,36868:`Create Date`,36873:`Google Plus Upload Code`,36880:`Offset Time`,36881:`Offset Time Original`,36882:`Offset Time Digitized`,37121:`Components Configuration`,37122:`Compressed Bits Per Pixel`,37377:`Shutter Speed Value`,37378:`Aperture Value`,37379:`Brightness Value`,37380:`Exposure Compensation`,37381:`Max Aperture Value`,37382:`Subject Distance`,37383:`Metering Mode`,37384:`Light Source`,37385:`Flash`,37386:`Focal Length`,37387:`Flash Energy`,37388:`Spatial Frequency Response`,37389:`Noise`,37390:`Focal Plane X Resolution`,37391:`Focal Plane Y Resolution`,37392:`Focal Plane Resolution Unit`,37393:`Image Number`,37394:`Security Classification`,37395:`Image History`,37396:`Subject Area`,37397:`Exposure Index`,37398:`TIFF EP Standard ID`,37399:`Sensing Method`,37434:`CIP3Data File`,37435:`CIP3Sheet`,37436:`CIP3Side`,37439:`Sto Nits`,37500:`Maker Note`,37510:`User Comment`,37511:`Learning Opt Out In`,37520:`Sub Sec Time`,37521:`Sub Sec Time Original`,37522:`Sub Sec Time Digitized`,37679:`MS Document Text`,37680:`MS Property Set Storage`,37681:`MS Document Text Position`,37724:`Image Source Data`,37888:`Ambient Temperature`,37889:`Humidity`,37890:`Pressure`,37891:`Water Depth`,37892:`Acceleration`,37893:`Camera Elevation Angle`,39321:`Xiaomi Settings`,39424:`Xiaomi Model`,40091:`XP Title`,40092:`XP Comment`,40093:`XP Author`,40094:`XP Keywords`,40095:`XP Subject`,40960:`Flashpix Version`,40961:`Color Space`,40962:`Exif Image Width`,40963:`Exif Image Height`,40964:`Related Sound File`,40965:`Interop Offset`,40976:`Samsung Raw Pointers Offset`,40977:`Samsung Raw Pointers Length`,41217:`Samsung Raw Byte Order`,41218:`Samsung Raw Unknown?`,41483:`Flash Energy`,41484:`Spatial Frequency Response`,41485:`Noise`,41486:`Focal Plane X Resolution`,41487:`Focal Plane Y Resolution`,41488:`Focal Plane Resolution Unit`,41489:`Image Number`,41490:`Security Classification`,41491:`Image History`,41492:`Subject Location`,41493:`Exposure Index`,41494:`TIFF EP Standard ID`,41495:`Sensing Method`,41728:`File Source`,41729:`Scene Type`,41730:`CFA Pattern`,41985:`Custom Rendered`,41986:`Exposure Mode`,41987:`White Balance`,41988:`Digital Zoom Ratio`,41989:`Focal Length In35mm Format`,41990:`Scene Capture Type`,41991:`Gain Control`,41992:`Contrast`,41993:`Saturation`,41994:`Sharpness`,41995:`Device Setting Description`,41996:`Subject Distance Range`,41997:`Development Type`,41998:`Development Type Description`,41999:`Distortion Correction`,42e3:`Chromatic Aberration Correction`,42001:`Shading Correction`,42002:`Noise Reduction`,42016:`Image Unique ID`,42032:`Owner Name`,42033:`Serial Number`,42034:`Lens Info`,42035:`Lens Make`,42036:`Lens Model`,42037:`Lens Serial Number`,42038:`Image Title`,42039:`Photographer`,42040:`Image Editor`,42041:`Camera Firmware`,42042:`RAW Developing Software`,42043:`Image Editing Software`,42044:`Metadata Editing Software`,42080:`Composite Image`,42081:`Composite Image Count`,42082:`Composite Image Exposure Times`,42112:`GDAL Metadata`,42113:`GDAL No Data`,42240:`Gamma`,44992:`Expand Software`,44993:`Expand Lens`,44994:`Expand Film`,44995:`Expand Filter Lens`,44996:`Expand Scanner`,44997:`Expand Flash Lamp`,46275:`Hasselblad Raw Image`,48129:`Pixel Format`,48130:`Transformation`,48131:`Uncompressed`,48132:`Image Type`,48256:`Image Width`,48257:`Image Height`,48258:`Width Resolution`,48259:`Height Resolution`,48320:`Image Offset`,48321:`Image Byte Count`,48322:`Alpha Offset`,48323:`Alpha Byte Count`,48324:`Image Data Discard`,48325:`Alpha Data Discard`,50215:`Oce Scanjob Desc`,50216:`Oce Application Selector`,50217:`Oce ID Number`,50218:`Oce Image Logic`,50255:`Annotations`,50341:`Print IM`,50457:`Hasselblad XML`,50459:`Hasselblad Exif`,50547:`Original File Name`,50560:`USPTO Original Content Type`,50656:`CR2CFA Pattern`,50706:`DNG Version`,50707:`DNG Backward Version`,50708:`Unique Camera Model`,50709:`Localized Camera Model`,50710:`CFA Plane Color`,50711:`CFA Layout`,50712:`Linearization Table`,50713:`Black Level Repeat Dim`,50714:`Black Level`,50715:`Black Level Delta H`,50716:`Black Level Delta V`,50717:`White Level`,50718:`Default Scale`,50719:`Default Crop Origin`,50720:`Default Crop Size`,50721:`Color Matrix1`,50722:`Color Matrix2`,50723:`Camera Calibration1`,50724:`Camera Calibration2`,50725:`Reduction Matrix1`,50726:`Reduction Matrix2`,50727:`Analog Balance`,50728:`As Shot Neutral`,50729:`As Shot White XY`,50730:`Baseline Exposure`,50731:`Baseline Noise`,50732:`Baseline Sharpness`,50733:`Bayer Green Split`,50734:`Linear Response Limit`,50735:`Camera Serial Number`,50736:`DNG Lens Info`,50737:`Chroma Blur Radius`,50738:`Anti Alias Strength`,50739:`Shadow Scale`,50740:`SR2Private`,50741:`Maker Note Safety`,50752:`Raw Image Segmentation`,50778:`Calibration Illuminant1`,50779:`Calibration Illuminant2`,50780:`Best Quality Scale`,50781:`Raw Data Unique ID`,50784:`Alias Layer Metadata`,50827:`Original Raw File Name`,50828:`Original Raw File Data`,50829:`Active Area`,50830:`Masked Areas`,50831:`As Shot ICC Profile`,50832:`As Shot Pre Profile Matrix`,50833:`Current ICC Profile`,50834:`Current Pre Profile Matrix`,50879:`Colorimetric Reference`,50885:`S Raw Type`,50898:`Panasonic Title`,50899:`Panasonic Title2`,50931:`Camera Calibration Sig`,50932:`Profile Calibration Sig`,50933:`Profile IFD`,50934:`As Shot Profile Name`,50935:`Noise Reduction Applied`,50936:`Profile Name`,50937:`Profile Hue Sat Map Dims`,50938:`Profile Hue Sat Map Data1`,50939:`Profile Hue Sat Map Data2`,50940:`Profile Tone Curve`,50941:`Profile Embed Policy`,50942:`Profile Copyright`,50964:`Forward Matrix1`,50965:`Forward Matrix2`,50966:`Preview Application Name`,50967:`Preview Application Version`,50968:`Preview Settings Name`,50969:`Preview Settings Digest`,50970:`Preview Color Space`,50971:`Preview Date Time`,50972:`Raw Image Digest`,50973:`Original Raw File Digest`,50974:`Sub Tile Block Size`,50975:`Row Interleave Factor`,50981:`Profile Look Table Dims`,50982:`Profile Look Table Data`,51008:`Opcode List1`,51009:`Opcode List2`,51022:`Opcode List3`,51041:`Noise Profile`,51043:`Time Codes`,51044:`Frame Rate`,51058:`T Stop`,51081:`Reel Name`,51089:`Original Default Final Size`,51090:`Original Best Quality Size`,51091:`Original Default Crop Size`,51105:`Camera Label`,51107:`Profile Hue Sat Map Encoding`,51108:`Profile Look Table Encoding`,51109:`Baseline Exposure Offset`,51110:`Default Black Render`,51111:`New Raw Image Digest`,51112:`Raw To Preview Gain`,51114:`Cache Version`,51125:`Default User Crop`,51157:`Nikon NEF Info`,51159:`ZIF Metadata`,51160:`ZIF Annotations`,51177:`Depth Format`,51178:`Depth Near`,51179:`Depth Far`,51180:`Depth Units`,51181:`Depth Measure Type`,51182:`Enhance Params`,52525:`Profile Gain Table Map`,52526:`Semantic Name`,52528:`Semantic Instance ID`,52529:`Calibration Illuminant3`,52530:`Camera Calibration3`,52531:`Color Matrix3`,52532:`Forward Matrix3`,52533:`Illuminant Data1`,52534:`Illuminant Data2`,52535:`Illuminant Data3`,52536:`Mask Sub Area`,52537:`Profile Hue Sat Map Data3`,52538:`Reduction Matrix3`,52543:`RGB Tables`,52544:`Profile Gain Table Map2`,52545:`JUMBF`,52547:`Column Interleave Factor`,52548:`Image Sequence Info`,52550:`Image Stats`,52551:`Profile Dynamic Range`,52552:`Profile Group Name`,52553:`JXL Distance`,52554:`JXL Effort`,52555:`JXL Decode Speed`,52897:`SEAL`,59932:`Padding`,59933:`Offset Schema`,65e3:`Owner Name`,65001:`Serial Number`,65002:`Lens`,65024:`KDC_IFD`,65100:`Raw File`,65101:`Converter`,65102:`White Balance`,65105:`Exposure`,65106:`Shadows`,65107:`Brightness`,65108:`Contrast`,65109:`Saturation`,65110:`Sharpness`,65111:`Smoothness`,65112:`Moire Filter`},op=new Set([34665,34853,40965]),sp=new Set([513,514]),cp=`<data too large to display>`,lp=new Set([`Image Width`,`Image Height`,`Exif Image Width`,`Exif Image Height`,`Thumbnail Offset`,`Thumbnail Length`]),up=1,dp=2,fp=3,pp=4,mp=5,hp=6,gp=7,_p=8,vp=9,yp=10,bp=11,xp=12,Sp={[up]:1,[dp]:1,[fp]:2,[pp]:4,[mp]:8,[hp]:1,[gp]:1,[_p]:2,[vp]:4,[yp]:8,[bp]:4,[xp]:8},Cp=`Orientation`,wp=`User Comment`,Tp=0x65584966,Ep=0x45584946;function em(e,t){if(t===`gps`){let t=rp[e];if(t)return t}if(t===`interop`){let t=ip[e];if(t)return t}return ap[e]??`Tag 0x${e.toString(16).padStart(4,`0`)}`}function tm(e,t,n){return e.getUint16(t,n)}function nm(e,t,n){return e.getUint32(t,n)}function rm(e,t,n){return e.getInt32(t,n)}function im(e,t,n){return e.getInt16(t,n)}function am(e,t,n,r){let i=r?rm(e,t,n):nm(e,t,n),a=r?rm(e,t+4,n):nm(e,t+4,n);if(a===0)return`${i}/0`;if(a===1)return String(i);let o=i/a;return Number.isInteger(o)?String(o):`${i}/${a}`}function om(e,t,n){if(n<8)return``;let r=[];for(let n=0;n<8;n++){let i=e.getUint8(t+n);if(i===0)break;r.push(String.fromCharCode(i))}let i=r.join(``),a=t+8,o=n-8;if(o<=0)return``;let s=i.toLowerCase();if(s.includes(`unicode`)||i.includes(`UTF-16`)){let t=[];for(let n=0;n+1<o;n+=2){let r=e.getUint16(a+n,!1);if(r===0)break;t.push(String.fromCharCode(r))}return t.join(``).trim()}if(s.includes(`jis`))return`<JIS encoded comment>`;let c=[];for(let t=0;t<o;t++){let n=e.getUint8(a+t);if(n===0)break;c.push(String.fromCharCode(n))}return c.join(``).trim()}function sm(e,t,n,r,i){let a=tm(e,n+2,r),o=nm(e,n+4,r),s=n+8,c=Sp[a];if(!c)return``;if(o>=2e3)return cp;let l=o*c,u=l<=4?s:t+nm(e,s,r);if(u+l>e.byteLength)return``;if(i===37510&&a===gp)return om(e,u,l);if(a===dp){let t=[];for(let n=0;n<o;n++){let r=e.getUint8(u+n);if(r===0)break;t.push(String.fromCharCode(r))}return t.join(``).trim()}if(a===up||a===hp){let t=[];for(let n=0;n<o;n++)t.push(a===hp?e.getInt8(u+n):e.getUint8(u+n));return o<=8?t.join(`, `):`${o} bytes`}if(a===gp){if(o<=8){let t=[];for(let n=0;n<o;n++)t.push(e.getUint8(u+n).toString(16).padStart(2,`0`));return t.join(` `)}return`${o} bytes`}if(a===fp){let t=[];for(let n=0;n<o;n++)t.push(tm(e,u+n*2,r));return t.join(`, `)}if(a===_p){let t=[];for(let n=0;n<o;n++)t.push(im(e,u+n*2,r));return t.join(`, `)}if(a===pp){let t=[];for(let n=0;n<o;n++)t.push(nm(e,u+n*4,r));return t.join(`, `)}if(a===vp){let t=[];for(let n=0;n<o;n++)t.push(rm(e,u+n*4,r));return t.join(`, `)}if(a===mp){let t=[];for(let n=0;n<o;n++)t.push(am(e,u+n*8,r,!1));return t.join(`, `)}if(a===yp){let t=[];for(let n=0;n<o;n++)t.push(am(e,u+n*8,r,!0));return t.join(`, `)}if(a===bp){let t=[];for(let n=0;n<o;n++)t.push(e.getFloat32(u+n*4,r));return t.join(`, `)}if(a===xp){let t=[];for(let n=0;n<o;n++)t.push(e.getFloat64(u+n*8,r));return t.join(`, `)}return``}function cm(e,t,n){return e!==274||t===`ifd0`?!1:Cp in n}function lm(e,t,n,r,i){let a=t+n;if(a+2>e.byteLength)return{exifIfd:0,gpsIfd:0,interopIfd:0};let o=e.getUint16(t)===18761,s=tm(e,a,o),c=0,l=0,u=0;for(let n=0;n<s;n++){let s=a+2+n*12;if(s+12>e.byteLength)break;let d=tm(e,s,o);if(op.has(d)){let t=nm(e,s+8,o);d===34665&&(c=t),d===34853&&(l=t),d===40965&&(u=t);continue}if(sp.has(d)||cm(d,i,r))continue;let f=d===37510?wp:em(d,i),p=sm(e,t,s,o,d);p!==``&&(r[f]=p)}return{exifIfd:c,gpsIfd:l,interopIfd:u}}function um(e){if(e.byteLength<4||e.getUint16(0)!==65496)return[];let t=[],n=2;for(;n+2<=e.byteLength;){if(e.getUint8(n)!==255)return t;for(;n+1<e.byteLength&&e.getUint8(n+1)===255;)n++;if(n+2>e.byteLength)break;let r=e.getUint8(n+1);if(r===216||r===217||r===1||r>=208&&r<=215){n+=2;continue}if(n+4>e.byteLength)break;let i=e.getUint16(n+2);if(i<2)return t;if(r===225){let r=n+4;r+6<=e.byteLength&&e.getUint8(r)===69&&e.getUint8(r+1)===120&&e.getUint8(r+2)===105&&e.getUint8(r+3)===102&&e.getUint8(r+4)===0&&e.getUint8(r+5)===0&&t.push({tiffBase:r+6,payloadSize:i-2-6})}n+=2+i}return t}function dm(e){if(e.byteLength<24||e.getUint32(0)!==0x89504e47)return null;let t=8;for(;t+12<=e.byteLength;){let n=e.getUint32(t),r=e.getUint32(t+4),i=t+8;if(r===Tp&&i+8<=e.byteLength)return i;t+=12+n}return null}function fm(e){if(e.byteLength<16||e.getUint32(0)!==0x52494646||e.getUint32(8)!==0x57454250)return null;let t=12,n=8+e.getUint32(4);for(;t+8<=e.byteLength&&t<n;){let n=e.getUint32(t,!0),r=e.getUint32(t+4),i=t+8;if(r===Ep&&i+8<=e.byteLength)return i;let a=n+n%2;t+=8+a}return null}function pm(e){let t=[];for(let n of um(e))t.push(n.tiffBase);let n=dm(e);n!==null&&t.push(n);let r=fm(e);if(r!==null&&t.push(r),e.byteLength>=8){let n=e.getUint16(0);(n===18761||n===19789)&&tm(e,2,n===18761)===42&&t.push(0)}return t}function mm(e){let t=um(e);if(t.length===0)return null;let n=t[0];for(let e of t)e.payloadSize>n.payloadSize&&(n=e);return n.tiffBase}function hm(e,t){if(t+8>e.byteLength)return null;let n=e.getUint16(t);if(n!==18761&&n!==19789)return null;let r=n===18761;if(tm(e,t+2,r)!==42)return null;let i=nm(e,t+4,r);if(i===0)return null;let a={},{exifIfd:o,gpsIfd:s,interopIfd:c}=lm(e,t,i,a,`ifd0`);return o!==0&&lm(e,t,o,a,`exif`),s!==0&&lm(e,t,s,a,`gps`),c!==0&&lm(e,t,c,a,`interop`),Object.keys(a).length>0?a:null}function gm(e,t,n){let r=t+n;if(r+2>e.byteLength)return{orientation:null,exifIfd:0};let i=e.getUint16(t)===18761,a=tm(e,r,i),o=0;for(let n=0;n<a;n++){let a=r+2+n*12;if(a+12>e.byteLength)break;let s=tm(e,a,i);if(s===274)return{orientation:sm(e,t,a,i,s)||null,exifIfd:o};s===34665&&(o=nm(e,a+8,i))}return{orientation:null,exifIfd:o}}function _m(e,t){if(t+8>e.byteLength)return null;let n=e.getUint16(t);if(n!==18761&&n!==19789)return null;let r=n===18761;if(tm(e,t+2,r)!==42)return null;let i=nm(e,t+4,r);if(i===0)return null;let a=gm(e,t,i);return a.orientation?a.orientation:a.exifIfd===0?null:gm(e,t,a.exifIfd).orientation}function vm(e){let t=mm(e);if(t!==null)return hm(e,t);let n=pm(e);if(n.length===0)return null;let r=null,i=0;for(let t of n){let n=hm(e,t);if(!n)continue;let a=Object.keys(n).length;a>i&&(r=n,i=a)}return r}var ym=new Set([194,198,202,206]),bm=new Set([192,193,194,195,197,198,199,201,202,203,205,206,207]),xm=216,Sm=217,Cm=1,wm=208,Tm=215;function Em(e){return e===xm||e===Sm||e===Cm||e>=wm&&e<=Tm}function*eh(e){if(e.byteLength<4||e.getUint16(0)!==65496)return;let t=2;for(;t+2<=e.byteLength;){if(e.getUint8(t)!==255)return;for(;t+1<e.byteLength&&e.getUint8(t+1)===255;)t++;if(t+2>e.byteLength)break;let n=e.getUint8(t+1);if(Em(n)){t+=2;continue}if(t+4>e.byteLength)break;let r=e.getUint16(t+2);if(r<2)return;yield{marker:n,offset:t,segmentLength:r},t+=2+r}}var th=new Set([192,193,194]);function nh(e){for(let{marker:t,offset:n}of eh(e))if(bm.has(t))return n+9>e.byteLength?null:{height:e.getUint16(n+5),width:e.getUint16(n+7),marker:t};return null}function rh(e){let t=nh(e);return t?{width:t.width,height:t.height,isProgressive:ym.has(t.marker)}:null}function ih(e,t,n){return e.getUint16(t,n)}function ah(e,t,n){return e.getUint32(t,n)}var oh=513,sh=514;function ch(e){let t=mm(e);if(t===null||t+8>e.byteLength)return null;let n=e.getUint16(t),r=n===18761;if(n!==18761&&n!==19789||ih(e,t+2,r)!==42)return null;let i=t+ah(e,t+4,r);if(i+2>e.byteLength)return null;let a=ih(e,i,r),o=i+2+a*12;if(o+4>e.byteLength)return null;let s=ah(e,o,r);if(s===0)return null;let c=t+s;if(c+2>e.byteLength)return null;let l=ih(e,c,r),u=null,d=null;for(let t=0;t<l;t++){let n=c+2+t*12;if(n+12>e.byteLength)break;let i=ih(e,n,r),a=ah(e,n+8,r);i===oh&&(u=a),i===sh&&(d=a)}return u===null||d===null?null:{start:t+u,length:d}}function lh(e){let t=ch(e);if(t===null)return null;let{start:n,length:r}=t;if(n+r>e.byteLength||r<2||e.getUint8(n)!==255||e.getUint8(n+1)!==216)return null;let i=new Uint8Array(r);return i.set(new Uint8Array(e.buffer,e.byteOffset+n,r)),new Blob([i],{type:`image/jpeg`})}async function uh(e){let t=await e.slice(0,np(e.size)).arrayBuffer();return lh(new DataView(t))}function dh(e){return new Worker(new URL(`rawPreviewScan.worker-BPkLD1ib.js`,import.meta.url).href,{name:e?.name})}var fh=Math.max(1,Math.min(2,(globalThis.navigator?.hardwareConcurrency??4)-2)),ph=new Set,mh,hh=[],gh=new Map,_h=0,vh=1;function yh(){return typeof globalThis.Worker==`function`}function bh(e,t){return t?.aborted?Promise.reject(t.reason??new DOMException(`Raw preview scan aborted`,`AbortError`)):yh()?new Promise((n,r)=>{let i={id:vh++,buffer:e,resolve:n,reject:r,cleanup:()=>t?.removeEventListener(`abort`,a)},a=()=>{let{worker:e}=i;if(e&&gh.get(e)===i)gh.delete(e),Th(e);else if(!ph.delete(i))return;ph.size||(mh=void 0),i.cleanup(),r(t?.reason??new DOMException(`Raw preview scan aborted`,`AbortError`)),xh()};t?.addEventListener(`abort`,a,{once:!0}),ph.add(i),xh()}):Promise.reject(Error(`Raw preview workers are not available`))}function xh(){for(;ph.size;){let e=Sh();if(!e)return;let t=(mh??=ph.values()).next().value;ph.delete(t),ph.size||(mh=void 0),t.worker=e;let n={id:t.id,buffer:t.buffer};gh.set(e,t);try{e.postMessage(n,[t.buffer])}catch(n){gh.delete(e),Th(e),t.cleanup(),t.reject(n instanceof Error?n:Error(String(n))),xh()}}}function Sh(){return hh.pop()||(_h>=fh?null:Ch())}function Ch(){let e=new dh;return _h++,e.addEventListener(`message`,t=>{wh(e,t.data)}),e.addEventListener(`error`,t=>{(function(e,t){let n=gh.get(e);(n||hh.includes(e))&&(gh.delete(e),Th(e),n&&(n.cleanup(),n.reject(Error(t.message||`Raw preview worker failed`))),xh())})(e,t)}),e}function wh(e,t){let n=gh.get(e);n&&n.id===t.id&&(gh.delete(e),hh.push(e),n.cleanup(),`error`in t?n.reject(Error(t.error)):n.resolve(t.ranges),xh())}function Th(e){let t=hh.indexOf(e);t>=0&&hh.splice(t,1),e.terminate(),_h--}var Eh=1,eg=3,tg=4,ng=5,rg=2,ig={[Eh]:1,[eg]:2,[tg]:4,[ng]:8,[rg]:1},ag=256,og=257,sg=271,cg=273,lg=279,ug=513,dg=514,fg=34665,pg=40962,mg=40963,hg=259,gg=254,_g=330,vg=50706,yg=50459,bg=50460,xg=38068,Sg=38069,Cg=new Set([6,7,34892]),wg=32,Tg=512,Eg=4096,e_=67108864,t_=64,n_=65536,r_=255,i_=216;function a_(e,t,n){return e.getUint16(t,n)}function o_(e,t,n){return e.getUint32(t,n)}function s_(e){if(e.byteLength<8)return!1;let t=e.getUint16(0);if(t!==18761&&t!==19789)return!1;let n=t===18761;if(a_(e,2,n)!==42)return!1;let r=o_(e,4,n);return!(r===0||r>=e.byteLength)}function c_(e){if(!s_(e))return null;let t=e.getUint16(0)===18761;return{tiffBase:0,littleEndian:t,ifd0Offset:o_(e,4,t)}}function l_(e,t,n,r){let i=t+n;if(i+2>e.byteLength)return[];let a=a_(e,i,r),o=[];for(let n=0;n<a;n++){let a=i+2+n*12;if(a+12>e.byteLength)break;let s=a_(e,a,r),c=a_(e,a+2,r),l=o_(e,a+4,r),u=ig[c];if(!u)continue;let d=l*u,f=a+8,p=d<=4?f:t+o_(e,f,r);o.push({tag:s,type:c,count:l,valueOffset:p,entryOffset:a})}return o}function u_(e,t,n,r){let i=t+n;if(i+2>e.byteLength)return 0;let a=a_(e,i,r),o=i+2+a*12;return o+4>e.byteLength?0:o_(e,o,r)}function d_(e,t,n,r=0){if(t.type===eg&&t.count>r){let i=t.valueOffset+r*2;return i+2>e.byteLength?null:a_(e,i,n)}if(t.type===tg&&t.count>r){let i=t.valueOffset+r*4;return i+4>e.byteLength?null:o_(e,i,n)}if(t.type===Eh&&t.count>r){let n=t.valueOffset+r;return n+1>e.byteLength?null:e.getUint8(n)}if(t.type===ng&&t.count>r){let i=t.valueOffset+r*8;if(i+8>e.byteLength)return null;let a=o_(e,i,n),o=o_(e,i+4,n);return o===0?null:Math.round(a/o)}return null}function f_(e,t,n){let r=[];for(let i=0;i<t.count;i++){let a=d_(e,t,n,i);a!==null&&r.push(a)}return r}function p_(e,t){if(t.type!==rg||t.count===0||t.valueOffset+t.count>e.byteLength)return null;let n=[];for(let r=0;r<t.count;r++){let i=e.getUint8(t.valueOffset+r);if(i===0)break;n.push(String.fromCharCode(i))}return n.join(``).trim()}function m_(e,t){return e.find(e=>e.tag===t)}function h_(e,t,n,r){let i=m_(t,n);return i?d_(e,i,r):null}function g_(e,t,n,r){let i=l_(e,t,n,r),a=h_(e,i,ag,r),o=h_(e,i,og,r);if(a&&o&&a>0&&o>0)return{width:a,height:o};let s=h_(e,i,fg,r);if(!s)return null;let c=l_(e,t,s,r);return a=h_(e,c,pg,r),o=h_(e,c,mg,r),a&&o&&a>0&&o>0?{width:a,height:o}:null}function __(e,t){let n=null,r=0;for(let i of t1(e,t)){let a=g_(e,t.tiffBase,i,t.littleEndian);if(!a)continue;let o=a.width*a.height;o>r&&(r=o,n=a)}return n}function v_(e,t){let n=m_(e,sg);if(!n)return!1;let r=p_(t,n);return r?r.toUpperCase().includes(`SONY`):!1}function y_(e,t,n){return function(e){return m_(e,vg)!==void 0}(e)?`dng`:v_(e,t)?`arw`:n||null}function b_(e,t){return t+1>=e.byteLength?!1:e.getUint8(t)===r_&&e.getUint8(t+1)===i_}function x_(e){let t=Math.min(e.length,Tg);for(let n=0;n<t-1;n++)if(e[n]===r_&&e[n+1]===i_)return n;return 0}function S_(e,t,n,r){return e===null||t===null||!function(e,t,n){return e>=0&&t>2&&e+t<=n}(e,t,n)?null:(b_(r,e),{start:e,length:t})}function C_(e){return e!==null&&Cg.has(e)}function w_(e,t,n){if(m_(t,ug)!==void 0||m_(t,yg)!==void 0)return 0;let r=h_(e,t,gg,n);return r===1?1:r!==null&&r&1?2:C_(h_(e,t,hg,n))?3:10}function T_(e,t,n,r){let i=S_(h_(e,t,ug,n),h_(e,t,dg,n),r,e);if(i)return i;let a=S_(h_(e,t,yg,n),h_(e,t,bg,n),r,e);if(a)return a;let o=S_(h_(e,t,xg,n),h_(e,t,Sg,n),r,e);if(o)return o;let s=h_(e,t,hg,n),c=m_(t,cg),l=m_(t,lg);if(!c||!l)return null;let u=Math.min(c.count,l.count);for(let t=0;t<u;t++){let i=S_(d_(e,c,n,t),d_(e,l,n,t),r,e);if(i&&(C_(s)||b_(e,i.start)))return i}return null}function E_(e,t,n){let r=[...t1(e,t)].sort((n,r)=>{let i=l_(e,t.tiffBase,n,t.littleEndian),a=l_(e,t.tiffBase,r,t.littleEndian);return w_(e,i,t.littleEndian)-w_(e,a,t.littleEndian)}),i=[];for(let a of r){let r=T_(e,l_(e,t.tiffBase,a,t.littleEndian),t.littleEndian,n);r&&i.push(r)}return i.sort((e,t)=>t.length-e.length)}function e1(e,t,n,r){let i=m_(n,_g);return i?f_(e,i,r).filter(e=>e>0):[]}function t1(e,t){let n=[],r=[t.ifd0Offset],i=new Set;for(;r.length>0&&n.length<wg;){let a=r.shift();if(a===void 0||a===0||i.has(a))continue;i.add(a),n.push(a);let o=l_(e,t.tiffBase,a,t.littleEndian);for(let n of e1(e,t.tiffBase,o,t.littleEndian))i.has(n)||r.push(n);let s=h_(e,o,fg,t.littleEndian);s&&!i.has(s)&&r.push(s);let c=u_(e,t.tiffBase,a,t.littleEndian);c&&!i.has(c)&&r.push(c)}return n}function n1(e,t,n){return E_(e,t,n)[0]??null}async function r1(e){try{let t=await createImageBitmap(e),n={width:t.width,height:t.height};return t.close(),n}catch{return null}}function i1(e,t,n,r){return n<=0||r<=0?null:{...e,buffer:t,width:n,height:r,area:n*r}}async function a1(e,t,n,r){let i=await p1(e,{start:t.start,length:Math.min(t.length,n_)},n);r?.throwIfAborted();let a=x_(i),o=nh(new DataView(i.buffer,i.byteOffset+a,i.byteLength-a));if(o&&o.width>0&&o.height>0)return function(e){return th.has(e.marker)}(o)?i1(t,n,o.width,o.height):null;let s=await m1(e,t,n);r?.throwIfAborted();let c=await r1(s);return r?.throwIfAborted(),c?i1(t,n,c.width,c.height):null}async function o1(e,t,n,r){let i=[];for(let a of t){r?.throwIfAborted();let t=await a1(e,a,n,r);t&&i.push(t)}return i}function s1(e){return Math.max(e.width,e.height)}function c1(e,t){let n=null,r=null;for(let i of e)(!r||i.area>r.area)&&(r=i),t!==void 0&&s1(i)>=t&&(!n||i.area<n.area)&&(n=i);return n??r}function l1(e,t){let n=e.length;for(let r=t+2;r<e.length-1;r++){if(e[r]===r_&&e[r+1]===i_){n=r;break}e[r]===r_&&e[r+1]===217&&(n=r+2)}return n}function u1(e){let t=[];for(let n=0;n<e.length-1;n++){if(e[n]!==r_||e[n+1]!==i_)continue;let r=l1(e,n)-n;r<Eg||t.push({start:n,length:r})}return t.sort((e,t)=>t.length-e.length).slice(0,t_)}async function d1(e,t,n){n?.throwIfAborted();let r=await e.slice(0,t).arrayBuffer();if(n?.throwIfAborted(),yh())try{return{segments:await bh(r,n),buffer:new ArrayBuffer(0)}}catch{n?.throwIfAborted();let r=await e.slice(0,t).arrayBuffer();return n?.throwIfAborted(),{segments:u1(new Uint8Array(r)),buffer:r}}return{segments:u1(new Uint8Array(r)),buffer:r}}async function f1(e,t){t?.throwIfAborted();let{segments:n,buffer:r}=await d1(e,Math.min(e.size,e_),t);return o1(e,n,r,t)}async function p1(e,t,n){if(t.start+t.length<=n.byteLength)return new Uint8Array(n,t.start,t.length);let r=e.slice(t.start,t.start+t.length);return new Uint8Array(await r.arrayBuffer())}async function m1(e,t,n){return function(e){var t;let n=x_(e),r=n>0?e.subarray(n):e;return new Blob([((t=new Uint8Array(r.length)).set(r),t)],{type:`image/jpeg`})}(await p1(e,t,n))}function h1(e,t,n=e.byteLength){let r=c_(e);if(!r)return null;let i=y_(l_(e,r.tiffBase,r.ifd0Offset,r.littleEndian),e,t);if(!i)return null;let a=__(e,r);if(!a)return null;let o=hm(e,r.tiffBase)??void 0,s=n1(e,r,n)!==null;return{width:a.width,height:a.height,format:i,hasPreview:s,exif:o}}function g1(e,t,n=e.byteLength){let r=c_(e);if(!r)return null;let i=y_(l_(e,r.tiffBase,r.ifd0Offset,r.littleEndian),e,t);if(!i)return null;let a=__(e,r);if(!a)return null;let o=_m(e,r.tiffBase),s=o?{Orientation:o}:void 0;return{width:a.width,height:a.height,format:i,hasPreview:n1(e,r,n)!==null,exif:s}}async function _1(e,t,n){let r=n?.signal;r?.throwIfAborted();let i=n?.minLongEdge,a=Math.min(e.size,tp),o=await e.slice(0,a).arrayBuffer();r?.throwIfAborted();let s=new DataView(o),c=c_(s);if(!c)return null;let l=await o1(e,E_(s,c,e.size),o,r),u=c1(l,i),d=function(e,t){return!e||t===void 0?!1:s1(e)>=t}(u,i);if(t!==void 0&&!d){let t=await f1(e,r);u=c1([...l,...t],i)}if(r?.throwIfAborted(),!u)return null;let f=await m1(e,u,u.buffer);r?.throwIfAborted();let p=g1(s,t,e.size),m=Number(p?.exif?.Orientation),h=f;if(p&&m>=2&&m<=8){let e=new DataView(await f.slice(0,tp).arrayBuffer()),t=mm(e),n=t===null?null:_m(e,t),r=m>=5&&(p.width-p.height)*(u.width-u.height)<0;if(n===null&&!r){let e=new Uint8Array([255,225,0,34,69,120,105,102,0,0,73,73,42,0,8,0,0,0,1,0,18,1,3,0,1,0,0,0,m,0,0,0,0,0,0,0]);h=new Blob([f.slice(0,2),e,f.slice(2)],{type:`image/jpeg`})}}return{blob:h,width:u.width,height:u.height}}async function v1(e,t,n){return(await _1(e,t,n))?.blob??null}var y1=va([`blueprint`,`terminal`,`paper`,`polaroid`,`obsidian`,`bauhaus`,`glass`,`minimal`,`retroOs`,`cartoon`],{name:`themePack`,initState:`paper`});y1.extend(H({key:`gallery.themePack`,fromSnapshot:e=>{if(e===`monochrome`)return y1.enum.minimal;if(e===`neon`||e===`aurora`)return y1.enum.paper;for(let t of Object.values(y1.enum))if(t===e)return t;return y1.enum.paper}}));var b1=es(`(prefers-color-scheme: dark)`),x1=va([`light`,`dark`,`system`],{name:`themeMode`,initState:`dark`});x1.extend(H({key:`gallery.themeMode`,fromSnapshot:e=>{for(let t of Object.values(x1.enum))if(t===e)return t;return x1.enum.dark}}));var S1=F(()=>{let e=x1();return e===`system`?b1()?`dark`:`light`:e},`resolvedThemeMode`),C1=m(()=>{x1.set(S1()===`light`?`dark`:`light`)},`themeMode.toggleResolved`),w1=m(()=>{let e=Object.values(y1.enum),t=e[(e.indexOf(y1())+1)%e.length];t&&y1.set(t)},`themePack.cycle`),T1=_a(!0,`defaultShowImageNames`).extend(H(`gallery.showImageNames`)),E1=_a(!1,`minimalShowImageNames`).extend(H(`gallery.minimal.showImageNames`)),e0=()=>y1()===`minimal`?E1:T1,t0=F(()=>e0()(),`showImageNames`).extend(h(()=>({change:(...e)=>e0().set(...e),toggle:()=>e0().toggle(),setTrue:()=>e0().setTrue(),setFalse:()=>e0().setFalse(),reset:()=>e0().reset()}))),n0=_a(!1,`showFileSizes`).extend(H(`gallery.showFileSizes`)),r0=_a(!1,`ignoreExifOrientation`).extend(H(`gallery.ignoreExifOrientation`)),i0=_a(!0,`developRawFullSize`).extend(H(`gallery.developRawFullSize`)),a0=_a(!1,`glassBackgroundAnimation`).extend(H(`gallery.glassBackgroundAnimation`)),o0={default:200,max:1e3,step:10},s0=P(o0.default,`thumbnailCacheMB`).extend(H({key:`gallery.thumbnailCacheMB`,fromSnapshot:e=>typeof e==`number`&&e>=0&&e<=o0.max&&e%o0.step===0?e:o0.default}));async function c0(e,t){let n=t.embeddedPreview,r=await z(_1(e,t.format));if(n?.blob&&r){let e=n.width!==void 0&&n.height!==void 0?n.width*n.height:0;return r.width*r.height>e?r.blob:n.blob}return n?.blob?n.blob:r?.blob??null}async function l0(e,t,n){if(i0()){let t=e.media.viewer();t||O(`inactive image`);let n=await z(t.rawDevelopedFullSize());if(n)return n.blob}return await z(c0(t,n))}var u0=`image/jpeg`,d0=`image/png`,f0=.95;function p0(e){return typeof ClipboardItem.supports==`function`&&ClipboardItem.supports(e)}function m0(e){return Ef(e?.format)}function h0(e,t,n){if(m0(n))return!1;let r=t.type.toLowerCase();if(r===u0||r===`image/jpg`||n?.format===`jpeg`)return!0;let i=e.source.name.split(`.`).pop()?.toLowerCase();return i===`jpg`||i===`jpeg`}async function g0(e,t,n,r){let i=await z(createImageBitmap(e));try{let e=r?Math.min(1,r/Math.max(i.width,i.height)):1,a=Math.max(1,Math.round(i.width*e)),o=Math.max(1,Math.round(i.height*e)),s=new OffscreenCanvas(a,o),c=s.getContext(`2d`);if(!c)throw Error(`Failed to get 2D canvas context`);return c.fillStyle=`#ffffff`,c.fillRect(0,0,a,o),c.imageSmoothingEnabled=!0,c.imageSmoothingQuality=`high`,c.drawImage(i,0,0,a,o),await z(s.convertToBlob(t===u0?{type:t,quality:n}:{type:t}))}finally{i.close()}}function _0(e,t){return e.type===t?e:new Blob([e],{type:t})}async function v0(e,t){let[n,r]=await z(Promise.all([e.media.file(),e.media.meta()]));if(h0(e,n,r))return t?await z(g0(n,u0,f0,t)):n;if(m0(r)){let i=await z(l0(e,n,r));if(i)return t?await z(g0(i,u0,f0,t)):i}return await z(g0(n,u0,f0,t))}async function y0(e,t,n){let r=_0(await z(v0(e,n)),u0);return t===u0?r:_0(await g0(r,d0),d0)}async function b0(e,t){let n=navigator.clipboard;if(!n?.write)throw Error(`Clipboard API is not available`);let r=p0(u0)?u0:d0;if(typeof ClipboardItem.supports==`function`&&!p0(r))throw Error(`This browser cannot copy images to the clipboard`);await z(n.write([new ClipboardItem({[r]:y0(e,r,t)})]))}var x0=1e4;function S0(e,t){let n=document.createElement(`a`);n.href=e,n.download=t,document.body.appendChild(n),n.click(),document.body.removeChild(n)}async function C0(e){let[t,n]=await z(Promise.all([e.media.file(),e.media.meta()]));if(n&&Ef(n.format)){let r=await z(l0(e,t,{...n,format:n.format}));if(r)return{blob:r,filename:function(e){let t=e.lastIndexOf(`.`);return`${t>0?e.slice(0,t):e}.jpg`}(e.source.name)}}return{blob:t,filename:e.source.name}}async function w0(e){try{let{blob:t,filename:n}=await z(C0(e)),r=URL.createObjectURL(t);S0(r,n),setTimeout(()=>URL.revokeObjectURL(r),x0)}catch(e){if(D(e))return;throw e}}var T0=[{ext:`jpg`,label:`JPG`},{ext:`png`,label:`PNG`},{ext:`gif`,label:`GIF`},{ext:`webp`,label:`WebP`},{ext:`svg`,label:`SVG`},{ext:`avif`,label:`AVIF`},{ext:`bmp`,label:`BMP`},{ext:`dng`,label:`DNG`},{ext:`arw`,label:`ARW`},{ext:`cr2`,label:`CR2`},{ext:`nef`,label:`NEF`},{ext:`orf`,label:`ORF`},{ext:`sr2`,label:`SR2`}],E0=va([`name`,`size`,`date`,`type`,`dimensions`],`sortField`),ev=va([`asc`,`desc`],`sortOrder`),tv=P(new Set,`filterTypes`),nv=P(``,`searchQuery`),rv=_a(!0,`includeSubfolders`),iv=P(0,`filterSizeMin`),av=P(1/0,`filterSizeMax`),ov=F(()=>{let e=0;return tv().size>0&&e++,iv()>0&&e++,av()<1/0&&e++,nv()!==``&&e++,e},`filters.imageCount`),sv=F(()=>ov()+Number(!rv()),`filters.activeCount`),cv=F(()=>{let e=iv();return e>0?String(Math.round(e/1024)):``},`filters.sizeMinKb`),lv=F(()=>{let e=av();return e<1/0?String(Math.round(e/1024)):``},`filters.sizeMaxKb`),uv=m(e=>{tv.set(t=>{let n=new Set(t);return n.has(e)?n.delete(e):n.add(e),n})},`filters.toggleType`),dv=m(()=>{tv.set(new Set)},`filters.clearTypes`),fv=m(()=>{tv.set(new Set),iv.set(0),av.set(1/0),nv.set(``),rv.setTrue()},`filters.clear`),pv=m(e=>{Number.isNaN(e)||iv.set(e*1024)},`filters.setSizeMinKb`),mv=m(e=>{e===null?av.set(1/0):!Number.isNaN(e)&&e>0&&av.set(e*1024)},`filters.setSizeMaxKb`),hv=m(()=>{ev.set(e=>e===`asc`?`desc`:`asc`)},`filters.toggleSortOrder`),gv=e=>e<1024?`${e} B`:e<1048576?`${(e/1024).toFixed(1)} KB`:`${(e/1048576).toFixed(1)} MB`,_v=e=>new Date(e).toLocaleDateString(void 0,{year:`numeric`,month:`short`,day:`numeric`}),vv=(e,t,n)=>e&&t?`${e} x ${t}`:n,yv=e=>e===0?``:e===1?`1 image`:`${e} images`,bv=e=>{let t=e.lastIndexOf(`.`),n=t>0?e.slice(Math.max(0,t-4)):e.slice(-6);return e.length<=n.length+4?{head:e,tail:``}:{head:e.slice(0,e.length-n.length),tail:n}},xv=`Orientation`,Sv={1:`Normal`,2:`Mirror horizontal`,3:`Rotate 180°`,4:`Mirror vertical`,5:`Mirror horizontal, rotate 270° CW`,6:`Rotate 90° CW`,7:`Mirror horizontal, rotate 90° CW`,8:`Rotate 270° CW`},Cv={state:`invalid`,value:0,degrees:0,mirrored:!1,label:`Unknown`,cssImageOrientation:`none`},wv={state:`not_set`,value:0,degrees:0,mirrored:!1,label:`Not set`,cssImageOrientation:`from-image`};function Tv(e){if(e===void 0||e.trim()===``)return wv;let t=e.split(`,`)[0]?.trim()??``,n=Number.parseInt(t,10);return!Number.isFinite(n)||n<1||n>8?{...Cv,value:Number.isFinite(n)?n:0}:{state:`valid`,value:n,degrees:ey(n),mirrored:ty(n),label:Sv[n]??`Unknown`,cssImageOrientation:`from-image`}}function Ev(e){return e?Tv(e[xv]):wv}function ey(e){switch(e){case 1:case 2:return 0;case 3:case 4:return 180;case 6:case 7:return 90;case 5:case 8:return 270;default:return 0}}function ty(e){switch(e){case 1:case 3:case 6:case 8:return!1;case 2:case 4:case 5:case 7:return!0;default:return!1}}function ny(e){return e.state===`valid`&&(e.degrees===90||e.degrees===270)}function ry(e){return e.state===`valid`&&(e.degrees!==0||e.mirrored)}var iy={6:8,8:6};function ay(e){if(e.state!==`valid`)return e;let t=iy[e.value]??e.value;return Tv(String(t))}function oy(e,t,n,r){return r||!ny(Ev(n))?{width:e,height:t}:{width:t,height:e}}function sy(e,t,n=!1){if(t||n)return`none`;let r=Ev(e);if(r.state===`valid`)return r.cssImageOrientation}async function cy(e,t){if(t.state!==`valid`)return e;let n=t.degrees!==0,r=t.mirrored;if(!n&&!r)return e;let i=e.width,a=e.height,o=t.degrees===90||t.degrees===270,s=o?a:i,c=o?i:a,l=new OffscreenCanvas(s,c),u=l.getContext(`2d`);return u?(u.translate(s/2,c/2),t.degrees!==0&&u.rotate(t.degrees*Math.PI/180),r&&u.scale(-1,1),u.drawImage(e,-i/2,-a/2),e.close(),createImageBitmap(l)):e}var ly=new Map([[0,`No Flash`],[1,`Fired`],[5,`Fired, Return not detected`],[7,`Fired, Return detected`],[8,`On, Did not fire`],[9,`On, Fired`],[13,`On, Return not detected`],[15,`On, Return detected`],[16,`Off, Did not fire`],[20,`Off, Did not fire, Return not detected`],[24,`Auto, Did not fire`],[25,`Auto, Fired`],[29,`Auto, Fired, Return not detected`],[31,`Auto, Fired, Return detected`],[32,`No flash function`],[48,`Off, No flash function`],[65,`Fired, Red-eye reduction`],[69,`Fired, Red-eye reduction, Return not detected`],[71,`Fired, Red-eye reduction, Return detected`],[73,`On, Red-eye reduction`],[77,`On, Red-eye reduction, Return not detected`],[79,`On, Red-eye reduction, Return detected`],[80,`Off, Red-eye reduction`],[88,`Auto, Did not fire, Red-eye reduction`],[89,`Auto, Fired, Red-eye reduction`],[93,`Auto, Fired, Red-eye reduction, Return not detected`],[95,`Auto, Fired, Red-eye reduction, Return detected`]]),uy=new Map([[1,`Uncompressed`],[2,`CCITT 1D`],[3,`T4/Group 3 Fax`],[4,`T6/Group 4 Fax`],[5,`LZW`],[6,`JPEG (old-style)`],[7,`JPEG`],[8,`Adobe Deflate`],[9,`JBIG B&W`],[10,`JBIG Color`],[99,`JPEG`],[262,`Kodak 262`],[32766,`Next`],[32767,`Sony ARW Compressed`],[32769,`Packed RAW`],[32770,`Samsung SRW Compressed`],[32771,`CCIRLEW`],[32772,`Samsung SRW Compressed 2`],[32773,`PackBits`],[32809,`Thunderscan`],[32867,`Kodak KDC Compressed`],[32895,`IT8CTPAD`],[32896,`IT8LW`],[32897,`IT8MP`],[32898,`IT8BL`],[32908,`PixarFilm`],[32909,`PixarLog`],[32946,`Deflate`],[32947,`DCS`],[33003,`Aperio JPEG 2000 YCbCr`],[33005,`Aperio JPEG 2000 RGB`],[34661,`JBIG`],[34676,`SGILog`],[34677,`SGILog24`],[34712,`JPEG 2000`],[34713,`Nikon NEF Compressed`],[34715,`JBIG2 TIFF FX`],[34718,`Microsoft Document Imaging (MDI) Binary Level Codec`],[34719,`Microsoft Document Imaging (MDI) Progressive Transform Codec`],[34720,`Microsoft Document Imaging (MDI) Vector`],[34887,`ESRI Lerc`],[34892,`Lossy JPEG`],[34925,`LZMA2`],[34926,`Zstd`],[34927,`WebP`],[34933,`PNG`],[34934,`JPEG XR`],[65e3,`Kodak DCR Compressed`],[65535,`Pentax PEF Compressed`]]),dy=[`not defined`,`manual`,`normal`,`aperture priority`,`shutter priority`,`program creative`,`high-speed program`,`portrait mode`,`landscape mode`],fy=`GPS Latitude`,py=`GPS Longitude`,my=`GPS Latitude Ref`,hy=`GPS Longitude Ref`,gy=`GPS Altitude`;function _y(e){let t=e.trim().split(`/`);if(t.length!==2)return null;let n=Number(t[0]),r=Number(t[1]);return!Number.isFinite(n)||!Number.isFinite(r)?null:{numerator:n,denominator:r}}function vy(e){let t=_y(e);if(!t){let t=Number(e);return Number.isFinite(t)?t:null}return t.denominator===0?null:t.numerator/t.denominator}function yy(e){let t=_y(e);if(!t)return e;if(t.denominator===1)return String(t.numerator);if(t.denominator===0)return e;let n=t.numerator/t.denominator;return Number.isInteger(n)?String(n):e}function by(e){let t=e[`Aperture Value`]??e.ApertureValue;if(t){let e=vy(t);if(e!==null)return`f/${(1.4142**e).toFixed(1)}`}let n=e.FNumber??e[`F Number`];if(n){let e=yy(n);return e.startsWith(`f/`)?e:`f/${e}`}return``}function xy(e){let t=e[`Exposure Time`]??e.ExposureTime;if(!t)return``;let n=_y(t);if(!n)return t;let{numerator:r,denominator:i}=n;if(i===0)return t;if(r<=i&&r!==0)return`1/${Math.round(i/r)} sec`;let a=r/i;return`${Number.isInteger(a)?a:a.toFixed(1)} sec`}function Sy(e){let t=e[`Exposure Mode`]??e.ExposureMode;if(!t)return``;let n=Number.parseInt(t.split(`,`)[0]?.trim()??``,10);return!Number.isFinite(n)||n<0||n>=dy.length?t:dy[n]??t}function Cy(e){let t=e.Flash;if(!t)return``;let n=Number.parseInt(t.split(`,`)[0]?.trim()??``,10);return Number.isFinite(n)?ly.get(n)??t:t}function wy(e){let t=e.Compression;if(!t)return``;let n=Number.parseInt(t.split(`,`)[0]?.trim()??``,10);return Number.isFinite(n)?uy.get(n)??String(n):t}function Ty(e){let t=e[`Focal Length`]??e.FocalLength;if(!t)return``;let n=vy(t.split(`,`)[0]?.trim()??t);return n===null?t:`${n} mm`}function Ey(e){let t=e.trim().split(/\s*,\s*|\s+/);if(t.length>3||t.includes(``))return e;let[n,r=0,i=0]=t.map(vy);if(n===null||r===null||i===null||n<0||r<0||i<0)return e;let a=(n*60+r)*60+i,o=Number(a.toFixed(6)),s=[`${Math.floor(o/3600)}°`,`${Math.floor(o/60)%60}'`,`${(o%60).toFixed(6)}''`],c=Number.isInteger(r)&&Number.isInteger(n)?t.length:3;return s.slice(0,c).join(` `)}function e2(e){let t=e[gy];if(!t)return``;let n=vy(t.split(`,`)[0]?.trim()??t);return n===null?t:`${n} m`}function t2(e){let t=e[fy],n=e[my]??`N`,r=e[py],i=e[hy]??`E`;if(!t||!r)return``;let a=Ey(t).split(` `).join(`+`),o=Ey(r).split(` `).join(`+`);return!a||!o?``:`https://maps.google.com/maps?q=+${n}+${a}+${i}+${o}`}function n2(e,t,n){if(!t)return``;switch(e){case xv:return Ev(n).label;case`Aperture Value`:case`ApertureValue`:case`FNumber`:case`F Number`:return by(n)||yy(t);case`Exposure Time`:case`ExposureTime`:return xy(n)||t;case`Exposure Mode`:case`ExposureMode`:return Sy(n)||t;case`Flash`:return Cy(n)||t;case`Compression`:return wy(n)||t;case`Focal Length`:case`FocalLength`:return Ty(n)||t;case fy:case py:return Ey(t);case gy:return e2(n)||t;default:return t.includes(`/`)?yy(t):t}}function r2(e){if(!e)return[];let t=[],n=e.Make,r=e.Model;(n||r)&&t.push({label:`Camera`,value:[n,r].filter(Boolean).join(` `)});let i=xy(e);i&&t.push({label:`Exposure`,value:i});let a=by(e);a&&t.push({label:`Aperture`,value:a});let o=e.ISO??e.ISOSpeedRatings;o&&t.push({label:`ISO`,value:o.split(`,`)[0]?.trim()??o});let s=Cy(e);s&&t.push({label:`Flash`,value:s});let c=Ty(e);c&&t.push({label:`Focal Length`,value:c});let l=Sy(e);l&&t.push({label:`Exposure Mode`,value:l});let u=Ev(e);u.state===`valid`&&t.push({label:`Orientation`,value:u.label});let d=t2(e);if(d){let n=e[my]??``,r=e[hy]??``,i=e[fy],a=e[py],o=i&&a?`${n} ${Ey(i)}, ${r} ${Ey(a)}`:`View on map`;t.push({label:`GPS`,value:o,href:d})}let f=e2(e);return f&&t.push({label:`Altitude`,value:f}),t}var i2=new Set([`Make`,`Model`,`Exposure Time`,`ExposureTime`,`FNumber`,`F Number`,`Aperture Value`,`ApertureValue`,`ISO`,`ISOSpeedRatings`,`Flash`,`Focal Length`,`FocalLength`,`Exposure Mode`,`ExposureMode`,`Compression`,xv,fy,py,my,hy,gy]),a2=0x66747970,o2=0x6d657461,s2=0x69707270,c2=0x6970636f,l2=0x69737065,u2=0x61766966,d2=0x61766973,f2=8;function p2(e){if(e.byteLength<16)return!1;let t=e.getUint32(0);if(t<16||t>e.byteLength||e.getUint32(4)!==a2)return!1;let n=e.getUint32(8);if(n===u2||n===d2)return!0;for(let n=16;n+4<=t;n+=4){let t=e.getUint32(n);if(t===u2||t===d2)return!0}return!1}function m2(e,t,n){if(t+8>n)return 0;let r=e.getUint32(t);if(r===0)return n;if(r===1){if(t+16>n)return 0;let r=e.getUint32(t+8),i=e.getUint32(t+12);return r===0?t+i:0}return t+r}function h2(e,t){return e.getUint32(t)===1?16:8}function g2(e,t,n){if(t+12>n)return null;let r=e.getUint32(t+4),i=e.getUint32(t+8);return r===0||i===0?null:{width:r,height:i}}function _2(e,t,n,r=0){if(r>f2)return null;let i=t;for(;i+8<=n;){let t=e.getUint32(i+4),a=m2(e,i,n);if(a<=i||a>n)return null;let o=h2(e,i),s=i+o;if(t===l2)return g2(e,s,a);if(t===o2||t===s2||t===c2){let n=_2(e,t===o2?s+4:s,a,r+1);if(n)return n}i=a}return null}function v2(e){if(!p2(e))return null;let t=_2(e,0,e.byteLength);return t?{...t,format:`avif`}:null}function y2(e){if(e.byteLength<26||e.getUint8(0)!==66||e.getUint8(1)!==77)return null;if(e.getUint32(14,!0)===12){let t=e.getUint16(18,!0),n=e.getUint16(20,!0);return t>0&&n>0?{width:t,height:n}:null}let t=e.getInt32(18,!0),n=Math.abs(e.getInt32(22,!0));return t>0&&n>0?{width:t,height:n}:null}function b2(e){if(e.byteLength<10)return null;let t=e.getUint8(0)===71&&e.getUint8(1)===73&&e.getUint8(2)===70&&e.getUint8(3)===56&&e.getUint8(4)===55&&e.getUint8(5)===97,n=e.getUint8(0)===71&&e.getUint8(1)===73&&e.getUint8(2)===70&&e.getUint8(3)===56&&e.getUint8(4)===57&&e.getUint8(5)===97;if(!t&&!n)return null;let r=e.getUint16(6,!0),i=e.getUint16(8,!0);return r>0&&i>0?{width:r,height:i}:null}var x2=12,S2=16,C2=20,w2=0x49484452;function T2(e){if(e.byteLength<24||e.getUint32(0)!==0x89504e47||e.getUint32(4)!==0xd0a1a0a||e.getUint32(x2)!==w2)return null;let t=e.getUint32(S2),n=e.getUint32(C2);return t===0||n===0?null:{width:t,height:n}}var E2=4096;function e4(e){let t=e.trim().match(/^(\d+(?:\.\d+)?)(px)?$/);return t?parseFloat(t[1]):null}function t4(e){let t=e.trim().split(/[\s,]+/);if(t.length!==4)return null;let n=parseFloat(t[2]),r=parseFloat(t[3]);return!isFinite(n)||!isFinite(r)||n<=0||r<=0?null:{width:Math.round(n),height:Math.round(r)}}function n4(e){let t=e.indexOf(`<svg`);if(t===-1)return null;let n=t+4,r=!1,i=``;for(;n<e.length;){let a=e[n];if(r)a===i&&(r=!1);else if(a===`"`||a===`'`)r=!0,i=a;else if(a===`>`)return e.slice(t+4,n);n++}return null}function r4(e){return e.slice(0,E2).text().then(e=>{let t=n4(e);if(!t)return null;let n=t.match(/\bwidth\s*=\s*["']([^"']*)["']/),r=t.match(/\bheight\s*=\s*["']([^"']*)["']/),i=t.match(/\bviewBox\s*=\s*["']([^"']*)["']/),a=n?e4(n[1]):null,o=r?e4(r[1]):null;return a!==null&&o!==null?{width:Math.round(a),height:Math.round(o)}:i?t4(i[1]):null})}var i4=12;function a4(e){if(e.byteLength<30||e.getUint32(0)!==0x52494646||e.getUint32(8)!==0x57454250)return null;let t=e.getUint32(i4);if(t===0x56503820){if(e.byteLength<30||e.getUint8(23)!==157||e.getUint8(24)!==1||e.getUint8(25)!==42)return null;let t=e.getUint8(26)|e.getUint8(27)<<8,n=e.getUint8(28)|e.getUint8(29)<<8,r=t&16383,i=n&16383;return r>0&&i>0?{width:r,height:i}:null}if(t===0x5650384c){if(e.byteLength<25||e.getUint8(20)!==47)return null;let t=e.getUint32(21,!0);return{width:(t&16383)+1,height:(t>>14&16383)+1}}return t===0x56503858?e.byteLength<30?null:{width:(e.getUint8(24)|e.getUint8(25)<<8|e.getUint8(26)<<16)+1,height:(e.getUint8(27)|e.getUint8(28)<<8|e.getUint8(29)<<16)+1}:null}var o4=.9;function s4(e){if(!e)return;let t=e.toLowerCase().split(`.`).pop();switch(t){case`dng`:case`arw`:case`cr2`:case`nef`:case`orf`:case`sr2`:return t}}function c4(e,t){return e}function l4(e){return e.byteLength<4?`unknown`:e.getUint32(0)===0x89504e47?`png`:e.getUint16(0)===65496?`jpeg`:e.getUint8(0)===71&&e.getUint8(1)===73&&e.getUint8(2)===70?`gif`:e.byteLength>=12&&e.getUint32(0)===0x52494646&&e.getUint32(8)===0x57454250?`webp`:e.getUint8(0)===66&&e.getUint8(1)===77?`bmp`:`unknown`}function u4(e){return e.type.toLowerCase()===`image/svg+xml`}function d4(e){return e?{Orientation:e}:void 0}async function f4(e,t){let n=await e.slice(0,ep).arrayBuffer(),r=new DataView(n),i=l4(r);if(i===`jpeg`){let n=np(e.size),r=await e.slice(0,n).arrayBuffer(),i=new DataView(r),a=rh(i);if(a){let e=mm(i),n=lh(i),r=n?{blob:n}:void 0;return c4({width:a.width,height:a.height,format:`jpeg`,isProgressive:a.isProgressive,hasExifThumbnail:r!==void 0,exif:e===null?void 0:d4(_m(i,e)),embeddedPreview:r},t?.filename)}}if(i===`png`){let n=np(e.size),r=await e.slice(0,n).arrayBuffer(),i=new DataView(r),a=T2(i);if(a){let e=dm(i);return c4({...a,format:`png`,isProgressive:!1,hasExifThumbnail:!1,exif:e===null?void 0:d4(_m(i,e))},t?.filename)}}if(i===`gif`){let e=b2(r);if(e)return c4({...e,format:`gif`,isProgressive:!1,hasExifThumbnail:!1},t?.filename)}if(i===`webp`){let n=np(e.size),r=await e.slice(0,n).arrayBuffer(),i=new DataView(r),a=a4(i);if(a){let e=fm(i);return c4({...a,format:`webp`,isProgressive:!1,hasExifThumbnail:!1,exif:e===null?void 0:d4(_m(i,e))},t?.filename)}}if(i===`bmp`){let e=y2(r);if(e)return c4({...e,format:`bmp`,isProgressive:!1,hasExifThumbnail:!1},t?.filename)}let a=v2(r);if(a)return c4({...a,isProgressive:!1,hasExifThumbnail:!1},t?.filename);if(s_(r)){let n=g1(r,s4(t?.filename),e.size);if(n)return c4({width:n.width,height:n.height,format:n.format,isProgressive:!1,hasExifThumbnail:n.hasPreview,exif:n.exif},t?.filename)}if(u4(e)||_4(r)){let n=await r4(e);if(n)return c4({...n,format:`svg`,isProgressive:!1,hasExifThumbnail:!1},t?.filename)}return null}async function p4(e,t){let n=await e.slice(0,ep).arrayBuffer(),r=new DataView(n),i=l4(r);if(i===`jpeg`){let n=np(e.size),r=await e.slice(0,n).arrayBuffer(),i=new DataView(r),a=rh(i);if(a){let e=vm(i)??void 0,n=lh(i),r=n?{blob:n}:void 0;return c4({width:a.width,height:a.height,format:`jpeg`,isProgressive:a.isProgressive,hasExifThumbnail:r!==void 0,exif:e,embeddedPreview:r},t?.filename)}}if(i===`png`){let n=np(e.size),r=await e.slice(0,n).arrayBuffer(),i=new DataView(r),a=T2(i);if(a){let e=dm(i),n=e===null?void 0:hm(i,e)??void 0;return c4({...a,format:`png`,isProgressive:!1,hasExifThumbnail:!1,exif:n},t?.filename)}}if(i===`gif`){let e=b2(r);if(e)return c4({...e,format:`gif`,isProgressive:!1,hasExifThumbnail:!1},t?.filename)}if(i===`webp`){let n=np(e.size),r=await e.slice(0,n).arrayBuffer(),i=new DataView(r),a=a4(i);if(a){let e=fm(i),n=e===null?void 0:hm(i,e)??void 0;return c4({...a,format:`webp`,isProgressive:!1,hasExifThumbnail:!1,exif:n},t?.filename)}}if(i===`bmp`){let e=y2(r);if(e)return c4({...e,format:`bmp`,isProgressive:!1,hasExifThumbnail:!1},t?.filename)}let a=v2(r);if(a)return c4({...a,isProgressive:!1,hasExifThumbnail:!1},t?.filename);if(s_(r)){let n=h1(r,s4(t?.filename),e.size);if(n){let r=Math.max(n.width,n.height),i=await _1(e,n.format,{signal:t?.signal,minLongEdge:Math.round(r*o4)});return c4({width:n.width,height:n.height,format:n.format,isProgressive:!1,hasExifThumbnail:n.hasPreview||i!==null,exif:n.exif,embeddedPreview:i?{blob:i.blob,width:i.width,height:i.height}:void 0},t?.filename)}}if(u4(e)||_4(r)){let n=await r4(e);if(n)return c4({...n,format:`svg`,isProgressive:!1,hasExifThumbnail:!1},t?.filename)}return null}var m4=new Uint8Array([60,115,118,103]),h4=new Uint8Array([60,63,120,109,108]),g4=256;function _4(e){let t=0;for(e.byteLength>=3&&e.getUint8(0)===239&&e.getUint8(1)===187&&e.getUint8(2)===191&&(t=3);t<e.byteLength;){let n=e.getUint8(t);if(n!==32&&n!==9&&n!==10&&n!==13)break;t++}let n=Math.min(t+g4,e.byteLength);for(let r=t;r<=n-4;r++){if(e.getUint8(r)===m4[0]&&e.getUint8(r+1)===m4[1]&&e.getUint8(r+2)===m4[2]&&e.getUint8(r+3)===m4[3])return!0;if(r<=n-5&&e.getUint8(r)===h4[0]&&e.getUint8(r+1)===h4[1]&&e.getUint8(r+2)===h4[2]&&e.getUint8(r+3)===h4[3]&&e.getUint8(r+4)===h4[4]){for(let t=r+5;t<=Math.min(r+200,n)-4;t++)if(e.getUint8(t)===m4[0]&&e.getUint8(t+1)===m4[1]&&e.getUint8(t+2)===m4[2]&&e.getUint8(t+3)===m4[3])return!0}}return!1}var v4=`/9j/4QAiRXhpZgAATU0AKgAAAAgAAQESAAMAAAABAAYAAAAAAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAABAAIDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAj/xAAbEAEAAAcAAAAAAAAAAAAAAAAAAQMFBjV0sv/EABUBAQEAAAAAAAAAAAAAAAAAAAUJ/8QAGxEAAAcBAAAAAAAAAAAAAAAAAAECBAU1c7L/2gAMAwEAAhEDEQA/AIHuHP1LZm9xAU2galpmjkgBNWbrRfRj/9k=`,y4=null;async function b4(){try{let e=Uint8Array.from(atob(v4),e=>e.charCodeAt(0)),t=await createImageBitmap(new Blob([e],{type:`image/jpeg`}),{imageOrientation:`none`}),n=t.width===1&&t.height===2;return t.close(),n}catch{return!1}}var x4=0x6000000,S4=16384,C4=1.15,w4=[192,256,384,512,768,1024,1536,2048];function T4(e,t){return e*t/1e6}function E4(e,t){return e*t*4}function e3(e){return Math.max(e.width,e.height)}function t3(e){let t=Math.max(1,Math.ceil(e));for(let e of w4)if(t<=e)return e;return w4[w4.length-1]}function n3(e,t,n){return n===`cover`?Math.max(t.width/e.width,t.height/e.height):Math.min(t.width/e.width,t.height/e.height)}function r3(e,t,n){let r=Math.min(n3(e,t,n),1);return{width:Math.max(1,Math.round(e.width*r)),height:Math.max(1,Math.round(e.height*r))}}function i3(e,t){return E4(e.width,e.height)*(1+t)<=x4}function a3(e,t,n){let r=Math.max(1,n),i=S4,a=Math.min(e.width,t.width,r,i),o=Math.min(e.height,t.height,r,i),s=e.width/e.height;return a/o>s?a=Math.max(1,Math.round(o*s)):o=Math.max(1,Math.round(a/s)),a=Math.min(a,t.width,r,i),o=Math.min(o,t.height,r,i),{width:Math.max(1,a),height:Math.max(1,o)}}function o3(e,t){let n=Math.max(1,e),r=Math.max(1,Math.ceil(t)),i=[4,5,6,7,8].map(e=>Math.max(1,Math.round(n*e/8)));for(let e of i)if(e>=r)return e;return n}function s3(e,t){let n=T4(e.width,e.height);if(n<=t)return e;let r=Math.sqrt(t/n);return{width:Math.max(1,Math.round(e.width*r)),height:Math.max(1,Math.round(e.height*r))}}function c3(e,t,n){let r=Math.max(1,n.zoom??1),i=n.preloadCount??0,a=e3(r3(e,t,`contain`)),o=e3(e);if(a>=o&&i3(e,i))return`original`;let s=function(e,t){let n=e3(e),r=Math.min(1,t/n);return{width:Math.max(1,Math.round(e.width*r)),height:Math.max(1,Math.round(e.height*r))}}(e,o3(o,a));return s=s3(s,24),s=a3(s,e,n.panelLongEdge),e3(s)>=o&&i3(e,i)?`original`:(r>1&&i3(e,i),s)}function l3(e,t,n){let r=Math.max(1,n.zoom??1),i=n.preloadCount??0;if(n3(e,t,n.objectFit)>=1)return`original`;if(r>1.001)return c3(e,t,n);let a=r3(e,t,n.objectFit),o=e3(a);return e3(e)/o<=1.5&&i3(e,i)||n.slotKind===`lightbox`&&T4(e.width,e.height)<=4||a.width*a.height>=e.width*e.height*.7?`original`:s3(a3(a,e,n.panelLongEdge),24)}var u3=2;function d3(e,t){if(e?.aborted){for(let e of t)e.close();throw e.reason??new DOMException(`Bitmap decode aborted`,`AbortError`)}}async function f3(e,t,n){let r=e,i=0;for(;e3({width:r.width,height:r.height})/e3(t)>u3&&i<8;){i+=1;let e=Math.max(t.width,Math.round(r.width/u3)),a=Math.max(t.height,Math.round(r.height/u3)),o=await createImageBitmap(r,{resizeWidth:e,resizeHeight:a,resizeQuality:`medium`});d3(n,[r,o]),r.close(),r=o}if(r.width===t.width&&r.height===t.height)return r;let a=await createImageBitmap(r,{resizeWidth:t.width,resizeHeight:t.height,resizeQuality:`medium`});return d3(n,[r,a]),r.close(),a}function p3(e){return{width:e.height,height:e.width}}var m3=[8,4,2];function h3(e,t){for(let n of m3){let r={width:Math.ceil(e.width/n),height:Math.ceil(e.height/n)};if(r.width>=t.width&&r.height>=t.height)return r}return null}async function g3(e){let{width:t,height:n}=e.visibleRect??{width:e.codedWidth,height:e.codedHeight},r=new Uint8ClampedArray(t*n*4);return await e.copyTo(r,{format:`RGBA`}),createImageBitmap(new ImageData(r,t,n))}async function _3(e,t,n){if(t?.format!==`jpeg`||typeof ImageDecoder>`u`)return null;let r=h3(t,n);if(!r)return null;let i=null;try{i=new ImageDecoder({data:e.stream(),type:`image/jpeg`,desiredWidth:r.width,desiredHeight:r.height});let{image:n}=await i.decode();try{let e=ry(Ev(t.exif))?await g3(n):await createImageBitmap(n);return e.width!==r.width||e.height!==r.height?(e.close(),null):e}finally{n.close()}}catch{return null}finally{i?.close()}}async function v3(e,t,n){let{ignoreExifOrientation:r,target:i,signal:a}=n;if(t?.format===`svg`&&typeof Image<`u`){d3(a,[]);let n=URL.createObjectURL(e);try{let e=new Image;e.src=n,await e.decode(),d3(a,[]);let{width:r,height:o}=i??t,s=new OffscreenCanvas(r,o),c=s.getContext(`2d`);if(!c)throw Error(`Failed to get SVG canvas context`);return c.drawImage(e,0,0,r,o),{bitmap:s.transferToImageBitmap(),orientationBaked:!1,browserOriented:!1}}finally{URL.revokeObjectURL(n)}}let o=Ev(t?.exif),s=ry(o),c=ny(o);if(i){let n=c&&!r?p3(i):i,l=await _3(e,t,n);if(l){d3(a,[l]);let e=await f3(l,n,a);return!s||r?{bitmap:e,orientationBaked:!1,browserOriented:!1}:(e=await cy(e,o),d3(a,[e]),{bitmap:e,orientationBaked:!0,browserOriented:!1})}}let l=s&&await(y4??=b4()),u=i&&c&&(l?r:!r)?p3(i):i,d=await createImageBitmap(e,{imageOrientation:`none`,resizeQuality:`medium`,...u&&{resizeWidth:u.width,resizeHeight:u.height}});return d3(a,[d]),u&&(d=await f3(d,u,a)),s?l?r?(d=await cy(d,ay(o)),d3(a,[d]),{bitmap:d,orientationBaked:!1,browserOriented:!1}):{bitmap:d,orientationBaked:!0,browserOriented:!0}:r?{bitmap:d,orientationBaked:!1,browserOriented:!1}:(d=await cy(d,o),d3(a,[d]),{bitmap:d,orientationBaked:!0,browserOriented:!1}):{bitmap:d,orientationBaked:!1,browserOriented:!1}}async function y3(e,t,n,r,i){let{bitmap:a,browserOriented:o}=await v3(e,n,{ignoreExifOrientation:r,target:t,signal:i}),s=document.createElement(`canvas`);if(s.width=a.width,s.height=a.height,o){let e=s.getContext(`2d`);if(!e)throw a.close(),Error(`Failed to get 2D canvas context`);try{e.drawImage(a,0,0)}finally{a.close()}return s}let c=s.getContext(`bitmaprenderer`);if(!c)throw a.close(),Error(`Failed to get bitmaprenderer context`);return c.transferFromImageBitmap(a),s}function b3(e){e.width=0,e.height=0}function x3(e){return e.reason??new DOMException(`Task aborted`,`AbortError`)}function S3(e){if(e.reason instanceof Error)return e.reason;let t=Error(String(e.reason??`thumbnail request aborted`));return t.name=`AbortError`,t}function C3(e){if(e?.aborted)throw S3(e)}function w3(e){return e instanceof Error&&e.name===`AbortError`}var T3=function(e){let t=0,n=[],r=r=>new Promise((i,a)=>{if(r?.aborted){a(x3(r));return}if(t<e){t+=1,i();return}let o=()=>{let e=n.indexOf(s);e>=0&&n.splice(e,1),a(x3(r))},s=()=>{r?.removeEventListener(`abort`,o),t+=1,i()};r?.addEventListener(`abort`,o,{once:!0}),n.push(s)}),i=()=>{--t,n.shift()?.()};return async(e,t)=>{await r(t);try{return await e()}finally{i()}}}(globalThis.navigator?.hardwareConcurrency??4),E3=new Set([`png`,`gif`,`webp`,`bmp`,`svg`,`avif`]);async function e6(e,t,n,r,i=!1,a,o=!1){if(a?.aborted)throw e.close(),S3(a);let{width:s,height:c}=e,l=Math.min(t/s,t/c,1),u=Math.max(1,Math.round(s*l)),d=Math.max(1,Math.round(c*l)),f=new OffscreenCanvas(u,d),p=f.getContext(`2d`);if(!p)throw e.close(),Error(`Failed to get 2D canvas context`);try{o||(p.fillStyle=`#ffffff`,p.fillRect(0,0,u,d)),p.drawImage(e,0,0,u,d)}finally{e.close()}C3(a);let m=o?`image/webp`:`image/jpeg`,h=await f.convertToBlob({type:m,quality:n});return C3(a),{url:URL.createObjectURL(h),width:u,height:d,source:r,orientationBaked:i}}async function t6(e,t,n,r,i,a){C3(a);let o,s;if(r){let e=oy(r.width,r.height,r.exif,i);if(e.width>t||e.height>t){let n=Math.min(t/e.width,t/e.height);o={width:Math.max(1,Math.round(e.width*n)),height:Math.max(1,Math.round(e.height*n))}}}try{s=await T3(()=>v3(e,r,{ignoreExifOrientation:i,target:o,signal:a}),a)}catch(e){throw w3(e)?e:a?.aborted?S3(a):Error(`Failed to decode image: ${e instanceof Error?e.message:String(e)}`)}let{bitmap:c,orientationBaked:l}=s;if(a?.aborted)throw c.close(),S3(a);return e6(c,t,n,`generated`,l,a,r!==null&&E3.has(r.format))}async function n6(e,t,n,r,i,a,o){if(!e)return null;let s,c;try{C3(a);let l=await createImageBitmap(e);if(a?.aborted)throw l.close(),S3(a);let{width:u,height:d}=l;if(!(c=u>=t||d>=t)&&!o)return l.close(),null;let f=!1;if(!i){let e=Ev(r?.exif);if(e.state===`valid`&&(e.degrees!==0||e.mirrored)){if(l=await cy(l,e),a?.aborted)throw l.close(),S3(a);f=!0}}s=await e6(l,t,n,`exif`,f,a)}catch(e){if(w3(e))throw e;return null}if(c)return s;try{o(s)}catch(e){throw o6(s),e}return null}async function r6(e,t,n,r,i,a,o){C3(a);let s=r?.embeddedPreview?.blob??await uh(e);return C3(a),n6(s,t,n,r,i,a,o)}async function i6(e,t,n,r,i,a){let o=Ef(r?.format)?r.format:void 0;C3(a);let s=r?.embeddedPreview?.blob??await v1(e,o,{minLongEdge:t,signal:a});if(C3(a),!s)return null;let c=await f4(s);C3(a);let{bitmap:l,orientationBaked:u}=await v3(s,c,{ignoreExifOrientation:i,signal:a});return e6(l,t,n,`exif`,u,a)}async function a6(e,t,n){let r=n?.maxSize??300,i=n?.quality??.75,a=n?.ignoreExifOrientation??!1,o=n?.signal;if(C3(o),t?.format===`jpeg`){let s=await r6(e,r,i,t,a,o,n?.onPreview);if(s)return s}if(function(e){return Ef(e?.format)}(t)){let n=await i6(e,r,i,t,a,o);if(n)return n;throw Error(`No embedded preview found in RAW file`)}return t6(e,r,i,t,a,o)}function o6(e){URL.revokeObjectURL(e.url)}function s6(e){return new Worker(new URL(`rawDevelop.worker-QzXxbFZC.js`,import.meta.url).href,{name:e?.name})}var c6=.92,l6=3,u6={useCameraWb:!0,useCameraMatrix:1,outputColor:1,outputBps:8,userQual:3,userFlip:0},d6=null,f6=null,p6=[];function m6(e){return e.worker}function h6(e){let t=e.instance;t&&(m6(t).terminate(),e.instance=null)}function g6(){return new DOMException(`Raw develop aborted`,`AbortError`)}function _6(e){let t=()=>{},n=new Promise((e,n)=>{t=n});n.catch(()=>{});let r=e=>{t(Error(`LibRaw worker crashed: `+e))},i=e=>{r(e.message||e.type)},a=()=>{r(`messageerror`)};return e.addEventListener(`error`,i),e.addEventListener(`messageerror`,a),{failure:n,stop:()=>{e.removeEventListener(`error`,i),e.removeEventListener(`messageerror`,a)}}}function v6(e,t,n){return t.aborted?Promise.reject(g6()):new Promise((r,i)=>{let a=!1,o=e=>{a||(a=!0,t.removeEventListener(`abort`,s),e())},s=()=>o(()=>i(g6())),c=e=>{o(()=>i(e instanceof Error?e:Error(String(e))))};t.addEventListener(`abort`,s,{once:!0}),n&&n.then(()=>{},c),e.then(e=>o(()=>r(e)),c)})}var y6=null,b6=1,x6=new Map;function S6(){if(!y6){let e=new s6;e.addEventListener(`message`,e=>{let t=x6.get(e.data.id);t&&(x6.delete(e.data.id),`error`in e.data?t.reject(Error(e.data.error)):t.resolve(e.data.blob))}),y6=e}return y6}function C6(e,t,n,r,i,a){let o=S6(),s=b6++;return new Promise((c,l)=>{if(i.aborted){l(g6());return}let u=()=>{x6.delete(s),l(g6())};i.addEventListener(`abort`,u,{once:!0}),x6.set(s,{resolve:e=>{i.removeEventListener(`abort`,u),c(e)},reject:e=>{i.removeEventListener(`abort`,u),l(e)}});let d={id:s,rgb:e,width:t,height:n,quality:c6,degrees:r.degrees,mirrored:r.mirrored,maxDimension:a};o.postMessage(d,[e])})}function w6(e){return!!e&&e.data instanceof Uint8Array&&e.width>0&&e.height>0}function T6(e){let t=e.colors>0?e.colors:3,n=e.width*e.height*t;if(Math.min(e.dataSize,e.data.byteLength)<n||t!==3)return null;if(e.data.byteOffset===0&&e.data.buffer.byteLength===n&&e.data.buffer instanceof ArrayBuffer)return e.data.buffer;let r=e.data.slice(0,n).buffer;return r instanceof ArrayBuffer?r:null}function E6(e,t){return e===void 0||t===void 0||!Number.isFinite(e)||!Number.isFinite(t)||e<=0||t<=0?!1:e<=Math.floor(t/2)}function eb(e,t){if(t)return{degrees:0,mirrored:!1};let n=Ev(e);return n.state===`valid`?{degrees:ey(n.value),mirrored:ty(n.value)}:{degrees:0,mirrored:!1}}async function tb(e,t,n){let{default:r}=await(d6||=o(()=>import(`./dist-DJ3X41b-.js`),[],import.meta.url));if(t.aborted)throw g6();let i=new r;e.instance=i;let a=_6(m6(i));try{let e=new Uint8Array(await v6(n.source.arrayBuffer(),t,a.failure));await v6(i.open(e,{...u6,halfSize:E6(n.maxDimension,n.sourceLongEdge)}),t,a.failure);let r=await v6(i.imageData(),t,a.failure);if(!w6(r))return null;let o=T6(r);if(!o)return null;let s=await C6(o,r.width,r.height,n.orientation,t,n.maxDimension),c=n.orientation.degrees===90||n.orientation.degrees===270,l=c?r.height:r.width,u=c?r.width:r.height,d=Math.max(l,u),f=n.maxDimension?Math.min(d,n.maxDimension):d,p=d>0?f/d:1;return{blob:s,width:Math.max(1,Math.round(l*p)),height:Math.max(1,Math.round(u*p))}}finally{a.stop()}}function nb(){for(;p6.length>0;){let e=p6.shift();if(e.releaseQueueAbort?.(),e.externalSignal?.aborted)e.reject(g6());else return e}return null}function rb(){if(f6)for(let[e,t]of f6.entries()){if(t.abort!==null)continue;let n=nb();if(!n)return;ib(e,n)}}async function ib(e,t){let n=f6;if(!n){t.reject(Error(`Raw develop pool is not available`));return}let r=n[e],i=new AbortController;r.abort=i;let a=()=>{r.abort===i&&i.abort()};t.externalSignal?.addEventListener(`abort`,a,{once:!0});try{let e=await tb(r,i.signal,t);t.resolve(e)}catch(e){if(e instanceof DOMException&&e.name===`AbortError`){t.reject(e);return}t.reject(e instanceof Error?e:Error(String(e)))}finally{t.externalSignal?.removeEventListener(`abort`,a),r.abort===i&&(r.abort=null,h6(r)),rb()}}function ab(e){if(e.externalSignal?.aborted){e.reject(g6());return}let{externalSignal:t}=e;if(t){let n=()=>{let t=p6.indexOf(e);t!==-1&&(p6.splice(t,1),e.reject(g6()))};t.addEventListener(`abort`,n,{once:!0}),e.releaseQueueAbort=()=>t.removeEventListener(`abort`,n)}p6.push(e),rb()}function ob(e,t,n,r,i){return f6||=Array.from({length:l6},()=>({instance:null,abort:null})),new Promise((a,o)=>{ab({source:e,orientation:t,externalSignal:n,maxDimension:r,sourceLongEdge:i,resolve:a,reject:o})})}async function sb(e,t){if(!(typeof Worker<`u`&&typeof OffscreenCanvas<`u`&&typeof crossOriginIsolated<`u`&&crossOriginIsolated))return null;let n=eb(t?.exif,t?.ignoreOrientation??!1);try{return await ob(e,n,t?.signal,t?.maxDimension,t?.sourceLongEdge)}catch(e){if(e instanceof DOMException&&e.name===`AbortError`)throw e;return console.error(`RAW develop failed:`,e),null}}function cb(e){return e instanceof Error?e:new DOMException(String(e),`AbortError`)}function lb(e,t,n=e=>e()){let r=new Set,i=0,a=0,o,s=()=>(o??=r.values()).next().value;function c(){for(;i<t&&r.size;){let e=n(s,r,a);if(!e)break;e.grant()}}class l{signal;priority;cost;candidates;resolve;reject;released=!1;constructor(e,t,n,r,i,a){this.signal=e,this.priority=t,this.cost=n,this.candidates=r,this.resolve=i,this.reject=a}handleEvent(){r.has(this)?this.cancel(this.signal.reason):this.release()}remove(){this.candidates?.delete(this);let e=r.delete(this);return r.size||(o=void 0),e}cancel(e){this.remove()&&(this.detach(),this.reject(cb(e)))}grant(){this.remove()&&(i++,a+=this.cost,this.resolve({start:()=>this.detach(),release:()=>this.release()}))}detach(){this.signal.removeEventListener(`abort`,this)}release(){this.released||(this.released=!0,this.detach(),i--,a=i?Math.max(0,a-this.cost):0,c())}}return{acquire:function(e,t,n=0,i){return new Promise((a,o)=>{if(e.aborted)return o(cb(e.reason));let s=new l(e,t,n,i,a,o);e.addEventListener(`abort`,s,{once:!0}),r.add(s),i?.add(s),c()})},shutdown:function(){for(let t of r)t.cancel(`${e} queue shut down`)},waiting:r}}var ub=32,db=lb(`Bitmap decode`,2,(e,t,n)=>{let r;for(let e of t)if(!(n+e.cost>ub)){if(e.priority===`current`)return e;(!r||r.priority===`preload`&&e.priority===`zoom`)&&(r=e)}return r});function fb(e,t,n){if(!e.aborted&&t===`current`)for(let e of db.waiting)e.priority!==`current`&&e.cancel(`bitmap decode preempted`);return db.acquire(e,t,n)}db.shutdown;var pb=new Uint8Array([0,0,0,24,102,116,121,112,104,101,105,99]),mb=null;async function hb(){if(typeof createImageBitmap!=`function`)return!1;let e=new Blob([pb],{type:`image/heic`});try{return(await createImageBitmap(e)).close(),!0}catch{return!1}}var gb=P(null,`format.heicDecodeSupported`),_b=m(async()=>{if(gb()!==null)return;mb||=hb();let e=await z(mb);gb()===null&&gb.set(e)},`format.ensureHeicDecodeSupportProbed`);F(()=>gb()===!0,`format.browserCanDecodeHeic`);var vb=lb(`Image decode`,1),yb=e=>vb.acquire(e);vb.shutdown;var K=P(null,`lightboxImage`),bb=F(()=>K()!==null,`lightbox.open`),xb=P(1,`lightbox.navigationDirection`),Sb=_a(!0,`lightbox.wrapFolderNavigation`).extend(H(`gallery.wrapFolderNavigation`)),Cb=_a(!1,`lightbox.keepView`).extend(H(`gallery.keepLightboxView`)),wb=_a(!0,`lightbox.showScrubber`).extend(H(`gallery.showLightboxScrubber`)),Tb=P(!1,`filterPanelOpen`),Eb=P(!1,`settingsPanelOpen`),e8=_a(!1,`imageInfoPanel.open`),t8=m(()=>{Tb.set(e=>!e),Tb()&&Eb.set(!1)},`panels.toggleFilter`),n8=m(()=>{Eb.set(e=>!e),Eb()&&Tb.set(!1)},`panels.toggleSettings`),r8=2500,i8={zoom:1,x:0,y:0},q=F(()=>{if(!bb())return null;let e=`lightbox#${V(K).source.relativePath}`,t=P(i8,`${e}._view`).extend(ii(e=>(K(),V(Cb)?e:i8))),n=P(null,`${e}.panStart`),r=_a(!1,`${e}.playing`),i=P(!1,`${e}.fullscreen`),a=P(!0,`${e}._controlsVisible`),o=P(Date.now(),`${e}._lastActivity`);return oa(async()=>{if(a()&&!n()){for(;;){let e=V(o)+r8-Date.now();if(e<=0)break;await z(y(e))}a.set(!1)}},`${e}._hideControls`),{view:t,panStart:n,playing:r,fullscreen:i,controlsVisible:a,lastActivity:o}},`lightbox.session`).extend(ei()),a8=F(()=>q()?.view().zoom??1,`lightbox.zoom`),o8=F(()=>q()?.controlsVisible()??!0,`lightbox.controlsVisible`),s8=F(()=>{let e=K(),t=e?.media.width()??0,n=e?.media.height()??0;if(t<=0||n<=0)return{width:`100cqw`,height:`100cqh`};let r=t/n;return{width:`min(100cqw, calc(100cqh * ${r}))`,height:`min(100cqh, calc(100cqw / ${r}))`}},`lightbox.imageFrameSize`),c8=F(()=>{let{zoom:e,x:t,y:n}=q()?.view()??i8;return e===1&&t===0&&n===0?`none`:`translate(${t}px, ${n}px) scale(${e})`},`lightbox._imageTransform`),l8=F(()=>q()?.panStart()?`grabbing`:o8()?a8()>1?`grab`:`default`:`none`,`lightbox.imageCursor`),u8=F(()=>q()?.fullscreen()?`Exit fullscreen`:`Enter fullscreen`,`lightbox.fullscreenButtonLabel`),d8=F(()=>{let e=K(),t=e8()?`Hide`:`Show`;return e?`${t} details for ${e.source.name}`:`Image details`},`lightbox.detailsButtonLabel`),f8=F(()=>{let e=K();return e?`Image preview: ${e.source.name}`:`Image preview`},`lightbox.dialogLabel`),p8=F(()=>{let e=K();return e?e.favorite()?`Remove ${e.source.name} from favorites`:`Add ${e.source.name} to favorites`:`Favorite`},`lightbox.favoriteButtonLabel`),m8=F(()=>{let e=K();if(e)return sy(e.media.thumbnailMeta.data()?.exif,r0(),e.media.thumbnail.data()?.orientationBaked)},`lightbox.displayOrientationStyle`),h8=m(()=>{let e=q();e&&(e.lastActivity.set(Date.now()),e.controlsVisible.set(!0))},`lightbox._showControls`),g8=m((e,t)=>{h8();let n=q();if(!n)return;let{x:r,y:i,zoom:a}=n.view();a>1&&n.panStart.set({x:e-r,y:t-i})},`lightbox.panStart`),_8=m((e,t)=>{let n=q(),r=n?.panStart();n&&r&&n.view.set({zoom:n.view().zoom,x:e-r.x,y:t-r.y})},`lightbox._panMove`),v8=m(()=>{q()?.panStart.set(null),h8()},`lightbox.panEnd`),y8=1,b8=3;function x8(){return typeof window>`u`?{width:0,height:0}:{width:window.innerWidth,height:window.innerHeight}}function S8(){return typeof window>`u`?1:Math.min(b8,Math.max(y8,window.devicePixelRatio||1))}function C8(){return typeof window>`u`?0:Math.ceil(window.screen.width*S8())}var w8=ca(()=>({initState:x8(),getState:x8,subscribe:e=>{if(typeof window>`u`)return()=>{};let t=0,n=()=>{t===0&&(t=requestAnimationFrame(()=>{t=0,e(x8())}))};return window.addEventListener(`resize`,n),()=>{window.removeEventListener(`resize`,n),t!==0&&cancelAnimationFrame(t)}}}),`viewport.size`).extend(ui()),T8=ca(()=>({initState:S8(),getState:S8,subscribe:e=>{if(typeof window>`u`)return()=>{};let t=null,n=null,r=()=>{t&&n&&t.removeEventListener(`change`,n);let i=window.devicePixelRatio||1;t=window.matchMedia(`(resolution: ${i}dppx)`),n=()=>{e(S8()),r()},t.addEventListener(`change`,n)},i=()=>{e(S8()),r()};return r(),window.addEventListener(`resize`,i),()=>{window.removeEventListener(`resize`,i),t&&n&&t.removeEventListener(`change`,n)}}}),`viewport.devicePixelRatio`),E8=ca(()=>({initState:C8(),getState:C8,subscribe:e=>{if(typeof window>`u`)return()=>{};let t=0,n=()=>{t===0&&(t=requestAnimationFrame(()=>{t=0,e(C8())}))},r=null,i=null,a=()=>{r&&i&&r.removeEventListener(`change`,i);let t=window.devicePixelRatio||1;r=window.matchMedia(`(resolution: ${t}dppx)`),i=()=>{e(C8()),a()},r.addEventListener(`change`,i)};return a(),window.addEventListener(`resize`,n),window.addEventListener(`orientationchange`,n),()=>{window.removeEventListener(`resize`,n),window.removeEventListener(`orientationchange`,n),r&&i&&r.removeEventListener(`change`,i),t!==0&&cancelAnimationFrame(t)}}}),`viewport.panelLongEdge`),ex=F(()=>{let{width:e,height:t}=w8();return Math.max(e,t)},`viewport.longEdge`);F(()=>Math.ceil(ex()*T8()),`viewport.deviceLongEdge`);var tx=160,nx=180,rx=200;function ix(e,t,n){if(e<=0||t<=0)return null;let{width:r,height:i}=w8(),a=function(e,t,n,r){let i=e/t,a=n,o=a/i;return o>r&&(o=r,a=o*i),{width:Math.max(1,a),height:Math.max(1,o)}}(e,t,Math.max(1,r-tx),Math.max(1,i-nx)),o=T8(),s=Math.max(1,n);return{width:Math.ceil(a.width*o*s),height:Math.ceil(a.height*o*s),zoom:s}}function ax(e,t,n,r=!1){return oy(e,t,n,r)}var ox=F(()=>{if(!q())return null;let e=K(),t=`lightbox#${e.source.relativePath}.displayTarget`,n=F(()=>ix(e.media.width(),e.media.height(),a8()),`${t}._immediate`);return{immediate:n,settled:P(null,t).extend(ai(e=>(oa(async()=>{let t=n();V(e)&&t&&await z(y(rx)),e.set(t)},`${t}._debounce`),()=>e.set(null))))}},`lightbox.imageTarget`).extend(ei()),sx=F(()=>{let e=ox();return e?e.settled()??e.immediate():null},`lightbox.displayTarget`),cx=Math.max(2,(globalThis.navigator?.hardwareConcurrency??4)*2),lx=new Set,ux=lb(`Thumbnail`,cx,e=>{for(let e of lx){let{priority:t}=e;if(t===`high`||typeof t==`function`&&t()===`high`)return e}return e()});function dx(e,t=`high`){return ux.acquire(e,t,0,t===`background`?void 0:lx)}ux.shutdown;function fx(){var e=typeof SuppressedError==`function`?SuppressedError:function(e,t){var n=Error();return n.name=`SuppressedError`,n.error=e,n.suppressed=t,n},t={},n=[];function r(e,t){if(t!=null){if(Object(t)!==t)throw TypeError(`using declarations can only be used with objects, functions, null, or undefined.`);if(e)var r=t[Symbol.asyncDispose||Symbol.for(`Symbol.asyncDispose`)];if(r===void 0&&(r=t[Symbol.dispose||Symbol.for(`Symbol.dispose`)],e))var i=r;if(typeof r!=`function`)throw TypeError(`Object is not disposable.`);i&&(r=function(){try{i.call(t)}catch(e){return Promise.reject(e)}}),n.push({v:t,d:r,a:e})}else e&&n.push({d:t,a:e});return t}return{e:t,u:r.bind(null,!1),a:r.bind(null,!0),d:function(){var r,i=this.e,a=0;function o(){for(;r=n.pop();)try{if(!r.a&&a===1)return a=0,n.push(r),Promise.resolve().then(o);if(r.d){var e=r.d.call(r.v);if(r.a)return a|=2,Promise.resolve(e).then(o,s)}else a|=1}catch(e){return s(e)}if(a===1)return i===t?Promise.resolve():Promise.reject(i);if(i!==t)throw i}function s(n){return i=i===t?n:new e(n,i),o()}return o()}}}function px(e){return Ef(e?.format)}function mx(e){return e instanceof DOMException&&e.name===`EncodingError`}function hx(e){return e.complete?Promise.resolve(e.naturalWidth>0):new Promise(t=>{e.addEventListener(`load`,()=>t(e.naturalWidth>0),{once:!0}),e.addEventListener(`error`,()=>t(!1),{once:!0})})}async function gx(e,t,n){let r=B.require().signal;r.aborted&&O();let i=await z(yb(r));i.start();let a=null,o=new Image,s=()=>{o.src=``};B.subscribe(s);try{o.decoding=`async`,o.src=e;let t=o.decode();try{await z(t),a=o}catch(e){if(r.aborted&&(await t.catch(()=>null),O(`image decode aborted`)),!mx(e))throw e;a=await z(hx(o))?o:null}}finally{(!a||r.aborted)&&s(),i.release()}if(!a)return null;let c=sy(t?.exif,n);return c&&(a.style.imageOrientation=c),a}function _x(e){if(!e?.embeddedPreview)return 0;let t=e.embeddedPreview.width??0,n=e.embeddedPreview.height??0;return Math.max(t,n)}async function vx(e,t,n,r,i,a,o){if(!px(t))return e;let s=t.embeddedPreview?.blob??await v1(e,t.format,{signal:o}).catch(()=>null);if(!s)return e;let c=_x(t);return n&&r!==void 0&&(c<=0||i>c*1.1)?(await sb(e,{exif:t.exif,ignoreOrientation:a,maxDimension:r,sourceLongEdge:Math.max(t.width,t.height),signal:o}))?.blob??s:s}function yx(e,t,n){let r=()=>n?.readIgnoreExifOrientation?.()??!1,i=P(!0,`${t}.active`),a=!1,o=new Set,s=new Map,c=new Set,l=e=>{a&&O(`image disposed`),V(i)||(o.add(e),O(`image inactive`)),c.add(e);let t=B.require();return s.set(t,e),{[Symbol.dispose](){s.delete(t)}}},u=F(async()=>{try{var t=fx();return t.u(l(u)),e instanceof Blob?e:await z(e.getFile())}catch(e){t.e=e}finally{t.d()}},`${t}.file`).extend(ga()),d=n?.initialThumbnail,f=F(()=>{let e=d?.fileInfo??n?.initialFileInfo;if(e)return e;let r=u.data();return r?function(e,t){return e instanceof File?{name:e.name,size:e.size,type:e.type,lastModified:e.lastModified}:{name:t,size:e.size,type:e.type,lastModified:0}}(r,n?.filename??t):null},`${t}.fileInfo`),p=F(async()=>{try{var e=fx();return e.u(l(p)),d?d.meta:await z(f4(await z(u()),{filename:n?.filename,signal:B.require().signal}))}catch(t){e.e=t}finally{e.d()}},`${t}.thumbnailMeta`).extend(ga({initState:d?.meta})),h=F(async()=>{try{var e=fx();return e.u(l(h)),await z(p4(await z(u()),{filename:n?.filename,signal:B.require().signal}))}catch(t){e.e=t}finally{e.d()}},`${t}.meta`).extend(ga()),g=P(d?.longEdge??0,`${t}.thumbnail.longEdge`),_=P(d?.artifact??null,`${t}.thumbnail.artifact`),v=P(d?.ignoreOrientation??!1,`${t}.thumbnail.ignoreOrientation`),y=m(()=>{let e=V(_);if(!e)return;let t=V(f);if(!t)return;let n=d?d.meta:V(p.data);return _.set(null),{artifact:e,longEdge:V(g),ignoreOrientation:V(v),meta:n?{...n,embeddedPreview:void 0}:null,fileInfo:t}},`${t}.takeThumbnail`),b=()=>{let e=V(_);e&&o6(e),_.set(null),g.set(0),v.set(!1)},x=(e,t)=>{let n=V(_);return n!==null&&e>0&&V(g)>=e&&V(v)===t?n:null},S=F(async()=>{try{var e=fx();e.u(l(S));let t=n?.thumbnailTargetSize,i=t?.()??300,a=r(),o=n?.previewLoadPriority,s=x(i,a);if(s)return s;if(o)for(;V(o)===`off`;)await z(ua(o,e=>e===`off`?O():e,`thumbnail.priority`));i===0&&t&&(i=await z(ua(t,e=>e||O(),`thumbnail.targetMeasured`)));let c=x(i,a);if(c)return c;let d=B.require().signal,f=R(()=>o&&V(o)!==`high`?`background`:`high`),m=await z(dx(d,f));for(;o&&V(o)===`off`;)m.release(),await z(ua(o,e=>e===`off`?O():e,`thumbnail.priority`)),m=await z(dx(d,f));m.start();try{let[e,t]=await z(Promise.all([u(),p()])),r=Math.max(V(g),i),o=a6(e,t,{...n?.thumbnailOptions,maxSize:r,ignoreExifOrientation:a,signal:d,onPreview:R(e=>{if(d.aborted){o6(e);return}let t=V(_);if(t===e)return;let n=Math.max(e.width,e.height);t&&V(v)===a&&V(g)>=n?o6(e):(_.set(e),v.set(a),g.set(n),S.data.set(e),t&&o6(t))})}),s;try{s=await z(o)}catch(e){if(!d.aborted)throw e;let t=await o.catch(()=>null);throw t&&o6(t),e}d.aborted&&(o6(s),O(`thumbnail request aborted`));let c=V(_);return c&&c!==s&&o6(c),_.set(s),v.set(a),r>V(g)&&g.set(r),s}finally{m.release()}}catch(t){e.e=t}finally{e.d()}},`${t}.thumbnail`).extend(ga()),C=F(()=>i()?bx({file:u,fileInfo:f,meta:h,thumbnailMeta:p},t,n):null,`${t}.viewer`).extend(ei(),oi(e=>{e.abort(),xt(e)}));function ee(e){e.reset();let t=V(_);e===S&&t&&S.data.set(t)}let w=m(()=>{if(i()){i.set(!1),C();for(let e of s.values())o.add(e);for(let e of s.keys())e.abort(`image inactive`);s.clear();for(let e of o)ee(e)}},`${t}.deactivate`);return{file:u,fileInfo:f,thumbnailMeta:p,meta:h,thumbnail:S,viewer:C,thumbnailArtifact:_,thumbnailLongEdge:g,takeThumbnail:y,activate:m(()=>{if(!(a||i())){i.set(!0);for(let e of o)ee(e);o.clear()}},`${t}.activate`),deactivate:w,dispose:m(()=>{if(!a){a=!0,w(),b();for(let e of c)e.reset()}},`${t}.dispose`)}}function bx({file:e,fileInfo:t,meta:n,thumbnailMeta:r},i,a){let o=()=>a?.readDevelopRaw?.()!==!1,s=()=>a?.readIgnoreExifOrientation?.()??!1,c=B.require().signal,l=new Set;function u(e,t){let n=F(async()=>(c.aborted&&O(`viewer closed`),l.add(n),e()),t).extend(ga());return n}let d=P(0,`${i}.sizedImage.longEdge`),f=P(``,`${i}.sizedImage.sourceKey`),p=P(null,`${i}.sizedImage.artifact`),m=()=>{let e=V(p);e&&b3(e),p.set(null),d.set(0),f.set(``)},h=e=>{let t=URL.createObjectURL(e);return B.subscribe(()=>URL.revokeObjectURL(t)),t},g=u(async()=>{let t=s(),i=await z(r());if(!px(i))return null;let[a,o]=await z(Promise.all([e(),n()]));if(!px(o))return null;let c=o.embeddedPreview?.blob??await z(v1(a,o.format,{signal:B.require().signal}));return c?gx(h(c),i,t):null},`${i}.rawEmbeddedPreviewImage`);async function _(t,r){let[i,a]=await z(Promise.all([e(),n()]));return px(a)?z(sb(i,{exif:a.exif,ignoreOrientation:t,maxDimension:r,sourceLongEdge:Math.max(a.width,a.height),signal:B.require().signal})):null}let v=u(async()=>o()?_(s()):null,`${i}.rawDevelopedFullSize`),y=u(async()=>{if(!o())return null;let e=s(),t=await z(r());if(!px(t))return null;let n=await z(_(e,V(()=>a?.readDevelopMaxDimension?.())));return n?gx(h(n.blob),t,!0):null},`${i}.rawDevelopedImage`),b=u(async()=>{if(px(await z(r())))return null;let t=await z(e());return h(t)},`${i}.fullUrl`),x=u(async()=>{let e=s(),t=await z(r());if(px(t))return null;let n=await z(b());return n?gx(n,t,e):null},`${i}.fullImage`),S=u(async()=>{if(!a?.readDisplayTarget||!a.readSizedImageActive)return null;if(!a.readSizedImageActive())return m(),null;let n=a.readDisplayTarget();if(!n)return null;let i=t(),c=a.readHeicDecodeSupported?.()??null,l=s(),u=o(),h=a.readDevelopMaxDimension?.(),g=a.readPreloadCount?.()??0,_=V(()=>a.readBitmapDecodePriority?.()??`current`),v=`${l}:${u}`,y=await z(r());if(!y)return z(x());if(i&&!function(e,t){let n=e.toLowerCase();return n.includes(`heic`)||n.includes(`heif`)?t===!0:!0}(i.type,c))return null;let b=ax(y.width,y.height,y.exif,l),S=function(e,t,n,r,i){return l3({width:e,height:t},n,{slotKind:`lightbox`,objectFit:`contain`,panelLongEdge:E8(),preloadCount:i,zoom:r})}(b.width,b.height,n,n.zoom,g);if(S===`original`){try{let e=await z(x());return m(),e}catch(e){if(B.require().signal.aborted)throw e}return m(),null}let C=e3(S),ee=V(d),w=V(p);if(w&&V(f)===v&&!function(e,t){return t===`original`||function(e,t){return e<=0||t>e*C4}(e,e3(t))}(ee,S))return w;let T=B.require().signal;T.aborted&&O();let te=await z(fb(T,_,T4(S.width,S.height)));te.start();try{let t=await z(e()),n=await z(vx(t,y,u,h,C,l,T)),r=y3(n,S,px(y)&&n!==t?await z(f4(n)):y,l,T),i;try{i=await z(r)}catch(e){if(!T.aborted)throw e;let t=await r.catch(()=>null);throw t&&b3(t),e}T.aborted&&(b3(i),O(`sized image decode aborted`));let a=V(p);return a&&a!==i&&b3(a),d.set(C),f.set(v),p.set(i),B.subscribe(()=>{V(p)!==i&&b3(i)}),i}finally{te.release()}},`${i}.sizedImage`);return B.subscribe(()=>{for(let e of l)e.abort(),e.reset();m()}),{sizedImage:S,sizedImageLongEdge:d,sizedImageArtifact:p,fullImageUrl:b,fullImage:x,rawEmbeddedPreviewImage:g,rawDevelopedImage:y,rawDevelopedFullSize:v}}function xx(e){let t=P(!0,`${e}.metadata.active`),n=new Set;function r(r,i){let a;function o(o){let s=[],c,l=F(async()=>{if(c)return c;t()||O(`inactive folder`);let e=B.require(),{signal:r}=e;n.add(e);let o=[],u;function d(){u=void 0,r.aborted||l.data.set(o.slice())}async function f(e,t){let n=await z(dx(r,`background`));n.start();try{let n=i(await z(e.fileHandle.getFile()),e,r);o[t]=n instanceof Promise?await z(n):n}catch(e){if(r.aborted)throw e;o[t]=null}finally{n.release()}r.aborted||(u??=setTimeout(z(d),16))}try{return await z(Promise.resolve()),a?.files===s&&(a=void 0),await z(Promise.all(s.map(f))),r.aborted&&O(),c=o}finally{clearTimeout(u),n.delete(e)}},`${e}.metadata.${r}#${o.relativePath}`).extend(ga());return{files:s,query:l}}return e=>{let{files:t,query:n}=a??=o(e),r=t.push(e)-1;return t.length===32&&(a=void 0),()=>n.data()?.[r]}}return{info:r(`info`,({name:e,size:t,type:n,lastModified:r})=>({name:e,size:t,type:n,lastModified:r})),area:r(`area`,async(e,t,n)=>{let r=await f4(e,{filename:t.name,signal:n});return r?r.width*r.height:0}),active:t,deactivate(){t.set(!1);for(let e of n)e.abort(`inactive folder`);n.clear()}}}var Sx=2,Cx=F(()=>{let e=K();if(!e)return new Set;let t=Y(),n=Y.position(e);if(n===void 0)return new Set([e]);let r=Math.max(0,n-Sx),i=Math.min(t.length,n+Sx+1);return new Set(t.slice(r,i))},`lightbox.sizedImageWindow`),wx=F(()=>Math.max(0,Cx().size-1),`lightbox.displayPreloadCount`),Tx=[`grid`,`list`,`table`],Ex=[`.jpg`,`.jpeg`,`.png`,`.gif`,`.webp`,`.svg`,`.avif`,`.bmp`,`.dng`,`.arw`,`.cr2`,`.nef`,`.orf`,`.sr2`],e5={none:0,small:4,medium:8,large:16,xl:24},t5=va(Tx,`viewMode`).extend(H({key:`gallery.viewMode`,fromSnapshot:e=>{switch(e){case`grid`:case`list`:case`table`:return e;default:return`grid`}}})),n5=P(4,`gridColumns`).extend(H(`gallery.gridColumns`)),r5=()=>c7.columnCount(),i5=m(()=>n5.set(Math.max(r5()-1,1)),`view.decreaseGridColumns`),a5=m(()=>{let e=c7.maxColumnCount(),t=r5();t>=e||n5.set(Math.min(t+1,e))},`view.increaseGridColumns`),o5=[0,2,3,4,6,8,12],s5=m(()=>{let e=(o5.indexOf(n5())+1)%o5.length;n5.set(o5[e]??o5[0])},`view.cycleGridColumnPreset`),c5={default:82,min:58,max:154,step:12},l5={default:64,min:48,max:112,step:8},u5=58/82,d5=.6875,f5=(e,t)=>Math.min(Math.max(e,t.min),t.max),p5=P(c5.default,`listPreviewWidth`),m5=F(()=>Math.round(p5()*u5),`listPreviewHeight`),h5=P(l5.default,`tablePreviewWidth`),g5=F(()=>Math.round(h5()*d5),`tablePreviewHeight`),_5=[`contain`,`cover`,`fill`,`none`],v5=va(_5,{name:`defaultImageFit`,initState:`cover`}).extend(H(`gallery.imageFit`)),y5=va(_5,{name:`minimalImageFit`,initState:`contain`}).extend(H(`gallery.minimal.imageFit`)),b5=()=>y1()===`minimal`?y5:v5,x5=F(()=>b5()(),`imageFit`).extend(h(()=>({change:(...e)=>b5().set(...e),setContain:()=>b5().setContain(),setCover:()=>b5().setCover(),setFill:()=>b5().setFill(),setNone:()=>b5().setNone(),reset:()=>b5().reset()})),()=>({enum:v5.enum})),S5=va([`none`,`small`,`medium`,`large`,`xl`],{name:`gridGap`,initState:`medium`}).extend(H(`gallery.gridGap`)),C5=m(e=>{S5.set(e),e===`none`&&x5.setCover()},`view.setGridGap`),w5=F(()=>n5()===0?`auto`:String(c7.columnCount()),`view.grid.columnsLabel`),T5=m(()=>{let e=t5();e===`list`?p5.set(e=>f5(e-c5.step,c5)):e===`table`&&h5.set(e=>f5(e-l5.step,l5))},`decreaseImagePreviewSize`),E5=F(()=>{let e=t5(),t=T8();return e===`grid`?c7.thumbnailTarget():t3(Math.ceil(e===`list`?p5()*t:h5()*t))},`view.activeThumbnailTarget`),e7=m(()=>{let e=t5();e===`list`?p5.set(e=>f5(e+c5.step,c5)):e===`table`&&h5.set(e=>f5(e+l5.step,l5))},`increaseImagePreviewSize`),t7=200,n7=100,r7=(e,t)=>Math.max(1,Math.floor((e+t)/(t7+t))),i7=(e,t)=>e<=0?n7:Math.max(1,Math.floor((e+t)/(40+t))),a7=(e,t,n)=>t<=0?0:(e-n*(t-1))/t,o7=(e,t)=>Math.min(t,Math.max(2,Math.round(e*.15))),s7=e=>e<=0||e>=160?`comfortable`:e>=100?`compact`:e>=64?`tiny`:`micro`,c7=P(null,`imageGrid`).extend(e=>{let t=ca(()=>({initState:0,getState:()=>{let t=e();return t?Math.ceil(t.getBoundingClientRect().width):0},subscribe:t=>{let n,r=()=>{let t=e();return t?Math.ceil(t.getBoundingClientRect().width):0},i=R(()=>t(r())),a=()=>{n?.disconnect(),n=void 0;let t=e();t&&(i(),n=new ResizeObserver(i),n.observe(t))};a();let o=e.subscribe(a);return()=>{o(),n?.disconnect()}}}),`${e.name}._width`),n=F(()=>{let e=o7(40,e5[S5()]);return i7(t(),e)},`${e.name}._maxColumnCount`),r=F(()=>{let e=n5();return e===0?r7(t(),e5[S5()]):Math.min(e,n())},`${e.name}._columnCount`),i=F(()=>{let e=e5[S5()];return o7(a7(t(),r(),e),e)},`${e.name}._effectiveGap`),a=F(()=>{let e=t(),n=i(),a=r();return Math.max(0,Math.ceil((e-n*(a-1))/a))},`${e.name}._itemSize`);return{width:t,columnCount:r,itemSize:a,effectiveGap:i,density:F(()=>s7(a()),`${e.name}._density`),maxColumnCount:n,thumbnailTarget:F(()=>{let e=a();return e===0?0:t3(Math.ceil(e*T8()))},`${e.name}._thumbnailTarget`),ref:t=>(e.set(t),()=>e.set(e=>e===t?null:e))}}),l7=24,u7=96,d7=120,f7=(e,t,n)=>{if(e<=0||t<=0)return{width:n,height:n};let r=n/Math.max(e,t);return{width:Math.round(e*r),height:Math.round(t*r)}},p7=(e,t,n,r)=>{let i=e.left+e.width/2,a=e.top-t.height-r,o=a>=r?`above`:`below`,s=o===`above`?a:e.top+e.height+r,c=Math.max(n.height-t.height-r,r),l=Math.max(n.width-t.width-r,r);return{top:Math.min(Math.max(s,r),c),left:Math.min(Math.max(i-t.width/2,r),l),placement:o}},m7=P(!1,`loupe.open`),h7=P(null,`loupe.image`),g7=P(null,`loupe.position`),_7=F(()=>{let e=c7.density();return e===`tiny`||e===`micro`},`loupe.densityEnabled`),v7=F(()=>m7()&&_7()&&!bb(),`loupe.visible`),y7=F(()=>t3(Math.ceil(240*T8())),`loupe.thumbnailTarget`),b7=()=>typeof window>`u`?{width:0,height:0}:{width:window.innerWidth,height:window.innerHeight},x7=(e,t)=>{let n=f7(V(e.media.width),V(e.media.height),240),r={width:Math.max(n.width,200)+l7,height:n.height+u7};g7.set({...p7(t.getBoundingClientRect(),r,b7(),8),imageBox:n}),h7.set(e),m7.set(!0)},S7=m(async e=>{if(`image`in e)!e.immediate&&V(h7)===null&&await z(y(300)),x7(e.image,e.element);else{if(V(m7))e.immediate||await z(y(100)),m7.set(!1);else if(V(h7)===null)return;await z(y(d7)),h7.set(null),g7.set(null)}},`loupe.change`).extend(ei()),C7=m((e,t,n={})=>S7({image:e,element:t,...n}),`loupe.show`),w7=m((e={})=>S7(e),`loupe.hide`),T7=()=>{let e=oa(()=>{so(document,`scroll`,()=>w7({immediate:!0}),{capture:!0,passive:!0})},`loupe.scrollDismiss`),t=oa(()=>{(bb()||t5()!==`grid`||!_7())&&w7({immediate:!0})},`loupe.contextDismiss`);return()=>{e.unsubscribe(),t.unsubscribe(),S7.abort(),m7.set(!1),h7.set(null),g7.set(null)}};function E7(e,t,n){return new t9(e,t,n)}var e9=Symbol(`gallery.slot`),t9=class{source;owner;selection;[e9]=-1;#e;#t;#n;#r;#i=`active`;#a;#o;#s;constructor(e,t,n=xa([],`selection#${e.relativePath}`)){this.source=e,this.owner=t,this.selection=n,this.#s=t?.metadata??xx(this.name)}selected(){return this.selection().has(this)}get name(){return`image#${this.source.relativePath}`}get previewLoadPriority(){return this.#e??=P(`off`,`${this.name}.previewLoadPriority`)}get favorite(){return this.#t??=_a(!1,`${this.name}.favorite`).extend(H(`gallery.favorite.${this.source.rootName??``}/${this.source.relativePath}`))}get exifKeys(){return this.#n??=P([],`${this.name}.exifKeys`)}get media(){return this.#r||(this.#r=n9(this,this.name,this.owner?.cache?.take(this.source)),this.#r.meta.data.extend(ti(e=>{e?.exif&&this.exifKeys.set(Object.keys(e.exif))})),this.#i===`disposed`?this.#r.dispose():(this.owner?.onLoad(this),this.owner?.metadata&&(this.#i=V(this.#s.active)?`active`:`inactive`),this.#i===`inactive`&&this.#r.deactivate())),this.#r}readFileInfo(){return this.source.fileInfo??(this.#a??=this.#s.info(this.source))()}readArea(){let e=(this.#o??=this.#s.area(this.source))();return e===null?0:e}releaseMedia(){let e=this.#r;if(!e)return!0;if(V(this.previewLoadPriority)===`background`||Se(e.thumbnail.data)||Se(e.display.thumbnail)||Se(e.meta.data)||Se(e.viewer))return!1;if(this.owner?.cache){let t=e.takeThumbnail();t&&this.owner.cache.store(this.source,t)}return e.dispose(),this.#r=void 0,this.previewLoadPriority.set(`off`),!0}activate(){this.#i===`inactive`&&(this.#i=`active`,this.owner?.metadata||this.#s.active.set(!0),this.#r?.activate())}deactivate(){this.#i===`active`&&(this.#i=`inactive`,this.#e?.set(`off`),this.owner?.metadata||this.#s.deactivate(),this.#r?.deactivate())}dispose(){this.deactivate(),this.#i=`disposed`,this.#r?.dispose()}};function n9(e,t,n){let{source:r,previewLoadPriority:i}=e,a=F(()=>Cx().has(e),`${t}.sizedImageActive`),o=F(()=>{let e=l.thumbnailMeta.data();return e?ax(e.width,e.height,e.exif,r0()):{width:0,height:0}},`${t}.dimensions`),s=F(()=>{if(!a())return null;if(K()===e)return sx();let{width:t,height:n}=o();return ix(t,n,1)},`${t}.displayTargetSize`),c=F(()=>{let t=E5();return h7()===e?Math.max(t,y7()):t},`${t}.loupeThumbnailTargetSize`),l=yx(r.fileHandle,t,{filename:r.name,initialFileInfo:r.fileInfo,initialThumbnail:n,readIgnoreExifOrientation:r0,readDevelopRaw:i0,previewLoadPriority:i,thumbnailTargetSize:c,readDisplayTarget:s,readSizedImageActive:a,readBitmapDecodePriority:()=>K()===e?`current`:`preload`,readPreloadCount:wx,readDevelopMaxDimension:()=>{let e=s();return e?Math.max(e.width,e.height):void 0},readHeicDecodeSupported:gb}),u=F(()=>o().width,`${t}.width`),d=F(()=>o().height,`${t}.height`),f=F(()=>{let e=l.thumbnailMeta.data();return e!==void 0&&Ef((e??l.meta.data())?.format)},`${t}.display.isRawPipeline`),p=F(()=>i()!==`off`&&l.thumbnail.data()||l.thumbnailArtifact(),`${t}.display.thumbnail`),m=F(()=>{let e=l.fileInfo();return e===null?`Size pending`:gv(e.size)},`${t}.display.sizeLabel`),h=F(()=>{let e=l.fileInfo();return e===null?`Type pending`:e.type||`Unknown`},`${t}.display.typeLabel`),g=F(()=>{let e=l.fileInfo();return e===null?`Modified pending`:_v(e.lastModified)},`${t}.display.lastModifiedLabel`),_=F(()=>vv(u(),d(),`Dimensions pending`),`${t}.display.dimensionsLabel`),v=F(()=>`${m()} | ${_()} | ${g()}`,`${t}.display.summaryLabel`);return{...l,width:u,height:d,display:{thumbnail:p,isRawPipeline:f,sizeLabel:m,typeLabel:h,lastModifiedLabel:g,dimensionsLabel:_,summaryLabel:v}}}function r9(e,t,n,r){let i=F(()=>{let i=e();function a(e,o){let s=`${t}.${e}-${o}`;if(o-e<=32){let t=i.slice(e,o);return F(()=>n(t),s)}let c=Math.floor((e+o)/2),l=a(e,c),u=a(c,o);return F(()=>r(l(),u()),s)}return a(0,i.length)},`${t}.groups`);return F(()=>i()(),t)}function i9(e=o0.default*1024**2){let t=new Map,n=0;function r({artifact:e}){return E4(e.width,e.height)}function i(e){let i=t.get(e);return i&&(t.delete(e),n-=r(i)),i}function a(){for(let r of t.keys()){if(n<=e)break;o6(i(r).artifact)}}return{take:i,setBudget(t){e=t,a()},store(e,o){let s=i(e);s&&s.artifact!==o.artifact&&o6(s.artifact),t.set(e,o),n+=r(o),a()},clear(){for(let e of t.values())o6(e.artifact);t.clear(),n=0}}}var a9=P(()=>Symbol(`gallery root`),`gallery.rootGeneration`),o9=P(null,`gallery.activeScope`);function s9(e,t){let n=r9(()=>e,`${t}.ready`,e=>{let t=E0()===`dimensions`,n=!0;for(let r of e)(t?r.readArea():r.readFileInfo())===void 0&&(n=!1);return n},(e,t)=>e&&t);return F((t=e)=>{let r=E0(),i=ev()===`asc`?1:-1;if(r===`name`)return[...e].sort((e,t)=>i*e.source.name.localeCompare(t.source.name));if(!n())return t;let a=e.map(e=>{if(r===`dimensions`)return{image:e,key:e.readArea()??0};let t=e.readFileInfo();return{image:e,key:r===`type`?t?.type??``:r===`date`?t?.lastModified??0:t?.size??0}});return a.sort((e,t)=>i*(typeof e.key==`string`?e.key.localeCompare(String(t.key)):e.key-Number(t.key))),a.map(({image:e})=>e)},t)}function c9(e,t,n,r=new Map){let i=P(null,`galleryScope.${e}.source`),a=P(!1,`galleryScope.${e}.complete`),o=P(null,`galleryScope.${e}.branch`),s=new Map,c=xx(`galleryScope.${e}`),l=i9(),u=s0.subscribe(e=>l.setBudget(e*1024**2)),d=new Set,f=m(e=>{for(let t of r.values())t.trimCache(e);for(let t of d)!e.has(t)&&t.releaseMedia()&&d.delete(t)},`galleryScope.${e}.trimCache`),p={metadata:c,cache:l,onLoad:e=>d.add(e)},h=!1,g=m(()=>{if(V(c.active)){c.deactivate();for(let e of d)e.deactivate()}},`galleryScope.${e}.deactivate`);return{key:e,children:r,sortedImages:function(t){for(let[e,n]of r)if(t.path===e||t.path.startsWith(e+`/`))return n.sortedImages(t);let n=s.get(t.path);if(n?.files===t.images)return n.sorted;let i=n?.images.slice()??[];for(let e=i.length;e<t.images.length;e++){let n=e%256?i[e-1].selection:void 0;i.push(E7(t.images[e],p,n))}let a=s9(i,`galleryScope.${e}.${t.path}.sorted`);return s.set(t.path,{files:t.images,images:i,sorted:a}),a},recursive:t,generation:n,source:i,complete:a,branch:o,trimCache:f,activate:m(()=>{if(!(h||V(c.active))){c.active.set(!0);for(let e of d)e.activate()}},`galleryScope.${e}.activate`),deactivate:g,dispose:m(()=>{if(!h){h=!0,g();for(let e of s.values())for(let t of e.images)t.dispose();u(),l.clear(),d.clear(),s.clear(),o.set(null),i.set(null)}},`galleryScope.${e}.dispose`)}}var l9=F(()=>{let e=o9();if(!e)return null;let t=e.branch(),n=`gallery.view#${e.key}.${t?.path??``}`,r=P({start:0,end:cx*2},`${n}._previewRange`),i=F(()=>{let n=t??e.source();if(!n)return[];if(!n.children.length)return e.sortedImages(n)();let r=[],i=t=>{for(let n of e.sortedImages(t)())r.push(n);for(let e of t.children)i(e)};return i(n),r},`${n}.images`),a=F(()=>{let e=i(),t=tv(),n=nv().toLowerCase();return!n&&!t.size?e:e.filter(({source:{name:e}})=>{if(n&&!e.toLowerCase().includes(n))return!1;if(!t.size)return!0;let r=e.lastIndexOf(`.`),i=r<0?``:e.slice(r+1).toLowerCase();return t.has(i===`jpeg`?`jpg`:i)})},`${n}.matchingNames`),o=r9(a,`${n}.matchingSizes`,e=>{let t=iv(),n=av();return e.filter(e=>{let r=e.readFileInfo();return!!r&&r.size>=t&&r.size<=n})},(e,t)=>e.concat(t));return{name:n,images:i,filteredImages:F(()=>iv()>0||av()<1/0?o():a(),`${n}.filtered`),previewRange:r,trimCache:e.trimCache}},`gallery.view`),u9=16,d9=64;function f9(){return`showDirectoryPicker`in globalThis}async function p9(){return await z(showDirectoryPicker({mode:`read`}))}var m9=new Intl.Collator(void 0,{numeric:!0,sensitivity:`base`}),h9=(e,t)=>m9.compare(e.name,t.name);function g9(e){let t=e.lastIndexOf(`.`);return t===-1?``:e.slice(t).toLowerCase()}function _9(e){return e.kind===`file`}function v9(e){return e.kind===`directory`}async function y9(e,t){let n=0,r=!1,i=performance.now(),a=new Set,o=new WeakMap;function s(e,t){let n={name:e.name,path:t,handle:e,images:[],children:[],imageCount:0,loaded:!1,childrenLoaded:!1};return a.add(n),n}function c(e){let t=o.get(e);if(!a.delete(e))return t??e;let n={...e,images:t?.images.length===e.images.length?t.images:[...e.images],children:e.children.map(c)};return o.set(e,n),n}function l(e){if(e.loaded)return e;let t=s(e.handle,e.path);return t.children=e.children.map(l),t.imageCount=e.imageCount,t}let u=t?.seed?l(t.seed):s(e,t?.path??``);t?.seed&&(t.onBatch?.({tree:t.seed}),r=u.imageCount>0);async function d(o,l){if(o.loaded)return;o.loaded=!0;let f=o.path,p=[...l,o];for(let e of p)a.add(e);let m=[],h=o.handle.values();for(;;){B.require().signal.aborted&&O();let{value:s,done:l}=await z(h.next());if(l)break;if(_9(s)){let r=g9(s.name);if(Ex.includes(r)){let r={id:`${f}/${s.name}#${o.images.length}`,name:s.name,path:f,relativePath:f?`${f}/${s.name}`:s.name,rootName:t?.rootName??e.name,fileHandle:s};o.images.push(r),n++;for(let e of p)e.imageCount++,a.add(e)}}else v9(s)&&m.push(s);(!r&&u.imageCount>0||n>=d9||performance.now()-i>=u9)&&(t?.onBatch?.({tree:c(u)}),r=u.imageCount>0,n=0,await z(ua(Eo,`renderBatch`)),i=(await z(ua(Eo,`resumeScan`))).timestamp)}let g=new Map(o.children.map(e=>[e.path,e]));o.children=[],m.sort(h9);for(let e of m){let t=f?`${f}/${e.name}`:e.name,n=g.get(t);o.children.push(n??s(e,t)),g.delete(t)}for(let e of g.values())for(let t of p)t.imageCount-=e.imageCount;o.childrenLoaded=!0;for(let e of p)a.add(e);if(t?.recursive!==!1)for(let e of o.children)await z(d(e,p))}return await z(d(u,[])),{tree:c(u)}}var b9=P(null,`authorizedFolderHandle`),J=P(null,`folderTree`),x9=P(null,`preloadedFolderTree`),S9=P(null,`currentFolder`),C9=`gallery.selectedFolderHandle`,w9=P(null,`selectedFolderHandle`).extend(oo(C9));async function T9(){try{let{createStore:e,get:t}=await o(async()=>{let{createStore:e,get:t}=await import(`./dist-CrwUERq6.js`);return{createStore:e,get:t}},[],import.meta.url),n=await t(C9,e(`reatom_default`,`atoms`));return typeof n!=`object`||!n||!(`data`in n)?!1:n.data!=null}catch{return!1}}var E9=m(()=>{J.set(null),S9.set(null),x9.set(null),b9.set(null),w9.set(null)},`folder.resetState`),eS=m(e=>{if(x9.set(e.tree),J()===null)S9.set(e.tree);else{let t=S9();if(t){let n=t.path.split(`/`).filter(Boolean).reduce((e,t)=>e?.children.find(e=>e.name===t),e.tree);S9.set(n??e.tree)}}J.set(e.tree)},`folder.publishScan`);function tS(e){let t=e.folder??``,n=!t.split(`/`).some(e=>e===`.`||e===`..`||e===``);return e.all===`1`?{all:`1`}:{folder:t&&n?t:void 0}}function nS(e,t){return{name:e.name,path:t,handle:e,images:[],children:[],imageCount:0,loaded:!1,childrenLoaded:!1}}async function rS(e){let t=[],n=e.handle.values();for(;;){let{value:r,done:i}=await z(n.next());if(i)return t;r.kind===`directory`&&t.push(nS(r,e.path?`${e.path}/${r.name}`:r.name))}}async function iS(e,t){let n=nS(e,``),r=n;for(let e of t.split(`/`).filter(Boolean)){let t=await z(r.handle.getDirectoryHandle(e)),n=r.path?`${r.path}/${e}`:e;r.children=await z(rS(r)),r.childrenLoaded=!0;let i=r.children.find(e=>e.path===n);i||(i=nS(t,n),r.children.push(i)),r=i}return{tree:n,selected:r}}function aS(e){return e.reduce((e,t)=>e+t.imageCount,0)}function oS(e,t,n){if(t&&e===n)return t;let r=e.loaded!==!1,i=e.childrenLoaded??r,a=t?.children.length?new Map(t.children.map(e=>[e.path,e])):void 0,o=e.children.map((e,t)=>{let r=a?.get(e.path);return i||a?.delete(e.path),oS(e,r,n?.children[t])});if(!i&&a)for(let e of a.values())o.push(e);let s=!r&&t?t:e,c=Math.max(0,s.imageCount-aS(s.children));return{...e,images:[],loaded:r||t?.loaded===!0,childrenLoaded:i||t?.childrenLoaded===!0,children:o,imageCount:c+aS(o)}}function sS(e,t,n){if(e.path===t)return n(e);let r=e.children.findIndex(e=>e.path===t||t.startsWith(e.path+`/`));if(r<0)return e;let i=e.children[r],a=sS(i,t,n);return i===a?e:{...e,children:e.children.with(r,a),imageCount:e.imageCount-i.imageCount+a.imageCount}}var cS=P(null,`gallery.desiredScope`);function lS(e,t){return JSON.stringify([e.folder??``,e.all===`1`,t])}function uS(e,t){if(e.path===t)return e;let n=e.children.find(e=>e.path===t||t.startsWith(e.path+`/`));return n&&uS(n,t)}var dS=P(null,`gallery.incomingOwners`),fS=m((e,t)=>{let n=cS();cS.set({key:e,generation:t}),(n?.key!==e||n.generation!==t)&&iw()},`gallery.beginScope`),pS=m((e,t=e.key,n)=>{let r=cS();if(r?.key===t&&r.generation===e.generation){e.branch.set(n??null);for(let t of _S(e))t.activate();o9.set(e),dS.set(null)}},`gallery.activateScope`);function*mS(e){let t=_S(o9());for(let e of dS()??[])t.add(e);for(let e of xS(bS.cacheAtom()))t.add(e);for(let n of t){if(n.generation!==e||!n.recursive||!n.complete())continue;let t=n.source();t&&(yield{scope:n,tree:t})}}function hS(e,t,n){for(let{scope:r,tree:i}of mS(n)){let n=uS(i,e);if(n)return{scope:r,branch:t?n:{...n,children:[]}}}}function gS(e,t){let n=new Map;for(let r of mS(t)){let t=r.tree.path;e.path&&!t.startsWith(e.path+`/`)||n.has(t)||n.set(t,r)}if(!n.size)return;let r=new Map;function i(e){let t=n.get(e.path);if(t)return r.set(e.path,t.scope),[t.tree];let a=e.children.flatMap(i);return a.length?[{...nS(e.handle,e.path),children:a,imageCount:aS(a)}]:[]}let[a]=i(e);if(a)return{seed:a,children:r}}function _S(e,t=new Set){if(e&&!t.has(e)){t.add(e);for(let n of e.children.values())_S(n,t)}return t}var vS=m((e,t,n,r)=>{let i=J(),a=i?.handle===e?uS(i,t):void 0,o=hS(t,n,r),s=!o&&a&&n?gS(a,r):void 0,c=_S(o?.scope??null);for(let e of s?.children.values()??[])_S(e,c);return dS.set(c),{known:a,match:o,reuse:s,owners:c}},`gallery.planNavigation`),yS=To({search:{decode:e=>tS(e),encode:e=>tS(e)},async loader(e){let t=b9(),n=a9(),r=e.all===`1`||rv(),i=t?null:x9(),a=lS(e,r);fS(a,n);let o=e.folder??``,s=t?vS(t,o,r,n):void 0,c,l=!1;try{if(await z(Promise.resolve()),s?.match)return l=!0,{...s.match,root:t,generation:n,key:a,path:o,all:e.all===`1`};if(!t&&!i)return o9.set(null),S9.set(null),null;let u=s?.known;if(!u){let e=t?await z(iS(t,o)):{tree:i,selected:uS(i,o)??i};u=e.selected;let n=V(J);J.set(oS(e.tree,n?.handle===e.tree.handle?n:void 0))}let d=s?.reuse,f=V(o9),p=!t&&f?.key===a&&f.generation===n?f:c9(a,r,n,d?.children);c=p,pS(p);let h=B.require().signal,g=m(({tree:t})=>{if(h.aborted||o9()!==p)return;let n=p.source();p.source.set(r?t:{...t,children:[]});let i=sS(J(),o,e=>oS(t,e,n));J.set(i);let a=uS(i,o)??i;return S9.set(e.all===`1`?null:a),a},`galleryRoute.publish`);if(t){let e=g(await z(y9(u.handle,{path:o,rootName:t.name,recursive:r,onBatch:g,seed:d?.seed})));e&&CS(e,d?.children),p.complete.set(!0)}else g({tree:u});return l=!0,{scope:p,root:t,generation:n,key:a,path:o,all:e.all===`1`}}catch(e){if(!D(e)&&e instanceof DOMException&&e.name===`NotFoundError`)return yS.go({},!0),null;throw e}finally{!l&&s&&V(dS)===s.owners&&dS.set(null),!l&&c&&(V(o9)===c&&o9.set(null),c.dispose())}}}),bS=yS.loader.extend(rn());function xS(e){let t=new Set;for(let n of e?.values()??[])n.value&&_S(n.value.scope,t);return t}function SS(e){let t=_S(o9()),n=xS(bS.cacheAtom()),r=dS();for(let i of e)t.has(i)||r?.has(i)||(n.has(i)?i.deactivate():i.dispose())}function CS(e,t){let n=new Set;if(t)for(let[r,i]of t)uS(e,r)||(t.delete(r),_S(i,n));for(let[t,n]of bS.cacheAtom()){let r=n.value?.path;!r||e.path&&!r.startsWith(e.path+`/`)||uS(e,r)||bS.cacheAtom.delete(t)}SS(n)}bS.cacheAtom.extend(ti((e,t)=>{if(t){for(let[n,r]of t)e.has(n)||clearTimeout(r.clearTimeoutId);SS(xS(t))}})),dS.extend(ti((e,t)=>{t&&SS(t)})),o9.extend(ti((e,t)=>SS(_S(t??null)))),ri(bS.onFulfill,({payload:e})=>{if(!e&&!b9()&&!x9()){bS.cacheAtom.clear();return}if(!e||e.key!==cS()?.key||e.generation!==a9()||e.root!==b9())return;pS(e.scope,e.key,e.branch);let t=J();S9.set(e.all?null:t?uS(t,e.path)??null:null)});var wS=m(()=>{eC.abort(),cS.set(null),dS.set(null),iw();let e=o9();o9.set(null),e?.deactivate(),a9.set(Symbol(`gallery root`)),bS.cacheAtom.clear()},`gallery.resetSession`);m((e,t=``)=>{let n=rv(),r=a9(),i=lS({folder:t||void 0},n);fS(i,r);let a=c9(i,n,r),o=uS(e,t)??e;a.source.set(n?o:{...o,children:[]}),J.set(oS(e)),S9.set(uS(J(),t)??J()),pS(a)},`gallery.installPreloadedScope`);var TS=m(e=>{yS.go(e?{folder:e.path||void 0}:{all:`1`})},`gallery.selectFolder`),ES=()=>yS.loader.data.subscribe(),eC=m(async e=>{let t=b9();if(!t||e.childrenLoaded)return;let n=await z(rS(e));if(b9()!==t)return;let r=J();r&&J.set(sS(r,e.path,e=>{if(e.childrenLoaded)return e;let t=new Map(e.children.map(e=>[e.path,e]));return{...e,children:n.map(e=>t.get(e.path)??e),childrenLoaded:!0}}))},`gallery.discoverFolderChildren`).extend(ha(),ei(`manual`)),tC=F(()=>l9()?.images()??[],`currentImages`),nC=()=>l9()?.filteredImages()??[],rC=F(()=>{let e=nC();for(let t=0;t<e.length;t++)e[t][e9]=t;return e},`gallery.rows`);function iC(e,t){let n=t[e9];return e[n]===t?n:void 0}function aC(e){return iC(rC(),e)}var oC=F(()=>{let e=K();if(!e)return null;let t=aC(e);if(t===void 0)return null;let n=rC(),r=xb();return n[t+r]||(!Sb()||n.length<=1?null:r===1?n[0]:n.at(-1))},`lightbox.preloadTarget`),Y=F(nC,`visibleImages`).extend(()=>({position:aC}),ai(()=>{let e=new Map,t=m(t=>{for(let[n,r]of e)t.has(n)||(r(),e.delete(n),n.previewLoadPriority.set(`off`));for(let n of t)e.has(n)||(n.previewLoadPriority.set(`high`),e.set(n,n.media.thumbnail.data.subscribe()))},`gallery.syncForegroundPreviews`);return oa(()=>{let e=l9(),n=e?.previewRange(),r=new Set(e?.filteredImages().slice(n?.start,n?.end)),i=K(),a=oC();i&&r.add(i),a&&r.add(a),t(r)},`gallery.foregroundPreviews`),()=>t(new Set)})),sC=F(()=>{let e=new Set;for(let t of tC())e.add(t.selection);return e},`gallery.selectionGroups`),cC=F(()=>{let e=0;for(let t of sC())e+=t().size;return e},`gallery.totalSelected`),lC=F(()=>{let e=[];for(let t of sC())e.push(...t());return e},`gallery.selection`),uC=F(()=>{let e=rC();return lC().filter(t=>iC(e,t)!==void 0)},`gallery.visibleSelection`),dC=F(()=>{let e=cC();return!e||Y()===tC()?e:e===tC().length?Y().length:uC().length},`selectedCount`),fC=F(()=>{let e=cC();return e?e===tC().length?Y():uC().toSorted((e,t)=>e[e9]-t[e9]):[]},`selectedImages`),pC=F(()=>tC().filter(e=>e.favorite()).map(e=>e.source),`favoriteImages`);F(()=>pC().length,`favoritesCount`);var mC=m(e=>{e.selection.toggle(e)},`selectImage`),hC=m(()=>{for(let[e,t]of Map.groupBy(Y(),e=>e.selection)){let n=new Set(e());for(let e of t)n.add(e);n.size!==e().size&&e.set(n)}},`selectAllImages`),gC=m(()=>{for(let e of sC())e().size&&e.clear()},`clearSelection`);function _C(){let e=oa(()=>{let e=K();if(!e||e.media.viewer()?.sizedImage.pending())return;let t=oC()?.media;if(!t)return;let n=t.viewer();n&&(n.sizedImage.data(),t.display.isRawPipeline()&&n.rawEmbeddedPreviewImage.data())},`lightbox.preload`);return()=>e.unsubscribe()}var vC=m(e=>Y.position(e)!==void 0&&(K.set(e),!0),`lightbox.select`),yC=m(e=>{if(!K())return!1;xb.set(e);let t=oC();return t?vC(t):!1},`navigateLightbox`),bC=m(e=>{let t=Y()[e];t&&vC(t)},`openLightboxAtVisibleIndex`),xC=F(()=>{let e=K();return e?Y.position(e)??0:0},`lightbox.scrubberValue`),SC=F(()=>Math.max(Y().length-1,0),`lightbox.scrubberMax`),CC=1e-9,wC=e=>{let t=Math.abs(e-1)<CC?1:e,n=q();n&&(t<=1&&n.panStart.set(null),n.view.set(e=>t<=1?{zoom:t,x:0,y:0}:{...e,zoom:t}))},TC=m(()=>wC(Math.min(a8()*1.5,10)),`lightbox.zoomIn`),EC=m(()=>wC(Math.max(a8()/1.5,.1)),`lightbox.zoomOut`),ew=m(()=>{wC(1)},`lightbox.zoomReset`),tw=F(()=>{let e=K();if(!e)return``;let t=Y.position(e);return t===void 0?``:`${t+1} / ${Y().length}`},`lightboxCounter`),nw=F(()=>{let e=K();if(!e)return[];let t=Y(),n=Y.position(e);return n===void 0?[]:t.slice(Math.max(n-5,0),Math.min(n+6,t.length))},`thumbnailWindow`),rw=m(e=>{K.set(e),xb.set(1)},`openLightbox`),iw=m(()=>{K.set(null),q(),e8.setFalse()},`closeLightbox`),aw=m(async()=>{let e=K();if(e)try{await z(w0(e))}catch(e){console.error(`Failed to download image:`,e)}},`lightbox.downloadImage`).extend(ha(),ei()),ow={label:`FullHD`,longEdge:1920},sw={none:[],fullHD:[ow],both:[{label:`4K`,longEdge:3840},ow]},cw=F(()=>{let e=K();if(!e)return sw.none;let t=e.media.width()+e.media.height();return t>8e3?sw.both:t>5e3?sw.fullHD:sw.none},`lightbox.copySizes`),lw=F(()=>{if(!q())return null;let e=K(),t=`lightbox#${e.source.relativePath}.copy`,n=P(!1,`${t}.expanded`),r=m(async t=>{try{await z(b0(e,t))}finally{B.require().signal.aborted||h8()}},t).extend(ha({status:!0}),ei(`first-in-win`));return B.subscribe(()=>r.abort()),oa(async()=>{r.status().isFulfilled&&(await z(y(3e3)),r.status.reset())},`${t}.resetSuccess`),{copy:r,expanded:n}},`lightbox.copy`).extend(ei()),uw=F(()=>{let e=lw()?.copy.status();return e?.isPending?`pending`:e?.isRejected?`error`:e?.isFulfilled?`success`:`idle`},`lightbox.copyState`),dw=m(()=>{K()?.favorite.toggle()},`lightbox.toggleFavorite`),fw=m(e=>{if(!(e.ctrlKey||e.metaKey||e.altKey))switch(e.key){case`Escape`:e.stopPropagation(),iw();break;case`ArrowLeft`:case`ArrowUp`:e.preventDefault(),e.stopPropagation(),yC(-1);break;case`ArrowRight`:case`ArrowDown`:e.preventDefault(),e.stopPropagation(),yC(1);break;case`-`:case`_`:e.preventDefault(),e.stopPropagation(),EC();break;case`=`:case`+`:e.preventDefault(),e.stopPropagation(),TC();break;case`Backspace`:e.preventDefault(),e.stopPropagation(),ew();break;case` `:if(e.defaultPrevented||af(e.target))return;e.preventDefault(),e.stopPropagation(),q()?.playing.toggle();break;case`f`:case`F`:e.preventDefault(),e.stopPropagation(),dw()}},`lightbox.handleKeyDown`),pw=m(e=>{t5.set(e),iw()},`setViewMode`),mw=P(null,`pendingFolderRestore`);async function hw(e,t=`read`){return typeof e.queryPermission!=`function`||e.queryPermission({mode:t})}async function gw(e,t=`read`){return typeof e.requestPermission!=`function`||await e.requestPermission({mode:t})===`granted`}var _w=m(async(e,t=`open`)=>{try{var n=fx();if(!f9())return;t===`open`&&vw.abort();let r=e??(t===`request`?mw()??w9():w9());if(!r)return;if(t===`restore`){let e=await z(hw(r));if(e!==!0&&e!==`granted`){mw.set(r);return}}else if(t===`request`&&!await z(gw(r)))return;mw.set(null),wS(),x9.set(null),J.set(null),S9.set(null),t!==`restore`&&t!==`request`&&yS.go({},!0);let i=b9()===r;b9.set(r),w9.set(r),n.u(B.subscribe(()=>{yS.loader.abort(),b9.set(null),wS(),J.set(null),S9.set(null)}));try{await z(i?yS.loader.retry():yS.loader()),w9.set(r)}catch(e){if(e instanceof DOMException&&e.name===`AbortError`)return;throw e}}catch(e){n.e=e}finally{n.d()}},`openFolder`).extend(ha(),ei()),vw=m(async()=>{if(!f9())return;let e;try{e=await z(p9())}catch(e){if(e instanceof DOMException&&e.name===`AbortError`)return;throw e}await z(B.spawn(_w,e,`picked`))},`pickAndOpenFolder`).extend(ha(),ei()),yw=m(()=>_w(void 0,`restore`),`restoreSelectedFolder`).extend(ha(),ei()),bw=m(()=>_w(void 0,`request`),`requestFolderRestore`).extend(ha(),ei()),xw=m(()=>{vw.abort(),_w.abort(),yw.abort(),bw.abort(),mw.set(null),wS(),E9(),yS.go({},!0)},`folder.resetOpened`),Sw=F(()=>S9()?.path,`folderTree.selectedPath`),Cw=F(()=>J()?.path,`folderTree.rootPath`);function ww(e,t){let n=V(e),{path:r}=n,i=`folderTree.${r}`,a=F(t=>e()??t??n,`${i}.node`),o=_a(t===0||t===1&&(n.loaded!==!1||n.children.length>0),`${i}.expanded`),s=F(()=>a().children,`${i}.childNodes`),c=F(()=>new Map(s().map(e=>[e.path,e])),`${i}.byPath`),l=F(()=>Array.from(c().keys()),`${i}.paths`).extend(ui()),u=F((e=[])=>{let n=new Map(e.map(e=>[e.path,e])),r=V(c);return l().map(e=>n.get(e)??ww(()=>c().get(e),t+1)).sort((e,t)=>h9(r.get(e.path),r.get(t.path)))},`${i}.children`),d=F(()=>a().name,`${i}.name`),f=F(()=>a().loaded===!1?`…`:a().imageCount,`${i}.count`);return{path:r,name:d,count:f,children:u,expanded:o,label:F(()=>{let e=f();return`${d()}, ${typeof e==`number`?yv(e):`not loaded`}`},`${i}.label`),isSelected:F(()=>Sw()===r,`${i}.isSelected`),hasChildren:F(()=>s().length>0||a().childrenLoaded===!1,`${i}.hasChildren`),select:m(()=>TS(a()),`${i}.select`),toggle:m(()=>{o.toggle(),o()&&eC(a())},`${i}.toggle`)}}var Tw=F(()=>(a9(),Cw()===void 0?null:ww(J,0)),`folderTree.root`),Ew=F(()=>e8()?K():null,`inspection.inspectedImage`),eT=F(()=>r2(Ew()?.media.meta.data()?.exif),`inspection.cameraHudRows`),tT=F(()=>{let e=Ew()?.media.meta.data()?.exif;return e?Object.entries(e).filter(([e])=>!lp.has(e)&&!function(e){return i2.has(e)}(e)).sort(([e],[t])=>e.localeCompare(t)).map(([t,n])=>[t,n2(t,n,e)]):[]},`inspection.exifRows`),nT=F(()=>Ew()!==null,`inspection.panelExpanded`),rT=m(()=>{let e=fC(),t=!e.every(e=>e.favorite());for(let n of e)n.favorite.set(t)},`keyboardShortcuts.toggleFavoriteOnSelected`),iT=m(e=>{let t=e.target instanceof HTMLElement?e.target.tagName:void 0,n=t===`INPUT`||t===`TEXTAREA`||t===`SELECT`,r=e.ctrlKey||e.metaKey||e.altKey;if(e.key===`Escape`){if(bb()){iw();return}if(Tb()){Tb.set(!1);return}if(Eb()){Eb.set(!1);return}m7()&&w7({immediate:!0})}else{if(bb()&&!r){if(e.key===`ArrowLeft`){e.preventDefault(),yC(-1);return}if(e.key===`ArrowRight`){e.preventDefault(),yC(1);return}if(e.key===` `){if(e.defaultPrevented||af(e.target))return;e.preventDefault(),q()?.playing.toggle();return}}n||(e.key===`Delete`||e.key===`Backspace`?gC():(e.ctrlKey||e.metaKey)&&e.key===`a`?(e.preventDefault(),hC()):r||(!bb()&&(e.key===`-`||e.key===`_`)?(e.preventDefault(),t5()===`grid`?a5():T5()):!bb()&&(e.key===`=`||e.key===`+`)?(e.preventDefault(),t5()===`grid`?i5():e7()):!bb()&&(e.key===`f`||e.key===`F`)?rT():e.key===`g`||e.key===`G`?s5():e.key===`t`||e.key===`T`?C1():(e.key===`p`||e.key===`P`)&&w1()))}},`keyboardShortcuts.handleKeyDown`),aT=()=>{let e=oa(()=>{so(document,`keydown`,iT)},`keyboardShortcuts.listener`);return()=>e.unsubscribe()},oT=F(()=>J()!==null||_w.pending()>0||b9()!==null&&yS.loader.pending()>0?`gallery`:`empty`,`lifecycle.contentMode`),sT=_a(!0,`folderTree.sidebarVisible`),cT=F(()=>J()!==null,`navigation.hasOpenFolder`),lT=F(()=>{let e=J();if(!e)return[];let t=e,n=[{name:t.name,path:t.path}],r=S9()?.path;for(;r&&t.path!==r;){let e=t.children.find(({path:e})=>e===r||r.startsWith(e+`/`));if(!e)return[];n.push({name:e.name,path:e.path}),t=e}return n},`navigation.breadcrumbSegments`).extend(ui(C)),uT=F(()=>S9()===null,`folderTree.isAllSelected`);async function dT(){let e=B.require().signal;e.aborted&&O(),await z(new Promise(e=>{typeof globalThis.requestAnimationFrame==`function`?globalThis.requestAnimationFrame(()=>{globalThis.setTimeout(e,0)}):globalThis.setTimeout(e,0)})),e.aborted&&O()}var fT=64,pT=()=>{let e=oa(async()=>{let e=l9();if(!e)return;let t=B.require().signal,n=new WeakSet,r=F(()=>{let{start:t,end:n}=e.previewRange(),r=e.filteredImages(),i=r.slice(t,n);for(let e=0;e<fT;e++){let a=r[n+e],o=r[t-e-1];a&&i.push(a),o&&i.push(o)}return i},`${e.name}.nearbyImages`);oa(()=>{let t=new Set(r()),n=K();n&&t.add(n),e.trimCache(t)},`${e.name}.evictDistantImages`);let i=F(()=>{let e=null;for(let t of r()){let r=t.previewLoadPriority();if(r===`high`&&t.media.thumbnail.pending()>0)return null;!e&&r===`off`&&!n.has(t)&&t.media.thumbnailLongEdge()===0&&(e=t)}return e},`${e.name}.previewDemand`);for(B.subscribe(i.subscribe());;){B.throwIfAborted(),await z(dT());let{candidate:e}=await z(ua(i,e=>e?{candidate:e}:O(),`nextPreview`)),{thumbnail:r}=e.media;e.previewLoadPriority.set(`background`);try{await z(r.retry())}catch(t){D(t)||(n.add(e),console.error(`Background preview load failed:`,t))}finally{e.previewLoadPriority()===`background`&&(e.previewLoadPriority.set(`off`),t.aborted&&(r.abort(),xt(r)))}}},`gallery._backgroundPreviewLoader`);return()=>e.unsubscribe()},mT=F(()=>q()?.playing()??!1,`slideshow.playing`),hT=P(3e3,`slideshowInterval`).extend(H(`gallery.slideshowInterval`)),gT=es(`(prefers-reduced-motion: reduce)`),_T=wa({interval:50,name:`slideshow._slide`}),vT=F(()=>_T.progress()*100,`slideshow._progressPercent`).extend(ai(()=>{so(document,`visibilitychange`,()=>{document.hidden&&q()?.playing.setFalse()}),oa(async()=>{if(mT()){if(!gT()){let e=hT();do await z(_T.start(e));while(yC(1))}q()?.playing.setFalse()}},`slideshow._autoAdvance`)})),yT=P(new Set,`imageTable.hiddenExifColumns`),bT=r9(Y,`imageTable.exifColumns`,e=>{let t=new Set;for(let n of e)for(let e of n.exifKeys())t.add(e);return t},(e,t)=>new Set([...e,...t])),xT=F((e=[])=>{let t=bT();return t.size===e.length&&e.every(e=>t.has(e))?e:[...t].sort((e,t)=>e.localeCompare(t))},`imageTable.exifColumnNames`),ST=F((e=[])=>{let t=yT(),n=xT().filter(e=>!t.has(e));return n.length===e.length&&n.every((t,n)=>t===e[n])?e:n},`imageTable.visibleExifColumnNames`),CT=m(()=>{yT.set(new Set)},`imageTable.showAllExifColumns`),wT=m(()=>{yT.set(new Set(xT()))},`imageTable.hideAllExifColumns`),TT=m(e=>{yT.set(t=>{let n=new Set(t);return n.has(e)?n.delete(e):n.add(e),n})},`imageTable.toggleExifColumn`),ET=976,eE=F(()=>ET+h5()+ST().length*160,`imageTable.minWidth`),X=bs(`theme-pack`,[`blueprint`,`terminal`,`paper`,`polaroid`,`obsidian`,`bauhaus`,`glass`,`minimal`,`retroOs`,`cartoon`]),tE=bs(`theme-mode`,[`light`,`dark`]),nE=()=>W(`footer`,{"aria-label":`Blueprint status`,css:`
      display: none;
      ${X.container(`blueprint`)} {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 20px;
        padding: 12px 26px;
        flex-shrink: 0;
        min-height: 41px;
        background: var(--toolbar-bg);
        border-top: 1px solid var(--border-strong);
        font-size: 9px;
        letter-spacing: 0.08em;
        color: var(--text-secondary);
      }
    `},W(`span`,null,W(`i`,null),` BLUEPRINT `,W(`span`,null,`/ PHOTOGRAPHIC INDEX`)),W(`span`,null,()=>`${String(Y().length).padStart(3,`0`)} FRAMES / ${String(dC()).padStart(3,`0`)} SELECTED`),W(`span`,null,()=>`${t5().toUpperCase()} PROJECTION`,` `,W(`b`,null,`01 / 01`))),rE=`
  @font-face {
    font-family: 'Gallery Bangers';
    src: url('${new URL(`Bangers-Regular-2UKkwchQ.ttf`,import.meta.url).href}') format('truetype');
    font-style: normal;
    font-weight: 400;
    font-display: swap;
  }
`,iE={"--font-ui":`"Gallery Bangers", "Impact", sans-serif`,"--accent":`var(--text-primary)`,"--accent-hover":`var(--text-secondary)`,"--accent-soft":`var(--hover-bg)`,"--accent-contrast":`var(--bg-secondary)`,"--surface-glass":`var(--bg-secondary)`,"--surface-strong":`var(--bg-secondary)`,"--card-bg":`var(--bg-secondary)`,"--card-border":`var(--text-primary)`,"--border":`var(--text-primary)`,"--border-strong":`var(--text-primary)`,"--toolbar-bg":`var(--bg-secondary)`,"--panel-bg":`var(--bg-secondary)`,"--input-bg":`var(--bg-secondary)`,"--input-border":`var(--text-primary)`,"--scrollbar-thumb":`var(--text-muted)`,"--shadow":`#000000`,"--shadow-strong":`#000000`,"--focus-ring":`var(--text-primary)`,"--radius-xs":`6px`,"--radius-sm":`12px`,"--radius-md":`18px`,"--radius-lg":`24px`,"--radius-xl":`30px`,"--radius-round":`999px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`#101010f5`,"--overlay-control":`#333333`,"--overlay-control-hover":`#555555`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`#00000000`,"--app-bg-image":`none`,"--surface-bg-image":`none`,"--card-bg-image":`none`,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`3px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`translateY(-2px)`,"--card-hover-shadow":`3px 7px 0 var(--text-primary)`,"--selected-shadow":`0 0 0 3px var(--bg-secondary), 0 0 0 6px var(--text-primary)`,"--glow":`2px 3px 0 var(--text-primary)`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`uppercase`},aE={light:{...iE,"--bg-primary":`#101010`,"--bg-secondary":`#ffffff`,"--bg-tertiary":`#eeeeee`,"--bg-elevated":`#ffffff`,"--text-primary":`#111111`,"--text-secondary":`#333333`,"--text-muted":`#555555`,"--hover-bg":`#e8e8e8`,"--active-bg":`#dedede`},dark:{...iE,"--bg-primary":`#080808`,"--bg-secondary":`#202020`,"--bg-tertiary":`#303030`,"--bg-elevated":`#292929`,"--text-primary":`#f4f4f4`,"--text-secondary":`#dddddd`,"--text-muted":`#bdbdbd`,"--hover-bg":`#373737`,"--active-bg":`#484848`}},oE=`
precision mediump float;
uniform vec2 resolution;
uniform float dark;
uniform float time;
// A curved sheet catches a narrow highlight, then falls off into its tint.
vec3 sheet(vec3 underneath, vec3 tint, float distance, float width) {
  float edge = smoothstep(-.004, .004, distance);
  float reflection = exp(-abs(distance) / width);
  vec3 body = mix(tint, underneath, .24);
  vec3 color = mix(underneath, body, edge);
  color += reflection * mix(.085, .22, dark) * mix(.3, 1., edge);
  return color + .095 * exp(-abs(distance) * 260.);
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution;
  float t = time * .09;
  float x = uv.x + .045 * sin(t);
  float y = uv.y + .035 * sin(t * .7);
  float slope = y - .52 * x;
  float wave = slope + .16 * sin(5.2 * x + 1.3 * y + .4 * sin(t));
  float across = smoothstep(.05, .95, x + .21 * y);
  vec3 ice = mix(vec3(.45,.74,1.), vec3(.035,.29,.45), dark);
  vec3 iris = mix(vec3(.68,.61,.98), vec3(.22,.15,.49), dark);
  vec3 sky = mix(vec3(.85,.91,1.), vec3(.025,.065,.16), dark);
  vec3 dusk = mix(vec3(1.,.79,.78), vec3(.52,.19,.42), dark);
  vec3 sea = mix(vec3(.49,.89,.92), vec3(.015,.38,.43), dark);

  vec3 color = mix(ice, iris, across);
  color = mix(color, sky, smoothstep(.15,.95,y));
  color = mix(color, iris, .48 * smoothstep(.55,1.,y) * across);
  color = sheet(color, mix(ice,dusk,across), .55 - wave - .36*x*x, .09);
  color = sheet(color, mix(sea,iris,smoothstep(.22,.96,x)), .39 - wave, .12);
  color = sheet(color, mix(ice,sky,across), .21 - slope + .18*sin(5.*x + y), .05);
  color = sheet(color, mix(iris,ice,across), .05 - wave + .22*cos(4.*x), .14);
  color = sheet(color, mix(sky,sea,across), -.22 - slope + .12*sin(6.*x), .06);
  // Keep the crest highlights from washing out in light mode.
  color = mix(color, 1. - .1 * exp((.9 - color) * 10.), step(.9, color));
  gl_FragColor = vec4(color, 1.);
}`;function sE(e){let t=e.parentElement,n=matchMedia(`(prefers-reduced-motion: reduce)`),r=matchMedia(`(prefers-reduced-transparency: reduce)`),i=matchMedia(`(prefers-contrast: more), (forced-colors: active)`),a=e.getContext(`webgl`,{alpha:!1,antialias:!1,depth:!1,stencil:!1,powerPreference:`low-power`});if(!a)return;let o=null,s=null,c=null,l=null,u=null,d=0,f=0,p=0,m=0,h=!1;function g(){let e=[];if(!(o=a.createProgram()))return!1;for(let[t,n]of[[a.VERTEX_SHADER,`attribute vec2 position; void main(){gl_Position=vec4(position,0.,1.);}`],[a.FRAGMENT_SHADER,oE]]){let r=a.createShader(t);if(!r)return!1;e.push(r),a.shaderSource(r,n),a.compileShader(r),a.attachShader(o,r)}a.linkProgram(o);for(let t of e)a.deleteShader(t);if(!a.getProgramParameter(o,a.LINK_STATUS))return!1;a.useProgram(o),s=a.createBuffer(),a.bindBuffer(a.ARRAY_BUFFER,s),a.bufferData(a.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),a.STATIC_DRAW);let t=a.getAttribLocation(o,`position`);return a.enableVertexAttribArray(t),a.vertexAttribPointer(t,2,a.FLOAT,!1,0,0),c=a.getUniformLocation(o,`resolution`),l=a.getUniformLocation(o,`dark`),u=a.getUniformLocation(o,`time`),!0}function _(){clearTimeout(d),cancelAnimationFrame(m),p=0}function v(r){if(m=0,h||a.isContextLost())return;let i=t.dataset.glassAnimation===`true`&&!n.matches;i&&p&&(f+=Math.min(r-p,200)),p=i?r:0,a.uniform1f(u,f/1e3),a.uniform2f(c,e.width,e.height),a.uniform1f(l,+(t.dataset.themeMode===`dark`)),a.drawArrays(a.TRIANGLES,0,3),i&&(d=window.setTimeout(()=>{m=requestAnimationFrame(v)},50))}function y(){_();let n=t.dataset.themePack===`glass`&&!document.hidden&&!r.matches&&!i.matches;if(e.style.display=n&&o&&!a.isContextLost()?`block`:`none`,e.style.display===`none`)return;let s=t.clientWidth,c=t.clientHeight,l=Math.min(1,960/Math.max(s,c),Math.sqrt(4e5/Math.max(1,s*c)));e.width=Math.max(1,Math.round(s*l)),e.height=Math.max(1,Math.round(c*l)),a.viewport(0,0,e.width,e.height),m=requestAnimationFrame(v)}function b(t){t.preventDefault(),_(),e.style.display=`none`}function x(){g()&&y()}if(!g()){a.deleteProgram(o),a.deleteBuffer(s);return}let S=new ResizeObserver(y);S.observe(t);let C=new MutationObserver(y);C.observe(t,{attributes:!0,attributeFilter:[`data-theme-pack`,`data-theme-mode`,`data-glass-animation`]}),document.addEventListener(`visibilitychange`,y);for(let e of[n,r,i])e.addEventListener(`change`,y);return e.addEventListener(`webglcontextlost`,b),e.addEventListener(`webglcontextrestored`,x),y(),()=>{h=!0,_(),S.disconnect(),C.disconnect(),document.removeEventListener(`visibilitychange`,y);for(let e of[n,r,i])e.removeEventListener(`change`,y);e.removeEventListener(`webglcontextlost`,b),e.removeEventListener(`webglcontextrestored`,x),a.deleteBuffer(s),a.deleteProgram(o)}}var cE=()=>W(`canvas`,{"attr:aria-hidden":`true`,ref:sE,css:`
      display: none;
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      z-index: -1;
      pointer-events: none;
    `}),lE=`
  border: 1px solid var(--glass-rim);
  background: var(--glass-specular), var(--liquid-fill);
  box-shadow: var(--glass-lens-shadow);
  -webkit-backdrop-filter: var(--panel-backdrop-filter);
  backdrop-filter: var(--panel-backdrop-filter);
`,uE=`
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1px;
  background: linear-gradient(155deg,
    var(--glass-rim-strong), transparent 32%, transparent 62%, var(--glass-rim-strong));
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  pointer-events: none;
  z-index: 2;
`,dE=`:where(#gallery-toolbar, #gallery-folder-sidebar, #gallery-empty > [role='region'], aside[role='dialog'])`,fE=`
  &[data-theme-pack='glass'] {
    color-scheme: light;
    position: relative;
    isolation: isolate;
    --liquid-fill: #f7fbff52;
    --liquid-control: #ffffffcf;
    --liquid-chip-shadow: inset 0 1px 1px #fff, 0 1px 4px #16346629;
    --liquid-solid: #edf4ff;
    --folder-toggle-bg: var(--liquid-control);
    --chrome-end-inset: 12px;
    --header-inline-pad: 18px;
    --panel-end-gap: 12px;
    &[data-theme-mode='dark'] {
      color-scheme: dark;
      --liquid-fill: #0c193c70;
      --liquid-control: #c1e0ff36;
      --liquid-chip-shadow: inset 0 1px 1px #edfbff4d, 0 2px 5px #05153540;
      --liquid-solid: #17233c;
    }

    ${dE} {
      ${lE}
      &::after { ${uE} }
    }
    &[data-glass-refraction='true'] ${dE} {
      backdrop-filter: blur(var(--frost, 5px)) saturate(1.25) var(--glass-optics, blur(12px));
    }

    #gallery-toolbar {
      position: relative;
      margin: 12px 12px 0;
      padding: 10px var(--header-inline-pad);
      min-height: 66px;
      border-radius: 32px;
      flex-wrap: wrap;
      gap: 8px;
      overflow: visible;
      input {
        border-radius: 999px;
        min-height: 36px;
        width: clamp(155px, 16vw, 260px);
        padding-left: 34px;
        font-weight: 500;
        box-shadow: inset 0 1px 3px #10275112;
      }
      [data-ui='button'] { min-height: 36px; }
      [data-ui-size='icon'] { width: 36px; height: 36px; }
    }
    #gallery-brand {
      font-size: 20px; font-weight: 650; letter-spacing: -.6px; gap: 7px;
      > span:first-child {
        background: transparent; color: var(--text-primary); box-shadow: none;
        width: 24px; height: 24px; font-size: 25px;
      }
    }
    #gallery-toolbar [role='group'], #gallery-pathbar [role='group'] {
      padding: 3px; gap: 2px; border-radius: 24px;
      background: var(--input-bg);
      box-shadow: inset 0 1px 3px #0e25451a;
    }
    #gallery-workspace {
      position: relative;
      gap: 8px;
      margin: 12px;
      overflow: visible;
      min-height: 0;
    }
    #gallery-loupe {
      -webkit-backdrop-filter: var(--panel-backdrop-filter);
      backdrop-filter: var(--panel-backdrop-filter);
    }
    #gallery-folder-sidebar {
      border-radius: 26px;
      overflow: hidden;
      padding: 12px 8px;
      /* Keep the lens rim fixed and the scrollbar inside its rounded ends. */
      > [role='tree'] {
        min-height: 0;
        overflow: hidden auto;
        padding: 4px;
      }
      [role='treeitem'] {
        padding: 10px 12px;
        border-radius: 18px;
        &[data-selected='true'] { 
  background: var(--liquid-control);
  box-shadow: var(--liquid-chip-shadow);
  color: var(--text-primary);
 }
        svg { color: var(--accent); }
      }
    }
    #gallery-pathbar {
      padding: 0 6px 8px 18px;
      border: 0;
      background: none;
      gap: 6px;
      flex-wrap: wrap;
      > div:last-child { flex-wrap: nowrap; }
      [data-ui='button'] { min-height: 28px; padding: 5px 10px; }
    }
    #gallery-main {
      padding: 4px 4px 8px;
      background: transparent;
      /* Keep alpha in thumbnails independent of the wallpaper. */
      --input-bg: light-dark(#eeeef0, #262629);
    }

    #gallery-empty {
      height: auto;
      min-height: 100%;
      padding: 24px 8px;
      &::before, &::after { display: none; }
    }
    #gallery-empty > [role='region'] {
      --frost: 10px;
      width: min(510px, 100%);
      padding: clamp(24px, 5vw, 46px) clamp(20px, 4vw, 40px);
      gap: 16px;
      &::before { display: none; }
    }
    #empty-gallery-mark {
      width: 76px; height: 76px;
      border-radius: 22px;
      color: white;
      background: radial-gradient(ellipse at 12% 0%, #59e1fa, transparent 64%),
        linear-gradient(145deg, #0089ff, #235ce3 65%, #8752f3);
      box-shadow: inset 0 2px 3px #ffffff80, inset 0 -2px 4px #1e2d9e33, 0 10px 22px -6px #0041be59;
      margin-bottom: 6px;
    }
    #empty-gallery-title { font-size: clamp(26px, 4vw, 32px); font-weight: 650; letter-spacing: -.035em; }
    #empty-gallery-description { font-size: 16px; max-width: 370px; line-height: 1.5; text-wrap: balance; margin-bottom: 8px; }

    [data-gap] {
      border-radius: clamp(4px, calc(var(--item-size, 220px) * 0.073), 16px);
      padding: 0; border: 0;
    }
    [data-gap][data-gap='none'] { border-radius: 0; }
    [data-gap] > div:first-of-type { border-radius: inherit; }
    [data-gap] [data-caption] {
      padding: 28px 12px 10px;
      border-radius: 0;
      background: linear-gradient(transparent, #030c21b8);
    }
    [data-gap] [data-caption] > div { color: #fff; text-shadow: 0 1px 3px #0008; }

    aside[role='dialog'] {
      --frost: 16px;
      position: fixed;
      top: 12px; right: 12px; bottom: 12px; height: auto;
      max-width: calc(100vw - 24px);
      border-radius: 30px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      padding: 10px;
      box-shadow: var(--glass-lens-shadow);
      --liquid-fill: color-mix(in srgb, var(--liquid-solid) 76%, transparent);
    }
    aside[role='dialog']:not([data-open='true']) { box-shadow: none; }
    input:is([type='search'], [type='number']):focus {
      border-color: var(--focus-ring);
      outline: 2px solid var(--focus-ring);
      outline-offset: 2px;
    }
    aside[aria-label='Filters'] {
      border-radius: 26px;
      bottom: auto;
      max-height: calc(100dvh - 24px);
    }
    aside[aria-label='Filters'] input:is([type='search'], [type='number']) {
      min-width: 0;
      min-height: 36px;
      border-radius: 12px;
    }
    aside[aria-label='Filters'] input[type='checkbox'] { accent-color: var(--accent); }

    @media (1080px < width <= 1370px) {
      &:has(aside[data-open='true']) #gallery-toolbar {
        padding-inline: 12px;
        gap: 6px;
        > div:empty { display: none; }
        > div:has(input) { margin-left: auto; }
        input { width: 155px; }
      }
    }
    /* On narrow screens the panel floats over the workspace. */
    @media (max-width: 1080px) {
      --header-inline-pad: 12px;
      #gallery-toolbar > div:empty { display: none; }
      #gallery-toolbar { justify-content: space-between; gap: 6px; }
      #gallery-toolbar, #gallery-workspace { margin-right: 12px !important; }
    }
    @media (max-width: 760px) {
      #gallery-toolbar {
        border-radius: 24px;
        > div:has(input) { order: 2; flex: 1 0 100%; }
        > div:has(input) > div, input { width: 100%; }
      }
      #gallery-folder-sidebar {
        padding: 10px 6px;
        border-radius: 22px;
        &:not([data-open='true']) { display: none; }
        [role='treeitem'] { padding: 8px 12px; }
      }
      #gallery-pathbar {
        padding-right: 0;
        > div:last-child { gap: 2px; }
        [role='group'] { flex-wrap: nowrap; }
        [data-ui='button'] { padding-inline: clamp(4px, 2vw, 10px); }
      }
    }
    @media (max-width: 480px) {
      #gallery-toolbar [data-ui-size='icon'] { width: 32px; height: 32px; min-height: 32px; }
      #gallery-toolbar > div { flex-wrap: wrap; max-width: 100%; }
      #gallery-toolbar > [role='group'], #gallery-toolbar > div:last-child { order: 1; }
      #gallery-brand { font-size: 18px; }
    }
    @media (max-width: 375px) {
      #gallery-toolbar > div:first-child { gap: 4px; }
      #gallery-toolbar [data-ui-size='md'] { padding-inline: 8px; }
      #gallery-brand { gap: 4px; font-size: 16px; }
      #gallery-brand > span:first-child { width: 20px; font-size: 20px; }
    }
    @media (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active) {
      &, &[data-theme-mode='dark'] {
        background-image: none;
        --liquid-fill: var(--liquid-solid);
        --liquid-control: var(--bg-tertiary);
      }
      #gallery-loupe,
      ${dE} {
        background: var(--liquid-solid);
        -webkit-backdrop-filter: none; backdrop-filter: none !important;
        &::after { display: none; }
      }
      [data-gap] [data-caption] { background: #17233c; }
    }
    @media (prefers-contrast: more), (forced-colors: active) {
      &, &[data-theme-mode='dark'] {
        --liquid-chip-shadow: inset 0 0 0 2px var(--text-primary);
      }
      ${dE}, [data-gap] [data-caption] {
        background: Canvas; color: CanvasText; border-color: CanvasText;
      }
      [data-gap] [data-caption] > div { color: CanvasText; text-shadow: none; }
      input:focus-visible, input:is([type='search'], [type='number']):focus {
        outline: 2px solid Highlight;
        outline-offset: 3px;
      }
    }
    @supports not (backdrop-filter: blur(1px)) {
      ${dE} { background: var(--liquid-solid); }
      [data-gap] [data-caption] { background: #17233c; }
    }
  }
`,pE=128,mE=new Map,hE=(e,t,n,r,i)=>{let a=n/2,o=r/2,s=e-a,c=t-o,l=Math.abs(s)-a+i,u=Math.abs(c)-o+i;return Math.hypot(Math.max(l,0),Math.max(u,0))+Math.min(Math.max(l,u),0)-i},gE=(e,t,n)=>{let r=hE(e,t,n.width,n.height,n.borderRadius);if(r>0)return null;let i=-r,a=Math.min(14,Math.max(4,Math.min(n.width,n.height)*.18));if(i>=a)return null;let o=.5,s=hE(e+o,t,n.width,n.height,n.borderRadius)-hE(e-o,t,n.width,n.height,n.borderRadius),c=hE(e,t+o,n.width,n.height,n.borderRadius)-hE(e,t-o,n.width,n.height,n.borderRadius),l=Math.hypot(s,c)||1,u=s/l,d=c/l,f=(1-i/a)**(40/n.curvature),p=Math.asin(f),m=Math.asin(f/1.5),h=Math.tan(p-m),g=n.depth*h*.03;return{dx:u*g*n.splay,dy:d*g}},_E=(e,t,n,r,i,a)=>{let o=(r*t+n)*4;e[o]=Math.max(0,Math.min(255,pE+i*127)),e[o+1]=Math.max(0,Math.min(255,pE+a*127)),e[o+2]=pE,e[o+3]=255},vE=e=>{for(let t=0;t<e.length;t+=4)e[t]=pE,e[t+1]=pE,e[t+2]=pE,e[t+3]=255},yE=(e,t,n,r,i,a,o)=>{let s=[{x:r,y:i,dx:a,dy:o},{x:t-1-r,y:i,dx:-a,dy:o},{x:r,y:n-1-i,dx:a,dy:-o},{x:t-1-r,y:n-1-i,dx:-a,dy:-o}];for(let r of s)r.x<0||r.x>=t||r.y<0||r.y>=n||_E(e,t,r.x,r.y,r.dx,r.dy)},bE={circleSmall:{width:30,height:30,borderRadius:15,depth:14,curvature:40,splay:1,scale:16,chroma:.08,blur:0,glow:0,edgeHighlight:.15,specularAngle:45},circleLarge:{width:60,height:60,borderRadius:30,depth:14,curvature:40,splay:1,scale:20,chroma:.08,blur:0,glow:0,edgeHighlight:.15,specularAngle:45},pill:{width:96,height:44,borderRadius:22,depth:18,curvature:40,splay:1,scale:28,chroma:.2,blur:0,glow:.1,edgeHighlight:.25,specularAngle:45},toggle:{width:44,height:24,borderRadius:12,depth:8,curvature:35,splay:1,scale:10,chroma:.18,blur:0,glow:.08,edgeHighlight:.22,specularAngle:45},card:{width:160,height:120,borderRadius:16,depth:6,curvature:30,splay:.85,scale:8,chroma:.15,blur:0,glow:.06,edgeHighlight:.2,specularAngle:40},panel:{width:220,height:96,borderRadius:20,depth:5,curvature:28,splay:.9,scale:6,chroma:.12,blur:0,glow:.05,edgeHighlight:.18,specularAngle:50}},xE=e=>`glass-${e}`,SE=e=>[e.width,e.height,e.borderRadius,e.depth,e.curvature,e.splay,e.scale,e.chroma,e.blur,e.glow,e.edgeHighlight,e.specularAngle].join(`:`),CE=e=>{let t=SE(e),n=mE.get(t);if(n)return n;let r=document.createElement(`canvas`);r.width=e.width,r.height=e.height;let i=r.getContext(`2d`);if(!i)throw Error(`Canvas 2d context is unavailable`);let a=i.createImageData(e.width,e.height);vE(a.data);let o=e.width/2,s=e.height/2;for(let t=0;t<=Math.floor(s);t+=1)for(let n=0;n<=Math.floor(o);n+=1){let r=gE(n+.5,t+.5,e);r&&yE(a.data,e.width,e.height,n,t,r.dx,r.dy)}i.putImageData(a,0,0);let c={href:r.toDataURL(`image/png`),width:e.width,height:e.height,scale:e.scale,chroma:e.chroma,key:t};return mE.size>=24&&mE.delete(mE.keys().next().value),mE.set(t,c),c},wE=e=>CE(bE[e]),TE=()=>{let e=`circleSmall`,t=wE(e),n=xE(e),r=t.scale*t.chroma*.35,i=t.scale+r,a=t.scale,o=t.scale-r;return W(`svg:filter`,{id:n,x:0,y:0,width:1,height:1,filterUnits:`objectBoundingBox`,"attr:color-interpolation-filters":`sRGB`},W(`svg:feImage`,{href:t.href,result:`displacementMap`,preserveAspectRatio:`none`}),W(`svg:feDisplacementMap`,{in:`SourceGraphic`,in2:`displacementMap`,scale:i,xChannelSelector:`R`,yChannelSelector:`G`,result:`redDisplaced`}),W(`svg:feColorMatrix`,{in:`redDisplaced`,type:`matrix`,values:`1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0 1`,result:`redChannel`}),W(`svg:feDisplacementMap`,{in:`SourceGraphic`,in2:`displacementMap`,scale:a,xChannelSelector:`R`,yChannelSelector:`G`,result:`greenDisplaced`}),W(`svg:feColorMatrix`,{in:`greenDisplaced`,type:`matrix`,values:`0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 0 1`,result:`greenChannel`}),W(`svg:feDisplacementMap`,{in:`SourceGraphic`,in2:`displacementMap`,scale:o,xChannelSelector:`R`,yChannelSelector:`G`,result:`blueDisplaced`}),W(`svg:feColorMatrix`,{in:`blueDisplaced`,type:`matrix`,values:`0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 0 1`,result:`blueChannel`}),W(`svg:feComposite`,{in:`redChannel`,in2:`greenChannel`,operator:`arithmetic`,k2:1,k3:1,result:`redGreen`}),W(`svg:feComposite`,{in:`redGreen`,in2:`blueChannel`,operator:`arithmetic`,k2:1,k3:1,result:`rgbDisplaced`}),W(`svg:feComposite`,{in:`rgbDisplaced`,in2:`SourceAlpha`,operator:`in`}))},EE=()=>W(`svg:svg`,{"aria-hidden":`true`,css:`
      position: absolute;
      width: 0;
      height: 0;
      overflow: hidden;
      pointer-events: none;
    `},W(`svg:defs`,null,W(TE,null),W(`svg:filter`,{id:`glass-pill`,x:0,y:0,width:1,height:1,filterUnits:`objectBoundingBox`,"attr:color-interpolation-filters":`sRGB`},W(`svg:feImage`,{result:`displacementMap`,preserveAspectRatio:`none`}),W(`svg:feDisplacementMap`,{in:`SourceGraphic`,in2:`displacementMap`,xChannelSelector:`R`,yChannelSelector:`G`})))),eD=()=>W(`footer`,{"aria-label":`Obsidian status`,css:`
      display: none;
      ${X.container(`obsidian`)} {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 12px 26px;
        flex-shrink: 0;
        background: var(--bg-secondary);
        color: var(--text-muted);
        border-top: 1px solid var(--border);
        font-size: 9px;
        letter-spacing: 0.08em;
      }
    `},W(`span`,null,W(`b`,{"aria-hidden":`true`},`◇`),` Obsidian `,W(`i`,null,`/`),` Local collection`),W(`span`,null,()=>dC(),` selected`),W(`span`,null,`Volcanic glass `,W(`b`,{"aria-hidden":`true`},`◇`))),tD=`
  &[data-theme-pack='glass'] #gallery-lightbox {
    background: light-dark(#e1e3e6, #191b1f);
    /* The photo stage narrows for Details, but its backdrop spans the window. */
    &::before {
      content: '';
      position: absolute;
      inset: 0 calc(-1 * var(--lightbox-aside)) 0 100%;
      background: inherit;
      z-index: -1;
    }
    --liquid-fill: color-mix(in srgb, var(--liquid-solid) 68%, transparent);
    /* Filter the host's backdrop before its own border/shadow are painted.
       A filtered pseudo-element can sample the host's rim at opacity: 1;
       ancestor opacity during fading then changes that backdrop root. */
    :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber) {
      ${lE}
      border-radius: 28px;
      color: var(--text-primary);
    }
    :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber)::after { ${uE} }
    #lightbox-toolbar {
      inset: 16px 20px auto;
      padding: 8px 12px 8px 20px;
      gap: 8px;
      > span { color: inherit; font: 600 13px var(--font-ui); font-variant-numeric: tabular-nums; white-space: nowrap; }
      > div { flex-wrap: wrap; justify-content: flex-end; gap: 4px; }
    }
    :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber, #gallery-lightbox > [data-ui]) input:focus-visible {
      outline: 2px solid #0867d5;
      outline-offset: 2px;
      box-shadow: 0 0 0 2px #fff;
    }
    > [data-ui] {
      border-radius: 50%;
      width: 60px; height: 60px;
    }
    #lightbox-filmstrip {
      left: 50%; right: auto; bottom: 12px;
      justify-content: safe center;
      transform: translateX(-50%);
      max-width: calc(100% - 32px);
      padding: 8px 16px;
      &::-webkit-scrollbar-track { margin-inline: 24px; }
      &::-webkit-scrollbar-thumb {
        border-block: 2px solid transparent;
        background-clip: padding-box;
      }
    }
    #lightbox-stage { padding-bottom: 172px; }
    #slideshow-controls { bottom: 92px; padding: 10px 16px; }
    #lightbox-scrubber { bottom: 92px; padding: 14px 20px; gap: 8px; }
    @container viewer (max-width: 1000px) {
      #lightbox-stage { padding-bottom: 240px; }
      #lightbox-scrubber { bottom: 160px; min-width: 180px; }
    }
  }
  &[data-theme-pack='glass'][data-glass-refraction='true'] #gallery-lightbox :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber, #gallery-lightbox > [data-ui]) {
    backdrop-filter: blur(8px) saturate(1.3) var(--glass-optics, blur(4px));
  }
  @media (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active) {
    &[data-theme-pack='glass'] #gallery-lightbox :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber, #gallery-lightbox > [data-ui]) {
      background: var(--liquid-solid);
      -webkit-backdrop-filter: none; backdrop-filter: none !important;
      &::after { display: none; }
    }
  }
  &[data-theme-pack='polaroid'] #gallery-lightbox {
    background: radial-gradient(ellipse at 50% 38%, #514b40, #242521 78%);
    #lightbox-stage { padding: 100px 80px 208px; }
    #lightbox-print {
      position: relative;
      flex-shrink: 0;
      isolation: isolate;
    }
    #lightbox-print::before {
      content: '';
      position: absolute;
      inset: -12px -12px -46px;
      z-index: -1;
      background: linear-gradient(115deg, #fffdf7, #eee6d7);
      border-radius: 2px;
      box-shadow: 0 24px 60px #0008, 0 3px 6px #0005;
      pointer-events: none;
    }
    #lightbox-print::after {
      content: attr(data-caption);
      position: absolute;
      top: 100%; left: 0; right: 0;
      padding-top: 13px;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
      color: #534a3c;
      text-align: center;
      font: 16px 'Bradley Hand', 'Segoe Print', cursive;
      pointer-events: none;
    }
    #lightbox-toolbar {
      inset: 16px 20px auto;
      padding: 0;
      background: none;
      border: 0;
    }
    #lightbox-toolbar > span {
      padding: 10px 18px;
      background: #f4ebd8;
      color: #534a3c;
      box-shadow: 2px 3px 8px #0003;
      transform: rotate(-2deg);
      font: 20px 'Bradley Hand', 'Segoe Print', cursive;
    }
    #lightbox-toolbar > div {
      padding: 6px;
      background: #272823;
      border: 1px solid #eee6d733;
      border-radius: 8px;
      box-shadow: 0 4px 12px #0003;
    }
    > [data-ui='button'] {
      border-radius: 50%;
    }
    #lightbox-filmstrip {
      left: 50%; right: auto; bottom: 10px;
      transform: translateX(-50%);
      max-width: calc(100% - 32px);
      justify-content: flex-start;
      gap: 12px; padding: 10px 14px;
      background: transparent;
    }
    #lightbox-filmstrip [data-ui='button'] {
      padding: 4px 4px 12px;
      border-radius: 1px;
    }
    #slideshow-controls, #lightbox-scrubber {
      bottom: 92px;
      padding: 8px 12px;
      background: #272823;
      color: #f4ebd8;
      border: 1px solid #f4ebd833;
      border-radius: 6px;
      box-shadow: 0 4px 12px #0003;
      backdrop-filter: none;
    }
    #lightbox-scrubber { min-width: 180px; }
    @container viewer (max-width: 1000px) {
      #slideshow-controls { left: 20px; transform: none; }
    }
    @container viewer (max-width: 680px) {
      #lightbox-stage { padding-top: 110px; padding-bottom: 260px; }
      #lightbox-toolbar { inset: 12px 12px auto; align-items: flex-start; gap: 12px; }
      #lightbox-toolbar > span { padding: 8px; font-size: 16px; white-space: nowrap; }
      #lightbox-toolbar > div { flex-wrap: wrap; justify-content: flex-end; gap: 2px; }
      #lightbox-toolbar [data-ui='button'] { width: 30px; height: 32px; }
      #slideshow-controls { left: 50%; transform: translateX(-50%); gap: 2px; padding: 6px; }
      #slideshow-controls [role='progressbar'] { width: 28px; }
      #lightbox-scrubber { bottom: 150px; right: 20px; left: 20px; padding: 6px 12px; }
    }
  }
  &[data-theme-pack='retroOs'] #gallery-lightbox {
    background: radial-gradient(ellipse at 50% 40%, #34595a, #142d30);
    #lightbox-toolbar {
      inset: 8px 8px auto;
      background: var(--retro-title);
      border: 3px solid var(--retro-face);
      box-shadow: var(--retro-raised), 3px 3px 0 #0005;
      padding: 6px 10px;
    }
    #lightbox-toolbar > span { font: bold 14px Tahoma, sans-serif; color: #fff; }
    #lightbox-print { box-shadow: 0 0 0 5px var(--retro-face), 0 0 0 6px var(--retro-edge), 8px 10px 0 #0005; }
    #lightbox-filmstrip {
      background: var(--retro-face);
      border-top: 1px solid var(--retro-light);
      padding: 8px 16px;
    }
    #lightbox-filmstrip [data-ui='button'] { border-radius: 0; }
    #slideshow-controls, #lightbox-scrubber {
      bottom: 80px;
      background: var(--retro-face);
      color: var(--retro-ink);
      border: 1px solid var(--retro-edge);
      border-radius: 0;
      box-shadow: var(--retro-raised), 3px 3px 0 #0004;
      backdrop-filter: none;
    }
    @container viewer (max-width: 1000px) {
      #lightbox-scrubber { bottom: 134px; }
    }
  }
  @container viewer (max-width: 600px) {
    &[data-theme-pack='glass'] #gallery-lightbox {
      #lightbox-toolbar { inset: 8px 8px auto; padding: 8px 10px; }
      #lightbox-toolbar > div { gap: 2px; }
      #lightbox-toolbar [data-ui='button'] { width: 30px; height: 32px; }
      @media (min-height: 501px) {
        #lightbox-stage { padding-inline: 12px; }
        > [data-ui='button'] { top: auto; bottom: 174px; transform: none; }
        #lightbox-scrubber {
          inset-inline: max(68px, (100% - 280px) / 2);
          min-width: 0;
          input { min-width: 0; width: 100%; }
        }
      }
      #slideshow-controls { gap: 2px; padding: 8px; }
      #slideshow-controls [role='progressbar'] { width: 32px; }
      #slideshow-controls [data-ui='button'] { padding-inline: 7px; }
    }
    &[data-theme-pack='glass'] #gallery-lightbox > [data-ui='button'] { width: 44px; height: 44px; }
  }

  /* Short screens have room for a single row of playback controls. */
  @media (max-height: 500px) and (min-width: 500px) {
    &[data-theme-pack] #gallery-lightbox[role='dialog'] {
      #lightbox-toolbar {
        padding: 4px 10px;
        top: 4px;
        > div { gap: 2px; }
        [data-ui='button'] { width: 32px; height: 32px; }
      }
      #lightbox-stage { padding-block: 66px 116px; }
      > [data-ui='button'] { top: calc(50% - 25px); }
      #lightbox-filmstrip {
        bottom: 0;
        padding-block: 4px;
        [data-ui='button'] { padding: 2px; }
        img { width: 48px; height: 32px; }
      }
      #slideshow-controls {
        bottom: 54px;
        left: 12px;
        transform: none;
        gap: 3px;
        padding: 4px 6px;
        [data-ui='button'] { padding-inline: 5px; }
        [role='progressbar'] { width: 32px; }
      }
      #lightbox-scrubber {
        inset: auto 12px 54px auto;
        padding: 4px 10px;
        gap: 2px;
        min-width: 164px;
      }
    }
    &[data-theme-pack='polaroid'] #gallery-lightbox[role='dialog'] {
      #lightbox-stage { padding-block: 76px 156px; }
    }
  }
`,nD=new Set,rD=new Set,iD=()=>{for(let e of rD)e()},aD=e=>t=>{let n={element:t,kind:e};return nD.add(n),iD(),()=>{nD.delete(n),iD()}},oD=(e,t,n)=>{let r=Math.round(e.clientWidth),i=Math.round(e.clientHeight);if(!r||!i)return;let a=getComputedStyle(e).borderTopLeftRadius,o=a.endsWith(`%`)?Math.min(r,i)/2:Number.parseFloat(a),s=n===`viewer`,c=CE({...bE.pill,width:r,height:i,borderRadius:Math.min(o,r/2,i/2),depth:s?12:24,scale:s?-48:-80,curvature:45,chroma:0}),l=t.querySelector(`feImage`);l&&l.setAttribute(`href`,c.href),t.querySelector(`feDisplacementMap`)?.setAttribute(`scale`,String(c.scale))},sD=e=>{let t=new Map,n=0,r,i,a=()=>{if(r&&i)return!0;let t=e.querySelector(`#glass-pill`);return!(t instanceof SVGFilterElement)||!t.parentElement?!1:(r=t,i=t.parentElement,!0)},o=new ResizeObserver(e=>{for(let{target:n}of e){if(!(n instanceof HTMLElement))continue;let e=t.get(n);e&&oD(n,e.filter,e.kind)}}),s=e=>{let n=t.get(e);n&&(o.unobserve(e),e.style.removeProperty(`--glass-optics`),n.filter.remove(),t.delete(e))},c=()=>{let c=e.dataset.themePack===`glass`&&e.dataset.glassRefraction===`true`,l=new Map;if(c&&a())for(let t of nD)e.contains(t.element)&&l.set(t.element,t.kind);for(let e of t.keys())l.has(e)||s(e);if(c&&r&&i)for(let[e,a]of l){if(t.has(e))continue;let s=r.cloneNode(!0);s instanceof SVGFilterElement&&(s.id=`glass-surface-${++n}`,i.append(s),e.style.setProperty(`--glass-optics`,`url(#${s.id})`),t.set(e,{filter:s,kind:a}),o.observe(e),oD(e,s,a))}},l=new MutationObserver(c);return l.observe(e,{attributes:!0,attributeFilter:[`data-theme-pack`,`data-glass-refraction`]}),rD.add(c),c(),queueMicrotask(c),()=>{rD.delete(c),l.disconnect(),o.disconnect();for(let e of[...t.keys()])s(e)}},cD=`gallery-theme-fonts`,lD=`gallery-document-reset`,uD=()=>{if(typeof document>`u`)return;let e=rE,t=document.getElementById(cD);if(t instanceof HTMLStyleElement){t.textContent=e;return}let n=document.createElement(`style`);n.id=cD,n.textContent=e,document.head.append(n)};uD();var dD=`
  html, body {
    margin: 0;
  }
  body {
    min-height: 100vh;
    overflow-x: hidden;
    background-color: var(--bg-primary);
    background-image: var(--app-bg-image);
    background-size: var(--bg-size);
    color: var(--text-primary);
    font-family: var(--font-ui);
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }
  *, *::before, *::after { box-sizing: border-box; }
  @keyframes lightbox-enter {
    from { opacity: 0; }
    to { opacity: 1; }
  }
`,fD=`gallery-panel-motion`,pD=`
  @property --lightbox-aside {
    syntax: '<length>';
    inherits: true;
    initial-value: 0px;
  }
`,mD=()=>{if(typeof document>`u`)return;let e=document.getElementById(fD);if(e instanceof HTMLStyleElement){e.textContent=pD;return}let t=document.createElement(`style`);t.id=fD,t.textContent=pD,document.head.append(t)},hD=()=>{if(typeof document>`u`)return;let e=document.getElementById(lD);if(e instanceof HTMLStyleElement){e.textContent=dD;return}let t=document.createElement(`style`);t.id=lD,t.textContent=dD,document.head.append(t)},gD=new Set,_D=e=>{if(typeof document>`u`)return;let t=document.documentElement,n=new Set;for(let[r,i]of Object.entries(e))n.add(r),i?t.style.setProperty(r,i):t.style.removeProperty(r);for(let e of gD)n.has(e)||t.style.removeProperty(e);gD.clear();for(let e of n)gD.add(e)},vD=()=>{if(typeof document>`u`)return;let e=document.documentElement;for(let t of gD)e.style.removeProperty(t);gD.clear()},Z=`linear-gradient(transparent, transparent)`,yD={cartoon:aE,blueprint:{dark:{"--font-ui":`"SFMono-Regular", Consolas, "Liberation Mono", monospace`,"--bg-primary":`#234b91`,"--bg-secondary":`#204587`,"--bg-tertiary":`#305ba0`,"--bg-elevated":`#254e94`,"--surface-glass":`#234b91`,"--surface-strong":`var(--bg-secondary)`,"--accent":`#ecf2ff`,"--accent-hover":`#ffffff`,"--accent-soft":`#ffffff15`,"--accent-contrast":`#204587`,"--text-primary":`#f2f5ff`,"--text-secondary":`#d0def4`,"--text-muted":`#b3c9ed`,"--card-bg":`var(--bg-primary)`,"--card-border":`#b7d0fa70`,"--border":`#b7d0fa45`,"--border-strong":`#dce9ff99`,"--toolbar-bg":`var(--bg-secondary)`,"--panel-bg":`var(--bg-secondary)`,"--input-bg":`#ffffff08`,"--input-border":`#b7d0fa70`,"--hover-bg":`#ffffff15`,"--active-bg":`#ffffff1f`,"--scrollbar-thumb":`#b7d0fa70`,"--shadow":`rgba(3, 14, 24, 0)`,"--shadow-strong":`rgba(3, 14, 24, 0)`,"--focus-ring":`#ecf2ff`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`rgba(32, 69, 135, 0.78)`,"--blueprint-viewer-surface":`rgba(32, 69, 135, 0.76)`,"--overlay-control":`#16386fdd`,"--overlay-control-hover":`#285299`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`#173467b0`,"--app-bg-image":`linear-gradient(rgba(205,224,255,.045) 1px, transparent 1px), linear-gradient(90deg, rgba(205,224,255,.045) 1px, transparent 1px), linear-gradient(rgba(205,224,255,.09) 1px, transparent 1px), linear-gradient(90deg, rgba(205,224,255,.09) 1px, transparent 1px)`,"--surface-bg-image":`none`,"--card-bg-image":Z,"--bg-size":`24px 24px, 24px 24px, 120px 120px, 120px 120px`,"--surface-bg-size":`24px 24px`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`4px`,"--card-hover-transform":`none`,"--card-hover-shadow":`0 0 0 1px var(--accent)`,"--selected-shadow":`inset 0 0 0 2px var(--accent)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`uppercase`},light:{"--font-ui":`"SFMono-Regular", Consolas, "Liberation Mono", monospace`,"--bg-primary":`#f4f3ec`,"--bg-secondary":`#eeeee7`,"--bg-tertiary":`#e1e7ed`,"--bg-elevated":`#fafaf5`,"--surface-glass":`#f4f3ec`,"--surface-strong":`#eeeee7`,"--accent":`#234f9b`,"--accent-hover":`#173d80`,"--accent-soft":`#234f9b10`,"--accent-contrast":`#fafaf5`,"--text-primary":`#214985`,"--text-secondary":`#365d94`,"--text-muted":`#536e94`,"--card-bg":`#f9f9f3`,"--card-border":`#234f9b70`,"--border":`#234f9b38`,"--border-strong":`#234f9b99`,"--toolbar-bg":`var(--bg-secondary)`,"--panel-bg":`var(--bg-secondary)`,"--input-bg":`#234f9b05`,"--input-border":`#234f9b60`,"--hover-bg":`#234f9b10`,"--active-bg":`#234f9b18`,"--scrollbar-thumb":`#234f9b60`,"--shadow":`rgba(6, 34, 53, 0)`,"--shadow-strong":`rgba(6, 34, 53, 0)`,"--focus-ring":`#234f9b`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`rgba(244, 243, 236, 0.76)`,"--blueprint-viewer-surface":`rgba(238, 238, 231, 0.76)`,"--overlay-control":`#173d80dd`,"--overlay-control-hover":`#234f9b`,"--viewer-fg":`var(--text-primary)`,"--viewer-bg":`#234f9b0c`,"--viewer-bg-hover":`#234f9b20`,"--viewer-border":`var(--border-strong)`,"--image-overlay":`rgba(3, 13, 24, 0.48)`,"--app-bg-image":`linear-gradient(rgba(35,79,155,.045) 1px, transparent 1px), linear-gradient(90deg, rgba(35,79,155,.045) 1px, transparent 1px), linear-gradient(rgba(35,79,155,.09) 1px, transparent 1px), linear-gradient(90deg, rgba(35,79,155,.09) 1px, transparent 1px)`,"--surface-bg-image":`none`,"--card-bg-image":Z,"--bg-size":`24px 24px, 24px 24px, 120px 120px, 120px 120px`,"--surface-bg-size":`24px 24px`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`4px`,"--card-hover-transform":`none`,"--card-hover-shadow":`0 0 0 1px var(--accent)`,"--selected-shadow":`inset 0 0 0 2px var(--accent)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`uppercase`}},terminal:{dark:{"--font-ui":`"SFMono-Regular", "Cascadia Mono", Consolas, monospace`,"--bg-primary":`#071007`,"--bg-secondary":`#0b150b`,"--bg-tertiary":`#102010`,"--bg-elevated":`#101b10`,"--surface-glass":`rgba(7, 16, 7, 0.96)`,"--surface-strong":`rgba(11, 21, 11, 0.98)`,"--accent":`#7cff6b`,"--accent-hover":`#b7ff9f`,"--accent-soft":`rgba(124, 255, 107, 0.14)`,"--accent-contrast":`#071007`,"--text-primary":`#c9ffc2`,"--text-secondary":`#8ddf85`,"--text-muted":`#4e8f4e`,"--card-bg":`rgba(0, 0, 0, 0.28)`,"--card-border":`rgba(124, 255, 107, 0.32)`,"--border":`rgba(124, 255, 107, 0.28)`,"--border-strong":`rgba(124, 255, 107, 0.48)`,"--toolbar-bg":`rgba(5, 12, 5, 0.98)`,"--panel-bg":`rgba(6, 14, 6, 0.98)`,"--input-bg":`rgba(124, 255, 107, 0.055)`,"--input-border":`rgba(124, 255, 107, 0.34)`,"--hover-bg":`rgba(124, 255, 107, 0.1)`,"--active-bg":`rgba(124, 255, 107, 0.16)`,"--scrollbar-thumb":`rgba(124, 255, 107, 0.32)`,"--shadow":`rgba(0, 0, 0, 0)`,"--shadow-strong":`rgba(0, 0, 0, 0)`,"--focus-ring":`rgba(124, 255, 107, 0.3)`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`rgba(124, 255, 107, 0.16)`,"--hero-glow-2":`rgba(255, 176, 76, 0.08)`,"--overlay-bg":`rgba(0, 0, 0, 0.94)`,"--overlay-control":`rgba(124, 255, 107, 0.12)`,"--overlay-control-hover":`rgba(124, 255, 107, 0.22)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(0, 0, 0, 0.72)`,"--app-bg-image":`linear-gradient(rgba(124,255,107,.05) 50%, rgba(0,0,0,.05) 50%)`,"--surface-bg-image":`linear-gradient(rgba(124,255,107,.035) 50%, transparent 50%)`,"--card-bg-image":Z,"--bg-size":`100% 4px`,"--surface-bg-size":`100% 4px`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`0 0 0 1px var(--accent)`,"--selected-shadow":`0 0 0 2px var(--accent)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`uppercase`},light:{"--font-ui":`"SFMono-Regular", "Cascadia Mono", Consolas, monospace`,"--bg-primary":`#f4f6ef`,"--bg-secondary":`#fbfcf7`,"--bg-tertiary":`#e4eadf`,"--bg-elevated":`#ffffff`,"--surface-glass":`rgba(251, 252, 247, 0.98)`,"--surface-strong":`rgba(255, 255, 255, 0.98)`,"--accent":`#0f6b3a`,"--accent-hover":`#064e2f`,"--accent-soft":`rgba(15, 107, 58, 0.11)`,"--accent-contrast":`#f8fff5`,"--text-primary":`#172018`,"--text-secondary":`#34513a`,"--text-muted":`#6b7a6d`,"--card-bg":`rgba(255, 255, 252, 0.82)`,"--card-border":`rgba(15, 107, 58, 0.3)`,"--border":`rgba(15, 107, 58, 0.24)`,"--border-strong":`rgba(15, 107, 58, 0.44)`,"--toolbar-bg":`rgba(248, 250, 243, 0.98)`,"--panel-bg":`rgba(248, 250, 243, 0.98)`,"--input-bg":`rgba(15, 107, 58, 0.055)`,"--input-border":`rgba(15, 107, 58, 0.3)`,"--hover-bg":`rgba(15, 107, 58, 0.085)`,"--active-bg":`rgba(15, 107, 58, 0.12)`,"--scrollbar-thumb":`rgba(15, 107, 58, 0.24)`,"--shadow":`rgba(23, 32, 24, 0)`,"--shadow-strong":`rgba(23, 32, 24, 0)`,"--focus-ring":`rgba(15, 107, 58, 0.22)`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`rgba(15, 107, 58, 0.08)`,"--hero-glow-2":`rgba(49, 81, 58, 0.06)`,"--overlay-bg":`rgba(0, 0, 0, 0.9)`,"--overlay-control":`rgba(255, 249, 232, 0.16)`,"--overlay-control-hover":`rgba(255, 249, 232, 0.28)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(0, 0, 0, 0.52)`,"--app-bg-image":`linear-gradient(rgba(15,107,58,.055) 50%, transparent 50%), linear-gradient(90deg, rgba(15,107,58,.03) 1px, transparent 1px)`,"--surface-bg-image":`linear-gradient(rgba(15,107,58,.04) 50%, transparent 50%)`,"--card-bg-image":Z,"--bg-size":`100% 4px`,"--surface-bg-size":`100% 4px`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`0 0 0 1px var(--accent)`,"--selected-shadow":`0 0 0 2px var(--accent)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`uppercase`}},paper:{dark:{"--font-ui":`ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`,"--bg-primary":`#22272e`,"--bg-secondary":`#2a313a`,"--bg-tertiary":`#38424e`,"--bg-elevated":`#303b47`,"--surface-glass":`#2a313a`,"--surface-strong":`#303b47`,"--accent":`#94b4cf`,"--accent-hover":`#b3cadf`,"--accent-soft":`#354453`,"--accent-contrast":`#202c34`,"--text-primary":`#f0f2f5`,"--text-secondary":`#c9d0d9`,"--text-muted":`#a5b1c0`,"--card-bg":`#22272e`,"--card-border":`#414c5b`,"--border":`#414c5b`,"--border-strong":`#748397`,"--toolbar-bg":`#2a313a`,"--panel-bg":`#2a313a`,"--input-bg":`#22272e`,"--input-border":`#414c5b`,"--hover-bg":`#354150`,"--active-bg":`#354453`,"--scrollbar-thumb":`#687b92`,"--shadow":`#00000020`,"--shadow-strong":`#00000040`,"--focus-ring":`#94b4cf`,"--radius-xs":`2px`,"--radius-sm":`4px`,"--radius-md":`6px`,"--radius-lg":`8px`,"--radius-xl":`12px`,"--radius-round":`20px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`rgba(14, 19, 26, 0.9)`,"--overlay-control":`rgba(228, 237, 247, 0.12)`,"--overlay-control-hover":`rgba(228, 237, 247, 0.24)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(14, 19, 26, 0.52)`,"--app-bg-image":`none`,"--surface-bg-image":`none`,"--card-bg-image":`none`,"--bg-size":`22px 22px, auto`,"--surface-bg-size":`18px 18px`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`translateY(-2px)`,"--card-hover-shadow":`none`,"--selected-shadow":`0 0 0 2px var(--accent)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`},light:{"--font-ui":`ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`,"--bg-primary":`#f7f7f2`,"--bg-secondary":`#ffffff`,"--bg-tertiary":`#eaece6`,"--bg-elevated":`#ffffff`,"--surface-glass":`#ffffff`,"--surface-strong":`#ffffff`,"--accent":`#526f86`,"--accent-hover":`#405b70`,"--accent-soft":`#e8edf0`,"--accent-contrast":`#ffffff`,"--text-primary":`#202522`,"--text-secondary":`#515b55`,"--text-muted":`#69736c`,"--card-bg":`#f7f7f2`,"--card-border":`#dfe3dc`,"--border":`#dfe3dc`,"--border-strong":`#aab4ac`,"--toolbar-bg":`#ffffff`,"--panel-bg":`#ffffff`,"--input-bg":`#f1f3ef`,"--input-border":`#dfe3dc`,"--hover-bg":`#eef2ec`,"--active-bg":`#e8edf0`,"--scrollbar-thumb":`#b1bbb2`,"--shadow":`#182c4010`,"--shadow-strong":`#182c4020`,"--focus-ring":`#526f86`,"--radius-xs":`2px`,"--radius-sm":`4px`,"--radius-md":`6px`,"--radius-lg":`8px`,"--radius-xl":`12px`,"--radius-round":`20px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`rgba(8, 6, 4, 0.88)`,"--overlay-control":`rgba(255, 249, 236, 0.14)`,"--overlay-control-hover":`rgba(255, 249, 236, 0.28)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(8, 6, 4, 0.46)`,"--app-bg-image":`none`,"--surface-bg-image":`none`,"--card-bg-image":`none`,"--bg-size":`22px 22px, auto`,"--surface-bg-size":`18px 18px`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`translateY(-2px)`,"--card-hover-shadow":`none`,"--selected-shadow":`0 0 0 2px var(--accent)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`}},polaroid:{dark:{"--font-ui":`"Inter", system-ui, sans-serif`,"--bg-primary":`#151210`,"--bg-secondary":`#221d19`,"--bg-tertiary":`#362b25`,"--bg-elevated":`#2d251f`,"--surface-glass":`rgba(34, 29, 25, 0.86)`,"--surface-strong":`rgba(54, 43, 37, 0.94)`,"--accent":`#f87171`,"--accent-hover":`#93c5fd`,"--accent-soft":`rgba(248, 113, 113, 0.15)`,"--accent-contrast":`#260b0b`,"--text-primary":`#fff7ed`,"--text-secondary":`#dec8af`,"--text-muted":`#9d856d`,"--card-bg":`#f8f1e3`,"--card-border":`rgba(255, 247, 237, 0.18)`,"--border":`rgba(255, 247, 237, 0.14)`,"--border-strong":`rgba(255, 247, 237, 0.24)`,"--toolbar-bg":`rgba(21, 18, 16, 0.84)`,"--panel-bg":`rgba(34, 29, 25, 0.96)`,"--input-bg":`rgba(255, 247, 237, 0.08)`,"--input-border":`rgba(255, 247, 237, 0.15)`,"--hover-bg":`rgba(255, 247, 237, 0.1)`,"--active-bg":`rgba(248, 113, 113, 0.15)`,"--scrollbar-thumb":`rgba(255, 247, 237, 0.2)`,"--shadow":`rgba(0, 0, 0, 0.28)`,"--shadow-strong":`rgba(0, 0, 0, 0.46)`,"--focus-ring":`rgba(147, 197, 253, 0.7)`,"--radius-xs":`2px`,"--radius-sm":`3px`,"--radius-md":`4px`,"--radius-lg":`5px`,"--radius-xl":`6px`,"--radius-round":`4px`,"--hero-glow-1":`rgba(248, 113, 113, 0.18)`,"--hero-glow-2":`rgba(147, 197, 253, 0.12)`,"--overlay-bg":`rgba(9, 6, 5, 0.9)`,"--overlay-control":`rgba(255, 247, 237, 0.13)`,"--overlay-control-hover":`rgba(255, 247, 237, 0.24)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(9, 6, 5, 0.55)`,"--app-bg-image":`radial-gradient(circle at 50% 12%, rgba(248,241,227,.08), transparent 34%)`,"--surface-bg-image":`linear-gradient(135deg, rgba(248,241,227,.06), transparent)`,"--card-bg-image":`linear-gradient(#f8f1e3, #f8f1e3)`,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`9px 9px 24px`,"--card-padding":`9px 9px 24px`,"--card-hover-transform":`translateY(-3px) rotate(-0.6deg)`,"--card-hover-shadow":`0 22px 40px var(--shadow-strong)`,"--selected-shadow":`0 0 0 2px var(--accent), 0 22px 40px var(--shadow-strong)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`blur(12px)`,"--panel-backdrop-filter":`blur(12px)`,"--surface-clip-path":`none`,"--control-transform":`none`},light:{"--font-ui":`"Inter", system-ui, sans-serif`,"--bg-primary":`#eadfcf`,"--bg-secondary":`#fffaf2`,"--bg-tertiary":`#dfd0bb`,"--bg-elevated":`#ffffff`,"--surface-glass":`rgba(255, 250, 242, 0.88)`,"--surface-strong":`rgba(255, 255, 255, 0.96)`,"--accent":`#d94f45`,"--accent-hover":`#4f7fa8`,"--accent-soft":`rgba(217, 79, 69, 0.12)`,"--accent-contrast":`#ffffff`,"--text-primary":`#31261c`,"--text-secondary":`#6f5946`,"--text-muted":`#a08a76`,"--card-bg":`#fffaf2`,"--card-border":`rgba(49, 38, 28, 0.13)`,"--border":`rgba(49, 38, 28, 0.13)`,"--border-strong":`rgba(49, 38, 28, 0.23)`,"--toolbar-bg":`rgba(255, 250, 242, 0.9)`,"--panel-bg":`rgba(255, 250, 242, 0.97)`,"--input-bg":`rgba(49, 38, 28, 0.055)`,"--input-border":`rgba(49, 38, 28, 0.14)`,"--hover-bg":`rgba(49, 38, 28, 0.07)`,"--active-bg":`rgba(217, 79, 69, 0.12)`,"--scrollbar-thumb":`rgba(49, 38, 28, 0.22)`,"--shadow":`rgba(49, 38, 28, 0.16)`,"--shadow-strong":`rgba(49, 38, 28, 0.28)`,"--focus-ring":`rgba(50, 93, 119, 0.7)`,"--radius-xs":`2px`,"--radius-sm":`3px`,"--radius-md":`4px`,"--radius-lg":`5px`,"--radius-xl":`6px`,"--radius-round":`4px`,"--hero-glow-1":`rgba(217, 79, 69, 0.15)`,"--hero-glow-2":`rgba(79, 127, 168, 0.11)`,"--overlay-bg":`rgba(9, 6, 5, 0.88)`,"--overlay-control":`rgba(255, 250, 242, 0.14)`,"--overlay-control-hover":`rgba(255, 250, 242, 0.28)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(9, 6, 5, 0.46)`,"--app-bg-image":`radial-gradient(circle at 50% 10%, rgba(255,255,255,.44), transparent 34%)`,"--surface-bg-image":`linear-gradient(135deg, rgba(255,255,255,.4), transparent)`,"--card-bg-image":`linear-gradient(#fffaf2, #fffaf2)`,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`9px 9px 24px`,"--card-padding":`9px 9px 24px`,"--card-hover-transform":`translateY(-3px) rotate(-0.6deg)`,"--card-hover-shadow":`0 22px 40px var(--shadow-strong)`,"--selected-shadow":`0 0 0 2px var(--accent), 0 22px 40px var(--shadow-strong)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`blur(12px)`,"--panel-backdrop-filter":`blur(12px)`,"--surface-clip-path":`none`,"--control-transform":`none`}},obsidian:{dark:{"--font-ui":`Arial, Helvetica, sans-serif`,"--bg-primary":`#0b0c10`,"--bg-secondary":`#111218`,"--bg-tertiary":`#24252f`,"--bg-elevated":`#111218`,"--surface-glass":`#0b0c10`,"--surface-strong":`#111218`,"--accent":`#c6bfd8`,"--accent-hover":`#e5dff1`,"--accent-soft":`#c6bfd81c`,"--accent-contrast":`#0b0c10`,"--text-primary":`#e4e0e9`,"--text-secondary":`#b2adbd`,"--text-muted":`#8f8a9c`,"--card-bg":`#0b0c10`,"--card-border":`#34333e`,"--border":`#34333e`,"--border-strong":`#e4e0e9`,"--toolbar-bg":`#0b0c10`,"--panel-bg":`#111218`,"--input-bg":`#17181f`,"--input-border":`#34333e`,"--hover-bg":`#252630`,"--active-bg":`#c6bfd826`,"--scrollbar-thumb":`#e4e0e9`,"--shadow":`#00000024`,"--shadow-strong":`#00000050`,"--focus-ring":`#c6bfd8`,"--overlay-bg":`#08090df5`,"--overlay-control":`#1a1b23`,"--overlay-control-hover":`#363440`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`#08090ddd`,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`0 8px 26px #00000038, inset 0 0 0 1px var(--accent)`,"--selected-shadow":`0 0 0 3px var(--accent)`,"--glow":`none`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`uppercase`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--app-bg-image":`linear-gradient(120deg, transparent 55%, #8880aa06 55%, transparent 80%)`,"--surface-bg-image":`linear-gradient(135deg, #ffffff06, transparent 45%, #ffffff03)`,"--card-bg-image":`none`},light:{"--font-ui":`Arial, Helvetica, sans-serif`,"--bg-primary":`#dcd9e2`,"--bg-secondary":`#e7e4ed`,"--bg-tertiary":`#c9c5d2`,"--bg-elevated":`#e7e4ed`,"--surface-glass":`#dcd9e2`,"--surface-strong":`#e7e4ed`,"--accent":`#51435f`,"--accent-hover":`#34283f`,"--accent-soft":`#51435f14`,"--accent-contrast":`#ffffff`,"--text-primary":`#24202c`,"--text-secondary":`#5c5367`,"--text-muted":`#72687d`,"--card-bg":`#dcd9e2`,"--card-border":`#ada5b8`,"--border":`#ada5b8`,"--border-strong":`#24202c`,"--toolbar-bg":`#dcd9e2`,"--panel-bg":`#e7e4ed`,"--input-bg":`#eeebf2`,"--input-border":`#ada5b8`,"--hover-bg":`#d3ccdd`,"--active-bg":`#51435f1a`,"--scrollbar-thumb":`#24202c`,"--shadow":`#00000024`,"--shadow-strong":`#00000050`,"--focus-ring":`#51435f`,"--overlay-bg":`#08090df5`,"--overlay-control":`#1a1b23`,"--overlay-control-hover":`#363440`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`#08090ddd`,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`0 8px 26px #00000038, inset 0 0 0 1px var(--accent)`,"--selected-shadow":`0 0 0 3px var(--accent)`,"--glow":`none`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`uppercase`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--app-bg-image":`linear-gradient(120deg, transparent 55%, #8880aa06 55%, transparent 80%)`,"--surface-bg-image":`linear-gradient(135deg, #ffffff06, transparent 45%, #ffffff03)`,"--card-bg-image":`none`}},bauhaus:{dark:{"--font-ui":`Arial, Helvetica, sans-serif`,"--bg-primary":`#20211f`,"--bg-secondary":`#282926`,"--bg-tertiary":`#343530`,"--bg-elevated":`#30312d`,"--surface-glass":`#282926`,"--surface-strong":`#30312d`,"--accent":`#ed624e`,"--accent-hover":`#f47c69`,"--accent-soft":`rgba(237, 98, 78, 0.14)`,"--accent-contrast":`#20211f`,"--text-primary":`#f2efdf`,"--text-secondary":`#d1cfbf`,"--text-muted":`#aaa99b`,"--card-bg":`#282926`,"--card-border":`#f2efdf`,"--border":`rgba(250, 250, 250, 0.28)`,"--border-strong":`#f2efdf`,"--toolbar-bg":`#20211f`,"--panel-bg":`#282926`,"--input-bg":`rgba(250, 250, 250, 0.08)`,"--input-border":`rgba(250, 250, 250, 0.24)`,"--hover-bg":`rgba(250, 204, 21, 0.13)`,"--active-bg":`rgba(37, 99, 235, 0.18)`,"--scrollbar-thumb":`rgba(250, 204, 21, 0.45)`,"--shadow":`rgba(0, 0, 0, 0)`,"--shadow-strong":`rgba(0, 0, 0, 0)`,"--focus-ring":`rgba(250, 204, 21, 0.32)`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`rgba(225, 29, 72, 0)`,"--hero-glow-2":`rgba(250, 204, 21, 0)`,"--overlay-bg":`rgba(0, 0, 0, 0.9)`,"--overlay-control":`rgba(250, 250, 250, 0.12)`,"--overlay-control-hover":`rgba(250, 204, 21, 0.24)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(0, 0, 0, 0.56)`,"--app-bg-image":Z,"--surface-bg-image":Z,"--card-bg-image":Z,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`0 0 0 2px var(--text-primary)`,"--selected-shadow":`0 0 0 3px var(--accent)`,"--glow":`none`,"--shadow-clearance":`0px`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`uppercase`},light:{"--font-ui":`Arial, Helvetica, sans-serif`,"--bg-primary":`#f1eedf`,"--bg-secondary":`#e9e5d6`,"--bg-tertiary":`#ded9c8`,"--bg-elevated":`#ffffff`,"--surface-glass":`#e9e5d6`,"--surface-strong":`#f1eedf`,"--accent":`#c63c2b`,"--accent-hover":`#be3827`,"--accent-soft":`rgba(220, 38, 38, 0.12)`,"--accent-contrast":`#ffffff`,"--text-primary":`#151515`,"--text-secondary":`#44403c`,"--text-muted":`#69675d`,"--card-bg":`#f5f2e7`,"--card-border":`#151515`,"--border":`rgba(21, 21, 21, 0.24)`,"--border-strong":`#151515`,"--toolbar-bg":`#f1eedf`,"--panel-bg":`#f1eedf`,"--input-bg":`rgba(21, 21, 21, 0.045)`,"--input-border":`rgba(21, 21, 21, 0.22)`,"--hover-bg":`rgba(250, 204, 21, 0.18)`,"--active-bg":`rgba(37, 99, 235, 0.1)`,"--scrollbar-thumb":`rgba(21, 21, 21, 0.28)`,"--shadow":`rgba(0, 0, 0, 0)`,"--shadow-strong":`rgba(0, 0, 0, 0)`,"--focus-ring":`rgba(37, 99, 235, 0.22)`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`rgba(220, 38, 38, 0)`,"--hero-glow-2":`rgba(250, 204, 21, 0)`,"--overlay-bg":`rgba(0, 0, 0, 0.88)`,"--overlay-control":`rgba(255, 250, 240, 0.14)`,"--overlay-control-hover":`rgba(250, 204, 21, 0.28)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(0, 0, 0, 0.48)`,"--app-bg-image":Z,"--surface-bg-image":Z,"--card-bg-image":Z,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`0 0 0 2px var(--text-primary)`,"--selected-shadow":`0 0 0 3px var(--accent)`,"--glow":`none`,"--shadow-clearance":`0px`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`uppercase`}},glass:{dark:{"--font-ui":`-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`,"--bg-primary":`#111c37`,"--bg-secondary":`#192742`,"--bg-tertiary":`#354561`,"--bg-elevated":`#253555`,"--surface-glass":`var(--liquid-fill)`,"--surface-strong":`var(--liquid-fill)`,"--accent":`#a3d8ff`,"--accent-hover":`#c2e6ff`,"--accent-soft":`#89caff30`,"--accent-contrast":`#062249`,"--text-primary":`#f8fbff`,"--text-secondary":`#e2ebfd`,"--text-muted":`#d7e5fc`,"--card-bg":`var(--liquid-fill)`,"--card-border":`#ffffff66`,"--border":`#d5e9ff30`,"--border-strong":`#eaf6ff55`,"--toolbar-bg":`var(--bg-secondary)`,"--panel-bg":`color-mix(in srgb, var(--bg-secondary) 90%, transparent)`,"--input-bg":`#06152e47`,"--input-border":`#cce0ff29`,"--hover-bg":`#ffffff1c`,"--active-bg":`#ffffff2c`,"--scrollbar-thumb":`rgba(207, 207, 207, 0.26)`,"--shadow":`rgba(9, 9, 9, 0.38)`,"--shadow-strong":`rgba(9, 9, 9, 0.56)`,"--focus-ring":`#98eaff`,"--radius-xs":`10px`,"--radius-sm":`14px`,"--radius-md":`18px`,"--radius-lg":`26px`,"--radius-xl":`36px`,"--radius-round":`999px`,"--hero-glow-1":`#77e0ff4d`,"--hero-glow-2":`#b695ff40`,"--overlay-bg":`rgba(9, 9, 9, 0.9)`,"--overlay-control":`rgba(207, 207, 207, 0.14)`,"--overlay-control-hover":`rgba(175, 175, 175, 0.24)`,"--viewer-fg":`var(--text-primary)`,"--viewer-bg":`#07132d80`,"--viewer-bg-hover":`#182b50d9`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(9, 9, 9, 0.56)`,"--app-bg-image":`radial-gradient(ellipse at 2% 54%, #11607a, transparent 56%), radial-gradient(ellipse at 95% 8%, #613d79, transparent 58%), linear-gradient(155deg, #0d1e40, #263666 60%, #125174)`,"--surface-bg-image":`none`,"--card-bg-image":Z,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`0 0 0 2px #ffffffcc`,"--selected-shadow":`0 0 0 1px #0f2441, 0 0 0 3px var(--accent)`,"--glow":`none`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`blur(18px) saturate(1.35)`,"--surface-clip-path":`none`,"--control-transform":`none`,"--glass-rim":`#d7ecff33`,"--glass-rim-strong":`#edfbff99`,"--glass-specular":`linear-gradient(155deg, #ebf8ff1c, transparent 42%, #c7e4ff08)`,"--glass-lens-shadow":`inset 0 1px 3px #ffffff1f, inset 0 -1px 2px #bddfff14, 0 2px 4px #050e2624, 0 12px 30px -12px #020e2e80`},light:{"--font-ui":`-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`,"--bg-primary":`#d5e7ff`,"--bg-secondary":`#edf4ff`,"--bg-tertiary":`#c3d5ec`,"--bg-elevated":`#f6faff`,"--surface-glass":`var(--liquid-fill)`,"--surface-strong":`var(--liquid-fill)`,"--accent":`#005bc4`,"--accent-hover":`#004ea8`,"--accent-soft":`#005bc41a`,"--accent-contrast":`#ffffff`,"--text-primary":`#0c1c38`,"--text-secondary":`#253b59`,"--text-muted":`#304662`,"--card-bg":`var(--liquid-fill)`,"--card-border":`#ffffff66`,"--border":`#173c6929`,"--border-strong":`#ffffffb3`,"--toolbar-bg":`var(--bg-secondary)`,"--panel-bg":`color-mix(in srgb, var(--bg-secondary) 90%, transparent)`,"--input-bg":`#28467010`,"--input-border":`#2338581a`,"--hover-bg":`#ffffff55`,"--active-bg":`#ffffff85`,"--scrollbar-thumb":`rgba(118, 118, 118, 0.24)`,"--shadow":`rgba(24, 24, 24, 0.16)`,"--shadow-strong":`rgba(24, 24, 24, 0.26)`,"--focus-ring":`#004da9`,"--radius-xs":`10px`,"--radius-sm":`14px`,"--radius-md":`18px`,"--radius-lg":`26px`,"--radius-xl":`36px`,"--radius-round":`999px`,"--hero-glow-1":`#ffffff80`,"--hero-glow-2":`#e6ceff73`,"--overlay-bg":`rgba(17, 17, 17, 0.84)`,"--overlay-control":`#162b5126`,"--overlay-control-hover":`rgba(118, 118, 118, 0.24)`,"--viewer-fg":`var(--text-primary)`,"--viewer-bg":`#ffffffa3`,"--viewer-bg-hover":`#ffffffeb`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(17, 17, 17, 0.44)`,"--app-bg-image":`radial-gradient(ellipse at 2% 54%, #96e5ef, transparent 55%), radial-gradient(ellipse at 93% 8%, #ffcfde, transparent 53%), linear-gradient(155deg, #dceeff, #b9bdfb 60%, #bee7fa)`,"--surface-bg-image":`none`,"--card-bg-image":Z,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`0 0 0 2px #ffffffcc`,"--selected-shadow":`0 0 0 1px #fff, 0 0 0 3px var(--accent)`,"--glow":`none`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`blur(18px) saturate(1.35)`,"--surface-clip-path":`none`,"--control-transform":`none`,"--glass-rim":`#ffffff78`,"--glass-rim-strong":`#ffffffed`,"--glass-specular":`linear-gradient(155deg, #ffffff60, transparent 42%, #ffffff18)`,"--glass-lens-shadow":`inset 0 1px 3px #ffffff66, inset 0 -1px 2px #ffffff40, 0 2px 4px #2240680d, 0 12px 30px -12px #1a326c40`}},minimal:{dark:{"--font-ui":`"Helvetica Neue", Helvetica, Arial, sans-serif`,"--bg-primary":`#111111`,"--bg-secondary":`#111111`,"--bg-tertiary":`#1b1b1b`,"--bg-elevated":`#141414`,"--surface-glass":`rgba(16, 16, 16, 0.9)`,"--surface-strong":`rgba(27, 27, 27, 0.96)`,"--accent":`#d4d4d4`,"--accent-hover":`#ffffff`,"--accent-soft":`rgba(212, 212, 212, 0.12)`,"--accent-contrast":`#111111`,"--text-primary":`#f5f5f5`,"--text-secondary":`#bdbdbd`,"--text-muted":`#999999`,"--card-bg":`transparent`,"--card-border":`transparent`,"--border":`rgba(255, 255, 255, 0.1)`,"--border-strong":`rgba(255, 255, 255, 0.2)`,"--toolbar-bg":`rgba(5, 5, 5, 0.92)`,"--panel-bg":`rgba(16, 16, 16, 0.96)`,"--input-bg":`transparent`,"--input-border":`rgba(255, 255, 255, 0.13)`,"--hover-bg":`rgba(255, 255, 255, 0.08)`,"--active-bg":`rgba(255, 255, 255, 0.13)`,"--scrollbar-thumb":`rgba(255, 255, 255, 0.1)`,"--shadow":`transparent`,"--shadow-strong":`transparent`,"--focus-ring":`#ffffff`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`rgba(0, 0, 0, 0.94)`,"--overlay-control":`rgba(255, 255, 255, 0.1)`,"--overlay-control-hover":`rgba(255, 255, 255, 0.2)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(0, 0, 0, 0.58)`,"--app-bg-image":Z,"--surface-bg-image":Z,"--card-bg-image":Z,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`none`,"--selected-shadow":`0 0 0 2px var(--accent)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`},light:{"--font-ui":`"Helvetica Neue", Helvetica, Arial, sans-serif`,"--bg-primary":`#ffffff`,"--bg-secondary":`#ffffff`,"--bg-tertiary":`#eeeeee`,"--bg-elevated":`#ffffff`,"--surface-glass":`rgba(255, 255, 255, 0.9)`,"--surface-strong":`rgba(255, 255, 255, 0.98)`,"--accent":`#111111`,"--accent-hover":`#444444`,"--accent-soft":`rgba(17, 17, 17, 0.08)`,"--accent-contrast":`#ffffff`,"--text-primary":`#111111`,"--text-secondary":`#555555`,"--text-muted":`#707070`,"--card-bg":`#ffffff`,"--card-border":`transparent`,"--border":`rgba(17, 17, 17, 0.1)`,"--border-strong":`rgba(17, 17, 17, 0.2)`,"--toolbar-bg":`#ffffff`,"--panel-bg":`rgba(255, 255, 255, 0.98)`,"--input-bg":`transparent`,"--input-border":`rgba(17, 17, 17, 0.12)`,"--hover-bg":`rgba(17, 17, 17, 0.06)`,"--active-bg":`rgba(17, 17, 17, 0.08)`,"--scrollbar-thumb":`rgba(17, 17, 17, 0.12)`,"--shadow":`transparent`,"--shadow-strong":`transparent`,"--focus-ring":`#111111`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`rgba(0, 0, 0, 0.9)`,"--overlay-control":`rgba(255, 255, 255, 0.14)`,"--overlay-control-hover":`rgba(255, 255, 255, 0.28)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(0, 0, 0, 0.48)`,"--app-bg-image":Z,"--surface-bg-image":Z,"--card-bg-image":Z,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`none`,"--selected-shadow":`0 0 0 2px var(--accent)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`}},retroOs:{dark:{"--font-ui":`Tahoma, "MS Sans Serif", system-ui, sans-serif`,"--bg-primary":`#202033`,"--bg-secondary":`#2b2b3f`,"--bg-tertiary":`#3a3a52`,"--bg-elevated":`#33334a`,"--surface-glass":`rgba(43, 43, 63, 0.96)`,"--surface-strong":`rgba(58, 58, 82, 0.98)`,"--accent":`#60a5fa`,"--accent-hover":`#93c5fd`,"--accent-soft":`rgba(96, 165, 250, 0.14)`,"--accent-contrast":`#07172a`,"--text-primary":`#f4f4f5`,"--text-secondary":`#d4d4d8`,"--text-muted":`#a1a1aa`,"--card-bg":`rgba(63, 63, 86, 0.82)`,"--card-border":`rgba(244, 244, 245, 0.22)`,"--border":`rgba(244, 244, 245, 0.18)`,"--border-strong":`rgba(244, 244, 245, 0.34)`,"--toolbar-bg":`rgba(32, 32, 51, 0.98)`,"--panel-bg":`rgba(43, 43, 63, 0.98)`,"--input-bg":`rgba(0, 0, 0, 0.16)`,"--input-border":`rgba(244, 244, 245, 0.28)`,"--hover-bg":`rgba(96, 165, 250, 0.14)`,"--active-bg":`rgba(96, 165, 250, 0.2)`,"--scrollbar-thumb":`rgba(244, 244, 245, 0.24)`,"--shadow":`rgba(0, 0, 0, 0.32)`,"--shadow-strong":`rgba(0, 0, 0, 0.5)`,"--focus-ring":`rgba(96, 165, 250, 0.26)`,"--radius-xs":`0px`,"--radius-sm":`1px`,"--radius-md":`2px`,"--radius-lg":`3px`,"--radius-xl":`3px`,"--radius-round":`2px`,"--hero-glow-1":`rgba(96, 165, 250, 0.18)`,"--hero-glow-2":`rgba(244, 244, 245, 0.08)`,"--overlay-bg":`rgba(0, 0, 0, 0.9)`,"--overlay-control":`rgba(244, 244, 245, 0.12)`,"--overlay-control-hover":`rgba(96, 165, 250, 0.22)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(0, 0, 0, 0.56)`,"--app-bg-image":`linear-gradient(45deg, rgba(255,255,255,.025) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,.025) 25%, transparent 25%)`,"--surface-bg-image":`linear-gradient(rgba(255,255,255,.08), transparent 1px)`,"--card-bg-image":Z,"--bg-size":`18px 18px`,"--surface-bg-size":`100% 3px`,"--border-width":`2px`,"--border-style":`outset`,"--control-border-style":`outset`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`3px 3px 0 var(--shadow)`,"--selected-shadow":`0 0 0 2px var(--accent), inset 2px 2px 0 rgba(255,255,255,.18)`,"--glow":`3px 3px 0 var(--shadow)`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`},light:{"--font-ui":`Tahoma, "MS Sans Serif", system-ui, sans-serif`,"--bg-primary":`#bfc2c7`,"--bg-secondary":`#d9d9d9`,"--bg-tertiary":`#c7c7c7`,"--bg-elevated":`#eeeeee`,"--surface-glass":`rgba(217, 217, 217, 0.98)`,"--surface-strong":`rgba(238, 238, 238, 0.98)`,"--accent":`#2563eb`,"--accent-hover":`#1d4ed8`,"--accent-soft":`rgba(37, 99, 235, 0.12)`,"--accent-contrast":`#ffffff`,"--text-primary":`#111111`,"--text-secondary":`#3f3f46`,"--text-muted":`#71717a`,"--card-bg":`#eeeeee`,"--card-border":`#8a8a8a`,"--border":`#8a8a8a`,"--border-strong":`#3f3f46`,"--toolbar-bg":`#d9d9d9`,"--panel-bg":`#d9d9d9`,"--input-bg":`#ffffff`,"--input-border":`#8a8a8a`,"--hover-bg":`rgba(37, 99, 235, 0.1)`,"--active-bg":`rgba(37, 99, 235, 0.16)`,"--scrollbar-thumb":`rgba(17, 17, 17, 0.3)`,"--shadow":`rgba(17, 17, 17, 0.16)`,"--shadow-strong":`rgba(17, 17, 17, 0.28)`,"--focus-ring":`rgba(37, 99, 235, 0.22)`,"--radius-xs":`0px`,"--radius-sm":`1px`,"--radius-md":`2px`,"--radius-lg":`3px`,"--radius-xl":`3px`,"--radius-round":`2px`,"--hero-glow-1":`rgba(37, 99, 235, 0.12)`,"--hero-glow-2":`rgba(17, 17, 17, 0.06)`,"--overlay-bg":`rgba(0, 0, 0, 0.88)`,"--overlay-control":`rgba(255, 255, 255, 0.14)`,"--overlay-control-hover":`rgba(37, 99, 235, 0.26)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(0, 0, 0, 0.48)`,"--app-bg-image":`linear-gradient(45deg, rgba(255,255,255,.18) 25%, transparent 25%), linear-gradient(-45deg, rgba(0,0,0,.035) 25%, transparent 25%)`,"--surface-bg-image":`linear-gradient(rgba(255,255,255,.24), transparent 1px)`,"--card-bg-image":Z,"--bg-size":`18px 18px`,"--surface-bg-size":`100% 3px`,"--border-width":`2px`,"--border-style":`outset`,"--control-border-style":`outset`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`3px 3px 0 var(--shadow)`,"--selected-shadow":`0 0 0 2px var(--accent), inset 2px 2px 0 rgba(255,255,255,.44)`,"--glow":`3px 3px 0 var(--shadow)`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`}}},bD=e=>yD[e],xD={foreground:`#20211f`,background:`var(--bauhaus-yellow)`,border:`var(--bauhaus-yellow)`,shadow:`none`},SD={foreground:`#ffffff`,background:`var(--bauhaus-blue)`,border:`var(--bauhaus-blue)`,shadow:`none`},CD={app:{quiet:{selected:xD,selectedHover:{...xD,background:`color-mix(in srgb, var(--bauhaus-yellow) 82%, #20211f)`},selectedPress:{...xD,background:`color-mix(in srgb, var(--bauhaus-yellow) 70%, #20211f)`,shadow:`none`}},choice:{selected:SD,selectedHover:{...SD,background:`color-mix(in srgb, var(--bauhaus-blue) 82%, #ffffff)`},selectedPress:{...SD,background:`color-mix(in srgb, var(--bauhaus-blue) 70%, #20211f)`}}},overlay:{rest:{foreground:`var(--text-primary)`,background:`var(--panel-bg)`,border:`var(--border)`,shadow:`none`},hover:{foreground:`var(--text-primary)`,background:`var(--hover-bg)`,border:`var(--border)`,shadow:`none`},press:{foreground:`var(--text-primary)`,background:`var(--active-bg)`,border:`var(--border)`,shadow:`none`},selected:xD,selectedHover:{...xD,background:`color-mix(in srgb, var(--bauhaus-yellow) 82%, #20211f)`},selectedPress:{...xD,background:`color-mix(in srgb, var(--bauhaus-yellow) 70%, #20211f)`}}},wD={overlay:{rest:{background:`color-mix(in srgb, var(--card-bg) 72%, transparent)`},hover:{background:`color-mix(in srgb, var(--card-bg) 90%, transparent)`,border:`var(--border-strong)`},press:{background:`var(--card-bg)`,border:`var(--border-strong)`}}},TD={style:`dashed`,offset:`4px`,width:`2px`,color:`var(--text-primary)`},ED={rest:{foreground:`#111111`,background:`#ffffff`,border:`#111111`,shadow:`2px 3px 0 #000000`},hover:{foreground:`#111111`,background:`#e8e8e8`,border:`#111111`,shadow:`2px 3px 0 #000000`},press:{foreground:`#111111`,background:`#dedede`,border:`#111111`,shadow:`1px 2px 0 #000000`},selected:{foreground:`#ffffff`,background:`#111111`,border:`#111111`,shadow:`2px 3px 0 #000000`},selectedHover:{foreground:`#ffffff`,background:`#333333`,border:`#111111`,shadow:`2px 3px 0 #000000`},selectedPress:{foreground:`#ffffff`,background:`#000000`,border:`#111111`,shadow:`none`},disabled:{foreground:`#555555`,background:`#eeeeee`,border:`#111111`,shadow:`none`},focus:TD},eO={rest:{foreground:`#111111`,background:`#ffffff`,border:`#111111`,shadow:`2px 2px 0 #111111`},hover:{foreground:`#111111`,background:`#e8e8e8`,border:`#111111`,shadow:`2px 2px 0 #111111`},press:{foreground:`#111111`,background:`#dedede`,border:`#111111`,shadow:`1px 1px 0 #111111`},selected:ED.selected,selectedHover:ED.selectedHover,selectedPress:ED.selectedPress},tO={app:{action:{focus:TD},quiet:{focus:TD,rest:{border:`transparent`},hover:{background:`color-mix(in srgb, var(--text-primary) 10%, var(--input-bg))`,border:`var(--text-primary)`},selected:ED.selected,selectedHover:ED.selectedHover,selectedPress:ED.selectedPress},choice:{focus:TD,selected:ED.selected,selectedHover:ED.selectedHover,selectedPress:ED.selectedPress},switch:{focus:TD,hover:{background:`color-mix(in srgb, var(--text-primary) 18%, var(--bg-tertiary))`,border:`var(--text-primary)`}}},viewer:{action:ED,quiet:ED,choice:ED,switch:{...ED,switch:{knob:`#ffffff`,knobChecked:`#ffffff`}}},overlay:eO},nO={color:`var(--focus-ring)`,width:`2px`,offset:`2px`,style:`solid`},rO={radius:`999px`},iO={fontSize:`11px`,fontWeight:`500`},aO={foreground:`var(--text-primary)`,background:`var(--liquid-control)`,border:`transparent`,shadow:`var(--liquid-chip-shadow)`},oO={geometry:rO,focus:nO,rest:{foreground:`var(--text-primary)`,background:`transparent`,border:`transparent`,shadow:`none`},hover:{background:`var(--hover-bg)`,border:`transparent`},press:{background:`var(--active-bg)`,border:`transparent`,shadow:`inset 0 1px 3px #001c4020`},selected:aO,selectedHover:{...aO,background:`color-mix(in srgb, var(--liquid-control) 90%, white)`},selectedPress:{...aO,background:`var(--active-bg)`,shadow:`inset 0 1px 3px #001c4020`}},sO={...oO,typography:iO,rest:{...oO.rest,background:`var(--viewer-bg)`,border:`var(--viewer-border)`},hover:{...oO.hover,background:`var(--viewer-bg-hover)`},press:{...oO.press,foreground:`var(--text-primary)`}},cO=`linear-gradient(180deg, #ffffff1a, transparent 70%)`,lO=`inset 0 1px 1px #ffffff59, 0 2px 6px #00266926`,uO={foreground:`#fff`,background:`#07162b99`,border:`#ffffff52`,shadow:lO,image:cO},dO={...uO,background:`#005bc4`},fO={app:{action:{focus:nO,geometry:rO,rest:{shadow:lO,image:cO},hover:{shadow:`inset 0 1px 1px #ffffff80, 0 3px 9px #00266940`,image:cO},press:{shadow:`inset 0 2px 4px #00194040`}},quiet:oO,choice:{...oO,typography:iO},switch:{focus:nO,switch:{knob:`#fff`,knobChecked:`#fff`},rest:{background:`#7085a459`,shadow:`inset 0 1px 3px #001b3a26`},hover:{background:`#7085a480`},press:{background:`#7085a49c`},selected:{background:`#15834b`,border:`transparent`,image:cO},selectedHover:{background:`#107642`,border:`transparent`,image:cO},selectedPress:{background:`#096236`,border:`transparent`}}},viewer:{action:sO,quiet:sO,choice:{...oO,typography:iO},switch:{focus:nO}},overlay:{rest:uO,hover:{...uO,background:`#07162bc4`},press:{...uO,background:`#07162bd9`,shadow:`none`},selected:dO,selectedHover:{...dO,background:`#004ea8`},selectedPress:{...dO,background:`#003c86`,shadow:`none`}}},pO={foreground:`var(--text-primary)`,background:`transparent`,border:`transparent`,shadow:`none`},mO={foreground:`var(--text-primary)`,background:`transparent`,border:`transparent`,shadow:`inset 0 -2px 0 var(--text-primary)`},hO={rest:pO,hover:{...pO,background:`var(--hover-bg)`},press:{...pO,background:`var(--active-bg)`},selected:mO,selectedHover:{...mO,background:`var(--hover-bg)`},selectedPress:{...mO,background:`var(--active-bg)`}},gO={rest:{foreground:`#ffffff`,background:`transparent`,border:`transparent`,shadow:`none`},hover:{foreground:`#ffffff`,background:`#ffffff18`,border:`transparent`,shadow:`none`},press:{foreground:`#ffffff`,background:`#ffffff28`,border:`transparent`,shadow:`none`},selected:{foreground:`#ffffff`,background:`transparent`,border:`transparent`,shadow:`inset 0 -2px 0 #ffffff`},selectedHover:{foreground:`#ffffff`,background:`#ffffff18`,border:`transparent`,shadow:`inset 0 -2px 0 #ffffff`},selectedPress:{foreground:`#ffffff`,background:`#ffffff28`,border:`transparent`,shadow:`inset 0 -2px 0 #ffffff`}},_O={rest:{foreground:`var(--text-primary)`,background:`transparent`,border:`transparent`,shadow:`none`},hover:{foreground:`var(--text-primary)`,background:`var(--hover-bg)`,border:`transparent`,shadow:`none`},press:{foreground:`var(--text-primary)`,background:`var(--active-bg)`,border:`transparent`,shadow:`none`},selected:{foreground:`#ffffff`,background:`#111111`,border:`#111111`,shadow:`none`},selectedHover:{foreground:`#ffffff`,background:`#333333`,border:`#111111`,shadow:`none`},selectedPress:{foreground:`#ffffff`,background:`#000000`,border:`#111111`,shadow:`none`}},vO={app:{action:{typography:{fontWeight:`500`}},quiet:{...hO,typography:{fontWeight:`400`}},choice:{...hO,typography:{fontWeight:`400`}}},viewer:{action:gO,quiet:gO,choice:gO},overlay:_O},yO={foreground:`#131019`,background:`#c6bfd8`,border:`#e4e0e9`,shadow:`none`},bO={selected:yO,selectedHover:{...yO,background:`#d8d3e4`},selectedPress:{...yO,background:`#b0a8c4`}},xO={app:{quiet:bO,choice:bO},viewer:{action:bO,quiet:bO,choice:{...bO,selected:{...yO,border:`#c6bfd8`}}},overlay:{rest:{foreground:`#ded7e8`,background:`#101017db`,border:`#82758d`,shadow:`none`},hover:{foreground:`#ded7e8`,background:`#1a1a24`,border:`#82758d`,shadow:`none`},press:{foreground:`#ded7e8`,background:`#0c0c12`,border:`#82758d`,shadow:`none`},...bO}},SO={foreground:`var(--text-primary)`,background:`color-mix(in srgb, var(--paper-blush) 24%, transparent)`,border:`var(--paper-blush)`,shadow:`none`},CO={selected:SO,selectedHover:{...SO,background:`color-mix(in srgb, var(--paper-blush) 32%, transparent)`},selectedPress:{...SO,background:`color-mix(in srgb, var(--paper-blush) 40%, transparent)`}},wO={foreground:`#17232d`,background:`var(--paper-blush)`,border:`var(--paper-blush)`,shadow:`none`},TO={rest:{foreground:`#17232d`,background:`#f7f7f2`,border:`transparent`,shadow:`none`},hover:{foreground:`#17232d`,background:`#ecece6`,border:`transparent`,shadow:`none`},press:{foreground:`#17232d`,background:`#e0e0da`,border:`transparent`,shadow:`none`},selected:wO,selectedHover:{...wO,background:`color-mix(in srgb, var(--paper-blush) 78%, #17232d)`},selectedPress:{...wO,background:`color-mix(in srgb, var(--paper-blush) 64%, #17232d)`}},EO={...TO,geometry:{radius:`50%`}},ek={app:{quiet:CO,choice:CO},viewer:{action:EO,quiet:EO,choice:TO},overlay:{rest:{foreground:`var(--text-primary)`,background:`var(--panel-bg)`,border:`var(--border)`,shadow:`none`},hover:{foreground:`var(--text-primary)`,background:`var(--hover-bg)`,border:`var(--border)`,shadow:`none`},press:{foreground:`var(--text-primary)`,background:`var(--active-bg)`,border:`var(--border)`,shadow:`none`},...CO}},tk={rest:{foreground:`#f4ebd8`,background:`#272823`,border:`transparent`,shadow:`none`},hover:{foreground:`#f4ebd8`,background:`#f4ebd81c`,border:`#f4ebd84d`,shadow:`none`},press:{foreground:`#f4ebd8`,background:`#f4ebd828`,border:`#f4ebd84d`,shadow:`none`},selected:{foreground:`#272823`,background:`#fff8e9`,border:`#fff8e9`,shadow:`none`},selectedHover:{foreground:`#272823`,background:`#fff3d6`,border:`#fff3d6`,shadow:`none`},selectedPress:{foreground:`#272823`,background:`#f0e2c4`,border:`#f0e2c4`,shadow:`none`}},nk={foreground:`#fffaf2`,background:`var(--polaroid-coral)`,border:`var(--polaroid-coral)`,shadow:`none`},rk={foreground:`#fffaf2`,background:`var(--polaroid-blue)`,border:`var(--polaroid-blue)`,shadow:`none`},ik={foreground:`#ffffff`,background:`color-mix(in srgb, var(--polaroid-coral) 86%, #31261c)`,border:`color-mix(in srgb, var(--polaroid-coral) 86%, #31261c)`,shadow:`none`},ak={foreground:`#ffffff`,background:`color-mix(in srgb, var(--polaroid-coral) 74%, #31261c)`,border:`color-mix(in srgb, var(--polaroid-coral) 74%, #31261c)`,shadow:`none`},ok={app:{action:{hover:ik,press:ak,selectedHover:ik,selectedPress:ak},quiet:{selected:rk,selectedHover:{...rk,background:`color-mix(in srgb, var(--polaroid-blue) 82%, #fffaf2)`},selectedPress:{...rk,background:`color-mix(in srgb, var(--polaroid-blue) 70%, #31261c)`}},choice:{selected:rk,selectedHover:{...rk,background:`color-mix(in srgb, var(--polaroid-blue) 82%, #fffaf2)`},selectedPress:{...rk,background:`color-mix(in srgb, var(--polaroid-blue) 70%, #31261c)`}},switch:{rest:{border:`var(--border-strong)`},selected:rk,selectedHover:{...rk,background:`color-mix(in srgb, var(--polaroid-blue) 82%, #fffaf2)`},selectedPress:{...rk,background:`color-mix(in srgb, var(--polaroid-blue) 70%, #31261c)`},switch:{knob:`#fffaf2`,knobChecked:`#fffaf2`}}},viewer:{action:tk,quiet:tk,choice:tk},overlay:{rest:{foreground:`#31261c`,background:`#fffaf2`,border:`rgba(49, 38, 28, 0.18)`,shadow:`0 1px 3px rgba(49, 38, 28, 0.24)`},hover:{foreground:`#31261c`,background:`#f6ecdc`,border:`var(--polaroid-coral)`,shadow:`0 1px 3px rgba(49, 38, 28, 0.24)`},press:{foreground:`#31261c`,background:`#ecdfca`,border:`var(--polaroid-coral)`,shadow:`none`},selected:nk,selectedHover:{...nk,background:`color-mix(in srgb, var(--polaroid-coral) 82%, #fffaf2)`},selectedPress:{...nk,background:`color-mix(in srgb, var(--polaroid-coral) 70%, #31261c)`}}},Q=(e,t,n,r,i=`none`)=>({foreground:e,background:t,border:n,shadow:r,image:i}),sk=e=>({color:e[`--focus-ring`],width:`2px`,offset:`3px`,style:`solid`}),ck=(e,t,n,r)=>({radius:e[`--radius-sm`],borderWidth:e[`--border-width`],borderStyle:e[`--control-border-style`],paddingInline:t,paddingBlock:n,minHeight:r,gap:`6px`,iconSize:`16px`}),lk=(e,t,n)=>({fontFamily:e[`--font-ui`],fontSize:t,fontWeight:n,letterSpacing:`normal`,textTransform:e[`--control-transform`]}),uk=()=>({duration:`150ms`,easing:`ease`}),dk=e=>Q(e[`--text-muted`],e[`--input-bg`],e[`--border`],`none`),fk=e=>({rest:Q(e[`--accent-contrast`],e[`--accent`],e[`--accent`],e[`--glow`]),hover:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent-hover`],e[`--card-hover-shadow`]),press:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent-hover`],`none`),selected:Q(e[`--accent-contrast`],e[`--accent`],e[`--accent`],e[`--glow`]),selectedHover:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent-hover`],e[`--glow`]),selectedPress:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent`],`none`),disabled:dk(e),focus:sk(e),geometry:ck(e,`13px`,`7px`,`32px`),typography:lk(e,`13px`,`600`),motion:uk()}),pk=e=>({rest:Q(e[`--text-primary`],e[`--input-bg`],e[`--input-border`],`none`),hover:Q(e[`--text-primary`],e[`--hover-bg`],e[`--text-muted`],`none`),press:Q(e[`--text-primary`],e[`--active-bg`],e[`--accent`],`none`),selected:Q(e[`--accent-contrast`],e[`--accent`],e[`--accent`],e[`--glow`]),selectedHover:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent-hover`],e[`--glow`]),selectedPress:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent`],`none`),disabled:dk(e),focus:sk(e),geometry:ck(e,`12px`,`6px`,`32px`),typography:lk(e,`13px`,`600`),motion:uk()}),mk=e=>({rest:Q(e[`--text-primary`],e[`--bg-secondary`],e[`--border`],`none`),hover:Q(e[`--text-primary`],e[`--hover-bg`],e[`--accent`],`none`),press:Q(e[`--text-primary`],e[`--active-bg`],e[`--accent`],`none`),selected:Q(e[`--accent-contrast`],e[`--accent`],e[`--accent`],e[`--glow`]),selectedHover:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent-hover`],e[`--glow`]),selectedPress:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent-hover`],`none`),disabled:dk(e),focus:sk(e),geometry:ck(e,`12px`,`6px`,`32px`),typography:lk(e,`13px`,`600`),motion:uk()}),hk=e=>({rest:Q(e[`--text-primary`],e[`--bg-tertiary`],e[`--border`],`none`),hover:Q(e[`--text-primary`],e[`--hover-bg`],e[`--border-strong`],`none`),press:Q(e[`--text-primary`],e[`--active-bg`],e[`--border-strong`],`none`),selected:Q(e[`--accent-contrast`],e[`--accent`],e[`--accent`],`none`),selectedHover:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent-hover`],`none`),selectedPress:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent`],`none`),disabled:dk(e),focus:sk(e),geometry:{...ck(e,`0px`,`0px`,`22px`),radius:e[`--radius-round`]},typography:lk(e,`13px`,`500`),motion:{duration:`200ms`,easing:`ease`},switch:{knob:e[`--text-primary`],knobChecked:e[`--accent-contrast`],width:`40px`,height:`22px`,knobSize:`18px`}}),gk=e=>({rest:Q(`var(--viewer-fg)`,`var(--viewer-bg)`,`var(--viewer-border)`,e[`--glow`]),hover:Q(`var(--viewer-fg)`,`var(--viewer-bg-hover)`,`var(--viewer-border)`,e[`--glow`]),press:Q(`var(--viewer-fg)`,`var(--viewer-bg-hover)`,`var(--viewer-border)`,`none`),selected:Q(e[`--accent-contrast`],e[`--accent`],e[`--accent`],e[`--glow`]),selectedHover:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent-hover`],e[`--glow`]),selectedPress:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent`],`none`),disabled:Q(`color-mix(in srgb, var(--viewer-fg) 45%, transparent)`,`var(--viewer-bg)`,`var(--viewer-border)`,`none`),focus:{...sk(e),color:`var(--viewer-fg)`,offset:`2px`},geometry:{...ck(e,`10px`,`4px`,`36px`),radius:e[`--radius-round`]},typography:lk(e,`12px`,`600`),motion:uk()}),_k=e=>({...gk(e),geometry:{...ck(e,`0px`,`0px`,`22px`),radius:e[`--radius-round`]},switch:{knob:`var(--viewer-fg)`,knobChecked:e[`--accent-contrast`],width:`40px`,height:`22px`,knobSize:`18px`}}),vk=e=>({rest:Q(e[`--text-primary`],e[`--overlay-control`],e[`--border`],`none`),hover:Q(e[`--text-primary`],e[`--overlay-control-hover`],e[`--border-strong`],`none`),press:Q(e[`--text-primary`],e[`--overlay-control-hover`],e[`--border-strong`],`none`),selected:Q(e[`--accent-contrast`],e[`--accent`],e[`--accent`],e[`--glow`]),selectedHover:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent-hover`],e[`--glow`]),selectedPress:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent`],`none`)}),yk=(e,t)=>{if(t===`viewer`){let t=gk(e);return{action:t,quiet:t,choice:t,switch:_k(e)}}return{action:fk(e),quiet:pk(e),choice:mk(e),switch:hk(e)}},bk=e=>typeof e==`object`&&!!e&&!Array.isArray(e),xk=(e,t)=>{let n={...e};for(let[e,r]of Object.entries(t)){if(r===void 0)continue;let t=n[e];n[e]=bk(t)&&bk(r)?xk(t,r):r}return n},Sk=(e,t)=>!t||!bk(e)||!bk(t)?e:xk(e,t),Ck=(e,t)=>Sk({app:yk(e,`app`),viewer:yk(e,`viewer`),overlay:vk(e)},t),wk=[`foreground`,`background`,`border`,`shadow`],Tk=[`rest`,`hover`,`press`,`selected`,`selectedHover`,`selectedPress`],Ek=(e,t)=>wk.every(n=>e[n]===t[n]),eA=(e,t)=>{for(let n of wk)if(!e[n])throw Error(`${t}.${n} is required`)},tA=(e,t,n)=>{if(Ek(e,t))throw Error(`${n} must change at least one paint property`)},nA=(e,t)=>{for(let n of[`app`,`viewer`])for(let r of[`action`,`quiet`,`choice`,`switch`]){let i=e[n][r],a=`${t}/${n}/${r}`;for(let e of[`rest`,`hover`,`press`,`selected`,`selectedHover`,`selectedPress`,`disabled`])eA(i[e],`${a}/${e}`);if(tA(i.rest,i.hover,`${a} rest vs hover`),tA(i.selected,i.selectedHover,`${a} selected vs selected-hover`),tA(i.rest,i.press,`${a} rest vs press`),tA(i.selected,i.selectedPress,`${a} selected vs selected-press`),!i.focus.color||!i.focus.width||!i.focus.offset)throw Error(`${a}/focus is incomplete`);if(r===`switch`){let t=e[n].switch.switch;if(!t.knob||!t.knobChecked||!t.width||!t.height||!t.knobSize)throw Error(`${a}/switch extras are incomplete`)}}for(let n of Tk)eA(e.overlay[n],`${t}/overlay/${n}`);tA(e.overlay.rest,e.overlay.hover,`${t}/overlay rest vs hover`),tA(e.overlay.selected,e.overlay.selectedHover,`${t}/overlay selected vs selected-hover`)},rA=e=>e===`selectedHover`?`selected-hover`:e===`selectedPress`?`selected-press`:e,iA=[`app`,`viewer`,`overlay`],aA=(e,t=iA)=>{let n={},r=(e,t)=>{n[e]=t},i=t.includes(`app`),a=t.includes(`viewer`),o=t.includes(`overlay`);for(let t of[`app`,`viewer`])if((t!==`app`||i)&&(t!==`viewer`||a))for(let n of[`action`,`quiet`,`choice`,`switch`]){let i=e[t][n],a=`--ui-${t}-${n}`;for(let e of[`rest`,`hover`,`press`,`selected`,`selectedHover`,`selectedPress`,`disabled`]){let t=rA(e);r(`${a}-${t}-fg`,i[e].foreground),r(`${a}-${t}-bg`,i[e].background),r(`${a}-${t}-border`,i[e].border),r(`${a}-${t}-shadow`,i[e].shadow),r(`${a}-${t}-image`,i[e].image??`none`)}if(r(`${a}-focus-color`,i.focus.color),r(`${a}-focus-width`,i.focus.width),r(`${a}-focus-offset`,i.focus.offset),r(`${a}-focus-style`,i.focus.style),r(`${a}-radius`,i.geometry.radius),r(`${a}-border-width`,i.geometry.borderWidth),r(`${a}-border-style`,i.geometry.borderStyle),r(`${a}-pad-x`,i.geometry.paddingInline),r(`${a}-pad-y`,i.geometry.paddingBlock),r(`${a}-min-height`,i.geometry.minHeight),r(`${a}-gap`,i.geometry.gap),r(`${a}-icon-size`,i.geometry.iconSize),r(`${a}-font-family`,i.typography.fontFamily),r(`${a}-font-size`,i.typography.fontSize),r(`${a}-font-weight`,i.typography.fontWeight),r(`${a}-letter-spacing`,i.typography.letterSpacing),r(`${a}-text-transform`,i.typography.textTransform),r(`${a}-duration`,i.motion.duration),r(`${a}-easing`,i.motion.easing),n===`switch`){let n=e[t].switch.switch;r(`${a}-knob`,n.knob),r(`${a}-knob-checked`,n.knobChecked),r(`${a}-width`,n.width),r(`${a}-height`,n.height),r(`${a}-knob-size`,n.knobSize)}}if(!o)return n;for(let t of Tk){let n=rA(t);r(`--ui-overlay-${n}-fg`,e.overlay[t].foreground),r(`--ui-overlay-${n}-bg`,e.overlay[t].background),r(`--ui-overlay-${n}-border`,e.overlay[t].border),r(`--ui-overlay-${n}-shadow`,e.overlay[t].shadow),r(`--ui-overlay-${n}-image`,e.overlay[t].image??`none`)}return n},oA={foreground:`var(--retro-ink, var(--text-primary))`,background:`var(--retro-face, var(--input-bg))`,border:`var(--retro-edge, var(--border))`,shadow:`var(--retro-raised)`},sA={...oA,background:`color-mix(in srgb, var(--retro-face, var(--input-bg)) 78%, #ffffff)`,shadow:`var(--retro-raised)`},cA={...oA,shadow:`var(--retro-inset)`},lA={foreground:`#ffffff`,background:`#234e7a`,border:`#234e7a`,shadow:`var(--retro-inset)`},uA={rest:oA,hover:sA,press:cA,selected:lA,selectedHover:{...lA,background:`#1b3d61`,border:`#1b3d61`},selectedPress:{...lA,background:`#163250`,border:`#163250`,shadow:`var(--retro-inset)`},geometry:{radius:`0px`,borderWidth:`1px`,borderStyle:`solid`}},dA={foreground:`#ffffff`,background:`#008080`,border:`transparent`,shadow:`none`},fA={rest:dA,hover:{...dA,background:`#00aaaa`},press:{foreground:`#000080`,background:`#00aaaa`,border:`transparent`,shadow:`none`},selected:{foreground:`#ffffff`,background:`#000099`,border:`transparent`,shadow:`none`},selectedHover:{foreground:`#ffffff`,background:`#0000aa`,border:`transparent`,shadow:`none`},selectedPress:{foreground:`#000080`,background:`#00aaaa`,border:`transparent`,shadow:`none`},geometry:{radius:`0px`,borderWidth:`1px`,borderStyle:`solid`}},pA={rest:dA,hover:{...dA,background:`#00aaaa`},press:{foreground:`#000080`,background:`#00aaaa`,border:`transparent`,shadow:`none`},selected:{foreground:`#ffff55`,background:`#000099`,border:`transparent`,shadow:`none`},selectedHover:{foreground:`#ffff55`,background:`#0000aa`,border:`transparent`,shadow:`none`},selectedPress:{foreground:`#000080`,background:`#00aaaa`,border:`transparent`,shadow:`none`}},mA={rest:oA,hover:sA,press:cA,selected:lA,selectedHover:{...lA,background:`#1b3d61`,border:`#1b3d61`},selectedPress:{...lA,background:`#163250`,border:`#163250`}},hA=e=>e===`dark`?{app:{action:fA,quiet:fA,choice:fA},viewer:{action:fA,quiet:fA,choice:fA},overlay:pA}:{app:{action:uA,quiet:uA,choice:uA},viewer:{action:uA,quiet:uA,choice:uA},overlay:mA},gA={letterSpacing:`0.04em`},_A={app:{action:{typography:gA},quiet:{typography:gA},choice:{typography:gA},switch:{typography:gA}},viewer:{action:{typography:gA},quiet:{typography:gA},choice:{typography:gA},switch:{typography:gA}}},vA=[`blueprint`,`terminal`,`paper`,`polaroid`,`obsidian`,`bauhaus`,`glass`,`minimal`,`retroOs`,`cartoon`],yA=[{value:`cartoon`,label:`Cartoon`,description:`Comic lettering, bold ink and halftone paper`,swatches:[`#111111`,`#ffffff`,`#bdbdbd`]},{value:`blueprint`,label:`Blueprint`,description:`Architectural sheets, cobalt ink, measured details`,swatches:[`#234fa0`,`#dbe7fa`,`#f4f3ec`]},{value:`terminal`,label:`Terminal`,description:`Monospace TUI, scanlines, hard edges`,swatches:[`#7cff6b`,`#0b120b`,`#f4f6ef`]},{value:`paper`,label:`Paper`,description:`Warm whites, clean lines, blue and blush details`,swatches:[`#526f86`,`#e8b4bc`,`#f7f7f2`]},{value:`polaroid`,label:`Polaroid`,description:`Photo prints, desk shadows, tape labels`,swatches:[`#d94f45`,`#f6ead2`,`#5f7ea3`]},{value:`obsidian`,label:`Obsidian`,description:`Volcanic glass, Gothic arches and silver light`,swatches:[`#0b0c10`,`#51435f`,`#c6bfd8`]},{value:`bauhaus`,label:`Bauhaus`,description:`Primary blocks, bold flat geometry`,swatches:[`#c63c2b`,`#e8bb35`,`#254bbc`]},{value:`glass`,label:`Glass`,description:`Frosted lenses, flowing blue and violet light`,swatches:[`#93deef`,`#a698ed`,`#16254a`]},{value:`minimal`,label:`Minimal`,description:`A photographic index. Space, type, and nothing extra.`,swatches:[`#111111`,`#777777`,`#f7f7f7`]},{value:`retroOs`,label:`Retro OS`,description:`Beveled windows, segmented controls`,swatches:[`#2563eb`,`#c7c7c7`,`#3f3f46`]}],bA={cartoon:tO,blueprint:wD,terminal:_A,paper:ek,polaroid:ok,obsidian:xO,bauhaus:CD,glass:fO,minimal:vO,retroOs:hA},xA=(e,t)=>typeof e==`function`?e(t):e,SA=(e,t)=>{let n=Ck(bD(e)[t],xA(bA[e],t));return nA(n,`${e}/${t}`),n},CA=(e,t)=>({...bD(e)[t],...aA(SA(e,t))});for(let e of vA)SA(e,`light`),SA(e,`dark`);var wA=Object.fromEntries(uf.map(e=>[e,``])),TA=e=>typeof e==`function`?e():e??y1(),EA=e=>typeof e==`function`?e():e??S1(),ej=/Chrome\/|Chromium\//.test(navigator.userAgent),tj=`
  --sidebar-width: 240px;
  --folder-toggle-size: 32px;
  --folder-toggle-inset: 8px;
  --folder-header-rail-height: 40px;
  --header-inline-pad: 18px;
  --chrome-end-inset: 0px;
  --app-panel-inset: 0px;
  --panel-end-gap: 0px;
  --overlay-control-size: 28px;

  &[data-theme-pack='glass'] {
    --overlay-control-size: 30px;
    --overlay-control-radius: 50%;
    --overlay-slot-filter: blur(8px) saturate(1.2);
    --overlay-control-backdrop: var(--overlay-slot-filter);
  }
  &[data-theme-pack='glass']:where([data-glass-refraction='true']) {
    --overlay-slot-filter: blur(3px) saturate(1.15) url(#glass-circleSmall);
  }
  &[data-theme-pack='bauhaus'] {
    --overlay-control-size: 28px;
  }
  &[data-theme-pack='obsidian'] {
    --overlay-control-size: 28px;
    --overlay-control-radius: 2px;
  }
  &[data-theme-pack='cartoon'],
  &[data-theme-pack='retroOs'],
  &[data-theme-pack='minimal'] {
    --overlay-control-radius: 0;
  }
  &[data-theme-pack='paper'] {
    --overlay-control-radius: 50%;
  }
  @media (prefers-contrast: more), (forced-colors: active) {
    &[data-theme-pack='glass'] {
      --overlay-slot-filter: none;
      [data-ui-slot='overlay'] {
        background: Canvas;
        color: CanvasText;
        border-color: CanvasText;
      }
    }
  }
  @media (prefers-reduced-transparency: reduce) {
    &[data-theme-pack='glass'] {
      --overlay-slot-filter: none;
      [data-ui-slot='overlay'] {
        background: #2f2f2f;
      }
    }
  }

  &, *, *::before, *::after {
    box-sizing: border-box;
  }

  :where(h1, h2, h3, h4, h5, h6, p, ul, ol, figure) {
    margin: 0;
  }

  :where(button:not([data-ui])) {
    cursor: pointer;
    font-family: inherit;
    font-size: inherit;
  }

  
  &[data-theme-pack='bauhaus'] {
    --bauhaus-blue: #254bbc;
    --bauhaus-yellow: #e8bb35;
    --bauhaus-red: #c63c2b;
    input:focus-visible {
      outline: 2px solid var(--text-primary);
      outline-offset: 3px;
    }
    --header-inline-pad: 28px;
    #gallery-toolbar {
      min-height: 76px;
      padding: 16px var(--header-inline-pad);
      gap: 16px;
      overflow: visible;
      border-bottom: 2px solid var(--text-primary);
      box-shadow: none;
      border-image: linear-gradient(90deg, var(--bauhaus-red) 0 17%, var(--bauhaus-yellow) 17% 34%, var(--bauhaus-blue) 34% 51%, var(--text-primary) 51%) 1;
      border-bottom-width: 3px;
    }
    #gallery-brand {
      font-size: 25px;
      font-weight: 900;
      letter-spacing: -1.2px;
      gap: 11px;
    }
    #gallery-brand > span:first-child {
      width: 25px;
      height: 25px;
      border-radius: 50%;
      position: relative;
      background: conic-gradient(var(--bauhaus-red) 0 75%, var(--text-primary) 75%);
      box-shadow: none;
      transition: transform 350ms cubic-bezier(.2,.8,.2,1);
    }
    #gallery-brand > span:first-child::after {
      content: '';
      position: absolute;
      width: 7px; height: 7px;
      border-radius: 50%;
      background: var(--bg-primary);
    }
    #gallery-brand:hover > span:first-child { transform: rotate(90deg); }
    #gallery-brand svg { display: none; }
    #gallery-toolbar [data-ui='button'] {
      min-height: 36px;
      font-size: 11px;
      letter-spacing: 0.08em;
      font-weight: 700;
    }
    #gallery-toolbar [data-ui='button']:has(svg) { font-size: 17px; min-width: 36px; }
    #gallery-toolbar input {
      min-height: 36px;
      background: transparent;
      border-color: var(--border);
    }
    main { padding: 24px 28px; background: var(--bg-primary); }
    #gallery-empty {
      max-width: 1400px;
      margin: auto;
      min-height: 540px;
      padding: clamp(20px, 4vw, 64px);
    }
    #gallery-empty::before, #gallery-empty::after { display: none; }
    #gallery-empty [role='region'] {
      width: 100%;
      min-height: 460px;
      padding: 32px 52% 40px 0;
      border: none;
      border-top: 2px solid var(--text-primary);
      border-bottom: 1px solid var(--text-primary);
      background: none;
      box-shadow: none;
      overflow: visible;
      justify-items: start;
      align-content: center;
      gap: 24px;
    }
    #gallery-empty [role='region']::before { display: none; }
    #empty-gallery-mark { display: none; }
    #empty-gallery-title {
      font-size: clamp(44px, 5.2vw, 76px);
      line-height: 0.98;
      font-weight: 900;
      letter-spacing: -0.065em;
      text-align: left;
      text-wrap: initial;
      max-width: 540px;
    }
    #empty-gallery-description {
      max-width: 340px;
      font-size: 15px;
      line-height: 1.65;
      text-align: left;
    }
    #empty-gallery-browser-support { text-align: left; }
    #gallery-empty button {
      display: inline-flex;
      align-items: center;
      justify-content: space-between;
      gap: 44px;
      min-height: 50px;
      margin-top: 8px;
      padding: 15px 20px;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }
    #gallery-empty button::after { content: '↗'; font-size: 22px; line-height: 16px; }
    [data-gap]:not([data-gap='none']) {
      display: flex;
      flex-direction: column;
      aspect-ratio: auto;
      border-color: var(--border);
    }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative;
      inset: auto;
      aspect-ratio: 1;
      flex-shrink: 0;
    }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: relative;
      padding: 10px 12px 10px 12px;
      padding-right: 36px;
      background: var(--card-bg);
      border-top: 1px solid var(--border);
      transition: background 160ms, color 160ms;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div {
      color: var(--text-secondary);
      font-size: 11px;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div:first-child {
      color: var(--text-primary);
      font-weight: 700;
    }
    [data-gap]:not([data-gap='none']) [data-caption]::after {
      content: '';
      position: absolute; right: 12px; top: 12px;
      width: 10px; height: 10px;
      background: var(--print-color);
      clip-path: var(--print-shape);
      transition: transform 200ms;
    }
    [data-gap]:not([data-gap='none']):hover [data-caption],
    [data-gap]:not([data-gap='none']):focus-within [data-caption] {
      background: var(--text-primary);
    }
    [data-gap]:not([data-gap='none']):is(:hover, :focus-within) [data-caption] > div {
      color: var(--bg-primary);
    }
    [data-gap]:not([data-gap='none']):hover [data-caption]::after { transform: rotate(90deg) scale(1.25); }
    aside[role='dialog'][data-open='true'] {
      border-left: 2px solid var(--text-primary);
      box-shadow: -16px 0 48px rgba(0, 0, 0, 0.12);
    }
    aside[role='dialog'] h2 { font-size: 30px; font-weight: 900; letter-spacing: -0.05em; }
    aside[role='dialog'] h3 {
      border-top: 1px solid var(--border);
      padding-top: 16px;
      letter-spacing: 0.12em;
    }
    [role='treeitem'][aria-selected='true'] { box-shadow: inset 3px 0 var(--accent); }
    @media (prefers-reduced-motion: reduce) {
      #gallery-brand > span:first-child, [data-caption],
      [data-caption]::after { transition: none !important; }
      #gallery-brand:hover > span:first-child,
      [data-gap]:hover [data-caption]::after { transform: none !important; }
    }
    @media (max-width: 1000px) {
      --header-inline-pad: 18px;
      #gallery-toolbar { flex-wrap: wrap; gap: 10px; padding: 12px var(--header-inline-pad); }
      #gallery-empty { padding: 24px 12px; }
    }
    @media (max-width: 600px) {
      #gallery-toolbar { gap: 8px; }
      #gallery-toolbar > div:has(input) { order: 2; flex: 1 0 100%; }
      #gallery-toolbar > div:has(input) > div { width: 100%; }
      #gallery-toolbar input { width: 100%; }
      #gallery-toolbar > div:empty { display: none; }
      #gallery-toolbar > div:first-child { flex: 1; }
      #gallery-brand { font-size: 22px; }
      main { padding: 16px; }
      #gallery-empty { min-height: 0; height: auto; padding: 12px 0; }
      #gallery-empty [role='region'] { padding: 24px 0; gap: 20px; min-height: 0; }
      #empty-gallery-title { font-size: clamp(46px, 12vw, 68px); max-width: 380px; }
      #empty-gallery-description { max-width: 360px; }
    }
  }

  
  &[data-theme-pack='cartoon'] {
    font-weight: 400;
    letter-spacing: .035em;
    padding: 6px;
    gap: 12px;

    input, h2, #gallery-brand { font-weight: 400; }
    input, select, textarea { font-family: var(--font-ui); }
    input:focus-visible, [tabindex='0']:focus-visible {
      outline: 2px dashed var(--text-primary);
      outline-offset: 4px;
    }
    svg { stroke-width: 2.4; flex-shrink: 0; }

    #gallery-toolbar {
      min-height: 70px;
      padding: 8px 20px;
      border: 3px solid var(--text-primary);
      border-radius: 44px 40px 42px 38px;
      box-shadow: 0 3px 0 #000;
      gap: 10px;
    }
    #gallery-brand { font-size: 32px; letter-spacing: 0; gap: 10px; }
    #gallery-brand > span:first-child {
      background: none;
      color: var(--text-primary);
      box-shadow: none;
      border-radius: 0;
      width: 28px;
      height: 30px;
    }
    #gallery-brand svg { width: 25px; height: 25px; }
    #gallery-toolbar [data-ui='button'], #gallery-pathbar [data-ui='button'] {
      font-size: 17px;
      letter-spacing: .025em;
      padding: 6px 9px;
    }
    #gallery-toolbar [role='group'] {
      border: 3px solid var(--text-primary);
      border-radius: 30px;
      padding: 2px;
      gap: 2px;
      box-shadow: 2px 3px 0 var(--text-primary);
    }
    #gallery-toolbar [role='group'] [data-ui='button'] {
      border-radius: 50%;
      width: 34px;
      height: 34px;
      padding: 6px;
    }
    #gallery-toolbar > div:last-child [data-ui='button'] { width: 36px; height: 36px; font-size: 22px; }
    #gallery-pathbar nav { font-size: 21px; }
    #gallery-pathbar nav span { font-size: inherit; font-weight: 400; }
    #gallery-pathbar [data-ui='button'] { font-size: 16px; padding: 4px 8px; border-radius: 22px; }
    #gallery-toolbar input {
      width: 210px;
      font-family: Arial, sans-serif;
      font-size: 14px;
      border-radius: 28px;
      padding-top: 9px;
      padding-bottom: 9px;
      box-shadow: 2px 3px 0 var(--text-primary);
    }
    --folder-header-rail-height: 56px;
    --folder-toggle-inset: 26px;
    #gallery-workspace { gap: 14px; padding: 0 4px 8px; }
    #gallery-workspace > div:last-child {
      position: relative;
      isolation: isolate;
      background: var(--bg-secondary);
      border-radius: 24px 20px 28px 18px;
      border: 3px solid var(--text-primary);
    }
    /* Dot screen fades toward the content; photographs stay untouched. */
    #gallery-workspace > div:last-child::before,
    #gallery-folder-sidebar::before {
      content: '';
      position: absolute;
      inset: 0;
      z-index: -1;
      pointer-events: none;
      border-radius: inherit;
      background: radial-gradient(circle, var(--text-primary) 1px, transparent 1.3px) 0 0 / 5px 5px;
      mask-image: linear-gradient(145deg, transparent 45%, #000 100%);
    }
    #gallery-pathbar {
      min-height: 50px;
      padding: 4px 12px;
      background: transparent;
      border: 0;
      gap: 6px;
      font-size: 21px;
    }
    main { background: transparent; padding: 4px 10px 18px; }
    #gallery-folder-sidebar {
      position: relative;
      isolation: isolate;
      border: 3px solid var(--text-primary);
      border-radius: 26px 22px 28px 24px;
      box-shadow: inset 0 0 0 3px var(--bg-secondary), inset 0 0 0 5px var(--text-primary);
      padding: 14px 10px;
    }
    #gallery-folder-sidebar::before {
      inset: 7px;
      background-size: 4px 4px;
      mask-image: linear-gradient(165deg, transparent 20%, #000 95%);
    }
    #gallery-folder-sidebar [role='treeitem'] {
      font-size: 18px;
      font-weight: 400;
      min-height: 42px;
      border: 2px solid transparent;
      background: var(--panel-bg);
    }
    #gallery-folder-sidebar [aria-selected='true'] {
      border-color: var(--text-primary);
      border-radius: 24px 20px 22px 18px;
      box-shadow: 2px 4px 0 var(--text-primary);
      color: var(--text-primary);
      background: var(--panel-bg);
    }
    [data-gap]:not([data-gap='none']) {
      border-radius: 17px 19px 16px 20px;
      box-shadow: 2px 5px 0 var(--text-primary);
    }
    [data-gap]:not([data-gap='none']):hover {
      box-shadow: var(--card-hover-shadow);
    }
    [data-gap][data-selected='true'] { box-shadow: var(--selected-shadow); }
    [data-caption] { background: transparent; padding: 10px 8px; }
    [data-caption] > div {
      color: #111;
      font-size: 19px;
      font-weight: 400;
      letter-spacing: .025em;
      -webkit-text-stroke: 4px white;
      paint-order: stroke fill;
      text-shadow: 0 2px 0 white;
      line-height: 1.3;
    }
    [data-caption] > div + div { font-size: 15px; color: #111; }
    --panel-end-gap: 6px;
    aside[role='dialog'] {
      top: 6px;
      right: 6px;
      bottom: 6px;
      height: auto;
      border-left: 4px solid var(--text-primary);
      box-shadow: none;
      max-width: calc(100vw - 12px);
      &[data-open='true'] { box-shadow: -6px 0 0 #000; }
      h2 { font-size: 26px; letter-spacing: .035em; }
      h3 { margin-top: 22px; margin-bottom: 12px; }
      [data-ui='button'][data-ui-role='choice'] { padding: 10px 14px; }
      label:has([data-ui='switch']) { padding: 14px 2px; }
    }
    #gallery-lightbox {
      #lightbox-toolbar > span { font-size: 20px; }
    }
    @media (max-width: 700px) {
      padding: 4px;
      gap: 8px;
      #gallery-toolbar { padding: 8px 12px; min-height: 62px; }
      #gallery-workspace { gap: 8px; padding: 0 0 4px; }
      #gallery-pathbar { flex-wrap: wrap; padding: 8px 12px; }
      main { padding: 4px 8px 14px; }
    }
    @media (prefers-reduced-motion: reduce) {
      [data-gap] { transition: none; }
      [data-gap]:hover { transform: none; }
    }
    [data-selected]:has(> [data-card-open]:focus-visible) {
      outline: 2px dashed var(--text-primary);
      outline-offset: 4px;
    }
  }

  ${fE}
  
  &[data-theme-pack='polaroid'] {
    --polaroid-ink: #31261c;
    --polaroid-coral: #d94f45;
    --polaroid-blue: #4f7fa8;
    --polaroid-paper: #fffaf2;
    --polaroid-tape: rgba(235, 202, 139, 0.9);
    --polaroid-desk:
      radial-gradient(ellipse at 50% 0%, #fff7e599, transparent 60%),
      radial-gradient(ellipse at 50% 45%, transparent 55%, #63503b1f 100%),
      repeating-linear-gradient(0deg, #63503b08 0 1px, transparent 1px 3px),
      repeating-linear-gradient(90deg, #fffaf218 0 1px, transparent 1px 4px),
      #d9ceba;
    --polaroid-desk-edge: #31261c40;

    &[data-theme-mode='dark'] {
      --polaroid-desk:
        radial-gradient(ellipse at 50% 0%, #b69e7124, transparent 60%),
        radial-gradient(ellipse at 50% 45%, transparent 55%, #0000004d 100%),
        repeating-linear-gradient(0deg, #fffaf205 0 1px, transparent 1px 3px),
        #292c27;
      --polaroid-desk-edge: #0000004d;

      /* Only the photo prints use ivory stock behind their captions. */
      :is([data-view-mode='list'], [data-view-mode='table']) {
        --card-bg: var(--bg-secondary);
        --card-bg-image: none;
      }
    }

    #gallery-workspace { background: var(--polaroid-desk); }
    main { background: none; }

    #gallery-toolbar {
      min-height: 60px;
      padding-top: 10px;
      padding-bottom: 10px;
      overflow: visible;
      border-bottom-color: var(--border-strong);
      box-shadow: 0 8px 24px var(--shadow);
      position: relative;
    }
    #gallery-toolbar::after {
      content: '';
      position: absolute;
      right: 18px;
      bottom: -3px;
      left: 18px;
      height: 3px;
      background: repeating-linear-gradient(90deg, var(--polaroid-coral) 0 24px, var(--polaroid-blue) 24px 42px, transparent 42px 58px);
      opacity: 0.9;
      pointer-events: none;
    }
    #gallery-brand {
      color: var(--text-primary);
      font-family: 'Helvetica Neue', Arial, sans-serif;
      font-size: 25px;
      font-weight: 800;
      letter-spacing: -0.07em;
      text-transform: none;
    }
    #gallery-brand > span:first-child {
      width: 40px;
      height: 40px;
      border-radius: 0;
      background: none;
      box-shadow: none;
      transform: rotate(-5deg);
    }
    #gallery-toolbar input {
      border-color: var(--input-border);
      border-radius: 2px;
      box-shadow: 0 2px 0 var(--shadow);
    }
    #gallery-toolbar input:focus { border-color: var(--polaroid-coral); }

    [data-gap] {
      border-color: var(--card-border);
      box-shadow: 0 8px 16px var(--shadow);
      isolation: isolate;
      transition: transform 220ms cubic-bezier(.2, .8, .2, 1), box-shadow 220ms ease;
    }
    [data-gap]:not([data-gap='none']) {
      display: flex;
      flex-direction: column;
      aspect-ratio: auto;
      background-color: var(--polaroid-paper);
      background-image: linear-gradient(100deg, rgba(255,255,255,.48), transparent 48%);
    }
    [data-gap]:not([data-gap='none']):hover,
    [data-gap]:not([data-gap='none']):focus-within { box-shadow: 0 18px 32px var(--shadow-strong); }
    [data-gap]:not([data-gap='none'])[data-selected='true'] {
      box-shadow: 0 0 0 2px var(--polaroid-coral), 0 18px 32px var(--shadow-strong);
    }
    [data-gap][data-gap='none']::before,
    [data-gap][data-gap='none']::after { display: none; }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative;
      inset: auto;
      aspect-ratio: 1;
      flex-shrink: 0;
      border-radius: 1px;
      box-shadow: inset 0 0 0 1px rgba(49, 38, 28, 0.08);
    }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: static;
      min-height: 44px;
      margin: 0;
      z-index: 2;
      padding: 10px 6px 2px;
      background: transparent;
      color: var(--polaroid-ink);
      text-align: center;
      text-shadow: none;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div:first-child {
      color: var(--polaroid-ink);
      font-family: 'Bradley Hand', 'Segoe Print', 'Comic Sans MS', cursive;
      font-size: 15px;
      font-weight: 400;
      letter-spacing: 0;
      line-height: 1.25;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div + div {
      color: rgba(49, 38, 28, 0.58);
      font-family: var(--font-ui);
      font-size: 11px;
      font-variant-numeric: tabular-nums;
      letter-spacing: 0;
      margin-top: 2px;
    }
    [data-density='compact'] [data-gap]:not([data-gap='none']) {
      --card-padding: clamp(2px, calc(var(--item-size, 220px) * 0.055), 9px)
        clamp(2px, calc(var(--item-size, 220px) * 0.055), 9px)
        clamp(6px, calc(var(--item-size, 220px) * 0.2), 24px);
    }
    [data-density='compact'] [data-gap]:not([data-gap='none']) [data-caption] {
      min-height: 0;
      padding: 5px 4px 1px;
    }
    [data-density='compact'] [data-gap]:not([data-gap='none']) [data-caption] > div:first-child {
      font-size: 13px;
    }
    [data-density='tiny'] [data-gap]:not([data-gap='none']),
    [data-density='micro'] [data-gap]:not([data-gap='none']) {
      --card-padding: clamp(2px, calc(var(--item-size, 220px) * 0.055), 9px)
        clamp(2px, calc(var(--item-size, 220px) * 0.055), 9px)
        clamp(6px, calc(var(--item-size, 220px) * 0.2), 24px);
      --card-hover-transform: translateY(-1px);
    }
    [data-density='tiny'] [data-gap] { box-shadow: 0 3px 6px var(--shadow); }
    [data-density='micro'] [data-gap] { box-shadow: 0 1px 3px var(--shadow); }
    [data-density='tiny'] [data-gap]:hover,
    [data-density='tiny'] [data-gap]:focus-within { box-shadow: 0 6px 10px var(--shadow-strong); }
    [data-density='micro'] [data-gap]:hover,
    [data-density='micro'] [data-gap]:focus-within { box-shadow: 0 3px 6px var(--shadow-strong); }
    [data-density='tiny'] [data-gap][data-selected='true'] {
      box-shadow: 0 0 0 2px var(--polaroid-coral), 0 6px 10px var(--shadow-strong);
    }
    [data-density='micro'] [data-gap][data-selected='true'] {
      box-shadow: 0 0 0 2px var(--polaroid-coral), 0 3px 6px var(--shadow-strong);
    }
    #gallery-folder-sidebar {
      position: relative;
      padding: 28px 12px 24px;
      background: none;
      backdrop-filter: none;
      border-right: 1px solid color-mix(in srgb, var(--polaroid-desk-edge) 40%, transparent);
      box-shadow: inset -12px 0 18px -14px var(--polaroid-desk-edge);
    }
    #gallery-folder-sidebar [role='tree'] {
      position: relative;
      isolation: isolate;
      padding: 20px 8px 92px;
      background:
        linear-gradient(180deg, #120d09 0, #120d0900 34px),
        repeating-linear-gradient(90deg, #ffe7c00a 0 2px, transparent 2px 9px),
        linear-gradient(90deg, #2a2017, #45362a 50%, #2a2017);
      border: 6px solid #9a7148;
      border-top: 5px solid #c79f6f;
      border-bottom: 0;
      border-radius: 3px 3px 0 0;
      box-shadow:
        inset 12px 0 10px -8px #000a,
        inset -12px 0 10px -8px #000a,
        inset 0 1px #f3d5a640,
        0 14px 22px #31261c38,
        0 2px 3px #31261c30;
    }
    #gallery-folder-sidebar [role='tree']::after {
      content: '';
      position: absolute;
      left: -10px; right: -10px; bottom: -8px;
      height: 92px;
      border: 1px solid #6c4a2c;
      border-radius: 3px 3px 5px 5px;
      background:
        url("data:image/svg+xml,%3csvg%20xmlns='http://www.w3.org/2000/svg'%20width='90'%20height='30'%20viewBox='0%200%2090%2030'%20fill='none'%3e%3cdefs%3e%3clinearGradient%20id='metal'%20x1='0'%20y1='5'%20x2='0'%20y2='25'%20gradientUnits='userSpaceOnUse'%3e%3cstop%20stop-color='%23f2e4bd'/%3e%3cstop%20offset='.2'%20stop-color='%23a89a76'/%3e%3cstop%20offset='.42'%20stop-color='%23e3d3aa'/%3e%3cstop%20offset='.55'%20stop-color='%23796d51'/%3e%3cstop%20offset='.8'%20stop-color='%23bbab82'/%3e%3cstop%20offset='1'%20stop-color='%23655b45'/%3e%3c/linearGradient%3e%3clinearGradient%20id='grip'%20x1='45'%20y1='13'%20x2='45'%20y2='22'%20gradientUnits='userSpaceOnUse'%3e%3cstop%20stop-color='%23fff0c6'/%3e%3cstop%20offset='.22'%20stop-color='%23d8c9a4'/%3e%3cstop%20offset='.5'%20stop-color='%23a99b79'/%3e%3cstop%20offset='1'%20stop-color='%23524b3b'/%3e%3c/linearGradient%3e%3cfilter%20id='shadow'%20x='-20%25'%20y='-30%25'%20width='140%25'%20height='180%25'%3e%3cfeDropShadow%20dx='0'%20dy='3'%20stdDeviation='1.5'%20flood-color='%23392510'%20flood-opacity='.6'/%3e%3c/filter%3e%3c/defs%3e%3cg%20filter='url(%23shadow)'%3e%3crect%20x='7'%20y='4'%20width='12'%20height='20'%20rx='3'%20fill='url(%23metal)'%20stroke='%2373664a'/%3e%3crect%20x='71'%20y='4'%20width='12'%20height='20'%20rx='3'%20fill='url(%23metal)'%20stroke='%2373664a'/%3e%3cpath%20d='M13%2011V18Q13%2020%2018%2020H72Q77%2020%2077%2018V11'%20stroke='%23514731'%20stroke-width='7'%20stroke-linejoin='round'/%3e%3cpath%20d='M13%2010V16Q13%2018%2018%2018H72Q77%2018%2077%2016V10'%20stroke='url(%23grip)'%20stroke-width='6'%20stroke-linejoin='round'/%3e%3cpath%20d='M19%2016H71'%20stroke='%23f8e9be'%20stroke-opacity='.65'%20stroke-linecap='round'/%3e%3cg%20fill='%23bdae87'%20stroke='%23756749'%20stroke-width='.7'%3e%3ccircle%20cx='13'%20cy='7'%20r='1.7'/%3e%3ccircle%20cx='77'%20cy='7'%20r='1.7'/%3e%3c/g%3e%3cpath%20d='M12%208L14%206M76%206L78%208'%20stroke='%23594e38'%20stroke-width='.7'/%3e%3c/g%3e%3c/svg%3e") center bottom 10px / 90px 30px no-repeat,
        linear-gradient(180deg, #fff3dc29, transparent 30%, transparent 70%, #3b220f1f),
        repeating-linear-gradient(1.5deg, transparent 0 3px, #4b301b14 3px 4px, transparent 4px 8px),
        linear-gradient(100deg, #a2764a, #bf935f 45%, #a87c4d);
      box-shadow:
        0 -7px 12px -4px #0007,
        inset 0 3px #e7c08c,
        inset 0 -3px #7a5432,
        inset 2px 0 #cfa574,
        inset -2px 0 #8d6139,
        0 5px 8px #31261c40;
      pointer-events: none;
      z-index: 1;
    }
    #gallery-folder-sidebar [role='group'] > [role='treeitem'] {
      position: relative;
      isolation: isolate;
      overflow: visible;
      box-sizing: border-box;
      height: 76px;
      min-height: 0;
      margin: 0 -3px -30px;
      padding: 8px 23% 0 5px;
      align-items: flex-start;
      gap: 3px;
      border: 0;
      border-radius: 0;
      background: none;
      box-shadow: none;
      color: #44351f;
      transform: translateY(var(--folder-lift, 0px));
      transition: transform 160ms ease;
    }
    #gallery-folder-sidebar [role='group'] > [role='treeitem']::before {
      content: '';
      position: absolute;
      z-index: -1;
      inset: 0;
      background: url("data:image/svg+xml,%3csvg%20xmlns='http://www.w3.org/2000/svg'%20width='200'%20height='96'%20viewBox='0%200%20200%2096'%20fill='none'%20preserveAspectRatio='none'%3e%3cdefs%3e%3clinearGradient%20id='stock'%20x1='20'%20y1='0'%20x2='120'%20y2='105'%20gradientUnits='userSpaceOnUse'%3e%3cstop%20stop-color='%23f9e3a4'/%3e%3cstop%20offset='.3'%20stop-color='%23e4c170'/%3e%3cstop%20offset='.62'%20stop-color='%23d6ab50'/%3e%3cstop%20offset='1'%20stop-color='%23bd8c35'/%3e%3c/linearGradient%3e%3clinearGradient%20id='light'%20x1='0'%20y1='45'%20x2='200'%20y2='65'%20gradientUnits='userSpaceOnUse'%3e%3cstop%20stop-color='%23fff2c7'%20stop-opacity='.4'/%3e%3cstop%20offset='.45'%20stop-color='%23fff2c7'%20stop-opacity='0'/%3e%3cstop%20offset='1'%20stop-color='%23664218'%20stop-opacity='.2'/%3e%3c/linearGradient%3e%3clinearGradient%20id='paper'%20x1='120'%20y1='23'%20x2='120'%20y2='38'%20gradientUnits='userSpaceOnUse'%3e%3cstop%20stop-color='%23fffdf6'/%3e%3cstop%20offset='.5'%20stop-color='%23eae7db'/%3e%3cstop%20offset='1'%20stop-color='%23b9ad94'/%3e%3c/linearGradient%3e%3cfilter%20id='grain'%20x='0'%20y='0'%20width='100%25'%20height='100%25'%3e%3cfeTurbulence%20type='fractalNoise'%20baseFrequency='.85'%20numOctaves='3'%20stitchTiles='stitch'/%3e%3cfeColorMatrix%20type='saturate'%20values='0'/%3e%3cfeComponentTransfer%3e%3cfeFuncA%20type='linear'%20slope='.09'/%3e%3c/feComponentTransfer%3e%3cfeBlend%20in='SourceGraphic'%20mode='multiply'/%3e%3c/filter%3e%3cfilter%20id='shadow'%20x='-10%25'%20y='-15%25'%20width='120%25'%20height='140%25'%3e%3cfeDropShadow%20dx='0'%20dy='-1'%20stdDeviation='2'%20flood-color='%23392b16'%20flood-opacity='.5'/%3e%3c/filter%3e%3cpath%20id='jacket'%20d='M1%2012Q1%203%2011%203H149Q156%203%20159%2010L168%2030Q170%2034%20176%2034H190Q198%2034%20198%2043V96H1Z'/%3e%3cclipPath%20id='clip'%3e%3cuse%20href='%23jacket'/%3e%3c/clipPath%3e%3c/defs%3e%3c!--%20Only%20the%20upper%20edges%20of%20the%20contents%20peek%20above%20the%20folder%20shoulder.%20--%3e%3cpath%20d='M7%2032L9%2027L191%2024L196%2028V90H7Z'%20fill='%2389877e'/%3e%3cpath%20d='M9%2033V28L193%2026L196%2030V90H9Z'%20fill='url(%23paper)'/%3e%3cpath%20d='M10%2030L193%2028M10%2032L194%2030'%20stroke='%23b5b2a5'%20stroke-width='.6'/%3e%3cpath%20d='M11%2032L194%2031V91H11Z'%20fill='%23f5f1e5'/%3e%3cg%20filter='url(%23shadow)'%3e%3cuse%20href='%23jacket'%20fill='url(%23stock)'/%3e%3c/g%3e%3cg%20clip-path='url(%23clip)'%3e%3cuse%20href='%23jacket'%20fill='url(%23light)'%20filter='url(%23grain)'/%3e%3cpath%20d='M2%2013Q2%204%2012%204H149Q155%204%20158%2011L167%2031Q169%2035%20176%2035H190Q197%2035%20197%2043'%20stroke='%23fff0bf'%20stroke-width='1.5'/%3e%3cpath%20d='M1%2017V96M198%2043V96'%20stroke='%23936925'%20stroke-opacity='.55'/%3e%3cpath%20d='M2%2063Q90%2061%20197%2064'%20stroke='%23ae8239'%20stroke-opacity='.12'/%3e%3cpath%20d='M2%2065Q90%2063%20197%2066'%20stroke='%23fff4d0'%20stroke-opacity='.1'/%3e%3c/g%3e%3c/svg%3e") center / 100% 100% no-repeat;
      pointer-events: none;
    }
    #gallery-folder-sidebar [role='group'] > [role='treeitem']:hover::before {
      filter: brightness(1.045);
    }
    #gallery-folder-sidebar [role='group'] > [role='treeitem'][aria-selected='true'] {
      --folder-lift: -8px;

      &::before { filter: brightness(1.08) drop-shadow(0 -2px 3px #0006); }
      & > span:nth-child(3),
      & > span:nth-child(4) { color: #963d31; }
    }
    @media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
      #gallery-folder-sidebar [role='group'] > [role='treeitem']:hover {
        transform: translateY(calc(var(--folder-lift, 0px) - 3px));
      }
    }
    #gallery-folder-sidebar [role='group'] > [role='treeitem']:focus-visible {
      outline: none;
    }
    #gallery-folder-sidebar [role='group'] > [role='treeitem']:focus-visible::after {
      content: '';
      position: absolute;
      inset: 6px 21% auto 4px;
      height: 26px;
      border: 2px solid #325d77;
      border-radius: 5px;
      pointer-events: none;
    }
    #gallery-folder-sidebar [role='group'] > [role='treeitem'] > span:nth-child(2) { display: none; }
    #gallery-folder-sidebar [role='group'] > [role='treeitem'] > span:nth-child(3) {
      flex: 1;
      min-width: 0;
      padding: 0;
      color: #44351f;
      font: 500 14px / 22px 'Helvetica Neue', Arial, sans-serif;
      text-shadow: 0 1px 1px #fff0bc80;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    #gallery-folder-sidebar [role='group'] > [role='treeitem'] > span:nth-child(4) {
      color: #614a28;
      font: 500 12px / 22px 'Helvetica Neue', Arial, sans-serif;
      font-variant-numeric: tabular-nums;
      text-shadow: 0 1px #f5dda480;
    }
    #gallery-folder-sidebar [role='group'] > [role='treeitem'] button {
      margin-top: 3px;
    }
    #gallery-folder-sidebar [role='tree'] > [role='treeitem'] {
      position: absolute;
      left: 50%; bottom: 40px;
      transform: translateX(-50%);
      z-index: 2;
      min-height: 0;
      margin: 0;
      padding: 0;
      border: 0;
      background: none;
      box-shadow: none;
      white-space: nowrap;
    }
    #gallery-folder-sidebar [role='tree'] > [role='treeitem']::before,
    #gallery-folder-sidebar [role='tree'] > [role='treeitem'] > span:first-child { display: none; }
    #gallery-folder-sidebar [role='tree'] > [role='treeitem'] > span:last-child {
      display: block;
      min-width: 96px;
      max-width: 160px;
      padding: 2px 14px 1px;
      white-space: nowrap;
      text-align: center;
      border: 3px solid;
      border-image: linear-gradient(180deg, #f6e7bb, #b59c64 45%, #7a6440) 1;
      box-shadow: inset 0 1px 3px #5443254d, 0 1px #f0cf9e66, 0 2px 3px #0005;
      font: 400 15px / 20px 'Bradley Hand', 'Segoe Print', 'Comic Sans MS', cursive;
      color: #31261c;
      background:
        repeating-linear-gradient(180deg, transparent 0 19px, #4f7fa81f 19px 20px),
        linear-gradient(180deg, #fffdf6, #f1e8d4);
      overflow: hidden;
      text-overflow: ellipsis;
    }
    #gallery-folder-sidebar [role='tree'] > [role='treeitem'][aria-selected='true'] > span:last-child {
      color: #963d31;
    }
    #gallery-folder-sidebar [role='treeitem'] button { color: #51412a; }
    #gallery-folder-divider { display: none; }
    aside[role='dialog'] { border-left-color: var(--border); }
    aside[role='dialog'] h2 { font-family: Georgia, 'Times New Roman', serif; letter-spacing: -0.04em; }
    aside[role='dialog'] input[type='range'] { accent-color: var(--polaroid-blue); }
    #gallery-pathbar [role='group'][aria-label='Sort by'] {
      gap: 0;

      & > [data-ui='button'] {
        position: relative;
        border-radius: 0;
      }
      & > [data-ui='button'] + [data-ui='button'] {
        margin-left: -1px;
      }
      & > [data-ui='button']:first-child {
        border-radius: 3px 0 0 3px;
      }
      & > [data-ui='button']:last-child {
        border-radius: 0 3px 3px 0;
      }
      & > [data-ui='button']:hover,
      & > [data-ui='button']:focus-visible,
      & > [data-ui='button'][aria-pressed='true'] {
        z-index: 1;
      }
    }

    #gallery-loupe {
      padding: 10px 10px 24px;
      border: 0;
      border-radius: 2px;
      background-color: var(--polaroid-paper);
      background-image: linear-gradient(100deg, rgba(255,255,255,.48), transparent 48%);
      box-shadow: 0 2px 6px var(--shadow), 0 18px 32px var(--shadow-strong);
      --loupe-tilt: -1deg;

      &[data-placement='below'] { --loupe-tilt: 0.8deg; }
      [data-loupe-image] {
        border-radius: 1px;
        background-color: var(--polaroid-paper);
        box-shadow: inset 0 0 0 1px rgba(49, 38, 28, 0.08);
      }
      [data-loupe-name] {
        color: var(--polaroid-ink);
        font-family: 'Bradley Hand', 'Segoe Print', 'Comic Sans MS', cursive;
        font-size: 16px;
        font-weight: 400;
        line-height: 1.25;
        text-align: center;
      }
      [data-loupe-meta] {
        color: rgba(49, 38, 28, 0.58);
        font-family: var(--font-ui);
        font-size: 11px;
        font-variant-numeric: tabular-nums;
        text-align: center;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      [data-gap] { transition: none; }
      #gallery-folder-sidebar [role='treeitem'] { transition: none; }
      #gallery-brand > span:first-child { transform: none; }
      [data-gap]:hover,
      [data-gap]:focus-within { transform: none !important; }
    }
    @media (max-width: 600px) {
      #gallery-toolbar::after { right: 12px; left: 12px; }
      #gallery-folder-sidebar { padding: 20px 12px; }
      #gallery-folder-sidebar::after { display: none; }
    }
  }

  
  &[data-theme-pack='retroOs'] {
    --retro-face: #d4d0c8;
    --retro-paper: #fffef8;
    --retro-ink: #252723;
    --retro-muted: #64665e;
    --retro-light: #fffff5;
    --retro-edge: #777970;
    --retro-desktop: #397c7a;
    --retro-title: linear-gradient(90deg, #183a69, #50798f);
    --retro-raised: inset 1px 1px var(--retro-light), inset -1px -1px var(--retro-edge);
    --retro-inset: inset 1px 1px #55594f, inset -1px -1px var(--retro-light);

    --header-inline-pad: 12px;
    &[data-theme-mode='dark'] {
      --folder-header-rail-height: 46px;
      --retro-face: #000080;
      --retro-paper: #000080;
      --retro-ink: #00ffff;
      --retro-muted: #a5dddd;
      --retro-light: #00cccc;
      --retro-edge: #00aaaa;
      --retro-desktop: #000080;
      --retro-title: linear-gradient(90deg, #0a4a9c, #2a8ad4);
      --retro-raised: none;
      --retro-inset: none;
    }

    #gallery-toolbar, #gallery-pathbar, #gallery-folder-sidebar,
    aside[role='dialog'] {
      --text-primary: var(--retro-ink);
      --text-secondary: var(--retro-ink);
      --text-muted: var(--retro-muted);
      --input-bg: var(--retro-face);
      --input-border: var(--retro-edge);
      --accent: #234e7a;
      --accent-contrast: #fff;
      --surface-bg-image: none;
      color: var(--retro-ink);
      background: var(--retro-face);
      font-family: Tahoma, 'MS Sans Serif', sans-serif;
    }
    #gallery-toolbar {
      position: relative;
      min-height: 92px;
      padding: 40px var(--header-inline-pad) 10px;
      gap: 10px;
      overflow: visible;
      border: 1px solid var(--retro-edge);
      box-shadow: var(--retro-raised);
    }
    #gallery-toolbar::before {
      content: 'Gallery — Photo Explorer';
      position: absolute;
      inset: 3px 3px auto;
      height: 28px;
      padding: 5px 10px;
      background: var(--retro-title);
      color: #fff;
      font: bold 13px Tahoma, sans-serif;
      letter-spacing: .02em;
      pointer-events: none;
    }
    #gallery-brand {
      gap: 7px;
      color: var(--retro-ink);
      font-size: 15px;
      font-weight: 700;
      letter-spacing: -.03em;
    }
    #gallery-brand > span:first-child {
      width: 26px; height: 26px;
      border: 1px solid #314a58;
      border-radius: 0;
      background: linear-gradient(135deg, #a8d7cc, #437aa1);
      color: #fff;
      box-shadow: inset 1px 1px #e2f2d9, 1px 1px var(--retro-edge);
    }
    #gallery-toolbar [data-ui='button'], #gallery-pathbar [data-ui='button'] {
      font-size: 12px;
      font-weight: 400;
    }
    &[data-theme-mode='dark'] #gallery-pathbar { --accent: #bdd9ee; }
    #gallery-toolbar input {
      color: var(--retro-ink);
      background: var(--retro-paper);
      border: 1px solid var(--retro-edge);
      border-radius: 0;
      box-shadow: var(--retro-inset);
    }
    #gallery-toolbar input::placeholder { color: var(--retro-muted); }
    --folder-header-rail-height: 42px;
    #gallery-pathbar {
      min-height: 42px;
      border: 1px solid var(--retro-edge);
      box-shadow: var(--retro-raised);
    }
    main {
      background-color: var(--retro-desktop);
      background-image:
        radial-gradient(ellipse at 5% 0%, #acd8bd22, transparent 65%),
        repeating-linear-gradient(135deg, #00000005 0 1px, transparent 1px 4px);
      background-size: auto;
      box-shadow: inset 2px 2px 0 #193a3c80;
    }
    #gallery-folder-sidebar {
      padding: 12px 10px;
      border: 1px solid var(--retro-edge);
      box-shadow: var(--retro-raised);
      background-image: none;
    }
    #gallery-folder-sidebar::before {
      content: 'Folders';
      display: block;
      padding: 7px 8px;
      margin-bottom: 8px;
      border-bottom: 1px solid var(--retro-edge);
      box-shadow: 0 1px var(--retro-light);
      font-size: 12px;
      font-weight: 700;
      letter-spacing: .02em;
    }
    #gallery-folder-sidebar [role='tree'] {
      min-height: 240px;
      padding: 10px 6px 18px;
      background: var(--retro-paper);
      border: 1px solid var(--retro-edge);
      box-shadow: var(--retro-inset);
    }
    #gallery-folder-sidebar [role='treeitem'] {
      min-height: 32px;
      padding: 6px;
      border: 1px solid transparent;
      border-radius: 0;
      color: var(--retro-ink);
      font-size: 12px;
      gap: 5px;
      transition: none;
    }
    #gallery-folder-sidebar [role='treeitem'] svg {
      color: #9b711c;
      fill: #ebc764;
      filter: drop-shadow(1px 1px 0 #0002);
    }
    #gallery-folder-sidebar [role='treeitem'] button svg { fill: none; color: var(--retro-muted); }
    #gallery-folder-sidebar [role='treeitem']:hover { background: var(--retro-face); }
    #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] {
      background: #234e7a;
      color: #fff;
      border: 1px dotted #e7eff4;
      box-shadow: none;
    }
    #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] > span:last-child { color: #fff; }
    #gallery-folder-sidebar [role='treeitem'] > span:nth-child(3) {
      white-space: normal;
      overflow-wrap: anywhere;
      line-height: 1.4;
    }
    [data-gap] {
      background: var(--retro-face);
      border: 1px solid var(--retro-edge);
      border-radius: 0;
      box-shadow: var(--retro-raised), 3px 4px 0 #15343466;
      transition: none;
    }
    [data-gap]:not([data-gap='none']) {
      display: flex; flex-direction: column; aspect-ratio: auto;
      padding: 3px;
    }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative; inset: auto; aspect-ratio: 1; order: 2;
      margin-top: 3px;
      border: 1px solid var(--retro-edge);
      border-radius: 0;
    }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: relative; order: 1; margin: 0; padding: 6px 8px;
      background: var(--retro-title);
      text-shadow: none;
      border: 0;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div {
      color: #fff; font: 11px Tahoma, sans-serif;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div + div { opacity: .75; margin-top: 3px; }
    [data-gap][data-selected='true'] {
      outline: 2px solid #f2d476;
      outline-offset: 2px;
      box-shadow: var(--retro-raised), 3px 4px 0 #15343466;
    }
    aside[role='dialog'] {
      border: 2px solid var(--retro-edge);
    }
    aside[role='dialog'][data-open='true'] {
      box-shadow: var(--retro-raised), -4px 0 0 #0003;
    }
    aside[role='dialog'] h2 {
      padding: 6px 10px;
      background: var(--retro-title);
      color: #fff;
      font: bold 14px Tahoma, sans-serif;
      letter-spacing: 0;
    }
    [data-gap]:not([data-gap='none']) {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto auto;
    }
    [data-gap]:not([data-gap='none']) [data-caption] { grid-area: 1 / 1; }
    [data-gap]:not([data-gap='none']) > div:first-of-type { grid-area: 2 / 1; }
    [data-gap] > div:nth-of-type(2) { z-index: 2; }
    [data-gap]:not([data-gap='none']) > div:nth-of-type(2) {
      position: relative;
      inset: auto;
      grid-area: 2 / 1;
      align-self: stretch;
      min-height: 0;
    }
    &[data-theme-mode='light'] {
      [role='treeitem']:focus-visible {
        outline: 1px dotted #252723;
        outline-offset: -4px;
      }
      aside[role='dialog'] {
        background: var(--retro-face);
        border: 2px solid var(--retro-edge);
        box-shadow: var(--retro-raised);
        backdrop-filter: none;
      }
      aside[role='dialog'] h2 { background: transparent; margin: 0; padding: 3px 6px; }
      aside[role='dialog'] input[type='range'] {
        appearance: none;
        height: 5px;
        background: var(--retro-face);
        border: 1px solid var(--retro-edge);
        box-shadow: var(--retro-inset);
        border-radius: 0;
      }
      aside[role='dialog'] input[type='range']::-webkit-slider-thumb {
        appearance: none;
        width: 12px; height: 22px;
        border: 1px solid var(--retro-edge);
        border-radius: 0;
        background: var(--retro-face);
        box-shadow: var(--retro-raised);
      }
      aside[role='dialog'] input[type='range']::-moz-range-thumb {
        width: 12px; height: 22px;
        border: 1px solid var(--retro-edge);
        border-radius: 0;
        background: var(--retro-face);
        box-shadow: var(--retro-raised);
      }
    }
    /* FAR-inspired console palette, with actual gallery controls and labels. */
    &[data-theme-mode='dark'] {
      --far-font: 'Cascadia Mono', 'Lucida Console', Consolas, monospace;
      #gallery-toolbar, #gallery-pathbar, #gallery-folder-sidebar,
      main, aside[role='dialog'], button, input {
        font-family: var(--far-font);
        text-shadow: none;
      }
      #gallery-toolbar {
        min-height: 86px;
        padding-top: 34px;
        border: 1px solid #00aaaa;
        box-shadow: none;
      }
      #gallery-toolbar::before {
        content: 'Gallery ▸ Photo Explorer';
        background: #008080;
        color: #fff;
        height: 24px;
        font: 13px var(--far-font);
      }
      #gallery-brand { color: #ffff55; font: bold 14px var(--far-font); }
      #gallery-brand > span:first-child {
        background: #000080;
        border: 1px solid #00ffff;
        color: #00ffff;
        box-shadow: none;
      }
      #gallery-toolbar [data-ui='button'], #gallery-pathbar [data-ui='button'] {
        font-family: var(--far-font);
      }
      #gallery-toolbar input {
        color: #ffff55;
        background: #000080;
        border: 1px solid #00aaaa;
        box-shadow: none;
      }
      #gallery-pathbar {
        --accent: #00ffff;
        background: #000080;
        border: 3px double #00aaaa;
        box-shadow: none;
      }
      main {
        background: #000080;
        border: 3px double #00aaaa;
        border-top: 0;
        box-shadow: none;
      }
      #gallery-folder-sidebar {
        border: 3px double #00aaaa;
        padding: 10px 6px;
        background: #000080;
        box-shadow: none;
      }
      #gallery-folder-sidebar::before {
        content: 'Name';
        padding: 0 8px 8px;
        border: 0;
        margin: 0;
        color: #ffff55;
        text-align: center;
        box-shadow: none;
        font: 13px var(--far-font);
      }
      #gallery-folder-sidebar [role='tree'] {
        min-height: 0;
        padding: 0;
        border: 0;
        background: #000080;
        box-shadow: none;
      }
      #gallery-folder-sidebar [role='treeitem'] {
        min-height: 28px;
        padding: 4px 3px;
        font: 13px var(--far-font);
        color: #00ffff;
      }
      #gallery-folder-sidebar [role='treeitem'] svg,
      #gallery-folder-sidebar [role='treeitem'] button svg {
        color: #00ffff;
        fill: none;
        filter: none;
      }
      #gallery-folder-sidebar [role='treeitem']:hover { background: #000099; }
      #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] {
        background: #008080;
        border: 1px solid transparent;
        color: #fff;
        box-shadow: none;
      }
      [data-gap], [data-gap][data-selected='true'] {
        border: 1px solid #00aaaa;
        background: #000080;
        box-shadow: none;
      }
      [data-gap]:not([data-gap='none']) [data-caption] {
        background: #000080;
        padding: 5px 6px;
      }
      [data-gap]:not([data-gap='none']) [data-caption] > div {
        color: #00ffff;
        font: 12px var(--far-font);
      }
      [data-gap][data-selected='true'] { outline: 1px solid #ffff55; }
      [data-gap][data-selected='true'] [data-caption] { background: #008080; }
      [data-gap][data-selected='true'] [data-caption] > div { color: #ffff55; }
      aside[role='dialog'] {
        background: #008080;
        color: #fff;
        --text-primary: #fff;
        --text-secondary: #fff;
        --text-muted: #c0eeee;
        border: 3px double #00ffff;
        box-shadow: none;
        backdrop-filter: none;
      }
      aside[role='dialog'] h2 {
        background: #008080;
        text-align: center;
        font: 16px var(--far-font);
        border-bottom: 1px solid #00ffff;
      }
      #gallery-lightbox {
        background: #000080;
        #lightbox-toolbar {
          border: 3px double #00ffff;
          background: #000080;
          box-shadow: none;
        }
        #lightbox-toolbar > span { color: #ffff55; font: 14px var(--far-font); }
        #lightbox-print { box-shadow: 0 0 0 1px #00ffff, 0 0 0 3px #000080, 0 0 0 4px #00aaaa; }
        #lightbox-filmstrip { background: #000080; border-top: 3px double #00aaaa; }
        #slideshow-controls, #lightbox-scrubber {
          background: #008080;
          color: #fff;
          border: 3px double #00ffff;
          box-shadow: none;
          font-family: var(--far-font);
        }
      }
    }
    @media (max-width: 600px) {
      --header-inline-pad: 8px;
      #gallery-toolbar { padding: 38px var(--header-inline-pad) 8px; }
      #gallery-brand { font-size: 13px; }
    }
  }

  ${tD}
  
  &[data-theme-pack='paper'] {
    --paper-blush: #e8b4bc;
    --header-inline-pad: 24px;
    #gallery-toolbar {
      min-height: 64px;
      padding: 12px var(--header-inline-pad);
      gap: 12px;
      overflow: visible;
      border-bottom: 1px solid var(--border);
      box-shadow: none;
    }
    #gallery-brand {
      gap: 10px;
      color: var(--text-primary);
      font-size: 20px;
      font-weight: 700;
      letter-spacing: -.03em;
    }
    #gallery-brand > span:first-child {
      width: 28px; height: 28px;
      background: var(--accent);
      color: var(--accent-contrast);
      border: 0;
      border-radius: 50%;
      box-shadow: none;
    }
    #gallery-toolbar input {
      box-shadow: none;
      border-radius: var(--radius-sm);
    }
    --folder-header-rail-height: 48px;
    #gallery-pathbar {
      min-height: 48px;
      background: var(--bg-primary);
      border-bottom: 1px solid var(--border);
      box-shadow: none;
    }
    main { background: var(--bg-primary); padding: 24px; }
    #gallery-folder-sidebar {
      padding: 16px 8px;
      background: var(--panel-bg);
      border-right: 1px solid var(--border);
      box-shadow: none;
    }
    #gallery-folder-sidebar::before {
      content: 'Your folders';
      display: block;
      width: fit-content;
      margin: 0 8px 8px;
      padding: 0;
      border: 0;
      color: var(--text-muted);
      font-size: 11px;
      font-weight: 600;
      letter-spacing: .06em;
      text-transform: uppercase;
    }
    #gallery-folder-sidebar [role='treeitem'] {
      min-height: 32px;
      padding: 6px 8px;
      border-radius: var(--radius-sm);
      gap: 4px;
      font-weight: 500;
    }
    #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] {
      background: var(--active-bg);
      color: var(--text-primary);
      box-shadow: inset 3px 0 var(--paper-blush);
      font-weight: 600;
    }
    #gallery-folder-divider { margin: 4px 8px 6px; }
    #gallery-folder-sidebar [role='treeitem'] > span:has(> svg) {
      display: inline-flex;
    }
    #gallery-folder-sidebar [role='treeitem'] > span:last-child { font-variant-numeric: tabular-nums; }
    [data-gap] {
      border-radius: 0;
      border-color: transparent;
      background: var(--card-bg);
      box-shadow: none;
    }
    [data-gap]:not([data-gap='none']) {
      display: flex;
      flex-direction: column;
      aspect-ratio: auto;
      padding: 0;
    }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative;
      inset: auto;
      aspect-ratio: 1;
      border-radius: 2px;
      outline: 1px solid color-mix(in srgb, var(--text-primary) 10%, transparent);
      outline-offset: -1px;
    }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: static;
      margin: 0;
      min-height: 0;
      padding: 8px 2px 0;
      color: var(--text-primary);
      background: var(--card-bg);
      text-shadow: none;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div:first-child {
      color: var(--text-secondary);
      font-size: 12px;
      font-weight: 500;
      letter-spacing: normal;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div + div {
      margin-top: 2px;
      font-size: 11px;
      color: var(--text-muted);
    }
    [data-view-mode='grid'] { row-gap: calc(var(--gap) + 16px); }
    [data-gap][data-selected='true'] {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
      box-shadow: none;
    }
    aside[role='dialog'][data-open='true'] { box-shadow: -12px 0 40px var(--shadow); }
    aside[role='dialog'] h2 { font-weight: 800; letter-spacing: -.04em; }
    #gallery-lightbox {
      background: #161a1d;
      #lightbox-toolbar { background: transparent; }
      #lightbox-toolbar > span { font-family: var(--font-ui); font-weight: 700; }
      #lightbox-filmstrip { background: #161a1d; }
      #slideshow-controls { bottom: 82px; box-shadow: none; }
      #lightbox-scrubber { bottom: 82px; box-shadow: none; }
      @container viewer (max-width: 1000px) { #lightbox-scrubber { bottom: 138px; } }
    }
    @media (max-width: 600px) {
      --header-inline-pad: 12px;
      #gallery-toolbar { padding: 12px var(--header-inline-pad); }
      main { padding: 16px; }
    }
  }

  
  &[data-theme-pack='blueprint'] {
    --folder-header-rail-height: 50px;
    #gallery-toolbar {
      min-height: 76px;
      padding: 16px 26px;
      border-bottom: 1px solid var(--border-strong);
      box-shadow: none;
      gap: 16px;
      background-image: none;
    }
    #gallery-brand {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 24px;
      font-weight: 700;
      letter-spacing: -1px;
      gap: 12px;
      margin-right: 12px;
    }
    #gallery-brand > span:first-child {
      width: 32px; height: 32px;
      background: transparent;
      color: var(--text-primary);
      border: 1px solid var(--border-strong);
      outline: 1px solid var(--border);
      outline-offset: 3px;
      box-shadow: none;
    }
    #gallery-toolbar button, #gallery-toolbar input {
      min-height: 34px;
      font-family: inherit;
      font-size: 11px;
      letter-spacing: .04em;
    }
    #gallery-toolbar input { width: 210px; }
    #gallery-toolbar [aria-label='View mode'] {
      gap: 0; padding: 3px;
      border: 1px solid var(--border);
    }
    #gallery-workspace { min-height: 0; }
    #gallery-pathbar {
      min-height: 50px; padding: 9px 26px;
      background: var(--toolbar-bg);
      border-bottom: 1px solid var(--border);
    }
    #gallery-pathbar button { font-family: inherit; font-size: 10px; letter-spacing: .035em; }
    #gallery-folder-sidebar {
      padding: 28px 16px;
      background: var(--panel-bg);
      box-shadow: none;
      border-right: 1px solid var(--border-strong);
      display: flex; flex-direction: column;
    }
    #gallery-folder-sidebar::before {
      content: '01 / FOLDER INDEX';
      display: block; margin: 2px 4px 25px; padding-bottom: 17px;
      border-bottom: 1px solid var(--border-strong);
      font-size: 10px; letter-spacing: .13em;
      color: var(--text-secondary);
    }
    #gallery-folder-sidebar [role='tree'] { flex-shrink: 0; }
    #gallery-folder-sidebar [role='treeitem'] {
      min-height: 39px;
      font-size: 11px;
      padding-top: 10px; padding-bottom: 10px;
    }
    #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] {
      background: var(--active-bg);
      color: var(--text-primary);
      box-shadow: inset 3px 0 var(--accent);
    }
    #gallery-folder-sidebar::after {
      content: 'N ↑\\A\\A ──── ◯ ────\\A\\A EVERY FRAME,\\A A POINT OF VIEW.\\A\\A REATOM / BLUEPRINT';
      white-space: pre; text-align: center;
      font-size: 10px; line-height: 1.65; letter-spacing: .14em;
      color: var(--text-muted);
      margin: auto 4px 0; padding-top: 70px; padding-bottom: 16px;
    }
    main {
      padding: 26px 36px 36px;
      background-color: var(--bg-primary);
      background-image: var(--app-bg-image);
      background-size: var(--bg-size);
    }
    [data-view-mode='grid'] > [data-image-start] { counter-reset: blueprint-plate var(--image-offset, 0); }
    [data-gap] {
      counter-increment: blueprint-plate;
      border: 1px solid var(--card-border);
      background: var(--card-bg);
      box-shadow: none;
    }
    [data-gap]:not([data-gap='none']) {
      aspect-ratio: auto;
      padding: var(--card-padding);
      display: flex; flex-direction: column;
    }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative; inset: auto;
      aspect-ratio: 1.15;
      border: 1px solid var(--border);
    }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: relative; inset: auto; margin: 0;
      padding: 12px 0 1px 37px;
      min-height: 34px;
      background: none;
    }
    [data-gap]:not([data-gap='none']) [data-caption]::before {
      content: counter(blueprint-plate, decimal-leading-zero);
      position: absolute; left: 0; top: 12px;
      font-size: 10px; color: var(--text-muted);
      border-right: 1px solid var(--border-strong);
      padding-right: 9px;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div {
      color: var(--text-primary);
      font-size: 10px; letter-spacing: .025em;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div + div { color: var(--text-muted); }
    [data-gap]:hover { background-color: var(--hover-bg); }
    [data-density]:not([data-density='tiny']):not([data-density='micro']) [data-gap]:not([data-gap='none']) > div:nth-of-type(2) > button { top: 17px; }
    [data-density]:not([data-density='tiny']):not([data-density='micro']) [data-gap]:not([data-gap='none']) > div:nth-of-type(2) > button:first-child { left: 17px; }
    [data-density]:not([data-density='tiny']):not([data-density='micro']) [data-gap]:not([data-gap='none']) > div:nth-of-type(2) > button:last-child { right: 17px; }
    aside[role='dialog'] {
      background: var(--panel-bg);
      background-image: none;
      border-left: 1px solid var(--border-strong);
    }
    aside[role='dialog'][data-open='true'] {
      box-shadow: -12px 0 40px #10234c20;
    }
    footer[aria-label='Blueprint status'] i {
      display: inline-block;
      width: 6px;
      height: 6px;
      margin-right: 8px;
      border: 1px solid currentColor;
      transform: rotate(45deg);
    }
    footer[aria-label='Blueprint status'] b {
      border-left: 1px solid var(--border);
      padding-left: 24px;
      margin-left: 24px;
      font-weight: 400;
    }
    #gallery-lightbox {
      background: var(--overlay-bg);
      color: var(--text-primary);
      -webkit-backdrop-filter: blur(8px);
      backdrop-filter: blur(8px);
    }
    #gallery-lightbox :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber) {
      background: var(--blueprint-viewer-surface);
      border: 1px solid var(--border-strong);
      border-radius: 0; color: var(--text-primary);
      box-shadow: none;
    }
    &[data-theme-mode='light'] #gallery-lightbox {
      --image-overlay: var(--blueprint-viewer-surface);
      #lightbox-toolbar > span {
        color: var(--text-primary);
      }
    }
    @media (max-width: 1200px) {
      #gallery-toolbar { gap: 10px; padding-inline: 18px; }
      #gallery-brand { font-size: 20px; margin-right: 0; }
      #gallery-toolbar input { width: 160px; }
    }
    @media (max-width: 800px) {
      main { padding: 20px; }
      #gallery-pathbar { overflow-x: auto; gap: 8px; padding-inline: 16px; }
      #gallery-pathbar > div:last-child { flex-wrap: nowrap; }
      footer[aria-label='Blueprint status'] { padding-inline: 16px; font-size: 8px; gap: 8px; }
      footer[aria-label='Blueprint status'] > span:first-child > span,
      footer[aria-label='Blueprint status'] > span:last-child { display: none; }
    }
    @media (max-width: 520px) {
      #gallery-toolbar { flex-wrap: wrap; gap: 8px; padding: 12px 16px; overflow: visible; }
      #gallery-toolbar > div:first-child { width: 100%; }
      #gallery-toolbar > div:nth-child(2), #gallery-toolbar > div:nth-child(4),
      #gallery-toolbar > div:nth-child(6), #gallery-toolbar > div:nth-child(8) { display: none; }
      #gallery-toolbar > div:nth-child(7) { order: 2; width: 100%; }
      #gallery-toolbar > div:nth-child(7) > div { flex: 1; }
      #gallery-toolbar input { width: 100%; }
      #gallery-toolbar > div:last-child { margin-left: auto; }
      #gallery-toolbar button { min-height: 32px; }
      --sidebar-width: 166px;
      --folder-toggle-size: 26px;
      --folder-header-rail-height: 36px;
      [data-view-mode='grid'] { grid-template-columns: repeat(auto-fill, minmax(min(145px, 100%), 1fr)); }
      #gallery-folder-sidebar { padding-inline: 10px; }
      main { padding: 16px 12px; }
      [data-gap]:not([data-gap='none']) { padding: var(--card-padding); }
      [data-gap]:not([data-gap='none']) [data-caption] { padding-left: 0; }
      [data-gap]:not([data-gap='none']) [data-caption]::before { display: none; }
    }
    @media (prefers-reduced-transparency: reduce) {
      #gallery-lightbox {
        background: var(--bg-primary);
        -webkit-backdrop-filter: none;
        backdrop-filter: none;
      }
      #gallery-lightbox :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber) { background: var(--bg-secondary); }
    }
    @media (prefers-reduced-motion: reduce) {
      &, *, *::before, *::after { transition: none; }
    }
  }

  
  &[data-theme-pack='obsidian'] {
    --obsidian-serif: 'Baskerville', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif;
    #gallery-workspace { min-height: 0; }
    button, input, select { border-radius: 2px; clip-path: none; }
    input:focus-visible, [tabindex='0']:focus-visible,
    [data-selected]:has(> [data-card-open]:focus-visible) {
      outline: 2px solid var(--accent); outline-offset: 3px;
    }
    --header-inline-pad: 26px;
    #gallery-toolbar {
      min-height: 76px; padding: 18px var(--header-inline-pad); gap: 18px;
      border-bottom: 1px solid var(--border); box-shadow: 0 3px 22px #00000018;
      overflow: visible;
    }
    #gallery-brand {
      font-family: var(--obsidian-serif); font-size: 27px;
      font-weight: 400; letter-spacing: .015em; gap: 12px;
    }
    #gallery-brand > span:first-child {
      width: 22px; height: 33px; border-radius: 0;
      background: conic-gradient(from 20deg at 45% 42%, #b7afc3, #14131e 26%, #747080 39%, #242330 58%, #ccc5da 75%, #36333f 90%, #b7afc3);
      clip-path: polygon(53% 0, 94% 27%, 100% 67%, 54% 100%, 8% 76%, 0 33%);
      box-shadow: none;
    }
    #gallery-brand svg { display: none; }
    #gallery-toolbar [data-ui='button'], #gallery-toolbar input {
      min-height: 34px; font-size: 10px; font-weight: 500; letter-spacing: .08em;
    }
    #gallery-toolbar [aria-label='View mode'] { gap: 3px; background: var(--input-bg); padding: 3px; border: 1px solid var(--border); }
    #gallery-folder-sidebar {
      background: linear-gradient(170deg, #9f8fb00a, transparent 42%), var(--panel-bg);
      border-right: 1px solid var(--border); box-shadow: 8px 0 30px #00000014;
      padding: 28px 14px; display: flex; flex-direction: column;
    }
    #gallery-folder-sidebar::before {
      content: 'Collections'; display: block; margin: 0 8px 24px;
      padding-bottom: 18px; border-bottom: 1px solid var(--border);
      font: 22px var(--obsidian-serif); color: var(--text-primary);
    }
    #gallery-folder-sidebar [role='tree'] { flex-shrink: 0; }
    #gallery-folder-sidebar [role='treeitem'] { font-size: 11px; min-height: 38px; border-radius: 0; }
    #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] {
      background: linear-gradient(90deg, var(--active-bg), transparent);
      color: var(--accent); box-shadow: inset 1px 0 var(--accent);
    }
    #gallery-folder-sidebar::after {
      content: ''; display: block; flex-shrink: 0;
      width: 48px; height: 72px; margin: auto auto 0;
      clip-path: polygon(57% 0, 88% 19%, 100% 54%, 73% 88%, 36% 100%, 5% 68%, 0 30%);
      background:
        linear-gradient(122deg, transparent 44%, #b8aec57a 44.5%, transparent 46%),
        linear-gradient(32deg, transparent 47%, #a99cb530 48%, transparent 49%),
        conic-gradient(from 22deg at 46% 43%, #33303e, #0b0b11 25%, #514957 25.5%, #1a1722 43%, #08090d 62%, #635a70 62.5%, #24202e 78%, #33303e);
      opacity: .7; pointer-events: none;
    }
    #gallery-folder-sidebar [role='tree'] { margin-bottom: 24px; }
    --folder-header-rail-height: 50px;
    #gallery-pathbar { min-height: 50px; padding: 8px var(--header-inline-pad); background: var(--bg-secondary); border-bottom: 1px solid var(--border); }
    #gallery-pathbar button { font-size: 9px; letter-spacing: .09em; font-weight: 500; min-height: 28px; }
    main { padding: 28px 32px 40px; background: var(--bg-primary); }
    [data-gap]:not([data-gap='none']) {
      aspect-ratio: auto; display: flex; flex-direction: column;
      padding: 7px; border: 1px solid var(--border); border-radius: 1px;
      background: linear-gradient(138deg, #ffffff0c, transparent 34%, #ffffff03 72%, #ffffff0b), var(--card-bg);
      box-shadow: 0 5px 16px #00000024; transition: border-color 180ms, box-shadow 180ms;
    }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative; inset: auto; aspect-ratio: 1; flex-shrink: 0;
      border: 1px solid var(--border); border-radius: 0;
    }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: relative; margin: 0; padding: 13px 24px 7px 4px;
      background: none; min-height: 34px;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div { color: var(--text-secondary); font-size: 10px; letter-spacing: .055em; }
    [data-gap]:not([data-gap='none']) [data-caption] > div:first-child { color: var(--text-primary); font-weight: 400; }
    [data-gap]:not([data-gap='none']) [data-caption]::after {
      content: '◇'; position: absolute; top: 9px; right: 4px; color: var(--text-muted); font: 17px var(--obsidian-serif);
    }
    [data-gap]:not([data-gap='none']):is(:hover, :focus-within) { border-color: var(--accent); box-shadow: 0 10px 28px #00000040, inset 0 0 12px #bcaed90b; }
    aside[role='dialog'] { border-left: 1px solid var(--border-strong); }
    aside[role='dialog'][data-open='true'] { box-shadow: -20px 0 50px #00000040; }
    aside[role='dialog'] h2 { font: 38px var(--obsidian-serif); letter-spacing: -.02em; }
    aside[role='dialog'] h3 { border-top: 1px solid var(--border); padding-top: 20px; font-size: 10px; font-weight: 500; letter-spacing: .16em; }
    aside[role='dialog'] [data-ui='button'][data-ui-role='choice'] { padding: 10px 16px; }
    input[type='range'] { accent-color: var(--accent); }
    #gallery-lightbox { background: #08090df7; }
    #gallery-lightbox :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber) { border-radius: 2px; backdrop-filter: none; box-shadow: none; }
    #gallery-lightbox #lightbox-toolbar { background: #101117ef; border-bottom: 1px solid #47404f; }
    #gallery-lightbox #lightbox-filmstrip { background: #101117ef; border-top: 1px solid #47404f; }
    #gallery-empty { min-height: 500px; padding: 28px; }
    #gallery-empty::before, #gallery-empty::after { display: none; }
    #gallery-empty [role='region'] {
      width: min(720px, 100%); padding: 62px 44px 44px;
      border: 1px solid var(--border-strong); border-radius: 45% 45% 2px 2px / 25% 25% 2px 2px;
      box-shadow: 0 20px 80px #00000030, inset 0 0 0 7px var(--bg-primary), inset 0 0 0 8px var(--border);
      background: linear-gradient(145deg, #a593b810, transparent 50%), var(--surface-strong);
    }
    #gallery-empty #empty-gallery-mark {
      width: 66px; height: 88px; border-radius: 0;
      background: conic-gradient(from 25deg, #aaa2b6, #15131d 26%, #63586f 46%, #0c0b12 69%, #bdb4ca);
      clip-path: polygon(50% 0, 91% 29%, 100% 64%, 57% 100%, 8% 77%, 0 30%); box-shadow: none;
    }
    #empty-gallery-mark svg { opacity: 0; }
    #empty-gallery-title { font: 400 clamp(36px, 4vw, 58px)/1.05 var(--obsidian-serif); letter-spacing: -.025em; max-width: 540px; }
    #empty-gallery-description { max-width: 400px; line-height: 1.7; font-size: 13px; }
    #gallery-empty button { padding: 14px 26px; font-size: 10px; letter-spacing: .12em; }
    footer[aria-label='Obsidian status'] b { margin: 0 10px; color: var(--accent); font-weight: 400; }
    footer[aria-label='Obsidian status'] i { margin: 0 12px; opacity: .5; }
    @media (max-width: 1100px) {
      --header-inline-pad: 18px;
      #gallery-toolbar { flex-wrap: wrap; gap: 10px; padding: 12px var(--header-inline-pad); }
      #gallery-pathbar { flex-wrap: wrap; gap: 6px; padding: 10px var(--header-inline-pad); }
    }
    @media (max-width: 700px) {
      --header-inline-pad: 12px;
      #gallery-toolbar { gap: 8px; padding: 12px var(--header-inline-pad); }
      #gallery-toolbar > div:first-child { gap: 8px; }
      #gallery-brand > span:first-child { width: 18px; height: 28px; }
      #gallery-folder-sidebar { position: absolute; inset: 0 auto 0 0; z-index: 90; }
      #gallery-folder-sidebar ~ [data-ui] { z-index: 91; }
      #gallery-toolbar > div:has(input) { order: 2; flex: 1 0 100%; }
      #gallery-toolbar > div:has(input) > div { width: 100%; }
      #gallery-toolbar input { width: 100%; }
      #gallery-toolbar > div:empty { display: none; }
      #gallery-brand { font-size: 22px; gap: 8px; }
      #gallery-pathbar { padding: 8px var(--header-inline-pad); }
      main { padding: 18px 16px; }
      [data-view-mode='grid'] { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      [data-gap]:not([data-gap='none']) { padding: 4px; }
      [data-gap]:not([data-gap='none']) [data-caption] { padding: 10px 2px 6px; }
      [data-gap]:not([data-gap='none']) [data-caption] > div { font-size: 8px; letter-spacing: 0; }
      [data-caption]::after { display: none; }
      footer[aria-label='Obsidian status'] { padding: 10px; font-size: 8px; letter-spacing: 0; }
      footer[aria-label='Obsidian status'] > span:last-child { display: none; }
      #gallery-empty { padding: 8px; min-height: 450px; }
      #gallery-empty [role='region'] { padding: 44px 24px 32px; }
    }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { transition: none !important; } }
  }

  
  &[data-theme-pack='minimal'] {
    --folder-header-rail-height: 64px;
    --header-inline-pad: 24px;
    --minimal-content-start: max(
      var(--header-inline-pad),
      calc(var(--folder-toggle-size) + var(--folder-toggle-inset) + 12px)
    );
    --folder-toggle-bg: transparent;
    --sidebar-width: 220px;
    #gallery-toolbar {
      min-height: 64px;
      padding: 12px var(--header-inline-pad);
      gap: 16px;
      background: var(--bg-primary);
      border-bottom: 1px solid var(--border);
      box-shadow: none;
    }
    #gallery-brand {
      font-size: 20px;
      font-weight: 500;
      letter-spacing: -.065em;
      margin-right: 16px;
    }
    #gallery-brand > span:first-child { display: none; }
    #gallery-toolbar > div:first-child { gap: 8px; }
    #gallery-toolbar input {
      width: 200px;
      background: transparent;
      border: 0;
      border-bottom: 1px solid var(--border);
      font-size: 13px;
      box-shadow: none;
    }
    #gallery-folder-sidebar {
      padding: 24px 14px;
      background: var(--bg-primary);
      border-right: 1px solid var(--border);
      box-shadow: none;
    }
    #gallery-folder-sidebar::before {
      content: 'Library';
      display: block;
      margin: 0 10px 16px;
      font-size: 11px;
      letter-spacing: .14em;
      text-transform: uppercase;
      color: var(--text-muted);
    }
    #gallery-folder-sidebar [role='treeitem'] {
      min-height: 36px;
      padding: 8px 10px;
      border: 0;
      font-size: 13px;
      font-weight: 400;
      gap: 8px;
      color: var(--text-secondary);
    }
    #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] {
      background: transparent;
      color: var(--text-primary);
      font-weight: 500;
      box-shadow: inset 2px 0 var(--text-primary);
    }
    #gallery-folder-sidebar [role='treeitem']:hover { background: var(--hover-bg); }
    #gallery-folder-sidebar [role='treeitem'] > span:empty,
    #gallery-folder-sidebar [role='treeitem'] > span:has(> svg) { display: none; }
    #gallery-folder-sidebar [role='treeitem'] > span:last-child {
      font-size: 12px;
      font-variant-numeric: tabular-nums;
      color: var(--text-muted);
    }
    #gallery-folder-divider { margin: 6px 10px 8px; }
    #gallery-pathbar {
      min-height: 64px;
      padding: 8px var(--header-inline-pad);
      align-items: center;
      background: var(--bg-primary);
      border: 0;
    }
    #gallery-pathbar > div:first-child { min-width: 0; align-items: baseline; gap: 12px; }
    #gallery-pathbar nav {
      padding: 0;
      font-size: clamp(22px, 2vw, 30px);
      letter-spacing: -.04em;
      line-height: 1.2;
    }
    #gallery-pathbar nav > span { font-weight: 400; }
    #gallery-pathbar nav button { font-size: inherit; letter-spacing: inherit; }
    #gallery-folder-count {
      font-size: 13px;
      color: var(--text-muted);
      letter-spacing: 0;
    }
    main {
      padding: 8px var(--header-inline-pad) 48px var(--minimal-content-start);
      background: var(--bg-primary);
    }
    [data-view-mode='grid'] {
      column-gap: calc(var(--gap) * 3);
      row-gap: calc(var(--gap) * 2.5);
    }
    [data-view-mode='grid'] > [data-image-start] {
      counter-reset: photograph var(--image-offset, 0);
    }
    [data-gap] {
      border: 0;
      background: transparent;
      box-shadow: none;
      counter-increment: photograph;
    }
    [data-gap]:hover { box-shadow: none; }
    [data-gap]:not([data-gap='none']) {
      display: flex;
      flex-direction: column;
      aspect-ratio: auto;
      overflow: visible;
    }
    [data-gap] > div:first-of-type {
      background: color-mix(in srgb, var(--text-primary) 5%, transparent);
    }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative;
      inset: auto;
      aspect-ratio: 1;
    }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: static;
      margin: 0;
      padding: 10px 0 0;
      min-height: 0;
      background: transparent;
      display: flex;
      align-items: baseline;
      gap: 10px;
    }
    [data-gap]:not([data-gap='none']) [data-caption]::before {
      content: counter(photograph, decimal-leading-zero);
      font-size: 11px;
      color: var(--text-muted);
      font-variant-numeric: tabular-nums;
      letter-spacing: .02em;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div {
      color: var(--text-secondary);
      font-size: 12px;
      font-weight: 400;
      letter-spacing: normal;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div:last-child:not(:first-child) {
      margin-left: auto;
      flex-shrink: 0;
      font-size: 11px;
      color: var(--text-muted);
    }
    [data-gap][data-selected='true'] {
      outline: 2px solid var(--accent);
      outline-offset: 4px;
      box-shadow: none;
    }
    [data-view-mode='list'] [data-selected] {
      border: 0;
      border-bottom: 1px solid var(--border);
      padding: 18px 0;
      background: transparent;
    }
    [data-view-mode='table'] { border-top: 1px solid var(--border); }
    aside[role='dialog'] {
      background: var(--bg-primary);
      border-left: 1px solid var(--border);
      box-shadow: -16px 0 48px #00000008;
      padding: 30px;
    }
    aside[role='dialog']:not([data-open='true']) { box-shadow: none; }
    aside[role='dialog'] h2 { font-weight: 400; letter-spacing: -.04em; font-size: 26px; }
    aside[role='dialog'] h3 { font-size: 11px; letter-spacing: .16em; font-weight: 400; }
    aside[role='dialog'] [data-ui='button'] { min-height: 28px; }
    #gallery-empty [role='region'] { background: transparent; border: 0; box-shadow: none; }
    #gallery-empty h1 { font-weight: 400; letter-spacing: -.06em; }
    #gallery-empty #empty-gallery-mark { background: transparent; box-shadow: none; color: var(--text-primary); }
    #gallery-lightbox { background: #111; }
    #gallery-lightbox #lightbox-print,
    #gallery-lightbox #lightbox-print > img,
    #gallery-lightbox #lightbox-print > canvas {
      border: 0;
      outline: none;
      box-shadow: none;
      background: transparent;
    }
    #gallery-lightbox #lightbox-print::before,
    #gallery-lightbox #lightbox-print::after {
      content: none;
    }
    #gallery-lightbox :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber) {
      background: #111;
      border: 0;
      border-radius: 0;
      box-shadow: none;
      backdrop-filter: none;
    }
    #gallery-lightbox #lightbox-toolbar { padding: 20px 28px; border-bottom: 1px solid #ffffff20; }
    #gallery-lightbox #lightbox-filmstrip { border-top: 1px solid #ffffff20; }
    #gallery-lightbox #slideshow-controls {
      gap: 8px;
      padding: 8px 12px;
      background: #111;
      border: 0;
      box-shadow: none;
    }
    #gallery-lightbox #slideshow-controls [data-ui='button'] {
      min-width: 32px;
      height: 32px;
      padding: 4px 6px;
      font-size: 11px;
      font-variant-numeric: tabular-nums;
    }
    #gallery-lightbox #slideshow-controls [role='progressbar'] {
      width: 48px;
      height: 1px;
      margin-left: 8px;
      background: #ffffff30;
    }
    #gallery-lightbox #slideshow-controls [role='progressbar'] > div { background: #fff; }
    #gallery-lightbox { --focus-ring: #ffffff; }
    input:focus-visible, [tabindex]:focus-visible,
    [data-selected]:has(> [data-card-open]:focus-visible) {
      outline: 1px solid var(--focus-ring);
      outline-offset: 3px;
      box-shadow: none;
    }
    #gallery-lightbox #lightbox-print:focus,
    #gallery-lightbox #lightbox-print:focus-visible,
    #gallery-lightbox #lightbox-print > :is(img, canvas):focus,
    #gallery-lightbox #lightbox-print > :is(img, canvas):focus-visible {
      outline: none;
      box-shadow: none;
    }
    @media (max-width: 1100px) {
      #gallery-toolbar { gap: 12px; }
      #gallery-brand { margin-right: 12px; }
      #gallery-pathbar { flex-wrap: wrap; gap: 16px; }
      main { padding-bottom: 32px; }
      [data-view-mode='grid'] { column-gap: calc(var(--gap) * 2); row-gap: calc(var(--gap) * 2); }
    }
    @media (max-width: 640px) {
      --header-inline-pad: 16px;
      #gallery-toolbar { min-height: 56px; padding: 10px var(--header-inline-pad); flex-wrap: wrap; gap: 10px; overflow: visible; }
      #gallery-brand { font-size: 19px; margin-right: 16px; }
      #gallery-toolbar input { width: 160px; }
      #gallery-toolbar > div:empty { display: none; }
      #gallery-workspace { position: relative; }
      --sidebar-width: 160px;
      #gallery-workspace > div:has(> #gallery-folder-sidebar) {
        position: absolute;
        inset: 0 auto 0 0;
        z-index: 20;
      }
      #gallery-folder-sidebar { padding: 30px 12px; }
      --folder-header-rail-height: 56px;
      #gallery-pathbar { min-height: 56px; padding: 8px var(--header-inline-pad); gap: 12px; }
      #gallery-pathbar > div:last-child { flex-wrap: wrap; }
      main { padding: 8px var(--header-inline-pad) 28px; }
      [data-view-mode='grid'] { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--gap) * 2) var(--gap); }
      [data-gap]:not([data-gap='none']) [data-caption] { gap: 6px; padding-top: 8px; }
    }
    @media (prefers-reduced-motion: reduce) {
      &, *, *::before, *::after { transition: none; }
    }
  }

  display: flex;
  flex-direction: column;
  background: var(--bg-primary);
  background-image: var(--app-bg-image);
  background-size: var(--bg-size);
  color: var(--text-primary);
  font-family: var(--font-ui);

  a {
    color: var(--accent);
    text-decoration: none;
  }

  :where(input, select, textarea) {
    font-family: inherit;
    font-size: inherit;
    outline: none;
  }

  :where(input, select, textarea):focus-visible {
    box-shadow: 0 0 0 3px var(--focus-ring);
  }

  ::selection {
    background: var(--accent-soft);
    color: var(--text-primary);
  }

  /* Keep the native thumb independent of main-thread grid rendering. */
  #gallery-main {
    scrollbar-color: var(--scrollbar-thumb) transparent;
    scrollbar-width: thin;
  }
  :where(:not(#gallery-main))::-webkit-scrollbar { width: 8px; height: 8px; }
  :where(:not(#gallery-main))::-webkit-scrollbar-track { background: transparent; }
  :where(:not(#gallery-main))::-webkit-scrollbar-thumb {
    background: var(--scrollbar-thumb);
    border-radius: var(--radius-round);
  }
  :where(:not(#gallery-main))::-webkit-scrollbar-thumb:hover { background: var(--accent); }

  &[data-theme-pack='terminal'] {
    letter-spacing: 0.01em;
  }

  &[data-theme-pack='terminal'][data-theme-mode='light'] main {
    background-color: #f4f6ef;
    background-image:
      linear-gradient(rgba(15, 107, 58, 0.055) 50%, transparent 50%),
      linear-gradient(90deg, rgba(15, 107, 58, 0.03) 1px, transparent 1px);
    background-size: 100% 4px, 22px 22px;
  }

  &[data-theme-pack='terminal'] input {
    border-radius: 0;
  }

  &[data-theme-pack='terminal'] [data-terminal-bracket='true'] {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.25em;
  }

  &[data-theme-pack='terminal'] [data-terminal-bracket='true']::before {
    content: '[';
    color: var(--text-muted);
  }

  &[data-theme-pack='terminal'] [data-terminal-bracket='true']::after {
    content: ']';
    color: var(--text-muted);
  }

  &[data-theme-pack='polaroid'][data-theme-mode='light'] {
    background-color: #eadfcf;
    background-image: radial-gradient(
      circle at 50% 10%,
      rgba(255, 255, 255, 0.44),
      transparent 34%
    );
  }
`,nj=({children:e,pack:t,mode:n,includeAtmosphere:r=!1,bindDocument:i=!1,css:a=``})=>W(`div`,{ref:e=>{uD(),xf(),mD(),i&&hD();let t=sD(e);return()=>{t(),i&&vD()}},...X.provide(()=>TA(t)),...tE.provide(()=>EA(n)),"attr:data-theme-pack":()=>TA(t),"attr:data-theme-mode":()=>EA(n),"attr:data-glass-animation":a0,"attr:data-glass-refraction":ej,style:()=>{let e={...wA,...CA(TA(t),EA(n))};return i&&_D(e),e},css:`
      ${tj}${a}
    `},r?W(cE,null):null,W(EE,null),e),rj=({children:e})=>W(nj,{includeAtmosphere:!0,bindDocument:!0,css:`
      height: 100vh;
      height: 100dvh;
      overflow: hidden;
    `},W(`a`,{href:`#gallery-main`,css:`
        ${rf}
        &:focus {
          position: fixed;
          top: 12px;
          left: 12px;
          z-index: 2000;
          width: auto;
          height: auto;
          margin: 0;
          padding: 10px 14px;
          clip: auto;
          overflow: visible;
          white-space: nowrap;
          background: var(--accent);
          color: var(--accent-contrast);
          border-radius: var(--radius-sm);
          font-size: 14px;
          font-weight: 600;
          text-decoration: none;
          box-shadow: var(--glow);
        }
      `},`Skip to gallery`),e,W(nE,null),W(eD,null)),ij=`
  padding: 8px 12px;
  border: var(--border-width) var(--control-border-style) var(--border);
  border-radius: var(--radius-sm);
  background: var(--input-bg);
  color: var(--text-primary);
  font-size: 13px;
  outline: none;

  &:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--focus-ring);
  }

  &::placeholder {
    color: var(--text-secondary);
  }
`,$=`
  width: 1em;
  height: 1em;
`,aj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:rect`,{x:`4`,y:`5`,width:`16`,height:`14`,rx:`2`}),W(`svg:path`,{d:`M8 13l2.5-2.5 3 3 1.5-1.5 3 3`}),W(`svg:circle`,{cx:`15.5`,cy:`8.5`,r:`1.2`})),oj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:rect`,{x:`4`,y:`4`,width:`6`,height:`6`,rx:`1`}),W(`svg:rect`,{x:`14`,y:`4`,width:`6`,height:`6`,rx:`1`}),W(`svg:rect`,{x:`4`,y:`14`,width:`6`,height:`6`,rx:`1`}),W(`svg:rect`,{x:`14`,y:`14`,width:`6`,height:`6`,rx:`1`})),sj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:line`,{x1:`9`,y1:`6`,x2:`20`,y2:`6`}),W(`svg:line`,{x1:`9`,y1:`12`,x2:`20`,y2:`12`}),W(`svg:line`,{x1:`9`,y1:`18`,x2:`20`,y2:`18`}),W(`svg:circle`,{cx:`5`,cy:`6`,r:`1`}),W(`svg:circle`,{cx:`5`,cy:`12`,r:`1`}),W(`svg:circle`,{cx:`5`,cy:`18`,r:`1`})),cj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:rect`,{x:`4`,y:`5`,width:`16`,height:`14`,rx:`1.5`}),W(`svg:line`,{x1:`4`,y1:`10`,x2:`20`,y2:`10`}),W(`svg:line`,{x1:`4`,y1:`15`,x2:`20`,y2:`15`}),W(`svg:line`,{x1:`10`,y1:`5`,x2:`10`,y2:`19`}),W(`svg:line`,{x1:`15`,y1:`5`,x2:`15`,y2:`19`})),lj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.9`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:circle`,{cx:`12`,cy:`12`,r:`8.5`}),W(`svg:line`,{x1:`12`,y1:`11`,x2:`12`,y2:`16`}),W(`svg:circle`,{cx:`12`,cy:`8`,r:`0.6`,fill:`currentColor`,stroke:`none`})),uj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`currentColor`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M8 5.5v13l10-6.5z`})),dj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`currentColor`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M7 5h4v14H7zM13 5h4v14h-4z`})),fj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.9`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:circle`,{cx:`10.5`,cy:`10.5`,r:`5.5`}),W(`svg:line`,{x1:`15`,y1:`15`,x2:`20`,y2:`20`})),pj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M4 6h16`}),W(`svg:path`,{d:`M7 12h10`}),W(`svg:path`,{d:`M10 18h4`})),mj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.7`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M9.6 3.9c.1-.5.6-.9 1.1-.9h2.6c.5 0 1 .4 1.1.9l.2 1.3c.1.4.3.7.6.9l.3.2c.3.2.7.3 1.1.1l1.2-.5c.5-.2 1.1 0 1.4.5l1.3 2.2c.3.5.2 1.1-.3 1.4l-1 .8c-.3.2-.4.6-.4 1v.4c0 .4.1.7.4 1l1 .8c.4.4.6 1 .3 1.4l-1.3 2.2c-.3.5-.9.7-1.4.5l-1.2-.5c-.4-.1-.8-.1-1.1.1l-.3.2c-.3.2-.6.5-.6.9l-.2 1.3c-.1.5-.6.9-1.1.9h-2.6c-.5 0-1-.4-1.1-.9l-.2-1.3c-.1-.4-.3-.7-.6-.9l-.3-.2c-.3-.2-.7-.3-1.1-.1l-1.2.5c-.5.2-1.1 0-1.4-.5l-1.3-2.2c-.3-.5-.2-1.1.3-1.4l1-.8c.3-.2.4-.6.4-1v-.4c0-.4-.1-.7-.4-1l-1-.8c-.4-.4-.6-1-.3-1.4l1.3-2.2c.3-.5.9-.7 1.4-.5l1.2.5c.4.1.8.1 1.1-.1l.3-.2c.3-.2.6-.5.6-.9l.2-1.3z`}),W(`svg:circle`,{cx:`12`,cy:`12`,r:`3`})),hj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:circle`,{cx:`12`,cy:`12`,r:`4.5`}),W(`svg:line`,{x1:`12`,y1:`3`,x2:`12`,y2:`5`}),W(`svg:line`,{x1:`12`,y1:`19`,x2:`12`,y2:`21`}),W(`svg:line`,{x1:`4.2`,y1:`4.2`,x2:`5.6`,y2:`5.6`}),W(`svg:line`,{x1:`18.4`,y1:`18.4`,x2:`19.8`,y2:`19.8`}),W(`svg:line`,{x1:`3`,y1:`12`,x2:`5`,y2:`12`}),W(`svg:line`,{x1:`19`,y1:`12`,x2:`21`,y2:`12`}),W(`svg:line`,{x1:`4.2`,y1:`19.8`,x2:`5.6`,y2:`18.4`}),W(`svg:line`,{x1:`18.4`,y1:`5.6`,x2:`19.8`,y2:`4.2`})),gj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M20.5 14.5A7.7 7.7 0 0 1 9.5 3.5 8.8 8.8 0 1 0 20.5 14.5z`})),_j=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M3.5 7.5h6l2 2h9v8.5a2 2 0 0 1-2 2h-15z`}),W(`svg:path`,{d:`M3.5 7.5v-2h5.5l2 2`})),vj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M3.5 7.5h6l2 2h9v8.5a2 2 0 0 1-2 2h-15z`}),W(`svg:path`,{d:`M3.5 7.5v-2h5.5l2 2`}),W(`svg:path`,{d:`M8 15h8`})),yj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`2`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M9 6l6 6-6 6`})),bj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`2`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M15 6l-6 6 6 6`})),xj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:rect`,{x:`4`,y:`5`,width:`16`,height:`14`,rx:`2`}),W(`svg:line`,{x1:`9.5`,y1:`5`,x2:`9.5`,y2:`19`})),Sj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`2`,"attr:stroke-linecap":`round`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M6 6l12 12`}),W(`svg:path`,{d:`M18 6L6 18`})),Cj=({filled:e})=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:e?`currentColor`:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M20.4 5.8a5.1 5.1 0 0 0-7.2 0L12 7l-1.2-1.2a5.1 5.1 0 0 0-7.2 7.2L12 21l8.4-8a5.1 5.1 0 0 0 0-7.2z`})),wj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`2.2`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M5 12.5l4.3 4.3L19 7`})),Tj=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:rect`,{x:`4.5`,y:`4.5`,width:`15`,height:`15`,rx:`3`})),Ej=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.9`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M12 4v10`}),W(`svg:path`,{d:`M8 10l4 4 4-4`}),W(`svg:path`,{d:`M5 19h14`})),eM=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:rect`,{x:`5`,y:`5`,width:`11`,height:`11`,rx:`1.5`}),W(`svg:rect`,{x:`8`,y:`8`,width:`11`,height:`11`,rx:`1.5`}),W(`svg:path`,{d:`M8.5 14.5l2-2 1.5 1.5 2.5-2.5 1.5 1.5`})),tM=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`2.2`,"attr:stroke-linecap":`round`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M6 12h12`})),nM=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`2.2`,"attr:stroke-linecap":`round`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M12 6v12`}),W(`svg:path`,{d:`M6 12h12`})),rM=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M8 4H4v4`}),W(`svg:path`,{d:`M16 4h4v4`}),W(`svg:path`,{d:`M20 16v4h-4`}),W(`svg:path`,{d:`M4 16v4h4`}),W(`svg:rect`,{x:`8`,y:`8`,width:`8`,height:`8`,rx:`1`})),iM=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.9`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M8 4H4v4`}),W(`svg:path`,{d:`M16 4h4v4`}),W(`svg:path`,{d:`M20 16v4h-4`}),W(`svg:path`,{d:`M4 16v4h4`})),aM=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.9`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M8 18V6`}),W(`svg:path`,{d:`M4 10l4-4 4 4`}),W(`svg:path`,{d:`M15 8h5`}),W(`svg:path`,{d:`M15 13h4`}),W(`svg:path`,{d:`M15 18h2`})),oM=()=>W(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.9`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M8 6v12`}),W(`svg:path`,{d:`M4 14l4 4 4-4`}),W(`svg:path`,{d:`M15 8h2`}),W(`svg:path`,{d:`M15 13h4`}),W(`svg:path`,{d:`M15 18h5`})),sM=()=>W(`svg:svg`,{viewBox:`0 0 40 40`,width:`40`,height:`40`,fill:`none`,"attr:aria-hidden":`true`},W(`svg:path`,{d:`M8 6h24l4 22H4L8 6Z`,fill:`#f5eedb`,stroke:`#b9ad93`}),W(`svg:rect`,{x:`9`,y:`9`,width:`22`,height:`15`,rx:`2`,fill:`#30332f`}),W(`svg:rect`,{x:`11`,y:`11`,width:`5`,height:`3`,rx:`0.5`,fill:`#c6d5ce`}),W(`svg:circle`,{cx:`23`,cy:`17`,r:`6`,fill:`#171d1d`,stroke:`#929a90`}),W(`svg:circle`,{cx:`23`,cy:`17`,r:`3.2`,fill:`#426269`}),W(`svg:circle`,{cx:`22`,cy:`16`,r:`1`,fill:`#c6ded6`}),W(`svg:circle`,{cx:`12`,cy:`20`,r:`2`,fill:`#d95445`}),W(`svg:path`,{d:`M17 24v5`,stroke:`#df654b`,"attr:stroke-width":`2`}),W(`svg:path`,{d:`M19 24v5`,stroke:`#e8b546`,"attr:stroke-width":`2`}),W(`svg:path`,{d:`M21 24v5`,stroke:`#77a089`,"attr:stroke-width":`2`}),W(`svg:path`,{d:`M23 24v5`,stroke:`#6598b5`,"attr:stroke-width":`2`}),W(`svg:rect`,{x:`4`,y:`28`,width:`32`,height:`5`,rx:`1.5`,fill:`#30332f`}),W(`svg:path`,{d:`M12 30h16l2 8H10l2-8Z`,fill:`#fff9ed`,stroke:`#b9ad93`}),W(`svg:path`,{d:`M14 31h12l1 4H13l1-4Z`,fill:`#88a49a`})),cM=`380px`,lM=`300px`,uM=`300px`,dM=`0.3s cubic-bezier(0.4, 0, 0.2, 1)`,fM=(e,t)=>e?cM:t?lM:`0px`,pM=e=>e===`glass`?`12px`:`0px`,mM=(e,t,n)=>{let r=fM(e,t);return r===`0px`?n:n===`0px`?r:`calc(2 * ${n} + ${r})`},hM=`
  position: fixed;
  top: 0;
  right: 0;
  height: 100dvh;
  max-width: 100%;
  background: var(--bg-secondary);
  border-left: var(--border-width) var(--border-style) var(--border);
  z-index: 1000;
  transform: translateX(calc(100% + var(--panel-end-gap, 0px)));
  transition: transform ${dM}, box-shadow ${dM};
  overflow-y: auto;
  padding: 20px;
  box-shadow: none;
  background-color: var(--panel-bg);
  background-image: var(--surface-bg-image);
  background-size: var(--surface-bg-size);
  backdrop-filter: var(--panel-backdrop-filter);
  clip-path: var(--surface-clip-path);

  &[data-open='true'] {
    transform: translateX(0);
    box-shadow: -18px 0 48px var(--shadow-strong);
  }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`,gM=`
  display: contents;
  ${X.container(`glass`)} {
    display: block;
    min-height: 0;
    overflow: auto;
    padding: 12px;
    transform: translateZ(0);
  }
`,_M=`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  @container ${X.style(`retroOs`)} and ${tE.style(`light`)} {
    --text-primary: #fff;
    --text-muted: #fff;
    background: var(--retro-title);
    padding: 3px;
    margin: -15px -15px 20px;
    gap: 8px;
  }
`,vM=({label:e,closeLabel:t,open:n,onClose:r,width:i,css:a,closeCss:o,heading:s,children:c})=>W(`aside`,{role:`dialog`,"aria-modal":`true`,"aria-label":e,"aria-hidden":()=>!Sf(n),"prop:inert":()=>!Sf(n),"attr:data-open":()=>String(Sf(n)),ref:aD(`panel`),css:`
      ${hM}
      width: ${i};
      ${a??``}
    `},W(`div`,{css:gM},W(`div`,{css:_M},s??W(`h2`,{css:`
              font-size: 16px;
              font-weight: 600;
              color: var(--text-primary);
            `},e),W(G,{label:t,onClick:r,css:o},W(Sj,null))),c)),yM=()=>W(vM,{label:`Filters`,closeLabel:`Close filters`,open:Tb,onClose:()=>Tb.set(!1),width:lM},W(`div`,{css:`margin-bottom: 16px;`},W(`input`,{type:`search`,placeholder:`Search by filename...`,"aria-label":`Search by filename`,"model:value":nv,css:`
          width: 100%;
          ${ij}
        `})),W(`h3`,{css:`
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-secondary);
        margin-bottom: 8px;
      `},`File Types`),W(`div`,{css:`
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: calc(6px + var(--shadow-clearance, 0px));
        margin-bottom: 16px;
      `},W(wf,{label:`All types`,selected:()=>tv().size===0,onClick:dv,css:`grid-column: 1 / -1;`}),T0.map(e=>W(wf,{label:e.label,selection:`checked`,selected:()=>tv().has(e.ext),onClick:()=>uv(e.ext),css:`min-width: 0; padding-inline: 6px;`}))),W(`h3`,{css:`
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-secondary);
        margin-bottom: 8px;
      `},`File Size (KB)`),W(`div`,{css:`display: flex; gap: 8px; margin-bottom: 16px;`},W(`input`,{type:`number`,placeholder:`Min`,"aria-label":`Minimum file size in KB`,value:cv,"on:input":e=>pv(Number(e.currentTarget.value)),css:`
          width: 50%;
          ${ij}
        `}),W(`input`,{type:`number`,placeholder:`Max`,"aria-label":`Maximum file size in KB`,value:lv,"on:input":e=>{let t=e.currentTarget.value;mv(t===``?null:Number(t))},css:`
          width: 50%;
          ${ij}
        `})),W(`div`,{css:`margin-bottom: 16px;`},W(Tf,{label:`Include Subfolders`,checked:rv,onToggle:rv.toggle})),W(Cf,{appearance:`quiet`,label:`Clear All Filters`,onClick:fv,css:`width: 100%;`})),bM=()=>W(`div`,{"aria-hidden":`true`,css:`display: none;`,ref:()=>(_b(),ES())}),xM=()=>W(`nav`,{"aria-label":`Folder path`,css:`
      display: flex;
      align-items: center;
      gap: 2px;
      font-size: 14px;
      padding: 6px 0;
      overflow-x: auto;
      white-space: nowrap;
      min-height: 32px;
    `},()=>{let e=lT();if(e.length===0)return W(`span`,{css:`color: var(--text-muted);`},`No folder`);let t=[];return e.forEach((n,r)=>{let i=r===e.length-1;r>0&&t.push(W(`span`,{css:`color: var(--text-muted); margin: 0 4px; user-select: none;`},`/`)),t.push(i?W(`span`,{css:`color: var(--text-primary); font-weight: 600;`},n.name):W(Cf,{appearance:`quiet`,label:n.name,onClick:()=>TS(n),size:`sm`,css:`padding: 2px 4px; min-height: 24px;`}))}),t}),SM=`
  display: none;
  ${X.container(`bauhaus`)} {
      display: block;
      position: absolute;
      inset: 24px 0 24px 55%;
      overflow: hidden;
      border-left: 1px solid var(--text-primary);
      background: var(--bg-secondary);

      > span {
        position: absolute;
        display: block;
        transition: transform 450ms cubic-bezier(0.2, 0.8, 0.2, 1);
      }
      > span:first-child {
        width: 68%;
        aspect-ratio: 1;
        top: 6%;
        left: 9%;
        border-radius: 50%;
        background: var(--bauhaus-red);
      }
      > span:nth-child(2) {
        width: 78%;
        height: 74%;
        top: 9%;
        right: -12%;
        background: var(--bauhaus-yellow);
        clip-path: polygon(50% 0, 100% 100%, 0 100%);
      }
      > span:nth-child(3) {
        width: 53%;
        height: 44%;
        bottom: 9%;
        left: 0;
        background: var(--bauhaus-blue);
      }
      > span:nth-child(4) {
        width: 36%;
        height: 23%;
        bottom: 12%;
        right: 0;
        background: repeating-linear-gradient(
          0deg,
          var(--text-primary) 0 2px,
          transparent 2px 10px
        );
      }
      > span:last-child {
        bottom: 0;
        right: 0;
        padding: 6px 0 0 12px;
        color: var(--text-primary);
        background: var(--bg-primary);
        font-size: 9px;
        font-weight: 700;
        letter-spacing: 0.16em;
      }
      &:hover > span:first-child {
        transform: translate(8px, -6px);
      }
      &:hover > span:nth-child(2) {
        transform: translate(-8px, 0);
      }
      &:hover > span:nth-child(3) {
        transform: translateY(8px);
      }
      &:hover > span:nth-child(4) {
        transform: translateX(-12px);
      }
      @media (prefers-reduced-motion: reduce) {
        > span {
          transition: none;
        }
        &:hover > span {
          transform: none;
        }
      }
      @media (max-width: 600px) {
        position: relative;
        inset: auto;
        width: 100%;
        height: 220px;
        border-left: 0;
        grid-row: 5;
        margin-top: 12px;
        > span:first-child {
          width: 48%;
          left: 13%;
          top: 8%;
        }
        > span:nth-child(2) {
          width: 58%;
          right: 0;
        }
        > span:nth-child(3) {
          width: 36%;
          left: 5%;
        }
      }
  }
`,CM=`
  display: none;
  ${X.container(`bauhaus`)} {
      display: block;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.18em;
      color: var(--text-primary);
  }
`,wM=`
  display: none;
  ${X.container(`bauhaus`)} {
      display: flex;
      flex-direction: column;
      gap: 18px;
      flex-shrink: 0;
      margin: auto 12px 18px;
      padding-top: 56px;
      user-select: none;
      color: var(--text-primary);
  }
`,TM=`
  display: flex;
  align-items: end;
  height: 54px;
  > span {
    display: block;
    width: 54px;
    height: 54px;
  }
  > span:nth-child(1) {
    background: var(--bauhaus-red);
    border-radius: 50%;
  }
  > span:nth-child(2) {
    background: var(--bauhaus-yellow);
    clip-path: polygon(50% 0, 100% 100%, 0 100%);
    margin-left: -9px;
  }
  > span:nth-child(3) {
    background: var(--bauhaus-blue);
    width: 38px;
    height: 38px;
    margin-left: -5px;
  }
`,EM=()=>W(rl,null,W(`div`,{"attr:aria-hidden":`true`,css:SM},W(`span`,null),W(`span`,null),W(`span`,null),W(`span`,null),W(`span`,null,`FORM / COLOR / LIGHT`)),W(`span`,{css:CM},`A space for seeing.`)),eN=()=>W(`div`,{"attr:aria-hidden":`true`,css:wM},W(`div`,{css:TM},W(`span`,null),W(`span`,null),W(`span`,null)),W(`span`,{css:`
        font-size: 44px;
        line-height: 0.88;
        letter-spacing: -0.065em;
        font-weight: 900;
      `},`Look`,W(`br`,null),`closer.`),W(`span`,{css:`
        font-size: 9px;
        letter-spacing: 0.13em;
        font-weight: 700;
        border-top: 1px solid var(--text-primary);
        padding-top: 12px;
      `},`THERE’S MORE TO SEE.`)),tN=()=>{let e=f9(),t=e?`empty-gallery-description`:`empty-gallery-description empty-gallery-browser-support`;return W(`div`,{id:`gallery-empty`,css:`
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 100%;
        padding: clamp(20px, 5vw, 48px);
        color: var(--text-secondary);
        position: relative;
        isolation: isolate;

        &::before,
        &::after {
          content: '';
          position: absolute;
          width: min(280px, 70%);
          height: 280px;
          border-radius: var(--radius-round);
          filter: blur(18px);
          opacity: 0.8;
          pointer-events: none;
        }

        &::before {
          right: 14%;
          top: 14%;
          background: radial-gradient(
            circle,
            var(--hero-glow-1),
            transparent 68%
          );
        }

        &::after {
          left: 14%;
          bottom: 12%;
          background: radial-gradient(
            circle,
            var(--hero-glow-2),
            transparent 68%
          );
        }
      `},W(`div`,{role:`region`,ref:aD(`panel`),"attr:aria-labelledby":`empty-gallery-title`,"attr:aria-describedby":t,css:`
          width: min(560px, 100%);
          flex-shrink: 0;
          padding: clamp(28px, 6vw, 48px);
          border: max(var(--border-width), 1px) var(--border-style)
            var(--border-strong);
          border-radius: var(--radius-xl);
          background-color: var(--surface-strong);
          background-image:
            var(--surface-bg-image),
            linear-gradient(135deg, var(--surface-strong), var(--bg-elevated));
          background-size: var(--surface-bg-size), auto;
          box-shadow:
            var(--glow),
            0 28px 90px var(--shadow-strong);
          backdrop-filter: var(--panel-backdrop-filter);
          clip-path: var(--surface-clip-path);
          display: grid;
          justify-items: center;
          gap: 20px;
          position: relative;
          overflow: hidden;

          &::before {
            content: '';
            position: absolute;
            inset: 0;
            border-radius: inherit;
            background: linear-gradient(
              135deg,
              rgba(255, 255, 255, 0.1),
              transparent 44%
            );
            pointer-events: none;
          }

          > * {
            position: relative;
            z-index: 1;
          }
        `},W(EM,null),W(`div`,{id:`empty-gallery-mark`,"attr:aria-hidden":`true`,css:`
            width: 88px;
            height: 88px;
            border-radius: var(--radius-lg);
            background:
              radial-gradient(
                circle at 28% 20%,
                var(--hero-glow-1),
                transparent 45%
              ),
              linear-gradient(135deg, var(--accent), var(--accent-hover));
            color: var(--accent-contrast);
            display: grid;
            place-items: center;
            font-size: 40px;
            box-shadow:
              var(--glow),
              0 18px 42px var(--shadow);
            user-select: none;
          `},W(aj,null)),W(`h2`,{id:`empty-gallery-title`,css:`
            font-size: clamp(30px, 6vw, 42px);
            line-height: 1.1;
            font-weight: 800;
            letter-spacing: -0.045em;
            color: var(--text-primary);
            margin: 0;
            text-align: center;
            text-wrap: balance;
          `},`Your images, polished fast`),W(`p`,{id:`empty-gallery-description`,css:`
            font-size: clamp(16px, 2.4vw, 18px);
            margin: 0;
            text-align: center;
            max-width: 440px;
            line-height: 1.6;
            color: var(--text-secondary);
            text-wrap: pretty;
          `},`Open a folder to browse, filter, favorite, and inspect local images in a focused Reatom-powered gallery.`),e?null:W(`div`,{id:`empty-gallery-browser-support`,role:`alert`,css:`
              max-width: 440px;
              padding: 12px 14px;
              border: var(--border-width) var(--control-border-style)
                var(--accent);
              border-radius: var(--radius-md);
              background: var(--accent-soft);
              color: var(--text-primary);
              font-size: 13px;
              line-height: 1.5;
              text-align: center;
            `},`File System Access is unavailable in this browser. Open the gallery in Chrome, Edge, or another Chromium-based browser to choose local folders.`),W(Cf,{label:`Open Folder`,onClick:()=>vw(),disabled:!e,size:`lg`,title:e?`Open a local image folder`:`File System Access is unavailable in this browser`,describedBy:t,css:`min-width: 152px;`})))},nN={offset:P(0,`gallery.list.offset`),limit:P(1/0,`gallery.list.limit`)},rN=(e,t)=>yi(e,nN,t),iN=es(`(max-width: 760px)`),aN=_a(!1,`folderTree.compactVisible`),oN=()=>iN()?aN:sT,sN=F(()=>oN()(),`folderTree.visible`),cN=`
  display: flex;
  height: 100%;
  position: relative;
  @media (max-width: 760px) {
    position: absolute;
    inset: 0 auto 0 0;
    z-index: 20;
  }
`,lN=`
  display: flex;
  flex-direction: column;
  width: var(--sidebar-width, 240px);
  min-width: var(--sidebar-width, 240px);
  background-color: var(--panel-bg);
  background-image: var(--surface-bg-image);
  background-size: var(--surface-bg-size);
  border-right: var(--border-width) var(--border-style) var(--border);
  overflow-y: auto;
  overflow-x: hidden;
  padding: 10px;
  transition: opacity 180ms ease-out;
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
  margin-left: calc(-1 * var(--sidebar-width, 240px));
  opacity: 0;
  box-shadow: 12px 0 32px var(--shadow);
  backdrop-filter: var(--panel-backdrop-filter);
  clip-path: var(--surface-clip-path);
  &[data-open='true'] {
    margin-left: 0;
    opacity: 1;
  }
  ${X.container(`polaroid`)} {
      [role='group'] {
        padding-left: 0;
        display: flow-root;
      }
      [role='group'] [role='group'] {
        margin-left: 3px;
      }
    }
`,uN=`
  position: absolute;
  top: calc((var(--folder-header-rail-height, 40px) - var(--folder-toggle-size, 32px)) / 2);
  left: 8px;
  z-index: 10;
  width: var(--folder-toggle-size, 32px);
  height: var(--folder-toggle-size, 32px);
  isolation: isolate;
  &[data-ui='button'][data-ui-role][data-ui-surface] {
    --_bg: var(--folder-toggle-bg, var(--bg-elevated));
    --_hover-bg: var(--bg-tertiary);
    --_press-bg: var(--bg-tertiary);
    --_shadow: none;
    --_image: none;
  }
  &[aria-expanded='true'] {
    left: calc(var(--sidebar-width, 240px) + var(--folder-toggle-inset, 8px));
  }
`,dN=`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  cursor: pointer;
  border-radius: var(--radius-sm);
  transition:
    background-color 180ms ease-out,
    color 180ms ease-out,
    box-shadow 180ms ease-out;
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
  color: var(--text-secondary);
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  &:hover {
    background: var(--hover-bg);
    color: var(--text-primary);
  }
`,fN=`
  background: none;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  padding: 0;
  width: 16px;
  height: 16px;
  font-size: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: transform 180ms ease-out;
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`,pN=({row:e,depth:t})=>{let{expanded:n,isSelected:r,hasChildren:i,name:a}=e;return W(`div`,{role:`group`,"aria-label":a,css:`
        padding-left: ${t>0&&t<=5?12:0}px;
      `},W(`div`,{role:`treeitem`,"aria-label":e.label,"aria-selected":r,"aria-expanded":()=>i()?n():void 0,tabindex:0,"on:click":e.select,...of(e.select),"data-selected":r,css:`
          ${dN}
          &:focus-visible {
            outline: 3px solid var(--focus-ring);
            outline-offset: 2px;
          }
          &[data-selected='true'] {
            background: var(--active-bg);
            color: var(--accent);
            box-shadow: inset 0 0 0 var(--border-width) var(--card-border);
          }
        `},()=>i()?W(`button`,{type:`button`,"on:click":t=>{t.stopPropagation(),e.toggle()},"aria-label":()=>n()?`Collapse ${a()}`:`Expand ${a()}`,"data-expanded":n,css:`
                ${fN}
                &[data-expanded='true'] {
                  transform: rotate(90deg);
                }
              `},W(yj,null)):W(`span`,{css:`width: 16px; flex-shrink: 0;`}),W(`span`,{css:`flex-shrink: 0; font-size: 15px;`},W(_j,null)),W(`span`,{title:a,css:`
            overflow: hidden;
            text-overflow: ellipsis;
            flex: 1;
            min-width: 0;
          `},a),W(`span`,{css:`color: var(--text-muted); font-size: 11px; flex-shrink: 0;`},e.count)),()=>!n()||!i()?null:W(`div`,null,fi(rN(e.children,`folderTree.${e.path}.rows`),e=>W(pN,{row:e,depth:t+1}))))},mN=()=>W(`div`,{css:cN},W(`div`,{id:`gallery-folder-sidebar`,"data-open":sN,"prop:inert":()=>!sN(),ref:aD(`panel`),css:lN},W(`div`,{role:`tree`,"aria-label":`Folders`},W(`div`,{role:`treeitem`,"aria-selected":uT,tabindex:0,"on:click":()=>TS(null),...of(()=>TS(null)),"data-selected":uT,css:`
            ${dN}
            font-weight: 600;
            margin-bottom: 4px;
            &:focus-visible {
              outline: 3px solid var(--focus-ring);
              outline-offset: 2px;
            }
            &[data-selected='true'] {
              background: var(--active-bg);
              color: var(--accent);
              box-shadow: inset 0 0 0 var(--border-width) var(--card-border);
            }
          `},W(`span`,{css:`font-size: 15px;`},W(vj,null)),W(`span`,{"attr:data-folder-name":()=>J()?.name??`All folders`},`All folders`)),W(`div`,{id:`gallery-folder-divider`,css:`height: 1px; background: var(--border); margin: 6px 0 10px;`}),()=>{let e=Tw();return e?W(pN,{row:e,depth:0}):W(`div`,{css:`color: var(--text-muted); font-size: 13px; padding: 8px;`},`No folder opened`)}),W(eN,null)),W(G,{label:()=>sN()?`Hide folder tree`:`Show folder tree`,expanded:sN,onClick:()=>oN().toggle(),css:uN},W(xj,null))),hN=32;function gN(e=!1){let t=P(1,`imageWindow.columns`),n=P(e?60:100,`imageWindow.pitch`),r=ra(Y,{itemSize:n,columns:t,overscan:4},`imageWindow.virtual`),i=F(()=>({source:Y(),columns:t(),pitch:n(),viewport:r.viewportSize()}),`imageWindow.layout`),a=F(()=>({layout:i(),view:r(),padding:r.padding(),inset:r.stickyInset()}),`imageWindow.requested`),o=P(()=>V(a),`imageWindow.rendered`),s=F(()=>o().view,`imageWindow.rows`).extend(()=>({items:F(()=>o().view.items,`imageWindow.items`)}));return{rows:s,offset:()=>s().offset,padding:()=>o().padding,stickyInset:()=>o().inset,bind:function(i,c){let l=z(()=>{let a=getComputedStyle(i),o=parseFloat(a.rowGap)||0,s=e?i.querySelector(`tr[data-selected]`)?.getBoundingClientRect().height:parseFloat(a.gridTemplateRows);e||t.set(a.gridTemplateColumns.split(` `).length),s&&n.set(s+o);let l=getComputedStyle(c),u=e?i.querySelector(`thead`).getBoundingClientRect().height:parseFloat(l.paddingTop)+parseFloat(l.paddingBottom)-o;r.viewportSize.set(Math.max(1,c.clientHeight-u))}),u=new ResizeObserver(l);u.observe(c),u.observe(i),l(),r.scrollTo(c.scrollTop);let d=r.bindScroller(c,{observeViewport:!1}),f=V(o),p=oa(async()=>{let t=a(),n=f;if(f=t,!e&&n.layout===t.layout){let e=t.view.offset-n.view.offset,r=e+t.view.items.length-n.view.items.length;Math.min(Math.max(Math.abs(e),Math.abs(r)),t.view.items.length)>hN&&(await z(dT()),await z(dT()))}o.set(t)},`imageWindow.render`),m=oa(()=>{let{offset:e,items:t}=s();l9()?.previewRange.set({start:e,end:e+t.length})},`imageWindow.previews`);return()=>{u.disconnect(),p.unsubscribe(),m.unsubscribe(),d()}}}}var _N=({renderImage:e})=>{let t=gN(),n=()=>`${t.stickyInset()}px`;return W(rl,null,W(`div`,{"data-image-start":``,"css:image-offset":t.offset,"style:height":()=>`${t.padding().before}px`}),W(`div`,{css:`
          position: sticky;
          display: grid;
          grid-template-columns: inherit;
          grid-auto-rows: inherit;
          gap: inherit;
        `,"style:top":n,"style:bottom":n,ref:e=>{let n=e.closest(`[data-view-mode]`);return t.bind(e,n.parentElement)}},fi(t.rows,t=>{let n=()=>Y.position(t)??0;return W(`div`,{"data-image-slot":`visible`,"attr:data-print":()=>n()%3,"attr:data-tilt":()=>n()%5,"attr:data-tape":()=>n()%6,"style:display":`contents`},e(t))})),W(`div`,{"style:height":()=>`${t.padding().after}px`}))},vN=`
  transition:
    border-color 180ms ease-out,
    box-shadow 180ms ease-out,
    transform 180ms ease-out;
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`,yN=({image:e,css:t,slot:n})=>W(wf,{slot:n,label:()=>e.selected()?`Deselect ${e.source.name}`:`Select ${e.source.name}`,selected:()=>e.selected(),selection:`checked`,stopPropagation:!0,onClick:()=>mC(e),size:`icon`,css:t},()=>e.selected()?W(wj,null):W(Tj,null)),bN=({image:e,css:t,slot:n})=>W(G,{slot:n,label:()=>e.favorite()?`Remove ${e.source.name} from favorites`:`Add ${e.source.name} to favorites`,selected:e.favorite,stopPropagation:!0,onClick:()=>e.favorite.toggle(),css:t},()=>W(Cj,{filled:e.favorite()})),xN=`
  &:has(> [data-card-open]:focus-visible) {
    outline: 3px solid var(--focus-ring);
    outline-offset: 2px;
  }
`,SN=({image:e,css:t,onFocus:n,onBlur:r})=>W(`button`,{type:`button`,"data-card-open":``,"aria-label":`Open ${e.source.name}`,"on:focus":n,"on:blur":r,css:`
      ${t}
      padding: 0;
      border: 0;
      outline: none;
      background: none;
      pointer-events: none;
    `}),CN=`
  pointer-events: auto;
  width: var(--overlay-control-size);
  height: var(--overlay-control-size);
  border-radius: var(--overlay-control-radius);
  -webkit-backdrop-filter: var(--overlay-control-backdrop, none);
  backdrop-filter: var(--overlay-control-backdrop, none);
  &[data-ui] svg {
    width: min(var(--_icon-size), calc(var(--overlay-control-size) * 0.62));
    height: min(var(--_icon-size), calc(var(--overlay-control-size) * 0.62));
  }
`,wN=F(()=>n0()&&c7.density()===`comfortable`,`gallery.showGridSizeLabel`),TN=({image:e,renderThumbnail:t})=>{let n=e.source.name,{head:r,tail:i}=bv(n);return W(`div`,{"attr:data-selected":()=>e.selected(),"attr:data-gap":S5,css:`
        position: relative;
        min-width: 0;
        aspect-ratio: 1;
        padding: var(--card-padding);
        background-color: var(--card-bg);
        background-image: var(--card-bg-image);
        background-size: var(--surface-bg-size);
        border: var(--border-width) var(--border-style) var(--card-border);
        border-radius: var(--radius-md);
        overflow: hidden;
        cursor: pointer;
        ${vN}
        ${xN}

        --overlay-opacity: 0;
        &:hover {
          --overlay-opacity: 1;
        }
        &:focus-within {
          --overlay-opacity: 1;
        }
        @media (hover: none) {
          --overlay-opacity: 1;
        }
        &:hover {
          border-color: var(--accent);
          transform: var(--card-hover-transform);
          box-shadow: var(--card-hover-shadow);
        }
        &[data-selected='true'] {
          border-color: var(--accent);
          box-shadow: var(--selected-shadow);
          --overlay-opacity: 1;
        }
        &[data-gap='none'] {
          border-width: 0;
          border-radius: 0;
        }
        [data-ui-slot='overlay'] {
          -webkit-backdrop-filter: var(--overlay-slot-filter, none);
          backdrop-filter: var(--overlay-slot-filter, none);
        }
      `,"on:click":()=>rw(e),"on:pointerenter":t=>{t.pointerType===`mouse`&&C7(e,t.currentTarget)},"on:pointerleave":()=>w7()},W(`div`,{css:`
          position: absolute;
          inset: var(--card-padding);
          overflow: hidden;
          background: var(--input-bg);
          border-radius: var(--radius-sm);
          > img {
            width: 100%;
            height: 100%;
            object-fit: var(--image-fit);
            display: block;
          }
        `},t(e)),W(SN,{image:e,css:`position: absolute; inset: 0;`,onFocus:({currentTarget:t})=>{t.matches(`:focus-visible`)&&C7(e,t,{immediate:!0})},onBlur:()=>w7()}),W(`div`,{css:`
          position: absolute;
          inset: 0;
          opacity: var(--overlay-opacity);
          @media (prefers-reduced-motion: no-preference) {
            transition: opacity 0.15s ease;
          }
          pointer-events: none;
        `},W(yN,{image:e,slot:`overlay`,css:`
            position: absolute;
            top: var(--overlay-control-inset, 8px);
            left: var(--overlay-control-inset, 8px);
            ${CN}
          `}),W(bN,{image:e,slot:`overlay`,css:`
            position: absolute;
            top: var(--overlay-control-inset, 8px);
            right: var(--overlay-control-inset, 8px);
            ${CN}
          `})),W(`div`,{"attr:data-caption":n,css:`
          position: absolute;
          right: 0;
          bottom: 0;
          left: 0;
          margin: var(--card-padding);
          border-radius: 0 0 var(--radius-sm) var(--radius-sm);
          padding: 8px 10px;
          background: linear-gradient(
            to top,
            var(--image-overlay),
            rgba(0, 0, 0, 0)
          );
        `},W(`div`,{"data-caption-name":``,css:`
            font-size: 12px;
            font-weight: 500;
            color: #fff;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          `},W(`span`,{"data-name":!0,css:`display: inline-flex; max-width: 100%; min-width: 0; vertical-align: top;`},W(`span`,{"data-name-head":!0,css:`min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: pre;`},r),W(`span`,{"data-name-tail":!0,css:`flex-shrink: 0; white-space: pre;`},i))),W(`div`,{"data-caption-size":``,css:`
            font-size: 11px;
            color: rgba(255, 255, 255, 0.72);
            margin-top: 2px;
          `},()=>wN()?e.media.display.sizeLabel():``)))},EN=()=>W(`div`,{id:`gallery-loupe`,"aria-hidden":`true`,"attr:data-open":v7,"attr:data-placement":()=>g7()?.placement??`above`,"style:top":()=>`${g7()?.top??0}px`,"style:left":()=>`${g7()?.left??0}px`,"css:image-width":()=>`${g7()?.imageBox.width??240}px`,"css:image-height":()=>`${g7()?.imageBox.height??240}px`,css:`
      position: fixed;
      z-index: 500;
      padding: 12px;
      pointer-events: none;
      background: var(--panel-bg);
      border: var(--border-width) var(--border-style) var(--border);
      border-radius: var(--radius-md);
      box-shadow: 0 12px 28px var(--shadow-strong);
      color: var(--text-primary);
      opacity: 0;
      visibility: hidden;
      transform: rotate(var(--loupe-tilt, 0deg)) scale(0.95);
      transition:
        opacity 0.12s ease,
        transform 0.12s ease,
        visibility 0.12s;

      &[data-open='true'] {
        opacity: 1;
        visibility: visible;
        transform: rotate(var(--loupe-tilt, 0deg));
      }

      @media (prefers-reduced-motion: reduce) {
        transition: none;
      }

      [data-loupe-body] {
        width: max(var(--image-width), 200px);
      }
      [data-loupe-image] {
        width: var(--image-width);
        height: var(--image-height);
        margin-inline: auto;
        background: var(--input-bg);
        border-radius: var(--radius-sm);
        overflow: hidden;
      }
      [data-loupe-image] img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        display: block;
      }
      [data-loupe-name] {
        margin-top: 8px;
        font-size: 12px;
        font-weight: 500;
        line-height: 1.3;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        overflow: hidden;
        word-break: break-word;
      }
      [data-loupe-meta] {
        margin-top: 2px;
        font-size: 11px;
        color: var(--text-secondary);
      }
    `},W(`div`,{"data-loupe-body":!0},()=>{let e=h7();return e?W(rl,null,W(`div`,{"data-loupe-image":!0},()=>{let t=e.media.thumbnail.data();return t?W(`img`,{src:t.url,alt:``,"style:image-orientation":sy(e.media.thumbnailMeta.data()?.exif,r0(),t.orientationBaked||e.media.display.isRawPipeline())}):null}),W(`div`,{"data-loupe-name":!0},e.source.name),W(`div`,{"data-loupe-meta":!0},()=>`${e.media.display.dimensionsLabel()} · ${e.media.display.sizeLabel()}`)):null})),eP=({image:e,renderThumbnail:t})=>W(`div`,{"attr:data-selected":()=>e.selected(),"css:preview-width":()=>`${p5()}px`,"css:preview-height":()=>`${m5()}px`,"on:click":()=>rw(e),css:`
        display: grid;
        grid-template-columns: 34px var(--preview-width) minmax(0, 1fr) auto;
        align-items: center;
        gap: 14px;
        min-width: 0;
        padding: 10px 12px;
        border: var(--border-width) var(--border-style) var(--card-border);
        border-radius: var(--radius-md);
        background-color: var(--card-bg);
        background-image: var(--card-bg-image);
        background-size: var(--surface-bg-size);
        cursor: pointer;
        @container (max-width: 440px) {
          grid-template-columns:
            26px min(var(--preview-width), 30cqi) minmax(0, 1fr)
            34px;
          gap: 6px;
          padding: 8px 6px;
        }
        ${vN}
        ${xN}

        &:hover {
          border-color: var(--accent);
          transform: var(--card-hover-transform);
          box-shadow: var(--card-hover-shadow);
        }
        &[data-selected='true'] {
          border-color: var(--accent);
          box-shadow: var(--selected-shadow);
        }
      `},W(SN,{image:e,css:`grid-area: 1 / 1 / auto / -1; align-self: stretch;`}),W(yN,{image:e,css:`grid-area: 1 / 1; width: 26px; height: 26px;`}),W(`div`,{css:`
          grid-area: 1 / 2;
          width: 100%;
          height: var(--preview-height);
          @container (max-width: 440px) {
            height: auto;
            aspect-ratio: 82 / 58;
          }
          border-radius: var(--radius-sm);
          overflow: hidden;
          background: var(--input-bg);

          > img {
            width: 100%;
            height: 100%;
            object-fit: cover;
            display: block;
          }
        `},t(e)),W(`div`,{css:`grid-area: 1 / 3; min-width: 0;`},W(`div`,{css:`
            font-size: 14px;
            font-weight: 650;
            color: var(--text-primary);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          `},e.source.name),W(`div`,{css:`
            margin-top: 4px;
            font-size: 12px;
            color: var(--text-muted);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          `},e.source.relativePath||e.source.path),W(`div`,{title:e.media.display.summaryLabel,css:`margin-top: 5px; font-size: 12px; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;`},e.media.display.summaryLabel)),W(bN,{image:e,css:`grid-area: 1 / 4; width: 34px; height: 34px;`})),tP=({renderThumbnail:e})=>W(_N,{renderImage:t=>W(eP,{renderThumbnail:e,image:t})}),nP=()=>{let e=rN(xT,`gallery.columnFilters`);return W(`div`,{css:`
        display: grid;
        flex-shrink: 0;
        max-height: 45%;
        overflow-y: auto;
        gap: 10px;
        padding: 12px;
        border-bottom: var(--border-width) var(--border-style)
          var(--card-border);
        background: var(--surface-glass);
      `},W(`div`,{css:`display: flex; align-items: center; gap: 10px; flex-wrap: wrap;`},W(`span`,{css:`font-size: 13px; font-weight: 700; color: var(--text-primary);`},`EXIF columns`),W(Cf,{appearance:`quiet`,size:`sm`,label:`Show all`,onClick:CT}),W(Cf,{appearance:`quiet`,size:`sm`,label:`Hide all`,onClick:wT}),W(`span`,{css:`font-size: 12px; color: var(--text-muted);`},()=>`${ST().length} of ${xT().length} shown`)),W(`div`,{css:`
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          max-height: 116px;
          overflow-x: hidden;
          overflow-y: auto;
        `},W(`span`,{"data-empty":()=>xT().length===0,css:`
            font-size: 12px;
            color: var(--text-muted);
            &[data-empty='false'] {
              display: none;
            }
          `},`No EXIF columns found yet`),fi(e,e=>W(`label`,{css:`
              display: inline-flex;
              align-items: center;
              gap: 6px;
              padding: 5px 8px;
              border: var(--border-width) var(--control-border-style)
                var(--input-border);
              border-radius: var(--radius-round);
              background: var(--input-bg);
              color: var(--text-secondary);
              font-size: 12px;
              cursor: pointer;
              max-width: 100%;
              overflow: hidden;
              white-space: nowrap;
            `},W(`input`,{type:`checkbox`,checked:()=>!yT().has(e),"on:change":()=>TT(e)}),W(`span`,{css:`min-width: 0; overflow: hidden; text-overflow: ellipsis;`},e)))))},rP=`
  min-width: 0;
  padding: 8px 10px;
  border-bottom: var(--border-width) var(--border-style) var(--card-border);
  color: var(--text-primary);
  font-size: 12px;
  line-height: 1.35;
  vertical-align: top;
  overflow-wrap: anywhere;
`,iP=({image:e,renderThumbnail:t,exifColumns:n})=>W(`tr`,{...sf(`Open ${e.source.name}`,()=>rw(e)),"aria-rowindex":()=>(Y.position(e)??0)+2,"attr:data-selected":()=>e.selected(),"css:preview-width":()=>`${h5()}px`,"css:preview-height":()=>`${g5()}px`,"on:click":()=>rw(e),css:`
        cursor: pointer;

        &:hover {
          background: var(--hover-bg);
        }
        &:focus-visible {
          outline: 3px solid var(--focus-ring);
          outline-offset: -2px;
        }
        &[data-selected='true'] {
          background: var(--accent-soft);
        }
      `},W(`td`,{css:`
          ${rP}
          vertical-align: middle;
        `},W(yN,{image:e,css:`width: 24px; height: 24px; margin-inline: auto;`})),W(`td`,{css:rP},W(`div`,{css:`
            width: min(var(--preview-width), 100%);
            height: var(--preview-height);
            border-radius: var(--radius-sm);
            overflow: hidden;
            background: var(--input-bg);

            > img {
              width: 100%;
              height: 100%;
              object-fit: cover;
              display: block;
            }
          `},t(e))),W(`td`,{css:rP},W(`div`,{css:`min-width: 0;`},W(`div`,{css:`
              font-weight: 650;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            `},e.source.name),W(`div`,{css:`
              margin-top: 4px;
              color: var(--text-muted);
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            `},e.source.relativePath||e.source.path))),W(`td`,{css:rP},e.media.display.sizeLabel),W(`td`,{css:rP},e.media.display.dimensionsLabel),W(`td`,{css:rP},e.media.display.lastModifiedLabel),W(`td`,{css:rP},()=>e.media.meta.data()?.format??`unknown`),W(`td`,{css:rP},()=>e.media.meta.data()?.hasExifThumbnail?`yes`:`no`),fi(n,t=>W(`td`,{css:rP},W(`div`,{css:`max-height: var(--preview-height); overflow: auto;`},()=>{let n=e.media.meta.data()?.exif;return n?n2(t,n[t]??``,n):``}))),W(`td`,{css:rP},W(bN,{image:e,css:`width: 30px; height: 30px;`}))),aP=68,oP=20,sP=260,cP=90,lP=120,uP=126,dP=94,fP=116,pP=160,mP=82,hP=`
  position: sticky;
  top: 0;
  z-index: 1;
  min-width: 0;
  padding: 8px 10px;
  border-bottom: var(--border-width) var(--border-style) var(--card-border);
  background: var(--toolbar-bg);
  color: var(--text-secondary);
  font-size: 11px;
  font-weight: 750;
  line-height: 1.25;
  text-align: left;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`,gP=({renderThumbnail:e})=>{let t=gN(!0),n=rN(ST,`gallery.tableColumns`);return W(`div`,{css:`
        grid-column: 1 / -1;
        display: flex;
        flex: 1 1 auto;
        flex-direction: column;
        max-width: 100%;
        min-height: 0;
        min-width: 0;
        overflow: hidden;
        border: var(--border-width) var(--border-style) var(--card-border);
        border-radius: var(--radius-md);
        background-color: var(--card-bg);
        background-image: var(--card-bg-image);
        background-size: var(--surface-bg-size);
        box-shadow: var(--glow);
      `},W(nP,null),W(`div`,{css:`
          flex: 1 1 auto;
          max-width: 100%;
          min-height: 0;
          min-width: 0;
          overflow: auto;
          overflow-anchor: none;
        `},W(`table`,{"aria-rowcount":()=>Y().length+1,ref:e=>t.bind(e,e.parentElement),"css:min-table-width":()=>`${eE()}px`,"css:preview-column-width":()=>`${h5()+oP}px`,css:`
            width: 100%;
            min-width: max(100%, var(--min-table-width));
            border-collapse: collapse;
            table-layout: fixed;
          `},W(`colgroup`,null,W(`col`,{css:`
                width: ${aP}px;
              `}),W(`col`,{css:`width: var(--preview-column-width);`}),W(`col`,{css:`
                width: ${sP}px;
              `}),W(`col`,{css:`
                width: ${cP}px;
              `}),W(`col`,{css:`
                width: ${lP}px;
              `}),W(`col`,{css:`
                width: ${uP}px;
              `}),W(`col`,{css:`
                width: ${dP}px;
              `}),W(`col`,{css:`
                width: ${fP}px;
              `}),fi(n,()=>W(`col`,{css:`
                  width: ${pP}px;
                `})),W(`col`,{css:`
                width: ${mP}px;
              `})),W(`thead`,null,W(`tr`,{"aria-rowindex":`1`},W(`th`,{css:hP},`Select`),W(`th`,{css:hP},`Preview`),W(`th`,{css:hP},`File`),W(`th`,{css:hP},`Size`),W(`th`,{css:hP},`Dimensions`),W(`th`,{css:hP},`Modified`),W(`th`,{css:hP},`Format`),W(`th`,{css:hP},`EXIF thumb`),fi(n,e=>W(`th`,{css:hP,title:e},e)),W(`th`,{css:hP},`Favorite`))),W(`tbody`,null,W(`tr`,{"aria-hidden":`true`,"style:height":()=>`${t.padding().before}px`}),fi(t.rows,t=>W(iP,{renderThumbnail:e,image:t,exifColumns:n})),W(`tr`,{"aria-hidden":`true`,"style:height":()=>`${t.padding().after}px`})))))};function _P(e){let t=new WeakMap;return n=>F(r=>{let i=n.media.display.thumbnail();if(!i)return null;let a=r??t.get(i)??W(`img`,{ref:e=>{let t=n.media.display.thumbnail.subscribe(t=>{t&&e.getAttribute(`src`)!==t.url&&(e.src=t.url)});return()=>{t(),e.isConnected||e.remove()}},alt:n.source.name,loading:`lazy`,decoding:e===`grid`?`async`:void 0,"style:image-orientation":e===`list`?void 0:()=>sy((e===`table`?n.media.meta:n.media.thumbnailMeta).data()?.exif,r0(),n.media.display.thumbnail()?.orientationBaked||n.media.display.isRawPipeline())});return t.set(i,a),a},`${e}Image.${n.source.id}.thumbnail`)}var vP=`
  ${X.container(`bauhaus`)} {
      [data-image-slot='visible'] {
        --print-color: var(--bauhaus-red);
        --print-shape: circle(50%);
      }
      [data-print='1'] {
        --print-color: var(--bauhaus-blue);
        --print-shape: inset(0);
      }
      [data-print='2'] {
        --print-color: var(--bauhaus-yellow);
        --print-shape: polygon(50% 0, 100% 100%, 0 100%);
      }
    }
  ${X.container(`polaroid`)} {
      &:not([data-density='tiny']):not([data-density='micro'])
        [data-tilt='1'] > :is([data-gap='medium'], [data-gap='large'], [data-gap='xl']) {
        transform: rotate(-0.55deg);
      }
      &:not([data-density='tiny']):not([data-density='micro'])
        [data-tilt='3'] > :is([data-gap='medium'], [data-gap='large'], [data-gap='xl']) {
        transform: rotate(0.65deg);
      }
      [data-tape='1'] > [data-gap]::before,
      [data-tape='4'] > [data-gap]::before {
        content: '';
        position: absolute;
        top: clamp(1px, calc(var(--item-size, 220px) * 0.02), 3px);
        left: 50%;
        width: min(calc(var(--item-size, 220px) * 0.4), 68px);
        height: min(calc(var(--item-size, 220px) * 0.1), 17px);
        background: linear-gradient(105deg, rgba(255,255,255,.25), transparent 42%), var(--polaroid-tape);
        box-shadow: 0 2px 3px rgba(49, 38, 28, 0.18);
        opacity: 0.94;
        pointer-events: none;
        z-index: 3;
      }
      &[data-density='micro'] [data-tape='1'] > [data-gap]::before,
      &[data-density='micro'] [data-tape='4'] > [data-gap]::before {
        display: none;
      }
      [data-tape='1'] > [data-gap]::before {
        transform: translateX(-50%) rotate(-4deg);
      }
      [data-tape='4'] > [data-gap]::before {
        transform: translateX(-50%) rotate(5deg);
      }
    }
`,yP=()=>W(`div`,{role:`status`,css:`
      grid-column: 1 / -1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 80px 20px;
      color: var(--text-secondary);
      gap: 12px;
    `},W(`div`,{css:`font-size: 48px; user-select: none;`},W(fj,null)),W(`p`,{css:`font-size: 16px; margin: 0; font-weight: 500;`},`No images found`),W(`p`,{css:`font-size: 14px; margin: 0; color: var(--text-muted);`},`Try adjusting your search or filter settings.`)),bP=F(()=>Y().length>0,`gallery.hasVisibleImages`),xP=()=>W(`div`,{ref:e=>{let t=c7.ref(e),n=T7();return()=>{t(),n()}},"attr:data-view-mode":t5,"attr:data-density":c7.density,"attr:data-show-name":t0,"attr:data-show-size":n0,"css:image-fit":x5,"css:columns":()=>{let e=t5();return e===`list`||e===`table`?`1, minmax(0, 1fr)`:n5()===0?`auto-fill, minmax(min(200px, 100%), 1fr)`:`${c7.columnCount()}, minmax(0, 1fr)`},"css:gap":()=>`${c7.effectiveGap()}px`,"css:item-size":()=>{if(t5()!==`grid`)return``;let e=y1();return e===`glass`||e===`polaroid`?`${c7.itemSize()}px`:``},css:`
      display: block;
      grid-template-columns: repeat(var(--columns));
      gap: calc(var(--gap) + var(--shadow-clearance, 0px));
      width: 100%;
      min-width: 0;

      overflow-anchor: none;
      &[data-view-mode='grid'] {
        grid-auto-rows: 1fr;
      }
      &[data-view-mode='list'] {
        grid-template-columns: minmax(0, 1fr);
      }
      &[data-view-mode='table'] {
        display: flex;
        grid-template-columns: minmax(0, 1fr);
        height: 100%;
        min-height: 0;
      }
      &[data-density='compact'] {
        --overlay-control-size: 24px;
        --overlay-control-inset: 6px;
      }
      &[data-density='tiny'] {
        --overlay-control-size: 20px;
        --overlay-control-inset: 4px;
      }
      &[data-density='micro'] {
        --overlay-control-size: 16px;
        --overlay-control-inset: 2px;
        [data-gap]:not(:hover):not(:focus-within)
          [data-ui-slot='overlay']:is(
            [aria-pressed='false'],
            [role='checkbox'][aria-checked='false']
          ) {
          opacity: 0;
        }
      }
      &[data-density='tiny'] [data-caption],
      &[data-density='micro'] [data-caption],
      &[data-show-name='false'][data-show-size='false'] [data-caption],
      &[data-density='compact'][data-show-name='false'] [data-caption],
      &[data-show-name='false'] [data-caption-name],
      &[data-show-size='false'] [data-caption-size],
      &:not([data-density='comfortable']) [data-caption-size] {
        display: none !important;
      }
      ${vP}
    `},()=>!bP()&&_w.pending()===0?W(yP,null):null,SP(),W(EN,null));function SP(){let e={grid:_P(`grid`),list:_P(`list`),table:_P(`table`)};return()=>{if(!bP())return null;let t=t5(),n=e[t];return t===`table`?W(gP,{renderThumbnail:n}):t===`list`?W(tP,{renderThumbnail:n}):W(_N,{renderImage:e=>W(TN,{renderThumbnail:n,image:e})})}}var CP=[{value:`name`,label:`Name`},{value:`size`,label:`Size`},{value:`date`,label:`Date`},{value:`type`,label:`Type`},{value:`dimensions`,label:`Dimensions`}],wP=()=>W(`div`,{css:`
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    `},W(`div`,{role:`group`,"aria-label":`Sort by`,css:`
        display: flex;
        align-items: center;
        gap: 4px;
        flex-wrap: wrap;
      `},CP.map(e=>W(wf,{label:e.label,selected:()=>E0()===e.value,onClick:()=>E0.set(e.value)}))),W(G,{label:()=>ev()===`asc`?`Sort ascending`:`Sort descending`,onClick:hv,css:`flex-shrink: 0; width: 28px; height: 28px;`},()=>ev()===`asc`?W(aM,null):W(oM,null))),TP=()=>W(`div`,{id:`gallery-workspace`,ref:pT,"style:margin-right":()=>mM(Eb(),Tb(),pM(y1())),css:`
      flex: 1;
      position: relative;
      min-height: 0;
      overflow: hidden;
      display: flex;
    `},()=>oT()===`empty`?null:W(mN,null),W(`div`,{css:`flex: 1; min-width: 0; display: flex; flex-direction: column; overflow: hidden; container-type: inline-size;`},()=>oT()===`empty`?null:W(`div`,{id:`gallery-pathbar`,css:`
              padding: 4px var(--header-inline-pad, 18px);
              padding-right: calc(
                var(--header-inline-pad, 18px) + var(--shadow-clearance, 0px)
              );
              display: flex;
              align-items: center;
              gap: 12px;
              border-bottom: var(--border-width) var(--border-style)
                var(--card-border);
              background-color: var(--surface-glass);
              background-image: var(--surface-bg-image);
              background-size: var(--surface-bg-size);
              backdrop-filter: var(--toolbar-backdrop-filter);
              flex-shrink: 0;
            `},W(`div`,{css:`
                display: flex;
                align-items: center;
                gap: 10px;
                min-width: 0;
                margin-left: max(
                  0px,
                  calc(
                    var(--folder-toggle-size, 32px) +
                      var(--folder-toggle-inset, 8px) +
                      12px - var(--header-inline-pad, 18px)
                  )
                );
              `},W(xM,null),W(`span`,{id:`gallery-folder-count`,css:`
                  display: inline-flex;
                  align-items: center;
                  gap: 6px;
                  font-size: 12px;
                  color: var(--text-muted);
                  white-space: nowrap;
                  font-variant-numeric: tabular-nums;
                  flex-shrink: 0;
                `},()=>yv(Y().length)||`0 images`,()=>_w.pending()>0||yS.loader.pending()>0?W(`span`,{role:`status`,"aria-label":`Scanning folder`,title:`Scanning folder`,css:`
                        width: 12px;
                        height: 12px;
                        flex-shrink: 0;
                        border: 2px solid currentColor;
                        border-right-color: transparent;
                        border-radius: 50%;
                        animation: gallery-folder-scan 0.8s linear infinite;
                        @media (prefers-reduced-motion: reduce) {
                          animation: none;
                        }
                      `}):null)),W(`div`,{css:`flex: 1;`}),W(wP,null)),W(`main`,{id:`gallery-main`,tabindex:-1,css:`
          flex: 1;
          overflow-y: auto;
          overflow-x: hidden;
          min-width: 0;
          outline: none;
          padding: 20px 24px;
          background-color: var(--bg-primary);
          background-image:
            radial-gradient(
              circle at top right,
              var(--hero-glow-2),
              transparent 34%
            ),
            var(--app-bg-image);
          background-size: auto, var(--bg-size);
        `},()=>oT()===`empty`?W(tN,null):W(xP,null)))),EP=`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 8px 0;
  border-bottom: 1px solid var(--border);
  gap: 12px;
`,eF=`
  color: var(--text-muted);
  font-size: 12px;
  min-width: 70px;
  max-width: 45%;
  overflow-wrap: anywhere;
`,tF=`
  color: var(--text-primary);
  font-size: 13px;
  text-align: right;
  overflow-wrap: anywhere;
  min-width: 0;
`,nF=()=>W(vM,{label:`Image details`,closeLabel:`Close details`,open:nT,onClose:()=>e8.set(!1),width:uM,closeCss:`position: sticky; top: 12px; z-index: 1;`,heading:W(`div`,null,W(`div`,{css:`font-size: 15px; font-weight: 750; color: var(--text-primary);`},`Image Details`),W(`div`,{css:`font-size: 12px; color: var(--text-muted); margin-top: 4px;`},`Lightbox image`)),css:`
      z-index: 1150;
      padding: 20px 16px;
    `},W(`div`,{"style:display":()=>Ew()?`block`:`none`},W(rF,{label:`Filename`,value:()=>Ew()?.source.name??``}),W(rF,{label:`Path`,value:()=>{let e=Ew()?.source;return e?e.relativePath||e.path:``}}),W(rF,{label:`Size`,value:()=>Ew()?.media.display.sizeLabel()??``}),W(rF,{label:`Dimensions`,value:()=>Ew()?.media.display.dimensionsLabel()??``}),W(rF,{label:`Type`,value:()=>Ew()?.media.display.typeLabel()??``}),W(rF,{label:`Modified`,value:()=>Ew()?.media.display.lastModifiedLabel()??``}),W(rF,{label:`Format`,value:()=>{let e=Ew();if(!e)return``;let t=e.media.meta.data()?.format;return t?t.toUpperCase():e.media.meta.pending()?`Loading…`:`Unavailable`}}),W(rF,{label:`EXIF thumb`,value:()=>{let e=Ew();if(!e)return``;let t=e.media.meta.data();return t?t.hasExifThumbnail?`Yes`:`No`:e.media.meta.pending()?`Loading…`:`Unavailable`}}),W(`div`,{"style:display":()=>eT().length>0?`block`:`none`},W(`div`,{css:`font-size: 12px; font-weight: 700; color: var(--text-secondary); margin: 16px 0 8px; text-transform: uppercase; letter-spacing: 0.04em;`},`Camera`),()=>eT().map(e=>W(iF,{label:e.label,value:e.value,href:e.href}))),W(`div`,{"style:display":()=>tT().length>0?`block`:`none`},W(`div`,{css:`font-size: 12px; font-weight: 700; color: var(--text-secondary); margin: 16px 0 8px; text-transform: uppercase; letter-spacing: 0.04em;`},`EXIF`),()=>tT().map(([e,t])=>W(rF,{label:e,value:()=>t}))))),rF=({label:e,value:t})=>W(`div`,{css:EP},W(`span`,{css:eF},e),W(`span`,{css:tF},t)),iF=({label:e,value:t,href:n})=>W(`div`,{css:EP},W(`span`,{css:eF},e),n?W(`a`,{href:n,target:`_blank`,rel:`noopener noreferrer`,css:`
          ${tF}
          color: var(--accent);
          text-decoration: none;
          &:hover {
            text-decoration: underline;
          }
        `},t):W(`span`,{css:tF},t)),aF=()=>{let e=!window.matchMedia(`(hover: hover)`).matches,t=()=>cw().length>0,n=()=>uw()===`pending`||(K()?.media.thumbnailMeta.pending()??0)>0,r=()=>{let e=uw();return e===`pending`?`Copying image…`:e===`success`?`Copied! Copy again`:e===`error`?`Copy failed. Try again`:`Copy as JPEG`},i=e=>{lw()?.copy(e).catch(()=>{})},a;return W(`div`,{"aria-busy":()=>uw()===`pending`,"attr:data-copy-options-open":()=>t()&&lw()?.expanded(),"on:mousedown":e=>e.stopPropagation(),"on:mouseenter":()=>lw()?.expanded.set(!0),"on:mouseleave":e=>{let t=document.activeElement;t?.matches(`:focus-visible`)&&e.currentTarget.contains(t)||lw()?.expanded.set(!1)},"on:focusin":()=>lw()?.expanded.set(!0),"on:focusout":e=>{e.currentTarget.contains(e.relatedTarget)||lw()?.expanded.set(!1)},"on:keydown":e=>{e.key===`Escape`&&t()&&lw()?.expanded()&&(e.preventDefault(),e.stopPropagation(),a.focus({preventScroll:!0}),lw()?.expanded.set(!1))},css:`position: relative; display: flex; align-items: center;`},W(G,{surface:`viewer`,stopPropagation:!0,onBefore:h8,label:r,title:``,disabled:n,ref:e=>{a=e},onClick:()=>i()},()=>{let e=uw();return e===`success`?W(wj,null):e===`pending`?W(`span`,{"aria-hidden":`true`,css:`
                width: 18px;
                height: 18px;
                border: 2px solid currentColor;
                border-right-color: transparent;
                border-radius: 50%;
                animation: copy-image-spin 0.8s linear infinite;
                @keyframes copy-image-spin {
                  to {
                    transform: rotate(360deg);
                  }
                }
                @media (prefers-reduced-motion: reduce) {
                  animation: none;
                }
              `}):W(eM,null)}),W(`span`,{role:`status`,"aria-live":`polite`,"aria-atomic":`true`,css:`
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        `},()=>{let e=uw();return e===`pending`?`Copying image…`:e===`success`?`Image copied`:e===`error`?`Copy failed. Try again.`:``}),()=>uw()===`error`&&W(`span`,{css:`
              position: absolute;
              top: calc(100% + 6px);
              right: calc(100% + 6px);
              white-space: nowrap;
              font-size: 12px;
              color: var(--text);
              background: var(--panel-bg);
              border-radius: var(--radius-sm);
              padding: 4px 8px;
              pointer-events: none;
            `},`Copy failed. Try again.`),W(`div`,{role:`group`,"aria-label":`Copy resized image`,"style:display":()=>t()&&(lw()?.expanded()||e)?`flex`:`none`,css:`
          position: absolute;
          top: 100%;
          left: 0;
          padding-top: 6px;
          flex-direction: column;
          gap: 6px;
        `},()=>cw().map(({label:e,longEdge:t})=>W(G,{surface:`viewer`,stopPropagation:!0,onBefore:h8,label:`Copy at ${e}`,title:``,disabled:n,onClick:()=>i(t),css:`min-width: 62px; font-size: 12px; font-weight: 700;`},e))))},oF=`
  opacity: var(--control-opacity);
  pointer-events: var(--control-pointer);
  transition: opacity 0.35s ease;
  &:focus-within {
    opacity: 1;
    pointer-events: auto;
  }
`,sF=[{ms:1e3,label:`1s`},{ms:3e3,label:`3s`},{ms:5e3,label:`5s`},{ms:1e4,label:`10s`},{ms:3e4,label:`30s`}],cF=({onControlPress:e}={})=>{let t={activation:`press`,stopPropagation:!0,onBefore:e,surface:`viewer`};return W(`div`,{id:`slideshow-controls`,ref:aD(`viewer`),css:`
        ${oF}
        position: absolute;
        bottom: 80px;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 14px;
        background: var(--image-overlay);
        border: var(--border-width) var(--control-border-style)
          rgba(255, 255, 255, 0.12);
        border-radius: var(--radius-round);
        z-index: 1020;
        backdrop-filter: var(--panel-backdrop-filter);
        box-shadow: var(--glow);
        max-width: calc(100% - 16px);
        @container viewer (max-width: 440px) {
          gap: 3px;
          padding-inline: 6px;
          [data-ui='button'] {
            padding-inline: 5px;
          }
          [role='progressbar'] {
            width: 32px;
          }
        }
      `},W(G,{...t,label:()=>mT()?`Pause slideshow`:`Play slideshow`,selected:mT,onClick:()=>q()?.playing.toggle(),css:`width: 32px; height: 32px;`},()=>mT()?W(dj,null):W(uj,null)),sF.map(({ms:e,label:n})=>W(wf,{...t,label:()=>`Slideshow speed ${n}`,selected:()=>hT()===e,onClick:()=>hT.set(e)},n)),W(`div`,{role:`progressbar`,"aria-valuemin":0,"aria-valuemax":100,"aria-valuenow":vT,"aria-label":`Slideshow progress`,css:`
          width: 80px;
          height: 4px;
          background: var(--overlay-control);
          border-radius: var(--radius-round);
          overflow: hidden;
          margin-left: 4px;
        `},W(`div`,{"style:transform":()=>`scaleX(${vT()/100})`,css:`
            height: 100%;
            background: var(--accent);
            border-radius: var(--radius-round);
            transform-origin: left;
            @media (prefers-reduced-motion: no-preference) {
              transition: transform 0.05s linear;
            }
          `})))},lF=`
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 48px;
  height: 48px;
  z-index: 1010;
  font-size: 28px;
`,uF=500,dF=`
  display: flex;
  pointer-events: auto;
  > img,
  > canvas {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    outline: none;
    pointer-events: auto;
  }
`,fF=(e,t,n=!1)=>{t.alt=e.source.name,t.draggable=!1;let r=sy(e.media.thumbnailMeta.data()?.exif,r0(),n);return r?t.style.imageOrientation=r:t.style.removeProperty(`image-orientation`),t},pF=({onImageElement:e})=>W(rl,null,()=>{let t=K();return t?W(`div`,{id:`lightbox-print`,"attr:data-caption":t.source.name,"style:width":()=>s8().width,"style:height":()=>s8().height,"style:transform":c8,css:dF},()=>{let n=t.media.thumbnail.data()?.url,r=t.media.viewer();if(!r)return null;let i=r.sizedImage.data(),a=r.sizedImageArtifact();if(a&&a.width>0&&a.height>0)return a.setAttribute(`role`,`img`),a.setAttribute(`aria-label`,t.source.name),a.style.pointerEvents=`auto`,e(a),a;if(!r.sizedImage.pending()&&i instanceof HTMLImageElement)return e(fF(t,i)),i;let o=r.rawDevelopedImage.data(),s=o??r.rawEmbeddedPreviewImage.data();return s?(e(fF(t,s,!!o)),s):n?W(`img`,{src:n,alt:t.source.name,draggable:!1,tabindex:-1,ref:e,"style:image-orientation":m8}):null}):null}),mF=()=>{let e=rN(nw,`lightbox.thumbnails`),t=null,n=null,r=null,i=null,a=0,o=!1,s=()=>{r!==null&&cancelAnimationFrame(r),r=requestAnimationFrame(()=>{r=null,n?.focus({preventScroll:!0})})},c=e=>{n=e,e.tabIndex=-1,s()},l={activation:`press`,stopPropagation:!0,onBefore:h8,surface:`viewer`},u=()=>{if(i)return;let e=document.fullscreenElement===t;if(e&&performance.now()-a<uF)return;let n=e?document.exitFullscreen():t?.requestFullscreen();n&&(i=n,n.catch(()=>{}).finally(()=>{i=null}))};return W(`div`,{id:`gallery-lightbox`,role:`dialog`,"aria-modal":`true`,"aria-label":f8,tabindex:-1,ref:e=>{t=e;let i=z(()=>{let t=document.fullscreenElement===e;q()?.fullscreen.set(t),t&&(a=performance.now(),s())});e.focus({preventScroll:!0}),s(),i();let c=so(document,`fullscreenchange`,i),l=so(e,`pointerdown`,t=>{o=t.target===e},{capture:!0});return()=>{c(),l(),r!==null&&cancelAnimationFrame(r),t=null,n=null}},"attr:data-controls-visible":o8,"attr:data-details-open":()=>String(nT()),"on:keydown":fw,"on:click":e=>{o&&e.target===e.currentTarget&&iw()},"on:mousedown":e=>g8(e.clientX,e.clientY),"on:mousemove":e=>{h8(),_8(e.clientX,e.clientY)},"on:mouseup":v8,"on:mouseleave":v8,css:`
        position: fixed;
        inset: 0 var(--lightbox-aside) 0 0;
        container: viewer / inline-size;
        z-index: 1100;
        background: var(--overlay-bg);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        outline: none;
        user-select: none;
        --lightbox-aside: 0px;
        --control-opacity: 1;
        --control-pointer: auto;
        transition: --lightbox-aside ${dM};
        /* On phones the modal panel overlays the viewer. */
        @media (min-width: 700px) and (min-height: 501px), (min-width: 800px) {
          &[data-details-open='true'] {
            --lightbox-aside: calc(
              ${uM} + var(--panel-end-gap, 0px)
            );
          }
        }
        &[data-controls-visible='false'] {
          --control-opacity: 0;
          --control-pointer: none;
          cursor: none;
        }
        @media (prefers-reduced-motion: reduce) {
          --control-opacity: 1;
          --control-pointer: auto;
          transition: none;
        }
      `},W(`div`,{id:`lightbox-toolbar`,"attr:data-copy-pending":()=>uw()===`pending`,ref:aD(`viewer`),css:`
          ${oF}
          &[data-copy-pending='true'],
          &:has([data-copy-options-open='true']) {
            opacity: 1;
            pointer-events: auto;
          }
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 12px 16px;
          z-index: 1010;
          background: linear-gradient(
            to bottom,
            var(--image-overlay),
            transparent
          );
        `},W(`span`,{"aria-live":`polite`,"aria-atomic":`true`,css:`color: #fff; font-size: 14px; font-family: monospace; white-space: nowrap;`},()=>tw()),W(`div`,{css:`
            display: flex;
            flex-wrap: wrap;
            justify-content: flex-end;
            align-items: center;
            gap: 8px;
            @container viewer (max-width: 560px) {
              gap: 4px;
            }
          `},W(G,{...l,label:p8,title:p8,selected:()=>K()?.favorite()??!1,onClick:dw},()=>W(Cj,{filled:K()?.favorite()??!1})),W(G,{...l,label:`Download image`,onClick:aw},W(Ej,null)),W(aF,null),W(G,{...l,label:`Zoom out`,onClick:EC},W(tM,null)),W(G,{...l,label:`Reset zoom`,onClick:ew},W(rM,null)),W(G,{...l,label:u8,title:u8,selected:()=>q()?.fullscreen()??!1,onClick:u},W(iM,null)),W(G,{...l,label:`Zoom in`,onClick:TC},W(nM,null)),W(G,{...l,label:d8,title:d8,expanded:e8,onClick:e8.toggle},W(lj,null)),W(G,{...l,label:`Close preview`,onClick:iw},W(Sj,null)))),W(`div`,{id:`lightbox-stage`,ref:_C,"style:cursor":l8,css:`
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          overflow: hidden;
          /* The frame fits the content box left by the viewer controls. */
          container-type: size;
          padding: 80px 80px 160px;
          @container viewer (max-width: 1000px) {
            padding-bottom: 212px;
          }
          @container viewer (max-width: 560px) {
            padding-top: 120px;
          }
          pointer-events: none;
        `},W(pF,{onImageElement:c})),W(G,{...l,ref:aD(`viewer`),label:`Previous image`,onClick:()=>yC(-1),css:`
          ${oF}
          ${lF} left: 16px;
        `},W(bj,null)),W(G,{...l,ref:aD(`viewer`),label:`Next image`,onClick:()=>yC(1),css:`
          ${oF}
          ${lF} right: 16px;
        `},W(yj,null)),W(cF,{onControlPress:h8}),W(`label`,{id:`lightbox-scrubber`,"data-visible":()=>wb()&&Y().length>1,ref:aD(`viewer`),css:`
          &[data-visible='false'] {
            display: none;
          }
          ${oF}
          position: absolute;
          right: calc(16px + var(--shadow-clearance, 0px));
          bottom: 80px;
          @container viewer (max-width: 1000px) {
            bottom: 144px;
          }
          display: grid;
          gap: 4px;
          min-width: min(260px, calc(100vw - 32px));
          padding: 8px 12px;
          border: var(--border-width) var(--control-border-style)
            rgba(255, 255, 255, 0.12);
          border-radius: var(--radius-md);
          background: var(--image-overlay);
          color: #fff;
          font-size: 11px;
          z-index: 1020;
          backdrop-filter: var(--panel-backdrop-filter);
          box-shadow: var(--glow);
        `},W(`span`,null,`Folder position`),W(`input`,{type:`range`,min:`0`,max:SC,step:`1`,"aria-label":`Folder position`,"prop:value":xC,"on:input":e=>{e.currentTarget instanceof HTMLInputElement&&bC(e.currentTarget.valueAsNumber)},css:`accent-color: var(--accent);`})),W(`div`,{id:`lightbox-filmstrip`,ref:e=>{let t=aD(`viewer`)(e),n=()=>{e.scrollWidth<=e.clientWidth||e.querySelector(`[data-ui-selected="true"]`)?.scrollIntoView({block:`nearest`,inline:`nearest`})},r=new ResizeObserver(n);r.observe(e);let i=0,a=K.subscribe(()=>{cancelAnimationFrame(i),i=requestAnimationFrame(n)});return()=>{cancelAnimationFrame(i),a(),r.disconnect(),t()}},css:`
          ${oF}
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          display: flex;
          justify-content: safe center;
          gap: 4px;
          padding: 8px 16px 12px;
          background: linear-gradient(
            to top,
            var(--image-overlay),
            transparent
          );
          z-index: 1010;
          overflow-x: auto;
          [data-ui='button'] {
            border-radius: min(var(--radius-xs), 8px);
          }
        `},fi(e,e=>W(wf,{...l,selection:`current`,label:()=>`View ${e.source.name}`,title:()=>`View ${e.source.name}`,selected:()=>K()===e,onClick:()=>vC(e),css:`
              flex-shrink: 0;
              padding: 2px;
              overflow: hidden;
              opacity: 0.6;
              &[data-ui-selected='true'] {
                opacity: 1;
              }
              @media (hover: hover) and (pointer: fine) {
                &:hover {
                  opacity: 1;
                }
              }
            `},W(`img`,{src:()=>e.media.thumbnail.data()?.url??``,alt:``,css:`
                width: 60px;
                height: 40px;
                object-fit: cover;
                border-radius: inherit;
                display: block;
              `,draggable:!1})))))},hF=()=>W(`div`,{css:`display: contents;`},()=>q()?W(mF,null):null),gF=()=>W(rl,null,W(`div`,{style:{display:`none`},ref:()=>{let e=!1;return w9.subscribe(z(t=>{e||t!==null&&J()===null&&(_w.pending()>0||yw.pending()>0||(e=!0,yw().catch(e=>{D(e)||queueMicrotask(()=>{throw e})})))}))}}),()=>mw()===null?null:W(`div`,{role:`status`,css:`
            position: fixed;
            left: 50%;
            bottom: 24px;
            z-index: 1200;
            display: flex;
            align-items: center;
            gap: 12px;
            max-width: min(92vw, 520px);
            padding: 12px 14px;
            border: var(--border-width) var(--control-border-style)
              var(--border-color);
            border-radius: var(--radius-md);
            background: var(--bg-elevated);
            color: var(--text-primary);
            box-shadow: 0 14px 34px var(--shadow);
            transform: translateX(-50%);
          `},W(`span`,{css:`
              font-size: 14px;
              line-height: 1.4;
            `},`Restore your previous folder?`),W(Cf,{label:`Restore folder`,onClick:()=>bw(),css:`flex-shrink: 0;`}))),_F=[`none`,`small`,`medium`,`large`,`xl`],vF=[`contain`,`cover`,`fill`,`none`],yF=`
  display: flex;
  flex-wrap: wrap;
  gap: calc(6px + var(--shadow-clearance, 0px));

  > button {
    flex: 1;
    min-width: max-content;
    padding-inline: 6px;

    &[aria-pressed='true'] {
      --text-muted: currentColor;
    }
  }
`,bF=({text:e})=>W(`h3`,{css:`
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-secondary);
      margin-bottom: 10px;
      margin-top: 20px;
    `},e),xF=({value:e,label:t,description:n,swatches:r})=>W(wf,{label:`${t}. ${n}`,selected:()=>y1()===e,onClick:()=>y1.set(e),css:`
      width: 100%;
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 10px;
      align-items: center;
      text-align: left;
      padding: 10px;
      min-height: 52px;
    `},W(`span`,{css:`display: flex; gap: 3px;`},r.map(e=>W(`span`,{style:{background:e},css:`
            width: 14px;
            height: 32px;
            border-radius: var(--radius-sm);
            border: var(--border-width) var(--border-style) var(--card-border);
          `}))),W(`span`,{css:`display: grid; gap: 2px;`},W(`span`,{css:`font-size: 13px; font-weight: 700;`},t),W(`span`,{css:`font-size: 11px; color: inherit; opacity: 0.72;`},n))),SF=({mode:e,label:t})=>W(wf,{label:t,selected:()=>x1()===e,onClick:()=>x1.set(e),css:`
      flex: 1;
      gap: 6px;
      font-weight: 700;
    `},W(`span`,{css:`
        width: 7px;
        height: 7px;
        border-radius: var(--radius-round);
        background: currentColor;
        flex-shrink: 0;
        opacity: 0.55;
      `}),t),CF=()=>W(vM,{label:`Settings`,closeLabel:`Close settings`,open:Eb,onClose:()=>Eb.set(!1),width:cM,css:`
      padding: 20px calc(20px + var(--shadow-clearance, 0px))
        calc(20px + var(--shadow-clearance, 0px)) 20px;

      [data-ui='button'][aria-pressed='true'] > span:first-child {
        opacity: 1;
      }
    `},W(bF,{text:`Grid Columns`}),W(`div`,{css:`
        display: flex;
        align-items: center;
        gap: 12px;
      `},W(`input`,{type:`range`,min:`0`,"attr:max":()=>String(c7.maxColumnCount()),step:`1`,"aria-label":`Grid columns`,"model:valueAsNumber":n5,css:`
          flex: 1;
          accent-color: var(--accent);
        `}),W(`span`,{css:`
          font-size: 13px;
          color: var(--text-secondary);
          min-width: 32px;
          text-align: center;
        `},w5)),W(bF,{text:`Grid Gap`}),W(`div`,{css:yF},_F.map(e=>W(wf,{label:e,selected:()=>S5()===e,onClick:()=>C5(e),bracket:!0}))),W(bF,{text:`Image Fit`}),W(`div`,{css:yF},vF.map(e=>W(wf,{label:e,selected:()=>x5()===e,onClick:()=>x5.change(e),bracket:!0}))),W(bF,{text:`UI Options`}),W(Tf,{label:`Show Image Names`,checked:t0,onToggle:t0.toggle}),W(Tf,{label:`Show File Sizes`,checked:n0,onToggle:n0.toggle}),W(Tf,{label:`Ignore EXIF Orientation`,checked:r0,onToggle:r0.toggle}),W(Tf,{label:`Develop RAW at Full Size`,checked:i0,onToggle:i0.toggle}),W(bF,{text:`Lightbox Navigation`}),W(Tf,{label:`Wrap at Folder Ends`,checked:Sb,onToggle:Sb.toggle}),W(Tf,{label:`Keep Zoom While Navigating`,checked:Cb,onToggle:Cb.toggle}),W(Tf,{label:`Show Folder Scrubber`,checked:wb,onToggle:wb.toggle}),W(bF,{text:`Theme`}),W(`div`,{css:`
        display: flex;
        gap: calc(6px + var(--shadow-clearance, 0px));
        margin-bottom: calc(12px + var(--shadow-clearance, 0px));
      `},W(SF,{mode:`light`,label:`Light`}),W(SF,{mode:`dark`,label:`Dark`}),W(SF,{mode:`system`,label:`System`})),W(`div`,{"data-visible":()=>y1()===`glass`,css:`
        &[data-visible='false'] {
          display: none;
        }
      `},W(Tf,{label:`Animate Glass Background`,checked:a0,onToggle:a0.toggle}),W(`p`,{css:`font-size: 12px; color: var(--text-secondary); margin: 0 0 12px;`},`Uses more power. Pauses when the tab is hidden and respects reduced motion.`)),W(`div`,{css:`display: grid; gap: calc(8px + var(--shadow-clearance, 0px));`},yA.map(e=>W(xF,{value:e.value,label:e.label,description:e.description,swatches:e.swatches}))),W(bF,{text:`Thumbnail Cache`}),W(`div`,{css:`display: flex; align-items: center; gap: 12px;`},W(`input`,{type:`range`,min:`0`,max:o0.max,step:o0.step,"aria-label":`Thumbnail cache`,"aria-valuetext":()=>`${s0()} MB`,"model:valueAsNumber":s0,css:`flex: 1; min-width: 0; accent-color: var(--accent);`}),W(`span`,{css:`
          font-size: 13px;
          font-variant-numeric: tabular-nums;
          color: var(--text-secondary);
          min-width: 60px;
          text-align: right;
        `},()=>`${s0()} MB`)),W(`p`,{css:`font-size: 12px; color: var(--text-secondary); margin: 6px 0 0;`},`Memory per folder for off-screen thumbnails. Set to 0 to disable caching.`)),wF=()=>W(G,{label:`Toggle theme`,title:`Toggle light/dark theme`,onClick:C1},()=>S1()===`dark`?W(gj,null):W(hj,null)),TF=()=>{let e=P(!1,`toolbar.isFullscreen`),t=!1;return W(G,{label:()=>e()?`Exit Full Screen`:`Full Screen`,selected:e,disabled:!document.fullscreenEnabled,ref:()=>{let t=()=>{e.set(document.fullscreenElement===document.documentElement)};return t(),so(document,`fullscreenchange`,t)},onClick:()=>{t||(t=!0,(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(e=>console.warn(`Unable to toggle full screen`,e)).finally(()=>{t=!1}))}},W(iM,null))},EF=()=>W(`header`,{id:`gallery-toolbar`,ref:aD(`panel`),"style:margin-right":()=>mM(Eb(),Tb(),pM(y1())),css:`
      display: flex;
      align-items: center;
      gap: calc(12px + var(--shadow-clearance, 0px));
      padding: 10px
        calc(var(--header-inline-pad, 18px) + var(--shadow-clearance, 0px))
        calc(10px + var(--shadow-clearance, 0px)) var(--header-inline-pad, 18px);
      margin-right: calc(
        var(--chrome-end-inset, 0px) + var(--app-panel-inset, 0px)
      );
      background: var(--toolbar-bg);
      background-image: var(--surface-bg-image);
      background-size: var(--surface-bg-size);
      border-bottom: var(--border-width) var(--border-style) var(--card-border);
      backdrop-filter: var(--toolbar-backdrop-filter);
      box-shadow:
        var(--glow),
        0 12px 32px var(--shadow);
      clip-path: var(--surface-clip-path);
      flex-shrink: 0;
      min-height: 56px;
      z-index: 100;
      flex-wrap: wrap;

      @media (max-width: 900px) {
        & > div:empty {
          display: none;
        }

        /* Keep search and the utility buttons together on the second row. */
        &#gallery-toolbar > div:has(input) {
          flex: 1 0 calc(100% - 190px);
          min-width: 0;
          width: 100%;

          & > div,
          & input[type='search'] {
            min-width: 0;
            width: 100%;
          }
        }
      }

      @media (max-width: 600px) {
        &#gallery-toolbar {
          display: grid;
          grid-template-columns: auto minmax(0, 1fr);
          grid-template-areas:
            'folder folder'
            'view tools'
            'selection search';
          padding-inline: 12px;
          gap: 8px;
        }

        & > div:first-child {
          grid-area: folder;
          column-gap: 4px;
        }

        & > [role='group'] {
          grid-area: view;
          justify-self: start;
        }

        & > div:last-child {
          grid-area: tools;
          justify-self: end;
        }

        & > [data-selection] {
          grid-area: selection;
        }

        & > div:has(input) {
          grid-area: search;
        }

        @media (min-width: 500px) and (max-height: 500px) {
          &#gallery-toolbar {
            grid-template-columns: auto minmax(0, 1fr) auto;
            grid-template-areas:
              'folder folder view'
              'selection search tools';
          }
        }

        &#gallery-toolbar:has([data-selection='true']) {
          grid-template-columns: auto minmax(0, 1fr);
          grid-template-areas:
            'folder folder'
            'view tools'
            'selection selection'
            'search search';
        }
      }

      @media (max-height: 500px) {
        &#gallery-toolbar:has(#gallery-brand) {
          min-height: 0;
          max-height: 32dvh;
          overflow: auto;
          align-content: start;
          padding-block: 6px;
          row-gap: 4px;
        }
      }
    `},W(`div`,{css:`
        display: flex;
        align-items: center;
        gap: 10px;
        flex-shrink: 0;
        flex-wrap: wrap;
        max-width: 100%;
      `},W(`span`,{id:`gallery-brand`,css:`
          font-size: 18px;
          font-weight: 700;
          color: var(--text-primary);
          letter-spacing: -0.3px;
          user-select: none;
          display: inline-flex;
          align-items: center;
          gap: 8px;
        `},W(`span`,{css:`
            width: 28px;
            height: 28px;
            border-radius: var(--radius-md);
            background:
              radial-gradient(
                circle at 30% 20%,
                var(--hero-glow-1),
                transparent 52%
              ),
              linear-gradient(135deg, var(--accent), var(--accent-hover));
            color: var(--accent-contrast);
            display: inline-flex;
            align-items: center;
            justify-content: center;
            box-shadow:
              var(--glow),
              0 10px 24px var(--shadow);
          `},W(`span`,{css:`
              display: none;
              ${X.container(`polaroid`)} {
                display: inline-flex;
              }
            `},W(sM,null)),W(`span`,{css:`
              display: inline-flex;
              ${X.container(`polaroid`)} {
                display: none;
              }
            `},W(aj,null))),W(`span`,{css:`
            display: none;
            ${X.container(`polaroid`)} {
              display: inline;
            }
          `},`Instant`),W(`span`,{css:`
            display: none;
            ${X.container(`blueprint`)} {
              display: inline;
            }
          `},`Blueprint`),W(`span`,{css:`
            display: none;
            ${X.container(`obsidian`)} {
              display: inline;
            }
          `},`Obsidian`),W(`span`,{css:`
            display: none;
            ${X.container(`minimal`)} {
              display: inline;
            }
          `},`Minimal`),W(`span`,{css:`
            display: inline;
            ${X.container(`polaroid`,`blueprint`,`obsidian`,`minimal`)} {
              display: none;
            }
          `},`Gallery`)),W(Cf,{label:`Open`,onClick:()=>vw(),disabled:!f9(),bracket:!0,title:f9()?`Open a local image folder`:`File System Access is unavailable in this browser`}),()=>cT()?W(Cf,{appearance:`quiet`,label:`Reset`,onClick:()=>xw(),bracket:!0,title:`Unload the current folder`}):null),W(`div`,{css:`
        width: 1px;
        height: 24px;
        background: var(--border);
        flex-shrink: 0;
      `}),W(`div`,{role:`group`,"aria-label":`View mode`,css:`
        display: flex;
        align-items: center;
        gap: calc(4px + var(--shadow-clearance, 0px));
        flex-shrink: 0;
      `},W(wf,{label:`grid view`,selected:()=>t5()===`grid`,onClick:()=>pw(`grid`),size:`icon`},W(oj,null)),W(wf,{label:`list view`,selected:()=>t5()===`list`,onClick:()=>pw(`list`),size:`icon`},W(sj,null)),W(wf,{label:`table view`,selected:()=>t5()===`table`,onClick:()=>pw(`table`),size:`icon`},W(cj,null))),W(`div`,{css:`
        width: 1px;
        height: 24px;
        background: var(--border);
        flex-shrink: 0;
      `}),W(`div`,{"data-selection":()=>dC()>0,css:`
        flex-wrap: wrap;
        max-width: 100%;
        display: flex;
        align-items: center;
        gap: calc(8px + var(--shadow-clearance, 0px));
        flex-shrink: 0;
      `},()=>{let e=dC();return e===0?null:W(`span`,{css:`
              font-size: 13px;
              color: var(--text-primary);
              font-weight: 500;
              white-space: nowrap;
              background: var(--accent-soft);
              border: var(--border-width) var(--control-border-style)
                var(--card-border);
              border-radius: var(--radius-round);
              padding: 4px 9px;
            `},e,` selected`)},W(Cf,{appearance:`quiet`,label:`Select all`,onClick:()=>hC(),bracket:!0}),W(`span`,{"style:display":()=>dC()>0?`contents`:`none`},W(Cf,{appearance:`quiet`,label:`Clear selection`,onClick:()=>gC(),bracket:!0}))),W(`div`,{css:`flex: 1;`}),W(`div`,{css:`
        display: flex;
        align-items: center;
        gap: calc(8px + var(--shadow-clearance, 0px));
        flex-shrink: 0;
      `},W(`div`,{css:`position: relative; display: flex; align-items: center;`},W(`span`,{css:`
            position: absolute;
            left: 10px;
            display: inline-flex;
            font-size: 16px;
            color: var(--text-muted);
            pointer-events: none;
          `},W(fj,null)),W(`input`,{type:`search`,placeholder:`Search images...`,"aria-label":`Search images`,"model:value":nv,css:`
            width: 190px;
            height: 32px;
            padding: 0 11px 0 32px;
            font-size: 13px;
            background: var(--input-bg);
            border: var(--border-width) var(--control-border-style)
              var(--input-border);
            border-radius: var(--radius-round);
            color: var(--text-primary);
            outline: none;
            transition: all 0.15s ease;

            &::placeholder {
              color: var(--text-muted);
            }
            &:focus {
              border-color: var(--accent);
              box-shadow:
                0 0 0 3px var(--focus-ring),
                var(--glow);
            }
          `}))),W(`div`,{css:`
        width: 1px;
        height: 24px;
        background: var(--border);
        flex-shrink: 0;
      `}),W(`div`,{css:`display: flex; align-items: center; gap: calc(4px + var(--shadow-clearance, 0px)); flex-shrink: 0;`},W(G,{label:()=>{let e=sv();return e>0?`Filters, ${e} active`:`Filters`},title:`Filters`,expanded:Tb,onClick:()=>t8(),css:`position: relative;`},W(pj,null),W(`span`,{"aria-hidden":`true`,"data-visible":()=>sv()>0,css:`
            &[data-visible='false'] {
              display: none;
            }
            position: absolute;
            top: 2px;
            right: 2px;
            width: 14px;
            height: 14px;
            font-size: 9px;
            background: var(--accent);
            color: var(--accent-contrast);
            border-radius: var(--radius-round);
            display: flex;
            align-items: center;
            justify-content: center;
          `},sv)),W(G,{label:`Settings`,expanded:Eb,onClick:()=>n8()},W(mj,null)),W(TF,null),W(wF,null))),eI=()=>W(`div`,{style:{display:`none`},ref:()=>aT()}),tI=()=>W(rj,null,W(bM,null),W(gF,null),W(eI,null),W(EF,null),W(TP,null),W(hF,null),W(CF,null),W(yM,null),W(nF,null));m(async()=>{J()===null&&w9()===null&&(await z(T9())||J()!==null||w9()!==null||eS({tree:nf(`tier-b`,`png-formats`)}))},`loadDevDefaultFolderIfNoSaved`);var{unmount:nI}=il(document.getElementById(`app`),W(tI,null));