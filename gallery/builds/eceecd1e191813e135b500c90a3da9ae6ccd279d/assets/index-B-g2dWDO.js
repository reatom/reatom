(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n)}})();var e=`modulepreload`,t=function(e,t){return new URL(e,t).href},n={},r={},i=function(e){return e.pathname.endsWith(`.css`)},a=function(e,t,n){if(t in e)return e[t];let r=n();if(!r){e[t]=void 0;return}let i=r.then(()=>{e[t]=void 0},n=>{throw delete e[t],n});return e[t]=i,i},o=function(o,s,c){let l=Promise.resolve();if(s&&s.length>0){let o,u=document.querySelector(`meta[property=csp-nonce]`),d=u?.nonce||u?.getAttribute(`nonce`);l=function(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}(s.map(s=>{var l;s=t(s,c);let u=(l=s,import.meta.resolve?new URL(import.meta.resolve(l)):new URL(l,import.meta.url)),f=i(u);return a(n,u.href,()=>{if(o===void 0){o={all:new Set,styles:new Set};let e=document.getElementsByTagName(`link`);for(let t=e.length-1;t>=0;t--){let n=e[t];o.all.add(n.href),n.rel===`stylesheet`&&o.styles.add(n.href)}}let t=f?o.styles:o.all,n=f?r[u.href]:void 0;if(!n&&t.has(u.href))return;let i=document.createElement(`link`);if(i.rel=f?`stylesheet`:e,f||(i.as=`script`),i.crossOrigin=``,i.href=u.href,d&&i.setAttribute(`nonce`,d),n&&delete r[u.href],n?.isConnected?n.replaceWith(i):document.head.appendChild(i),f)return new Promise((e,t)=>{let n=a=>{i.removeEventListener(`load`,n),i.removeEventListener(`error`,n),a.type===`error`?(r[u.href]=i,t(Error(`Unable to preload CSS for ${u}`))):e(a)};i.addEventListener(`load`,n),i.addEventListener(`error`,n)})})}).filter(e=>e!==void 0))}function u(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return l.then(e=>{for(let t of e||[])t.status===`rejected`&&u(t.reason);return o().catch(u)})},s=`1001`;function c(){let e=globalThis.__REATOM;return e===void 0?(e={version:s,extensions:[]},globalThis.__REATOM=e,e):(Array.isArray(e)&&(e={version:s,extensions:e},globalThis.__REATOM=e),e)}function l(e,t){let n=c();return n[e]??=t()}var u=(e,t)=>{let{state:n}=I();n.pushQueue(e,t),n.scheduled||(n.scheduled=!0,queueMicrotask(n.notify))},d=()=>{let{state:e}=I(),t=0,n=0,r=0,i=0;for(;;){let a;if(t<e.hook.length)a=e.hook[t++];else if(n<e.compute.length)a=e.compute[n++];else if(r<e.cleanup.length)a=e.cleanup[r++];else if(i<e.effect.length)a=e.effect[i++];else break;try{a()}catch(e){console.error(`Unhandled error in Reatom queue!`),console.log(e)}}e.hook=[],e.compute=[],e.cleanup=[],e.effect=[],e.scheduled=!1},f=e=>ge(e)&&!e.__reatom.reactive,p=e=>t=>{let n=t.__reatom.middlewares.indexOf(et);if(!f(t)||n===-1)throw new A(`withActionMiddleware can only be applied to actions`);return t.__reatom.middlewares.splice(n,0,e(t)),tt(t),t};function m(e,t=N(`action`,e.name)){return lt({initState:[],computed:e,reactive:!1},t)}function h(e){return t=>{let n=typeof e==`function`?e(t):e,r={};for(let e in n)r[e]=m(n[e],`${t.name}.${e}`);return r}}function g(e,t,n=Error){if(!e)throw new n(t)}var _=()=>{},v=(e,...t)=>e,y=(e=0)=>new Promise(t=>ie(t,e)),b=e=>typeof e==`object`&&!!e,x=e=>(typeof e==`object`||typeof e==`function`)&&e!==null&&`~standard`in e,S=(e,t,n=Object.is)=>{if(Object.is(e,t))return!0;if(!b(e)||!b(t)||e.__proto__!==t.__proto__||e instanceof Error||e instanceof Promise)return!1;if(Symbol.iterator in e){let r=e instanceof Map?(e,t)=>n(e[0],t[0])&&n(e[1],t[1]):n,i=e[Symbol.iterator](),a=t[Symbol.iterator]();for(;;){let e=i.next(),t=a.next();if(e.done||t.done||!r(e.value,t.value))return e.done&&t.done}}if(e instanceof Date)return e.getTime()===t.getTime();if(e instanceof RegExp)return String(e)===String(t);for(let r in e)if(!(r in t)||!n(e[r],t[r]))return!1;return Object.keys(e).length===Object.keys(t).length},C=(e,t)=>{let n=new WeakMap,r=(e,t)=>{if(b(e)&&b(t)){let r=n.get(e);if(r?.has(t))return!0;r||n.set(e,r=new WeakSet),r.add(t)}return S(e,t,r)};return S(e,t,r)},ee=Object.assign,w=l(`utils_randomImpl`,()=>({rand:(e=0,t=2**53-1-1)=>Math.floor(Math.random()*(t-e+1))+e})),T=(e,t)=>w.rand(e,t),te=Object.prototype.toString;[].toString;var E=l(`utils_abortErrorOrdinal`,()=>({n:0})),ne=e=>{let t;return e instanceof Error&&e.name===`AbortError`||(e instanceof Error?(t={cause:e},e=e.message):e=b(e)?te.call(e):String(e),e+=` [#${++E.n}]`,typeof DOMException>`u`?(e=Error(e,t),e.name=`AbortError`):e=ee(new DOMException(e,`AbortError`),t)),e},re=e=>{if(e?.signal.aborted)throw ne(e.signal.reason)},D=e=>e instanceof Error&&e.name===`AbortError`,O=(e=``,t)=>{let n=ne(e);throw t?.abort(n),n},ie=Object.assign((...e)=>{let t=globalThis.setTimeout(...e);return typeof t==`number`?t:Object.assign(t,{toJSON(){return-1}})},globalThis.setTimeout),ae=2**31-1,k=(e,t)=>{let n=!1;for(let r=0;r<e.length;r++)n?e[r-1]=e[r]:e[r]===t&&(n=!0);return n&&e.pop(),n},oe=e=>e,A=class extends Error{},se=c();if(se.version!==`1001`)throw new A(`can't use different versions of the library. Loaded: ${se.version}, duplicated: ${s}`);var ce=se.extensions,le=l(`namedCounter`,()=>({n:0})),ue=l(`setParamsSlot`,()=>({current:null})),de=l(`anonymousAtomNames`,()=>({enabled:!1})),j=l(`stackFrames`,()=>[]);function fe(e,...t){try{return j.push(this),e(...t)}finally{j.pop()}}function pe(e,t){let n=e.__reatom;if(I.count===1)return n._frame;let r=t.store.get(e);return r===void 0&&n._frame?.root===t&&(r=n._frame,t.store.set(e,r),n._frame=void 0),r}function me(e){let t=e.atom.__reatom;if(I.count===1)t._frame=e;else{let n=t._frame;n!==void 0&&n.root!==e.root&&(n.root.store.set(n.atom,n),t._frame=void 0),e.root.store.set(e.atom,e)}}function he(e){let t=e.pubs.slice();return t[0]=null,e={error:e.error,state:e.state,"var#abort":void 0,atom:e.atom,pubs:t,subs:e.subs,run:fe,root:e.root},me(e),e}var ge=e=>typeof e==`function`&&`__reatom`in e;function _e(e){for(let t=0;t<e.subs.length;t++){let n=e.subs[t];if(`__reatom`in n){let t=I.count===1?n.__reatom._frame:pe(n,e.root);n.__reatom.processing>0&&t.subs.length>0&&(u(()=>{he(pe(n,e.root))},`compute`),n.__reatom.processing++),t.pubs[0]===null?n.__reatom.processing>0&&_e(t):_e(he(t))}else u(n,`compute`)}}function ve(e,t,n){if(n.has(e))return!1;n.add(e);for(let r=1;r<e.pubs.length;r++){let i=e.pubs[r];if(i.subs.length===0&&(i.atom===t||ve(i,t,n)))return!0}return!1}function ye(e){for(let t=j.length-2;t>=0;t--){let n=j[t];if(n.atom.__reatom.reactive&&n.atom.__reatom.processing===0)break;n.atom.__reatom.linking&&ve(n,e,new Set)&&n.atom.__reatom.processing++}}function be(e){let{pubs:t,atom:n}=e;for(let e=1;e<t.length;e++){let r=t[e];r.subs.push(n)===1&&(r.atom.__reatom.onConnect!==void 0&&u(r.atom.__reatom.onConnect,`effect`),be(r))}}function M(e,t){for(let n=t.length-1;n>0;n--){let r=t[n],i=r.subs.lastIndexOf(e);if(i!==-1){if(i===r.subs.length-1)r.subs.pop(),r.subs.length===0&&(r.atom.__reatom.onConnect!==void 0&&u(r.atom.__reatom.onConnect.abort,`effect`),M(r.atom,r.pubs));else{let t=r.subs.findLastIndex(t=>t!==e);t===-1&&(t=i),r.subs[i]=r.subs[t],r.subs.splice(t,1)}}}}function xe(e,t){let n=t.length!==e.pubs.length;for(let r=1;!n&&r<t.length;r++)n=t[r].atom!==e.pubs[r].atom;n&&(be(e),M(e.atom,t))}var Se=e=>!!pe(e,L().root)?.subs.length,Ce=(e,t)=>{let n=pe(e,t.root);return n===void 0&&(n={error:null,state:[],"var#abort":void 0,atom:e,pubs:[t.root.frame],subs:[],run:fe,root:t.root},me(n)),t.atom.__reatom.linking&&t.pubs.push(n),n};function we(e,t){let n=f(this),r=L(),i;try{r.root.frame.run(()=>{n?Ce(this,r):this()})}catch(e){if(t)i=e;else if(!(e instanceof Promise)&&!D(e))throw e}let a=pe(this,r.root),o=i!==void 0,s=()=>{if(a.subs.length!==0)try{if((n||!Object.is(a.state,this())||o)&&e){o=!1;let t=a=pe(this,r.root),i=a.state;u(()=>{t===a&&(n?i.forEach(({payload:t,params:n})=>a.run(e,t,n)):a.run(e,i))},`effect`)}}catch(e){if(!t)throw e;o=!0;let n=a=pe(this,r.root);u(()=>{n===a&&a.run(t,e)},`effect`)}};return a.subs.push(s)===1&&(a.atom.__reatom.onConnect!==void 0&&u(a.atom.__reatom.onConnect,`effect`),xe(a,[null])),i===void 0?e&&!n&&a.run(e,a.state):a.run(t,i),()=>{let e=a.subs.lastIndexOf(s);if(e!==-1&&(e===a.subs.length-1?a.subs.pop():a.subs.splice(e,1),a.subs.length===0)){j.push(r.root.frame);try{a.atom.__reatom.onConnect!==void 0&&u(a.atom.__reatom.onConnect.abort,`effect`),M(this,pe(this,r.root).pubs)}finally{j.pop()}}}}var N=(e,t)=>`${t||e}#${++le.n}`;function Te(e,t,n){let r=!1;e:for(let i=n;i<t.length;i++){let{error:a,state:o,atom:s}=t[i],c=o,l=a,u=I.count===1?s.__reatom._frame:pe(s,e.root);if(u.atom.__reatom.processing>0&&Object.is(u.state,o))r=!0,e.pubs.push(t[i]);else{if(u.pubs.length===1||u.pubs[0]!==null&&u.subs.length!==0)c=u.state,l=u.error;else{try{c=s()}catch(e){l=e}u=I.count===1?s.__reatom._frame:pe(s,e.root),l=u.error}if(!Object.is(o,c)||!Object.is(a,l)){if(r){e.pubs.push(u);continue}for(let n=i+1;n<t.length;n++){let i=t[n],a=I.count===1?i.atom.__reatom._frame:pe(i.atom,e.root);if(a.atom.__reatom.processing>0&&Object.is(a.state,i.state)){r=!0,e.pubs.push(u);continue e}}return n===1?e.pubs=[null]:e.pubs.length=n,!0}e.pubs.push(u)}}return!1}function Ee(e,...t){let n=j[j.length-1],r=t.length>0,{state:i,pubs:a}=n,o=a[0]===null,s=a.length!==1,c=n.subs.length!==0,l=e!==oe,u=l&&!s,d=i,f=l&&(o||s&&!c)&&(!s||(n.pubs=[null],Te(n,a,1)));for(;r||f;){if(f){f=!1,n.pubs=[null];try{n.atom.__reatom.linking=!0,n.state=d=e(d),n.error=null}finally{n.atom.__reatom.linking=!1,n.pubs[0]??=n.root.frame,n.subs.length!==0&&xe(n,a)}}if(r){r=!1;let e=t[0];d=n.state=typeof e==`function`?e(d):e,n.error=null,n.pubs[0]=j[j.length-2],f=u&&!Object.is(i,n.state)}}if(n.error!=null)throw n.error;return d}function et(e,...t){let n=j[j.length-1];return n.pubs=[j[j.length-2]],u(()=>n.state=[],`cleanup`),n.state=[...n.state,{params:t,payload:e(...t)}]}var tt=e=>{let{middlewares:t}=e.__reatom,n=t[0];for(let e=1;e<t.length;e++)n=t[e].bind(null,n);e.__reatom.pipeline=n};function nt(e,t,n){let r=j[j.length-2],i=j[j.length-1],a=i.atom,o=a.__reatom,{reactive:s}=o,c=!s||t!==null,{error:l,state:u}=i,d=i.pubs[0]===null,f=i.pubs.length!==1,p=i.subs.length!==0,m=i.state instanceof ct;if(o.processing===0&&(c||d||f&&!p)||!l&&m){let f=10;for(;f--;){d||(j[j.length-1]=i=he(i)),s&&o.processing++;try{m&&(i.state=i.state.initState()),m=!1,i.state=n?(s?Ee:et)(e,...t??[]):t===null?e():e.apply(null,t),i.error=null}catch(e){i.error=e??new A(`Unknown error`),m&&(i.state=void 0)}i.pubs[0]??=r.root.frame,!c&&r.atom.__reatom.linking&&r.pubs.push(i);let h=!Object.is(u,i.state)||!Object.is(l,i.error);if((c||!d)&&p&&h&&_e(i),c&&h&&ye(a),s&&(o.processing--,o.processing>0&&(o.processing=0,!c))){if(f===0)throw new A(`Stuck in recursion`);i.pubs[0]=null,d=!0,r.atom.__reatom.linking&&r.pubs.pop()}else break}}else r.atom.__reatom.linking&&r.pubs.push(i);if(i.error!=null)throw i.error;return i.state}function rt(e,...t){return nt(e,t.length>0?t:null,!1)}function it(){return`[Atom ${this.name}]`}function at(){return this()}var ot=(e,t,n=!1)=>{let r=e;return r.extend=dt,r.set=n?function(...t){if(t.length===0)throw new A(`Missing payload`);return ue.current=t,e()}:void 0,r.subscribe=we.bind(r),r.__reatom={reactive:t.reactive,middlewares:t.middlewares,pipeline:null,writable:n,processing:0,linking:!1,onConnect:void 0,_frame:void 0},r.toString=it,r.toJSON=at,r},st=(e,...t)=>{if(t.length===0)throw new A(`Missing payload`);return ue.current=t,e()},ct=class{initState;constructor(e){this.initState=e,this.initState=e}},lt=(e,t=N(`atom`,e?.computed?.name))=>{de.enabled&&(t=`anonymous`);let n=ot(function(){let r=n.__reatom,{reactive:i}=r;if(i&&!ue.current&&arguments.length)throw new A(`Can't call atom "${t}" with arguments, use .set instead`);let a=ue.current;if(!i){a=[];for(let e=0;e<arguments.length;e++)a.push(arguments[e])}let o=a!=null;if(ue.current=null,o&&!r.writable)throw new A(`Computed can't accept parameters`);let s=L(),c=I.count===1?r._frame:pe(n,s.root);if(c===void 0){if(i&&r.processing>0)throw new A(`Cyclic initialization`);typeof(c={error:null,state:e.initState,"var#abort":void 0,atom:n,pubs:[null],subs:[],run:fe,root:s.root}).state==`function`&&(c.state=new ct(c.state)),me(c)}try{j.push(c);let e;return e=r.pipeline===null?nt(r.middlewares[0],o?a:null,!0):o?a.length===1?r.pipeline(a[0]):r.pipeline.apply(null,a):r.pipeline(),i?e:e.at(-1).payload}finally{j.pop()}},{reactive:e.reactive??!0,middlewares:[e.computed??oe,e.reactive===!1?et:Ee,rt]},e.writable??!0);return t&&Object.defineProperty(n,"name",{value:t,configurable:!0}),e.middlewares&&(n.__reatom.middlewares=e.middlewares,tt(n)),ce.length===0?n:n.extend(...ce)},P=(e,t)=>lt({initState:e},t),F=(e,t)=>(function(e){if(typeof e!=`function`)throw new A(`function expected`)}(e),lt({computed:e,writable:!1},t)),I=l(`context`,()=>{let e=ot(function(){return L().root.frame},{reactive:!1,middlewares:[oe]});return e.count=0,e.start=(t=L)=>{e.count++;let n={error:null,state:{store:new WeakMap,frames:new WeakMap,inits:new WeakMap,memoKey:new WeakMap,scheduled:!1,notify:d,hook:[],compute:[],cleanup:[],effect:[],pushQueue(e,t){this[t].push(e)},frame:void 0},"var#abort":void 0,atom:e,pubs:[null],subs:[],run:fe,root:void 0};return n.root=n.state,n.state.frame=n,n.state.notify=R(d,n),n.run(t)},e.reset=()=>{let t=e();(t.root=t.state=e.start().state).frame=t},e}),ut=e=>pe(e,L().root),L=()=>{if(j.length===0)throw new A(`missing async stack`);return j[j.length-1]},R=(e,t=L())=>t.run.bind(t,e);j.push(I.start());function dt(...e){for(let t of e){let e=t(this);if(this!==e){if(ge(e))throw new A(`extension can not change the atom reference, use middleware instead`);if(!e)throw new A(`extension can not return nothing`);for(let t in e){if(t in this&&this[t]!==e[t])throw new A(`extension can not override existing methods: ${t}`);this[t]=e[t]}}}return this}var ft=(e,t=`invalidation`)=>n=>{let r=e(n);if(typeof r!=`function`)throw new A(`function expected`);let{middlewares:i,reactive:a}=n.__reatom,o=t===`read`?i.length:t===`computed`?i.indexOf(a?Ee:et):i.indexOf(rt);return i.splice(o===-1?i.length:o,0,r),tt(n),n},pt=e=>{if(typeof e!=`function`)throw new A(`function expected`);return ft(t=>(t.__reatom.writable=!0,(n,...r)=>t.__reatom.reactive&&r.length===0?n():n(e(...r))))},mt=Symbol.for(`reatom.onAbortSubscriptionChange`),ht=(e=L())=>{let t=e.root.frames.get(e.atom);return t||e.root.frames.set(e.atom,t={prev:null,next:e}),t.next!==e&&(t.prev=t.next,t.next=e),t.prev},gt=class{_findReactiveStartIndex=0;create;name;constructor(e){this.name=e?.name?`var#${e.name}`:N(`var`),this.create=e?.create??v,this.run=m((e,t,...n)=>{if(e===void 0)throw new A(`Variable value cannot be undefined`);return L()[this.name]=e,t(...n)},`${this.name}.run`),this.createAndRun=m((e,...t)=>(L()[this.name]=this.create(),e(...t)),`${this.name}.createAndRun`),this.spawn=m((e,...t)=>e(...t),`${this.name}.spawn`)}get(e){return this.find(v,e)}require(e){let t=this.find(v,e);if(t===void 0)throw new A(`Variable is not set`);return t}run;createAndRun;spawn;first(e=L()){return e[this.name]}has(e){return this.find(void 0,e)!==void 0}find(e=e=>e,t=L()){let n=e(t[this.name]);if(n!==void 0||t.atom===this.spawn)return n;for(let n=t.atom.__reatom.reactive?this._findReactiveStartIndex:0;n<t.pubs.length;n++){let r=t.pubs[n];if(r!==null&&r.atom!==I){let t=this.find(e,r);if(t!==void 0)return t}}}set(...e){return L()[this.name]=this.create(...e)}},_t=(...e)=>{typeof e[0]!=`function`&&e.unshift(v);let[t,n]=e;if(n===`abort`)throw new A(`This name is reserved for internal abort variable`);return new gt({create:t,name:n})},vt=_t(`_wrap`),z=(e,t=L())=>{let{root:n}=t;if(typeof e==`function`){B.throwIfAborted(t);let r=function(...r){return t.run(()=>(n!==n.frame.root&&O(`context reset`),B.throwIfAborted(t),e(...r)))};return vt.first(t)?.(r)??r}e instanceof Promise||(e=Promise.resolve(e));let r,i,a=e=>{r&&(r.controller.signal.aborted&&i?.catch(_),r.unsubscribe()),queueMicrotask(()=>void j.push(t)),e(),queueMicrotask(()=>void j.pop())},o=!1;return i=new Promise(async(t,s)=>{try{r=B.subscribe(e=>{i&&(a(()=>s(e)),a=_)});let o=await e;n!==n.frame.root&&O(`context reset`),a(()=>t(o))}catch(e){D(e)&&(o=!0,i?.catch(_)),a(()=>s(e))}}),o&&i.catch(_),i},yt,bt=class extends AbortController{name;spawned;constructor(e,t=!1){super(),this.name=e,this.spawned=t}abort(e){super.abort(D(e)?e:ne(`${this.name} ${String(e)}`))}},B=new class extends gt{_findReactiveStartIndex=1;find(e,t){let n;return super.find(t=>(n=e?e(t):t)!==void 0||t?.spawned?!0:void 0,t),n}constructor(){super({name:`abort`,create:e=>{let t=new bt(L().atom.name);return e instanceof bt?e:e instanceof AbortController?Object.assign(e,{name:t.name,abort:t.abort,spawned:!1}):t}}),this.createAndRun.extend(p(()=>(e,...t)=>{let n=e(...t);return n instanceof Promise?Object.assign(n,{controller:this.require()}):n}))}subscribe(e){let t=L(),n=t[`var#abort`]??this.set(),r=new AbortController,i=()=>r.abort(yt??=ne(`unsubscribe`)),a=R(function(t){i(),n.abort(t.reason),e?.(t.reason)},t),o=[],s=e=>a(e.target);return r.signal.addEventListener(`abort`,()=>{for(let e of o)e.signal.removeEventListener(`abort`,s),e[mt]?.(-1);o.length=0},{once:!0}),this.find(e=>{if(e?.signal.aborted)throw a(e.signal),n.signal.reason;e&&(o.push(e),e.signal.addEventListener(`abort`,s),e[mt]?.(1))}),{controller:n,unsubscribe:i,[Symbol.dispose]:i,[Symbol.asyncDispose]:i,listenerController:r}}throwIfAborted(e){this.find(re,e)}},V=(e,...t)=>{let n=L().atom.__reatom,{linking:r}=n;if(!r)return e(...t);try{return n.linking=!1,e(...t)}finally{n.linking=r}},xt=e=>{if(!e.__reatom.reactive)throw new A(`Only reactive atoms can be reset`);let t=ut(e);t&&(he(t).pubs.splice(1),t.subs.length>0&&_e(t))},St=e=>(xt(e),e()),Ct=e=>t=>(Object.assign(t,{fromJSON:e}),t),wt=e=>t=>(Object.assign(t,{toJSON:()=>e(t())}),t),Tt=e=>e instanceof Map?e:new Map(e),Et=(e=new Map,t=N(`mapAtom`))=>{let n=Tt(e);return P(n,t).extend(e=>({setState(t){return typeof t==`function`&&(t=t(e())),st(e,()=>Tt(t))}})).extend(e=>Object.assign(e,{set:m((t,n)=>e.setState(e=>{let r=e.get(t);return Object.is(r,n)&&(n!==void 0||e.has(t))?e:new Map(e).set(t,n)}),`${e.name}.set`)})).extend(h(e=>({getOrCreate:(t,n)=>{let r=e();if(r.has(t))return r.get(t);let i=n();return e.set(t,i),i},delete:t=>e.setState(e=>{if(!e.has(t))return e;let n=new Map(e);return n.delete(t),n}),clear:()=>e.setState(new Map),reset:()=>e.setState(n)}))).extend(e=>({size:F(()=>e().size,`${e.name}.size`)})).extend(Ct(e=>{if(!Array.isArray(e))throw new A(`Map snapshot should be an array of entries.`);return new Map(e)})).extend(wt(e=>[...e]))},en=-1,tn=e=>e instanceof Promise,nn=l(`cacheVar`,()=>_t((e,t=!1,n)=>({isCached:!0,isSWR:t,payload:e&&e.version>0?{value:e.value}:void 0,promise:n}),`cache`)),rn=({ignoreAbort:e,initData:t=!0,length:n=5,paramsLength:r,staleTime:i=3e5,swr:a,withPersist:o,paramsToKey:s,isEqual:c=C}={})=>t=>{if(`cacheAtom`in t)throw new A(`cacheAtom already attached to the target`);let l=e=>a===void 0?e.length===0:!!a,u=t=>e??(t.length===0||l(t));i!==1/0&&(i=Math.min(ae,i));let d=s?(e,t=V(E))=>{let n=s(e);return{cached:t.get(n),key:n}}:(e,t=V(E))=>{for(let[n,r]of t)if(c(n,e))return{cached:r,key:n};return{cached:void 0,key:e}},m=(e=V(E))=>{for(let n of e.values())if(n.version>0&&(!t||n.lastUpdate>t.lastUpdate))var t=n;return t},g=e=>{for(let[r,i]of e)if(!n||n.lastUpdate>i.lastUpdate)var t=r,n=i;n&&e.delete(t)},v=(e,t=i)=>{let n=i===1/0?en:ie(R(()=>{E().get(e)?.clearTimeoutId===n&&E.delete(e)}),t);return n.unref?.(),n},y=e=>r===void 0?e:e.slice(0,r),b=e=>{let t=[];for(let n of e.pubs)n!==null&&n.atom!==I&&t.push(n.state);return y(t)},x=e=>{if(e){if(e.promise)return!u(e.params)&&(e.controller.signal.aborted||e.controller!==B.get())?void 0:{result:e.promise};if(e.version>0)return{result:e.isAsync??ee(t)?Promise.resolve(e.value):e.value}}},S=()=>B.get()??B.set(new bt(`${t.name}.withCache`)),ee=e=>`onFulfill`in e&&typeof e.onFulfill==`function`,w=(e,t)=>{let n=t.promise;tn(n)&&n.then(R(n=>{E().get(e)===t&&(!u(t.params)&&t.controller.signal.aborted?t.version>0?E.set(e,{...t,promise:void 0}):E.delete(e):E.set(e,{...t,promise:void 0,value:n,version:t.version+1}))}),R(()=>{E().get(e)===t&&(t.version>0?E.set(e,{...t,promise:void 0}):E.delete(e))}))},T=(e,t,r,i,a)=>{t&&clearTimeout(t.clearTimeoutId);let o=tn(i),s={clearTimeoutId:v(e),isAsync:o,promise:o?i:void 0,value:o?t?.value:i,version:o?t?.version??0:(t?.version??0)+1,controller:a,lastUpdate:Date.now(),params:r},c=E.set(e,s);return c.size>n&&g(c),o&&w(e,s),s},te=(e,t,n,r,i)=>B.spawn(T,e,t,n,r,i),E=t.cacheAtom=Et([],`${t.name}._cacheAtom`).extend(h(()=>({setWithParams:(e,n)=>{e=y(e);let{cached:r,key:i}=d(e);r&&clearTimeout(r.clearTimeoutId),E.set(i,{clearTimeoutId:v(i),isAsync:r?.isAsync??ee(t),promise:void 0,value:n,version:r?r.version+1:1,controller:new AbortController,lastUpdate:Date.now(),params:e})},deleteWithParams:e=>{let{cached:t,key:n}=d(y(e));t&&E.delete(n)},invalidate:()=>{if(t.__reatom.reactive)return E.clear(),St(t);let e=m();return E.clear(),e?t(...e.params):null}}))).extend(()=>({options:{ignoreAbort:e,length:n,paramsLength:r,staleTime:i,swr:a??!1,withPersist:o}}));return o&&E.extend(o({key:E.name,fromSnapshot:(e,t=new Map)=>{if(e.length<=t?.size&&e.every(([,{params:e,value:n}])=>{let{cached:r}=d(e,t);return!!r&&C(r.value,n)}))return t;let n=new Map(e);for(let[e,t]of n)i-(Date.now()-t.lastUpdate)<=0?n.delete(e):(clearTimeout(t.clearTimeoutId),t.clearTimeoutId=v(e,i-(Date.now()-t.lastUpdate)));for(let[e,r]of t)if(r.promise){let{cached:t}=d(r.params,n);t?t.promise=r.promise:n.set(e,r)}return n},time:Math.min(i,ae),toSnapshot:e=>[...e].filter(([,e])=>!e.promise)})),f(t)?(t.extend(p(()=>function(e,...t){let n=y(t),r=l(n),{cached:i,key:a}=d(n),o=x(i);if(i?.promise&&o)return nn.set(),o.result;if(o&&!r)return nn.set(i),o.result;let s=e(...t),c=B.get()??S();return T(a,i,n,s,c),o&&nn.set(i,!0,tn(s)?s:void 0),s})),{cacheAtom:E}):(t.extend(ft(()=>e=>{let t=L(),n=S(),r=e(),i=B.get()??n,a=b(t),o=l(a),{cached:s,key:c}=d(a),u=x(s);return u?(o&&!s?.promise?te(c,s,a,r,i):(tn(r)&&r.catch(_),i.abort(`cache`),B.set()),nn.set(s,o&&!s?.promise,o&&!s?.promise&&tn(r)?r:void 0),u.result):(T(c,s,a,r,i),r)},`computed`)),{cacheAtom:E})},an=l(`connectLogger_stateLogMap`,()=>new Map),on=m((...e)=>e,`LOG`).extend(e=>({state(t,n){return an.has(t)&&Object.is(an.get(t),n)||(an.set(t,n),e(t,n)),n},label:m((e,...t)=>(typeof e==`string`||console.log(new A(`LOG label must be a string`)),t),`LOG.label`)})),sn=e=>b(e)||typeof e==`function`,cn=(e,t)=>{if(e.length!==t.length)return!1;for(let n=0;n<e.length;n++)if(e[n]!==t[n])return!1;return!0},ln=Symbol(`Reatom linked list commit`),un=0,dn=()=>++un,fn=Object.freeze([]),pn=new WeakMap,mn=(e,t)=>{let n=pn.get(e);if(!n||n.gen!==t)return;let r=n.pending;n.pending=[];for(let e=0;e<r.length;e+=2){let t=r[e],n=r[e+1];t.changes=[];let i=t[ln];i&&(i.changes=null,i.prev=void 0);let a=n?.[ln];a&&(a.prev===i&&(a.prev=void 0),a.closed=!0)}},hn=(e,t)=>{let{root:n}=L(),r=pn.get(n);r||pn.set(n,r={gen:0,scheduled:!1,pending:[]}),r.pending.push(e,t),r.gen++,r.scheduled||(r.scheduled=!0,u(()=>{r.scheduled=!1;let e=r.gen;u(()=>mn(n,e),`effect`)},`cleanup`))},gn=(e,t)=>{if(e===t.version)return fn;if(e===void 0)return null;let n=t[ln];if(!n||!n.changes)return null;if(n.base===e)return n.changes;let r=[n.changes];for(;n=n.prev;){if(!n.changes)return null;if(r.push(n.changes),n.base===e){let e=[];for(let t=r.length;t--;)for(let n of r[t])e.push(n);return e}}return null},_n=Object.freeze({shift:0,appended:!1,prepended:-1}),vn=Object.freeze({shift:0,appended:!0,prepended:-1}),yn=Object.freeze({shift:null,appended:!1,prepended:-1}),bn=(e,t)=>{if(e===t)return _n;let n=gn(e.version,t);if(!n)return yn;let r=e.tail,i=!0,a=!0,o=0;for(let e of n)if(e.kind!==`insert`||(i&&e.after===r?r=e.nodes[e.nodes.length-1]:i=!1,a&&e.after===null?o+=e.nodes.length:a=!1,!i&&!a))return yn;return i?vn:{shift:o,appended:!1,prepended:o}},xn=(e,t,n,r)=>{if(t<0||t>=e.size)return null;let i=n?Math.abs(t-r):1/0,a=e.size-1-t,o,s;i<=t&&i<=a?(o=n,s=r):t<=a?(o=e.head,s=0):(o=e.tail,s=e.size-1);let c=H(e).LL_NEXT,l=H(e).LL_PREV;for(;s<t;)o=o[c],s++;for(;s>t;)o=o[l],s--;return o},Sn=(e,t,n)=>{let r=[];for(let i=t;i!==null&&r.length<n;i=i[H(e).LL_NEXT])r.push(i);return r},Cn=Symbol(`Reatom linked list owner`),wn=Symbol(`Reatom linked list root`),Tn=Symbol(`Reatom linked list links`),En=e=>e,H=e=>En(e)[Tn],er=(e,t)=>t[H(typeof e==`function`?e():e).LL_NEXT]??null,tr=(e,t)=>t[H(typeof e==`function`?e():e).LL_PREV]??null,nr=new WeakMap,rr=0,ir=e=>({LL_PREV:Symbol(`Reatom linked list ${e}prev`),LL_NEXT:Symbol(`Reatom linked list ${e}next`),[Cn]:Symbol(`Reatom linked list ${e}owner`)}),ar=e=>{let{root:t}=L(),n=nr.get(t);return n||nr.set(t,n=++rr),{[Tn]:e,[wn]:n,head:null,tail:null,size:0,version:dn(),changes:[]}},or=e=>{let t=[],n=e[ln];return{...e,version:dn(),changes:t,[ln]:{base:e.version,changes:t,prev:n&&!n.closed&&n.changes?n:void 0}}},sr=(e,t)=>{if(!t)return!1;let n=H(e),r=t[n.LL_PREV];return(r?r[n.LL_NEXT]:e.head)===t&&t[n[Cn]]===En(e)[wn]},cr=(e,t)=>{let n=t[H(e)[Cn]];if(n&&n!==En(e)[wn])throw new A(`A linked list node cannot be shared across contexts. Create a fresh node per context.`);return n},lr=(e,t,n)=>{let r=e,i=t,a=n,o=H(r).LL_PREV,s=H(r).LL_NEXT;if(i!==a){if(cr(r,i)||(i[H(r)[Cn]]=En(r)[wn]),a){let e=a[s];i[o]=a,i[s]=e,a[s]=i,e&&(e[o]=i),r.tail===a&&(r.tail=i)}else i[o]=null,i[s]=r.head,r.head&&(r.head[o]=i),r.tail||=i,r.head=i;r.size++}},ur=(e,t)=>{let n=e,r=t,i=H(n).LL_PREV,a=H(n).LL_NEXT;n.head===r?n.head=r[a]:r[i]!==null&&(r[i][a]=r[a]),n.tail===r?n.tail=r[i]:r[a]!==null&&(r[a][i]=r[i]),r[i]=null,r[a]=null,n.size--},dr=(e,t,n)=>{if(t===n)return;let r=H(e).LL_PREV,i=t[r],a=n[r];a===t?(ur(e,t),lr(e,t,n)):i===n?(ur(e,n),lr(e,n,t)):(ur(e,t),ur(e,n),lr(e,t,a),lr(e,n,i))},fr=e=>{let t=H(e).LL_PREV,n=H(e).LL_NEXT,r=e.head;for(e.head=null,e.tail=null,e.size=0;r;){let e=r[n];r[t]=null,r[n]=null,r=e}},pr=(e,t,n)=>{for(let r of t)lr(e,r,n),n=r},mr=(e,t)=>{for(let n of t)ur(e,n)},hr=(e,t,n)=>{let r=H(e).LL_PREV,i=H(e).LL_NEXT,a=t[0],o=t[t.length-1],s=a[r],c=o[i];s?s[i]=c:e.head=c,c?c[r]=s:e.tail=s;let l=n?n[i]:e.head;a[r]=n,o[i]=l,n?n[i]=a:e.head=a,l?l[r]=o:e.tail=o},gr=(e,t)=>{switch(t.kind){case`insert`:pr(e,t.nodes,t.after);break;case`move`:hr(e,t.nodes,t.after);break;case`remove`:mr(e,t.nodes);break;case`swap`:dr(e,t.a,t.b);break;case`clear`:fr(e)}},_r=(e,t)=>{gr(e,t),e.changes.push(t)},vr=(e,t,n)=>{for(let r=0;r<t.length;r++){let i=t[r];if((n?er(e,n):e.head)===i)n=i;else{if(sr(e,i))_r(e,{kind:`move`,nodes:[i],after:n});else{let a=[i];for(;r+1<t.length&&!sr(e,t[r+1]);)a.push(t[++r]);_r(e,{kind:`insert`,nodes:a,after:n})}n=t[r]}}},yr=(e,t)=>{let n=new Set(t);if(n.size!==t.length)throw new A(`A derived list must contain distinct nodes.`);let r=[];for(let t=e.head;t;t=er(e,t))n.has(t)||r.push(t);r.length&&_r(e,{kind:`remove`,nodes:r}),vr(e,t,null)},br=(e,t)=>{let{head:n}=e,r=H(e).LL_NEXT,i=[],a=0;for(;n;)t!==void 0&&t[a]!==n&&(t=void 0),i.push(n),n=n[r],a++;return i.length===t?.length?t:i},xr=(e,t,n,r)=>{let i=Object.assign(t?or(t):ar(e),n);return r(i),t&&!i.changes.length?Object.assign(t,n):(t&&hn(t,i),i)},Sr=e=>({has:t=>sr(e(),t),array:F(t=>br(e(),t),`${e.name}.array`),__reatomLinkedList:!0}),Cr=e=>Object.assign(e,Sr(e)),wr=e=>e?.__reatomLinkedList===!0,Tr=(e,t)=>e.splice(0).forEach(e=>e.abort(t)),Er=(e=`last-in-win`)=>t=>{let n=new WeakSet,r=()=>pi(`withAbort`,()=>({activeControllers:[],lastFirstInWin:null})),i=(i,...a)=>{let o=L(),s=ht(o),c=s&&B.first(s),l=o.state,d=r(),f=d.activeControllers;e===`first-in-win`&&f.length>0&&O(`first-in-win processing`);let p=B.set(new bt(`${t.name}.withAbort`)),m=0;p[mt]=e=>{(m+=e)===0&&k(f,p)};let h,g=!1;t.__reatom.reactive&&n.delete(o),c&&e===`last-in-win`&&!t.__reatom.reactive&&Tr(f,`concurrent`);try{l=i(...a)}catch(e){h=e,g=!0}if(c&&e===`last-in-win`&&t.__reatom.reactive&&!n.has(o)){if(B.set(c),g)throw h;return l}if(g)throw h;f.push(p),e===`first-in-win`&&(d.lastFirstInWin=p);let v=t.__reatom.reactive?l:l.at(-1)?.payload;if(v instanceof Promise){let n=!1,r;r=new Promise(async(t,i)=>{let a;try{a=B.subscribe(e=>{v.catch(_),r?.catch(_),i(e)});let e=await v;m===0&&k(f,p),re(a.controller),a.unsubscribe(),t(e)}catch(e){m===0&&k(f,p),D(e)&&(n=!0,r?.catch(_)),a?.unsubscribe(),i(e)}e===`finally`&&queueMicrotask(()=>p.abort(`finally`))}),n&&r.catch(_),t.__reatom.reactive?l=r:l.at(-1).payload=r}else m===0&&u(()=>{m===0&&k(f,p)},`effect`);return l};return t.__reatom.reactive&&ft(()=>(t,...i)=>{let a=L(),o=ht(a),s=o&&B.first(o);return e===`last-in-win`&&s&&Tr(r().activeControllers,`concurrent`),n.add(a),t(...i)},`computed`)(t),ft(()=>i)(t),{abort:m(n=>{let i=ut(t),a=i?.run(r),o=a?.activeControllers;o&&o.length!==0||(e===`first-in-win`?a?.lastFirstInWin&&(o=[a.lastFirstInWin]):i?.[`var#abort`]&&(o=[i[`var#abort`]])),o&&Tr(o,n||`abort`)},`${t.name}._abort`)}},ei=e=>{if(typeof e!=`function`)throw new A(`function expected`);return ft(()=>function(t,...n){let r=L(),i=r.state,a={state:i};return u(()=>{Object.is(i,a.state)||r.run(e,a.state,i)},`hook`),a.state=t(...n),a.state})},ti=e=>{if(typeof e!=`function`)throw new A(`function expected`);return ft(t=>{if(t.__reatom.reactive)throw new A(`withCallHook can be used only with actions`);return function(t,...n){let r=L(),i=r.state,a={state:i};return u(()=>{if(!Object.is(i,a.state))for(let t=i?.length??0;t<a.state.length;t++){let{params:n,payload:i}=a.state[t];r.run(e,i,n)}},`hook`),a.state=t(...n),a.state}})},ni=(e,t)=>{let{middlewares:n}=e.__reatom,r=new Set(n);e.extend(ti(t));let i=n.find(e=>!r.has(e));if(!i)throw new A(`Failed to add call hook`);return()=>{let t=n.indexOf(i);t!==-1&&(n.splice(t,1),tt(e))}},ri=(e,{tail:t=!0}={})=>ft(()=>function(n,r){if(t)r=n(r),r=e(r);else{let t=L(),i=ht(t)?.pubs,a=!i;r=e(t.state);let o=!a&&i.length>t.pubs.length&&Te(t,i,t.pubs.length);(a||o)&&(r=n(r))}return r},`computed`),ii=e=>t=>((t.__reatom.onConnect??=m(_,`${t.name}.withConnectHook`).extend(Er())).extend(ti(async()=>{try{let n=e(t);n instanceof Promise&&(n=await z(n)),typeof n==`function`&&B.subscribe(()=>B.spawn(n))}catch(e){if(!D(e))throw e}})),t),ai=e=>ii(t=>()=>e(t)),oi=()=>e=>{let{subscribe:t}=e;return e.subscribe=m(n=>{let r,i=B.subscribe(()=>r?.());return r=t.call(e,n),()=>{r(),i.controller.abort(`unsubscribe`)}},`${e.name}._subscribe`),e},si=e=>{let t={};return ft(()=>function(n,...r){let i=L();return i.root.inits.has(t)||(i.root.inits.set(t,null),i.state=typeof e==`function`?e(i.state,...r):e),n(...r)})},ci=(e,t=`hook`)=>si(n=>{let r=L();return u(()=>r.run(e,r.state,r.atom),t),n}),li=(e=S)=>t=>(g(t?.__reatom?.reactive===!0,`withMemo can be used only with atoms`,A),t.extend(ft(()=>function(t,...n){let r=L().state,i=t(...n);return e(r,i)?r:i}))),ui=e=>{if(!sn(e))throw new A(`A linked list mapper must return an object or function.`);return e};function di(e,t,n={}){let{name:r=N(`${e.name}.reatomListMap`),cache:i=!0,...a}=typeof n==`string`?{name:n}:n;if(!(`__reatomLinkedList`in e))return fi(e.items,t,r);let o=ir(`map `),s=Symbol(`Reatom linked list map origin`);return Cr(F(n=>{let r=e();if(n?.sourceVersion===r.version)return n;let c=gn(n?.sourceVersion,r),l=c?.length??0;for(;l&&c[l-1].kind!==`clear`;)l--;let u=!i&&l?new WeakMap:n?.models??new WeakMap,d,f=e=>d?.has(e)?d.get(e):u.get(e),p=e=>{let r=f(e);if(!r){r=ui(V(t,e));let i=r[s];if(i&&i!==e&&f(i)===r)throw new A(`A linked list mapper must return distinct nodes.`);u===n?.models?(d??=new Map).set(e,r):u.set(e,r),r[s]=e}return r};return xr(o,n,{sourceVersion:r.version,models:u},e=>{if(c){l&&e.size&&e.changes.push({kind:`clear`});for(let t=l;t<c.length;t++){let r=c[t];if(e.changes.push(r.kind===`swap`?{kind:`swap`,a:p(r.a),b:p(r.b)}:r.kind===`clear`?r:r.kind===`remove`?{kind:`remove`,nodes:r.nodes.map(p)}:{kind:r.kind,nodes:r.nodes.map(p),after:r.after&&p(r.after)}),!i&&r.kind===`remove`)for(let e of r.nodes)u===n?.models?(d??=new Map).set(e,void 0):u.delete(e)}l&&a.onClear?.(e);for(let t of e.changes)gr(e,t)}else{let t=[];for(let e=r.head;e;e=er(r,e))t.push(p(e));if(yr(e,t),!i){for(let t of e.changes)if(t.kind===`remove`)for(let e of t.nodes)u.delete(e[s])}}if(d)for(let[e,t]of d)t?u.set(e,t):u.delete(e);for(let t of e.changes)if(t.kind===`swap`)a.onSwap?.(t);else if(t.kind!==`clear`)for(let e of t.nodes)t.kind===`move`?a.onMove?.(e):t.kind===`remove`?a.onRemove?.(e,e[s]):a.onCreate?.(e)})},r))}var fi=(e,t,n)=>{let r=ir(`window `);return Cr(F(n=>{let i=e();return xr(r,n,{items:i},e=>{let r=new Map,a;if(n){let e=n.tail;for(let t=n.items.length;t--;){let i=n.items[t],o=r.get(i);o&&(a??=new Map).set(e,o),r.set(i,e),e=tr(n,e)}}yr(e,i.map(e=>{let n=r.get(e);if(!n)return ui(V(t,e));let i=a?.get(n);return i?r.set(e,i):r.delete(e),n}))})},n))},pi=(e,t)=>{let n=L(),r=n.root.memoKey,i=r.get(n.atom);return i===void 0&&r.set(n.atom,i={}),e in i?i[e]:i[e]=t()},mi=new WeakMap,hi=(e,t=()=>!1,n)=>{let r=L();if(r.atom===I)throw new A(`memo can be used only inside atoms or actions`);let i=n!==void 0;if(!n){n=e.toString();let t=mi.get(r);if(t?.pubs!==r.pubs&&(t={pubs:r.pubs,sources:{}},mi.set(r,t)),n in t.sources)throw new A(`multiple memo with the same "toString" representation is not possible`);t.sources[n]=!0}return pi(n,()=>{let a=!0;return F(n=>{let r=e(n),i=a||!t(r,n)?r:n;return a=!1,i},i?`${r.atom.name}._memo#${n}`:N(`${r.atom.name}._memo`))})()},gi=(e,t,n)=>{if(typeof e!=`number`||Number.isNaN(e))throw new A(`The "${t}" of the view "${n}" should be a number, received "${String(e)}".`);return e>0?Math.floor(e):0},_i=new WeakMap;function vi(e,t,n=N(`${e.name}.view`)){let r=wr(e),i=F(i=>{let a=e(),o=t.offset(),s=t.limit(),c=gi(o,`offset`,n),l=gi(s,`limit`,n),u,d,f,p;if(r){let e=a;u=e.size,d=Math.min(c,u);let t=i&&_i.get(i),n=t?bn(t.list,e).shift:null,r=xn(e,d,n===null?null:t.node,n===null?0:t.offset+n);r&&(p={list:e,offset:d,node:r}),f=Sn(e,r,l)}else{let e=a;u=e.length,d=Math.min(c,u),f=e.slice(d,d+l)}let m={items:f,offset:d,size:u};return i&&cn(i.items,f)&&(m=i.offset===d&&i.size===u?i:{items:i.items,offset:d,size:u}),p&&_i.set(m,p),m},n),a=F(()=>i().items,`${n}.items`);return i.extend(()=>({items:a}))}var yi=Object.freeze([]),bi=Object.freeze([]),xi=(e,t)=>sn(t)?e.objects.get(t):e.primitives.get(t),Si=(e,t,n)=>sn(t)?e.objects.set(t,n):e.primitives.set(t,n),Ci=e=>typeof e==`number`&&e>=0&&e!==1/0,wi=(e,t)=>Math.min(Math.max(0,e),t),Ti=(e,t)=>{let n=Math.floor(e/t);return(n+1)*t<=e?n+1:n*t>e?n-1:n},Ei=(e,t)=>{let n=Math.max(0,e);return t<=0?0:n<t?n:Math.max(0,t-1)},ea=(e,t)=>e&&cn(e,t)?e:t,ta=(e,t)=>{let{anchorIndex:n}=e,r=e.anchorItem??e.source[n];if(n<t.length&&t[n]===r)return n;let i=t.indexOf(r);return i>=0?i:Math.min(n,t.length-1)};function na(e,t,n=N(`${e.name}.virtual`)){let{itemSize:r,overscan:i=1}=t,a=typeof r==`number`||ge(r),o=wr(e),s=()=>{let e=ge(t.columns)?t.columns():t.columns??1;if(!Number.isSafeInteger(e)||e<1)throw new A(`The "columns" of the virtual "${n}" should be a positive integer.`);return e};typeof t.columns==`number`&&s();let c=()=>{let e=ge(r)?r():r;if(typeof e!=`number`||!(e>0&&e!==1/0))throw new A(`The "itemSize" of the virtual "${n}" should be a positive number, received "${String(e)}".`);return e};if(typeof r==`number`&&c(),typeof i!=`number`||!(i>=0))throw new A(`The "overscan" of the virtual "${n}" should be a non-negative number, received "${i}".`);let l=Math.floor(i),u=(e,t)=>{if(typeof e!=`number`||Number.isNaN(e))throw new A(`The "${t}" of the virtual "${n}" should be a number, received "${String(e)}".`);return e>0?e:0},d=(e,t,n)=>{let r=0;if(o){let i=e;for(let e=i.head,a=0;e;e=er(i,e),a++){let i=t(e,a);if(n(e,a,r,i))return{index:a,start:r,size:i};r+=i}return null}let i=e;for(let e=0;e<i.length;e++){let a=t(i[e],e);if(n(i[e],e,r,a))return{index:e,start:r,size:a};r+=a}return null},f=P(t.viewportSize??0,`${n}.viewportSize`),p=()=>u(f(),`viewportSize`),h=t.stickToEnd??P(!1,`${n}.stickToEnd`),g=P({offset:0},`${n}._scrollRequest`),_=P(()=>({objects:new WeakMap,primitives:new Map,hasMeasured:!1,pending:new Map}),`${n}._measured`),v=F(t=>{let i=e(),u=_(),f=s();if(f>1&&(!a||u.hasMeasured))throw new A(`Multiple columns in the virtual "${n}" require a uniform itemSize.`);let m=a?c():void 0,v=p(),y=h(),b=g(),x=o?i:null,S=x?null:i,C=x?x.size:S.length,ee=!t||t.request!==b,w=t&&t.source!==i?t.turn:void 0,T=!1,te=(e,t)=>{if(m!==void 0)return m;let i=L().pubs.length,a=r(e);if(L().pubs.length>i&&(T=!0),!Ci(a))throw new A(`The size of the item ${t} in the virtual "${n}" should be a non-negative finite number, received "${String(a)}".`);return a},E=(e,t)=>xi(u,e)??te(e,t),ne=e=>sn(e)&&sr(x,e),re=e=>(u.pending.clear(),{source:i,count:C,columns:f,uniformSize:m,isReactive:T,request:b,turn:ee?b.turn:t.source===i?t.turn:void 0,headNode:null,headIndex:0,windowCount:0,beforeSize:0,windowSize:0,scrollOffset:0,items:yi,windowSizes:bi,anchorItem:void 0,anchorIndex:-1,anchorOffset:0,...e,totalSize:Math.max(0,e.totalSize??0)});if(C===0)return re({});let D=t?.source===i,O=x&&t?t.source:null,ie=x&&O&&!D?bn(O,x):null,ae=!!ie?.appended,k=ie?.prepended??-1,oe=x&&O&&!D?gn(O.version,x):null,se=t?.scrollOffset??0,ce=!!t&&!y&&!ee&&!w&&t.anchorIndex>=0&&(se>0||t.columns>1&&t.anchorIndex>0||x!==null&&k>0),le=(e,t)=>w&&!ee?w===`next`?0:t:wi(y?t:ee?b.offset:e,t);if(m!==void 0&&!u.hasMeasured){let e=Math.ceil(C/f),n=e*m,r=ee?b.index??-1:-1,i=se;if(ce&&t){let e=t.anchorIndex;D||(e=x?k>0?e+k:ae?e:ne(t.anchorItem)?d(x,()=>0,e=>e===t.anchorItem).index:Math.min(e,C-1):ta(t,S)),r=e,i=Math.floor(e/f)*m+Ei(t.anchorOffset,m)}let a=le(i,Math.max(0,n-v)),o=Math.min(e,Ti(a,m)),s=Math.min(n,a+v),c=Ti(s,m),u=Math.min(e,c+Number(c*m<s)),p=Math.max(0,o-l),h=Math.min(e,u+l),g=Math.min(C,p*f),_=Math.min(C,h*f)-g,y=v>0&&o<e;Math.floor(r/f)!==o&&(r=o*f);let w=null,T;if(x){let e=t?.headNode?D||ae?0:k>0?k:null:null;w=xn(x,g,e===null?null:t.headNode,e===null?0:t.headIndex+e),T=ea(t?.items,Sn(x,w,_))}return re({headNode:w,headIndex:g,windowCount:_,beforeSize:p*m,windowSize:(h-p)*m,totalSize:n,scrollOffset:a,...T&&{items:T,anchorItem:y?T[r-g]:void 0},anchorIndex:y?r:-1,anchorOffset:y?Math.max(0,a-o*m):0})}let ue=0,de=null,j=se,fe,pe,me=!!t&&t.count>0&&!t.isReactive&&t.uniformSize===m&&(x?D||ae||k>0&&!!t.headNode:D),he=!1;if(me){let e=t.totalSize,n=t.headIndex,r=t.beforeSize,i=t.anchorIndex,a,o=t.scrollOffset,s=!0,c=x&&!D&&u.pending.size?new Set:null;if(x&&!D){pe=new Map;for(let t of oe)if(t.kind===`insert`){for(let n of t.nodes){let t=E(n,0);if(T){s=!1;break}pe.set(n,t),e+=t,c?.add(n),k>0&&(r+=t,ce&&(o+=t))}if(!s)break}k>0&&(n+=k,ce&&(i+=k))}let l=(t,n,s,c)=>{e+=t,c&&(r+=t),ce&&(c||s>=0&&s<i?o+=t:s===i&&(a=n))};if(s)for(let[e,r]of u.pending){let i=xi(u,e);if(x){if(c?.has(e)||!ne(e))continue;let a=t.items.indexOf(e);if(a<0){s=!1;break}let o=r??t.uniformSize??t.windowSizes[a]??te(e,n+a);if(T){s=!1;break}i!==o&&l(i-o,i,n+a,!1)}else{let n=r;for(let r=0;r<C;r++){if(S[r]!==e)continue;let a=r-t.headIndex;if(n??=t.uniformSize??(a>=0&&a<t.windowSizes.length?t.windowSizes[a]:void 0)??te(e,r),T){s=!1;break}l(i-n,i,r,r<t.headIndex)}if(!s)break}}s&&(ue=e,a!==void 0&&(o+=Ei(t.anchorOffset,a)-t.anchorOffset),j=o,(!x||t.headNode)&&(de={node:x?t.headNode:null,index:n,start:r}),he=!0)}if(!he){fe=[];let e=ce&&t&&x&&ne(t.anchorItem)?t.anchorItem:null,n=ce&&t?x?Math.min(t.anchorIndex,C-1):ta(t,S):-1;d(i,(e,t)=>{let n=E(e,t);return fe.push(n),ue+=n,n},(r,i,a,o)=>(ce&&(e?r===e:i===n)&&(de={node:x?r:null,index:i,start:a},j=a+Ei(t?.anchorOffset??0,o)),!1))}let ge=he?t.headIndex+(k>0?k:0):-1,_e=(e,n)=>{if(fe)return fe[n];let r=xi(u,e);if(r!==void 0)return r;let i=pe?.get(e);if(i!==void 0)return i;if(ge>=0){let e=n-ge;if(e>=0&&e<t.windowSizes.length)return t.windowSizes[e]}return te(e,n)},ve=le(ce?j:se,Math.max(0,ue-v)),ye=de?Math.abs(ve-de.start):1/0,be=ue-ve,[M,xe,Se]=ye<=ve&&ye<=be?[de.index,de.start,de.node]:ve<=be?[0,0,x?x.head:null]:[C,ue,null],Ce=(e,t)=>x?e:S[t],we=()=>{M--,x&&(Se=Se?tr(x,Se):x.tail),xe-=_e(Ce(Se,M),M)};for(;M>0&&xe>ve;)we();for(M===0&&(xe=0);M<C;){let e=_e(Ce(Se,M),M);if(xe+e>ve)break;xe+=e,M++,x&&(Se=er(x,Se))}let[N,Te,Ee]=[M,xe,Se];for(let e=0;e<l&&M>0;e++)we();let[et,tt,nt]=[M,Se,M===0||xe<0?0:xe],rt=[],it=[],at=0,ot=nt,st=()=>{let e=Ce(Se,M),t=_e(e,M);rt.push(e),it.push(t),at+=t,ot+=t,x&&(Se=er(x,Se)),M++};for(;M<N;)st();for(ot=Te;M<C&&ot<ve+v;)st();for(let e=0;e<l&&M<C;e++)st();let ct=v>0&&N<C;return re({headNode:x&&et<C?tt:null,headIndex:et,windowCount:rt.length,beforeSize:nt,windowSize:at,totalSize:et===0&&rt.length===C?at:ue,scrollOffset:ve,items:ea(t?.items,rt),windowSizes:it,anchorItem:ct?Ce(Ee,N):void 0,anchorIndex:ct?N:-1,anchorOffset:ct?Math.max(0,ve-Te):0})},`${n}._core`),y=F(e=>{let t=v();return t.items.length===t.windowCount?t.items:ea(e,t.source.slice(t.headIndex,t.headIndex+t.windowCount))},`${n}.items`),b=F(e=>{let t=v(),n=y();return e?.items===n&&e.offset===t.headIndex&&e.size===t.count?e:{items:n,offset:t.headIndex,size:t.count}},n),x=F(()=>v().totalSize,`${n}.totalSize`),S=F(()=>v().scrollOffset,`${n}.scrollOffset`),C=F(e=>{let t=v(),n=t.beforeSize,r=Math.max(0,t.totalSize-n-t.windowSize);return e?.before===n&&e.after===r?e:{before:n,after:r}},`${n}.padding`),ee=F(()=>Math.min(0,p()-v().windowSize),`${n}.stickyInset`),w=m(e=>{e=u(e,`offset`);let{paging:n}=t;if(!n)return g.set({offset:e}),S();let r=v(),i=p(),a=r.totalSize-i,o=e>r.scrollOffset?`next`:`prev`,s=o===`next`?e>=a-.5:e===0,c=!r.turn&&s&&a>0&&i>0&&r.scrollOffset!==wi(e,a)&&!n[o].disabled();return g.set({offset:e,turn:c?o:r.turn}),c&&(v(),n[o]()),S()},`${n}.scrollTo`),T=m((e,t)=>{if(!Ci(t))throw new A(`The measured size in the virtual "${n}" should be a non-negative finite number, received "${String(t)}".`);let r=_(),i=xi(r,e);if(!(i===void 0?a&&t===c():i===t)){if(s()>1)throw new A(`Multiple columns in the virtual "${n}" require a uniform itemSize.`);r.pending.has(e)||r.pending.set(e,i),Si(r,e,t),_.set({...r,hasMeasured:!0})}},`${n}.measure`),te=(e,t,n)=>{let r=Math.max(0,t-p()),i=wi(e,r);i<r&&h()&&h.set(!1),n===void 0?w(i):(g.set({offset:i,index:n}),S())},E=(e,t,n)=>{let i=_(),a=e.uniformSize!==void 0&&!i.hasMeasured,s=a?()=>e.uniformSize:t=>xi(i,t)??e.uniformSize??r(t);if(t<0){if(o){if(!sn(n)||!sr(e.source,n))return null;let r=e.items.length===e.windowCount?e.items.indexOf(n):-1;if(r<0){let r=d(e.source,s,e=>e===n);if(!r||e.columns===1)return r;t=r.index}else t=e.headIndex+r}else if((t=e.source.indexOf(n))<0)return null}if(a)return{index:t,start:Math.floor(t/e.columns)*e.uniformSize,size:e.uniformSize};let c=t-e.headIndex;if(e.items.length===e.windowCount&&c>=0&&c<e.windowCount){let n=e.beforeSize;for(let t=0;t<c;t++)n+=e.windowSizes[t]??s(e.items[t]);return{index:t,start:n,size:e.windowSizes[c]??s(e.items[c])}}return d(e.source,s,(e,n)=>n===t)},ne=(e,t,n)=>{if(!t)return;let{start:r,size:i}=t,a=r+i,o=p(),s=e.scrollOffset,c=n===`start`?r:n===`end`?a-o:n===`center`?(r+a-o)/2:r<s?r:a>s+o?Math.min(r,a-o):void 0;c!==void 0&&te(c,e.totalSize)},re=m((e,t=`start`)=>{let n=v();n.count&&ne(n,E(n,Math.min(n.count-1,Math.floor(u(e,`index`)))),t)},`${n}.scrollToIndex`),D=m((e,t=`start`)=>{let n=v();n.count&&ne(n,E(n,-1,e),t)},`${n}.scrollToItem`),O=()=>{let e=v();return e.anchorIndex<0?null:{item:e.anchorItem??e.source[e.anchorIndex],index:e.anchorIndex,offset:e.anchorOffset}},ie=m(e=>{let t=v();if(!t.count)return void w(0);let n=Math.min(Math.max(0,Math.floor(e.index)),t.count-1),r=E(t,-1,e.item)??E(t,n);te(r.start+Ei(e.offset,r.size),t.totalSize,r.index)},`${n}.restoreAnchor`),ae=(e,{observeViewport:n=!0}={})=>{let r=e.style.overflowAnchor;e.style.overflowAnchor=`none`;let i=e.scrollTop,a=0,o=z(()=>{let t=e.clientHeight;t>0&&t!==f()&&f.set(t)}),s=z(()=>{let n=e.scrollTop;if(n===i)return;let r=e.scrollHeight-e.clientHeight;if(a&&i>r&&Math.abs(n-r)<1){i=n;return}let o=n>i;i=n;let s=i>=r-1;h()&&!s?h.set(!1):t.stickToEnd&&!h()&&s&&o&&h.set(!0),i!==S()&&w(i)}),c=z(()=>{a=0;let t=S();Math.abs(t-i)<1||(e.scrollTop=t,i=e.scrollTop)}),l=n?new ResizeObserver(o):null;l&&(o(),l.observe(e)),e.addEventListener(`scroll`,s,{passive:!0});let u,d=v.subscribe(n=>{let{uniformSize:r,columns:o,scrollOffset:l}=n,d=u;u=n;let f=d&&(r!==d.uniformSize||o!==d.columns),p=t.paging&&n.source!==d?.source;if(f||p||l!==d?.scrollOffset){if(Math.abs(l-i)<1)a&&=(cancelAnimationFrame(a),0);else if(a&&cancelAnimationFrame(a),a=requestAnimationFrame(c),f){let t=a;queueMicrotask(z(()=>{if(a!==t)return;let n=e.scrollTop,c=e.scrollHeight-e.clientHeight;if(n!==i&&!(i>c&&Math.abs(n-c)<1)){let e=d.uniformSize;if(!e||!r||h())return s();let t=Ti(n,e),i=t*d.columns,a=Ei(n-t*e,r);te(Math.floor(i/o)*r+a,v().totalSize,i)}e.scrollTop=S(),i=e.scrollTop}))}}});return()=>{a&&cancelAnimationFrame(a),a=0,d(),l?.disconnect(),e.removeEventListener(`scroll`,s),e.style.overflowAnchor=r}};return b.extend(()=>({items:y,scrollOffset:S,scrollTo:w,viewportSize:f,stickToEnd:h,totalSize:x,padding:C,stickyInset:ee,measure:T,scrollToIndex:re,scrollToItem:D,captureAnchor:O,restoreAnchor:ie,bindScroller:ae}))}var ra=(e,t)=>{if(!e.__reatom.reactive)throw new A(`atom expected`);let n=L();g(n.atom.__reatom.linking,`invalid context`,A);let r=(ht(n)?.pubs??[null])[n.pubs.length];e();let i=ut(e);i.atom===r?.atom?Object.is(i.state,r.state)||V(t,i.state,r.state,!1):V(t,i.state,void 0,!0)},ia=e=>{if(e.__reatom.reactive)throw new A(`action expected`);let t=L(),n=(t.atom.__reatom.linking?ht(t)?.pubs??[null]:[null])[t.pubs.length],r=Ce(e,t);return r.atom===n?.atom?Object.is(r.state,n.state)?[]:r.state.slice(n.state.length):r.state},aa=(e,t)=>{if(!t){let n=L();t=N(n.atom===I?`effect`:`${n.atom.name}.effect`,e.name)}let n=F(()=>{if(hi(()=>void ia(n.subscribe)),ut(n.subscribe)?.[`var#abort`]?.signal.aborted)return;let t=e();return t instanceof Promise&&t.catch(e=>{if(!D(e)&&!(e instanceof Promise))throw e}),t},t).extend(Er(),oi());return n.extend(e=>({unsubscribe:e.subscribe()}))},oa=e=>t=>{let n=P(()=>typeof e==`function`?e(R(()=>void t(),I())):e,`${t.name}._producer`);return t.extend(ft(()=>function(e,...t){let r=L(),{state:i}=r,a=i,o=!ut(n),s=n();return o&&`initState`in s&&(i=a=r.state=s.initState),s.getState?(i=s.getState(),Object.is(a,i)?i=e(...t):(i=e(()=>i),L().pubs[0]=ut(n),(t.length>0||j[j.length-2].atom.__reatom.linking)&&(i=e(...t)))):i=e(...t),s.next&&!Object.is(a,i)&&u(()=>s.next(i),`effect`),i},`read`),ii(()=>n().subscribe?.(R(e=>{t.set(e)},I()))))};function sa(e,t=N(`reatomObservable`)){return P(void 0,t).extend(oa(e))}var ca=l(`takeOrdinal`,()=>({n:0}));function la(e,t,n){let r=typeof t==`function`?t:(n=t,null);n=`${L().atom.name||`root`}.take${n?`.${n}`:`#${++ca.n}`}`;let i=ge(e)?e:F(e,`${n}.selector`),a=R(m((e,t)=>t,n)),o,s=null,c=new Promise((e,t)=>{a(`start`,i.name),o=F(async()=>{let n=o===void 0;try{let t;if(i.__reatom.reactive)t=i();else{let[e]=ia(i);e&&(t=e.payload)}if(n&&!r)return;t instanceof Promise&&(t=await t),r&&(t=r(t)),n&&(s={kind:`fulfilled`,value:t},a(`resolve`,t)),e(t)}catch(e){e instanceof Promise?e.catch(_):D(e)||(n&&(s={kind:`rejected`,value:e},a(`reject`,e)),n&&r)||t(e)}},`${n}.computed`).extend(oi()).subscribe()});if(c.then(e=>{o?.(),s||a(`resolve`,e)}).catch(e=>{o?.(),D(e)?(c.catch(_),a(`abort`,e)):s||a(`reject`,e)}),s){if(s.kind===`fulfilled`)return s.value;if(s.kind===`rejected`)throw s.value}return c}var ua=e=>e instanceof Error?e:Error(String(e)),da={isPending:!1,isFulfilled:!1,isRejected:!1,isSettled:!1,isFirstPending:!1,isEverPending:!1,isEverSettled:!1,isSWR:!1,data:void 0,error:void 0},fa=()=>e=>{let t=e,n=()=>t.data?.(),r=()=>t.error?.(),i=e=>r()??(e!=null&&!D(e)&&!(e instanceof Promise)?ua(e):void 0),a=()=>pi(`meta`,()=>({lastSettledStatus:null,uniqueKey:{}})),o=P(()=>e.data?{...da,data:n()}:da,`${e.name}.status`).extend(e=>({reset:m(()=>e.set(()=>{let e=a();return e.lastSettledStatus=null,e.uniqueKey={},{...da,data:n()}}),`${e.name}.reset`)}),ri(s=>{let c=a(),{uniqueKey:l}=c,u=(f(e)?ia(e).map(e=>e.payload):[e()]).filter(e=>e instanceof Promise),d=ut(e),p=d&&nn.first(d),m=!!p?.isSWR;return(p?.isSWR&&p.promise?[p.promise]:p?[]:u).forEach(e=>{m||(s={isPending:!0,isFulfilled:!1,isRejected:!1,isSettled:!1,isFirstPending:!s.isEverPending,isEverPending:!0,isEverSettled:s.isEverSettled,isSWR:!1,data:n(),error:r()}),e.then(R(()=>{l===a().uniqueKey&&(c.lastSettledStatus=`fulfilled`,o.set(()=>{let e=(t.pending?.()??0)>0;return{isPending:e,isFulfilled:!e,isRejected:!1,isSettled:!e,isFirstPending:!1,isEverPending:!0,isEverSettled:!0,isSWR:!1,data:n(),error:void 0}}))}),R(e=>{if(l!==a().uniqueKey)return;let s=(t.pending?.()??0)>0,u=D(e),{lastSettledStatus:d}=c;u||(c.lastSettledStatus=`rejected`),o.set(t=>{let a=n();return u?t.isEverSettled&&!s?{isPending:s,isFulfilled:d===`fulfilled`,isRejected:d===`rejected`,isSettled:!0,isFirstPending:!1,isEverPending:!0,isEverSettled:!0,isSWR:!1,data:a,error:r()}:{isPending:s,isFulfilled:!1,isRejected:!1,isSettled:!1,isFirstPending:!1,isEverPending:!0,isEverSettled:t.isEverSettled,isSWR:!1,data:a,error:r()}:{isPending:s,isFulfilled:!1,isRejected:!s,isSettled:!s,isFirstPending:!1,isEverPending:!0,isEverSettled:!0,isSWR:!1,data:a,error:i(e)}})}))}),m?{...s,isSWR:!0,data:n(),error:r()}:{...s,isSWR:!1,data:n(),error:r()}}),li());return e.extend(ft(()=>function(e,...t){let{state:n}=L(),r=e(...t);return Object.is(n,r)||u(o,`compute`),r})),{status:o}},pa=l(`withAsync_defaultStatus`,()=>F(()=>{throw new A(`status is turned off by default, you need to activate it explicitly in options`)},`defaultStatus`).extend(e=>({reset:m(()=>e(),`${e.name}.reset`)}))),ma=e=>t=>{if(`cacheAtom`in t)throw new A(`can not attach withAsync after withCache, you need to reorder them`);let{parseError:n=e=>e instanceof Error?e:Error(String(e)),emptyError:r,resetError:i=`onCall`,status:a=!1,cacheParams:o=!1}=e??{},s=m((e,t)=>(i===`onFulfill`&&d.set(r),l({payload:e,params:t})),`${t.name}.onFulfill`),c=m((e,t)=>(D(e)||d.set(e=n(e)),l({error:e,params:t})),`${t.name}.onReject`),l=m(e=>(u.set(e=>e-1),e),`${t.name}._onSettle`),u=lt({computed(e=0){if(t.__reatom.reactive)ra(t,()=>{let n=ut(t);n&&nn.first(n)||e++});else{let n=ia(t),r=ut(t),i=r&&nn.first(r);n.length!==0&&!i&&(e+=n.length)}return e}},`${t.name}._pending`),d=lt({initState:r,computed:t.__reatom.reactive?e=>(t(),e):void 0},`${t.name}._error`),f=F(()=>u()===0,`${t.name}.ready`),p=P(()=>{if(!o)throw new A(`You should enable params caching in the options to use retry.`);return null},`${t.name}._params`),h=m(()=>{if(t.__reatom.reactive)return xt(t),t();{let e=p();if(!e)throw new A(`Nothing to retry, params is empty`);return t(...e)}},`${t.name}.retry`),g=new WeakSet,_=(e,...n)=>{o&&p.set(n);let a=e(...n),f=a,m=L();if(t.__reatom.reactive)for(let e of m.pubs)e!==null&&e.atom!==I&&n.push(e.state);else f=a.at(-1)?.payload;if(!(f instanceof Promise))throw new A(`promise expected`);let h=nn.first(),_=h!==void 0,v=h?.isSWR?h.promise:_?void 0:f,y=v!==void 0&&!g.has(v);return _&&g.add(f),h?.payload&&(u.set(e=>e+1),s(h.payload.value,n)),y&&(g.add(v),v.then(R(e=>{h&&u.set(e=>e+1),B.spawn(s,e,n)},m),R(e=>{h&&u.set(e=>e+1),D(e)?B.spawn(l,{error:e,params:n}):B.spawn(c,e,n)},m))),!_&&y&&!u.__reatom.processing&&St(u),t.__reatom.reactive||(a.at(-1).payload=f),!_&&y&&i===`onCall`&&d.set(r),a};return t.extend(ft(()=>_,t.__reatom.reactive?`invalidation`:`read`),()=>({ready:f,onFulfill:s,onReject:c,onSettle:l,pending:u,error:d,params:p,retry:h}),a?fa():()=>({status:pa}))};function ha(e={}){let{initState:t,mapPayload:n=v,...r}=e;return e=>{let i=lt({initState:typeof t==`function`?()=>t:t,computed(t){return e.__reatom.reactive&&e().catch(_),ia(o.onFulfill).forEach(({payload:{payload:e,params:r}})=>{t=n(e,r,t)}),t}},`${e.name}.data`).extend(h(e=>({reset:()=>e.set(()=>t)}))),a=m(()=>{xt(e),i.reset()},`${e.name}.reset`),o=e.extend(()=>({data:i,reset:a}),Er(),ma(r));return o.onFulfill.extend(ti(()=>i())),e}}var ga=(e=!1,t=N(`booleanAtom`))=>P(e,t).extend(h(t=>({toggle:()=>t.set(e=>!e),setTrue:()=>t.set(!0),setFalse:()=>t.set(!1),reset:()=>t.set(e)}))),_a=(e,t={})=>{let{name:n=N(`enumAtom`),format:r=`camelCase`,initState:i=e[0]}=typeof t==`string`?{name:t}:t;if(!i)throw new A(`enum "${n}" must have at least one variant`);return P(i,n).extend(ft(t=>(n,...r)=>{let i=n(...r);if(!e.includes(i))throw new A(`invalid enum value "${i}" for "${t.name}" enum`);return i})).extend(h(e=>({reset:()=>e.set(i)})),h(t=>e.reduce((e,n)=>{let i=n.replace(/^./,e=>`set`+(r===`camelCase`?e.toUpperCase():`_${e}`));return e[i]=()=>t.set(n),e},{})),()=>({enum:Object.fromEntries(e.map(e=>[e,e]))}))},va=(e=0,t=N(`numberAtom`))=>P(e,t).extend(h(t=>({increment:(e=1)=>t.set(t=>t+e),decrement:(e=1)=>t.set(t=>t-e),random:(e,n)=>t.set(T(e,n)),reset:()=>t.set(e)}))),ya=e=>e instanceof Set?e:new Set(e),ba=(e=new Set,t=N(`setAtom`))=>{let n=ya(e);return P(n,t).extend(pt(e=>typeof e==`function`?e:ya(e))).extend(h(e=>({add:t=>e.set(e=>e.has(t)?e:new Set(e).add(t)),delete:t=>e.set(e=>{if(!e.has(t))return e;let n=new Set(e);return n.delete(t),n}),toggle:t=>e.set(e=>{if(!e.has(t))return new Set(e).add(t);let n=new Set(e);return n.delete(t),n}),clear:()=>e.set(e=>e.size===0?e:new Set),reset:()=>e.set(n)}))).extend(e=>({size:F(()=>e().size,`${e.name}.size`)})).extend(Ct(e=>{if(!Array.isArray(e))throw new A(`Set snapshot should be an array.`);return new Set(e)})).extend(wt(e=>[...e]))},xa=e=>Number.isFinite(e)&&e>=0,Sa=e=>{if(!Number.isFinite(e)||e<=0)throw new A(`interval must be a positive finite number`)},Ca=(e={})=>{let{name:t=N(`timerAtom`),interval:n=1e3,resetProgress:r=!0}=typeof e==`string`?{name:e}:e,i=va(n,`${t}.interval`),a=ga(!1,`${t}._paused`),o=P(0,`${t}._target`),s=P(0,`${t}._duration`),c=P(0,`${t}._pauseFrom`),l=P(null,`${t}._progressSnap`),u=P(null,`${t}._activeRun`),d=P(Date.now(),t),f=F(()=>a(),`${t}.paused`);a.extend(ei(e=>{if(e){c.set(Date.now());return}let t=c();t&&(o.set(e=>e>0?e+(Date.now()-t):0),c.set(0))}));let p=F(()=>{let e=o();if(e<=0)return 0;let t=c();return Math.max(0,Math.round(e-(t||d())))},`${t}.remains`),h=F(()=>{let e=l();if(e!==null)return e;let t=s();if(t<=0)return 0;let n=Math.min(1,Math.max(0,1-p()/t));return Math.round(n*100)/100},`${t}.progress`),g=F(()=>p()<=0?`idle`:f()?`paused`:`running`,`${t}.status`),_=F(()=>g()!==`idle`,`${t}.isCounting`),v=F(()=>g()===`running`,`${t}.isRunning`),b=F(()=>g()===`paused`,`${t}.isPaused`),x=e=>{let t=e===`stop`;l.set(t&&!r?h():null),t&&r&&s.set(0),o.set(0),c.set(0),a.setFalse()},S=m(async()=>{for(;;){if(a()){await z(la(a));continue}let e=o()-Date.now();if(e<=0)break;let t=i();Sa(t);let n=e<t?e:e%t||t;await z(y(Math.min(ae,n))),d.set(Date.now())}return d.set(Date.now()),u.set(null),x(`complete`),`complete`},`${t}._run`).extend(Er()),C=m(async(e,t=0)=>{if(!xa(e)||!xa(t))throw new A(`duration and passed time must be non-negative finite numbers`);let n=i();if(Sa(n),e<n)throw new A(`delay less than interval`);if(e<t)throw new A(`passed more than delay`);let r={settleReason:null},f=u();f&&(f.settleReason=`replaced`),u.set(r);let p=Date.now();l.set(null),d.set(p),s.set(e),o.set(p+e-t),c.set(0),a.setFalse();try{return await z(S())}catch(e){if(r.settleReason)return r.settleReason;throw u()===r&&(u.set(null),x(`stop`)),e}},`${t}.start`),ee=m(()=>{let e=u();e&&(e.settleReason=`stopped`,u.set(null),S.abort(`stopped`)),x(`stop`)},`${t}.stop`),w=m(()=>{p()>0&&a.setTrue()},`${t}.pause`),T=m(()=>{p()>0&&a.setFalse()},`${t}.resume`),te=m(()=>{p()>0&&a.toggle()},`${t}.toggle`);return d.extend(()=>({remains:p,progress:h,interval:i,paused:f,status:g,isCounting:_,isRunning:v,isPaused:b,start:C,stop:ee,pause:w,resume:T,toggle:te}))},wa=e=>typeof e==`object`&&!!e&&`id`in e&&`timestamp`in e&&`version`in e&&`to`in e;function Ta(e,t){if(!wa(e))throw new A(`Wrong persist record in ${t??`storage`}`)}var Ea=e=>{let t=P(()=>{let t=new Map,n=t=>{console.warn(`Error in storage ${e.name}`),console.log(t)};return{name:e.name,cache:t,get(r){try{let i=t.get(r.key);if(i!==void 0){if(i===null)return null;if(i.to>Date.now())return i;t.delete(r.key)}let a=e.get({...r,cache:t});if(a instanceof Promise)return a.then(R(e=>{let n=e&&e.to>=Date.now()?e:null;return t.has(r.key)||t.set(r.key,n),n})).catch(e=>(n(e),t.has(r.key)||t.set(r.key,null),null));let o=a;return!o||o.to<Date.now()?null:(t.set(r.key,o),o)}catch(e){return n(e),null}},set(r,i){try{t.set(r.key,i);let a=e.set({...r,cache:t},i);return a instanceof Promise?a.catch(n):a}catch(e){n(e)}},clear(r){try{t.delete(r.key);let i=e.clear?.({...r,cache:t});return i instanceof Promise?i.catch(n):i}catch(e){n(e)}},subscribe:e.subscribe&&function(n,r){try{return e.subscribe({...n,cache:t},R(e=>{if(e===null){t.delete(n.key),r(e);return}let i=t.get(n.key);i&&i.timestamp>e.timestamp||(t.set(n.key,e),r(e))},L().root.frame))}catch(t){return console.warn(`Error in storage ${e.name}`),console.log(t),_}}}},`storageAtom#${e.name}`);return Object.assign(function(n){return r=>{if(!r.__reatom.reactive)throw new A(`withPersist can only be used with atoms`);let{fromSnapshot:i=r.fromJSON??(e=>e),migration:a,subscribe:o=!!e.subscribe,time:s=2**53-1,toSnapshot:c=()=>r.toJSON(),version:l=0,schema:u,...d}=typeof n==`string`?{key:n}:n,{key:f}=d;if(!f)throw Error(`missed key`);let p=d;p={...p,version:l};let m=()=>st(r,e=>e),h=(e=null,t)=>{if(!e||Date.now()>e.to)return t;if(l!==e.version){if(a===void 0)return t;t=a(e,l)}else t=i(e.data);if(u){let e=u[`~standard`].validate(t);if(e instanceof Promise)throw new A(`Async validation is not supported`);if(e.issues)throw TypeError(`Invalid state: ${JSON.stringify(e.issues,null,2)}`);t=e.value}return t},g=e=>{let t=Date.now();return{data:c(e),id:T(),timestamp:t,to:Math.min(t+s,2**53-1),version:l}};if(o){function e(e,...n){let r=L(),i=t(),a=pi(`persist#${i.name}`,()=>({persistRecord:null,initState:r.state})),o=i.get(p);if(a.persistRecord!==o){let e=a.persistRecord;a.persistRecord=o,o instanceof Promise?o.then(R(m,r.root.frame)):o?r.state=h(o,r.state):e!=null&&!(e instanceof Promise)&&(r.state=a.initState)}let{state:s}=r,c=e(...n);return Object.is(s,c)||i.set(p,g(c)),c}r.extend(ft(()=>e))}else r.extend(si(function(e){let n=t().get(p);return n instanceof Promise?(n.then(R(()=>{let n=t().get(p);n&&!(n instanceof Promise)&&Object.is(V(r),e)&&st(r,e=>h(n,e))}),_),e):h(n,e)}),ft(()=>function(e,...n){let{state:r}=L(),i=e(...n);return Object.is(r,i)||t().set(p,g(i)),i}));return o&&r.extend(ii(()=>t().subscribe?.(p,m))),r}},{storageAtom:t})},eo=({name:e,mutable:t=!0,snapshot:n={},subscribe:r=!0})=>{let i=Date.now(),a=2**53-1,o=Object.entries(n).reduce((e,[t,n])=>(e[t]={data:n,id:0,timestamp:i,to:a,version:0},e),{}),s=P(()=>({...o}),`${e}._snapshotAtom`).extend(pt(e=>{let t=L().state;typeof e==`function`&&(e=e(t));for(let n in e){let r=e[n];r!==t[n]&&c().get(n)?.forEach(e=>e(r))}return{...e}})),c=P(()=>new Map,`${e}._listenersAtom`);return{name:e,cache:new Map,get:e=>s()[e.key]??null,set:(e,n)=>{t?(s()[e.key]=n,c().get(e.key)?.forEach(e=>e(n))):s.set(t=>({...t,[e.key]:n}))},subscribe:r?function(e,t){let n=c();return n.set(e.key,(n.get(e.key)??new Set).add(t)),()=>{let r=n.get(e.key);r&&(r.delete(t),r.size===0&&n.delete(e.key))}}:void 0,snapshotAtom:s}},to=(()=>{try{return globalThis.BroadcastChannel?(new globalThis.BroadcastChannel(``).close(),!0):!1}catch{return!1}})(),no=e=>{if(typeof e!=`function`)return()=>e;let t;return()=>t??=e()},ro=l(`persistIndexedDbLazy`,()=>({promise:null,module:null})),io=()=>(ro.promise||=o(()=>import(`./dist-BHfqpwqX.js`).then(e=>ro.module=e,()=>(console.warn(`idb-keyval not available - using memory storage fallback`),ro.module=null)),[],import.meta.url),ro.promise),ao=(()=>{try{return!!globalThis.indexedDB&&to}catch{return!1}})()?((e,t)=>{let n=no(t),r=e=>n().postMessage(e),i,a=async()=>{let t=await io();return t?i??=t.createStore(e,`atoms`):null};return Ea({name:`withIndexedDb`,get(){return null},async set({key:e},t){try{let n=await io(),i=await a();n&&i&&(await n.set(e,t,i),r({key:e,rec:t,_type:`push`}))}catch(e){console.warn(`Failed to write to IndexedDB:`,e)}},async clear({key:e}){try{let t=await io(),n=await a();t&&n&&(await t.del(e,n),r({key:e,rec:null,_type:`push`}))}catch(e){console.warn(`Failed to clear from IndexedDB:`,e)}},subscribe({key:e},t){let i=n=>{if(n.data.key===e)try{n.data._type===`pull`?(async()=>{try{let t=await io(),n=await a();if(t&&n){let i=await t.get(e,n);i&&r({_type:`push`,key:e,rec:i})}}catch{}})():n.data._type===`push`&&t(n.data.rec)}catch(e){console.warn(`Failed to handle IndexedDB broadcast message:`,e)}};return n().addEventListener(`message`,i),(async()=>{try{let n=await io(),r=await a();if(n&&r){let i=await n.get(e,r);i&&t(i)}}catch(e){console.warn(`Failed to load from IndexedDB:`,e)}})(),()=>n().removeEventListener(`message`,i)}})})(`reatom_default`,()=>new globalThis.BroadcastChannel(`reatom_withIndexedDb_default`)):Ea(eo({name:`withIndexedDb`})),U=(()=>{try{return!!globalThis.localStorage}catch{return!1}})()?((e,t)=>Ea({name:e,get({key:e}){let n=t.getItem(e);if(n){let r=JSON.parse(n);return r.to<Date.now()?(t.removeItem(e),null):r}return null},set({key:e},n){t.setItem(e,JSON.stringify(n))},clear({key:e}){t.removeItem(e)},subscribe({key:n},r){let i=i=>{if(i.key===n&&(i.storageArea==null||i.storageArea===t)){if(i.newValue===null)r(null);else try{let t=JSON.parse(i.newValue);Ta(t,e),r(t)}catch{}}};return globalThis.addEventListener?.(`storage`,i,!1),()=>globalThis.removeEventListener?.(`storage`,i,!1)}}))(`withLocalStorage`,globalThis.localStorage):Ea(eo({name:`withLocalStorage`})),oo=(e,t,n,r)=>{if(!n)return new Promise(n=>{let i=oo(e,t,e=>{i(),n(e)},r)});if(r?.signal?.aborted)return _;let i=L(),a=i.atom===I?``:`${i.atom.name}.`;a+=`_onEvent.${Object.getPrototypeOf(e).constructor.name}.${t}`;let{listenerController:o,unsubscribe:s}=B.subscribe();r?.signal?.addEventListener(`abort`,s,o);let c=z(m(e=>(r?.once&&s(),n(e)),a));return e.addEventListener(t,c,{...r,signal:o.signal}),s},so=`http://localhost/`,W=P(null,`urlAtom`).extend(ft(()=>(e,...t)=>e(...t)??W.init()),ci(()=>{for(let[,e]of Object.entries(W.routes))e.loader()},`effect`),pt((e,t=!1)=>{let n=L().state,r=typeof e==`function`?e(n??W.init()):e;return r.href===n?.href?n:(n!==r&&(u(()=>{for(let[,e]of Object.entries(W.routes))e.loader()},`compute`),j[j.length-2]?.atom!==W.syncFromSource&&W.sync()(r,t)),r)}),()=>({catchLinks:P(!0,`urlAtom.catchLinks`),init:m(()=>typeof window>`u`?(console.warn(`window is undefined, you should setup urlAtom manually.`),new URL(so)):(oo(window,`popstate`,()=>W.syncFromSource(new URL(window.location.href),!0)),oo(window.document.body,`click`,e=>{if(!W.catchLinks())return;let t=e.target instanceof Element?e.target.closest(`a`):null;if(t&&e.button===0&&t.target!==`_blank`&&t.origin===window.location.origin&&t.rel!==`external`&&t.rel!==`nofollow`&&!t.download&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();let n=window.location.hash,{hash:r,href:i}=W.syncFromSource(new URL(t.href));history.pushState({},``,i),n!==r&&u(()=>{window.dispatchEvent(new HashChangeEvent(`hashchange`))},`effect`)}}),new URL(window.location.href)),`urlAtom.init`).extend(Er()),sync:P(()=>(e,t)=>{setTimeout(()=>{t?history.replaceState({},``,e.href):history.pushState({},``,e.href)},0)},`urlAtom.sync`),pattern:`/`,routes:{}})).extend(h(e=>({go(t,n){return e.set(e=>new URL(t,e),n)},syncFromSource(e,t){return W.set(e,t)}}))),co=e=>(b(e)||x(e))&&`decode`in e&&`encode`in e,lo=e=>typeof e==`function`&&!x(e),uo=(e,t,n)=>{let r=e[`~standard`].validate(t);if(function(e){if(e instanceof Promise)throw Error(`Async search validation is not supported`)}(r),r.issues)throw Error(`Invalid ${n}: ${JSON.stringify(r.issues,null,2)}`);return r.value},fo=(e,t,n)=>lo(e)?e(t):uo(e,t,n),po=e=>{let t=+!!e.startsWith(`:`),n=e.endsWith(`?`)?-1:void 0;return t||n?e.slice(t,n):e},mo=e=>e?`cachedParams`in e&&e.cachedParams?e.cachedParams:e===W?null:mo(e.parent):null,ho=(e,t,n)=>{e&&e!==W&&(`cachedParams`in e&&e.cachedParams&&e.cachedParams!==n&&e.cachedParams.set(t),`parent`in e&&e.parent&&ho(e.parent,t,n))},go=(e,t)=>t===``||t===`/`||e===t||e.startsWith(`${t}/`),_o=(e=>{let t=e,n;return r=>t!==e&&t===r?n:(t=r,n=e(r))})(e=>e.split(`/`).filter(Boolean)),vo=e=>_o(e).map((e,t,n)=>{let r=e.startsWith(`:`);return{name:po(e),param:r,optional:r&&e.endsWith(`?`)&&t===n.length-1}}),yo=e=>new Set(e.filter(e=>e.param).map(e=>e.name)),bo=(e,t,n)=>{let r=_o(t),i=e.at(-1)?.optional===!0;if(r.length<e.length-+!!i)return null;let a={};for(let t=0;t<e.length;t++){let n=e[t],i=r[t];if(!(i===void 0&&n.optional)){if(i===void 0)return null;if(n.param)try{a[n.name]=decodeURIComponent(i)}catch{return null}else if(n.name!==i)return null}}return{exact:n&&e.length===0?!0:r.length===e.length||i&&r.length===e.length-1,params:a}},xo=(e,t,n)=>{let r=``;for(let{name:i,optional:a,param:o}of e){if(!o){r+=`/${i}`;continue}let e=t[i];if(e!=null)r+=`/${encodeURIComponent(String(e))}`;else if(!a)throw Error(`Missing param "${i}" for route ${n}`)}return r},So=(e,t)=>Object.fromEntries([...t].filter(t=>t in e).map(t=>[t,e[t]])),Co=e=>function(t,n){let r=typeof t==`string`?{path:t}:t,{path:i=``,params:a,search:o,loader:s=v,render:c,layout:l,exactRender:u}=r,d=co(a),f=lo(a),p=co(o),h=l??u===!1;if(i.startsWith(`/`))throw Error(`Subpath should not start with "/", it included automatically`);let g=!(`path`in r),y=e.pattern;for(let e of[`/`,`?`])y.endsWith(e)&&(y=y.slice(0,-1));let b=`${y}/${i}`;n=n?N(n):N(h?`route.layout`:`route`)+b;let S=vo(b),ee=vo(i),w=yo(S),T=yo(ee),te=mo(e),E=f?P(null,`${n}._cachedParams`):te,ne=e=>{if(!a)return e;if(co(a)&&!x(a))throw Error(`Invalid params for route ${b}`);let t=fo(a,e,`params`);if(t===null){if(E)return{};throw Error(`Invalid params for route ${b}`)}return t},re=e=>{if(!a)return e;if(!d)return ne(e);try{return a.encode(So(e,T))}catch(t){if(!x(a))throw t;return ne(e)}},D=e=>ee.length===0?``:xo(ee,re(e??{}),b),O=t=>{let n=D(t);if(e===W)return n||`/`;let r=e.pathnameBuilder(t);return n===``?r:r===`/`?n:`${r.replace(/\/$/,``)}${n}`},ie=e=>{if(!o)return null;if(!p)return uo(o,e,`search`),e;try{return o.encode(e)}catch(t){if(!x(o))throw t;return uo(o,e,`search`),e}},ae=(e,t)=>{if(!t)return e;let n=new URLSearchParams;for(let[e,r]of Object.entries(t))w.has(e)||r==null||n.set(e,String(r));let r=n.toString();return r?`${e}?${r}`:e},k=(e={})=>{let t=e??{};return ae(O(t),ie(t))},oe=(e,t)=>{let n=new URL(t,e),r=g;return r&&go(e.pathname,n.pathname)&&(n.pathname=e.pathname),r&&!o&&n.pathname===e.pathname&&n.search===``&&(n.search=e.search),n},se=F(async()=>{let t=de();if(!t){let e=B.first();throw e.abort(`unmatch`),e.signal.reason}let n=s(t);return`loader`in e&&(n instanceof Promise&&n.catch(_),await z(e.loader())),await n},`${n}.loader`).extend(ha({status:!0})),ce=F(t=>{if(`match`in e&&!e.match())return null;let n=W(),r=bo(S,n.pathname,g);if(!r)return null;let i=r.params,s=e!==W&&`match`in e?e():null;s&&(i={...s,...i});let c=f?E?.()??null:null,l,u;c&&(i={...c,...i});try{if(!a)l=i;else if(f){let e=fo(a,i,`params`);if(e===null)return null;l=e}else{let e=So(i,T),t=d?a.decode(e):fo(a,e,`params`);if(t===null)return null;l={...i,...t}}if(o){let e=Object.fromEntries(n.searchParams);u=p?o.decode(e):uo(o,e,`search`)}}catch{return null}if(u){let e={...l};for(let t in u){if(t in e&&!(c&&t in c))throw new A(`Params collision for "${t}" in route ${b}`);e[t]=u[t]}l=e}let m=t?.params&&C(t.params,l)?t.params:l;return t?.exact===r.exact&&t.params===m?t:{exact:r.exact,params:m}},`${n}._match`),le=F(()=>de()!==null&&(ce()?.exact??!1),`${n}.exact`),ue=m((t,n=!1)=>{let r=k(t);return W.set(n=>(E?.set(t),E!==te&&ho(e,t,E),oe(n,r)),n)},`${n}.go`).extend(t=>({relative:m((n,r=!1)=>{if(e===W)return t(n,r);let i=e;if(!i.match()||i()===null)throw new A(`Cannot navigate relative: parent route is not matched`);let a={...i()},o={...n??{}};for(let e of Object.keys(a))Object.prototype.hasOwnProperty.call(o,e)&&delete o[e];return t({...a,...o},r)},`${t.name}.relative`)})),de=F(e=>{let t=ce();return t?C(e,t.params)?e:t.params:null},n).extend(t=>{let r=Co(t),i={},a=F(()=>de()!==null,`${n}.match`),o=F(()=>{let e=[];for(let t in i){let n=i[t],r=n.render();r==null?!n.layout&&n.match()&&e.push(...n.outlet()):e.push(r)}return e},`${n}._outlet`),s=F(()=>c?(h?a():le())?c(de):null:(a(),null),`${n}._render`);return{go:ue,loader:se,exact:le,layout:h,exactRender:!h,match:a,pattern:b,path:k,routes:i,outlet:o,render:s,parent:e,pathnameBuilder:O,cachedParams:E??(`cachedParams`in e?e.cachedParams:void 0),reatomRoute:r}});return e.routes[n]=W.routes[n]=de,E&&E!==te&&de.extend(ft(()=>(e,...t)=>{let n;try{return n=e(...t)}catch(e){throw n=null,e}finally{n===null&&E()!==null&&E.set(null)}})),de},wo=Co(W),To=P(()=>{let e=I();u(async()=>{for(;;)await new Promise(e=>requestAnimationFrame(e)),e.run(()=>{To.set(e=>{let t=performance.now();return{timestamp:t,delta:t-e.timestamp}})})},`effect`);let t=performance.now();return{timestamp:t,delta:t}},`_rAF`),Eo=(e,t=N(`mediaQuery#${e}`))=>{let n=P(()=>globalThis.matchMedia?.(e),`${t}._mediaQueryList`);return sa(()=>({getState:()=>n().matches,subscribe:e=>{let t=n(),r=oo(t,`change`,()=>e(t.matches));return e(t.matches),r}}),t).extend(()=>({query:e,mediaQueryList:n}))},es=new Set([`height`,`high`,`low`,`optimum`,`results`,`size`,`span`,`start`,`width`,`form`,`list`,`download`,`href`,`role`]),ts=new Set(`allowfullscreen.allowpaymentrequest.async.attributionsrc.autofocus.autoplay.browsingtopics.capture.checked.compact.controls.credentialless.crossorigin.declare.default.defer.disabled.disablepictureinpicture.disableremoteplayback.formnovalidate.hidden.inert.ismap.itemscope.loop.multiple.muted.nomodule.novalidate.open.playsinline.readonly.required.reversed.scoped.selected.shadowrootclonable.shadowrootdelegatesfocus.shadowrootserializable.virtualkeyboardpolicy.webkitdirectory`.split(`.`)),ns=new Set([`dragover`,`gesturechange`,`mousemove`,`mouseout`,`mouseover`,`pointermove`,`pointerout`,`pointerover`,`pointerrawupdate`,`scroll`,`scrollsnapchanging`,`touchmove`,`wheel`]),rs=m(e=>e,`jsx.error`),is=e=>{let t=P(()=>e().document.head.appendChild(e().document.createElement(`style`)).sheet);return Object.assign(()=>V(t),{set:t.set})},{inlineStyles:as,hName:os,metaSymbol:ss,boundaryCurrent:cs,dom:ls,stylesheet:us}=l(`jsx`,()=>{let e=P(globalThis.window,`jsx.DOM`),t=P(()=>Symbol(),`jsx.metaSymbol`);return{inlineStyles:{count:0,ids:{},sheets:new WeakMap},hName:{current:``},metaSymbol:()=>ut(t)?.state??V(t),boundaryCurrent:{current:void 0},dom:e,stylesheet:is(e)}}),ds=(e,t=N(`classNameAtom`))=>F(()=>fs(e),t),fs=e=>{let t=``;if(typeof(e=ps(e))==`string`)t=e;else if(Array.isArray(e))for(let n=0;n<e.length;n++){let r=fs(e[n]);t=ms(t,r)}else if(b(e))for(let n in e)ps(e[n])&&(t=ms(t,n));return t},ps=e=>{for(;typeof e==`function`;)e=e();return e},ms=(e,t)=>(t!==``&&(e+=e===``?t:` `+t),e),hs=l(`jsx.cssVars`,()=>new Map),gs=/^[a-zA-Z_][\w-]*$/,_s=new Set([`initial`,`inherit`,`unset`,`revert`,`revert-layer`,`default`]),vs=(e,t)=>{if(!gs.test(t)||_s.has(t.toLowerCase()))throw new A(`cssVar "${e}": "${t}" is not a valid CSS identifier`)},ys=(e,t)=>{let n=`--reatom-${e}`,r=t.join(` | `);for(let n of[e,...t])vs(e,n);let i=hs.get(n);if(i!==void 0&&i!==r)throw new A(`cssVar "${e}" is already defined as "${i}", got "${r}". Rename it, or reload the page after changing its values.`);hs.set(n,r);let a=P(null,`jsx.cssVar.${e}._declaredSheet`),o=e=>`style(${n}: ${e})`;return{property:n,style:o,container:(...e)=>{let[t,...n]=e;return n.length?`@container (${e.map(e=>o(e)).join(` or `)})`:`@container ${o(t)}`},var:()=>`var(${n})`,provide:i=>{let o=us();return V(a)!==o&&(a.set(o),o.insertRule(`@property ${n}{syntax:'${r}';inherits:true;initial-value:${t[0]}}`)),{[`css:reatom-${e}`]:i}}}},bs=P(!0,`jsx.DEBUG`),xs=(e,t)=>`${os.current}.${e.nodeName.toLowerCase()}._${t}`,Ss=(e,t,n,r)=>{let i=t.nodeName.toLowerCase(),a=e?`${e}.${i}`:i,o=r.name&&r.name!==`on:${n}`?r.name:n;return`${a}${ns.has(n)?`._`:`.`}${o}`},Cs=m((e,t,n,r)=>{/\._/.test(e)||on.label(e,t,n);try{let i=r(t);return i?.then?.(void 0,t=>{tc(t,`event`,e,n)}),i}catch(t){throw tc(t,`event`,e,n),t}},`jsx._event`),ws=(e,t)=>e?(e.push(t),e):[t],Ts=e=>({boundary:void 0,subscribes:e,unsubscribes:void 0,mount:void 0,unmount:void 0,mounted:!1,suspended:!1}),Es=e=>e[ss()]??=Ts(),ec=e=>{let t=ss(),n=e;for(;n;){let e=n[t]?.boundary;if(e)return e;n=n.parentNode}},tc=(e,t,n,r)=>{if(D(e))return;rs({error:e,phase:t,name:n,node:r});let i=r&&ec(r)||cs.current;if(i)i(e);else if(!(e instanceof Promise)&&r){let e=r.ownerDocument?.defaultView?.Element,t=e&&r instanceof e?r:r.parentElement;return t?.setAttribute(`data-reatom-error`,``),t??void 0}},nc=e=>void e?.removeAttribute(`data-reatom-error`),rc=(e,t)=>{let n=ss(),r=e[n];r===void 0?e[n]=r=Ts([t]):r.subscribes=ws(r.subscribes,t),e.isConnected&&(r.unsubscribes=ws(r.unsubscribes,t()))},ic=(e,t,n)=>{try{n()}catch(n){tc(n,e,t.nodeName.toLowerCase(),t)}},ac=(e,t)=>{let n=[],r=[],i=null,a=e;for(;;){if(a){let e=a[t];if(e&&!e.unsubscribes?.length&&(e.suspended=!1,e.subscribes))for(let t of e.subscribes)try{e.unsubscribes=ws(e.unsubscribes,t())}catch(e){tc(e,`mount`,a.nodeName.toLowerCase(),a)}r.push(i,a),i=null,a=a.firstChild;continue}let e=r.pop();i=r.pop(),e[t]?.mounted===!1&&n.push(e);let o=r[r.length-1];if(!o)break;e.parentNode===o&&(i=e),a=i?i.nextSibling:o.firstChild}for(let e of n){let n=e[t];n.mounted||(n.mounted=!0,ic(`ref`,e,()=>{let t=n.mount?.(e);typeof t==`function`&&(n.unmount=t)}))}},oc=(e,t)=>{let n=[],r;for(e.reverse();r=e.pop();){let i=r[t];if(i){n.push(r);let e=i.unmount;e&&(i.unmount=void 0,ic(`ref`,r,()=>e(r)))}for(r=r.lastChild;r;r=r.previousSibling)e.push(r)}for(;r=n.pop();){let e=r[t],n;if(e.mounted||e.unsubscribes?.length){for(;n=e.unsubscribes?.pop();)ic(`mount`,r,n);e.mounted=!1,e.suspended=!0}}},sc=e=>typeof e==`boolean`||e===``||e==null,cc=(e,t,n)=>{if(Array.isArray(n))for(let r=0;r<n.length;r++)cc(e,t,n[r]);else wr(n)?fc(e,t,n):ge(n)?t.append(uc(e,n)):typeof n==`function`?cc(e,t,F(n,xs(t,`children`))):sc(n)||t.append(n)},lc=e=>(typeof e==`string`||typeof e==`number`||typeof e==`bigint`)&&!sc(e),uc=(e,t)=>{let n;try{n=V(t)}catch(n){return dc(e,t,void 0,n)}if(lc(n)){let r=e.document.createTextNode(String(n)),i,a=e=>{i=tc(e,`children`,t.name,r)};return rc(r,()=>t.subscribe(a=>{i=nc(i),Object.is(n,n=a)||(typeof a==`string`||typeof a==`number`||typeof a==`bigint`?r.data=String(a):sc(a)?r.data=``:r.replaceWith(dc(e,t,a)))},a)),r}return dc(e,t,n)},dc=(e,t,n,r)=>{let i=gc(e,t.name),{start:a,end:o,update:s}=i.__reatomFragment,c,l=e=>{c=tc(e,`children`,t.name,a)};if(r!==void 0)l(r);else try{n===void 0&&(n=V(t));let r=e.document.createDocumentFragment();cc(e,r,n),o.before(r)}catch(e){l(e)}return rc(a,()=>t.subscribe(e=>{c=nc(c),Object.is(n,n=e)||s(e)},l)),i},fc=(e,t,n)=>{let r,i=new Set,a=e=>pc(e)?e.__reatomFragment.start:e,o=e=>pc(e)?e.__reatomFragment.end:e,s=e=>{if(pc(e)){let t=e.__reatomFragment;t.update(),t.start.remove(),t.end.remove()}else e.parentNode===t&&t.removeChild(e);i.delete(e)},c=(n,r)=>{let s=e.document.createDocumentFragment();for(let e of n){hc(e);let t=a(e),n=o(e);for(;t;){let e=t.nextSibling;if(s.appendChild(t),t===n)break;t=e}i.add(e)}t.insertBefore(s,r)},l=n=>{if(r===n)return;let l=e.document.activeElement,u=l&&`selectionStart`in l?[l.selectionStart,l.selectionEnd,l.selectionDirection]:null,d=gn(r?.version,n);if(d)for(let e of d)switch(e.kind){case`insert`:case`move`:c(e.nodes,e.after?o(e.after).nextSibling:t.firstChild);break;case`remove`:for(let t of e.nodes)s(t);break;case`clear`:if(i.size===t.childNodes.length)t.textContent=``,i.clear();else for(let e of i)s(e);break;case`swap`:{let t=e.a,n=e.b,r=o(t).nextSibling,i=o(n).nextSibling;r===a(n)?c([n],a(t)):i===a(t)?c([t],a(n)):(c([t],i),c([n],r))}}else{let e=[];for(let t=n.head;t;t=er(n,t))e.push(t);let r=new Set(e);for(let e of i)r.has(e)||s(e);let l=t.firstChild;for(let t of e)a(t)!==l&&c([t],l),l=o(t).nextSibling}l?.isConnected&&e.document.activeElement!==l&&(l.focus({preventScroll:!0}),u&&u[0]!==null&&l.setSelectionRange(u[0],u[1],u[2]??void 0)),r=n};rc(t,()=>n.subscribe(e=>l(e))),r||l(V(n))},pc=e=>!!e&&`__reatomFragment`in e,mc=(e,t)=>{let n=gc(e,``);return n.__reatomFragment.recipe=t,cc(e,n,t),n.append(n.__reatomFragment.end),n},hc=e=>{e.nodeType!==1&&g(e.nodeType!==11||`__reatomFragment`in e,`native fragment is not supported`,A)},gc=(e,t)=>{let n=e.document.createDocumentFragment(),r=e.document.createComment(t),i=r.cloneNode(),a;return n.__reatomFragment={start:r,end:i,update:o=>{if(r.nextSibling&&r.nextSibling!==i){let t=e.document.createRange();t.setStartAfter(r),t.setEndBefore(i),t.deleteContents()}try{cc(e,n,o),r.after(n),a=nc(a)}catch(e){a=tc(e,`children`,t,r)}}},n.append(r,i),n},_c=(e,t,n)=>{let r=n[`model:field`]!=null&&typeof n.ref==`function`?n.ref:void 0;for(let i in n)(i!==`ref`||r===void 0)&&(i===`model:field`?yc(e,t,n[i],r):Sc(e,t,i,n[i]))},vc=(e,t,n)=>{let r=t;Sc(e,t,`on:submit`,e=>{e.preventDefault(),n.submit()});let i=()=>{let e=!n.submit.ready();r.toggleAttribute(`data-submitting`,e),r.classList.toggle(`is-submitting`,e);let t=n.submitted();r.toggleAttribute(`data-submitted`,t),r.classList.toggle(`is-submitted`,t);let i=!!n.submit.error();r.toggleAttribute(`data-submit-error`,i),r.classList.toggle(`has-submit-error`,i)};rc(t,()=>{let e=n.submit.ready.subscribe(i),t=n.submitted.subscribe(i),r=n.submit.error.subscribe(i);return()=>{e(),t(),r()}}),i()},yc=(e,t,n,r)=>{let i=V(n.value),a=typeof i==`boolean`?`checkbox`:typeof i==`number`?`number`:`text`;t instanceof e.HTMLInputElement&&(a===`checkbox`?Tc(e,t,`attr:type`,`checkbox`):a===`number`&&Tc(e,t,`attr:type`,`number`)),Sc(e,t,`on:input`,e=>{let t=e.target;if(!t.validity?.badInput){if(a===`checkbox`)n.change(t.checked);else if(a===`number`){let e=t.valueAsNumber;n.change(Number.isNaN(e)?void 0:e)}else n.change(t.value)}}),Sc(e,t,`on:blur`,n.focus.out),Sc(e,t,`on:focus`,n.focus.in),rc(t,()=>n.value.subscribe(n=>a===`checkbox`?Tc(e,t,`checked`,n):Tc(e,t,`value`,n??``))),rc(t,()=>n.disabled.subscribe(n=>Tc(e,t,`prop:disabled`,n))),Es(t).mount=()=>{n.elementRef.set(t);let e=r?.(t);return t=>{n.elementRef.set(void 0),typeof e==`function`&&e(t)}}},bc=0,xc=(e,t,n)=>{if(!(typeof n==`function`||ge(n))){_c(e,t,n);return}let r=[],i=()=>{for(let e=r.length-1;e>=0;e--)r[e]();r=[]},a,o=n=>{a=nc(a),i();let o=Es(t),s=o.subscribes?.length??0,c=o.unsubscribes?.length??0;bc++;try{_c(e,t,n)}finally{bc--}o.subscribes&&(o.subscribes.length=s),r=o.unsubscribes?.splice(c)??[]};rc(t,()=>{let e=(ge(n)?n:F(n,xs(t,`$spread`))).subscribe(o,e=>{a=tc(e,`prop`,xs(t,`$spread`),t)});return()=>{i(),e()}})},Sc=(e,t,n,r)=>{if(n===`children`||n===`element`||r===void 0)return;if(n===`ref`){Es(t).mount=()=>r(t);return}if(n.startsWith(`on:`)){n=n.slice(3);let e,i=os.current,a=Es(t),{frame:o}=L().root,s=s=>{a.suspended||o.run(Cs,e??=Ss(i,t,n,r),s,t,r)};t.addEventListener(n,s),bc>0&&rc(t,()=>(t.addEventListener(n,s),()=>t.removeEventListener(n,s)));return}if(n===`$spread`){xc(e,t,r);return}if(typeof r!=`function`&&typeof r!=`object`&&!n.startsWith(`model:`)){try{Tc(e,t,n,r)}catch(e){if(n===`innerHTML`||n===`prop:innerHTML`)throw e;tc(e,`prop`,xs(t,n),t)}return}let i,a=e=>{i=tc(e,`prop`,xs(t,n),t)},o=r=>{try{Tc(e,t,n,r),i=nc(i)}catch(e){if(n===`innerHTML`||n===`prop:innerHTML`)throw e;a(e)}};n===`class`||n===`className`?typeof r==`object`||typeof r==`function`?rc(t,()=>ds(r).subscribe(o,a)):o(r):n===`model`&&t.nodeName.toUpperCase()===`FORM`?vc(e,t,r):(n.startsWith(`model:`)&&(n=n.slice(6),Sc(e,t,`on:input`,e=>{if(!e.target.validity.badInput){let t=e.target[n];r.set(t==null||Number.isNaN(t)?void 0:t)}})),ge(r)&&!f(r)?rc(t,()=>r.subscribe(o,a)):typeof r==`function`?rc(t,()=>F(r,xs(t,n)).subscribe(o,a)):o(r))},Cc=e=>{let t=as.sheets??=new WeakMap,n=t.get(e);if(n)return n;n=new Set,t.set(e,n);for(let t=0;t<e.cssRules.length;t++){let r=e.cssRules.item(t)?.cssText.match(/data-reatom-style="([^"]+)"/);r?.[1]&&n.add(r[1])}return n},wc=e=>{let t=as.ids[e];t||=as.ids[e]=`_`+ ++as.count;let n=us(),r=Cc(n);return r.has(t)||(r.add(t),n.insertRule(`[data-reatom-style="${t}"]{${e}}`)),t},Tc=(e,t,n,r)=>{if(n.startsWith(`css:`))Ec(t.style,`--`+n.slice(4),r==null?r:String(r));else if(n===`css`)t.setAttribute(`data-reatom-style`,wc(r));else if(n===`style`){if(b(r))for(let e in r)Ec(t.style,e,r[e]);else typeof r==`string`?t.style.cssText=r:t.removeAttribute(`style`)}else if(n.startsWith(`style:`))Ec(t.style,n.slice(6),r);else if(n.startsWith(`class:`))t.classList.toggle(n.slice(6),!!r);else if(n.startsWith(`prop:`)){if(n===`prop:innerHTML`&&t.childElementCount)throw new A("Can only set one of `children` or `innerHTML`.");t[n.slice(5)]=r}else if(!es.has(n)&&t instanceof e.HTMLElement&&(n in t||n===`class`)){if(n===`class`?n=`className`:n===`valueAsNumber`&&(n=`value`),n===`innerHTML`&&t.childElementCount)throw new A("Can only set one of `children` or `innerHTML`.");t[n]=r==null&&n!==`valueAsDate`?``:r}else{n===`className`?n=`class`:n.startsWith(`attr:`)&&(n=n.slice(5));let e=ts.has(n);r==null||e&&r===!1?t.removeAttribute(n):t.setAttribute(n,e&&r===!0?``:r)}},Ec=(e,t,n)=>{n==null?e.removeProperty(t):e.setProperty(t,n)},el,tl=!1,G=(e,t,...n)=>{let r=el??ut(ls)?.state??V(ls),i;if(ge(e))return uc(r,e);if(e===nl)return mc(r,n.length===1?n[0]:n);if(t??={},typeof e==`function`){if(n.length&&(t.children=n),e===il)i=t.element,t.element=void 0;else{let n=os.current,i=el,a=tl;try{return os.current=e.name,el=r,tl=i?a:!!(ut(bs)?.state??V(bs)),e(t)}finally{os.current=n,el=i,tl=a}}}else i=e.startsWith(`svg:`)?r.document.createElementNS(`http://www.w3.org/2000/svg`,e.slice(4)):r.document.createElement(e),os.current&&(el?tl:ut(bs)?.state??V(bs))&&i.setAttribute(`data-reatom-name`,os.current);return`children`in t&&(n=t.children),cc(r,i,n),_c(r,i,t),i},nl=()=>{},rl=(e,t)=>{let n=ls(),r=ss(),i=e=>{let t=[];for(let n of e){let e=n.removedNodes;for(let n=0;n<e.length;n++)e[n].isConnected||t.push(e[n])}oc(t,r);for(let t of e){let e=t.addedNodes;for(let t=0;t<e.length;t++)e[t].isConnected&&ac(e[t],r)}},a=new n.MutationObserver(R(i));return a.observe(e.parentElement,{childList:!0,subtree:!0}),e.append(t),{unmount:R(()=>{i(a.takeRecords()),a.disconnect(),oc([t],r),t.remove()})}},il=e=>e.element,al=new URL(`Landscape_1-sFxMi6VU.jpg`,import.meta.url).href,ol=new URL(`Landscape_2-Dzd17DGS.jpg`,import.meta.url).href,sl=new URL(`Landscape_3-fIRyk2d9.jpg`,import.meta.url).href,cl=new URL(`Landscape_4-DAgJvY3V.jpg`,import.meta.url).href,ll=new URL(`Landscape_5-Cz_dssnG.jpg`,import.meta.url).href,ul=new URL(`Landscape_6-BqlfCfQX.jpg`,import.meta.url).href,dl=new URL(`Landscape_7-CwaT5wa2.jpg`,import.meta.url).href,fl=new URL(`Landscape_8-D1zmu76G.jpg`,import.meta.url).href,pl=new URL(`Portrait_1-BT4Ccp1J.jpg`,import.meta.url).href,ml=new URL(`Portrait_2-WfflJ_6V.jpg`,import.meta.url).href,hl=new URL(`Portrait_3-CRiKRqPp.jpg`,import.meta.url).href,gl=new URL(`Portrait_4-BEdVMbiV.jpg`,import.meta.url).href,_l=new URL(`Portrait_5-DnxdDraE.jpg`,import.meta.url).href,vl=new URL(`Portrait_6-DFA2ikd7.jpg`,import.meta.url).href,yl=new URL(`Portrait_7-Boeeu_h9.jpg`,import.meta.url).href,bl=new URL(`Portrait_8-BevL0jJJ.jpg`,import.meta.url).href,xl=new URL(`clock-06xUw8Yg.gif`,import.meta.url).href,Sl=new URL(`ExifTool-CelsiJk1.jpg`,import.meta.url).href,Cl=new URL(`XMP-BU0SwkoL.jpg`,import.meta.url).href,wl=new URL(`shapes_and_text-DTboMpR2.svg`,import.meta.url).href,Tl=new URL(`animated-avif-DU_qtOy9.avif`,import.meta.url).href,El=new URL(`alpha_filter_0_method_0-C3b0Vg74.webp`,import.meta.url).href,eu=new URL(`lossless1-DYjFFhkE.webp`,import.meta.url).href,tu=new URL(`test-CTe2W3yz.webp`,import.meta.url).href,nu=new URL(`repetition3-DlmG_GoL.avif`,import.meta.url).href,ru=new URL(`Landscape_1-BvgqbFmn.jpg`,import.meta.url).href,iu=new URL(`Landscape_2-BU7sOJYV.jpg`,import.meta.url).href,au=new URL(`Landscape_3-CmeNDlgh.jpg`,import.meta.url).href,ou=new URL(`Landscape_4-D2Lt3J4E.jpg`,import.meta.url).href,su=new URL(`Landscape_5-zJtaFejj.jpg`,import.meta.url).href,cu=new URL(`Landscape_6-BHRCR78h.jpg`,import.meta.url).href,lu=new URL(`Landscape_7-CbYnJsfN.jpg`,import.meta.url).href,uu=new URL(`Landscape_8-CiiMmHQy.jpg`,import.meta.url).href,du=new URL(`Landscape_1-DgWkJg56.jpg`,import.meta.url).href,fu=new URL(`Landscape_2-DAd0EVab.jpg`,import.meta.url).href,pu=new URL(`Landscape_3-B2iQ5kdb.jpg`,import.meta.url).href,mu=new URL(`Landscape_4-B-QRwdAj.jpg`,import.meta.url).href,hu=new URL(`Landscape_5-Sk9mkO-Y.jpg`,import.meta.url).href,gu=new URL(`Landscape_6-CriOw41K.jpg`,import.meta.url).href,_u=new URL(`Landscape_7-BUvixKZJ.jpg`,import.meta.url).href,vu=new URL(`Landscape_8-CahK6HTo.jpg`,import.meta.url).href,yu=new URL(`001.opaque.monob-DIeRKY5E.png`,import.meta.url).href,bu=new URL(`004.opaque.gray16be-CzXrDDBl.png`,import.meta.url).href,xu=new URL(`006.opaque.pal8-tI1RIMIL.png`,import.meta.url).href,Su=new URL(`007.opaque.rgb24-iCi4Gh2z.png`,import.meta.url).href,Cu=new URL(`008.opaque.rgba-0xGzP_FH.png`,import.meta.url).href,wu=new URL(`010.opaque.rgba64be-CpFMG8O-.png`,import.meta.url).href,Tu=new URL(`011.transparent.ya8-D0KYS5o1.png`,import.meta.url).href,Eu=new URL(`013.transparent.rgba-wyFnciMz.png`,import.meta.url).href,ed=new URL(`015.colorkey.ya8-DbnOAKgr.png`,import.meta.url).href,td=new URL(`018.colorkey.rgba-BK9b3Vwr.png`,import.meta.url).href,nd=new URL(`019.colorkey.rgba64be-CiGEgglX.png`,import.meta.url).href,rd=new URL(`img-001-DN4yBaeo.avif`,import.meta.url).href,id=new URL(`img-001-Bxpj8FES.jpg`,import.meta.url).href,ad=new URL(`img-001-CoWYM2Zk.png`,import.meta.url).href,od=new URL(`img-001-DgMMQQYt.webp`,import.meta.url).href,sd=new URL(`JP-konnichiwa-D8fehYLx.png`,import.meta.url).href,cd=new URL(`SC-test-cZvJOq0G.png`,import.meta.url).href,ld=new URL(`large--A_49eXj.png`,import.meta.url).href,ud=new URL(`moss-CaMEXpbI.jpg`,import.meta.url).href,dd=new URL(`pngtest_16bit-CxQ6lcWZ.png`,import.meta.url).href,fd=new URL(`unpremult-BWD8hIxw.png`,import.meta.url).href,pd=new URL(`574-purple-cast-Btb_7ThJ.dng`,import.meta.url).href,md=new URL(`RAW_OLYMPUS_C5050Z-Dh_Y_reB.ORF`,import.meta.url).href,hd=new URL(`RX700064-DtstULKz.ARW`,import.meta.url).href,gd=new URL(`DSC_0073-s0fNzhOD.NEF`,import.meta.url).href,_d={version:1,entries:[{tier:`tier-a`,dest:`bmp/rgb24-2x2.bmp`,generated:`bmp24-2x2`,license:`Public Domain`,source:`Generated locally for bmpsuite-style 24-bit RGB smoke test`,sha256:`408a32b09c0919e2b28cef2f0971cabbd1d476f979436392fe98ab6ef06bfc01`,size:70},{tier:`tier-a`,dest:`exif/Landscape_1.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Landscape_1.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`a23b1b0eac8c5ee5ae0373d07984b8d57df152e6be363d2ab77b304285bcad81`,size:347327},{tier:`tier-a`,dest:`exif/Landscape_2.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Landscape_2.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`4fdadb01889abd7df4bfd24c4c3e9d12017ae8d9b21851fcabd4279f9500f925`,size:349209},{tier:`tier-a`,dest:`exif/Landscape_3.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Landscape_3.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`b151bf11b88398f7358a3a74bf8b7f96b9e436f3d4bb2f86034d1c412039d2d3`,size:348796},{tier:`tier-a`,dest:`exif/Landscape_4.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Landscape_4.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`74e91f96c3b9464890a82650043f6a53dd141167854f8197b3f7997ba0e6fcc9`,size:348052},{tier:`tier-a`,dest:`exif/Landscape_5.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Landscape_5.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`5fbfecd9244a37dd0826df446de84365295ad14d592ab7e6d1bf8b73fc364cff`,size:351275},{tier:`tier-a`,dest:`exif/Landscape_6.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Landscape_6.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`9b344e9f0c869d8637ea22e672df9451d8d3cc1d2d0b291af3b284e538e5f124`,size:352727},{tier:`tier-a`,dest:`exif/Landscape_7.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Landscape_7.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`a502346769a6adcf0a2f01bc20454eee008fbe859b7f31be29557a1a50f90a98`,size:351856},{tier:`tier-a`,dest:`exif/Landscape_8.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Landscape_8.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`b89a4185fc8b8daa9313cb29957fc950e903e11714519af18862fb67417c39c2`,size:352067},{tier:`tier-a`,dest:`exif/Portrait_1.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Portrait_1.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`2d8247813c4cedbfcbec5205963655cce449a0286399c5a0128fae4dc9ec50ce`,size:245684},{tier:`tier-a`,dest:`exif/Portrait_2.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Portrait_2.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`a673062f30e7d39f50d0568abf6fe26430831bbc6d4154f28dc67c444d31ace5`,size:246915},{tier:`tier-a`,dest:`exif/Portrait_3.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Portrait_3.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`e4ca468a3be28da2dc6b0f6701c12dcd9be3c7ef37eb5425187b2ca3ef542ba5`,size:247276},{tier:`tier-a`,dest:`exif/Portrait_4.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Portrait_4.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`de5acdae6b89e635f6bf7d6da8a53fd8a1759b3319951b9d545d3fc839b97833`,size:246554},{tier:`tier-a`,dest:`exif/Portrait_5.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Portrait_5.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`468714af3b15d491e4de6a48d491404ad45956fb2e28ed6deaf6a3e47f488b14`,size:251487},{tier:`tier-a`,dest:`exif/Portrait_6.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Portrait_6.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`eb1f8c59199fc7d27361cb1bb9b82cb91f77cc0bd2934be516bcebb2e2eb9d33`,size:251800},{tier:`tier-a`,dest:`exif/Portrait_7.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Portrait_7.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`5d5de444365e3ff99c6c92fbe1db3034b535fb0fef14d8bc3f56f43b616269c2`,size:250892},{tier:`tier-a`,dest:`exif/Portrait_8.jpg`,url:`https://raw.githubusercontent.com/recurser/exif-orientation-examples/v2.0.1/Portrait_8.jpg`,license:`MIT`,source:`recurser/exif-orientation-examples v2.0.1`,sha256:`66b38ab2c7fbd6850d5a5d2aa953b144acd8226056ee5b7fa2355d4d90c015eb`,size:251978},{tier:`tier-a`,dest:`gif/clock.gif`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/animated/clock.gif`,license:`BSD-3-Clause`,source:`nomacs/formats_testset animated/clock.gif`,sha256:`a1aff87d433d4f5066e46c4dd5617008e202bad7cfb90fcea22769bfaf5ce4c3`,size:26371},{tier:`tier-a`,dest:`metadata/ExifTool.jpg`,url:`https://raw.githubusercontent.com/exiftool/exiftool/master/t/images/ExifTool.jpg`,license:`Artistic-2.0`,source:`exiftool/exiftool t/images/ExifTool.jpg`,sha256:`fdca3287a21453b51e250e67aba836d560e6043559a6e37acb429a03e720e412`,size:26106},{tier:`tier-a`,dest:`metadata/GPS.jpg`,url:`https://raw.githubusercontent.com/exiftool/exiftool/master/t/images/GPS.jpg`,license:`Artistic-2.0`,source:`exiftool/exiftool t/images/GPS.jpg`,sha256:`4fb0a681632d618a2a35f463127e3e39ab5eac683f88e7945f9b3ea82692d843`,size:2133},{tier:`tier-a`,dest:`metadata/XMP.jpg`,url:`https://raw.githubusercontent.com/exiftool/exiftool/master/t/images/XMP.jpg`,license:`Artistic-2.0`,source:`exiftool/exiftool t/images/XMP.jpg`,sha256:`8b39cd1636913ef5027dd6816b006a3942e6df5377aa2ebfcf082916e9859b39`,size:10314},{tier:`tier-a`,dest:`png/basn0g01.png`,url:`http://www.schaik.com/pngsuite/basn0g01.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`c8b1364d7771dd2f5a1b2d7d633abcf3f48dafee608558ecd2e5fc98f61894cd`,size:164},{tier:`tier-a`,dest:`png/basn0g02.png`,url:`http://www.schaik.com/pngsuite/basn0g02.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`ca172e92d179c77b3d321ad501e452a59bdaafafde8ebd74fd0669c4eae58efc`,size:104},{tier:`tier-a`,dest:`png/basn0g04.png`,url:`http://www.schaik.com/pngsuite/basn0g04.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`fb2d42c4c8f5c51590e675994a9b0c718fbf71c80e28142f231cfa7c5b0e26e8`,size:145},{tier:`tier-a`,dest:`png/basn0g08.png`,url:`http://www.schaik.com/pngsuite/basn0g08.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`268d061075d1dd2eeec62b31303d09f6998549e1bfb447a5f09c80a2b0978ac3`,size:138},{tier:`tier-a`,dest:`png/basn0g16.png`,url:`http://www.schaik.com/pngsuite/basn0g16.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`1a1fe155f40c11d79350b3f84c7eb2b29719037e57073cb7ae2ab9e8323f9360`,size:167},{tier:`tier-a`,dest:`png/basn2c08.png`,url:`http://www.schaik.com/pngsuite/basn2c08.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`c90e86090a625661b19960cafdde6e347d6e32d73837aaae533f66dd3f099506`,size:145},{tier:`tier-a`,dest:`png/basn2c16.png`,url:`http://www.schaik.com/pngsuite/basn2c16.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`1e1c28ec0ee5da6224404b4005076dd30e2335a1a80c0ca722046a245c4a2b3b`,size:302},{tier:`tier-a`,dest:`png/basn3p01.png`,url:`http://www.schaik.com/pngsuite/basn3p01.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`c2d7cd682df5f74506b33a5d70c344aaee248fda79fdfef8e873426fd6f2b75b`,size:112},{tier:`tier-a`,dest:`png/basn3p02.png`,url:`http://www.schaik.com/pngsuite/basn3p02.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`0466bb7ed9984cf03b70704564bcffab1df8ec0e8167473ba0f75e4fedce5a8f`,size:146},{tier:`tier-a`,dest:`png/basn3p04.png`,url:`http://www.schaik.com/pngsuite/basn3p04.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`e1fc7be978d3149b98533d0076245ae64353b7967290f4204c1282ecb4ec1aba`,size:216},{tier:`tier-a`,dest:`png/basn4a08.png`,url:`http://www.schaik.com/pngsuite/basn4a08.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`7be24b618bfd437b921ae0caf9341d112338c6290cc62466deb19d2c7a512968`,size:126},{tier:`tier-a`,dest:`png/basn6a08.png`,url:`http://www.schaik.com/pngsuite/basn6a08.png`,license:`Freeware`,source:`PngSuite / schaik.com/pngsuite`,sha256:`559c594166eb156f461c9beff0f053196730dc998fdb0d2b801c89e6680860a5`,size:184},{tier:`tier-a`,dest:`svg/shapes_and_text.svg`,url:`https://raw.githubusercontent.com/woelper/oculante/master/tests/shapes_and_text.svg`,license:`MIT`,source:`woelper/oculante tests/shapes_and_text.svg`,sha256:`fb13c4630e813d7db5b0c0506b50db137a49de81682cb4de8410fdbc120bfb8a`,size:4944},{tier:`tier-a`,dest:`web/animated-avif.avif`,url:`https://raw.githubusercontent.com/web-platform-tests/wpt/master/images/animated-avif.avif`,license:`BSD-3-Clause`,source:`web-platform-tests/wpt images/`,sha256:`3a2c003a8d37698316986e9c48361cda37bb24ef35ae947b84074757bf4c7eb8`,size:42404},{tier:`tier-a`,dest:`web/apng.png`,url:`https://raw.githubusercontent.com/web-platform-tests/wpt/master/images/apng.png`,license:`BSD-3-Clause`,source:`web-platform-tests/wpt images/`,sha256:`76c3568f8dbf0adcdf15d8a42acd96815ccf317d566118d569c218725167d0a0`,size:259},{tier:`tier-a`,dest:`web/green.avif`,url:`https://raw.githubusercontent.com/web-platform-tests/wpt/master/images/green.avif`,license:`BSD-3-Clause`,source:`web-platform-tests/wpt images/`,sha256:`5fb76c8dba2312deea9b8a63dc04aad67919b4a0ff454de75eb1adde39138951`,size:320},{tier:`tier-a`,dest:`web/green.png`,url:`https://raw.githubusercontent.com/web-platform-tests/wpt/master/images/green.png`,license:`BSD-3-Clause`,source:`web-platform-tests/wpt images/`,sha256:`c27973460bbd796574d9623ec70089128996119ba715d27c22938dbfdf9ecf80`,size:87},{tier:`tier-a`,dest:`web/transparent.png`,url:`https://raw.githubusercontent.com/web-platform-tests/wpt/master/images/transparent.png`,license:`BSD-3-Clause`,source:`web-platform-tests/wpt images/`,sha256:`096b4a4ab29b143c791cb6292dccb353d27c32cfbea1829ef08814d0926db298`,size:100},{tier:`tier-a`,dest:`web/webp-animated.webp`,url:`https://raw.githubusercontent.com/web-platform-tests/wpt/master/images/webp-animated.webp`,license:`BSD-3-Clause`,source:`web-platform-tests/wpt images/`,sha256:`292753f066add623af1e30bbeeca58f15b3d6d1052e12b13e30f21f8d3c14505`,size:340},{tier:`tier-a`,dest:`webp/alpha_filter_0_method_0.webp`,url:`https://raw.githubusercontent.com/webmproject/libwebp-test-data/main/alpha_filter_0_method_0.webp`,license:`BSD-3-Clause`,source:`webmproject/libwebp-test-data`,sha256:`150ff79f16e254281153d7e75e5968663c7f83ae58217b36c12d11088045eb07`,size:22038},{tier:`tier-a`,dest:`webp/lossless1.webp`,url:`https://raw.githubusercontent.com/webmproject/libwebp-test-data/main/lossless1.webp`,license:`BSD-3-Clause`,source:`webmproject/libwebp-test-data`,sha256:`5eaf3d3e7f7a38487afa8d3f91062167eb061cd6a5dfa455d24a9a2004860311`,size:15368},{tier:`tier-a`,dest:`webp/test.webp`,url:`https://raw.githubusercontent.com/webmproject/libwebp-test-data/main/test.webp`,license:`BSD-3-Clause`,source:`webmproject/libwebp-test-data`,sha256:`a3665d7a6fd48ff60137ae29ac6792207aed3f768c2c05ef324f64c78352d5a5`,size:4928},{tier:`tier-b`,dest:`avif/colors-animated-8bpc.avif`,url:`https://raw.githubusercontent.com/AOMediaCodec/libavif/main/tests/data/colors-animated-8bpc.avif`,license:`BSD-2-Clause`,source:`AOMediaCodec/libavif tests/data`,sha256:`2f8683d21725261f37f86e115f0c212cc52d0fefd3a2ddfcc4fa648c1859906d`,size:1235},{tier:`tier-b`,dest:`avif/repetition3.avif`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/AVIF/repetition3.avif`,license:`BSD-3-Clause`,source:`nomacs/formats_testset AVIF/repetition3.avif`,sha256:`d2fed02a979d8007ff2e94602960f297a34aefd75ef95ed02832a7ea157e141b`,size:5707},{tier:`tier-b`,dest:`corrupt/Bad_height.bmp`,url:`https://raw.githubusercontent.com/image-rs/image/main/tests/bad/bmp/Bad_height.bmp`,license:`MIT OR Apache-2.0`,source:`image-rs/image tests/bad/bmp`,sha256:`e7744aab98041f77feb9ee80b1225c0bfe1dd48aa4331dd200b774e06ae2b753`,size:128},{tier:`tier-b`,dest:`corrupt/Bad_shortfile.bmp`,url:`https://raw.githubusercontent.com/image-rs/image/main/tests/bad/bmp/Bad_shortfile.bmp`,license:`MIT OR Apache-2.0`,source:`image-rs/image tests/bad/bmp`,sha256:`7402abcfcaa49130f51bf3a19293c1a3e7e2488cfa51a9e44527db6e8cfa7aeb`,size:273},{tier:`tier-b`,dest:`corrupt/Bad_smile-incorrect-image-length.ico`,url:`https://raw.githubusercontent.com/image-rs/image/main/tests/bad/ico/Bad_smile-incorrect-image-length.ico`,license:`MIT OR Apache-2.0`,source:`image-rs/image tests/bad/ico`,sha256:`ebee9654386a65a46cafc2ff3dbd91e4d3ad05442164322f0e432aae5ff43a50`,size:772},{tier:`tier-b`,dest:`corrupt/Bad_width.bmp`,url:`https://raw.githubusercontent.com/image-rs/image/main/tests/bad/bmp/Bad_width.bmp`,license:`MIT OR Apache-2.0`,source:`image-rs/image tests/bad/bmp`,sha256:`2f973cc0c224b008261c22028a292ed7539961a423cbf88464a5a79fffb15337`,size:128},{tier:`tier-b`,dest:`corrupt/hpredict_cmyk.tiff`,url:`https://raw.githubusercontent.com/image-rs/image/main/tests/bad/tiff/TODO%20hpredict_cmyk.tiff`,license:`MIT OR Apache-2.0`,source:`image-rs/image tests/bad/tiff`,sha256:`f28f444f89bd0f2e89482eac5e2eff11b5f7638f70d7fe69722043a9658300d9`,size:2668},{tier:`tier-b`,dest:`exif/Landscape_1.jpg`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/orientation/with-thumb/Landscape_1.jpg`,license:`BSD-3-Clause`,source:`nomacs/formats_testset orientation/with-thumb`,sha256:`589cdcccf73638335c868ac77d12520ddfa05e29fddcbf3870bd7ba799ca4c84`,size:351989},{tier:`tier-b`,dest:`exif/Landscape_2.jpg`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/orientation/with-thumb/Landscape_2.jpg`,license:`BSD-3-Clause`,source:`nomacs/formats_testset orientation/with-thumb`,sha256:`4de1be7d2b533ee108950fc0a4c647d7a948b239c5cbf77e4d9a39f3e3373d50`,size:353909},{tier:`tier-b`,dest:`exif/Landscape_3.jpg`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/orientation/with-thumb/Landscape_3.jpg`,license:`BSD-3-Clause`,source:`nomacs/formats_testset orientation/with-thumb`,sha256:`bf01fe6fcfc8b49662498c1563926b40905a79e95f2cb5e707fe3bd4b68f6f81`,size:353474},{tier:`tier-b`,dest:`exif/Landscape_4.jpg`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/orientation/with-thumb/Landscape_4.jpg`,license:`BSD-3-Clause`,source:`nomacs/formats_testset orientation/with-thumb`,sha256:`ecc7d8cdceaf42b59778de310933c1ebe45c5daffda1274f2200301054bab654`,size:352734},{tier:`tier-b`,dest:`exif/Landscape_5.jpg`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/orientation/with-thumb/Landscape_5.jpg`,license:`BSD-3-Clause`,source:`nomacs/formats_testset orientation/with-thumb`,sha256:`d86339a4e7bd4a85fe6f6dc3acd0568ebfaa2e9b4e64e1f8de29d70731247528`,size:360097},{tier:`tier-b`,dest:`exif/Landscape_6.jpg`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/orientation/with-thumb/Landscape_6.jpg`,license:`BSD-3-Clause`,source:`nomacs/formats_testset orientation/with-thumb`,sha256:`61156e6df58d006c39fc286436dd26960529f172b56fa06882d9e7bcf0745385`,size:361585},{tier:`tier-b`,dest:`exif/Landscape_7.jpg`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/orientation/with-thumb/Landscape_7.jpg`,license:`BSD-3-Clause`,source:`nomacs/formats_testset orientation/with-thumb`,sha256:`40d5132bceb2f28367ac9c02a3851b006e0f94d1c0590608ac4112f4387163fc`,size:360672},{tier:`tier-b`,dest:`exif/Landscape_8.jpg`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/orientation/with-thumb/Landscape_8.jpg`,license:`BSD-3-Clause`,source:`nomacs/formats_testset orientation/with-thumb`,sha256:`3b60f86b3dbc491a7b91c019101afe0363efdcf376b06647121097c3e7b562b6`,size:360915},{tier:`tier-b`,dest:`orient-sharp/Landscape_1.jpg`,url:`https://raw.githubusercontent.com/lovell/sharp/main/test/fixtures/Landscape_1.jpg`,license:`Apache-2.0`,source:`lovell/sharp test/fixtures`,sha256:`87ea27ba9f24cb133251850a7ebd11427ba5e4be0a3a8534a58b00041b2db06d`,size:139435},{tier:`tier-b`,dest:`orient-sharp/Landscape_2.jpg`,url:`https://raw.githubusercontent.com/lovell/sharp/main/test/fixtures/Landscape_2.jpg`,license:`Apache-2.0`,source:`lovell/sharp test/fixtures`,sha256:`47aa72c02bd24b17db58cd8e25a57dd97f54abc9461fc1fb8bf2d8889d8494a5`,size:137359},{tier:`tier-b`,dest:`orient-sharp/Landscape_3.jpg`,url:`https://raw.githubusercontent.com/lovell/sharp/main/test/fixtures/Landscape_3.jpg`,license:`Apache-2.0`,source:`lovell/sharp test/fixtures`,sha256:`533f2e6d35a62e9bc144dbb3921a9b2105cf2498eaafb10812f197e6108bd758`,size:140965},{tier:`tier-b`,dest:`orient-sharp/Landscape_4.jpg`,url:`https://raw.githubusercontent.com/lovell/sharp/main/test/fixtures/Landscape_4.jpg`,license:`Apache-2.0`,source:`lovell/sharp test/fixtures`,sha256:`552568f6965f76c94fced5cd3286775fcc7746fbc796f7a7ab8e7c8d533b666c`,size:140588},{tier:`tier-b`,dest:`orient-sharp/Landscape_5.jpg`,url:`https://raw.githubusercontent.com/lovell/sharp/main/test/fixtures/Landscape_5.jpg`,license:`Apache-2.0`,source:`lovell/sharp test/fixtures`,sha256:`592f903706fe4b215a08adbd0ed8b62d28aad4e6532ee13777f4aa12787f54a7`,size:137611},{tier:`tier-b`,dest:`orient-sharp/Landscape_6.jpg`,url:`https://raw.githubusercontent.com/lovell/sharp/main/test/fixtures/Landscape_6.jpg`,license:`Apache-2.0`,source:`lovell/sharp test/fixtures`,sha256:`a05082c57819232106a0612f57268efab011f7a2a477483b878a2b4509cd8e59`,size:137628},{tier:`tier-b`,dest:`orient-sharp/Landscape_7.jpg`,url:`https://raw.githubusercontent.com/lovell/sharp/main/test/fixtures/Landscape_7.jpg`,license:`Apache-2.0`,source:`lovell/sharp test/fixtures`,sha256:`e5273d4ea5fddcaf27fefc7ea4162c2b3c77ad056e2d8d65a5d61787b5b15db4`,size:140645},{tier:`tier-b`,dest:`orient-sharp/Landscape_8.jpg`,url:`https://raw.githubusercontent.com/lovell/sharp/main/test/fixtures/Landscape_8.jpg`,license:`Apache-2.0`,source:`lovell/sharp test/fixtures`,sha256:`5b5c9979cbf6077e97894488be20c849b5eb008fe685c0cb75060c4ab6812ce0`,size:141286},{tier:`tier-b`,dest:`png-formats/001.opaque.monob.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/001.opaque.monob.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`91fb5bc23e1b2bfcb84b296cfe47212b316d3373c12de1533eec9b876203e49c`,size:5017},{tier:`tier-b`,dest:`png-formats/004.opaque.gray16be.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/004.opaque.gray16be.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`3fa421bd8824a738ce7322c9766bbc8a0d3a7c1da64921318921d4083958bc9f`,size:274209},{tier:`tier-b`,dest:`png-formats/006.opaque.pal8.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/006.opaque.pal8.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`1a1a19996bdfd6fa648128b44f6e03d18f7feaba00479a9bda9829bae155540d`,size:443885},{tier:`tier-b`,dest:`png-formats/007.opaque.rgb24.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/007.opaque.rgb24.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`bc2e15da7444100f87b0bbc94098eb791ea80815571383f129422e339834b648`,size:74868},{tier:`tier-b`,dest:`png-formats/008.opaque.rgba.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/008.opaque.rgba.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`2160e05ffb90eb176e4b2f273cfd007ed5b28025154826a48f6d92d8134697f2`,size:93132},{tier:`tier-b`,dest:`png-formats/010.opaque.rgba64be.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/010.opaque.rgba64be.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`6b4f0e2ceff816ceacdee00bd8ab58d07a85beb97a5f59b11d0f24339687a00b`,size:206758},{tier:`tier-b`,dest:`png-formats/011.transparent.ya8.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/011.transparent.ya8.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`26514e28b19d483c694ea5cb98b75bf791f9b1b2ce1bdc059608cbe256d30a39`,size:99291},{tier:`tier-b`,dest:`png-formats/013.transparent.rgba.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/013.transparent.rgba.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`6035a003322175764c375006b0980dd29bf64059c107b4e5d5170ccfa4e721c6`,size:122064},{tier:`tier-b`,dest:`png-formats/015.colorkey.ya8.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/015.colorkey.ya8.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`aa2305a787157949432f789bdcfafa7bdf36b46803dc6b45acc00eef40969634`,size:17662},{tier:`tier-b`,dest:`png-formats/018.colorkey.rgba.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/018.colorkey.rgba.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`5eadd681968a5869654822f73ed8e178c2ed95fceab449502f42d2a2a5ee1c45`,size:25428},{tier:`tier-b`,dest:`png-formats/019.colorkey.rgba64be.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/png/019.colorkey.rgba64be.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/png`,sha256:`e08ef58c04fa5df61016373ea4fa471a3a7950f9579e6be5b045d864fe846c2b`,size:34596},{tier:`tier-b`,dest:`rotations/img-001.avif`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/exiftool-rotations/img-001.avif`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/exiftool-rotations`,sha256:`a0e55e36104b005d97cbf1cbe6315b739f7c56d077f3cfcc62302f98892ba3b3`,size:5041},{tier:`tier-b`,dest:`rotations/img-001.jpg`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/exiftool-rotations/img-001.jpg`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/exiftool-rotations`,sha256:`7f47d0690614d05239a39eb003b1a3809bb72c38c9a7a4bbec92f4e1cc960baa`,size:82076},{tier:`tier-b`,dest:`rotations/img-001.png`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/exiftool-rotations/img-001.png`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/exiftool-rotations`,sha256:`5e20e39acbf667354736d6e0f0a6a39f850e47187771bb2a56983cfeb0d6e5c6`,size:284225},{tier:`tier-b`,dest:`rotations/img-001.webp`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/generated/exiftool-rotations/img-001.webp`,license:`BSD-3-Clause`,source:`nomacs/formats_testset generated/exiftool-rotations`,sha256:`b91ad8555da85a9081b358cb8c7647e8cbe6572a048a9f116c20e25e0c4ed303`,size:19482},{tier:`tier-b`,dest:`stress/AR-ar-test.png`,url:`https://raw.githubusercontent.com/woelper/oculante/master/tests/AR-%D8%A7%D8%AE%D8%AA%D8%A8%D8%A7%D8%B1.png`,license:`MIT`,source:`woelper/oculante tests/AR-اختبار.png`,sha256:`44167134b21d762b0d9e4d3671d588555b96e83003d41f51e57a8d69cd7465fa`,size:2818},{tier:`tier-b`,dest:`stress/JP-konnichiwa.png`,url:`https://raw.githubusercontent.com/woelper/oculante/master/tests/JP-%E3%81%93%E3%82%93%E3%81%AB%E3%81%A1%E3%81%AF.png`,license:`MIT`,source:`woelper/oculante tests/JP-こんにちは.png`,sha256:`74d74246783876d229f74c5ecd881be8e0db65699669a0c0b7f85d27aabb5e0b`,size:4931},{tier:`tier-b`,dest:`stress/large.png`,url:`https://raw.githubusercontent.com/woelper/oculante/master/tests/large.png`,license:`MIT`,source:`woelper/oculante tests/large.png`,sha256:`353ffd9663eddee4736ae3313bd63184698785b82bb0a77f4ec90b42726eccf2`,size:9107013},{tier:`tier-b`,dest:`stress/moss.jpg`,url:`https://raw.githubusercontent.com/woelper/oculante/master/tests/moss.jpg`,license:`MIT`,source:`woelper/oculante tests/moss.jpg`,sha256:`30e0ae982ace5aa695af884bec3e6134c2b2c9b21ce8f5c309f79cd915e39648`,size:144120},{tier:`tier-b`,dest:`stress/pngtest_16bit.png`,url:`https://raw.githubusercontent.com/woelper/oculante/master/tests/pngtest_16bit.png`,license:`MIT`,source:`woelper/oculante tests/pngtest_16bit.png`,sha256:`79afc15836828e6d81c49eff3fc6c27dc832b8abac402b8d84544b1a7341033c`,size:1640030},{tier:`tier-b`,dest:`stress/SC-test.png`,url:`https://raw.githubusercontent.com/woelper/oculante/master/tests/SC-%E6%B8%AC%E8%A9%A6.png`,license:`MIT`,source:`woelper/oculante tests/SC-測試.png`,sha256:`f62cfe03579a3d10aa9cba6768fa59c3b20e94498a7119246360b853ebd7b1d0`,size:5256},{tier:`tier-b`,dest:`stress/unpremult.png`,url:`https://raw.githubusercontent.com/woelper/oculante/master/tests/unpremult.png`,license:`MIT`,source:`woelper/oculante tests/unpremult.png`,sha256:`f2e0e7730075befa2322226410e3db9a5e48c1a6f9e2dd3a330ef21b9ed42492`,size:314397},{tier:`tier-c`,dest:`dng/574-purple-cast.dng`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/nomacs-issues/574.purple%20cast.dng`,license:`BSD-3-Clause`,source:`nomacs/formats_testset nomacs-issues/574.purple cast.dng`,sha256:`ee5beedfe1a130e9244800c0ff62ecee5629415cfc00ebf82a30b109ad2588f7`,size:0xa25a50},{tier:`tier-c`,dest:`pixls/RAW_OLYMPUS_C5050Z.ORF`,pixlsGitPath:`Olympus/C5050Z/RAW_OLYMPUS_C5050Z.ORF`,license:`CC0`,source:`raw.pixls.us data.lfs.git Olympus/C5050Z/RAW_OLYMPUS_C5050Z.ORF`,sha256:`f4b013e78204ebaadd740d93416080856b3c51ec154760e2e2de0e552873044a`,size:7457792},{tier:`tier-c`,dest:`pixls/RX700064.ARW`,pixlsGitPath:`SONY/DSC-RX100M7A/RX700064.ARW`,license:`CC0`,source:`raw.pixls.us data.lfs.git SONY/DSC-RX100M7A/RX700064.ARW`,sha256:`80adbc5b1cb3342058d5998cf2eda1e6b408565169462d6d26dfe02f0c140b30`,size:21021696},{tier:`tier-c`,dest:`raw/DSC_0073.NEF`,url:`https://raw.githubusercontent.com/nomacs/formats_testset/main/RAW/DSC_0073.NEF`,license:`BSD-3-Clause`,source:`nomacs/formats_testset RAW/DSC_0073.NEF`,sha256:`b6cc380a6ef820eb784c28902fe4b172474c3827c937862392364b8936c934e3`,size:23321088}]}.entries;function vd(e){return e?_d.filter(t=>t.tier===e):_d}function yd(e){switch(e.toLowerCase().split(`.`).pop()){case`jpg`:case`jpeg`:return`image/jpeg`;case`png`:return`image/png`;case`gif`:return`image/gif`;case`webp`:return`image/webp`;case`avif`:return`image/avif`;case`bmp`:return`image/bmp`;case`svg`:return`image/svg+xml`;case`dng`:return`image/x-adobe-dng`;case`cr2`:return`image/x-canon-cr2`;case`nef`:return`image/x-nikon-nef`;case`arw`:return`image/x-sony-arw`;case`orf`:return`image/x-olympus-orf`;case`tiff`:case`tif`:return`image/tiff`;case`ico`:return`image/x-icon`;default:return`application/octet-stream`}}function bd(e){return function(e){let t=e.replace(/\\/g,`/`),n=t.lastIndexOf(`/`);return n===-1?t:t.slice(n+1)}(e)}function xd(e){let t=e.replace(/\\/g,`/`),n=t.lastIndexOf(`/`);return n===-1?`.`:t.slice(0,n)}var Sd=Object.assign({"./images/tier-a/bmp/rgb24-2x2.bmp":`data:image/bmp;base64,Qk1GAAAAAAAAADYAAAAoAAAAAgAAAAIAAAABABgAAAAAABAAAAATCwAAEwsAAAAAAAAAAAAAAAD/AP8AAAD/AAAA//8AAA==`,"./images/tier-a/exif/Landscape_1.jpg":al,"./images/tier-a/exif/Landscape_2.jpg":ol,"./images/tier-a/exif/Landscape_3.jpg":sl,"./images/tier-a/exif/Landscape_4.jpg":cl,"./images/tier-a/exif/Landscape_5.jpg":ll,"./images/tier-a/exif/Landscape_6.jpg":ul,"./images/tier-a/exif/Landscape_7.jpg":dl,"./images/tier-a/exif/Landscape_8.jpg":fl,"./images/tier-a/exif/Portrait_1.jpg":pl,"./images/tier-a/exif/Portrait_2.jpg":ml,"./images/tier-a/exif/Portrait_3.jpg":hl,"./images/tier-a/exif/Portrait_4.jpg":gl,"./images/tier-a/exif/Portrait_5.jpg":_l,"./images/tier-a/exif/Portrait_6.jpg":vl,"./images/tier-a/exif/Portrait_7.jpg":yl,"./images/tier-a/exif/Portrait_8.jpg":bl,"./images/tier-a/gif/clock.gif":xl,"./images/tier-a/metadata/ExifTool.jpg":Sl,"./images/tier-a/metadata/GPS.jpg":`data:image/jpeg;base64,/9j/4QQyRXhpZgAASUkqAAgAAAAPAA4BAgAPAAAAwgAAAA8BAgAJAAAA0gAAABABAgANAAAA3AAAABIBAwABAAAAAQAAABoBBQABAAAA6gAAABsBBQABAAAA8gAAACgBAwABAAAAAgAAADEBAgAUAAAA+gAAADIBAgAUAAAADgEAADsBAgAMAAAAIgEAABMCAwABAAAAAgAAABQCBQAGAAAALgEAAJiCAgAbAAAAXgEAAGmHBAABAAAAegEAACWIBAABAAAACAMAALADAABDb21tdW5pY2F0aW9ucwAARlVKSUZJTE0AAEZpbmVQaXhTMVBybwAALAEAAAEAAAAsAQAAAQAAAEFkb2JlIFBob3Rvc2hvcCA3LjAAMjAwMjowNzoxOSAxMzoyODoxMABJYW4gQnJpdHRvbgAAAAAAAQAAAP8AAAABAAAAgAAAAAEAAAD/AAAAAQAAAIAAAAABAAAA/wAAAAEAAABpYW4gQnJpdHRvbiAtIEZyZWVGb3RvLmNvbQAAGACdggUAAQAAAKACAAAiiAMAAQAAAAQAAAAniAMAAQAAAAAAAAAAkAcABAAAADAyMDADkAIAFAAAAKgCAAAEkAIAFAAAALwCAAABkQcABAAAAAECAwABkgoAAQAAANACAAACkgUAAQAAANgCAAADkgoAAQAAAOACAAAEkgoAAQAAAOgCAAAHkgMAAQAAAAUAAAAJkgMAAQAAAAAAAAAKkgUAAQAAAPACAAAAoAcABAAAADAxMDABoAMAAQAAAAEAAAACoAQAAQAAAGAJAAADoAQAAQAAAEAGAAAOogUAAQAAAPgCAAAPogUAAQAAAAADAAAQogMAAQAAAAIAAAAXogMAAQAAAAIAAAAAowcAAQAAAAAAAAABowcAAQAAAAAAAAAAAAAAAAAGQAAAAGQyMDAyOjA3OjEzIDE1OjU4OjI4ADIwMDI6MDc6MTMgMTU6NTg6MjgAAAAATAAAAAgAAABgAAAADAAABBoAAABk////vgAAAGQAAAAAAAAAAQAADQwAAAABAAANDAAAAAEHAAAAAQAEAAAAAgAAAAEAAgACAAAATgAAAAIABQADAAAAYgMAAAMAAgACAAAAVwAAAAQABQADAAAAegMAAAcABQADAAAAkgMAABIAAgAGAAAAqgMAAAAAAAA2AAAAAQAAADIXAABkAAAAAAAAAAEAAAABAAAAAQAAAG0VAABkAAAAAAAAAAEAAAAOAAAAAQAAADoAAAABAAAAGAAAAAEAAABXR1M4NAAGAAMBAwABAAAABgAAABoBBQABAAAA/gMAABsBBQABAAAABgQAACgBAwABAAAAAgAAAAECBAABAAAADgQAAAICBAABAAAAHAAAAAAAAABIAAAAAQAAAEgAAAABAAAAPER1bW15IHRodW1ibmFpbCBpbWFnZSBkYXRhPv/tAS5QaG90b3Nob3AgMy4wADhCSU0EBAAAAAABEhwCAAACAAIcAngADkNvbW11bmljYXRpb25zHAJ6AAtJYW4gQnJpdHRvbhwCaQAOQ29tbXVuaWNhdGlvbnMcAlAAC0lhbiBCcml0dG9uHAJVAAxQaG90b2dyYXBoZXIcAm4AC0lhbiBCcml0dG9uHAJzAAxGcmVlRm90by5jb20cAgUADkNvbW11bmljYXRpb25zHAI3AAgyMDAyMDYyMBwCWgABIBwCXwABIBwCZQAOVW5pdGVkIEtpbmdkb20cAg8AA0JVUxwCFAAOQ29tbXVuaWNhdGlvbnMcAgoAATUcAhkADkNvbW11bmljYXRpb25zHAJ0ABppYW4gQnJpdHRvbiAtIEZyZWVGb3RvLmNvbQD/2wCEAAMCAwMDAgMDAwMEAwMEBQcFBQQEBQkGBwUHCgkLCwoJCgoLDRAOCwwPDAoKDhMODxAREhISCw0TFRMRFRAREhEBAwQEBQQFCAUFCBEMCgwREREREREREREREREREREREREREREREREREREREREREREREREREREREREREREREREREf/EAaIAAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKCwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoLEAACAQMDAgQDBQUEBAAAAX0BAgMABBEFEiExQQYTUWEHInEUMoGRoQgjQrHBFVLR8CQzYnKCCQoWFxgZGiUmJygpKjQ1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4eLj5OXm5+jp6vHy8/T19vf4+foRAAIBAgQEAwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBCBRCkaGxwQkjM1LwFWJy0QoWJDThJfEXGBkaJicoKSo1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoKDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uLj5OXm5+jp6vLz9PX29/j5+v/AABEIAFAAeAMBIgACEQEDEQH/2gAMAwEAAhEDEQA/APyqooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooA//Z`,"./images/tier-a/metadata/XMP.jpg":Cl,"./images/tier-a/png/basn0g01.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgAQAAAABbAUdZAAAABGdBTUEAAYagMeiWXwAAAFtJREFUeJwtzLEJAzAMBdHr0gSySiALejRvkBU8gsGNCmFFB1Hx4IovqurSpIRszqklUwbnUzRXEuIRsiG/SyY9G0JzJSVei9qynm9qyjBpLp0pYW7pbzBl8L8fEIdJL9AvFMkAAAAASUVORK5CYII=`,"./images/tier-a/png/basn0g02.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgAgAAAAAcoT2JAAAABGdBTUEAAYagMeiWXwAAAB9JREFUeJxjYAhd9R+M8TCIUMIAU4aPATMJH2OQuQcAvUl/gYsJiakAAAAASUVORK5CYII=`,"./images/tier-a/png/basn0g04.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgBAAAAACT4cgpAAAABGdBTUEAAYagMeiWXwAAAEhJREFUeJxjYGAQFFRSMjZ2cQkNTUsrL2cgQwCV29FBjgAqd+ZMcgRQuatWkSOAyt29mxwBVO6ZM+QIoHLv3iVHAJX77h0ZAgAfFO4B6v9B+gAAAABJRU5ErkJggg==`,"./images/tier-a/png/basn0g08.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAAAAABWESUoAAAABGdBTUEAAYagMeiWXwAAAEFJREFUeJxjZGAkABQIyLMMBQWMDwgp+PcfP2B5MBwUMMoRkGdkonlcDAYFjI/wyv7/z/iH5nExGBQwyuCVZWQEAFDl/nE14thZAAAAAElFTkSuQmCC`,"./images/tier-a/png/basn0g16.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgEAAAAAAGgflrAAAABGdBTUEAAYagMeiWXwAAAF5JREFUeJzV0jEKwDAMQ1E5W+9/xtygk8AoezLVKgSj2Y8/OICnuFcTE2OgOoJgHQiZAN2C9kDKBOgW3AZCJkC3oD2QMgG6BbeBkAnQLWgPpExgP28H7E/0GTjPfwAW2EvYX64rn9cAAAAASUVORK5CYII=`,"./images/tier-a/png/basn2c08.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAABGdBTUEAAYagMeiWXwAAAEhJREFUeJzt1cEJADAMAkCF7JH9t3ITO0Qr9KH4zuErtA0EO4AKFPgcoO3kfUx4QIECD0qHH8KEBxQo8KB0OCOpQIG7cHejwAGCsfleD0DPSwAAAABJRU5ErkJggg==`,"./images/tier-a/png/basn2c16.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgEAIAAACsiDHgAAAABGdBTUEAAYagMeiWXwAAAOVJREFUeJzVlsEKgzAQRKfgQX/Lfrf9rfaWHgYDkoYmZpPMehiGReQ91qCPEEIAPi/gmu9kcnN+GD0nM1/O4vNad7cC6850KHCiM5fz7fJwXdEBYPOygV/o7PICeXSmsMA/dKbkGShD51xsAzXo7DIC9ehMAYG76MypZ6ANnfNJG7BAZx8uYIfOHChgjR4F+MfuDx0AtmfnDfREZ+8m0B+9m8Ao9Chg9x0Yi877jTYwA529WWAeerPAbPQoUH8GNNA5r9yAEjp7sYAeerGAKnoUyJ8BbXTOMxvwgM6eCPhBTwS8oTO/5kL+Xge7xOwAAAAASUVORK5CYII=`,"./images/tier-a/png/basn3p01.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgAQMAAABJtOi3AAAABGdBTUEAAYagMeiWXwAAAAZQTFRF7v8iImb/bBrSJgAAABVJREFUeJxj4AcCBjTiAxCgEwOkDgC7Hz/Bk4JmWQAAAABJRU5ErkJggg==`,"./images/tier-a/png/basn3p02.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgAgMAAAAOFJJnAAAABGdBTUEAAYagMeiWXwAAAANzQklUAQEBfC53ggAAAAxQTFRFAP8A/wAA//8AAAD/ZT8rugAAACJJREFUeJxj+B+6igGEGfAw8MnBGKugLHwMqNL/+BiDzD0AvUl/geqJjhsAAAAASUVORK5CYII=`,"./images/tier-a/png/basn3p04.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgBAMAAACBVGfHAAAABGdBTUEAAYagMeiWXwAAAANzQklUBAQEd/i1owAAAC1QTFRFIgD/AP//iAD/Iv8AAJn//2YA3QD/d/8A/wAAAP+Z3f8A/wC7/7sAAET/AP9E0rBJvQAAAEdJREFUeJxj6OgIDT1zZtWq8nJj43fvZs5kIEMAlSsoSI4AKtfFhRwBVO7du+QIoHEZyBFA5SopkSOAyk1LI0cAlbt7NxkCAODE6tEPggV9AAAAAElFTkSuQmCC`,"./images/tier-a/png/basn4a08.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAQAAADZc7J/AAAABGdBTUEAAYagMeiWXwAAADVJREFUeJxj/M/AwAGFnGg0MSKcLN8ZKAMsP4a+AaNhMBoGVDFgNBBHw4AqBowG4mgYUMMAAN8qIH3E64XIAAAAAElFTkSuQmCC`,"./images/tier-a/png/basn6a08.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAABGdBTUEAAYagMeiWXwAAAG9JREFUeJzt1jEKgDAMRuEnZGhPofc/VQSPIcTdxUV4HVLoUCj8H00o2YoBMF57fpz/ujODHXUFRwPKBqj5DVigB041HiJ9gFyCVOMbsEIPXNwuAHkgiJL/4qABNqB7QAeUPBAE2QAZUDZAfwEb8ABSIBqcFg+4TAAAAABJRU5ErkJggg==`,"./images/tier-a/svg/shapes_and_text.svg":wl,"./images/tier-a/web/animated-avif.avif":Tl,"./images/tier-a/web/apng.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGQAAAAyCAMAAACd646MAAAABlBMVEUA/wD/AADRm0quAAAACGFjVEwAAAACAAAAAYSKo+YAAAAaZmNUTAAAAAAAAABkAAAAMgAAAAAAAAAAAAsD6AAAIMBffwAAACxJREFUWIXtzTEBAAAMAiDtX9oMe3ZBAdIHkUgkEolEIpFIJBKJRCKRSCQ3A8NiE4mJlBuzAAAAGmZjVEwAAAABAAAAZAAAADIAAAAAAAAAAAALA+gAALuztasAAAAgZmRBVAAAAAJYhe3BMQEAAADCoPVPbQ0PoAAAAACAPwMTugAB1UHFNwAAAABJRU5ErkJggg==`,"./images/tier-a/web/green.avif":`data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAAD5bWV0YQAAAAAAAAAvaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAFBpY3R1cmVIYW5kbGVyAAAAAA5waXRtAAAAAAABAAAAHmlsb2MAAAAARAAAAQABAAAAAQAAASEAAAAfAAAAKGlpbmYAAAAAAAEAAAAaaW5mZQIAAAAAAQAAYXYwMUNvbG9yAAAAAGppcHJwAAAAS2lwY28AAAAUaXNwZQAAAAAAAAACAAAAAgAAABBwaXhpAAAAAAMICAgAAAAMYXYxQ4EADAAAAAATY29scm5jbHgAAgACAAIAAAAAF2lwbWEAAAAAAAAAAQABBAECgwQAAAAnbWRhdAoJAAAAAAZ//MAgMhIQAMAAAAKAAAIDUu3nF/L+deA=`,"./images/tier-a/web/green.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGQAAAAyAQMAAACQ++z9AAAAA1BMVEUA/wA0XsCoAAAAD0lEQVQoFWNgGAWjYGgCAAK8AAEb3eOQAAAAAElFTkSuQmCC`,"./images/tier-a/web/transparent.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGQAAAAyAQMAAACQ++z9AAAAA1BMVEUAAACnej3aAAAAAXRSTlMAQObYZgAAAA9JREFUKM9jYBgFo2BoAgACvAABbZIddAAAAABJRU5ErkJggg==`,"./images/tier-a/web/webp-animated.webp":`data:image/webp;base64,UklGRkwBAABXRUJQVlA4WAoAAAASAAAACgAAHAAAQU5JTQYAAAAAAP//AABBTk1GWgAAAAAAAAAAAAoAABwAAOgDAABWUDhMQgAAAC8KAAcAFyAWTOb/hJzGOI7j/AeOBkWxrVRXO1CCFETw24corsn5ViaI6L+AoMgBO9CcLF51lQXOjyUjLuM2FRcMDUFOTUZaAAAAAQAABQAABgAAEAAA9AEAAFZQOExCAAAALwYABAAXIBBIUl5kfoFAkvIiMwsEkpgHmXn+A38VKIpsp0mj3jGBmu4vxwwyiYmI/k8AgJLV151VJfgHnnCbO2EgQU5NRlwAAAABAAABAAAGAAAPAADoAwAAVlA4TEQAAAAvBsADABcgEEhiHmR+gUCS8iIzCwSSmAeZef4DfxUoahvJud7+Q2LQXOW3z9XCPBQR/U8JOoxGow4J7k9/88PDw83TAw==`,"./images/tier-a/webp/alpha_filter_0_method_0.webp":El,"./images/tier-a/webp/lossless1.webp":eu,"./images/tier-a/webp/test.webp":tu,"./images/tier-b/avif/colors-animated-8bpc.avif":`data:image/avif;base64,AAAALGZ0eXBhdmlzAAAAAGF2aWZhdmlzbXNmMWlzbzhtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAAD/wAAACcAAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAJYAAACWAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQAMAAAAABNjb2xybmNseAABAA0ABoAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAAtltb292AAAAeG12aGQBAAAAAAAAAOEeaPkAAAAA4R5o+QAAAB4AAAAAAAAABQABAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAACWXRyYWsAAABodGtoZAEAAAEAAAAA4R5o+QAAAADhHmj5AAAAAQAAAAAAAAAAAAAABQAAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAEAAAAAAlgAAAJYAAAAAACxlZHRzAAAAJGVsc3QBAAAAAAAAAQAAAAAAAAAFAAAAAAAAAAAAAQAAAAABvW1kaWEAAAAsbWRoZAEAAAAAAAAA4R5o+QAAAADhHmj5AAAAHgAAAAAAAAAFVcQAAAAAAChoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAbGliYXZpZgAAAAFhbWluZgAAABR2bWhkAAAAAQAAAAAAAAAAAAAAJGRpbmYAAAAcZHJlZgAAAAAAAAABAAAADHVybCAAAAABAAABIXN0YmwAAACVc3RzZAAAAAAAAAABAAAAhWF2MDEAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAlgCWAEgAAABIAAAAAAAAAAEKQU9NIENvZGluZwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAY//8AAAAMYXYxQ4EADAAAAAATY29scm5jbHgAAQANAAaAAAAAEGNjc3QAAAAAfAAAAAAAABhzdHRzAAAAAAAAAAEAAAAFAAAAAQAAABxzdHNjAAAAAAAAAAEAAAABAAAABQAAAAEAAAAoc3RzegAAAAAAAAAAAAAABQAAACcAAABxAAAABQAAAB4AAAAZAAAAFHN0Y28AAAAAAAAAAQAAA/8AAAAUc3RzcwAAAAAAAAABAAAAAQAAANxtZGF0EgAKDgAAAAO8rKm18iAhoNCAMhMQAIOAAACAAAAA68WmLgwN0VFAEgAyIygE4EAAACNDMAAAQAAEAAAI5GaQkUd/bswFI5vBHMZ0y37gMiMoAuCAAACjRMAAAEgABAAAJmbJSe35/O0RIFSFz19JmBBbIDIjMAPCAACBRoyAAACQAAgAHzrN8rMpo3C2RLHZWpMfPFZgFMQSABoBqBIAMhowBkQJgAFGjIAAAJAACAAzocBgRoYgfc/0/BIAMhUwCAARMAFGjIAAAJAACACzLt4uzyA=`,"./images/tier-b/avif/repetition3.avif":nu,"./images/tier-b/corrupt/Bad_height.bmp":`data:image/bmp;base64,Qk2AAAAAAAAAAE4AAAAoAAAABgAAAP///38BAAgAAAAAADIAAAASCwAAEgsAAAYAAAAGAAAAAAAAAP///wD/AAAAAP8AAAAA/wD///8AAgICAgICAAACAgICAgIFAAMDAwMDAwUAAwMDAwMDBQAEBAQEBAQFAAQEBAQEBAUAAAA=`,"./images/tier-b/corrupt/Bad_shortfile.bmp":`data:image/bmp;base64,Qk0+BAAAAAAAAD4AAAAoAAAAfwAAAEAAAAABAAEAAAAAAAAEAAATCwAAEwsAAAIAAAAAAAAAAAAAAP///wAAAAFXAAAAAAAAAX8AAAAAAAKqqgAAAioAAqqrIiIiIgAABF8AAAAAAAAFXwAAAAAAiKqqAAiIigCIqq6IiIiIAAABVwAAAAAAAAF/AAAAAAACqqoAACKqACKqqyIioqIAAARdAAAAAAAABN8AAAAAAIiqqoCAiKoAiKqqiIiIiAAAAVcAAAAAAAABfwAAAAAAAqqqAAACqgACqqsiIiIiAAAEXwAAAAAAAAVfAAAAAACIqqoACIiKAIiqroiIiIgAAAFXAAAAAAAAAX8AAAAAACKq`,"./images/tier-b/corrupt/Bad_smile-incorrect-image-length.ico":`data:image/x-icon;base64,AAABAAEAICAQAAAAAAB0AQAAFgAAACgAAAAgAAAAQAAAAAEABAAAAAAAhgIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAACAAAAAgIAAgAAAAIAAgACAgAAAgICAAMDAwAAAAP8AAP8AAAD//wD/AAAA/wD/AP//AAD///8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAALu7u7sAAAAAAAAAAAAAC7u7u7u7u7AAAAAAAAAAALu7u7u7u7u7AAAAAAAAALu7u7u7u7u7u7sAAAAAAAu7u7u7u7u7u7u7sAAAAAC7u7u7sAAAALu7u7sAAAAAu7u7sAu7u7sAu7u7AAAAC7u7uwC7u7u7sAu7u7AAALu7u7ALu7u7u7sAu7u7AAC7u7uwu7u7u7u7sLu7uwAAu7u7C7u7u7u7u7sLu7sAC7u7uwu7u7u7u7u7C7u7sAu7u7sLu7u7u7u7uwu7u7ALu7u7u7u7u7u7u7u7u7uwC7u7u7u7u7u7u7u7u7u7sAu7u7u7u7u7u7u7u7u7u7ALu7u7u7ALu7uwC7u7u7uwC7u7u7sAALu7AAC7u7u7sAu7u7u7AAC7uwAAu7u7u7AAu7u7uwAAu7sAALu7u7sAALu7u7sAALu7AAC7u7u7AAC7u7u7AAC7uwAAu7u7uwAAC7u7u7ALu7uwC7u7u7AAAAC7u7u7u7u7u7u7u7sAAAAAu7u7u7u7u7u7u7u7AAAAAAu7u7u7u7u7u7u7sAAAAAAAu7u7u7u7u7u7uwAAAAAAAAC7u7u7u7u7uwAAAAAAAAAAC7u7u7u7u7AAAAAAAAAAAAAAu7u7uwAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/8A///4AB//4AAH/8AAA/+AAAH/AAAA/gAAAHwAAAA8AAAAOAAAABgAAAAYAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAAGAAAABgAAAAcAAAAPAAAAD4AAAB/AAAA/4AAAf/AAAP/4AAH//gAH///AP/ygAAAAQAA==`,"./images/tier-b/corrupt/Bad_width.bmp":`data:image/bmp;base64,Qk2AAAAAAAAAAE4AAAAoAAAA////fwYAAAABAAgAAAAAADIAAAASCwAAEgsAAAYAAAAGAAAAAAAAAP///wD/AAAAAP8AAAAA/wD///8AAgICAgICAAACAgICAgIFAAMDAwMDAwUAAwMDAwMDBQAEBAQEBAQFAAQEBAQEBAUAAAA=`,"./images/tier-b/corrupt/hpredict_cmyk.tiff":`data:image/tiff;base64,SUkqABAJAACAACBP+BQWDQeEQmFQuGQ2HQ+IRGJROEwSBgEIBCDRqFRyEx6ESCDyCRQYHwuSwWUwKSSiXR2XwkAgAAv94QWLBB/xgATcABGTwUEQah0KTUSkQUD0mBUGBUWn0wAU4AVCqwal0aC1SrV2j1qo0qpSp3zMAu+fACLCCdxp3wIIgB4ywFQYFwa6wW7wW8wK+gC9367XjCXrCwLAgC/4m/4vD4DH46CgWEPgHz57BGygAJt+02u2gB73AAPOWAB7XAGYOC6vDa2Da6BVnT2LYbfEbHWWHa7PdbjIcDE1aBPsFW8APQGz5/gnN53PwIYaHkXHUgCNaOf8mWbIAA3fwLwcDxwLveUAd4ExuDeuC+jvefw9/5+j3QZ8AyfPfnQJ7gUnx5s0mYUGe6IAOmnjtLifDTwa7Z6tOei4Ko9ELPY8iDQulT6w1Dytw+8UQvog57AY5B6gW/YEOQfQEJ8frnQJAycIEIDQuuuMJuwAB8tI66NRyuSWJAqkixHI8OPfDCmyZEjeqnJz0IEeTLoEezjoEekAIEfADuQeL9OK46ZiCX8Dxunh/R+059NI7TstJHaNJ8CK4oKCSDTugU8xAgs9gBPrSTwr9Bz5PSDUFKKDnkCEwTEAB6v65IEp8fIDORLafAOATNzNA4oRw0kHo0flRtPBbUNOeTSOQCAKoMCaDApWNaoLWCC1lW9E1sgVcIFXVgIQd4Ip8eAHOQecuUpTMXoEfQCOQe9nAAfEyAALxX1A0J+tJU0eW67dSWq0kfR5Ha41ZHh1rgC6DXcgoMINeSC3ggQLXegwM3zeqDXwg51gq5B3gdY0ToEeoDwDFktWofYBuQfYCU3iCZ2zA4wNDCLtzXHk3Y40591PHkhTmADqgAdKWA4g2WIKD2W5iguXIFmGZoMDaEHQC6fHWzSBHdSB4Sy0tqHuArkH4ASfHrTGEaWgYFs2QJPwOODQ3QAGPo0iy462AGRO3cyNbC61VtIdzTnIuASIMEqDbagoTbhtyDBGhBxA45Bzgknx1WQgWh6ZpEqYVK/COSAy0rOgR58UgR3xOmZVkfqzQ2+uNv1LQ0ebKAHNa00mv1TdSNHY0huJYGaDdWgoadYgwZIQa4SJ8cQKORv6fHbSZ48fSOnNRifDuQgifHxaKBHz4YAAJaPJ8rGoAD/jTSY6jWO0BzeQR5zHPtP71xtM7Z1NOZq4Cqg30oL9aDGCGbkG0CyfHMBrkHZah7eTSPmHr/bSmmP7JmT4fanSCtQAAOdqRMxwCAQO9Qni4S4kzR410AC4SQQTNO9ktUGzSQYbAuU07KBVksIsQYQIVSfDWZ+AAdbhgADycQPUAZPmlHIH6AF48Bnmk2IETM5A+IakCH84wxUPgAACYqACBqBxHuXW8lAuIAopAAevEk0kFCNQULiAM05lDtlZI0RwuL6ydE0IKIEAEKgADWJ+W9djhlWOEQjENU0Bluw6XJAYAhaibwULeg2Iaa3GF1h9FRio4AAQOelE8nkfTtk5jRJE08XjtxUR5JAuMkCNSWLiUUjR4y4r/I07I7YAIUyLlU9MgUJQADBAA/AAA2gAPzAAOY75b3TrONS8lCLw5flvjuTeYMkybsih5Ekm45zAFlkVIwgZAhPxQO3FqLE1ZKmkk4800kYjFGkPGRpWh227o8le60AAlnVhWAAKogQaiBPnB/PEgQ1wAO1AAOIADuAAPlYKAAdoAD+lzcehFp0vSbmpcIRYm6DXko+eHH158JXozRABNMnkngARga4aSjk3IwxfNIe4jQDjSJ9I0zmU7tCCjEbeQIU7bQggAF+QILJAnUg8IENsAAKacECn03qBKgSbz+LeTdLiEXCKscNQot6E3fk0LeaZx5b3JUUQOK80LnpvRgg0jyrwAJvF5Lia6MZpJSVAZoNdmgyGbAAFmyx1b5wABNIE2sHFQKe13AAzZtYAB0AAZ5C6N4AG0piqRVMqpNzRuEmGpEADTkItQIJAuNTVXpC/NCx+KZp5MFxm8VmT5py9lxpMjxXSd2dkFHCvYbS9AADKtgLxdwKAADYIEEQgTKgbECsC3OwAAAP27AAvRlVhGBMnABP8m7B0IuGNMwxCazmRMQhC8MpbFQvAAW1Zk0Nn6NzZpCjwopcS80lNIUEjjASCjoWCOCcYABurBGmsEYSsG2upAAD4gS7AWkCoDOWgIICBOnXpQFXC7LlLFJ7cuxSXEJn9umTdNzyTRrOQamS7d3aLDPs3N2kR25QFXO3OFEid1iEFHWoIc6exxKCG8U4a6exlJ5BCAAb5Are2Gr3coERAi5s2bSvu5SuG04oSodgt5c0xIRwlQIm6PmnITS4UtToAaZpnelh4nl4Lz3hO3SSgU4DaqNIKO0pw6yPDnKcOc8o3iPDXKcM0jS+5mSxcDj0ueP8G5ENNkQuauCbq6LnacnyrErGpSzlShtYslnpmOYosuWUDjfNDFzMBGrRTfR4e5O6VSCjxPKO88o7TyjlI8OY2Q4jyjdPKNU8AHQADjIECtxoAJymmZsaYDSWgAUq0HrdO5pigmmtOXNVVzjAWMKqW9NyzluoytsjSi2lieaerEae8uJCOImIKPI8o8DZDuPKOw2Q6dT6rPKNw2Q4T1swn1cI/099fa71/r5eBppxoTT6aYjiE7TmmLyjtBqYjRn9NGlw0yA9poHHfpc0mX6wrVNkPMwKYSCjwMC0Egu5tQm0G6R4dptBvGyGwatfD5QAW2O5nxCaukfTlJuUFH2+1A6+I4hEoKEzxoRKKjtkWizvk3IIjJWRnnpcPJ5tvEbYC+j0MCsrb/Fy+jvL6O0wI6y+joMCOUvo4S+jbLurR04AKXoRuGqqlRqV6IRVwalXSEU7mpKCam06ETxmpNdUpK6XSp0JjeAHo6Bx/mhT+l0py0yC+KSuVAdJTh6FQHkVAeJtBylQHNmkqA6CoeXr7PkgVKkGr0QarhBuvUh+iUWj60/Be/LwLmXlBp7vZ9+KLsglhZYgeE8NOawxK81EKHOSscZK+QkFGsSsZZVCBYEkUQgGuQCEAqzzzIhGssGkHyIWlXf2VefewaAEmcSIOkU/N+f9H6f1frIUQEBUAAAEDAAEAAAAgAAAAAQEDAAEAAAAgAAAAAgEDAAUAAAAiCgAAAwEDAAEAAAAFAAAABgEDAAEAAAAFAAAACgEDAAEAAAABAAAAEQEEAAEAAAAIAAAAEgEDAAEAAAABAAAAFQEDAAEAAAAFAAAAFgEDAAEAAAAgAAAAFwEEAAEAAAAICQAAGgEFAAEAAAASCgAAGwEFAAEAAAAaCgAAHAEDAAEAAAABAAAAKAEDAAEAAAACAAAAKQEDAAIAAAAAAAEAPQEDAAEAAAACAAAAPgEFAAIAAABcCgAAPwEFAAYAAAAsCgAATAEDAAEAAAABAAAAUgEDAAEAAAACAAAAAAAAAEgAAAABAAAASAAAAAEAAAAIAAgACAAIAAgAhetRAAAAgADD9agAAAAAAs3MTAAAAAABzcxMAAAAgADNzEwAAAAAAo/C9QAAAAAQNxqgAAAAAAIrhwoAAAAgAA==`,"./images/tier-b/exif/Landscape_1.jpg":ru,"./images/tier-b/exif/Landscape_2.jpg":iu,"./images/tier-b/exif/Landscape_3.jpg":au,"./images/tier-b/exif/Landscape_4.jpg":ou,"./images/tier-b/exif/Landscape_5.jpg":su,"./images/tier-b/exif/Landscape_6.jpg":cu,"./images/tier-b/exif/Landscape_7.jpg":lu,"./images/tier-b/exif/Landscape_8.jpg":uu,"./images/tier-b/orient-sharp/Landscape_1.jpg":du,"./images/tier-b/orient-sharp/Landscape_2.jpg":fu,"./images/tier-b/orient-sharp/Landscape_3.jpg":pu,"./images/tier-b/orient-sharp/Landscape_4.jpg":mu,"./images/tier-b/orient-sharp/Landscape_5.jpg":hu,"./images/tier-b/orient-sharp/Landscape_6.jpg":gu,"./images/tier-b/orient-sharp/Landscape_7.jpg":_u,"./images/tier-b/orient-sharp/Landscape_8.jpg":vu,"./images/tier-b/png-formats/001.opaque.monob.png":yu,"./images/tier-b/png-formats/004.opaque.gray16be.png":bu,"./images/tier-b/png-formats/006.opaque.pal8.png":xu,"./images/tier-b/png-formats/007.opaque.rgb24.png":Su,"./images/tier-b/png-formats/008.opaque.rgba.png":Cu,"./images/tier-b/png-formats/010.opaque.rgba64be.png":wu,"./images/tier-b/png-formats/011.transparent.ya8.png":Tu,"./images/tier-b/png-formats/013.transparent.rgba.png":Eu,"./images/tier-b/png-formats/015.colorkey.ya8.png":ed,"./images/tier-b/png-formats/018.colorkey.rgba.png":td,"./images/tier-b/png-formats/019.colorkey.rgba64be.png":nd,"./images/tier-b/rotations/img-001.avif":rd,"./images/tier-b/rotations/img-001.jpg":id,"./images/tier-b/rotations/img-001.png":ad,"./images/tier-b/rotations/img-001.webp":od,"./images/tier-b/stress/AR-ar-test.png":`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAMAAABrrFhUAAABbmlDQ1BpY2MAACiRdZG7S0JxFMc/amGU4ZBQhIODPQaFKIjGssFFQswgq0Wvr8DH5V4lpDVoaRAaopZeQ/9BrUFrQRAUQURra68l5HauCkroufzu+fD9ne/h3HPBGsopeb1nHvKFkhYJBjyrsTWP/R0Lw7iYwB1XdHUhHA7RNX4epVriwW/26l7XMQaSKV0BS5/wrKJqJWGZhtBWSTV5T9ilZONJ4RNhnyYDCt+aeqLBbyZnGvxlshaNLILV7OnJtHGijZWslheeFPbmc2WlOY/5JY5UYWVZ8qgcNzoRggTwkKDMJjlK+CUXZGedfVN13xJF8SjyVqmgiSNDVrw+UcvSNSU5LXpKnhwVc+//96mnZ6Yb3R0B6H01jM8xsO9DrWoYv6eGUTsD2wtcF1r+ouxp7lv0akvzHoNzBy5vWlriAK52YeRZjWvxumSTY02n4eMCBmMwdA/9641dNe85f4LotvyiOzg8gnGpd278ASieaBwZywVTAAAACXBIWXOiFS48AAAAAQHhTTfXAAABvFBMVEUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwwcT5+fn4+Pj4+Pj29vb39/f19fX29vb09PT19fUAZzYAZjYAZjYAZjYAaDcQXzQAAAAEk1IIjlE+dUqgKCjU8ObY7eXY7uUAAAAAikgAi0oAjEoAjUsAjkoAjksAj0sAj0wAkEsAkEwAkk0NAgIOAgIOhkkOh0kOi0sPAgIPAwMQAgIQhUgVg0gqd0QzcEE0ckM1cUM1ckI1ckM2cUOePzSfGB6fPzSfQzagGB6gGR6hPjPIKCzKKS3KKi7LKS3LKi7MKC3MKS3OJy3ZHCXZHCbaIivcHijcMTncMjrdMTrdMjrdMjvdMzvdNT7eHyneMjvgHyriIy3jHSrjHirjISzjIy3kHSrkIy3nwsH2ycv2ycz2ysz2ys32y832y87///98S6+5AAAAS3RSTlMAAQIDBAUGBwoLDQ4QExQWGBocHh8iIyUoKSstLzEzNDc5Oj0+QEJERkhJTE5PUlNVV1np6err7Ozt7e7u+vv8/f39/v7+/v7+/v78RFrSAAAHG0lEQVR42u2dQW/bVhCEd5a0K4dxIiUp0IOTCPol7bk/sr+ph6KHooeiQFsgNiXbaYIi5k4PpGQ7sSiJImOuuJ8vSWAS2uHsvMdHhU8kCIIgCIIgCIIgCIIgCIIgCIIgCIIgCIIgCIIgCIIgCIIgCIIgCILggEAHv9kX2F5Z8KgAtxIB21WP6sdT+eXPJg2wRfkQAAJ4MgFFSCEprJcAG+uHKEoB4MoBLAWgVUZoJgAEUACqlRUcNYBQzEga6xTApvpVgQR3ewD9d/9tB7AgzWoUSDfUn0BVAWipgB8BSCGNhJmgINhAAAgSRaKAKlC6wEMQshSApJoREMp6BdJ6/wMpVKEKhUolgYcEIMVoBGiCG6itU6DWAVBNoEtWHuhxG/BWANLMABOxRNaPBGldPGpZfaJJpYDK7VCInlYvIqQYaWZmBcp/0EIetkBdCyigUE00rTQopwLouQNYTgLMrLACNyJCNag1aYEEgGr6/dzv3d7PNySQcN0l07opEABVTfT01K8AK+uuye+aDAAUUFVNpnJ84VWAhEoalHg4A7R2EKgkWEyziVsHqFaF7NgCZdaVPSCL2dhrF1QdsDa405q74PIWUFVF8reFXPt1QHlD/+BAqDURgHIyqCoi+Wxy6lQAKGT93fyGewFAABURyZ0moVaXf+dhUMq7P6yUc5qEy7u4dRLoprUSQKsjfSbhKv/RZD3g/gTCZRLec/FuDriVYfmnfDaZ+GuBDRmxRQ/d/iWfnr50GAL7CPDZwYszj0mIxgLgi0dC770lITb0QbrrCf3OCRuH4OcKOEzCVgWQfOYvCfcR4MspVO4pCTetY2uTk76fnj49FAekjY5azORoPpgMgO8kRBcOEMnf3OjFQBywRoGzbDJoAQ4lCdPmhx5GEuoex+Z+14pbcYBI/rY4vhiwAw4iCfcTQN5Pe//ckJ0KIIvZq8lwM6DMAbm5HrIA3pNQ9z9FPs1Oh+wAkcVU/K6SaRsnWXh9ctqWAJLPXp0OuAVcJ6G2dJ7c67do2hJAFlOf3yVrTQCvSZi2d6p89sfRX0MWQPKz30j2oqzl/xjjVxVALn/4c/Gp0F5d4d+/pgByecb5fzbYFhCRq6nIBxuwADI/M18KtN6w17PJWIcsgMxfn2Q6ZAHk6u34iQ42A9wlYRcCuErCbrzqKAk7+ph+krCrT+kmCdOuTuwlCTsTQOav+5GEeJwWEJErF0nY5Sd0kYSdfkAPSZh2enYHSditAL1JwkdqARG5evPtBEMWQGzU79cPddwCki2uFzZgAbL88vJmwCGYXV7NPw14GMzO/817Xn+nAmTn73tff5ejQLb42P/6O3RAll/O+19/dw5wkH+dOsBD/nXpgOz844WL+jsSILv8+K4v9fMRWiA7v577uP7dOCDLP7ipvwsHZBdXfurvQIDs/KOj+ttvgT7l32M4wFP+deEAV/nXgQNO3l3nNzJcAXD5q3l7CX+bAtjTF78k3rYhaFEAO3mOH3tX4E9fLQTtm7G/XThadABPniUO62/NARw9O5IBC2BHTutvqQXs5AV81t+OA2w09lp/Kw7gyfPEa/1tOICjZ6kMWIC+5x86bgHH+deKA+xo7Lr+fR3gOv9acIDv/NtfAL/zv3ZawEaTRAYsgB29UBmwAByND6D+5gJwNE4OoP7GIWhHzw6i/m0cQN/518nj8cPIv+YC2PH4UOrfQoAvN6qzE0f5xw090OBK2uhA8q9hC9joJQ6n/t0dYEcvDqn+DQ7gF/t32/HEV/7xto5GLfDZq2hc5d+DFezcAvfEc5l/9a82Snc5gcf84z5vlWXFsv70ORxe/3s17OIArk6wyj+H6z+rz7/zvsNcbl9O83b/c2/YLq//2h3otX4WeWsfr+tfyxJ23ny9Ooo0M8/zPzOrCuFOu86W2zeLkTQTsXTidP5nRtKEXDMfqM0AodDMCrFjt+u/hZlVpeyaARSjGc3M0onb9X+zsooGowBpShoKPHG8/lEUZROsmwqs72wg0VQ1SZLkO4UoE0oi27yl8rGBiBSCAibk30VRFGY3VjysQFo7ghSgQeSfJFFd7WEuvf4yKJdDn5mZldWTBXceBkVooAlMREhVhVZ7Mff+9o9C0mhmhRVlBtB2zwCICWClFxTqpP5bBcoAL1PQ1vVuWn8iW8UhdLkFb/8dUM17jNUwVhgbtQCq+pWEqd25/uh1BNzpAhqNy6nA7g4oFVABAXNy/e95YBWG6+8FsGFAgUKhutrA3MeEeKmA0IzGmvo3FQQBFICu/O/EAVUXVHOgmsnLpnogEKhotYe3r3UQiomx/uHQ5pIgS/97McBdC3DTs7EtCqrq9jEHuH8vWymxpwCr3/K1IlC7ErirAP7K36r4IAiCIAiCIAiCIAiCIAiCIAiCIAiCIAiCIAiCIAiCIAiCIAiCIDhA/gdfFy88GdI7+gAAAABJRU5ErkJggg==`,"./images/tier-b/stress/JP-konnichiwa.png":sd,"./images/tier-b/stress/SC-test.png":cd,"./images/tier-b/stress/large.png":ld,"./images/tier-b/stress/moss.jpg":ud,"./images/tier-b/stress/pngtest_16bit.png":dd,"./images/tier-b/stress/unpremult.png":fd,"./images/tier-c/dng/574-purple-cast.dng":pd,"./images/tier-c/pixls/RAW_OLYMPUS_C5050Z.ORF":md,"./images/tier-c/pixls/RX700064.ARW":hd,"./images/tier-c/raw/DSC_0073.NEF":gd});function Cd(e,t){let n=t.replace(/\\/g,`/`),r=Sd[`./images/${e}/${n}`];if(!r)throw Error(`Missing fixture asset URL for ${e}/${n}`);return r}function wd(e){return{kind:`directory`,name:e,getDirectoryHandle:()=>Promise.reject(Error(`Not implemented`)),getFileHandle:()=>Promise.reject(Error(`Not implemented`)),removeEntry:()=>Promise.reject(Error(`Not implemented`)),resolve:()=>Promise.reject(Error(`Not implemented`)),keys:async function*(){},values:async function*(){},entries:async function*(){},isSameEntry:()=>Promise.resolve(!1)}}function Td(e,t){let n=bd(t),r=yd(n),i=Cd(e,t);return{kind:`file`,name:n,getFile:async()=>{let e=await(await fetch(i)).blob();return new File([await e.arrayBuffer()],n,{type:r,lastModified:17e11})},isSameEntry:()=>Promise.resolve(!1)}}function Ed(e,t){let n=bd(e.dest);return{id:`fixture-${e.sha256.slice(0,12)}`,name:n,path:t,relativePath:t?`${t}/${n}`:n,fileInfo:{name:n,size:e.size,type:yd(n),lastModified:17e11},fileHandle:Td(e.tier,e.dest)}}function ef(e,t,n){if(!n)return e;let r=t.get(n);if(r)return r;let i=n.split(`/`),a=``,o=e;for(let e of i){a=a?`${a}/${e}`:e;let n=t.get(a);if(n){o=n;continue}let r={name:e,path:a,handle:wd(e),images:[],children:[],imageCount:0};o.children.push(r),t.set(a,r),o=r}return o}function tf(e,t=``){let n=t.replace(/\\/g,`/`).replace(/\/$/,``),r=n?bd(n):`Fixtures`,i={name:r,path:``,handle:wd(r),images:[],children:[],imageCount:0},a=new Map([[``,i]]);for(let t of vd(e)){let e=t.dest.replace(/\\/g,`/`);if(n&&e!==n&&!e.startsWith(`${n}/`))continue;let r=xd(n?e.slice(n.length).replace(/^\//,``):e),o=r===`.`?``:r;ef(i,a,o).images.push(Ed(t,o));let s=o;for(;;){let e=a.get(s);if(!e)break;e.imageCount+=1;let t=s.lastIndexOf(`/`);if(t===-1)break;s=s.slice(0,t)}}return i}var nf=`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
`,rf=e=>e instanceof HTMLElement?e.isContentEditable?!0:e.closest(`button, [data-ui], a, input, textarea, select, [role="button"]`)!==null:!1,af=e=>({"on:keydown":t=>{t.target===t.currentTarget&&(t.key===`Enter`||t.key===` `)&&(t.preventDefault(),t.stopPropagation(),e())}}),of=(e,t)=>({role:`button`,tabindex:0,"aria-label":typeof e==`function`?e:()=>e,...af(t)}),sf=(e,t)=>({tabindex:0,"aria-label":e,...af(t)}),cf=(e,{stopPropagation:t=!0}={})=>({"on:mousedown":n=>{n.button===0&&(t&&n.stopPropagation(),e())},"on:click":e=>{e.preventDefault(),t&&e.stopPropagation()},"on:keydown":n=>{n.repeat||n.key!==`Enter`&&n.key!==` `||(n.preventDefault(),t&&n.stopPropagation(),e())}}),lf=(e,{mode:t=`click`,disabled:n,stopPropagation:r=!1,onBefore:i}={})=>{let a=()=>{n?.()||(i?.(),e())};if(t===`press`){let e=cf(a,{stopPropagation:r}),t=!1;return{"on:mousedown":r=>{n?.()||r.button===0&&(t=!0,e[`on:mousedown`](r))},"on:click":i=>{n?.()?(i.preventDefault(),r&&i.stopPropagation()):t?(t=!1,e[`on:click`](i)):(r&&i.stopPropagation(),a())},"on:keydown":t=>{n?.()||e[`on:keydown`](t)}}}return{"on:click":t=>{n?.()||(r&&t.stopPropagation(),i?.(),e())}}},uf=[`--shadow-clearance`,`--blueprint-viewer-surface`,`--glass-rim`,`--glass-rim-strong`,`--glass-specular`,`--glass-lens-shadow`],df=[`action`,`quiet`,`choice`,`switch`],ff=[`app`,`viewer`],pf=(e,t)=>{let n=`--ui-${e}-${t}`;return`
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
`,bf=`gallery-control-recipe`,xf=()=>{if(typeof document>`u`)return;let e=document.getElementById(bf),t=yf();if(e instanceof HTMLStyleElement){e.textContent=t;return}let n=document.createElement(`style`);n.id=bf,n.textContent=t,document.head.append(n)};xf();var Sf=e=>typeof e==`function`?e():e===!0,Cf=({label:e,onClick:t,appearance:n=`action`,surface:r=`app`,size:i=`md`,disabled:a,selected:o,selection:s,title:c,expanded:l,bracket:u,describedBy:d,slot:f,activation:p=`click`,stopPropagation:m=!1,onBefore:h,type:g=`button`,css:_,ref:v,children:y})=>{let b=lf(t,{mode:p,disabled:()=>Sf(a),stopPropagation:m,onBefore:h}),x=o===void 0?void 0:()=>Sf(o),S=s??(o===void 0?void 0:`pressed`);return G(`button`,{type:g,"data-ui":`button`,"data-ui-role":n,"data-ui-surface":r,"data-ui-size":i,"data-terminal-bracket":u?`true`:void 0,"data-ui-slot":f,"attr:aria-describedby":d,"attr:data-ui-selected":x,role:S===`checked`?`checkbox`:void 0,"aria-pressed":S===`pressed`?x:void 0,"aria-checked":S===`checked`?x:void 0,"attr:aria-current":S===`current`?()=>x?.()?`true`:void 0:void 0,"aria-label":e,title:c??(i===`icon`?e:void 0),"aria-expanded":l===void 0?void 0:()=>Sf(l),"prop:disabled":()=>Sf(a),css:_f(r,n,i,_),ref:v,...b},y??e)},wf=({size:e=`sm`,selection:t=`pressed`,...n})=>G(Cf,{appearance:`choice`,size:e,selection:t,...n}),K=({appearance:e=`quiet`,size:t=`icon`,children:n,...r})=>G(Cf,{appearance:e,size:t,...r},n),Tf=({label:e,checked:t,onToggle:n,disabled:r,surface:i=`app`})=>{let a=()=>Sf(t),o=lf(n,{mode:`click`,disabled:()=>Sf(r)});return G(`label`,{css:`
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 0;
        cursor: pointer;
        font-size: 13px;
        color: var(--text-primary);
      `},G(`span`,null,e),G(`button`,{type:`button`,"data-ui":`switch`,"data-ui-surface":i,role:`switch`,"aria-label":e,"aria-checked":a,"attr:data-ui-selected":a,"prop:disabled":()=>Sf(r),...o}))},Ef=`linear-gradient(var(--crop-mark, var(--border-strong)) 0 0)`,ep=[`0 0`,`0 100%`,`100% 0`,`100% 100%`].flatMap(e=>[`${Ef} ${e} / var(--crop-length, 10px) 1px no-repeat,`,`${Ef} ${e} / 1px var(--crop-length, 10px) no-repeat,`]).join(` `),tp=`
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
      font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -1px;
      gap: 12px;
      margin-right: 12px;
    }
    #gallery-brand > span:first-child {
      width: 28px; height: 28px;
      background: transparent;
      color: var(--text-primary);
      border: 1px solid var(--border-strong);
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
      gap: 0;
    }
    #gallery-workspace { min-height: 0; }
    #gallery-pathbar {
      min-height: 50px; padding: 9px 26px;
      background: var(--toolbar-bg);
      border-bottom: 1px solid var(--border);
    }
    #gallery-pathbar button { font-family: inherit; font-size: 11px; letter-spacing: .02em; }
    #gallery-folder-sidebar {
      padding: 18px 16px;
      background: var(--panel-bg);
      box-shadow: none;
      border-right: 1px solid var(--border-strong);
      display: flex; flex-direction: column;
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
    main {
      padding: 26px 36px 36px;
      background-color: var(--bg-primary);
      background-image: var(--app-bg-image);
      background-size: var(--bg-size);
    }
    [data-gap] {
      background: var(--card-bg);
      box-shadow: none;
    }
    [data-gap]:not([data-gap='none']) {
      aspect-ratio: auto;
      padding: var(--card-padding);
      display: flex; flex-direction: column;
    }
    :is([data-density='comfortable'], [data-density='compact']) [data-gap]:not([data-gap='none']) {
      --card-padding: 9px;
      border-color: transparent;
      background: ${ep} var(--card-bg);
    }
    :is([data-density='comfortable'], [data-density='compact']) [data-gap]:not([data-gap='none']):is(:hover, :focus-within),
    :is([data-density='comfortable'], [data-density='compact']) [data-gap][data-selected='true'] { --crop-mark: var(--accent); }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative; inset: auto;
      aspect-ratio: 1.15;
    }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: relative; inset: auto; margin: 0;
      padding: 10px 0 0;
      min-height: 26px;
      background: none;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div {
      color: var(--text-primary);
      font-size: 11px; letter-spacing: 0;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div + div { color: var(--text-muted); }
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
    #gallery-empty [role='region'] {
      padding: 56px 48px;
      border: 1px solid var(--border);
      background: ${ep} var(--bg-elevated);
      background-origin: border-box;
      --crop-length: 22px;
      --crop-mark: var(--accent);
      box-shadow: none;
    }
    #empty-gallery-mark {
      background: none;
      color: var(--text-primary);
      border: 1px solid var(--border-strong);
      box-shadow: none;
    }
    #empty-gallery-title { font: 700 clamp(30px, 5vw, 42px)/1.05 'Helvetica Neue', Helvetica, Arial, sans-serif; letter-spacing: -.04em; }
    #empty-gallery-description { font-size: 13px; line-height: 1.7; }
    #gallery-empty button { font-size: 13px; }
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
`,np=`
  @font-face {
    font-family: 'Gallery Bangers';
    src: url('${new URL(`Bangers-Regular-2UKkwchQ.ttf`,import.meta.url).href}') format('truetype');
    font-style: normal;
    font-weight: 400;
    font-display: swap;
  }
`,rp={"--font-ui":`"Avenir Next", "Nunito Sans", "Segoe UI", system-ui, sans-serif`,"--accent":`#d43a26`,"--accent-hover":`#b32d1b`,"--accent-soft":`#d43a2624`,"--accent-contrast":`#ffffff`,"--surface-glass":`var(--bg-secondary)`,"--surface-strong":`var(--bg-secondary)`,"--card-bg":`var(--bg-secondary)`,"--card-border":`var(--cartoon-ink)`,"--border":`var(--cartoon-ink)`,"--border-strong":`var(--cartoon-ink)`,"--toolbar-bg":`var(--bg-secondary)`,"--panel-bg":`var(--bg-secondary)`,"--input-bg":`var(--bg-secondary)`,"--input-border":`var(--cartoon-ink)`,"--scrollbar-thumb":`var(--text-muted)`,"--shadow":`#07070b26`,"--shadow-strong":`#07070b40`,"--focus-ring":`var(--text-primary)`,"--radius-xs":`4px`,"--radius-sm":`8px`,"--radius-md":`10px`,"--radius-lg":`14px`,"--radius-xl":`18px`,"--radius-round":`999px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`#14141cf5`,"--overlay-control":`#333333`,"--overlay-control-hover":`#555555`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`#00000000`,"--app-bg-image":`none`,"--surface-bg-image":`none`,"--card-bg-image":`none`,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`2px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`translateY(-2px)`,"--card-hover-shadow":`4px 6px 0 var(--cartoon-ink)`,"--selected-shadow":`0 0 0 3px var(--cartoon-spot), 0 0 0 5px var(--cartoon-ink)`,"--glow":`2px 2px 0 var(--cartoon-ink)`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`},ip={light:{...rp,"--bg-primary":`#f1e6cf`,"--bg-secondary":`#fffaf0`,"--bg-tertiary":`#eadcbf`,"--bg-elevated":`#fffaf0`,"--text-primary":`#17130f`,"--text-secondary":`#3e372f`,"--text-muted":`#6a6155`,"--hover-bg":`#ffefc2`,"--active-bg":`#ffe08a`},dark:{...rp,"--bg-primary":`#1b1c2a`,"--bg-secondary":`#2b2c40`,"--bg-tertiary":`#3d3e57`,"--bg-elevated":`#2b2c40`,"--input-bg":`#1b1c2a`,"--text-primary":`#f8f1e1`,"--text-secondary":`#d8d0c0`,"--text-muted":`#b0a99d`,"--hover-bg":`#3a3b54`,"--active-bg":`#484a68`}},ap=`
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
}`;function op(e){let t=e.parentElement,n=matchMedia(`(prefers-reduced-motion: reduce)`),r=matchMedia(`(prefers-reduced-transparency: reduce)`),i=matchMedia(`(prefers-contrast: more), (forced-colors: active)`),a=e.getContext(`webgl`,{alpha:!1,antialias:!1,depth:!1,stencil:!1,powerPreference:`low-power`});if(!a)return;let o=null,s=null,c=null,l=null,u=null,d=0,f=0,p=0,m=0,h=!1;function g(){let e=[];if(!(o=a.createProgram()))return!1;for(let[t,n]of[[a.VERTEX_SHADER,`attribute vec2 position; void main(){gl_Position=vec4(position,0.,1.);}`],[a.FRAGMENT_SHADER,ap]]){let r=a.createShader(t);if(!r)return!1;e.push(r),a.shaderSource(r,n),a.compileShader(r),a.attachShader(o,r)}a.linkProgram(o);for(let t of e)a.deleteShader(t);if(!a.getProgramParameter(o,a.LINK_STATUS))return!1;a.useProgram(o),s=a.createBuffer(),a.bindBuffer(a.ARRAY_BUFFER,s),a.bufferData(a.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),a.STATIC_DRAW);let t=a.getAttribLocation(o,`position`);return a.enableVertexAttribArray(t),a.vertexAttribPointer(t,2,a.FLOAT,!1,0,0),c=a.getUniformLocation(o,`resolution`),l=a.getUniformLocation(o,`dark`),u=a.getUniformLocation(o,`time`),!0}function _(){clearTimeout(d),cancelAnimationFrame(m),p=0}function v(r){if(m=0,h||a.isContextLost())return;let i=t.dataset.glassAnimation===`true`&&!n.matches;i&&p&&(f+=Math.min(r-p,200)),p=i?r:0,a.uniform1f(u,f/1e3),a.uniform2f(c,e.width,e.height),a.uniform1f(l,+(t.dataset.themeMode===`dark`)),a.drawArrays(a.TRIANGLES,0,3),i&&(d=window.setTimeout(()=>{m=requestAnimationFrame(v)},50))}function y(){_();let n=t.dataset.themePack===`glass`&&!document.hidden&&!r.matches&&!i.matches;if(e.style.display=n&&o&&!a.isContextLost()?`block`:`none`,e.style.display===`none`)return;let s=t.clientWidth,c=t.clientHeight,l=Math.min(1,960/Math.max(s,c),Math.sqrt(4e5/Math.max(1,s*c)));e.width=Math.max(1,Math.round(s*l)),e.height=Math.max(1,Math.round(c*l)),a.viewport(0,0,e.width,e.height),m=requestAnimationFrame(v)}function b(t){t.preventDefault(),_(),e.style.display=`none`}function x(){g()&&y()}if(!g()){a.deleteProgram(o),a.deleteBuffer(s);return}let S=new ResizeObserver(y);S.observe(t);let C=new MutationObserver(y);C.observe(t,{attributes:!0,attributeFilter:[`data-theme-pack`,`data-theme-mode`,`data-glass-animation`]}),document.addEventListener(`visibilitychange`,y);for(let e of[n,r,i])e.addEventListener(`change`,y);return e.addEventListener(`webglcontextlost`,b),e.addEventListener(`webglcontextrestored`,x),y(),()=>{h=!0,_(),S.disconnect(),C.disconnect(),document.removeEventListener(`visibilitychange`,y);for(let e of[n,r,i])e.removeEventListener(`change`,y);e.removeEventListener(`webglcontextlost`,b),e.removeEventListener(`webglcontextrestored`,x),a.deleteBuffer(s),a.deleteProgram(o)}}var sp=()=>G(`canvas`,{"attr:aria-hidden":`true`,ref:op,css:`
      display: none;
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      z-index: -1;
      pointer-events: none;
    `}),cp=`
  border: 1px solid var(--glass-rim);
  background: var(--glass-specular), var(--liquid-fill);
  box-shadow: var(--glass-lens-shadow);
  -webkit-backdrop-filter: var(--panel-backdrop-filter);
  backdrop-filter: var(--panel-backdrop-filter);
`,lp=`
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
`,up=`:where(#gallery-toolbar, #gallery-folder-sidebar, #gallery-empty > [role='region'], aside[role='dialog'])`,dp=`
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

    ${up} {
      ${cp}
      &::after { ${lp} }
    }
    &[data-glass-refraction='true'] ${up} {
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
      ${up} {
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
      ${up}, [data-gap] [data-caption] {
        background: Canvas; color: CanvasText; border-color: CanvasText;
      }
      [data-gap] [data-caption] > div { color: CanvasText; text-shadow: none; }
      input:focus-visible, input:is([type='search'], [type='number']):focus {
        outline: 2px solid Highlight;
        outline-offset: 3px;
      }
    }
    @supports not (backdrop-filter: blur(1px)) {
      ${up} { background: var(--liquid-solid); }
      [data-gap] [data-caption] { background: #17233c; }
    }
  }
`,fp=128,pp=new Map,mp=(e,t,n,r,i)=>{let a=n/2,o=r/2,s=e-a,c=t-o,l=Math.abs(s)-a+i,u=Math.abs(c)-o+i;return Math.hypot(Math.max(l,0),Math.max(u,0))+Math.min(Math.max(l,u),0)-i},hp=(e,t,n)=>{let r=mp(e,t,n.width,n.height,n.borderRadius);if(r>0)return null;let i=-r,a=Math.min(14,Math.max(4,Math.min(n.width,n.height)*.18));if(i>=a)return null;let o=.5,s=mp(e+o,t,n.width,n.height,n.borderRadius)-mp(e-o,t,n.width,n.height,n.borderRadius),c=mp(e,t+o,n.width,n.height,n.borderRadius)-mp(e,t-o,n.width,n.height,n.borderRadius),l=Math.hypot(s,c)||1,u=s/l,d=c/l,f=(1-i/a)**(40/n.curvature),p=Math.asin(f),m=Math.asin(f/1.5),h=Math.tan(p-m),g=n.depth*h*.03;return{dx:u*g*n.splay,dy:d*g}},gp=(e,t,n,r,i,a)=>{let o=(r*t+n)*4;e[o]=Math.max(0,Math.min(255,fp+i*127)),e[o+1]=Math.max(0,Math.min(255,fp+a*127)),e[o+2]=fp,e[o+3]=255},_p=e=>{for(let t=0;t<e.length;t+=4)e[t]=fp,e[t+1]=fp,e[t+2]=fp,e[t+3]=255},vp=(e,t,n,r,i,a,o)=>{let s=[{x:r,y:i,dx:a,dy:o},{x:t-1-r,y:i,dx:-a,dy:o},{x:r,y:n-1-i,dx:a,dy:-o},{x:t-1-r,y:n-1-i,dx:-a,dy:-o}];for(let r of s)r.x<0||r.x>=t||r.y<0||r.y>=n||gp(e,t,r.x,r.y,r.dx,r.dy)},yp={circleSmall:{width:30,height:30,borderRadius:15,depth:14,curvature:40,splay:1,scale:16,chroma:.08,blur:0,glow:0,edgeHighlight:.15,specularAngle:45},circleLarge:{width:60,height:60,borderRadius:30,depth:14,curvature:40,splay:1,scale:20,chroma:.08,blur:0,glow:0,edgeHighlight:.15,specularAngle:45},pill:{width:96,height:44,borderRadius:22,depth:18,curvature:40,splay:1,scale:28,chroma:.2,blur:0,glow:.1,edgeHighlight:.25,specularAngle:45},toggle:{width:44,height:24,borderRadius:12,depth:8,curvature:35,splay:1,scale:10,chroma:.18,blur:0,glow:.08,edgeHighlight:.22,specularAngle:45},card:{width:160,height:120,borderRadius:16,depth:6,curvature:30,splay:.85,scale:8,chroma:.15,blur:0,glow:.06,edgeHighlight:.2,specularAngle:40},panel:{width:220,height:96,borderRadius:20,depth:5,curvature:28,splay:.9,scale:6,chroma:.12,blur:0,glow:.05,edgeHighlight:.18,specularAngle:50}},bp=e=>`glass-${e}`,xp=e=>[e.width,e.height,e.borderRadius,e.depth,e.curvature,e.splay,e.scale,e.chroma,e.blur,e.glow,e.edgeHighlight,e.specularAngle].join(`:`),Sp=e=>{let t=xp(e),n=pp.get(t);if(n)return n;let r=document.createElement(`canvas`);r.width=e.width,r.height=e.height;let i=r.getContext(`2d`);if(!i)throw Error(`Canvas 2d context is unavailable`);let a=i.createImageData(e.width,e.height);_p(a.data);let o=e.width/2,s=e.height/2;for(let t=0;t<=Math.floor(s);t+=1)for(let n=0;n<=Math.floor(o);n+=1){let r=hp(n+.5,t+.5,e);r&&vp(a.data,e.width,e.height,n,t,r.dx,r.dy)}i.putImageData(a,0,0);let c={href:r.toDataURL(`image/png`),width:e.width,height:e.height,scale:e.scale,chroma:e.chroma,key:t};return pp.size>=24&&pp.delete(pp.keys().next().value),pp.set(t,c),c},Cp=e=>Sp(yp[e]),wp=()=>{let e=`circleSmall`,t=Cp(e),n=bp(e),r=t.scale*t.chroma*.35,i=t.scale+r,a=t.scale,o=t.scale-r;return G(`svg:filter`,{id:n,x:0,y:0,width:1,height:1,filterUnits:`objectBoundingBox`,"attr:color-interpolation-filters":`sRGB`},G(`svg:feImage`,{href:t.href,result:`displacementMap`,preserveAspectRatio:`none`}),G(`svg:feDisplacementMap`,{in:`SourceGraphic`,in2:`displacementMap`,scale:i,xChannelSelector:`R`,yChannelSelector:`G`,result:`redDisplaced`}),G(`svg:feColorMatrix`,{in:`redDisplaced`,type:`matrix`,values:`1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0 1`,result:`redChannel`}),G(`svg:feDisplacementMap`,{in:`SourceGraphic`,in2:`displacementMap`,scale:a,xChannelSelector:`R`,yChannelSelector:`G`,result:`greenDisplaced`}),G(`svg:feColorMatrix`,{in:`greenDisplaced`,type:`matrix`,values:`0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 0 1`,result:`greenChannel`}),G(`svg:feDisplacementMap`,{in:`SourceGraphic`,in2:`displacementMap`,scale:o,xChannelSelector:`R`,yChannelSelector:`G`,result:`blueDisplaced`}),G(`svg:feColorMatrix`,{in:`blueDisplaced`,type:`matrix`,values:`0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 0 1`,result:`blueChannel`}),G(`svg:feComposite`,{in:`redChannel`,in2:`greenChannel`,operator:`arithmetic`,k2:1,k3:1,result:`redGreen`}),G(`svg:feComposite`,{in:`redGreen`,in2:`blueChannel`,operator:`arithmetic`,k2:1,k3:1,result:`rgbDisplaced`}),G(`svg:feComposite`,{in:`rgbDisplaced`,in2:`SourceAlpha`,operator:`in`}))},Tp=()=>G(`svg:svg`,{"aria-hidden":`true`,css:`
      position: absolute;
      width: 0;
      height: 0;
      overflow: hidden;
      pointer-events: none;
    `},G(`svg:defs`,null,G(wp,null),G(`svg:filter`,{id:`glass-pill`,x:0,y:0,width:1,height:1,filterUnits:`objectBoundingBox`,"attr:color-interpolation-filters":`sRGB`},G(`svg:feImage`,{result:`displacementMap`,preserveAspectRatio:`none`}),G(`svg:feDisplacementMap`,{in:`SourceGraphic`,in2:`displacementMap`,xChannelSelector:`R`,yChannelSelector:`G`})))),Ep={"--font-ui":`-apple-system, BlinkMacSystemFont, "Inter Variable", "Segoe UI", system-ui, sans-serif`,"--surface-glass":`var(--bg-primary)`,"--surface-strong":`var(--bg-elevated)`,"--accent-contrast":`#ffffff`,"--card-bg":`transparent`,"--card-border":`var(--border)`,"--toolbar-bg":`var(--bg-secondary)`,"--panel-bg":`var(--bg-elevated)`,"--focus-ring":`var(--accent)`,"--radius-xs":`4px`,"--radius-sm":`6px`,"--radius-md":`8px`,"--radius-lg":`10px`,"--radius-xl":`16px`,"--radius-round":`999px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-control":`rgba(20, 20, 20, 0.72)`,"--overlay-control-hover":`rgba(20, 20, 20, 0.92)`,"--viewer-fg":`#f5f5f5`,"--viewer-bg":`rgba(255, 255, 255, 0.06)`,"--viewer-bg-hover":`rgba(255, 255, 255, 0.14)`,"--viewer-border":`transparent`,"--image-overlay":`rgba(0, 0, 0, 0.6)`,"--overlay-bg":`rgba(10, 10, 10, 0.96)`,"--app-bg-image":`none`,"--surface-bg-image":`none`,"--card-bg-image":`none`,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`none`,"--selected-shadow":`0 0 0 2px var(--bg-primary), 0 0 0 4px var(--accent)`,"--glow":`none`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`},em={light:{...Ep,"--bg-primary":`#fcfcfc`,"--bg-secondary":`#f7f7f8`,"--bg-tertiary":`#ececef`,"--bg-elevated":`#ffffff`,"--accent":`#1b4ed8`,"--accent-hover":`#3160db`,"--accent-soft":`#1b4ed81a`,"--text-primary":`#27272a`,"--text-secondary":`#52525b`,"--text-muted":`#6b6b75`,"--border":`#e4e4e7`,"--border-strong":`#d4d4d8`,"--input-bg":`#ffffff`,"--input-border":`#dcdce0`,"--hover-bg":`#ececef`,"--active-bg":`#e4e4e7`,"--scrollbar-thumb":`#d4d4d8`,"--shadow":`rgba(24, 24, 27, 0.06)`,"--shadow-strong":`rgba(24, 24, 27, 0.14)`},dark:{...Ep,"--bg-primary":`#111111`,"--bg-secondary":`#0a0a0a`,"--bg-tertiary":`#222222`,"--bg-elevated":`#161616`,"--accent":`#346bf1`,"--accent-hover":`#3061d9`,"--accent-soft":`#346bf133`,"--text-primary":`#f5f5f5`,"--text-secondary":`#b4b4b4`,"--text-muted":`#8f8f8f`,"--border":`#232323`,"--border-strong":`#343434`,"--input-bg":`#161616`,"--input-border":`#2a2a2a`,"--hover-bg":`#1c1c1c`,"--active-bg":`#262626`,"--scrollbar-thumb":`#3a3a3a`,"--shadow":`rgba(0, 0, 0, 0.3)`,"--shadow-strong":`rgba(0, 0, 0, 0.5)`}},tm=`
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
      ${cp}
      border-radius: 28px;
      color: var(--text-primary);
    }
    :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber)::after { ${lp} }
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
`,nm=new Set,rm=new Set,im=()=>{for(let e of rm)e()},am=e=>t=>{let n={element:t,kind:e};return nm.add(n),im(),()=>{nm.delete(n),im()}},om=(e,t,n)=>{let r=Math.round(e.clientWidth),i=Math.round(e.clientHeight);if(!r||!i)return;let a=getComputedStyle(e).borderTopLeftRadius,o=a.endsWith(`%`)?Math.min(r,i)/2:Number.parseFloat(a),s=n===`viewer`,c=Sp({...yp.pill,width:r,height:i,borderRadius:Math.min(o,r/2,i/2),depth:s?12:24,scale:s?-48:-80,curvature:45,chroma:0}),l=t.querySelector(`feImage`);l&&l.setAttribute(`href`,c.href),t.querySelector(`feDisplacementMap`)?.setAttribute(`scale`,String(c.scale))},sm=e=>{let t=new Map,n=0,r,i,a=()=>{if(r&&i)return!0;let t=e.querySelector(`#glass-pill`);return!(t instanceof SVGFilterElement)||!t.parentElement?!1:(r=t,i=t.parentElement,!0)},o=new ResizeObserver(e=>{for(let{target:n}of e){if(!(n instanceof HTMLElement))continue;let e=t.get(n);e&&om(n,e.filter,e.kind)}}),s=e=>{let n=t.get(e);n&&(o.unobserve(e),e.style.removeProperty(`--glass-optics`),n.filter.remove(),t.delete(e))},c=()=>{let c=e.dataset.themePack===`glass`&&e.dataset.glassRefraction===`true`,l=new Map;if(c&&a())for(let t of nm)e.contains(t.element)&&l.set(t.element,t.kind);for(let e of t.keys())l.has(e)||s(e);if(c&&r&&i)for(let[e,a]of l){if(t.has(e))continue;let s=r.cloneNode(!0);s instanceof SVGFilterElement&&(s.id=`glass-surface-${++n}`,i.append(s),e.style.setProperty(`--glass-optics`,`url(#${s.id})`),t.set(e,{filter:s,kind:a}),o.observe(e),om(e,s,a))}},l=new MutationObserver(c);return l.observe(e,{attributes:!0,attributeFilter:[`data-theme-pack`,`data-glass-refraction`]}),rm.add(c),c(),queueMicrotask(c),()=>{rm.delete(c),l.disconnect(),o.disconnect();for(let e of[...t.keys()])s(e)}};function cm(e){switch(e){case`dng`:case`arw`:case`cr2`:case`nef`:case`orf`:case`sr2`:return!0;default:return!1}}var lm=32768,um=512e3;function dm(e){return Math.min(e,um)}var fm={0:`GPS Version ID`,1:`GPS Latitude Ref`,2:`GPS Latitude`,3:`GPS Longitude Ref`,4:`GPS Longitude`,5:`GPS Altitude Ref`,6:`GPS Altitude`,7:`GPS Time Stamp`,8:`GPS Satellites`,9:`GPS Status`,10:`GPS Measure Mode`,11:`GPS DOP`,12:`GPS Speed Ref`,13:`GPS Speed`,14:`GPS Track Ref`,15:`GPS Track`,16:`GPS Img Direction Ref`,17:`GPS Img Direction`,18:`GPS Map Datum`,19:`GPS Dest Latitude Ref`,20:`GPS Dest Latitude`,21:`GPS Dest Longitude Ref`,22:`GPS Dest Longitude`,23:`GPS Dest Bearing Ref`,24:`GPS Dest Bearing`,25:`GPS Dest Distance Ref`,26:`GPS Dest Distance`,27:`GPS Processing Method`,28:`GPS Area Information`,29:`GPS Date Stamp`,30:`GPS Differential`,31:`GPS Horizontal Positioning Error`},pm={1:`Interop Index`,2:`Interop Version`,4096:`Related Image File Format`,4097:`Related Image Width`,4098:`Related Image Height`},mm={254:`Subfile Type`,255:`Old Subfile Type`,256:`Image Width`,257:`Image Height`,258:`Bits Per Sample`,259:`Compression`,262:`Photometric Interpretation`,263:`Thresholding`,264:`Cell Width`,265:`Cell Length`,266:`Fill Order`,269:`Document Name`,270:`Image Description`,271:`Make`,272:`Model`,273:`Strip Offsets`,274:`Orientation`,277:`Samples Per Pixel`,278:`Rows Per Strip`,279:`Strip Byte Counts`,280:`Min Sample Value`,281:`Max Sample Value`,282:`X Resolution`,283:`Y Resolution`,284:`Planar Configuration`,285:`Page Name`,286:`X Position`,287:`Y Position`,288:`Free Offsets`,289:`Free Byte Counts`,290:`Gray Response Unit`,291:`Gray Response Curve`,292:`T4Options`,293:`T6Options`,296:`Resolution Unit`,297:`Page Number`,300:`Color Response Unit`,301:`Transfer Function`,305:`Software`,306:`Modify Date`,315:`Artist`,316:`Host Computer`,317:`Predictor`,318:`White Point`,319:`Primary Chromaticities`,320:`Color Map`,321:`Halftone Hints`,322:`Tile Width`,323:`Tile Length`,324:`Tile Offsets`,325:`Tile Byte Counts`,326:`Bad Fax Lines`,327:`Clean Fax Data`,328:`Consecutive Bad Fax Lines`,330:`Sub IFD`,332:`Ink Set`,333:`Ink Names`,334:`Numberof Inks`,336:`Dot Range`,337:`Target Printer`,338:`Extra Samples`,339:`Sample Format`,340:`S Min Sample Value`,341:`S Max Sample Value`,342:`Transfer Range`,343:`Clip Path`,344:`X Clip Path Units`,345:`Y Clip Path Units`,346:`Indexed`,347:`JPEG Tables`,351:`OPI Proxy`,400:`Global Parameters IFD`,401:`Profile Type`,402:`Fax Profile`,403:`Coding Methods`,404:`Version Year`,405:`Mode Number`,433:`Decode`,434:`Default Image Color`,435:`T82Options`,437:`JPEG Tables`,512:`JPEG Proc`,513:`Thumbnail Offset`,514:`Thumbnail Length`,515:`JPEG Restart Interval`,517:`JPEG Lossless Predictors`,518:`JPEG Point Transforms`,519:`JPEGQ Tables`,520:`JPEGDC Tables`,521:`JPEGAC Tables`,529:`Y Cb Cr Coefficients`,530:`Y Cb Cr Sub Sampling`,531:`Y Cb Cr Positioning`,532:`Reference Black White`,559:`Strip Row Counts`,700:`Application Notes`,771:`Rendering Intent`,999:`USPTO Miscellaneous`,18246:`Rating`,18247:`XP_DIP_XML`,18248:`Stitch Info`,18249:`Rating Percent`,20481:`Resolution X Unit`,20482:`Resolution Y Unit`,20483:`Resolution X Length Unit`,20484:`Resolution Y Length Unit`,20485:`Print Flags`,20486:`Print Flags Version`,20487:`Print Flags Crop`,20488:`Print Flags Bleed Width`,20489:`Print Flags Bleed Width Scale`,20490:`Halftone LPI`,20491:`Halftone LPI Unit`,20492:`Halftone Degree`,20493:`Halftone Shape`,20494:`Halftone Misc`,20495:`Halftone Screen`,20496:`JPEG Quality`,20497:`Grid Size`,20498:`Thumbnail Format`,20499:`Thumbnail Width`,20500:`Thumbnail Height`,20501:`Thumbnail Color Depth`,20502:`Thumbnail Planes`,20503:`Thumbnail Raw Bytes`,20504:`Thumbnail Length`,20505:`Thumbnail Compressed Size`,20506:`Color Transfer Function`,20507:`Thumbnail Data`,20512:`Thumbnail Image Width`,20513:`Thumbnail Image Height`,20514:`Thumbnail Bits Per Sample`,20515:`Thumbnail Compression`,20516:`Thumbnail Photometric Interp`,20517:`Thumbnail Description`,20518:`Thumbnail Equip Make`,20519:`Thumbnail Equip Model`,20520:`Thumbnail Strip Offsets`,20521:`Thumbnail Orientation`,20522:`Thumbnail Samples Per Pixel`,20523:`Thumbnail Rows Per Strip`,20524:`Thumbnail Strip Byte Counts`,20525:`Thumbnail Resolution X`,20526:`Thumbnail Resolution Y`,20527:`Thumbnail Planar Config`,20528:`Thumbnail Resolution Unit`,20529:`Thumbnail Transfer Function`,20530:`Thumbnail Software`,20531:`Thumbnail Date Time`,20532:`Thumbnail Artist`,20533:`Thumbnail White Point`,20534:`Thumbnail Primary Chromaticities`,20535:`Thumbnail Y Cb Cr Coefficients`,20536:`Thumbnail Y Cb Cr Subsampling`,20537:`Thumbnail Y Cb Cr Positioning`,20538:`Thumbnail Ref Black White`,20539:`Thumbnail Copyright`,20624:`Luminance Table`,20625:`Chrominance Table`,20736:`Frame Delay`,20737:`Loop Count`,20738:`Global Palette`,20739:`Index Background`,20740:`Index Transparent`,20752:`Pixel Units`,20753:`Pixels Per Unit X`,20754:`Pixels Per Unit Y`,20755:`Palette Histogram`,28672:`Sony Raw File Type`,28688:`Sony Tone Curve`,28721:`Vignetting Correction`,28722:`Vignetting Corr Params`,28724:`Chromatic Aberration Correction`,28725:`Chromatic Aberration Corr Params`,28726:`Distortion Correction`,28727:`Distortion Corr Params`,28728:`Sony Raw Image Size`,29456:`Black Level`,29459:`WB_RGGB Levels`,29895:`Sony Crop Top Left`,29896:`Sony Crop Size`,32781:`Image ID`,32931:`Wang Tag1`,32932:`Wang Annotation`,32933:`Wang Tag3`,32934:`Wang Tag4`,32953:`Image Reference Points`,32954:`Region Xform Tack Point`,32955:`Warp Quadrilateral`,32956:`Affine Transform Mat`,32995:`Matteing`,32996:`Data Type`,32997:`Image Depth`,32998:`Tile Depth`,33300:`Image Full Width`,33301:`Image Full Height`,33302:`Texture Format`,33303:`Wrap Modes`,33304:`Fov Cot`,33305:`Matrix World To Screen`,33306:`Matrix World To Camera`,33405:`Model2`,33421:`CFA Repeat Pattern Dim`,33422:`CFA Pattern2`,33423:`Battery Level`,33424:`Kodak IFD`,33432:`Copyright`,33434:`Exposure Time`,33437:`F Number`,33445:`MD File Tag`,33446:`MD Scale Pixel`,33447:`MD Color Table`,33448:`MD Lab Name`,33449:`MD Sample Info`,33450:`MD Prep Date`,33451:`MD Prep Time`,33452:`MD File Units`,33550:`Pixel Scale`,33589:`Advent Scale`,33590:`Advent Revision`,33628:`UIC1Tag`,33629:`UIC2Tag`,33630:`UIC3Tag`,33631:`UIC4Tag`,33723:`IPTC NAA`,33918:`Intergraph Packet Data`,33919:`Intergraph Flag Registers`,33920:`Intergraph Matrix`,33921:`INGR Reserved`,33922:`Model Tie Point`,34016:`Site`,34017:`Color Sequence`,34018:`IT8Header`,34019:`Raster Padding`,34020:`Bits Per Run Length`,34021:`Bits Per Extended Run Length`,34022:`Color Table`,34023:`Image Color Indicator`,34024:`Background Color Indicator`,34025:`Image Color Value`,34026:`Background Color Value`,34027:`Pixel Intensity Range`,34028:`Transparency Indicator`,34029:`Color Characterization`,34030:`HC Usage`,34031:`Trap Indicator`,34032:`CMYK Equivalent`,34118:`SEM Info`,34152:`AFCP_IPTC`,34232:`Pixel Magic JBIG Options`,34263:`JPL Carto IFD`,34264:`Model Transform`,34306:`WB_GRGB Levels`,34310:`Leaf Data`,34377:`Photoshop Settings`,34665:`Exif Offset`,34675:`ICC_Profile`,34687:`TIFF_FX Extensions`,34688:`Multi Profiles`,34689:`Shared Data`,34690:`T88Options`,34732:`Image Layer`,34735:`Geo Tiff Directory`,34736:`Geo Tiff Double Params`,34737:`Geo Tiff Ascii Params`,34750:`JBIG Options`,34850:`Exposure Program`,34852:`Spectral Sensitivity`,34853:`GPS Info`,34855:`ISO`,34856:`Opto Electric Conv Factor`,34857:`Interlace`,34858:`Time Zone Offset`,34859:`Self Timer Mode`,34864:`Sensitivity Type`,34865:`Standard Output Sensitivity`,34866:`Recommended Exposure Index`,34867:`ISO Speed`,34868:`ISO Speed Latitudeyyy`,34869:`ISO Speed Latitudezzz`,34908:`Fax Recv Params`,34909:`Fax Sub Address`,34910:`Fax Recv Time`,34929:`Fedex EDR`,34954:`Leaf Sub IFD`,36864:`Exif Version`,36867:`Date Time Original`,36868:`Create Date`,36873:`Google Plus Upload Code`,36880:`Offset Time`,36881:`Offset Time Original`,36882:`Offset Time Digitized`,37121:`Components Configuration`,37122:`Compressed Bits Per Pixel`,37377:`Shutter Speed Value`,37378:`Aperture Value`,37379:`Brightness Value`,37380:`Exposure Compensation`,37381:`Max Aperture Value`,37382:`Subject Distance`,37383:`Metering Mode`,37384:`Light Source`,37385:`Flash`,37386:`Focal Length`,37387:`Flash Energy`,37388:`Spatial Frequency Response`,37389:`Noise`,37390:`Focal Plane X Resolution`,37391:`Focal Plane Y Resolution`,37392:`Focal Plane Resolution Unit`,37393:`Image Number`,37394:`Security Classification`,37395:`Image History`,37396:`Subject Area`,37397:`Exposure Index`,37398:`TIFF EP Standard ID`,37399:`Sensing Method`,37434:`CIP3Data File`,37435:`CIP3Sheet`,37436:`CIP3Side`,37439:`Sto Nits`,37500:`Maker Note`,37510:`User Comment`,37511:`Learning Opt Out In`,37520:`Sub Sec Time`,37521:`Sub Sec Time Original`,37522:`Sub Sec Time Digitized`,37679:`MS Document Text`,37680:`MS Property Set Storage`,37681:`MS Document Text Position`,37724:`Image Source Data`,37888:`Ambient Temperature`,37889:`Humidity`,37890:`Pressure`,37891:`Water Depth`,37892:`Acceleration`,37893:`Camera Elevation Angle`,39321:`Xiaomi Settings`,39424:`Xiaomi Model`,40091:`XP Title`,40092:`XP Comment`,40093:`XP Author`,40094:`XP Keywords`,40095:`XP Subject`,40960:`Flashpix Version`,40961:`Color Space`,40962:`Exif Image Width`,40963:`Exif Image Height`,40964:`Related Sound File`,40965:`Interop Offset`,40976:`Samsung Raw Pointers Offset`,40977:`Samsung Raw Pointers Length`,41217:`Samsung Raw Byte Order`,41218:`Samsung Raw Unknown?`,41483:`Flash Energy`,41484:`Spatial Frequency Response`,41485:`Noise`,41486:`Focal Plane X Resolution`,41487:`Focal Plane Y Resolution`,41488:`Focal Plane Resolution Unit`,41489:`Image Number`,41490:`Security Classification`,41491:`Image History`,41492:`Subject Location`,41493:`Exposure Index`,41494:`TIFF EP Standard ID`,41495:`Sensing Method`,41728:`File Source`,41729:`Scene Type`,41730:`CFA Pattern`,41985:`Custom Rendered`,41986:`Exposure Mode`,41987:`White Balance`,41988:`Digital Zoom Ratio`,41989:`Focal Length In35mm Format`,41990:`Scene Capture Type`,41991:`Gain Control`,41992:`Contrast`,41993:`Saturation`,41994:`Sharpness`,41995:`Device Setting Description`,41996:`Subject Distance Range`,41997:`Development Type`,41998:`Development Type Description`,41999:`Distortion Correction`,42e3:`Chromatic Aberration Correction`,42001:`Shading Correction`,42002:`Noise Reduction`,42016:`Image Unique ID`,42032:`Owner Name`,42033:`Serial Number`,42034:`Lens Info`,42035:`Lens Make`,42036:`Lens Model`,42037:`Lens Serial Number`,42038:`Image Title`,42039:`Photographer`,42040:`Image Editor`,42041:`Camera Firmware`,42042:`RAW Developing Software`,42043:`Image Editing Software`,42044:`Metadata Editing Software`,42080:`Composite Image`,42081:`Composite Image Count`,42082:`Composite Image Exposure Times`,42112:`GDAL Metadata`,42113:`GDAL No Data`,42240:`Gamma`,44992:`Expand Software`,44993:`Expand Lens`,44994:`Expand Film`,44995:`Expand Filter Lens`,44996:`Expand Scanner`,44997:`Expand Flash Lamp`,46275:`Hasselblad Raw Image`,48129:`Pixel Format`,48130:`Transformation`,48131:`Uncompressed`,48132:`Image Type`,48256:`Image Width`,48257:`Image Height`,48258:`Width Resolution`,48259:`Height Resolution`,48320:`Image Offset`,48321:`Image Byte Count`,48322:`Alpha Offset`,48323:`Alpha Byte Count`,48324:`Image Data Discard`,48325:`Alpha Data Discard`,50215:`Oce Scanjob Desc`,50216:`Oce Application Selector`,50217:`Oce ID Number`,50218:`Oce Image Logic`,50255:`Annotations`,50341:`Print IM`,50457:`Hasselblad XML`,50459:`Hasselblad Exif`,50547:`Original File Name`,50560:`USPTO Original Content Type`,50656:`CR2CFA Pattern`,50706:`DNG Version`,50707:`DNG Backward Version`,50708:`Unique Camera Model`,50709:`Localized Camera Model`,50710:`CFA Plane Color`,50711:`CFA Layout`,50712:`Linearization Table`,50713:`Black Level Repeat Dim`,50714:`Black Level`,50715:`Black Level Delta H`,50716:`Black Level Delta V`,50717:`White Level`,50718:`Default Scale`,50719:`Default Crop Origin`,50720:`Default Crop Size`,50721:`Color Matrix1`,50722:`Color Matrix2`,50723:`Camera Calibration1`,50724:`Camera Calibration2`,50725:`Reduction Matrix1`,50726:`Reduction Matrix2`,50727:`Analog Balance`,50728:`As Shot Neutral`,50729:`As Shot White XY`,50730:`Baseline Exposure`,50731:`Baseline Noise`,50732:`Baseline Sharpness`,50733:`Bayer Green Split`,50734:`Linear Response Limit`,50735:`Camera Serial Number`,50736:`DNG Lens Info`,50737:`Chroma Blur Radius`,50738:`Anti Alias Strength`,50739:`Shadow Scale`,50740:`SR2Private`,50741:`Maker Note Safety`,50752:`Raw Image Segmentation`,50778:`Calibration Illuminant1`,50779:`Calibration Illuminant2`,50780:`Best Quality Scale`,50781:`Raw Data Unique ID`,50784:`Alias Layer Metadata`,50827:`Original Raw File Name`,50828:`Original Raw File Data`,50829:`Active Area`,50830:`Masked Areas`,50831:`As Shot ICC Profile`,50832:`As Shot Pre Profile Matrix`,50833:`Current ICC Profile`,50834:`Current Pre Profile Matrix`,50879:`Colorimetric Reference`,50885:`S Raw Type`,50898:`Panasonic Title`,50899:`Panasonic Title2`,50931:`Camera Calibration Sig`,50932:`Profile Calibration Sig`,50933:`Profile IFD`,50934:`As Shot Profile Name`,50935:`Noise Reduction Applied`,50936:`Profile Name`,50937:`Profile Hue Sat Map Dims`,50938:`Profile Hue Sat Map Data1`,50939:`Profile Hue Sat Map Data2`,50940:`Profile Tone Curve`,50941:`Profile Embed Policy`,50942:`Profile Copyright`,50964:`Forward Matrix1`,50965:`Forward Matrix2`,50966:`Preview Application Name`,50967:`Preview Application Version`,50968:`Preview Settings Name`,50969:`Preview Settings Digest`,50970:`Preview Color Space`,50971:`Preview Date Time`,50972:`Raw Image Digest`,50973:`Original Raw File Digest`,50974:`Sub Tile Block Size`,50975:`Row Interleave Factor`,50981:`Profile Look Table Dims`,50982:`Profile Look Table Data`,51008:`Opcode List1`,51009:`Opcode List2`,51022:`Opcode List3`,51041:`Noise Profile`,51043:`Time Codes`,51044:`Frame Rate`,51058:`T Stop`,51081:`Reel Name`,51089:`Original Default Final Size`,51090:`Original Best Quality Size`,51091:`Original Default Crop Size`,51105:`Camera Label`,51107:`Profile Hue Sat Map Encoding`,51108:`Profile Look Table Encoding`,51109:`Baseline Exposure Offset`,51110:`Default Black Render`,51111:`New Raw Image Digest`,51112:`Raw To Preview Gain`,51114:`Cache Version`,51125:`Default User Crop`,51157:`Nikon NEF Info`,51159:`ZIF Metadata`,51160:`ZIF Annotations`,51177:`Depth Format`,51178:`Depth Near`,51179:`Depth Far`,51180:`Depth Units`,51181:`Depth Measure Type`,51182:`Enhance Params`,52525:`Profile Gain Table Map`,52526:`Semantic Name`,52528:`Semantic Instance ID`,52529:`Calibration Illuminant3`,52530:`Camera Calibration3`,52531:`Color Matrix3`,52532:`Forward Matrix3`,52533:`Illuminant Data1`,52534:`Illuminant Data2`,52535:`Illuminant Data3`,52536:`Mask Sub Area`,52537:`Profile Hue Sat Map Data3`,52538:`Reduction Matrix3`,52543:`RGB Tables`,52544:`Profile Gain Table Map2`,52545:`JUMBF`,52547:`Column Interleave Factor`,52548:`Image Sequence Info`,52550:`Image Stats`,52551:`Profile Dynamic Range`,52552:`Profile Group Name`,52553:`JXL Distance`,52554:`JXL Effort`,52555:`JXL Decode Speed`,52897:`SEAL`,59932:`Padding`,59933:`Offset Schema`,65e3:`Owner Name`,65001:`Serial Number`,65002:`Lens`,65024:`KDC_IFD`,65100:`Raw File`,65101:`Converter`,65102:`White Balance`,65105:`Exposure`,65106:`Shadows`,65107:`Brightness`,65108:`Contrast`,65109:`Saturation`,65110:`Sharpness`,65111:`Smoothness`,65112:`Moire Filter`},hm=new Set([34665,34853,40965]),gm=new Set([513,514]),_m=`<data too large to display>`,vm=new Set([`Image Width`,`Image Height`,`Exif Image Width`,`Exif Image Height`,`Thumbnail Offset`,`Thumbnail Length`]),ym=1,bm=2,xm=3,Sm=4,Cm=5,wm=6,Tm=7,Em=8,eh=9,th=10,nh=11,rh=12,ih={[ym]:1,[bm]:1,[xm]:2,[Sm]:4,[Cm]:8,[wm]:1,[Tm]:1,[Em]:2,[eh]:4,[th]:8,[nh]:4,[rh]:8},ah=`Orientation`,oh=`User Comment`,sh=0x65584966,ch=0x45584946;function lh(e,t){if(t===`gps`){let t=fm[e];if(t)return t}if(t===`interop`){let t=pm[e];if(t)return t}return mm[e]??`Tag 0x${e.toString(16).padStart(4,`0`)}`}function uh(e,t,n){return e.getUint16(t,n)}function dh(e,t,n){return e.getUint32(t,n)}function fh(e,t,n){return e.getInt32(t,n)}function ph(e,t,n){return e.getInt16(t,n)}function mh(e,t,n,r){let i=r?fh(e,t,n):dh(e,t,n),a=r?fh(e,t+4,n):dh(e,t+4,n);if(a===0)return`${i}/0`;if(a===1)return String(i);let o=i/a;return Number.isInteger(o)?String(o):`${i}/${a}`}function hh(e,t,n){if(n<8)return``;let r=[];for(let n=0;n<8;n++){let i=e.getUint8(t+n);if(i===0)break;r.push(String.fromCharCode(i))}let i=r.join(``),a=t+8,o=n-8;if(o<=0)return``;let s=i.toLowerCase();if(s.includes(`unicode`)||i.includes(`UTF-16`)){let t=[];for(let n=0;n+1<o;n+=2){let r=e.getUint16(a+n,!1);if(r===0)break;t.push(String.fromCharCode(r))}return t.join(``).trim()}if(s.includes(`jis`))return`<JIS encoded comment>`;let c=[];for(let t=0;t<o;t++){let n=e.getUint8(a+t);if(n===0)break;c.push(String.fromCharCode(n))}return c.join(``).trim()}function gh(e,t,n,r,i){let a=uh(e,n+2,r),o=dh(e,n+4,r),s=n+8,c=ih[a];if(!c)return``;if(o>=2e3)return _m;let l=o*c,u=l<=4?s:t+dh(e,s,r);if(u+l>e.byteLength)return``;if(i===37510&&a===Tm)return hh(e,u,l);if(a===bm){let t=[];for(let n=0;n<o;n++){let r=e.getUint8(u+n);if(r===0)break;t.push(String.fromCharCode(r))}return t.join(``).trim()}if(a===ym||a===wm){let t=[];for(let n=0;n<o;n++)t.push(a===wm?e.getInt8(u+n):e.getUint8(u+n));return o<=8?t.join(`, `):`${o} bytes`}if(a===Tm){if(o<=8){let t=[];for(let n=0;n<o;n++)t.push(e.getUint8(u+n).toString(16).padStart(2,`0`));return t.join(` `)}return`${o} bytes`}if(a===xm){let t=[];for(let n=0;n<o;n++)t.push(uh(e,u+n*2,r));return t.join(`, `)}if(a===Em){let t=[];for(let n=0;n<o;n++)t.push(ph(e,u+n*2,r));return t.join(`, `)}if(a===Sm){let t=[];for(let n=0;n<o;n++)t.push(dh(e,u+n*4,r));return t.join(`, `)}if(a===eh){let t=[];for(let n=0;n<o;n++)t.push(fh(e,u+n*4,r));return t.join(`, `)}if(a===Cm){let t=[];for(let n=0;n<o;n++)t.push(mh(e,u+n*8,r,!1));return t.join(`, `)}if(a===th){let t=[];for(let n=0;n<o;n++)t.push(mh(e,u+n*8,r,!0));return t.join(`, `)}if(a===nh){let t=[];for(let n=0;n<o;n++)t.push(e.getFloat32(u+n*4,r));return t.join(`, `)}if(a===rh){let t=[];for(let n=0;n<o;n++)t.push(e.getFloat64(u+n*8,r));return t.join(`, `)}return``}function _h(e,t,n){return e!==274||t===`ifd0`?!1:ah in n}function vh(e,t,n,r,i){let a=t+n;if(a+2>e.byteLength)return{exifIfd:0,gpsIfd:0,interopIfd:0};let o=e.getUint16(t)===18761,s=uh(e,a,o),c=0,l=0,u=0;for(let n=0;n<s;n++){let s=a+2+n*12;if(s+12>e.byteLength)break;let d=uh(e,s,o);if(hm.has(d)){let t=dh(e,s+8,o);d===34665&&(c=t),d===34853&&(l=t),d===40965&&(u=t);continue}if(gm.has(d)||_h(d,i,r))continue;let f=d===37510?oh:lh(d,i),p=gh(e,t,s,o,d);p!==``&&(r[f]=p)}return{exifIfd:c,gpsIfd:l,interopIfd:u}}function yh(e){if(e.byteLength<4||e.getUint16(0)!==65496)return[];let t=[],n=2;for(;n+2<=e.byteLength;){if(e.getUint8(n)!==255)return t;for(;n+1<e.byteLength&&e.getUint8(n+1)===255;)n++;if(n+2>e.byteLength)break;let r=e.getUint8(n+1);if(r===216||r===217||r===1||r>=208&&r<=215){n+=2;continue}if(n+4>e.byteLength)break;let i=e.getUint16(n+2);if(i<2)return t;if(r===225){let r=n+4;r+6<=e.byteLength&&e.getUint8(r)===69&&e.getUint8(r+1)===120&&e.getUint8(r+2)===105&&e.getUint8(r+3)===102&&e.getUint8(r+4)===0&&e.getUint8(r+5)===0&&t.push({tiffBase:r+6,payloadSize:i-2-6})}n+=2+i}return t}function bh(e){if(e.byteLength<24||e.getUint32(0)!==0x89504e47)return null;let t=8;for(;t+12<=e.byteLength;){let n=e.getUint32(t),r=e.getUint32(t+4),i=t+8;if(r===sh&&i+8<=e.byteLength)return i;t+=12+n}return null}function xh(e){if(e.byteLength<16||e.getUint32(0)!==0x52494646||e.getUint32(8)!==0x57454250)return null;let t=12,n=8+e.getUint32(4);for(;t+8<=e.byteLength&&t<n;){let n=e.getUint32(t,!0),r=e.getUint32(t+4),i=t+8;if(r===ch&&i+8<=e.byteLength)return i;let a=n+n%2;t+=8+a}return null}function Sh(e){let t=[];for(let n of yh(e))t.push(n.tiffBase);let n=bh(e);n!==null&&t.push(n);let r=xh(e);if(r!==null&&t.push(r),e.byteLength>=8){let n=e.getUint16(0);(n===18761||n===19789)&&uh(e,2,n===18761)===42&&t.push(0)}return t}function Ch(e){let t=yh(e);if(t.length===0)return null;let n=t[0];for(let e of t)e.payloadSize>n.payloadSize&&(n=e);return n.tiffBase}function wh(e,t){if(t+8>e.byteLength)return null;let n=e.getUint16(t);if(n!==18761&&n!==19789)return null;let r=n===18761;if(uh(e,t+2,r)!==42)return null;let i=dh(e,t+4,r);if(i===0)return null;let a={},{exifIfd:o,gpsIfd:s,interopIfd:c}=vh(e,t,i,a,`ifd0`);return o!==0&&vh(e,t,o,a,`exif`),s!==0&&vh(e,t,s,a,`gps`),c!==0&&vh(e,t,c,a,`interop`),Object.keys(a).length>0?a:null}function Th(e,t,n){let r=t+n;if(r+2>e.byteLength)return{orientation:null,exifIfd:0};let i=e.getUint16(t)===18761,a=uh(e,r,i),o=0;for(let n=0;n<a;n++){let a=r+2+n*12;if(a+12>e.byteLength)break;let s=uh(e,a,i);if(s===274)return{orientation:gh(e,t,a,i,s)||null,exifIfd:o};s===34665&&(o=dh(e,a+8,i))}return{orientation:null,exifIfd:o}}function Eh(e,t){if(t+8>e.byteLength)return null;let n=e.getUint16(t);if(n!==18761&&n!==19789)return null;let r=n===18761;if(uh(e,t+2,r)!==42)return null;let i=dh(e,t+4,r);if(i===0)return null;let a=Th(e,t,i);return a.orientation?a.orientation:a.exifIfd===0?null:Th(e,t,a.exifIfd).orientation}function eg(e){let t=Ch(e);if(t!==null)return wh(e,t);let n=Sh(e);if(n.length===0)return null;let r=null,i=0;for(let t of n){let n=wh(e,t);if(!n)continue;let a=Object.keys(n).length;a>i&&(r=n,i=a)}return r}var tg=new Set([194,198,202,206]),ng=new Set([192,193,194,195,197,198,199,201,202,203,205,206,207]),rg=216,ig=217,ag=1,og=208,sg=215;function cg(e){return e===rg||e===ig||e===ag||e>=og&&e<=sg}function*lg(e){if(e.byteLength<4||e.getUint16(0)!==65496)return;let t=2;for(;t+2<=e.byteLength;){if(e.getUint8(t)!==255)return;for(;t+1<e.byteLength&&e.getUint8(t+1)===255;)t++;if(t+2>e.byteLength)break;let n=e.getUint8(t+1);if(cg(n)){t+=2;continue}if(t+4>e.byteLength)break;let r=e.getUint16(t+2);if(r<2)return;yield{marker:n,offset:t,segmentLength:r},t+=2+r}}var ug=new Set([192,193,194]);function dg(e){for(let{marker:t,offset:n}of lg(e))if(ng.has(t))return n+9>e.byteLength?null:{height:e.getUint16(n+5),width:e.getUint16(n+7),marker:t};return null}function fg(e){let t=dg(e);return t?{width:t.width,height:t.height,isProgressive:tg.has(t.marker)}:null}function pg(e,t,n){return e.getUint16(t,n)}function mg(e,t,n){return e.getUint32(t,n)}var hg=513,gg=514;function _g(e){let t=Ch(e);if(t===null||t+8>e.byteLength)return null;let n=e.getUint16(t),r=n===18761;if(n!==18761&&n!==19789||pg(e,t+2,r)!==42)return null;let i=t+mg(e,t+4,r);if(i+2>e.byteLength)return null;let a=pg(e,i,r),o=i+2+a*12;if(o+4>e.byteLength)return null;let s=mg(e,o,r);if(s===0)return null;let c=t+s;if(c+2>e.byteLength)return null;let l=pg(e,c,r),u=null,d=null;for(let t=0;t<l;t++){let n=c+2+t*12;if(n+12>e.byteLength)break;let i=pg(e,n,r),a=mg(e,n+8,r);i===hg&&(u=a),i===gg&&(d=a)}return u===null||d===null?null:{start:t+u,length:d}}function vg(e){let t=_g(e);if(t===null)return null;let{start:n,length:r}=t;if(n+r>e.byteLength||r<2||e.getUint8(n)!==255||e.getUint8(n+1)!==216)return null;let i=new Uint8Array(r);return i.set(new Uint8Array(e.buffer,e.byteOffset+n,r)),new Blob([i],{type:`image/jpeg`})}async function yg(e){let t=await e.slice(0,dm(e.size)).arrayBuffer();return vg(new DataView(t))}function bg(e){return new Worker(new URL(`rawPreviewScan.worker-BPkLD1ib.js`,import.meta.url).href,{name:e?.name})}var xg=Math.max(1,Math.min(2,(globalThis.navigator?.hardwareConcurrency??4)-2)),Sg=new Set,Cg,wg=[],Tg=new Map,Eg=0,e_=1;function t_(){return typeof globalThis.Worker==`function`}function n_(e,t){return t?.aborted?Promise.reject(t.reason??new DOMException(`Raw preview scan aborted`,`AbortError`)):t_()?new Promise((n,r)=>{let i={id:e_++,buffer:e,resolve:n,reject:r,cleanup:()=>t?.removeEventListener(`abort`,a)},a=()=>{let{worker:e}=i;if(e&&Tg.get(e)===i)Tg.delete(e),s_(e);else if(!Sg.delete(i))return;Sg.size||(Cg=void 0),i.cleanup(),r(t?.reason??new DOMException(`Raw preview scan aborted`,`AbortError`)),r_()};t?.addEventListener(`abort`,a,{once:!0}),Sg.add(i),r_()}):Promise.reject(Error(`Raw preview workers are not available`))}function r_(){for(;Sg.size;){let e=i_();if(!e)return;let t=(Cg??=Sg.values()).next().value;Sg.delete(t),Sg.size||(Cg=void 0),t.worker=e;let n={id:t.id,buffer:t.buffer};Tg.set(e,t);try{e.postMessage(n,[t.buffer])}catch(n){Tg.delete(e),s_(e),t.cleanup(),t.reject(n instanceof Error?n:Error(String(n))),r_()}}}function i_(){return wg.pop()||(Eg>=xg?null:a_())}function a_(){let e=new bg;return Eg++,e.addEventListener(`message`,t=>{o_(e,t.data)}),e.addEventListener(`error`,t=>{(function(e,t){let n=Tg.get(e);(n||wg.includes(e))&&(Tg.delete(e),s_(e),n&&(n.cleanup(),n.reject(Error(t.message||`Raw preview worker failed`))),r_())})(e,t)}),e}function o_(e,t){let n=Tg.get(e);n&&n.id===t.id&&(Tg.delete(e),wg.push(e),n.cleanup(),`error`in t?n.reject(Error(t.error)):n.resolve(t.ranges),r_())}function s_(e){let t=wg.indexOf(e);t>=0&&wg.splice(t,1),e.terminate(),Eg--}var c_=1,l_=3,u_=4,d_=5,f_=2,p_={[c_]:1,[l_]:2,[u_]:4,[d_]:8,[f_]:1},m_=256,h_=257,g_=271,__=273,v_=279,y_=513,b_=514,x_=34665,S_=40962,C_=40963,w_=259,T_=254,E_=330,e1=50706,t1=50459,n1=50460,r1=38068,i1=38069,a1=new Set([6,7,34892]),o1=32,s1=512,c1=4096,l1=67108864,u1=64,d1=65536,f1=255,p1=216;function m1(e,t,n){return e.getUint16(t,n)}function h1(e,t,n){return e.getUint32(t,n)}function g1(e){if(e.byteLength<8)return!1;let t=e.getUint16(0);if(t!==18761&&t!==19789)return!1;let n=t===18761;if(m1(e,2,n)!==42)return!1;let r=h1(e,4,n);return!(r===0||r>=e.byteLength)}function _1(e){if(!g1(e))return null;let t=e.getUint16(0)===18761;return{tiffBase:0,littleEndian:t,ifd0Offset:h1(e,4,t)}}function v1(e,t,n,r){let i=t+n;if(i+2>e.byteLength)return[];let a=m1(e,i,r),o=[];for(let n=0;n<a;n++){let a=i+2+n*12;if(a+12>e.byteLength)break;let s=m1(e,a,r),c=m1(e,a+2,r),l=h1(e,a+4,r),u=p_[c];if(!u)continue;let d=l*u,f=a+8,p=d<=4?f:t+h1(e,f,r);o.push({tag:s,type:c,count:l,valueOffset:p,entryOffset:a})}return o}function y1(e,t,n,r){let i=t+n;if(i+2>e.byteLength)return 0;let a=m1(e,i,r),o=i+2+a*12;return o+4>e.byteLength?0:h1(e,o,r)}function b1(e,t,n,r=0){if(t.type===l_&&t.count>r){let i=t.valueOffset+r*2;return i+2>e.byteLength?null:m1(e,i,n)}if(t.type===u_&&t.count>r){let i=t.valueOffset+r*4;return i+4>e.byteLength?null:h1(e,i,n)}if(t.type===c_&&t.count>r){let n=t.valueOffset+r;return n+1>e.byteLength?null:e.getUint8(n)}if(t.type===d_&&t.count>r){let i=t.valueOffset+r*8;if(i+8>e.byteLength)return null;let a=h1(e,i,n),o=h1(e,i+4,n);return o===0?null:Math.round(a/o)}return null}function x1(e,t,n){let r=[];for(let i=0;i<t.count;i++){let a=b1(e,t,n,i);a!==null&&r.push(a)}return r}function S1(e,t){if(t.type!==f_||t.count===0||t.valueOffset+t.count>e.byteLength)return null;let n=[];for(let r=0;r<t.count;r++){let i=e.getUint8(t.valueOffset+r);if(i===0)break;n.push(String.fromCharCode(i))}return n.join(``).trim()}function C1(e,t){return e.find(e=>e.tag===t)}function w1(e,t,n,r){let i=C1(t,n);return i?b1(e,i,r):null}function T1(e,t,n,r){let i=v1(e,t,n,r),a=w1(e,i,m_,r),o=w1(e,i,h_,r);if(a&&o&&a>0&&o>0)return{width:a,height:o};let s=w1(e,i,x_,r);if(!s)return null;let c=v1(e,t,s,r);return a=w1(e,c,S_,r),o=w1(e,c,C_,r),a&&o&&a>0&&o>0?{width:a,height:o}:null}function E1(e,t){let n=null,r=0;for(let i of u0(e,t)){let a=T1(e,t.tiffBase,i,t.littleEndian);if(!a)continue;let o=a.width*a.height;o>r&&(r=o,n=a)}return n}function e0(e,t){let n=C1(e,g_);if(!n)return!1;let r=S1(t,n);return r?r.toUpperCase().includes(`SONY`):!1}function t0(e,t,n){return function(e){return C1(e,e1)!==void 0}(e)?`dng`:e0(e,t)?`arw`:n||null}function n0(e,t){return t+1>=e.byteLength?!1:e.getUint8(t)===f1&&e.getUint8(t+1)===p1}function r0(e){let t=Math.min(e.length,s1);for(let n=0;n<t-1;n++)if(e[n]===f1&&e[n+1]===p1)return n;return 0}function i0(e,t,n,r){return e===null||t===null||!function(e,t,n){return e>=0&&t>2&&e+t<=n}(e,t,n)?null:(n0(r,e),{start:e,length:t})}function a0(e){return e!==null&&a1.has(e)}function o0(e,t,n){if(C1(t,y_)!==void 0||C1(t,t1)!==void 0)return 0;let r=w1(e,t,T_,n);return r===1?1:r!==null&&r&1?2:a0(w1(e,t,w_,n))?3:10}function s0(e,t,n,r){let i=i0(w1(e,t,y_,n),w1(e,t,b_,n),r,e);if(i)return i;let a=i0(w1(e,t,t1,n),w1(e,t,n1,n),r,e);if(a)return a;let o=i0(w1(e,t,r1,n),w1(e,t,i1,n),r,e);if(o)return o;let s=w1(e,t,w_,n),c=C1(t,__),l=C1(t,v_);if(!c||!l)return null;let u=Math.min(c.count,l.count);for(let t=0;t<u;t++){let i=i0(b1(e,c,n,t),b1(e,l,n,t),r,e);if(i&&(a0(s)||n0(e,i.start)))return i}return null}function c0(e,t,n){let r=[...u0(e,t)].sort((n,r)=>{let i=v1(e,t.tiffBase,n,t.littleEndian),a=v1(e,t.tiffBase,r,t.littleEndian);return o0(e,i,t.littleEndian)-o0(e,a,t.littleEndian)}),i=[];for(let a of r){let r=s0(e,v1(e,t.tiffBase,a,t.littleEndian),t.littleEndian,n);r&&i.push(r)}return i.sort((e,t)=>t.length-e.length)}function l0(e,t,n,r){let i=C1(n,E_);return i?x1(e,i,r).filter(e=>e>0):[]}function u0(e,t){let n=[],r=[t.ifd0Offset],i=new Set;for(;r.length>0&&n.length<o1;){let a=r.shift();if(a===void 0||a===0||i.has(a))continue;i.add(a),n.push(a);let o=v1(e,t.tiffBase,a,t.littleEndian);for(let n of l0(e,t.tiffBase,o,t.littleEndian))i.has(n)||r.push(n);let s=w1(e,o,x_,t.littleEndian);s&&!i.has(s)&&r.push(s);let c=y1(e,t.tiffBase,a,t.littleEndian);c&&!i.has(c)&&r.push(c)}return n}function d0(e,t,n){return c0(e,t,n)[0]??null}async function f0(e){try{let t=await createImageBitmap(e),n={width:t.width,height:t.height};return t.close(),n}catch{return null}}function p0(e,t,n,r){return n<=0||r<=0?null:{...e,buffer:t,width:n,height:r,area:n*r}}async function m0(e,t,n,r){let i=await S0(e,{start:t.start,length:Math.min(t.length,d1)},n);r?.throwIfAborted();let a=r0(i),o=dg(new DataView(i.buffer,i.byteOffset+a,i.byteLength-a));if(o&&o.width>0&&o.height>0)return function(e){return ug.has(e.marker)}(o)?p0(t,n,o.width,o.height):null;let s=await C0(e,t,n);r?.throwIfAborted();let c=await f0(s);return r?.throwIfAborted(),c?p0(t,n,c.width,c.height):null}async function h0(e,t,n,r){let i=[];for(let a of t){r?.throwIfAborted();let t=await m0(e,a,n,r);t&&i.push(t)}return i}function g0(e){return Math.max(e.width,e.height)}function _0(e,t){let n=null,r=null;for(let i of e)(!r||i.area>r.area)&&(r=i),t!==void 0&&g0(i)>=t&&(!n||i.area<n.area)&&(n=i);return n??r}function v0(e,t){let n=e.length;for(let r=t+2;r<e.length-1;r++){if(e[r]===f1&&e[r+1]===p1){n=r;break}e[r]===f1&&e[r+1]===217&&(n=r+2)}return n}function y0(e){let t=[];for(let n=0;n<e.length-1;n++){if(e[n]!==f1||e[n+1]!==p1)continue;let r=v0(e,n)-n;r<c1||t.push({start:n,length:r})}return t.sort((e,t)=>t.length-e.length).slice(0,u1)}async function b0(e,t,n){n?.throwIfAborted();let r=await e.slice(0,t).arrayBuffer();if(n?.throwIfAborted(),t_())try{return{segments:await n_(r,n),buffer:new ArrayBuffer(0)}}catch{n?.throwIfAborted();let r=await e.slice(0,t).arrayBuffer();return n?.throwIfAborted(),{segments:y0(new Uint8Array(r)),buffer:r}}return{segments:y0(new Uint8Array(r)),buffer:r}}async function x0(e,t){t?.throwIfAborted();let{segments:n,buffer:r}=await b0(e,Math.min(e.size,l1),t);return h0(e,n,r,t)}async function S0(e,t,n){if(t.start+t.length<=n.byteLength)return new Uint8Array(n,t.start,t.length);let r=e.slice(t.start,t.start+t.length);return new Uint8Array(await r.arrayBuffer())}async function C0(e,t,n){return function(e){var t;let n=r0(e),r=n>0?e.subarray(n):e;return new Blob([((t=new Uint8Array(r.length)).set(r),t)],{type:`image/jpeg`})}(await S0(e,t,n))}function w0(e,t,n=e.byteLength){let r=_1(e);if(!r)return null;let i=t0(v1(e,r.tiffBase,r.ifd0Offset,r.littleEndian),e,t);if(!i)return null;let a=E1(e,r);if(!a)return null;let o=wh(e,r.tiffBase)??void 0,s=d0(e,r,n)!==null;return{width:a.width,height:a.height,format:i,hasPreview:s,exif:o}}function T0(e,t,n=e.byteLength){let r=_1(e);if(!r)return null;let i=t0(v1(e,r.tiffBase,r.ifd0Offset,r.littleEndian),e,t);if(!i)return null;let a=E1(e,r);if(!a)return null;let o=Eh(e,r.tiffBase),s=o?{Orientation:o}:void 0;return{width:a.width,height:a.height,format:i,hasPreview:d0(e,r,n)!==null,exif:s}}async function E0(e,t,n){let r=n?.signal;r?.throwIfAborted();let i=n?.minLongEdge,a=Math.min(e.size,um),o=await e.slice(0,a).arrayBuffer();r?.throwIfAborted();let s=new DataView(o),c=_1(s);if(!c)return null;let l=await h0(e,c0(s,c,e.size),o,r),u=_0(l,i),d=function(e,t){return!e||t===void 0?!1:g0(e)>=t}(u,i);if(t!==void 0&&!d){let t=await x0(e,r);u=_0([...l,...t],i)}if(r?.throwIfAborted(),!u)return null;let f=await C0(e,u,u.buffer);r?.throwIfAborted();let p=T0(s,t,e.size),m=Number(p?.exif?.Orientation),h=f;if(p&&m>=2&&m<=8){let e=new DataView(await f.slice(0,um).arrayBuffer()),t=Ch(e),n=t===null?null:Eh(e,t),r=m>=5&&(p.width-p.height)*(u.width-u.height)<0;if(n===null&&!r){let e=new Uint8Array([255,225,0,34,69,120,105,102,0,0,73,73,42,0,8,0,0,0,1,0,18,1,3,0,1,0,0,0,m,0,0,0,0,0,0,0]);h=new Blob([f.slice(0,2),e,f.slice(2)],{type:`image/jpeg`})}}return{blob:h,width:u.width,height:u.height}}async function ev(e,t,n){return(await E0(e,t,n))?.blob??null}var tv=_a([`blueprint`,`terminal`,`paper`,`polaroid`,`obsidian`,`bauhaus`,`glass`,`minimal`,`retroOs`,`cartoon`,`workbench`,`plum`,`grove`],{name:`themePack`,initState:`paper`});tv.extend(U({key:`gallery.themePack`,fromSnapshot:e=>{if(e===`monochrome`)return tv.enum.minimal;if(e===`neon`||e===`aurora`)return tv.enum.paper;for(let t of Object.values(tv.enum))if(t===e)return t;return tv.enum.paper}}));var nv=Eo(`(prefers-color-scheme: dark)`),rv=_a([`light`,`dark`,`system`],{name:`themeMode`,initState:`dark`});rv.extend(U({key:`gallery.themeMode`,fromSnapshot:e=>{for(let t of Object.values(rv.enum))if(t===e)return t;return rv.enum.dark}}));var iv=F(()=>{let e=rv();return e===`system`?nv()?`dark`:`light`:e},`resolvedThemeMode`),av=m(()=>{rv.set(iv()===`light`?`dark`:`light`)},`themeMode.toggleResolved`),ov=m(()=>{let e=Object.values(tv.enum),t=e[(e.indexOf(tv())+1)%e.length];t&&tv.set(t)},`themePack.cycle`),sv=ga(!0,`defaultShowImageNames`).extend(U(`gallery.showImageNames`)),cv=ga(!1,`minimalShowImageNames`).extend(U(`gallery.minimal.showImageNames`)),lv=()=>tv()===`minimal`?cv:sv,uv=F(()=>lv()(),`showImageNames`).extend(h(()=>({change:(...e)=>lv().set(...e),toggle:()=>lv().toggle(),setTrue:()=>lv().setTrue(),setFalse:()=>lv().setFalse(),reset:()=>lv().reset()}))),dv=ga(!1,`showFileSizes`).extend(U(`gallery.showFileSizes`)),fv=ga(!1,`ignoreExifOrientation`).extend(U(`gallery.ignoreExifOrientation`)),pv=ga(!0,`developRawFullSize`).extend(U(`gallery.developRawFullSize`)),mv=ga(!1,`glassBackgroundAnimation`).extend(U(`gallery.glassBackgroundAnimation`)),hv={default:200,max:1e3,step:10},gv=P(hv.default,`thumbnailCacheMB`).extend(U({key:`gallery.thumbnailCacheMB`,fromSnapshot:e=>typeof e==`number`&&e>=0&&e<=hv.max&&e%hv.step===0?e:hv.default}));async function _v(e,t){let n=t.embeddedPreview,r=await z(E0(e,t.format));if(n?.blob&&r){let e=n.width!==void 0&&n.height!==void 0?n.width*n.height:0;return r.width*r.height>e?r.blob:n.blob}return n?.blob?n.blob:r?.blob??null}async function vv(e,t,n){if(pv()){let t=e.media.viewer();t||O(`inactive image`);let n=await z(t.rawDevelopedFullSize());if(n)return n.blob}return await z(_v(t,n))}var yv=`image/jpeg`,bv=`image/png`,xv=.95;function Sv(e){return typeof ClipboardItem.supports==`function`&&ClipboardItem.supports(e)}function Cv(e){return cm(e?.format)}function wv(e,t,n){if(Cv(n))return!1;let r=t.type.toLowerCase();if(r===yv||r===`image/jpg`||n?.format===`jpeg`)return!0;let i=e.source.name.split(`.`).pop()?.toLowerCase();return i===`jpg`||i===`jpeg`}async function Tv(e,t,n,r){let i=await z(createImageBitmap(e));try{let e=r?Math.min(1,r/Math.max(i.width,i.height)):1,a=Math.max(1,Math.round(i.width*e)),o=Math.max(1,Math.round(i.height*e)),s=new OffscreenCanvas(a,o),c=s.getContext(`2d`);if(!c)throw Error(`Failed to get 2D canvas context`);return c.fillStyle=`#ffffff`,c.fillRect(0,0,a,o),c.imageSmoothingEnabled=!0,c.imageSmoothingQuality=`high`,c.drawImage(i,0,0,a,o),await z(s.convertToBlob(t===yv?{type:t,quality:n}:{type:t}))}finally{i.close()}}function Ev(e,t){return e.type===t?e:new Blob([e],{type:t})}async function ey(e,t){let[n,r]=await z(Promise.all([e.media.file(),e.media.meta()]));if(wv(e,n,r))return t?await z(Tv(n,yv,xv,t)):n;if(Cv(r)){let i=await z(vv(e,n,r));if(i)return t?await z(Tv(i,yv,xv,t)):i}return await z(Tv(n,yv,xv,t))}async function ty(e,t,n){let r=Ev(await z(ey(e,n)),yv);return t===yv?r:Ev(await Tv(r,bv),bv)}async function ny(e,t){let n=navigator.clipboard;if(!n?.write)throw Error(`Clipboard API is not available`);let r=Sv(yv)?yv:bv;if(typeof ClipboardItem.supports==`function`&&!Sv(r))throw Error(`This browser cannot copy images to the clipboard`);await z(n.write([new ClipboardItem({[r]:ty(e,r,t)})]))}var ry=1e4;function iy(e,t){let n=document.createElement(`a`);n.href=e,n.download=t,document.body.appendChild(n),n.click(),document.body.removeChild(n)}async function ay(e){let[t,n]=await z(Promise.all([e.media.file(),e.media.meta()]));if(n&&cm(n.format)){let r=await z(vv(e,t,{...n,format:n.format}));if(r)return{blob:r,filename:function(e){let t=e.lastIndexOf(`.`);return`${t>0?e.slice(0,t):e}.jpg`}(e.source.name)}}return{blob:t,filename:e.source.name}}async function oy(e){try{let{blob:t,filename:n}=await z(ay(e)),r=URL.createObjectURL(t);iy(r,n),setTimeout(()=>URL.revokeObjectURL(r),ry)}catch(e){if(D(e))return;throw e}}var sy=[{ext:`jpg`,label:`JPG`},{ext:`png`,label:`PNG`},{ext:`gif`,label:`GIF`},{ext:`webp`,label:`WebP`},{ext:`svg`,label:`SVG`},{ext:`avif`,label:`AVIF`},{ext:`bmp`,label:`BMP`},{ext:`dng`,label:`DNG`},{ext:`arw`,label:`ARW`},{ext:`cr2`,label:`CR2`},{ext:`nef`,label:`NEF`},{ext:`orf`,label:`ORF`},{ext:`sr2`,label:`SR2`}],cy=_a([`name`,`size`,`date`,`type`,`dimensions`],`sortField`),ly=_a([`asc`,`desc`],`sortOrder`),uy=P(new Set,`filterTypes`),dy=P(``,`searchQuery`),fy=ga(!0,`includeSubfolders`),py=P(0,`filterSizeMin`),my=P(1/0,`filterSizeMax`),hy=F(()=>{let e=0;return uy().size>0&&e++,py()>0&&e++,my()<1/0&&e++,dy()!==``&&e++,e},`filters.imageCount`),gy=F(()=>hy()+Number(!fy()),`filters.activeCount`),_y=F(()=>{let e=py();return e>0?String(Math.round(e/1024)):``},`filters.sizeMinKb`),vy=F(()=>{let e=my();return e<1/0?String(Math.round(e/1024)):``},`filters.sizeMaxKb`),yy=m(e=>{uy.set(t=>{let n=new Set(t);return n.has(e)?n.delete(e):n.add(e),n})},`filters.toggleType`),by=m(()=>{uy.set(new Set)},`filters.clearTypes`),xy=m(()=>{uy.set(new Set),py.set(0),my.set(1/0),dy.set(``),fy.setTrue()},`filters.clear`),Sy=m(e=>{Number.isNaN(e)||py.set(e*1024)},`filters.setSizeMinKb`),Cy=m(e=>{e===null?my.set(1/0):!Number.isNaN(e)&&e>0&&my.set(e*1024)},`filters.setSizeMaxKb`),wy=m(()=>{ly.set(e=>e===`asc`?`desc`:`asc`)},`filters.toggleSortOrder`),Ty=e=>e<1024?`${e} B`:e<1048576?`${(e/1024).toFixed(1)} KB`:`${(e/1048576).toFixed(1)} MB`,Ey=e=>new Date(e).toLocaleDateString(void 0,{year:`numeric`,month:`short`,day:`numeric`}),e2=(e,t,n)=>e&&t?`${e} x ${t}`:n,t2=e=>e===0?``:e===1?`1 image`:`${e} images`,n2=e=>{let t=e.lastIndexOf(`.`),n=t>0?e.slice(Math.max(0,t-4)):e.slice(-6);return e.length<=n.length+4?{head:e,tail:``}:{head:e.slice(0,e.length-n.length),tail:n}},r2=`Orientation`,i2={1:`Normal`,2:`Mirror horizontal`,3:`Rotate 180°`,4:`Mirror vertical`,5:`Mirror horizontal, rotate 270° CW`,6:`Rotate 90° CW`,7:`Mirror horizontal, rotate 90° CW`,8:`Rotate 270° CW`},a2={state:`invalid`,value:0,degrees:0,mirrored:!1,label:`Unknown`,cssImageOrientation:`none`},o2={state:`not_set`,value:0,degrees:0,mirrored:!1,label:`Not set`,cssImageOrientation:`from-image`};function s2(e){if(e===void 0||e.trim()===``)return o2;let t=e.split(`,`)[0]?.trim()??``,n=Number.parseInt(t,10);return!Number.isFinite(n)||n<1||n>8?{...a2,value:Number.isFinite(n)?n:0}:{state:`valid`,value:n,degrees:l2(n),mirrored:u2(n),label:i2[n]??`Unknown`,cssImageOrientation:`from-image`}}function c2(e){return e?s2(e[r2]):o2}function l2(e){switch(e){case 1:case 2:return 0;case 3:case 4:return 180;case 6:case 7:return 90;case 5:case 8:return 270;default:return 0}}function u2(e){switch(e){case 1:case 3:case 6:case 8:return!1;case 2:case 4:case 5:case 7:return!0;default:return!1}}function d2(e){return e.state===`valid`&&(e.degrees===90||e.degrees===270)}function f2(e){return e.state===`valid`&&(e.degrees!==0||e.mirrored)}var p2={6:8,8:6};function m2(e){if(e.state!==`valid`)return e;let t=p2[e.value]??e.value;return s2(String(t))}function h2(e,t,n,r){return r||!d2(c2(n))?{width:e,height:t}:{width:t,height:e}}function g2(e,t,n=!1){if(t||n)return`none`;let r=c2(e);if(r.state===`valid`)return r.cssImageOrientation}async function _2(e,t){if(t.state!==`valid`)return e;let n=t.degrees!==0,r=t.mirrored;if(!n&&!r)return e;let i=e.width,a=e.height,o=t.degrees===90||t.degrees===270,s=o?a:i,c=o?i:a,l=new OffscreenCanvas(s,c),u=l.getContext(`2d`);return u?(u.translate(s/2,c/2),t.degrees!==0&&u.rotate(t.degrees*Math.PI/180),r&&u.scale(-1,1),u.drawImage(e,-i/2,-a/2),e.close(),createImageBitmap(l)):e}var v2=new Map([[0,`No Flash`],[1,`Fired`],[5,`Fired, Return not detected`],[7,`Fired, Return detected`],[8,`On, Did not fire`],[9,`On, Fired`],[13,`On, Return not detected`],[15,`On, Return detected`],[16,`Off, Did not fire`],[20,`Off, Did not fire, Return not detected`],[24,`Auto, Did not fire`],[25,`Auto, Fired`],[29,`Auto, Fired, Return not detected`],[31,`Auto, Fired, Return detected`],[32,`No flash function`],[48,`Off, No flash function`],[65,`Fired, Red-eye reduction`],[69,`Fired, Red-eye reduction, Return not detected`],[71,`Fired, Red-eye reduction, Return detected`],[73,`On, Red-eye reduction`],[77,`On, Red-eye reduction, Return not detected`],[79,`On, Red-eye reduction, Return detected`],[80,`Off, Red-eye reduction`],[88,`Auto, Did not fire, Red-eye reduction`],[89,`Auto, Fired, Red-eye reduction`],[93,`Auto, Fired, Red-eye reduction, Return not detected`],[95,`Auto, Fired, Red-eye reduction, Return detected`]]),y2=new Map([[1,`Uncompressed`],[2,`CCITT 1D`],[3,`T4/Group 3 Fax`],[4,`T6/Group 4 Fax`],[5,`LZW`],[6,`JPEG (old-style)`],[7,`JPEG`],[8,`Adobe Deflate`],[9,`JBIG B&W`],[10,`JBIG Color`],[99,`JPEG`],[262,`Kodak 262`],[32766,`Next`],[32767,`Sony ARW Compressed`],[32769,`Packed RAW`],[32770,`Samsung SRW Compressed`],[32771,`CCIRLEW`],[32772,`Samsung SRW Compressed 2`],[32773,`PackBits`],[32809,`Thunderscan`],[32867,`Kodak KDC Compressed`],[32895,`IT8CTPAD`],[32896,`IT8LW`],[32897,`IT8MP`],[32898,`IT8BL`],[32908,`PixarFilm`],[32909,`PixarLog`],[32946,`Deflate`],[32947,`DCS`],[33003,`Aperio JPEG 2000 YCbCr`],[33005,`Aperio JPEG 2000 RGB`],[34661,`JBIG`],[34676,`SGILog`],[34677,`SGILog24`],[34712,`JPEG 2000`],[34713,`Nikon NEF Compressed`],[34715,`JBIG2 TIFF FX`],[34718,`Microsoft Document Imaging (MDI) Binary Level Codec`],[34719,`Microsoft Document Imaging (MDI) Progressive Transform Codec`],[34720,`Microsoft Document Imaging (MDI) Vector`],[34887,`ESRI Lerc`],[34892,`Lossy JPEG`],[34925,`LZMA2`],[34926,`Zstd`],[34927,`WebP`],[34933,`PNG`],[34934,`JPEG XR`],[65e3,`Kodak DCR Compressed`],[65535,`Pentax PEF Compressed`]]),b2=[`not defined`,`manual`,`normal`,`aperture priority`,`shutter priority`,`program creative`,`high-speed program`,`portrait mode`,`landscape mode`],x2=`GPS Latitude`,S2=`GPS Longitude`,C2=`GPS Latitude Ref`,w2=`GPS Longitude Ref`,T2=`GPS Altitude`;function E2(e){let t=e.trim().split(`/`);if(t.length!==2)return null;let n=Number(t[0]),r=Number(t[1]);return!Number.isFinite(n)||!Number.isFinite(r)?null:{numerator:n,denominator:r}}function e4(e){let t=E2(e);if(!t){let t=Number(e);return Number.isFinite(t)?t:null}return t.denominator===0?null:t.numerator/t.denominator}function t4(e){let t=E2(e);if(!t)return e;if(t.denominator===1)return String(t.numerator);if(t.denominator===0)return e;let n=t.numerator/t.denominator;return Number.isInteger(n)?String(n):e}function n4(e){let t=e[`Aperture Value`]??e.ApertureValue;if(t){let e=e4(t);if(e!==null)return`f/${(1.4142**e).toFixed(1)}`}let n=e.FNumber??e[`F Number`];if(n){let e=t4(n);return e.startsWith(`f/`)?e:`f/${e}`}return``}function r4(e){let t=e[`Exposure Time`]??e.ExposureTime;if(!t)return``;let n=E2(t);if(!n)return t;let{numerator:r,denominator:i}=n;if(i===0)return t;if(r<=i&&r!==0)return`1/${Math.round(i/r)} sec`;let a=r/i;return`${Number.isInteger(a)?a:a.toFixed(1)} sec`}function i4(e){let t=e[`Exposure Mode`]??e.ExposureMode;if(!t)return``;let n=Number.parseInt(t.split(`,`)[0]?.trim()??``,10);return!Number.isFinite(n)||n<0||n>=b2.length?t:b2[n]??t}function a4(e){let t=e.Flash;if(!t)return``;let n=Number.parseInt(t.split(`,`)[0]?.trim()??``,10);return Number.isFinite(n)?v2.get(n)??t:t}function o4(e){let t=e.Compression;if(!t)return``;let n=Number.parseInt(t.split(`,`)[0]?.trim()??``,10);return Number.isFinite(n)?y2.get(n)??String(n):t}function s4(e){let t=e[`Focal Length`]??e.FocalLength;if(!t)return``;let n=e4(t.split(`,`)[0]?.trim()??t);return n===null?t:`${n} mm`}function c4(e){let t=e.trim().split(/\s*,\s*|\s+/);if(t.length>3||t.includes(``))return e;let[n,r=0,i=0]=t.map(e4);if(n===null||r===null||i===null||n<0||r<0||i<0)return e;let a=(n*60+r)*60+i,o=Number(a.toFixed(6)),s=[`${Math.floor(o/3600)}°`,`${Math.floor(o/60)%60}'`,`${(o%60).toFixed(6)}''`],c=Number.isInteger(r)&&Number.isInteger(n)?t.length:3;return s.slice(0,c).join(` `)}function l4(e){let t=e[T2];if(!t)return``;let n=e4(t.split(`,`)[0]?.trim()??t);return n===null?t:`${n} m`}function u4(e){let t=e[x2],n=e[C2]??`N`,r=e[S2],i=e[w2]??`E`;if(!t||!r)return``;let a=c4(t).split(` `).join(`+`),o=c4(r).split(` `).join(`+`);return!a||!o?``:`https://maps.google.com/maps?q=+${n}+${a}+${i}+${o}`}function d4(e,t,n){if(!t)return``;switch(e){case r2:return c2(n).label;case`Aperture Value`:case`ApertureValue`:case`FNumber`:case`F Number`:return n4(n)||t4(t);case`Exposure Time`:case`ExposureTime`:return r4(n)||t;case`Exposure Mode`:case`ExposureMode`:return i4(n)||t;case`Flash`:return a4(n)||t;case`Compression`:return o4(n)||t;case`Focal Length`:case`FocalLength`:return s4(n)||t;case x2:case S2:return c4(t);case T2:return l4(n)||t;default:return t.includes(`/`)?t4(t):t}}function f4(e){if(!e)return[];let t=[],n=e.Make,r=e.Model;(n||r)&&t.push({label:`Camera`,value:[n,r].filter(Boolean).join(` `)});let i=r4(e);i&&t.push({label:`Exposure`,value:i});let a=n4(e);a&&t.push({label:`Aperture`,value:a});let o=e.ISO??e.ISOSpeedRatings;o&&t.push({label:`ISO`,value:o.split(`,`)[0]?.trim()??o});let s=a4(e);s&&t.push({label:`Flash`,value:s});let c=s4(e);c&&t.push({label:`Focal Length`,value:c});let l=i4(e);l&&t.push({label:`Exposure Mode`,value:l});let u=c2(e);u.state===`valid`&&t.push({label:`Orientation`,value:u.label});let d=u4(e);if(d){let n=e[C2]??``,r=e[w2]??``,i=e[x2],a=e[S2],o=i&&a?`${n} ${c4(i)}, ${r} ${c4(a)}`:`View on map`;t.push({label:`GPS`,value:o,href:d})}let f=l4(e);return f&&t.push({label:`Altitude`,value:f}),t}var p4=new Set([`Make`,`Model`,`Exposure Time`,`ExposureTime`,`FNumber`,`F Number`,`Aperture Value`,`ApertureValue`,`ISO`,`ISOSpeedRatings`,`Flash`,`Focal Length`,`FocalLength`,`Exposure Mode`,`ExposureMode`,`Compression`,r2,x2,S2,C2,w2,T2]),m4=0x66747970,h4=0x6d657461,g4=0x69707270,_4=0x6970636f,v4=0x69737065,y4=0x61766966,b4=0x61766973,x4=8;function S4(e){if(e.byteLength<16)return!1;let t=e.getUint32(0);if(t<16||t>e.byteLength||e.getUint32(4)!==m4)return!1;let n=e.getUint32(8);if(n===y4||n===b4)return!0;for(let n=16;n+4<=t;n+=4){let t=e.getUint32(n);if(t===y4||t===b4)return!0}return!1}function C4(e,t,n){if(t+8>n)return 0;let r=e.getUint32(t);if(r===0)return n;if(r===1){if(t+16>n)return 0;let r=e.getUint32(t+8),i=e.getUint32(t+12);return r===0?t+i:0}return t+r}function w4(e,t){return e.getUint32(t)===1?16:8}function T4(e,t,n){if(t+12>n)return null;let r=e.getUint32(t+4),i=e.getUint32(t+8);return r===0||i===0?null:{width:r,height:i}}function E4(e,t,n,r=0){if(r>x4)return null;let i=t;for(;i+8<=n;){let t=e.getUint32(i+4),a=C4(e,i,n);if(a<=i||a>n)return null;let o=w4(e,i),s=i+o;if(t===v4)return T4(e,s,a);if(t===h4||t===g4||t===_4){let n=E4(e,t===h4?s+4:s,a,r+1);if(n)return n}i=a}return null}function e3(e){if(!S4(e))return null;let t=E4(e,0,e.byteLength);return t?{...t,format:`avif`}:null}function t3(e){if(e.byteLength<26||e.getUint8(0)!==66||e.getUint8(1)!==77)return null;if(e.getUint32(14,!0)===12){let t=e.getUint16(18,!0),n=e.getUint16(20,!0);return t>0&&n>0?{width:t,height:n}:null}let t=e.getInt32(18,!0),n=Math.abs(e.getInt32(22,!0));return t>0&&n>0?{width:t,height:n}:null}function n3(e){if(e.byteLength<10)return null;let t=e.getUint8(0)===71&&e.getUint8(1)===73&&e.getUint8(2)===70&&e.getUint8(3)===56&&e.getUint8(4)===55&&e.getUint8(5)===97,n=e.getUint8(0)===71&&e.getUint8(1)===73&&e.getUint8(2)===70&&e.getUint8(3)===56&&e.getUint8(4)===57&&e.getUint8(5)===97;if(!t&&!n)return null;let r=e.getUint16(6,!0),i=e.getUint16(8,!0);return r>0&&i>0?{width:r,height:i}:null}var r3=12,i3=16,a3=20,o3=0x49484452;function s3(e){if(e.byteLength<24||e.getUint32(0)!==0x89504e47||e.getUint32(4)!==0xd0a1a0a||e.getUint32(r3)!==o3)return null;let t=e.getUint32(i3),n=e.getUint32(a3);return t===0||n===0?null:{width:t,height:n}}var c3=4096;function l3(e){let t=e.trim().match(/^(\d+(?:\.\d+)?)(px)?$/);return t?parseFloat(t[1]):null}function u3(e){let t=e.trim().split(/[\s,]+/);if(t.length!==4)return null;let n=parseFloat(t[2]),r=parseFloat(t[3]);return!isFinite(n)||!isFinite(r)||n<=0||r<=0?null:{width:Math.round(n),height:Math.round(r)}}function d3(e){let t=e.indexOf(`<svg`);if(t===-1)return null;let n=t+4,r=!1,i=``;for(;n<e.length;){let a=e[n];if(r)a===i&&(r=!1);else if(a===`"`||a===`'`)r=!0,i=a;else if(a===`>`)return e.slice(t+4,n);n++}return null}function f3(e){return e.slice(0,c3).text().then(e=>{let t=d3(e);if(!t)return null;let n=t.match(/\bwidth\s*=\s*["']([^"']*)["']/),r=t.match(/\bheight\s*=\s*["']([^"']*)["']/),i=t.match(/\bviewBox\s*=\s*["']([^"']*)["']/),a=n?l3(n[1]):null,o=r?l3(r[1]):null;return a!==null&&o!==null?{width:Math.round(a),height:Math.round(o)}:i?u3(i[1]):null})}var p3=12;function m3(e){if(e.byteLength<30||e.getUint32(0)!==0x52494646||e.getUint32(8)!==0x57454250)return null;let t=e.getUint32(p3);if(t===0x56503820){if(e.byteLength<30||e.getUint8(23)!==157||e.getUint8(24)!==1||e.getUint8(25)!==42)return null;let t=e.getUint8(26)|e.getUint8(27)<<8,n=e.getUint8(28)|e.getUint8(29)<<8,r=t&16383,i=n&16383;return r>0&&i>0?{width:r,height:i}:null}if(t===0x5650384c){if(e.byteLength<25||e.getUint8(20)!==47)return null;let t=e.getUint32(21,!0);return{width:(t&16383)+1,height:(t>>14&16383)+1}}return t===0x56503858?e.byteLength<30?null:{width:(e.getUint8(24)|e.getUint8(25)<<8|e.getUint8(26)<<16)+1,height:(e.getUint8(27)|e.getUint8(28)<<8|e.getUint8(29)<<16)+1}:null}var h3=.9;function g3(e){if(!e)return;let t=e.toLowerCase().split(`.`).pop();switch(t){case`dng`:case`arw`:case`cr2`:case`nef`:case`orf`:case`sr2`:return t}}function _3(e,t){return e}function v3(e){return e.byteLength<4?`unknown`:e.getUint32(0)===0x89504e47?`png`:e.getUint16(0)===65496?`jpeg`:e.getUint8(0)===71&&e.getUint8(1)===73&&e.getUint8(2)===70?`gif`:e.byteLength>=12&&e.getUint32(0)===0x52494646&&e.getUint32(8)===0x57454250?`webp`:e.getUint8(0)===66&&e.getUint8(1)===77?`bmp`:`unknown`}function y3(e){return e.type.toLowerCase()===`image/svg+xml`}function b3(e){return e?{Orientation:e}:void 0}async function x3(e,t){let n=await e.slice(0,lm).arrayBuffer(),r=new DataView(n),i=v3(r);if(i===`jpeg`){let n=dm(e.size),r=await e.slice(0,n).arrayBuffer(),i=new DataView(r),a=fg(i);if(a){let e=Ch(i),n=vg(i),r=n?{blob:n}:void 0;return _3({width:a.width,height:a.height,format:`jpeg`,isProgressive:a.isProgressive,hasExifThumbnail:r!==void 0,exif:e===null?void 0:b3(Eh(i,e)),embeddedPreview:r},t?.filename)}}if(i===`png`){let n=dm(e.size),r=await e.slice(0,n).arrayBuffer(),i=new DataView(r),a=s3(i);if(a){let e=bh(i);return _3({...a,format:`png`,isProgressive:!1,hasExifThumbnail:!1,exif:e===null?void 0:b3(Eh(i,e))},t?.filename)}}if(i===`gif`){let e=n3(r);if(e)return _3({...e,format:`gif`,isProgressive:!1,hasExifThumbnail:!1},t?.filename)}if(i===`webp`){let n=dm(e.size),r=await e.slice(0,n).arrayBuffer(),i=new DataView(r),a=m3(i);if(a){let e=xh(i);return _3({...a,format:`webp`,isProgressive:!1,hasExifThumbnail:!1,exif:e===null?void 0:b3(Eh(i,e))},t?.filename)}}if(i===`bmp`){let e=t3(r);if(e)return _3({...e,format:`bmp`,isProgressive:!1,hasExifThumbnail:!1},t?.filename)}let a=e3(r);if(a)return _3({...a,isProgressive:!1,hasExifThumbnail:!1},t?.filename);if(g1(r)){let n=T0(r,g3(t?.filename),e.size);if(n)return _3({width:n.width,height:n.height,format:n.format,isProgressive:!1,hasExifThumbnail:n.hasPreview,exif:n.exif},t?.filename)}if(y3(e)||E3(r)){let n=await f3(e);if(n)return _3({...n,format:`svg`,isProgressive:!1,hasExifThumbnail:!1},t?.filename)}return null}async function S3(e,t){let n=await e.slice(0,lm).arrayBuffer(),r=new DataView(n),i=v3(r);if(i===`jpeg`){let n=dm(e.size),r=await e.slice(0,n).arrayBuffer(),i=new DataView(r),a=fg(i);if(a){let e=eg(i)??void 0,n=vg(i),r=n?{blob:n}:void 0;return _3({width:a.width,height:a.height,format:`jpeg`,isProgressive:a.isProgressive,hasExifThumbnail:r!==void 0,exif:e,embeddedPreview:r},t?.filename)}}if(i===`png`){let n=dm(e.size),r=await e.slice(0,n).arrayBuffer(),i=new DataView(r),a=s3(i);if(a){let e=bh(i),n=e===null?void 0:wh(i,e)??void 0;return _3({...a,format:`png`,isProgressive:!1,hasExifThumbnail:!1,exif:n},t?.filename)}}if(i===`gif`){let e=n3(r);if(e)return _3({...e,format:`gif`,isProgressive:!1,hasExifThumbnail:!1},t?.filename)}if(i===`webp`){let n=dm(e.size),r=await e.slice(0,n).arrayBuffer(),i=new DataView(r),a=m3(i);if(a){let e=xh(i),n=e===null?void 0:wh(i,e)??void 0;return _3({...a,format:`webp`,isProgressive:!1,hasExifThumbnail:!1,exif:n},t?.filename)}}if(i===`bmp`){let e=t3(r);if(e)return _3({...e,format:`bmp`,isProgressive:!1,hasExifThumbnail:!1},t?.filename)}let a=e3(r);if(a)return _3({...a,isProgressive:!1,hasExifThumbnail:!1},t?.filename);if(g1(r)){let n=w0(r,g3(t?.filename),e.size);if(n){let r=Math.max(n.width,n.height),i=await E0(e,n.format,{signal:t?.signal,minLongEdge:Math.round(r*h3)});return _3({width:n.width,height:n.height,format:n.format,isProgressive:!1,hasExifThumbnail:n.hasPreview||i!==null,exif:n.exif,embeddedPreview:i?{blob:i.blob,width:i.width,height:i.height}:void 0},t?.filename)}}if(y3(e)||E3(r)){let n=await f3(e);if(n)return _3({...n,format:`svg`,isProgressive:!1,hasExifThumbnail:!1},t?.filename)}return null}var C3=new Uint8Array([60,115,118,103]),w3=new Uint8Array([60,63,120,109,108]),T3=256;function E3(e){let t=0;for(e.byteLength>=3&&e.getUint8(0)===239&&e.getUint8(1)===187&&e.getUint8(2)===191&&(t=3);t<e.byteLength;){let n=e.getUint8(t);if(n!==32&&n!==9&&n!==10&&n!==13)break;t++}let n=Math.min(t+T3,e.byteLength);for(let r=t;r<=n-4;r++){if(e.getUint8(r)===C3[0]&&e.getUint8(r+1)===C3[1]&&e.getUint8(r+2)===C3[2]&&e.getUint8(r+3)===C3[3])return!0;if(r<=n-5&&e.getUint8(r)===w3[0]&&e.getUint8(r+1)===w3[1]&&e.getUint8(r+2)===w3[2]&&e.getUint8(r+3)===w3[3]&&e.getUint8(r+4)===w3[4]){for(let t=r+5;t<=Math.min(r+200,n)-4;t++)if(e.getUint8(t)===C3[0]&&e.getUint8(t+1)===C3[1]&&e.getUint8(t+2)===C3[2]&&e.getUint8(t+3)===C3[3])return!0}}return!1}var e6=`/9j/4QAiRXhpZgAATU0AKgAAAAgAAQESAAMAAAABAAYAAAAAAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAABAAIDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAj/xAAbEAEAAAcAAAAAAAAAAAAAAAAAAQMFBjV0sv/EABUBAQEAAAAAAAAAAAAAAAAAAAUJ/8QAGxEAAAcBAAAAAAAAAAAAAAAAAAECBAU1c7L/2gAMAwEAAhEDEQA/AIHuHP1LZm9xAU2galpmjkgBNWbrRfRj/9k=`,t6=null;async function n6(){try{let e=Uint8Array.from(atob(e6),e=>e.charCodeAt(0)),t=await createImageBitmap(new Blob([e],{type:`image/jpeg`}),{imageOrientation:`none`}),n=t.width===1&&t.height===2;return t.close(),n}catch{return!1}}var r6=0x6000000,i6=16384,a6=1.15,o6=[192,256,384,512,768,1024,1536,2048];function s6(e,t){return e*t/1e6}function c6(e,t){return e*t*4}function l6(e){return Math.max(e.width,e.height)}function u6(e){let t=Math.max(1,Math.ceil(e));for(let e of o6)if(t<=e)return e;return o6[o6.length-1]}function d6(e,t,n){return n===`cover`?Math.max(t.width/e.width,t.height/e.height):Math.min(t.width/e.width,t.height/e.height)}function f6(e,t,n){let r=Math.min(d6(e,t,n),1);return{width:Math.max(1,Math.round(e.width*r)),height:Math.max(1,Math.round(e.height*r))}}function p6(e,t){return c6(e.width,e.height)*(1+t)<=r6}function m6(e,t,n){let r=Math.max(1,n),i=i6,a=Math.min(e.width,t.width,r,i),o=Math.min(e.height,t.height,r,i),s=e.width/e.height;return a/o>s?a=Math.max(1,Math.round(o*s)):o=Math.max(1,Math.round(a/s)),a=Math.min(a,t.width,r,i),o=Math.min(o,t.height,r,i),{width:Math.max(1,a),height:Math.max(1,o)}}function h6(e,t){let n=Math.max(1,e),r=Math.max(1,Math.ceil(t)),i=[4,5,6,7,8].map(e=>Math.max(1,Math.round(n*e/8)));for(let e of i)if(e>=r)return e;return n}function g6(e,t){let n=s6(e.width,e.height);if(n<=t)return e;let r=Math.sqrt(t/n);return{width:Math.max(1,Math.round(e.width*r)),height:Math.max(1,Math.round(e.height*r))}}function _6(e,t,n){let r=Math.max(1,n.zoom??1),i=n.preloadCount??0,a=l6(f6(e,t,`contain`)),o=l6(e);if(a>=o&&p6(e,i))return`original`;let s=function(e,t){let n=l6(e),r=Math.min(1,t/n);return{width:Math.max(1,Math.round(e.width*r)),height:Math.max(1,Math.round(e.height*r))}}(e,h6(o,a));return s=g6(s,24),s=m6(s,e,n.panelLongEdge),l6(s)>=o&&p6(e,i)?`original`:(r>1&&p6(e,i),s)}function v6(e,t,n){let r=Math.max(1,n.zoom??1),i=n.preloadCount??0;if(d6(e,t,n.objectFit)>=1)return`original`;if(r>1.001)return _6(e,t,n);let a=f6(e,t,n.objectFit),o=l6(a);return l6(e)/o<=1.5&&p6(e,i)||n.slotKind===`lightbox`&&s6(e.width,e.height)<=4||a.width*a.height>=e.width*e.height*.7?`original`:g6(m6(a,e,n.panelLongEdge),24)}var y6=2;function b6(e,t){if(e?.aborted){for(let e of t)e.close();throw e.reason??new DOMException(`Bitmap decode aborted`,`AbortError`)}}async function x6(e,t,n){let r=e,i=0;for(;l6({width:r.width,height:r.height})/l6(t)>y6&&i<8;){i+=1;let e=Math.max(t.width,Math.round(r.width/y6)),a=Math.max(t.height,Math.round(r.height/y6)),o=await createImageBitmap(r,{resizeWidth:e,resizeHeight:a,resizeQuality:`medium`});b6(n,[r,o]),r.close(),r=o}if(r.width===t.width&&r.height===t.height)return r;let a=await createImageBitmap(r,{resizeWidth:t.width,resizeHeight:t.height,resizeQuality:`medium`});return b6(n,[r,a]),r.close(),a}function S6(e){return{width:e.height,height:e.width}}var C6=[8,4,2];function w6(e,t){for(let n of C6){let r={width:Math.ceil(e.width/n),height:Math.ceil(e.height/n)};if(r.width>=t.width&&r.height>=t.height)return r}return null}async function T6(e){let{width:t,height:n}=e.visibleRect??{width:e.codedWidth,height:e.codedHeight},r=new Uint8ClampedArray(t*n*4);return await e.copyTo(r,{format:`RGBA`}),createImageBitmap(new ImageData(r,t,n))}async function E6(e,t,n){if(t?.format!==`jpeg`||typeof ImageDecoder>`u`)return null;let r=w6(t,n);if(!r)return null;let i=null;try{i=new ImageDecoder({data:e.stream(),type:`image/jpeg`,desiredWidth:r.width,desiredHeight:r.height});let{image:n}=await i.decode();try{let e=f2(c2(t.exif))?await T6(n):await createImageBitmap(n);return e.width!==r.width||e.height!==r.height?(e.close(),null):e}finally{n.close()}}catch{return null}finally{i?.close()}}async function eb(e,t,n){let{ignoreExifOrientation:r,target:i,signal:a}=n;if(t?.format===`svg`&&typeof Image<`u`){b6(a,[]);let n=URL.createObjectURL(e);try{let e=new Image;e.src=n,await e.decode(),b6(a,[]);let{width:r,height:o}=i??t,s=new OffscreenCanvas(r,o),c=s.getContext(`2d`);if(!c)throw Error(`Failed to get SVG canvas context`);return c.drawImage(e,0,0,r,o),{bitmap:s.transferToImageBitmap(),orientationBaked:!1,browserOriented:!1}}finally{URL.revokeObjectURL(n)}}let o=c2(t?.exif),s=f2(o),c=d2(o);if(i){let n=c&&!r?S6(i):i,l=await E6(e,t,n);if(l){b6(a,[l]);let e=await x6(l,n,a);return!s||r?{bitmap:e,orientationBaked:!1,browserOriented:!1}:(e=await _2(e,o),b6(a,[e]),{bitmap:e,orientationBaked:!0,browserOriented:!1})}}let l=s&&await(t6??=n6()),u=i&&c&&(l?r:!r)?S6(i):i,d=await createImageBitmap(e,{imageOrientation:`none`,resizeQuality:`medium`,...u&&{resizeWidth:u.width,resizeHeight:u.height}});return b6(a,[d]),u&&(d=await x6(d,u,a)),s?l?r?(d=await _2(d,m2(o)),b6(a,[d]),{bitmap:d,orientationBaked:!1,browserOriented:!1}):{bitmap:d,orientationBaked:!0,browserOriented:!0}:r?{bitmap:d,orientationBaked:!1,browserOriented:!1}:(d=await _2(d,o),b6(a,[d]),{bitmap:d,orientationBaked:!0,browserOriented:!1}):{bitmap:d,orientationBaked:!1,browserOriented:!1}}async function tb(e,t,n,r,i){let{bitmap:a,browserOriented:o}=await eb(e,n,{ignoreExifOrientation:r,target:t,signal:i}),s=document.createElement(`canvas`);if(s.width=a.width,s.height=a.height,o){let e=s.getContext(`2d`);if(!e)throw a.close(),Error(`Failed to get 2D canvas context`);try{e.drawImage(a,0,0)}finally{a.close()}return s}let c=s.getContext(`bitmaprenderer`);if(!c)throw a.close(),Error(`Failed to get bitmaprenderer context`);return c.transferFromImageBitmap(a),s}function nb(e){e.width=0,e.height=0}function rb(e){return e.reason??new DOMException(`Task aborted`,`AbortError`)}function ib(e){if(e.reason instanceof Error)return e.reason;let t=Error(String(e.reason??`thumbnail request aborted`));return t.name=`AbortError`,t}function ab(e){if(e?.aborted)throw ib(e)}function ob(e){return e instanceof Error&&e.name===`AbortError`}var sb=function(e){let t=0,n=[],r=r=>new Promise((i,a)=>{if(r?.aborted){a(rb(r));return}if(t<e){t+=1,i();return}let o=()=>{let e=n.indexOf(s);e>=0&&n.splice(e,1),a(rb(r))},s=()=>{r?.removeEventListener(`abort`,o),t+=1,i()};r?.addEventListener(`abort`,o,{once:!0}),n.push(s)}),i=()=>{--t,n.shift()?.()};return async(e,t)=>{await r(t);try{return await e()}finally{i()}}}(globalThis.navigator?.hardwareConcurrency??4),cb=new Set([`png`,`gif`,`webp`,`bmp`,`svg`,`avif`]);async function lb(e,t,n,r,i=!1,a,o=!1){if(a?.aborted)throw e.close(),ib(a);let{width:s,height:c}=e,l=Math.min(t/s,t/c,1),u=Math.max(1,Math.round(s*l)),d=Math.max(1,Math.round(c*l)),f=new OffscreenCanvas(u,d),p=f.getContext(`2d`);if(!p)throw e.close(),Error(`Failed to get 2D canvas context`);try{o||(p.fillStyle=`#ffffff`,p.fillRect(0,0,u,d)),p.drawImage(e,0,0,u,d)}finally{e.close()}ab(a);let m=o?`image/webp`:`image/jpeg`,h=await f.convertToBlob({type:m,quality:n});return ab(a),{url:URL.createObjectURL(h),width:u,height:d,source:r,orientationBaked:i}}async function ub(e,t,n,r,i,a){ab(a);let o,s;if(r){let e=h2(r.width,r.height,r.exif,i);if(e.width>t||e.height>t){let n=Math.min(t/e.width,t/e.height);o={width:Math.max(1,Math.round(e.width*n)),height:Math.max(1,Math.round(e.height*n))}}}try{s=await sb(()=>eb(e,r,{ignoreExifOrientation:i,target:o,signal:a}),a)}catch(e){throw ob(e)?e:a?.aborted?ib(a):Error(`Failed to decode image: ${e instanceof Error?e.message:String(e)}`)}let{bitmap:c,orientationBaked:l}=s;if(a?.aborted)throw c.close(),ib(a);return lb(c,t,n,`generated`,l,a,r!==null&&cb.has(r.format))}async function db(e,t,n,r,i,a,o){if(!e)return null;let s,c;try{ab(a);let l=await createImageBitmap(e);if(a?.aborted)throw l.close(),ib(a);let{width:u,height:d}=l;if(!(c=u>=t||d>=t)&&!o)return l.close(),null;let f=!1;if(!i){let e=c2(r?.exif);if(e.state===`valid`&&(e.degrees!==0||e.mirrored)){if(l=await _2(l,e),a?.aborted)throw l.close(),ib(a);f=!0}}s=await lb(l,t,n,`exif`,f,a)}catch(e){if(ob(e))throw e;return null}if(c)return s;try{o(s)}catch(e){throw hb(s),e}return null}async function fb(e,t,n,r,i,a,o){ab(a);let s=r?.embeddedPreview?.blob??await yg(e);return ab(a),db(s,t,n,r,i,a,o)}async function pb(e,t,n,r,i,a){let o=cm(r?.format)?r.format:void 0;ab(a);let s=r?.embeddedPreview?.blob??await ev(e,o,{minLongEdge:t,signal:a});if(ab(a),!s)return null;let c=await x3(s);ab(a);let{bitmap:l,orientationBaked:u}=await eb(s,c,{ignoreExifOrientation:i,signal:a});return lb(l,t,n,`exif`,u,a)}async function mb(e,t,n){let r=n?.maxSize??300,i=n?.quality??.75,a=n?.ignoreExifOrientation??!1,o=n?.signal;if(ab(o),t?.format===`jpeg`){let s=await fb(e,r,i,t,a,o,n?.onPreview);if(s)return s}if(function(e){return cm(e?.format)}(t)){let n=await pb(e,r,i,t,a,o);if(n)return n;throw Error(`No embedded preview found in RAW file`)}return ub(e,r,i,t,a,o)}function hb(e){URL.revokeObjectURL(e.url)}function gb(e){return new Worker(new URL(`rawDevelop.worker-QzXxbFZC.js`,import.meta.url).href,{name:e?.name})}var _b=.92,vb=3,yb={useCameraWb:!0,useCameraMatrix:1,outputColor:1,outputBps:8,userQual:3,userFlip:0},bb=null,xb=null,Sb=[];function Cb(e){return e.worker}function wb(e){let t=e.instance;t&&(Cb(t).terminate(),e.instance=null)}function Tb(){return new DOMException(`Raw develop aborted`,`AbortError`)}function Eb(e){let t=()=>{},n=new Promise((e,n)=>{t=n});n.catch(()=>{});let r=e=>{t(Error(`LibRaw worker crashed: `+e))},i=e=>{r(e.message||e.type)},a=()=>{r(`messageerror`)};return e.addEventListener(`error`,i),e.addEventListener(`messageerror`,a),{failure:n,stop:()=>{e.removeEventListener(`error`,i),e.removeEventListener(`messageerror`,a)}}}function e8(e,t,n){return t.aborted?Promise.reject(Tb()):new Promise((r,i)=>{let a=!1,o=e=>{a||(a=!0,t.removeEventListener(`abort`,s),e())},s=()=>o(()=>i(Tb())),c=e=>{o(()=>i(e instanceof Error?e:Error(String(e))))};t.addEventListener(`abort`,s,{once:!0}),n&&n.then(()=>{},c),e.then(e=>o(()=>r(e)),c)})}var t8=null,n8=1,r8=new Map;function i8(){if(!t8){let e=new gb;e.addEventListener(`message`,e=>{let t=r8.get(e.data.id);t&&(r8.delete(e.data.id),`error`in e.data?t.reject(Error(e.data.error)):t.resolve(e.data.blob))}),t8=e}return t8}function a8(e,t,n,r,i,a){let o=i8(),s=n8++;return new Promise((c,l)=>{if(i.aborted){l(Tb());return}let u=()=>{r8.delete(s),l(Tb())};i.addEventListener(`abort`,u,{once:!0}),r8.set(s,{resolve:e=>{i.removeEventListener(`abort`,u),c(e)},reject:e=>{i.removeEventListener(`abort`,u),l(e)}});let d={id:s,rgb:e,width:t,height:n,quality:_b,degrees:r.degrees,mirrored:r.mirrored,maxDimension:a};o.postMessage(d,[e])})}function o8(e){return!!e&&e.data instanceof Uint8Array&&e.width>0&&e.height>0}function s8(e){let t=e.colors>0?e.colors:3,n=e.width*e.height*t;if(Math.min(e.dataSize,e.data.byteLength)<n||t!==3)return null;if(e.data.byteOffset===0&&e.data.buffer.byteLength===n&&e.data.buffer instanceof ArrayBuffer)return e.data.buffer;let r=e.data.slice(0,n).buffer;return r instanceof ArrayBuffer?r:null}function c8(e,t){return e===void 0||t===void 0||!Number.isFinite(e)||!Number.isFinite(t)||e<=0||t<=0?!1:e<=Math.floor(t/2)}function l8(e,t){if(t)return{degrees:0,mirrored:!1};let n=c2(e);return n.state===`valid`?{degrees:l2(n.value),mirrored:u2(n.value)}:{degrees:0,mirrored:!1}}async function u8(e,t,n){let{default:r}=await(bb||=o(()=>import(`./dist-DJ3X41b-.js`),[],import.meta.url));if(t.aborted)throw Tb();let i=new r;e.instance=i;let a=Eb(Cb(i));try{let e=new Uint8Array(await e8(n.source.arrayBuffer(),t,a.failure));await e8(i.open(e,{...yb,halfSize:c8(n.maxDimension,n.sourceLongEdge)}),t,a.failure);let r=await e8(i.imageData(),t,a.failure);if(!o8(r))return null;let o=s8(r);if(!o)return null;let s=await a8(o,r.width,r.height,n.orientation,t,n.maxDimension),c=n.orientation.degrees===90||n.orientation.degrees===270,l=c?r.height:r.width,u=c?r.width:r.height,d=Math.max(l,u),f=n.maxDimension?Math.min(d,n.maxDimension):d,p=d>0?f/d:1;return{blob:s,width:Math.max(1,Math.round(l*p)),height:Math.max(1,Math.round(u*p))}}finally{a.stop()}}function d8(){for(;Sb.length>0;){let e=Sb.shift();if(e.releaseQueueAbort?.(),e.externalSignal?.aborted)e.reject(Tb());else return e}return null}function f8(){if(xb)for(let[e,t]of xb.entries()){if(t.abort!==null)continue;let n=d8();if(!n)return;p8(e,n)}}async function p8(e,t){let n=xb;if(!n){t.reject(Error(`Raw develop pool is not available`));return}let r=n[e],i=new AbortController;r.abort=i;let a=()=>{r.abort===i&&i.abort()};t.externalSignal?.addEventListener(`abort`,a,{once:!0});try{let e=await u8(r,i.signal,t);t.resolve(e)}catch(e){if(e instanceof DOMException&&e.name===`AbortError`){t.reject(e);return}t.reject(e instanceof Error?e:Error(String(e)))}finally{t.externalSignal?.removeEventListener(`abort`,a),r.abort===i&&(r.abort=null,wb(r)),f8()}}function m8(e){if(e.externalSignal?.aborted){e.reject(Tb());return}let{externalSignal:t}=e;if(t){let n=()=>{let t=Sb.indexOf(e);t!==-1&&(Sb.splice(t,1),e.reject(Tb()))};t.addEventListener(`abort`,n,{once:!0}),e.releaseQueueAbort=()=>t.removeEventListener(`abort`,n)}Sb.push(e),f8()}function h8(e,t,n,r,i){return xb||=Array.from({length:vb},()=>({instance:null,abort:null})),new Promise((a,o)=>{m8({source:e,orientation:t,externalSignal:n,maxDimension:r,sourceLongEdge:i,resolve:a,reject:o})})}async function g8(e,t){if(!(typeof Worker<`u`&&typeof OffscreenCanvas<`u`&&typeof crossOriginIsolated<`u`&&crossOriginIsolated))return null;let n=l8(t?.exif,t?.ignoreOrientation??!1);try{return await h8(e,n,t?.signal,t?.maxDimension,t?.sourceLongEdge)}catch(e){if(e instanceof DOMException&&e.name===`AbortError`)throw e;return console.error(`RAW develop failed:`,e),null}}function _8(e){return e instanceof Error?e:new DOMException(String(e),`AbortError`)}function v8(e,t,n=e=>e()){let r=new Set,i=0,a=0,o,s=()=>(o??=r.values()).next().value;function c(){for(;i<t&&r.size;){let e=n(s,r,a);if(!e)break;e.grant()}}class l{signal;priority;cost;candidates;resolve;reject;released=!1;constructor(e,t,n,r,i,a){this.signal=e,this.priority=t,this.cost=n,this.candidates=r,this.resolve=i,this.reject=a}handleEvent(){r.has(this)?this.cancel(this.signal.reason):this.release()}remove(){this.candidates?.delete(this);let e=r.delete(this);return r.size||(o=void 0),e}cancel(e){this.remove()&&(this.detach(),this.reject(_8(e)))}grant(){this.remove()&&(i++,a+=this.cost,this.resolve({start:()=>this.detach(),release:()=>this.release()}))}detach(){this.signal.removeEventListener(`abort`,this)}release(){this.released||(this.released=!0,this.detach(),i--,a=i?Math.max(0,a-this.cost):0,c())}}return{acquire:function(e,t,n=0,i){return new Promise((a,o)=>{if(e.aborted)return o(_8(e.reason));let s=new l(e,t,n,i,a,o);e.addEventListener(`abort`,s,{once:!0}),r.add(s),i?.add(s),c()})},shutdown:function(){for(let t of r)t.cancel(`${e} queue shut down`)},waiting:r}}var y8=32,b8=v8(`Bitmap decode`,2,(e,t,n)=>{let r;for(let e of t)if(!(n+e.cost>y8)){if(e.priority===`current`)return e;(!r||r.priority===`preload`&&e.priority===`zoom`)&&(r=e)}return r});function x8(e,t,n){if(!e.aborted&&t===`current`)for(let e of b8.waiting)e.priority!==`current`&&e.cancel(`bitmap decode preempted`);return b8.acquire(e,t,n)}b8.shutdown;var S8=new Uint8Array([0,0,0,24,102,116,121,112,104,101,105,99]),C8=null;async function w8(){if(typeof createImageBitmap!=`function`)return!1;let e=new Blob([S8],{type:`image/heic`});try{return(await createImageBitmap(e)).close(),!0}catch{return!1}}var T8=P(null,`format.heicDecodeSupported`),E8=m(async()=>{if(T8()!==null)return;C8||=w8();let e=await z(C8);T8()===null&&T8.set(e)},`format.ensureHeicDecodeSupportProbed`);F(()=>T8()===!0,`format.browserCanDecodeHeic`);var ex=v8(`Image decode`,1),tx=e=>ex.acquire(e);ex.shutdown;var q=P(null,`lightboxImage`),nx=F(()=>q()!==null,`lightbox.open`),rx=P(1,`lightbox.navigationDirection`),ix=ga(!0,`lightbox.wrapFolderNavigation`).extend(U(`gallery.wrapFolderNavigation`)),ax=ga(!1,`lightbox.keepView`).extend(U(`gallery.keepLightboxView`)),ox=ga(!0,`lightbox.showScrubber`).extend(U(`gallery.showLightboxScrubber`)),sx=P(!1,`filterPanelOpen`),cx=P(!1,`settingsPanelOpen`),lx=ga(!1,`imageInfoPanel.open`),ux=m(()=>{sx.set(e=>!e),sx()&&cx.set(!1)},`panels.toggleFilter`),dx=m(()=>{cx.set(e=>!e),cx()&&sx.set(!1)},`panels.toggleSettings`),fx=2500,px={zoom:1,x:0,y:0},J=F(()=>{if(!nx())return null;let e=`lightbox#${V(q).source.relativePath}`,t=P(px,`${e}._view`).extend(ri(e=>(q(),V(ax)?e:px))),n=P(null,`${e}.panStart`),r=ga(!1,`${e}.playing`),i=P(!1,`${e}.fullscreen`),a=P(!0,`${e}._controlsVisible`),o=P(Date.now(),`${e}._lastActivity`);return aa(async()=>{if(a()&&!n()){for(;;){let e=V(o)+fx-Date.now();if(e<=0)break;await z(y(e))}a.set(!1)}},`${e}._hideControls`),{view:t,panStart:n,playing:r,fullscreen:i,controlsVisible:a,lastActivity:o}},`lightbox.session`).extend(Er()),mx=F(()=>J()?.view().zoom??1,`lightbox.zoom`),hx=F(()=>J()?.controlsVisible()??!0,`lightbox.controlsVisible`),gx=F(()=>{let e=q(),t=e?.media.width()??0,n=e?.media.height()??0;if(t<=0||n<=0)return{width:`100cqw`,height:`100cqh`};let r=t/n;return{width:`min(100cqw, calc(100cqh * ${r}))`,height:`min(100cqh, calc(100cqw / ${r}))`}},`lightbox.imageFrameSize`),_x=F(()=>{let{zoom:e,x:t,y:n}=J()?.view()??px;return e===1&&t===0&&n===0?`none`:`translate(${t}px, ${n}px) scale(${e})`},`lightbox._imageTransform`),vx=F(()=>J()?.panStart()?`grabbing`:hx()?mx()>1?`grab`:`default`:`none`,`lightbox.imageCursor`),yx=F(()=>J()?.fullscreen()?`Exit fullscreen`:`Enter fullscreen`,`lightbox.fullscreenButtonLabel`),bx=F(()=>{let e=q(),t=lx()?`Hide`:`Show`;return e?`${t} details for ${e.source.name}`:`Image details`},`lightbox.detailsButtonLabel`),xx=F(()=>{let e=q();return e?`Image preview: ${e.source.name}`:`Image preview`},`lightbox.dialogLabel`),Sx=F(()=>{let e=q();return e?e.favorite()?`Remove ${e.source.name} from favorites`:`Add ${e.source.name} to favorites`:`Favorite`},`lightbox.favoriteButtonLabel`),Cx=F(()=>{let e=q();if(e)return g2(e.media.thumbnailMeta.data()?.exif,fv(),e.media.thumbnail.data()?.orientationBaked)},`lightbox.displayOrientationStyle`),wx=m(()=>{let e=J();e&&(e.lastActivity.set(Date.now()),e.controlsVisible.set(!0))},`lightbox._showControls`),Tx=m((e,t)=>{wx();let n=J();if(!n)return;let{x:r,y:i,zoom:a}=n.view();a>1&&n.panStart.set({x:e-r,y:t-i})},`lightbox.panStart`),Ex=m((e,t)=>{let n=J(),r=n?.panStart();n&&r&&n.view.set({zoom:n.view().zoom,x:e-r.x,y:t-r.y})},`lightbox._panMove`),e5=m(()=>{J()?.panStart.set(null),wx()},`lightbox.panEnd`),t5=1,n5=3;function r5(){return typeof window>`u`?{width:0,height:0}:{width:window.innerWidth,height:window.innerHeight}}function i5(){return typeof window>`u`?1:Math.min(n5,Math.max(t5,window.devicePixelRatio||1))}function a5(){return typeof window>`u`?0:Math.ceil(window.screen.width*i5())}var o5=sa(()=>({initState:r5(),getState:r5,subscribe:e=>{if(typeof window>`u`)return()=>{};let t=0,n=()=>{t===0&&(t=requestAnimationFrame(()=>{t=0,e(r5())}))};return window.addEventListener(`resize`,n),()=>{window.removeEventListener(`resize`,n),t!==0&&cancelAnimationFrame(t)}}}),`viewport.size`).extend(li()),s5=sa(()=>({initState:i5(),getState:i5,subscribe:e=>{if(typeof window>`u`)return()=>{};let t=null,n=null,r=()=>{t&&n&&t.removeEventListener(`change`,n);let i=window.devicePixelRatio||1;t=window.matchMedia(`(resolution: ${i}dppx)`),n=()=>{e(i5()),r()},t.addEventListener(`change`,n)},i=()=>{e(i5()),r()};return r(),window.addEventListener(`resize`,i),()=>{window.removeEventListener(`resize`,i),t&&n&&t.removeEventListener(`change`,n)}}}),`viewport.devicePixelRatio`),c5=sa(()=>({initState:a5(),getState:a5,subscribe:e=>{if(typeof window>`u`)return()=>{};let t=0,n=()=>{t===0&&(t=requestAnimationFrame(()=>{t=0,e(a5())}))},r=null,i=null,a=()=>{r&&i&&r.removeEventListener(`change`,i);let t=window.devicePixelRatio||1;r=window.matchMedia(`(resolution: ${t}dppx)`),i=()=>{e(a5()),a()},r.addEventListener(`change`,i)};return a(),window.addEventListener(`resize`,n),window.addEventListener(`orientationchange`,n),()=>{window.removeEventListener(`resize`,n),window.removeEventListener(`orientationchange`,n),r&&i&&r.removeEventListener(`change`,i),t!==0&&cancelAnimationFrame(t)}}}),`viewport.panelLongEdge`),l5=F(()=>{let{width:e,height:t}=o5();return Math.max(e,t)},`viewport.longEdge`);F(()=>Math.ceil(l5()*s5()),`viewport.deviceLongEdge`);var u5=160,d5=180,f5=200;function p5(e,t,n){if(e<=0||t<=0)return null;let{width:r,height:i}=o5(),a=function(e,t,n,r){let i=e/t,a=n,o=a/i;return o>r&&(o=r,a=o*i),{width:Math.max(1,a),height:Math.max(1,o)}}(e,t,Math.max(1,r-u5),Math.max(1,i-d5)),o=s5(),s=Math.max(1,n);return{width:Math.ceil(a.width*o*s),height:Math.ceil(a.height*o*s),zoom:s}}function m5(e,t,n,r=!1){return h2(e,t,n,r)}var h5=F(()=>{if(!J())return null;let e=q(),t=`lightbox#${e.source.relativePath}.displayTarget`,n=F(()=>p5(e.media.width(),e.media.height(),mx()),`${t}._immediate`);return{immediate:n,settled:P(null,t).extend(ii(e=>(aa(async()=>{let t=n();V(e)&&t&&await z(y(f5)),e.set(t)},`${t}._debounce`),()=>e.set(null))))}},`lightbox.imageTarget`).extend(Er()),g5=F(()=>{let e=h5();return e?e.settled()??e.immediate():null},`lightbox.displayTarget`),_5=Math.max(2,(globalThis.navigator?.hardwareConcurrency??4)*2),v5=new Set,y5=v8(`Thumbnail`,_5,e=>{for(let e of v5){let{priority:t}=e;if(t===`high`||typeof t==`function`&&t()===`high`)return e}return e()});function b5(e,t=`high`){return y5.acquire(e,t,0,t===`background`?void 0:v5)}y5.shutdown;function x5(){var e=typeof SuppressedError==`function`?SuppressedError:function(e,t){var n=Error();return n.name=`SuppressedError`,n.error=e,n.suppressed=t,n},t={},n=[];function r(e,t){if(t!=null){if(Object(t)!==t)throw TypeError(`using declarations can only be used with objects, functions, null, or undefined.`);if(e)var r=t[Symbol.asyncDispose||Symbol.for(`Symbol.asyncDispose`)];if(r===void 0&&(r=t[Symbol.dispose||Symbol.for(`Symbol.dispose`)],e))var i=r;if(typeof r!=`function`)throw TypeError(`Object is not disposable.`);i&&(r=function(){try{i.call(t)}catch(e){return Promise.reject(e)}}),n.push({v:t,d:r,a:e})}else e&&n.push({d:t,a:e});return t}return{e:t,u:r.bind(null,!1),a:r.bind(null,!0),d:function(){var r,i=this.e,a=0;function o(){for(;r=n.pop();)try{if(!r.a&&a===1)return a=0,n.push(r),Promise.resolve().then(o);if(r.d){var e=r.d.call(r.v);if(r.a)return a|=2,Promise.resolve(e).then(o,s)}else a|=1}catch(e){return s(e)}if(a===1)return i===t?Promise.resolve():Promise.reject(i);if(i!==t)throw i}function s(n){return i=i===t?n:new e(n,i),o()}return o()}}}function S5(e){return cm(e?.format)}function C5(e){return e instanceof DOMException&&e.name===`EncodingError`}function w5(e){return e.complete?Promise.resolve(e.naturalWidth>0):new Promise(t=>{e.addEventListener(`load`,()=>t(e.naturalWidth>0),{once:!0}),e.addEventListener(`error`,()=>t(!1),{once:!0})})}async function T5(e,t,n){let r=B.require().signal;r.aborted&&O();let i=await z(tx(r));i.start();let a=null,o=new Image,s=()=>{o.src=``};B.subscribe(s);try{o.decoding=`async`,o.src=e;let t=o.decode();try{await z(t),a=o}catch(e){if(r.aborted&&(await t.catch(()=>null),O(`image decode aborted`)),!C5(e))throw e;a=await z(w5(o))?o:null}}finally{(!a||r.aborted)&&s(),i.release()}if(!a)return null;let c=g2(t?.exif,n);return c&&(a.style.imageOrientation=c),a}function E5(e){if(!e?.embeddedPreview)return 0;let t=e.embeddedPreview.width??0,n=e.embeddedPreview.height??0;return Math.max(t,n)}async function e7(e,t,n,r,i,a,o){if(!S5(t))return e;let s=t.embeddedPreview?.blob??await ev(e,t.format,{signal:o}).catch(()=>null);if(!s)return e;let c=E5(t);return n&&r!==void 0&&(c<=0||i>c*1.1)?(await g8(e,{exif:t.exif,ignoreOrientation:a,maxDimension:r,sourceLongEdge:Math.max(t.width,t.height),signal:o}))?.blob??s:s}function t7(e,t,n){let r=()=>n?.readIgnoreExifOrientation?.()??!1,i=P(!0,`${t}.active`),a=!1,o=new Set,s=new Map,c=new Set,l=e=>{a&&O(`image disposed`),V(i)||(o.add(e),O(`image inactive`)),c.add(e);let t=B.require();return s.set(t,e),{[Symbol.dispose](){s.delete(t)}}},u=F(async()=>{try{var t=x5();return t.u(l(u)),e instanceof Blob?e:await z(e.getFile())}catch(e){t.e=e}finally{t.d()}},`${t}.file`).extend(ha()),d=n?.initialThumbnail,f=F(()=>{let e=d?.fileInfo??n?.initialFileInfo;if(e)return e;let r=u.data();return r?function(e,t){return e instanceof File?{name:e.name,size:e.size,type:e.type,lastModified:e.lastModified}:{name:t,size:e.size,type:e.type,lastModified:0}}(r,n?.filename??t):null},`${t}.fileInfo`),p=F(async()=>{try{var e=x5();return e.u(l(p)),d?d.meta:await z(x3(await z(u()),{filename:n?.filename,signal:B.require().signal}))}catch(t){e.e=t}finally{e.d()}},`${t}.thumbnailMeta`).extend(ha({initState:d?.meta})),h=F(async()=>{try{var e=x5();return e.u(l(h)),await z(S3(await z(u()),{filename:n?.filename,signal:B.require().signal}))}catch(t){e.e=t}finally{e.d()}},`${t}.meta`).extend(ha()),g=P(d?.longEdge??0,`${t}.thumbnail.longEdge`),_=P(d?.artifact??null,`${t}.thumbnail.artifact`),v=P(d?.ignoreOrientation??!1,`${t}.thumbnail.ignoreOrientation`),y=m(()=>{let e=V(_);if(!e)return;let t=V(f);if(!t)return;let n=d?d.meta:V(p.data);return _.set(null),{artifact:e,longEdge:V(g),ignoreOrientation:V(v),meta:n?{...n,embeddedPreview:void 0}:null,fileInfo:t}},`${t}.takeThumbnail`),b=()=>{let e=V(_);e&&hb(e),_.set(null),g.set(0),v.set(!1)},x=(e,t)=>{let n=V(_);return n!==null&&e>0&&V(g)>=e&&V(v)===t?n:null},S=F(async()=>{try{var e=x5();e.u(l(S));let t=n?.thumbnailTargetSize,i=t?.()??300,a=r(),o=n?.previewLoadPriority,s=x(i,a);if(s)return s;if(o)for(;V(o)===`off`;)await z(la(o,e=>e===`off`?O():e,`thumbnail.priority`));i===0&&t&&(i=await z(la(t,e=>e||O(),`thumbnail.targetMeasured`)));let c=x(i,a);if(c)return c;let d=B.require().signal,f=R(()=>o&&V(o)!==`high`?`background`:`high`),m=await z(b5(d,f));for(;o&&V(o)===`off`;)m.release(),await z(la(o,e=>e===`off`?O():e,`thumbnail.priority`)),m=await z(b5(d,f));m.start();try{let[e,t]=await z(Promise.all([u(),p()])),r=Math.max(V(g),i),o=mb(e,t,{...n?.thumbnailOptions,maxSize:r,ignoreExifOrientation:a,signal:d,onPreview:R(e=>{if(d.aborted){hb(e);return}let t=V(_);if(t===e)return;let n=Math.max(e.width,e.height);t&&V(v)===a&&V(g)>=n?hb(e):(_.set(e),v.set(a),g.set(n),S.data.set(e),t&&hb(t))})}),s;try{s=await z(o)}catch(e){if(!d.aborted)throw e;let t=await o.catch(()=>null);throw t&&hb(t),e}d.aborted&&(hb(s),O(`thumbnail request aborted`));let c=V(_);return c&&c!==s&&hb(c),_.set(s),v.set(a),r>V(g)&&g.set(r),s}finally{m.release()}}catch(t){e.e=t}finally{e.d()}},`${t}.thumbnail`).extend(ha()),C=F(()=>i()?n7({file:u,fileInfo:f,meta:h,thumbnailMeta:p},t,n):null,`${t}.viewer`).extend(Er(),ai(e=>{e.abort(),xt(e)}));function ee(e){e.reset();let t=V(_);e===S&&t&&S.data.set(t)}let w=m(()=>{if(i()){i.set(!1),C();for(let e of s.values())o.add(e);for(let e of s.keys())e.abort(`image inactive`);s.clear();for(let e of o)ee(e)}},`${t}.deactivate`);return{file:u,fileInfo:f,thumbnailMeta:p,meta:h,thumbnail:S,viewer:C,thumbnailArtifact:_,thumbnailLongEdge:g,takeThumbnail:y,activate:m(()=>{if(!(a||i())){i.set(!0);for(let e of o)ee(e);o.clear()}},`${t}.activate`),deactivate:w,dispose:m(()=>{if(!a){a=!0,w(),b();for(let e of c)e.reset()}},`${t}.dispose`)}}function n7({file:e,fileInfo:t,meta:n,thumbnailMeta:r},i,a){let o=()=>a?.readDevelopRaw?.()!==!1,s=()=>a?.readIgnoreExifOrientation?.()??!1,c=B.require().signal,l=new Set;function u(e,t){let n=F(async()=>(c.aborted&&O(`viewer closed`),l.add(n),e()),t).extend(ha());return n}let d=P(0,`${i}.sizedImage.longEdge`),f=P(``,`${i}.sizedImage.sourceKey`),p=P(null,`${i}.sizedImage.artifact`),m=()=>{let e=V(p);e&&nb(e),p.set(null),d.set(0),f.set(``)},h=e=>{let t=URL.createObjectURL(e);return B.subscribe(()=>URL.revokeObjectURL(t)),t},g=u(async()=>{let t=s(),i=await z(r());if(!S5(i))return null;let[a,o]=await z(Promise.all([e(),n()]));if(!S5(o))return null;let c=o.embeddedPreview?.blob??await z(ev(a,o.format,{signal:B.require().signal}));return c?T5(h(c),i,t):null},`${i}.rawEmbeddedPreviewImage`);async function _(t,r){let[i,a]=await z(Promise.all([e(),n()]));return S5(a)?z(g8(i,{exif:a.exif,ignoreOrientation:t,maxDimension:r,sourceLongEdge:Math.max(a.width,a.height),signal:B.require().signal})):null}let v=u(async()=>o()?_(s()):null,`${i}.rawDevelopedFullSize`),y=u(async()=>{if(!o())return null;let e=s(),t=await z(r());if(!S5(t))return null;let n=await z(_(e,V(()=>a?.readDevelopMaxDimension?.())));return n?T5(h(n.blob),t,!0):null},`${i}.rawDevelopedImage`),b=u(async()=>{if(S5(await z(r())))return null;let t=await z(e());return h(t)},`${i}.fullUrl`),x=u(async()=>{let e=s(),t=await z(r());if(S5(t))return null;let n=await z(b());return n?T5(n,t,e):null},`${i}.fullImage`),S=u(async()=>{if(!a?.readDisplayTarget||!a.readSizedImageActive)return null;if(!a.readSizedImageActive())return m(),null;let n=a.readDisplayTarget();if(!n)return null;let i=t(),c=a.readHeicDecodeSupported?.()??null,l=s(),u=o(),h=a.readDevelopMaxDimension?.(),g=a.readPreloadCount?.()??0,_=V(()=>a.readBitmapDecodePriority?.()??`current`),v=`${l}:${u}`,y=await z(r());if(!y)return z(x());if(i&&!function(e,t){let n=e.toLowerCase();return n.includes(`heic`)||n.includes(`heif`)?t===!0:!0}(i.type,c))return null;let b=m5(y.width,y.height,y.exif,l),S=function(e,t,n,r,i){return v6({width:e,height:t},n,{slotKind:`lightbox`,objectFit:`contain`,panelLongEdge:c5(),preloadCount:i,zoom:r})}(b.width,b.height,n,n.zoom,g);if(S===`original`){try{let e=await z(x());return m(),e}catch(e){if(B.require().signal.aborted)throw e}return m(),null}let C=l6(S),ee=V(d),w=V(p);if(w&&V(f)===v&&!function(e,t){return t===`original`||function(e,t){return e<=0||t>e*a6}(e,l6(t))}(ee,S))return w;let T=B.require().signal;T.aborted&&O();let te=await z(x8(T,_,s6(S.width,S.height)));te.start();try{let t=await z(e()),n=await z(e7(t,y,u,h,C,l,T)),r=tb(n,S,S5(y)&&n!==t?await z(x3(n)):y,l,T),i;try{i=await z(r)}catch(e){if(!T.aborted)throw e;let t=await r.catch(()=>null);throw t&&nb(t),e}T.aborted&&(nb(i),O(`sized image decode aborted`));let a=V(p);return a&&a!==i&&nb(a),d.set(C),f.set(v),p.set(i),B.subscribe(()=>{V(p)!==i&&nb(i)}),i}finally{te.release()}},`${i}.sizedImage`);return B.subscribe(()=>{for(let e of l)e.abort(),e.reset();m()}),{sizedImage:S,sizedImageLongEdge:d,sizedImageArtifact:p,fullImageUrl:b,fullImage:x,rawEmbeddedPreviewImage:g,rawDevelopedImage:y,rawDevelopedFullSize:v}}function r7(e){let t=P(!0,`${e}.metadata.active`),n=new Set;function r(r,i){let a;function o(o){let s=[],c,l=F(async()=>{if(c)return c;t()||O(`inactive folder`);let e=B.require(),{signal:r}=e;n.add(e);let o=[],u;function d(){u=void 0,r.aborted||l.data.set(o.slice())}async function f(e,t){let n=await z(b5(r,`background`));n.start();try{let n=i(await z(e.fileHandle.getFile()),e,r);o[t]=n instanceof Promise?await z(n):n}catch(e){if(r.aborted)throw e;o[t]=null}finally{n.release()}r.aborted||(u??=setTimeout(z(d),16))}try{return await z(Promise.resolve()),a?.files===s&&(a=void 0),await z(Promise.all(s.map(f))),r.aborted&&O(),c=o}finally{clearTimeout(u),n.delete(e)}},`${e}.metadata.${r}#${o.relativePath}`).extend(ha());return{files:s,query:l}}return e=>{let{files:t,query:n}=a??=o(e),r=t.push(e)-1;return t.length===32&&(a=void 0),()=>n.data()?.[r]}}return{info:r(`info`,({name:e,size:t,type:n,lastModified:r})=>({name:e,size:t,type:n,lastModified:r})),area:r(`area`,async(e,t,n)=>{let r=await x3(e,{filename:t.name,signal:n});return r?r.width*r.height:0}),active:t,deactivate(){t.set(!1);for(let e of n)e.abort(`inactive folder`);n.clear()}}}var i7=2,a7=F(()=>{let e=q();if(!e)return new Set;let t=X(),n=X.position(e);if(n===void 0)return new Set([e]);let r=Math.max(0,n-i7),i=Math.min(t.length,n+i7+1);return new Set(t.slice(r,i))},`lightbox.sizedImageWindow`),o7=F(()=>Math.max(0,a7().size-1),`lightbox.displayPreloadCount`),s7=[`grid`,`list`,`table`],c7=[`.jpg`,`.jpeg`,`.png`,`.gif`,`.webp`,`.svg`,`.avif`,`.bmp`,`.dng`,`.arw`,`.cr2`,`.nef`,`.orf`,`.sr2`],l7={none:0,small:4,medium:8,large:16,xl:24},u7=_a(s7,`viewMode`).extend(U({key:`gallery.viewMode`,fromSnapshot:e=>{switch(e){case`grid`:case`list`:case`table`:return e;default:return`grid`}}})),d7=P(4,`gridColumns`).extend(U(`gallery.gridColumns`)),f7=()=>_9.columnCount(),p7=m(()=>d7.set(Math.max(f7()-1,1)),`view.decreaseGridColumns`),m7=m(()=>{let e=_9.maxColumnCount(),t=f7();t>=e||d7.set(Math.min(t+1,e))},`view.increaseGridColumns`),h7=[0,2,3,4,6,8,12],g7=m(()=>{let e=(h7.indexOf(d7())+1)%h7.length;d7.set(h7[e]??h7[0])},`view.cycleGridColumnPreset`),_7={default:82,min:58,max:154,step:12},v7={default:64,min:48,max:112,step:8},y7=58/82,b7=.6875,x7=(e,t)=>Math.min(Math.max(e,t.min),t.max),S7=P(_7.default,`listPreviewWidth`),C7=F(()=>Math.round(S7()*y7),`listPreviewHeight`),w7=P(v7.default,`tablePreviewWidth`),T7=F(()=>Math.round(w7()*b7),`tablePreviewHeight`),E7=[`contain`,`cover`,`fill`,`none`],e9=_a(E7,{name:`defaultImageFit`,initState:`cover`}).extend(U(`gallery.imageFit`)),t9=_a(E7,{name:`minimalImageFit`,initState:`contain`}).extend(U(`gallery.minimal.imageFit`)),n9=()=>tv()===`minimal`?t9:e9,r9=F(()=>n9()(),`imageFit`).extend(h(()=>({change:(...e)=>n9().set(...e),setContain:()=>n9().setContain(),setCover:()=>n9().setCover(),setFill:()=>n9().setFill(),setNone:()=>n9().setNone(),reset:()=>n9().reset()})),()=>({enum:e9.enum})),i9=_a([`none`,`small`,`medium`,`large`,`xl`],{name:`gridGap`,initState:`medium`}).extend(U(`gallery.gridGap`)),a9=m(e=>{i9.set(e),e===`none`&&r9.setCover()},`view.setGridGap`),o9=F(()=>d7()===0?`auto`:String(_9.columnCount()),`view.grid.columnsLabel`),s9=m(()=>{let e=u7();e===`list`?S7.set(e=>x7(e-_7.step,_7)):e===`table`&&w7.set(e=>x7(e-v7.step,v7))},`decreaseImagePreviewSize`),c9=F(()=>{let e=u7(),t=s5();return e===`grid`?_9.thumbnailTarget():u6(Math.ceil(e===`list`?S7()*t:w7()*t))},`view.activeThumbnailTarget`),l9=m(()=>{let e=u7();e===`list`?S7.set(e=>x7(e+_7.step,_7)):e===`table`&&w7.set(e=>x7(e+v7.step,v7))},`increaseImagePreviewSize`),u9=200,d9=100,f9=(e,t)=>Math.max(1,Math.floor((e+t)/(u9+t))),p9=(e,t)=>e<=0?d9:Math.max(1,Math.floor((e+t)/(40+t))),m9=(e,t,n)=>t<=0?0:(e-n*(t-1))/t,h9=(e,t)=>Math.min(t,Math.max(2,Math.round(e*.15))),g9=e=>e<=0||e>=160?`comfortable`:e>=100?`compact`:e>=64?`tiny`:`micro`,_9=P(null,`imageGrid`).extend(e=>{let t=sa(()=>({initState:0,getState:()=>{let t=e();return t?Math.ceil(t.getBoundingClientRect().width):0},subscribe:t=>{let n,r=()=>{let t=e();return t?Math.ceil(t.getBoundingClientRect().width):0},i=R(()=>t(r())),a=()=>{n?.disconnect(),n=void 0;let t=e();t&&(i(),n=new ResizeObserver(i),n.observe(t))};a();let o=e.subscribe(a);return()=>{o(),n?.disconnect()}}}),`${e.name}._width`),n=F(()=>{let e=h9(40,l7[i9()]);return p9(t(),e)},`${e.name}._maxColumnCount`),r=F(()=>{let e=d7();return e===0?f9(t(),l7[i9()]):Math.min(e,n())},`${e.name}._columnCount`),i=F(()=>{let e=l7[i9()];return h9(m9(t(),r(),e),e)},`${e.name}._effectiveGap`),a=F(()=>{let e=t(),n=i(),a=r();return Math.max(0,Math.ceil((e-n*(a-1))/a))},`${e.name}._itemSize`);return{width:t,columnCount:r,itemSize:a,effectiveGap:i,density:F(()=>g9(a()),`${e.name}._density`),maxColumnCount:n,thumbnailTarget:F(()=>{let e=a();return e===0?0:u6(Math.ceil(e*s5()))},`${e.name}._thumbnailTarget`),ref:t=>(e.set(t),()=>e.set(e=>e===t?null:e))}}),v9=24,y9=96,b9=120,x9=(e,t,n)=>{if(e<=0||t<=0)return{width:n,height:n};let r=n/Math.max(e,t);return{width:Math.round(e*r),height:Math.round(t*r)}},S9=(e,t,n,r)=>{let i=e.left+e.width/2,a=e.top-t.height-r,o=a>=r?`above`:`below`,s=o===`above`?a:e.top+e.height+r,c=Math.max(n.height-t.height-r,r),l=Math.max(n.width-t.width-r,r);return{top:Math.min(Math.max(s,r),c),left:Math.min(Math.max(i-t.width/2,r),l),placement:o}},C9=P(!1,`loupe.open`),w9=P(null,`loupe.image`),T9=P(null,`loupe.position`),E9=F(()=>{let e=_9.density();return e===`tiny`||e===`micro`},`loupe.densityEnabled`),eS=F(()=>C9()&&E9()&&!nx(),`loupe.visible`),tS=F(()=>u6(Math.ceil(240*s5())),`loupe.thumbnailTarget`),nS=()=>typeof window>`u`?{width:0,height:0}:{width:window.innerWidth,height:window.innerHeight},rS=(e,t)=>{let n=x9(V(e.media.width),V(e.media.height),240),r={width:Math.max(n.width,200)+v9,height:n.height+y9};T9.set({...S9(t.getBoundingClientRect(),r,nS(),8),imageBox:n}),w9.set(e),C9.set(!0)},iS=m(async e=>{if(`image`in e)!e.immediate&&V(w9)===null&&await z(y(300)),rS(e.image,e.element);else{if(V(C9))e.immediate||await z(y(100)),C9.set(!1);else if(V(w9)===null)return;await z(y(b9)),w9.set(null),T9.set(null)}},`loupe.change`).extend(Er()),aS=m((e,t,n={})=>iS({image:e,element:t,...n}),`loupe.show`),oS=m((e={})=>iS(e),`loupe.hide`),sS=()=>{let e=aa(()=>{oo(document,`scroll`,()=>oS({immediate:!0}),{capture:!0,passive:!0})},`loupe.scrollDismiss`),t=aa(()=>{(nx()||u7()!==`grid`||!E9())&&oS({immediate:!0})},`loupe.contextDismiss`);return()=>{e.unsubscribe(),t.unsubscribe(),iS.abort(),C9.set(!1),w9.set(null),T9.set(null)}};function cS(e,t,n){return new uS(e,t,n)}var lS=Symbol(`gallery.slot`),uS=class{source;owner;selection;[lS]=-1;#e;#t;#n;#r;#i=`active`;#a;#o;#s;constructor(e,t,n=ba([],`selection#${e.relativePath}`)){this.source=e,this.owner=t,this.selection=n,this.#s=t?.metadata??r7(this.name)}selected(){return this.selection().has(this)}get name(){return`image#${this.source.relativePath}`}get previewLoadPriority(){return this.#e??=P(`off`,`${this.name}.previewLoadPriority`)}get favorite(){return this.#t??=ga(!1,`${this.name}.favorite`).extend(U(`gallery.favorite.${this.source.rootName??``}/${this.source.relativePath}`))}get exifKeys(){return this.#n??=P([],`${this.name}.exifKeys`)}get media(){return this.#r||(this.#r=dS(this,this.name,this.owner?.cache?.take(this.source)),this.#r.meta.data.extend(ei(e=>{e?.exif&&this.exifKeys.set(Object.keys(e.exif))})),this.#i===`disposed`?this.#r.dispose():(this.owner?.onLoad(this),this.owner?.metadata&&(this.#i=V(this.#s.active)?`active`:`inactive`),this.#i===`inactive`&&this.#r.deactivate())),this.#r}readFileInfo(){return this.source.fileInfo??(this.#a??=this.#s.info(this.source))()}readArea(){let e=(this.#o??=this.#s.area(this.source))();return e===null?0:e}releaseMedia(){let e=this.#r;if(!e)return!0;if(V(this.previewLoadPriority)===`background`||Se(e.thumbnail.data)||Se(e.display.thumbnail)||Se(e.meta.data)||Se(e.viewer))return!1;if(this.owner?.cache){let t=e.takeThumbnail();t&&this.owner.cache.store(this.source,t)}return e.dispose(),this.#r=void 0,this.previewLoadPriority.set(`off`),!0}activate(){this.#i===`inactive`&&(this.#i=`active`,this.owner?.metadata||this.#s.active.set(!0),this.#r?.activate())}deactivate(){this.#i===`active`&&(this.#i=`inactive`,this.#e?.set(`off`),this.owner?.metadata||this.#s.deactivate(),this.#r?.deactivate())}dispose(){this.deactivate(),this.#i=`disposed`,this.#r?.dispose()}};function dS(e,t,n){let{source:r,previewLoadPriority:i}=e,a=F(()=>a7().has(e),`${t}.sizedImageActive`),o=F(()=>{let e=l.thumbnailMeta.data();return e?m5(e.width,e.height,e.exif,fv()):{width:0,height:0}},`${t}.dimensions`),s=F(()=>{if(!a())return null;if(q()===e)return g5();let{width:t,height:n}=o();return p5(t,n,1)},`${t}.displayTargetSize`),c=F(()=>{let t=c9();return w9()===e?Math.max(t,tS()):t},`${t}.loupeThumbnailTargetSize`),l=t7(r.fileHandle,t,{filename:r.name,initialFileInfo:r.fileInfo,initialThumbnail:n,readIgnoreExifOrientation:fv,readDevelopRaw:pv,previewLoadPriority:i,thumbnailTargetSize:c,readDisplayTarget:s,readSizedImageActive:a,readBitmapDecodePriority:()=>q()===e?`current`:`preload`,readPreloadCount:o7,readDevelopMaxDimension:()=>{let e=s();return e?Math.max(e.width,e.height):void 0},readHeicDecodeSupported:T8}),u=F(()=>o().width,`${t}.width`),d=F(()=>o().height,`${t}.height`),f=F(()=>{let e=l.thumbnailMeta.data();return e!==void 0&&cm((e??l.meta.data())?.format)},`${t}.display.isRawPipeline`),p=F(()=>i()!==`off`&&l.thumbnail.data()||l.thumbnailArtifact(),`${t}.display.thumbnail`),m=F(()=>{let e=l.fileInfo();return e===null?`Size pending`:Ty(e.size)},`${t}.display.sizeLabel`),h=F(()=>{let e=l.fileInfo();return e===null?`Type pending`:e.type||`Unknown`},`${t}.display.typeLabel`),g=F(()=>{let e=l.fileInfo();return e===null?`Modified pending`:Ey(e.lastModified)},`${t}.display.lastModifiedLabel`),_=F(()=>e2(u(),d(),`Dimensions pending`),`${t}.display.dimensionsLabel`),v=F(()=>`${m()} | ${_()} | ${g()}`,`${t}.display.summaryLabel`);return{...l,width:u,height:d,display:{thumbnail:p,isRawPipeline:f,sizeLabel:m,typeLabel:h,lastModifiedLabel:g,dimensionsLabel:_,summaryLabel:v}}}function fS(e,t,n,r){let i=F(()=>{let i=e();function a(e,o){let s=`${t}.${e}-${o}`;if(o-e<=32){let t=i.slice(e,o);return F(()=>n(t),s)}let c=Math.floor((e+o)/2),l=a(e,c),u=a(c,o);return F(()=>r(l(),u()),s)}return a(0,i.length)},`${t}.groups`);return F(()=>i()(),t)}function pS(e=hv.default*1024**2){let t=new Map,n=0;function r({artifact:e}){return c6(e.width,e.height)}function i(e){let i=t.get(e);return i&&(t.delete(e),n-=r(i)),i}function a(){for(let r of t.keys()){if(n<=e)break;hb(i(r).artifact)}}return{take:i,setBudget(t){e=t,a()},store(e,o){let s=i(e);s&&s.artifact!==o.artifact&&hb(s.artifact),t.set(e,o),n+=r(o),a()},clear(){for(let e of t.values())hb(e.artifact);t.clear(),n=0}}}var mS=P(()=>Symbol(`gallery root`),`gallery.rootGeneration`),hS=P(null,`gallery.activeScope`);function gS(e,t){let n=fS(()=>e,`${t}.ready`,e=>{let t=cy()===`dimensions`,n=!0;for(let r of e)(t?r.readArea():r.readFileInfo())===void 0&&(n=!1);return n},(e,t)=>e&&t);return F((t=e)=>{let r=cy(),i=ly()===`asc`?1:-1;if(r===`name`)return[...e].sort((e,t)=>i*e.source.name.localeCompare(t.source.name));if(!n())return t;let a=e.map(e=>{if(r===`dimensions`)return{image:e,key:e.readArea()??0};let t=e.readFileInfo();return{image:e,key:r===`type`?t?.type??``:r===`date`?t?.lastModified??0:t?.size??0}});return a.sort((e,t)=>i*(typeof e.key==`string`?e.key.localeCompare(String(t.key)):e.key-Number(t.key))),a.map(({image:e})=>e)},t)}function _S(e,t,n,r=new Map){let i=P(null,`galleryScope.${e}.source`),a=P(!1,`galleryScope.${e}.complete`),o=P(null,`galleryScope.${e}.branch`),s=new Map,c=r7(`galleryScope.${e}`),l=pS(),u=gv.subscribe(e=>l.setBudget(e*1024**2)),d=new Set,f=m(e=>{for(let t of r.values())t.trimCache(e);for(let t of d)!e.has(t)&&t.releaseMedia()&&d.delete(t)},`galleryScope.${e}.trimCache`),p={metadata:c,cache:l,onLoad:e=>d.add(e)},h=!1,g=m(()=>{if(V(c.active)){c.deactivate();for(let e of d)e.deactivate()}},`galleryScope.${e}.deactivate`);return{key:e,children:r,sortedImages:function(t){for(let[e,n]of r)if(t.path===e||t.path.startsWith(e+`/`))return n.sortedImages(t);let n=s.get(t.path);if(n?.files===t.images)return n.sorted;let i=n?.images.slice()??[];for(let e=i.length;e<t.images.length;e++){let n=e%256?i[e-1].selection:void 0;i.push(cS(t.images[e],p,n))}let a=gS(i,`galleryScope.${e}.${t.path}.sorted`);return s.set(t.path,{files:t.images,images:i,sorted:a}),a},recursive:t,generation:n,source:i,complete:a,branch:o,trimCache:f,activate:m(()=>{if(!(h||V(c.active))){c.active.set(!0);for(let e of d)e.activate()}},`galleryScope.${e}.activate`),deactivate:g,dispose:m(()=>{if(!h){h=!0,g();for(let e of s.values())for(let t of e.images)t.dispose();u(),l.clear(),d.clear(),s.clear(),o.set(null),i.set(null)}},`galleryScope.${e}.dispose`)}}var vS=F(()=>{let e=hS();if(!e)return null;let t=e.branch(),n=`gallery.view#${e.key}.${t?.path??``}`,r=P({start:0,end:_5*2},`${n}._previewRange`),i=F(()=>{let n=t??e.source();if(!n)return[];if(!n.children.length)return e.sortedImages(n)();let r=[],i=t=>{for(let n of e.sortedImages(t)())r.push(n);for(let e of t.children)i(e)};return i(n),r},`${n}.images`),a=F(()=>{let e=i(),t=uy(),n=dy().toLowerCase();return!n&&!t.size?e:e.filter(({source:{name:e}})=>{if(n&&!e.toLowerCase().includes(n))return!1;if(!t.size)return!0;let r=e.lastIndexOf(`.`),i=r<0?``:e.slice(r+1).toLowerCase();return t.has(i===`jpeg`?`jpg`:i)})},`${n}.matchingNames`),o=fS(a,`${n}.matchingSizes`,e=>{let t=py(),n=my();return e.filter(e=>{let r=e.readFileInfo();return!!r&&r.size>=t&&r.size<=n})},(e,t)=>e.concat(t));return{name:n,images:i,filteredImages:F(()=>py()>0||my()<1/0?o():a(),`${n}.filtered`),previewRange:r,trimCache:e.trimCache}},`gallery.view`),yS=16,bS=64;function xS(){return`showDirectoryPicker`in globalThis}async function SS(){return await z(showDirectoryPicker({mode:`read`}))}function CS(e){let t=e.lastIndexOf(`.`);return t===-1?``:e.slice(t).toLowerCase()}function wS(e){return e.kind===`file`}function TS(e){return e.kind===`directory`}async function ES(e,t){let n=0,r=!1,i=performance.now(),a=new Set,o=new WeakMap;function s(e,t){let n={name:e.name,path:t,handle:e,images:[],children:[],imageCount:0,loaded:!1,childrenLoaded:!1};return a.add(n),n}function c(e){let t=o.get(e);if(!a.delete(e))return t??e;let n={...e,images:t?.images.length===e.images.length?t.images:[...e.images],children:e.children.map(c)};return o.set(e,n),n}function l(e){if(e.loaded)return e;let t=s(e.handle,e.path);return t.children=e.children.map(l),t.imageCount=e.imageCount,t}let u=t?.seed?l(t.seed):s(e,t?.path??``);t?.seed&&(t.onBatch?.({tree:t.seed}),r=u.imageCount>0);async function d(o,l){if(o.loaded)return;o.loaded=!0;let f=o.path,p=[...l,o];for(let e of p)a.add(e);let m=[],h=o.handle.values();for(;;){B.require().signal.aborted&&O();let{value:s,done:l}=await z(h.next());if(l)break;if(wS(s)){let r=CS(s.name);if(c7.includes(r)){let r={id:`${f}/${s.name}#${o.images.length}`,name:s.name,path:f,relativePath:f?`${f}/${s.name}`:s.name,rootName:t?.rootName??e.name,fileHandle:s};o.images.push(r),n++;for(let e of p)e.imageCount++,a.add(e)}}else TS(s)&&m.push(s);(!r&&u.imageCount>0||n>=bS||performance.now()-i>=yS)&&(t?.onBatch?.({tree:c(u)}),r=u.imageCount>0,n=0,await z(la(To,`renderBatch`)),i=(await z(la(To,`resumeScan`))).timestamp)}let g=new Map(o.children.map(e=>[e.path,e]));o.children=[];for(let e of m){let t=f?`${f}/${e.name}`:e.name,n=g.get(t);o.children.push(n??s(e,t)),g.delete(t)}for(let e of g.values())for(let t of p)t.imageCount-=e.imageCount;o.childrenLoaded=!0;for(let e of p)a.add(e);if(t?.recursive!==!1)for(let e of o.children)await z(d(e,p))}return await z(d(u,[])),{tree:c(u)}}var eC=P(null,`authorizedFolderHandle`),Y=P(null,`folderTree`),tC=P(null,`preloadedFolderTree`),nC=P(null,`currentFolder`),rC=`gallery.selectedFolderHandle`,iC=P(null,`selectedFolderHandle`).extend(ao(rC));async function aC(){try{let{createStore:e,get:t}=await o(async()=>{let{createStore:e,get:t}=await import(`./dist-CrwUERq6.js`);return{createStore:e,get:t}},[],import.meta.url),n=await t(rC,e(`reatom_default`,`atoms`));return typeof n!=`object`||!n||!(`data`in n)?!1:n.data!=null}catch{return!1}}var oC=m(()=>{Y.set(null),nC.set(null),tC.set(null),eC.set(null),iC.set(null)},`folder.resetState`),sC=m(e=>{if(tC.set(e.tree),Y()===null)nC.set(e.tree);else{let t=nC();if(t){let n=t.path.split(`/`).filter(Boolean).reduce((e,t)=>e?.children.find(e=>e.name===t),e.tree);nC.set(n??e.tree)}}Y.set(e.tree)},`folder.publishScan`);function cC(e){let t=e.folder??``,n=!t.split(`/`).some(e=>e===`.`||e===`..`||e===``);return e.all===`1`?{all:`1`}:{folder:t&&n?t:void 0}}function lC(e,t){return{name:e.name,path:t,handle:e,images:[],children:[],imageCount:0,loaded:!1,childrenLoaded:!1}}async function uC(e){let t=[],n=e.handle.values();for(;;){let{value:r,done:i}=await z(n.next());if(i)return t;r.kind===`directory`&&t.push(lC(r,e.path?`${e.path}/${r.name}`:r.name))}}async function dC(e,t){let n=lC(e,``),r=n;for(let e of t.split(`/`).filter(Boolean)){let t=await z(r.handle.getDirectoryHandle(e)),n=r.path?`${r.path}/${e}`:e;r.children=await z(uC(r)),r.childrenLoaded=!0;let i=r.children.find(e=>e.path===n);i||(i=lC(t,n),r.children.push(i)),r=i}return{tree:n,selected:r}}function fC(e){return e.reduce((e,t)=>e+t.imageCount,0)}function pC(e,t,n){if(t&&e===n)return t;let r=e.loaded!==!1,i=e.childrenLoaded??r,a=t?.children.length?new Map(t.children.map(e=>[e.path,e])):void 0,o=e.children.map((e,t)=>{let r=a?.get(e.path);return i||a?.delete(e.path),pC(e,r,n?.children[t])});if(!i&&a)for(let e of a.values())o.push(e);let s=!r&&t?t:e,c=Math.max(0,s.imageCount-fC(s.children));return{...e,images:[],loaded:r||t?.loaded===!0,childrenLoaded:i||t?.childrenLoaded===!0,children:o,imageCount:c+fC(o)}}function mC(e,t,n){if(e.path===t)return n(e);let r=e.children.findIndex(e=>e.path===t||t.startsWith(e.path+`/`));if(r<0)return e;let i=e.children[r],a=mC(i,t,n);return i===a?e:{...e,children:e.children.with(r,a),imageCount:e.imageCount-i.imageCount+a.imageCount}}var hC=P(null,`gallery.desiredScope`);function gC(e,t){return JSON.stringify([e.folder??``,e.all===`1`,t])}function _C(e,t){if(e.path===t)return e;let n=e.children.find(e=>e.path===t||t.startsWith(e.path+`/`));return n&&_C(n,t)}var vC=P(null,`gallery.incomingOwners`),yC=m((e,t)=>{let n=hC();hC.set({key:e,generation:t}),(n?.key!==e||n.generation!==t)&&dT()},`gallery.beginScope`),bC=m((e,t=e.key,n)=>{let r=hC();if(r?.key===t&&r.generation===e.generation){e.branch.set(n??null);for(let t of wC(e))t.activate();hS.set(e),vC.set(null)}},`gallery.activateScope`);function*xC(e){let t=wC(hS());for(let e of vC()??[])t.add(e);for(let e of tw(ew.cacheAtom()))t.add(e);for(let n of t){if(n.generation!==e||!n.recursive||!n.complete())continue;let t=n.source();t&&(yield{scope:n,tree:t})}}function SC(e,t,n){for(let{scope:r,tree:i}of xC(n)){let n=_C(i,e);if(n)return{scope:r,branch:t?n:{...n,children:[]}}}}function CC(e,t){let n=new Map;for(let r of xC(t)){let t=r.tree.path;e.path&&!t.startsWith(e.path+`/`)||n.has(t)||n.set(t,r)}if(!n.size)return;let r=new Map;function i(e){let t=n.get(e.path);if(t)return r.set(e.path,t.scope),[t.tree];let a=e.children.flatMap(i);return a.length?[{...lC(e.handle,e.path),children:a,imageCount:fC(a)}]:[]}let[a]=i(e);if(a)return{seed:a,children:r}}function wC(e,t=new Set){if(e&&!t.has(e)){t.add(e);for(let n of e.children.values())wC(n,t)}return t}var TC=m((e,t,n,r)=>{let i=Y(),a=i?.handle===e?_C(i,t):void 0,o=SC(t,n,r),s=!o&&a&&n?CC(a,r):void 0,c=wC(o?.scope??null);for(let e of s?.children.values()??[])wC(e,c);return vC.set(c),{known:a,match:o,reuse:s,owners:c}},`gallery.planNavigation`),EC=wo({search:{decode:e=>cC(e),encode:e=>cC(e)},async loader(e){let t=eC(),n=mS(),r=e.all===`1`||fy(),i=t?null:tC(),a=gC(e,r);yC(a,n);let o=e.folder??``,s=t?TC(t,o,r,n):void 0,c,l=!1;try{if(await z(Promise.resolve()),s?.match)return l=!0,{...s.match,root:t,generation:n,key:a,path:o,all:e.all===`1`};if(!t&&!i)return hS.set(null),nC.set(null),null;let u=s?.known;if(!u){let e=t?await z(dC(t,o)):{tree:i,selected:_C(i,o)??i};u=e.selected;let n=V(Y);Y.set(pC(e.tree,n?.handle===e.tree.handle?n:void 0))}let d=s?.reuse,f=V(hS),p=!t&&f?.key===a&&f.generation===n?f:_S(a,r,n,d?.children);c=p,bC(p);let h=B.require().signal,g=m(({tree:t})=>{if(h.aborted||hS()!==p)return;let n=p.source();p.source.set(r?t:{...t,children:[]});let i=mC(Y(),o,e=>pC(t,e,n));Y.set(i);let a=_C(i,o)??i;return nC.set(e.all===`1`?null:a),a},`galleryRoute.publish`);if(t){let e=g(await z(ES(u.handle,{path:o,rootName:t.name,recursive:r,onBatch:g,seed:d?.seed})));e&&rw(e,d?.children),p.complete.set(!0)}else g({tree:u});return l=!0,{scope:p,root:t,generation:n,key:a,path:o,all:e.all===`1`}}catch(e){if(!D(e)&&e instanceof DOMException&&e.name===`NotFoundError`)return EC.go({},!0),null;throw e}finally{!l&&s&&V(vC)===s.owners&&vC.set(null),!l&&c&&(V(hS)===c&&hS.set(null),c.dispose())}}}),ew=EC.loader.extend(rn());function tw(e){let t=new Set;for(let n of e?.values()??[])n.value&&wC(n.value.scope,t);return t}function nw(e){let t=wC(hS()),n=tw(ew.cacheAtom()),r=vC();for(let i of e)t.has(i)||r?.has(i)||(n.has(i)?i.deactivate():i.dispose())}function rw(e,t){let n=new Set;if(t)for(let[r,i]of t)_C(e,r)||(t.delete(r),wC(i,n));for(let[t,n]of ew.cacheAtom()){let r=n.value?.path;!r||e.path&&!r.startsWith(e.path+`/`)||_C(e,r)||ew.cacheAtom.delete(t)}nw(n)}ew.cacheAtom.extend(ei((e,t)=>{if(t){for(let[n,r]of t)e.has(n)||clearTimeout(r.clearTimeoutId);nw(tw(t))}})),vC.extend(ei((e,t)=>{t&&nw(t)})),hS.extend(ei((e,t)=>nw(wC(t??null)))),ni(ew.onFulfill,({payload:e})=>{if(!e&&!eC()&&!tC()){ew.cacheAtom.clear();return}if(!e||e.key!==hC()?.key||e.generation!==mS()||e.root!==eC())return;bC(e.scope,e.key,e.branch);let t=Y();nC.set(e.all?null:t?_C(t,e.path)??null:null)});var iw=m(()=>{sw.abort(),hC.set(null),vC.set(null),dT();let e=hS();hS.set(null),e?.deactivate(),mS.set(Symbol(`gallery root`)),ew.cacheAtom.clear()},`gallery.resetSession`);m((e,t=``)=>{let n=fy(),r=mS(),i=gC({folder:t||void 0},n);yC(i,r);let a=_S(i,n,r),o=_C(e,t)??e;a.source.set(n?o:{...o,children:[]}),Y.set(pC(e)),nC.set(_C(Y(),t)??Y()),bC(a)},`gallery.installPreloadedScope`);var aw=m(e=>{EC.go(e?{folder:e.path||void 0}:{all:`1`})},`gallery.selectFolder`),ow=()=>EC.loader.data.subscribe(),sw=m(async e=>{let t=eC();if(!t||e.childrenLoaded)return;let n=await z(uC(e));if(eC()!==t)return;let r=Y();r&&Y.set(mC(r,e.path,e=>{if(e.childrenLoaded)return e;let t=new Map(e.children.map(e=>[e.path,e]));return{...e,children:n.map(e=>t.get(e.path)??e),childrenLoaded:!0}}))},`gallery.discoverFolderChildren`).extend(ma(),Er(`manual`)),cw=F(()=>vS()?.images()??[],`currentImages`),lw=()=>vS()?.filteredImages()??[],uw=F(()=>{let e=lw();for(let t=0;t<e.length;t++)e[t][lS]=t;return e},`gallery.rows`);function dw(e,t){let n=t[lS];return e[n]===t?n:void 0}function fw(e){return dw(uw(),e)}var pw=F(()=>{let e=q();if(!e)return null;let t=fw(e);if(t===void 0)return null;let n=uw(),r=rx();return n[t+r]||(!ix()||n.length<=1?null:r===1?n[0]:n.at(-1))},`lightbox.preloadTarget`),X=F(lw,`visibleImages`).extend(()=>({position:fw}),ii(()=>{let e=new Map,t=m(t=>{for(let[n,r]of e)t.has(n)||(r(),e.delete(n),n.previewLoadPriority.set(`off`));for(let n of t)e.has(n)||(n.previewLoadPriority.set(`high`),e.set(n,n.media.thumbnail.data.subscribe()))},`gallery.syncForegroundPreviews`);return aa(()=>{let e=vS(),n=e?.previewRange(),r=new Set(e?.filteredImages().slice(n?.start,n?.end)),i=q(),a=pw();i&&r.add(i),a&&r.add(a),t(r)},`gallery.foregroundPreviews`),()=>t(new Set)})),mw=F(()=>{let e=new Set;for(let t of cw())e.add(t.selection);return e},`gallery.selectionGroups`),hw=F(()=>{let e=0;for(let t of mw())e+=t().size;return e},`gallery.totalSelected`),gw=F(()=>{let e=[];for(let t of mw())e.push(...t());return e},`gallery.selection`),_w=F(()=>{let e=uw();return gw().filter(t=>dw(e,t)!==void 0)},`gallery.visibleSelection`),vw=F(()=>{let e=hw();return!e||X()===cw()?e:e===cw().length?X().length:_w().length},`selectedCount`),yw=F(()=>{let e=hw();return e?e===cw().length?X():_w().toSorted((e,t)=>e[lS]-t[lS]):[]},`selectedImages`),bw=F(()=>cw().filter(e=>e.favorite()).map(e=>e.source),`favoriteImages`);F(()=>bw().length,`favoritesCount`);var xw=m(e=>{e.selection.toggle(e)},`selectImage`),Sw=m(()=>{for(let[e,t]of Map.groupBy(X(),e=>e.selection)){let n=new Set(e());for(let e of t)n.add(e);n.size!==e().size&&e.set(n)}},`selectAllImages`),Cw=m(()=>{for(let e of mw())e().size&&e.clear()},`clearSelection`);function ww(){let e=aa(()=>{let e=q();if(!e||e.media.viewer()?.sizedImage.pending())return;let t=pw()?.media;if(!t)return;let n=t.viewer();n&&(n.sizedImage.data(),t.display.isRawPipeline()&&n.rawEmbeddedPreviewImage.data())},`lightbox.preload`);return()=>e.unsubscribe()}var Tw=m(e=>X.position(e)!==void 0&&(q.set(e),!0),`lightbox.select`),Ew=m(e=>{if(!q())return!1;rx.set(e);let t=pw();return t?Tw(t):!1},`navigateLightbox`),eT=m(e=>{let t=X()[e];t&&Tw(t)},`openLightboxAtVisibleIndex`),tT=F(()=>{let e=q();return e?X.position(e)??0:0},`lightbox.scrubberValue`),nT=F(()=>Math.max(X().length-1,0),`lightbox.scrubberMax`),rT=1e-9,iT=e=>{let t=Math.abs(e-1)<rT?1:e,n=J();n&&(t<=1&&n.panStart.set(null),n.view.set(e=>t<=1?{zoom:t,x:0,y:0}:{...e,zoom:t}))},aT=m(()=>iT(Math.min(mx()*1.5,10)),`lightbox.zoomIn`),oT=m(()=>iT(Math.max(mx()/1.5,.1)),`lightbox.zoomOut`),sT=m(()=>{iT(1)},`lightbox.zoomReset`),cT=F(()=>{let e=q();if(!e)return``;let t=X.position(e);return t===void 0?``:`${t+1} / ${X().length}`},`lightboxCounter`),lT=F(()=>{let e=q();if(!e)return[];let t=X(),n=X.position(e);return n===void 0?[]:t.slice(Math.max(n-5,0),Math.min(n+6,t.length))},`thumbnailWindow`),uT=m(e=>{q.set(e),rx.set(1)},`openLightbox`),dT=m(()=>{q.set(null),J(),lx.setFalse()},`closeLightbox`),fT=m(async()=>{let e=q();if(e)try{await z(oy(e))}catch(e){console.error(`Failed to download image:`,e)}},`lightbox.downloadImage`).extend(ma(),Er()),pT={label:`FullHD`,longEdge:1920},mT={none:[],fullHD:[pT],both:[{label:`4K`,longEdge:3840},pT]},hT=F(()=>{let e=q();if(!e)return mT.none;let t=e.media.width()+e.media.height();return t>8e3?mT.both:t>5e3?mT.fullHD:mT.none},`lightbox.copySizes`),gT=F(()=>{if(!J())return null;let e=q(),t=`lightbox#${e.source.relativePath}.copy`,n=P(!1,`${t}.expanded`),r=m(async t=>{try{await z(ny(e,t))}finally{B.require().signal.aborted||wx()}},t).extend(ma({status:!0}),Er(`first-in-win`));return B.subscribe(()=>r.abort()),aa(async()=>{r.status().isFulfilled&&(await z(y(3e3)),r.status.reset())},`${t}.resetSuccess`),{copy:r,expanded:n}},`lightbox.copy`).extend(Er()),_T=F(()=>{let e=gT()?.copy.status();return e?.isPending?`pending`:e?.isRejected?`error`:e?.isFulfilled?`success`:`idle`},`lightbox.copyState`),vT=m(()=>{q()?.favorite.toggle()},`lightbox.toggleFavorite`),yT=m(e=>{if(!(e.ctrlKey||e.metaKey||e.altKey))switch(e.key){case`Escape`:e.stopPropagation(),dT();break;case`ArrowLeft`:case`ArrowUp`:e.preventDefault(),e.stopPropagation(),Ew(-1);break;case`ArrowRight`:case`ArrowDown`:e.preventDefault(),e.stopPropagation(),Ew(1);break;case`-`:case`_`:e.preventDefault(),e.stopPropagation(),oT();break;case`=`:case`+`:e.preventDefault(),e.stopPropagation(),aT();break;case`Backspace`:e.preventDefault(),e.stopPropagation(),sT();break;case` `:if(e.defaultPrevented||rf(e.target))return;e.preventDefault(),e.stopPropagation(),J()?.playing.toggle();break;case`f`:case`F`:e.preventDefault(),e.stopPropagation(),vT()}},`lightbox.handleKeyDown`),bT=m(e=>{u7.set(e),dT()},`setViewMode`),xT=P(null,`pendingFolderRestore`);async function ST(e,t=`read`){return typeof e.queryPermission!=`function`||e.queryPermission({mode:t})}async function CT(e,t=`read`){return typeof e.requestPermission!=`function`||await e.requestPermission({mode:t})===`granted`}var wT=m(async(e,t=`open`)=>{try{var n=x5();if(!xS())return;t===`open`&&TT.abort();let r=e??(t===`request`?xT()??iC():iC());if(!r)return;if(t===`restore`){let e=await z(ST(r));if(e!==!0&&e!==`granted`){xT.set(r);return}}else if(t===`request`&&!await z(CT(r)))return;xT.set(null),iw(),tC.set(null),Y.set(null),nC.set(null),t!==`restore`&&t!==`request`&&EC.go({},!0);let i=eC()===r;eC.set(r),iC.set(r),n.u(B.subscribe(()=>{EC.loader.abort(),eC.set(null),iw(),Y.set(null),nC.set(null)}));try{await z(i?EC.loader.retry():EC.loader()),iC.set(r)}catch(e){if(e instanceof DOMException&&e.name===`AbortError`)return;throw e}}catch(e){n.e=e}finally{n.d()}},`openFolder`).extend(ma(),Er()),TT=m(async()=>{if(!xS())return;let e;try{e=await z(SS())}catch(e){if(e instanceof DOMException&&e.name===`AbortError`)return;throw e}await z(B.spawn(wT,e,`picked`))},`pickAndOpenFolder`).extend(ma(),Er()),ET=m(()=>wT(void 0,`restore`),`restoreSelectedFolder`).extend(ma(),Er()),eE=m(()=>wT(void 0,`request`),`requestFolderRestore`).extend(ma(),Er()),tE=m(()=>{TT.abort(),wT.abort(),ET.abort(),eE.abort(),xT.set(null),iw(),oC(),EC.go({},!0)},`folder.resetOpened`),nE=new Intl.Collator(void 0,{numeric:!0,sensitivity:`base`}),rE=F(()=>nC()?.path,`folderTree.selectedPath`),iE=F(()=>Y()?.path,`folderTree.rootPath`);function aE(e,t){let n=V(e),{path:r}=n,i=`folderTree.${r}`,a=F(t=>e()??t??n,`${i}.node`),o=ga(t===0||t===1&&(n.loaded!==!1||n.children.length>0),`${i}.expanded`),s=F(()=>a().children,`${i}.childNodes`),c=F(()=>new Map(s().map(e=>[e.path,e])),`${i}.byPath`),l=F(()=>Array.from(c().keys()),`${i}.paths`).extend(li()),u=F((e=[])=>{let n=new Map(e.map(e=>[e.path,e])),r=V(c);return l().map(e=>n.get(e)??aE(()=>c().get(e),t+1)).sort((e,t)=>nE.compare(r.get(e.path).name,r.get(t.path).name))},`${i}.children`),d=F(()=>a().name,`${i}.name`),f=F(()=>a().loaded===!1?`…`:a().imageCount,`${i}.count`);return{path:r,name:d,count:f,children:u,expanded:o,label:F(()=>{let e=f();return`${d()}, ${typeof e==`number`?t2(e):`not loaded`}`},`${i}.label`),isSelected:F(()=>rE()===r,`${i}.isSelected`),hasChildren:F(()=>s().length>0||a().childrenLoaded===!1,`${i}.hasChildren`),select:m(()=>aw(a()),`${i}.select`),toggle:m(()=>{o.toggle(),o()&&sw(a())},`${i}.toggle`)}}var oE=F(()=>(mS(),iE()===void 0?null:aE(Y,0)),`folderTree.root`),sE=F(()=>lx()?q():null,`inspection.inspectedImage`),cE=F(()=>f4(sE()?.media.meta.data()?.exif),`inspection.cameraHudRows`),lE=F(()=>{let e=sE()?.media.meta.data()?.exif;return e?Object.entries(e).filter(([e])=>!vm.has(e)&&!function(e){return p4.has(e)}(e)).sort(([e],[t])=>e.localeCompare(t)).map(([t,n])=>[t,d4(t,n,e)]):[]},`inspection.exifRows`),uE=F(()=>sE()!==null,`inspection.panelExpanded`),dE=m(()=>{let e=yw(),t=!e.every(e=>e.favorite());for(let n of e)n.favorite.set(t)},`keyboardShortcuts.toggleFavoriteOnSelected`),fE=m(e=>{let t=e.target instanceof HTMLElement?e.target.tagName:void 0,n=t===`INPUT`||t===`TEXTAREA`||t===`SELECT`,r=e.ctrlKey||e.metaKey||e.altKey;if(e.key===`Escape`){if(nx()){dT();return}if(sx()){sx.set(!1);return}if(cx()){cx.set(!1);return}C9()&&oS({immediate:!0})}else{if(nx()&&!r){if(e.key===`ArrowLeft`){e.preventDefault(),Ew(-1);return}if(e.key===`ArrowRight`){e.preventDefault(),Ew(1);return}if(e.key===` `){if(e.defaultPrevented||rf(e.target))return;e.preventDefault(),J()?.playing.toggle();return}}n||(e.key===`Delete`||e.key===`Backspace`?Cw():(e.ctrlKey||e.metaKey)&&e.key===`a`?(e.preventDefault(),Sw()):r||(!nx()&&(e.key===`-`||e.key===`_`)?(e.preventDefault(),u7()===`grid`?m7():s9()):!nx()&&(e.key===`=`||e.key===`+`)?(e.preventDefault(),u7()===`grid`?p7():l9()):!nx()&&(e.key===`f`||e.key===`F`)?dE():e.key===`g`||e.key===`G`?g7():e.key===`t`||e.key===`T`?av():(e.key===`p`||e.key===`P`)&&ov()))}},`keyboardShortcuts.handleKeyDown`),pE=()=>{let e=aa(()=>{oo(document,`keydown`,fE)},`keyboardShortcuts.listener`);return()=>e.unsubscribe()},mE=F(()=>Y()!==null||wT.pending()>0||eC()!==null&&EC.loader.pending()>0?`gallery`:`empty`,`lifecycle.contentMode`),hE=ga(!0,`folderTree.sidebarVisible`),gE=F(()=>Y()!==null,`navigation.hasOpenFolder`),_E=F(()=>{let e=Y();if(!e)return[];let t=e,n=[{name:t.name,path:t.path}],r=nC()?.path;for(;r&&t.path!==r;){let e=t.children.find(({path:e})=>e===r||r.startsWith(e+`/`));if(!e)return[];n.push({name:e.name,path:e.path}),t=e}return n},`navigation.breadcrumbSegments`).extend(li(C)),vE=F(()=>nC()===null,`folderTree.isAllSelected`);async function yE(){let e=B.require().signal;e.aborted&&O(),await z(new Promise(e=>{typeof globalThis.requestAnimationFrame==`function`?globalThis.requestAnimationFrame(()=>{globalThis.setTimeout(e,0)}):globalThis.setTimeout(e,0)})),e.aborted&&O()}var bE=64,xE=()=>{let e=aa(async()=>{let e=vS();if(!e)return;let t=B.require().signal,n=new WeakSet,r=F(()=>{let{start:t,end:n}=e.previewRange(),r=e.filteredImages(),i=r.slice(t,n);for(let e=0;e<bE;e++){let a=r[n+e],o=r[t-e-1];a&&i.push(a),o&&i.push(o)}return i},`${e.name}.nearbyImages`);aa(()=>{let t=new Set(r()),n=q();n&&t.add(n),e.trimCache(t)},`${e.name}.evictDistantImages`);let i=F(()=>{let e=null;for(let t of r()){let r=t.previewLoadPriority();if(r===`high`&&t.media.thumbnail.pending()>0)return null;!e&&r===`off`&&!n.has(t)&&t.media.thumbnailLongEdge()===0&&(e=t)}return e},`${e.name}.previewDemand`);for(B.subscribe(i.subscribe());;){B.throwIfAborted(),await z(yE());let{candidate:e}=await z(la(i,e=>e?{candidate:e}:O(),`nextPreview`)),{thumbnail:r}=e.media;e.previewLoadPriority.set(`background`);try{await z(r.retry())}catch(t){D(t)||(n.add(e),console.error(`Background preview load failed:`,t))}finally{e.previewLoadPriority()===`background`&&(e.previewLoadPriority.set(`off`),t.aborted&&(r.abort(),xt(r)))}}},`gallery._backgroundPreviewLoader`);return()=>e.unsubscribe()},SE=F(()=>J()?.playing()??!1,`slideshow.playing`),CE=P(3e3,`slideshowInterval`).extend(U(`gallery.slideshowInterval`)),wE=Eo(`(prefers-reduced-motion: reduce)`),TE=Ca({interval:50,name:`slideshow._slide`}),EE=F(()=>TE.progress()*100,`slideshow._progressPercent`).extend(ii(()=>{oo(document,`visibilitychange`,()=>{document.hidden&&J()?.playing.setFalse()}),aa(async()=>{if(SE()){if(!wE()){let e=CE();do await z(TE.start(e));while(Ew(1))}J()?.playing.setFalse()}},`slideshow._autoAdvance`)})),eD=P(new Set,`imageTable.hiddenExifColumns`),tD=fS(X,`imageTable.exifColumns`,e=>{let t=new Set;for(let n of e)for(let e of n.exifKeys())t.add(e);return t},(e,t)=>new Set([...e,...t])),nD=F((e=[])=>{let t=tD();return t.size===e.length&&e.every(e=>t.has(e))?e:[...t].sort((e,t)=>e.localeCompare(t))},`imageTable.exifColumnNames`),rD=F((e=[])=>{let t=eD(),n=nD().filter(e=>!t.has(e));return n.length===e.length&&n.every((t,n)=>t===e[n])?e:n},`imageTable.visibleExifColumnNames`),iD=m(()=>{eD.set(new Set)},`imageTable.showAllExifColumns`),aD=m(()=>{eD.set(new Set(nD()))},`imageTable.hideAllExifColumns`),oD=m(e=>{eD.set(t=>{let n=new Set(t);return n.has(e)?n.delete(e):n.add(e),n})},`imageTable.toggleExifColumn`),sD=976,cD=F(()=>sD+w7()+rD().length*160,`imageTable.minWidth`),lD=`gallery-theme-fonts`,uD=`gallery-document-reset`,dD=()=>{if(typeof document>`u`)return;let e=np,t=document.getElementById(lD);if(t instanceof HTMLStyleElement){t.textContent=e;return}let n=document.createElement(`style`);n.id=lD,n.textContent=e,document.head.append(n)};dD();var fD=`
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
`,pD=`gallery-panel-motion`,mD=`
  @property --lightbox-aside {
    syntax: '<length>';
    inherits: true;
    initial-value: 0px;
  }
`,hD=()=>{if(typeof document>`u`)return;let e=document.getElementById(pD);if(e instanceof HTMLStyleElement){e.textContent=mD;return}let t=document.createElement(`style`);t.id=pD,t.textContent=mD,document.head.append(t)},gD=()=>{if(typeof document>`u`)return;let e=document.getElementById(uD);if(e instanceof HTMLStyleElement){e.textContent=fD;return}let t=document.createElement(`style`);t.id=uD,t.textContent=fD,document.head.append(t)},_D=new Set,vD=e=>{if(typeof document>`u`)return;let t=document.documentElement,n=new Set;for(let[r,i]of Object.entries(e))n.add(r),i?t.style.setProperty(r,i):t.style.removeProperty(r);for(let e of _D)n.has(e)||t.style.removeProperty(e);_D.clear();for(let e of n)_D.add(e)},yD=()=>{if(typeof document>`u`)return;let e=document.documentElement;for(let t of _D)e.style.removeProperty(t);_D.clear()},bD={"--surface-glass":`var(--bg-secondary)`,"--surface-strong":`var(--bg-elevated)`,"--card-bg":`var(--bg-elevated)`,"--card-border":`var(--border)`,"--toolbar-bg":`var(--bg-primary)`,"--panel-bg":`var(--bg-secondary)`,"--input-bg":`var(--bg-elevated)`,"--input-border":`var(--border)`,"--scrollbar-thumb":`var(--border-strong)`,"--focus-ring":`var(--accent)`,"--accent-soft":`var(--active-bg)`,"--radius-round":`999px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-control":`var(--bg-elevated)`,"--overlay-control-hover":`var(--active-bg)`,"--viewer-fg":`#fff`,"--viewer-bg":`#ffffff1a`,"--viewer-bg-hover":`#ffffff36`,"--viewer-border":`#ffffff26`,"--image-overlay":`#08070be6`,"--app-bg-image":`none`,"--surface-bg-image":`none`,"--card-bg-image":`none`,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--selected-shadow":`0 0 0 2px var(--accent)`,"--glow":`none`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`},xD={...bD,"--font-ui":`ui-rounded, "Avenir Next", system-ui, sans-serif`,"--radius-xs":`6px`,"--radius-sm":`10px`,"--radius-md":`15px`,"--radius-lg":`18px`,"--radius-xl":`24px`,"--overlay-bg":`#150f1b`,"--card-hover-shadow":`0 4px 14px var(--shadow)`},SD={light:{...xD,"--bg-primary":`#fcf7fe`,"--bg-secondary":`#efdff3`,"--bg-tertiary":`#f5eafa`,"--bg-elevated":`#fffaff`,"--accent":`#bf185e`,"--accent-hover":`#a10d4b`,"--accent-contrast":`#ffffff`,"--text-primary":`#461c48`,"--text-secondary":`#673860`,"--text-muted":`#714666`,"--border":`#e5cfea`,"--border-strong":`#b389b1`,"--hover-bg":`#f5ddee`,"--active-bg":`#f4cfe4`,"--shadow":`#52133d14`,"--shadow-strong":`#52133d2b`},dark:{...xD,"--bg-primary":`#201b25`,"--bg-secondary":`#17131c`,"--bg-tertiary":`#352b3c`,"--bg-elevated":`#2d2534`,"--accent":`#ff96c6`,"--accent-hover":`#ffb8d7`,"--accent-contrast":`#400e2b`,"--text-primary":`#fcf6ff`,"--text-secondary":`#ebd4ea`,"--text-muted":`#d0b4ce`,"--border":`#45384f`,"--border-strong":`#806381`,"--hover-bg":`#403147`,"--active-bg":`#502842`,"--shadow":`#0a030e40`,"--shadow-strong":`#0a030e70`}},CD={...bD,"--font-ui":`"Helvetica Neue", Arial, sans-serif`,"--radius-xs":`2px`,"--radius-sm":`4px`,"--radius-md":`5px`,"--radius-lg":`6px`,"--radius-xl":`8px`,"--overlay-bg":`#091610`,"--card-hover-shadow":`0 0 0 1px var(--accent)`},wD={light:{...CD,"--bg-primary":`#f5f8f4`,"--bg-secondary":`#e3efe8`,"--bg-tertiary":`#d8e6de`,"--bg-elevated":`#fcfffc`,"--accent":`#146345`,"--accent-hover":`#104e38`,"--accent-contrast":`#ffffff`,"--text-primary":`#182b24`,"--text-secondary":`#304d40`,"--text-muted":`#435e52`,"--border":`#cbdbd0`,"--border-strong":`#7b9d8c`,"--hover-bg":`#dcebe1`,"--active-bg":`#c5e5d2`,"--shadow":`#0929180d`,"--shadow-strong":`#09291824`},dark:{...CD,"--bg-primary":`#15251f`,"--bg-secondary":`#1e332b`,"--bg-tertiary":`#263e35`,"--bg-elevated":`#233a31`,"--accent":`#94dfb4`,"--accent-hover":`#b3f6ce`,"--accent-contrast":`#0e3525`,"--text-primary":`#f4f9ef`,"--text-secondary":`#d4e5da`,"--text-muted":`#b3cebf`,"--border":`#365246`,"--border-strong":`#688d7b`,"--hover-bg":`#2a473c`,"--active-bg":`#2c5143`,"--shadow":`#06180d45`,"--shadow-strong":`#06180d80`}},TD={rest:{background:`transparent`,border:`transparent`},hover:{border:`transparent`}},ED={app:{quiet:TD,action:{geometry:{radius:`999px`}},choice:{rest:{border:`transparent`}}}},eO={app:{quiet:TD,choice:TD,action:{typography:{letterSpacing:`.02em`}}}},Z=`linear-gradient(transparent, transparent)`,tO={cartoon:ip,blueprint:{dark:{"--font-ui":`ui-monospace, "SF Mono", Menlo, "Cascadia Mono", Consolas, "Liberation Mono", monospace`,"--bg-primary":`#1d3f78`,"--bg-secondary":`#132c57`,"--bg-tertiary":`#2b5190`,"--bg-elevated":`#214581`,"--surface-glass":`#1d3f78`,"--surface-strong":`var(--bg-secondary)`,"--accent":`#ecf2ff`,"--accent-hover":`#ffffff`,"--accent-soft":`#ffffff15`,"--accent-contrast":`#132c57`,"--text-primary":`#f2f5ff`,"--text-secondary":`#d0def4`,"--text-muted":`#b3c9ed`,"--card-bg":`var(--bg-primary)`,"--card-border":`#b7d0fa70`,"--border":`#b7d0fa38`,"--border-strong":`#dce9ff99`,"--toolbar-bg":`var(--bg-secondary)`,"--panel-bg":`var(--bg-secondary)`,"--input-bg":`#ffffff08`,"--input-border":`#b7d0fa70`,"--hover-bg":`#ffffff15`,"--active-bg":`#ffffff1f`,"--scrollbar-thumb":`#b7d0fa70`,"--shadow":`rgba(3, 14, 24, 0)`,"--shadow-strong":`rgba(3, 14, 24, 0)`,"--focus-ring":`#ecf2ff`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`rgba(19, 44, 87, 0.88)`,"--blueprint-viewer-surface":`rgba(19, 44, 87, 0.86)`,"--overlay-control":`#16386fdd`,"--overlay-control-hover":`#285299`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`#173467b0`,"--app-bg-image":`linear-gradient(rgba(205,224,255,.045) 1px, transparent 1px), linear-gradient(90deg, rgba(205,224,255,.045) 1px, transparent 1px), linear-gradient(rgba(205,224,255,.09) 1px, transparent 1px), linear-gradient(90deg, rgba(205,224,255,.09) 1px, transparent 1px)`,"--surface-bg-image":`none`,"--card-bg-image":Z,"--bg-size":`24px 24px, 24px 24px, 120px 120px, 120px 120px`,"--surface-bg-size":`24px 24px`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`4px`,"--card-hover-transform":`none`,"--card-hover-shadow":`0 0 0 1px var(--accent)`,"--selected-shadow":`inset 0 0 0 2px var(--accent)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`uppercase`},light:{"--font-ui":`ui-monospace, "SF Mono", Menlo, "Cascadia Mono", Consolas, "Liberation Mono", monospace`,"--bg-primary":`#f4f3ec`,"--bg-secondary":`#eeeee7`,"--bg-tertiary":`#e1e7ed`,"--bg-elevated":`#fafaf5`,"--surface-glass":`#f4f3ec`,"--surface-strong":`#eeeee7`,"--accent":`#234f9b`,"--accent-hover":`#173d80`,"--accent-soft":`#234f9b10`,"--accent-contrast":`#fafaf5`,"--text-primary":`#214985`,"--text-secondary":`#365d94`,"--text-muted":`#536e94`,"--card-bg":`#f9f9f3`,"--card-border":`#234f9b70`,"--border":`#234f9b38`,"--border-strong":`#234f9b99`,"--toolbar-bg":`var(--bg-secondary)`,"--panel-bg":`var(--bg-secondary)`,"--input-bg":`#234f9b05`,"--input-border":`#234f9b60`,"--hover-bg":`#234f9b10`,"--active-bg":`#234f9b18`,"--scrollbar-thumb":`#234f9b60`,"--shadow":`rgba(6, 34, 53, 0)`,"--shadow-strong":`rgba(6, 34, 53, 0)`,"--focus-ring":`#234f9b`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`rgba(244, 243, 236, 0.9)`,"--blueprint-viewer-surface":`rgba(238, 238, 231, 0.88)`,"--overlay-control":`#173d80dd`,"--overlay-control-hover":`#234f9b`,"--viewer-fg":`var(--text-primary)`,"--viewer-bg":`#234f9b0c`,"--viewer-bg-hover":`#234f9b20`,"--viewer-border":`var(--border-strong)`,"--image-overlay":`rgba(3, 13, 24, 0.48)`,"--app-bg-image":`linear-gradient(rgba(35,79,155,.045) 1px, transparent 1px), linear-gradient(90deg, rgba(35,79,155,.045) 1px, transparent 1px), linear-gradient(rgba(35,79,155,.09) 1px, transparent 1px), linear-gradient(90deg, rgba(35,79,155,.09) 1px, transparent 1px)`,"--surface-bg-image":`none`,"--card-bg-image":Z,"--bg-size":`24px 24px, 24px 24px, 120px 120px, 120px 120px`,"--surface-bg-size":`24px 24px`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`4px`,"--card-hover-transform":`none`,"--card-hover-shadow":`0 0 0 1px var(--accent)`,"--selected-shadow":`inset 0 0 0 2px var(--accent)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`uppercase`}},terminal:{dark:{"--font-ui":`ui-monospace, "SF Mono", Menlo, "Cascadia Mono", Consolas, "Liberation Mono", monospace`,"--bg-primary":`#0d1110`,"--bg-secondary":`#111715`,"--bg-tertiary":`#1c2521`,"--bg-elevated":`#151c19`,"--surface-glass":`var(--bg-primary)`,"--surface-strong":`var(--bg-elevated)`,"--accent":`#7ee2a0`,"--accent-hover":`#a5f0be`,"--accent-soft":`#7ee2a01f`,"--accent-contrast":`#0a130e`,"--text-primary":`#d6e4da`,"--text-secondary":`#a3b8aa`,"--text-muted":`#7c9385`,"--card-bg":`var(--bg-primary)`,"--card-border":`var(--border)`,"--border":`#24302a`,"--border-strong":`#3d5246`,"--toolbar-bg":`var(--bg-primary)`,"--panel-bg":`var(--bg-secondary)`,"--input-bg":`#151c19`,"--input-border":`#2c3a33`,"--hover-bg":`#1a2420`,"--active-bg":`#1f2f27`,"--scrollbar-thumb":`#33443b`,"--shadow":`rgba(0, 0, 0, 0)`,"--shadow-strong":`rgba(0, 0, 0, 0)`,"--focus-ring":`var(--accent)`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`#0a0d0cf5`,"--overlay-control":`#1a2420`,"--overlay-control-hover":`#2a3a32`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(0, 0, 0, 0.72)`,"--app-bg-image":`none`,"--surface-bg-image":`none`,"--card-bg-image":Z,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`none`,"--selected-shadow":`0 0 0 2px var(--accent)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`},light:{"--font-ui":`ui-monospace, "SF Mono", Menlo, "Cascadia Mono", Consolas, "Liberation Mono", monospace`,"--bg-primary":`#f6f6f1`,"--bg-secondary":`#efefe8`,"--bg-tertiary":`#e2e3da`,"--bg-elevated":`#fcfcf8`,"--surface-glass":`var(--bg-primary)`,"--surface-strong":`var(--bg-elevated)`,"--accent":`#1c6b45`,"--accent-hover":`#125034`,"--accent-soft":`#1c6b4517`,"--accent-contrast":`#fbfdf9`,"--text-primary":`#1e2722`,"--text-secondary":`#46554c`,"--text-muted":`#5f6c63`,"--card-bg":`var(--bg-primary)`,"--card-border":`var(--border)`,"--border":`#d8dbd0`,"--border-strong":`#a9b3a8`,"--toolbar-bg":`var(--bg-primary)`,"--panel-bg":`var(--bg-secondary)`,"--input-bg":`#fcfcf8`,"--input-border":`#cdd2c6`,"--hover-bg":`#e6e9df`,"--active-bg":`#dce6da`,"--scrollbar-thumb":`#bcc4b8`,"--shadow":`rgba(23, 32, 24, 0)`,"--shadow-strong":`rgba(23, 32, 24, 0)`,"--focus-ring":`var(--accent)`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`#0d1110f2`,"--overlay-control":`rgba(255, 249, 232, 0.16)`,"--overlay-control-hover":`rgba(255, 249, 232, 0.28)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(0, 0, 0, 0.52)`,"--app-bg-image":`none`,"--surface-bg-image":`none`,"--card-bg-image":Z,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`none`,"--selected-shadow":`0 0 0 2px var(--accent)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`}},paper:{dark:{"--font-ui":`ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`,"--bg-primary":`#22272e`,"--bg-secondary":`#2a313a`,"--bg-tertiary":`#38424e`,"--bg-elevated":`#303b47`,"--surface-glass":`#2a313a`,"--surface-strong":`#303b47`,"--accent":`#94b4cf`,"--accent-hover":`#b3cadf`,"--accent-soft":`#354453`,"--accent-contrast":`#202c34`,"--text-primary":`#f0f2f5`,"--text-secondary":`#c9d0d9`,"--text-muted":`#a5b1c0`,"--card-bg":`#22272e`,"--card-border":`#414c5b`,"--border":`#414c5b`,"--border-strong":`#748397`,"--toolbar-bg":`#2a313a`,"--panel-bg":`#2a313a`,"--input-bg":`#22272e`,"--input-border":`#414c5b`,"--hover-bg":`#354150`,"--active-bg":`#354453`,"--scrollbar-thumb":`#687b92`,"--shadow":`#00000020`,"--shadow-strong":`#00000040`,"--focus-ring":`#94b4cf`,"--radius-xs":`2px`,"--radius-sm":`4px`,"--radius-md":`6px`,"--radius-lg":`8px`,"--radius-xl":`12px`,"--radius-round":`20px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`rgba(14, 19, 26, 0.9)`,"--overlay-control":`rgba(228, 237, 247, 0.12)`,"--overlay-control-hover":`rgba(228, 237, 247, 0.24)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(14, 19, 26, 0.52)`,"--app-bg-image":`none`,"--surface-bg-image":`none`,"--card-bg-image":`none`,"--bg-size":`22px 22px, auto`,"--surface-bg-size":`18px 18px`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`translateY(-2px)`,"--card-hover-shadow":`none`,"--selected-shadow":`0 0 0 2px var(--accent)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`},light:{"--font-ui":`ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`,"--bg-primary":`#f7f7f2`,"--bg-secondary":`#ffffff`,"--bg-tertiary":`#eaece6`,"--bg-elevated":`#ffffff`,"--surface-glass":`#ffffff`,"--surface-strong":`#ffffff`,"--accent":`#526f86`,"--accent-hover":`#405b70`,"--accent-soft":`#e8edf0`,"--accent-contrast":`#ffffff`,"--text-primary":`#202522`,"--text-secondary":`#515b55`,"--text-muted":`#69736c`,"--card-bg":`#f7f7f2`,"--card-border":`#dfe3dc`,"--border":`#dfe3dc`,"--border-strong":`#aab4ac`,"--toolbar-bg":`#ffffff`,"--panel-bg":`#ffffff`,"--input-bg":`#f1f3ef`,"--input-border":`#dfe3dc`,"--hover-bg":`#eef2ec`,"--active-bg":`#e8edf0`,"--scrollbar-thumb":`#b1bbb2`,"--shadow":`#182c4010`,"--shadow-strong":`#182c4020`,"--focus-ring":`#526f86`,"--radius-xs":`2px`,"--radius-sm":`4px`,"--radius-md":`6px`,"--radius-lg":`8px`,"--radius-xl":`12px`,"--radius-round":`20px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`rgba(8, 6, 4, 0.88)`,"--overlay-control":`rgba(255, 249, 236, 0.14)`,"--overlay-control-hover":`rgba(255, 249, 236, 0.28)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(8, 6, 4, 0.46)`,"--app-bg-image":`none`,"--surface-bg-image":`none`,"--card-bg-image":`none`,"--bg-size":`22px 22px, auto`,"--surface-bg-size":`18px 18px`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`translateY(-2px)`,"--card-hover-shadow":`none`,"--selected-shadow":`0 0 0 2px var(--accent)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`}},polaroid:{dark:{"--font-ui":`"Inter", system-ui, sans-serif`,"--bg-primary":`#1d1a17`,"--bg-secondary":`#27221e`,"--bg-tertiary":`#3a322b`,"--bg-elevated":`#2f2923`,"--surface-glass":`#27221e`,"--surface-strong":`#2f2923`,"--accent":`#ee7b6b`,"--accent-hover":`#f39a8c`,"--accent-soft":`rgba(248, 113, 113, 0.15)`,"--accent-contrast":`#260b0b`,"--text-primary":`#fff7ed`,"--text-secondary":`#dec8af`,"--text-muted":`#ab9680`,"--card-bg":`#f8f1e3`,"--card-border":`rgba(255, 247, 237, 0.18)`,"--border":`rgba(255, 247, 237, 0.14)`,"--border-strong":`rgba(255, 247, 237, 0.24)`,"--toolbar-bg":`#1d1a17`,"--panel-bg":`#27221e`,"--input-bg":`rgba(255, 247, 237, 0.08)`,"--input-border":`rgba(255, 247, 237, 0.15)`,"--hover-bg":`rgba(255, 247, 237, 0.1)`,"--active-bg":`rgba(248, 113, 113, 0.15)`,"--scrollbar-thumb":`rgba(255, 247, 237, 0.2)`,"--shadow":`rgba(0, 0, 0, 0.28)`,"--shadow-strong":`rgba(0, 0, 0, 0.46)`,"--focus-ring":`rgba(147, 197, 253, 0.7)`,"--radius-xs":`2px`,"--radius-sm":`3px`,"--radius-md":`4px`,"--radius-lg":`5px`,"--radius-xl":`6px`,"--radius-round":`4px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`rgba(9, 6, 5, 0.9)`,"--overlay-control":`rgba(255, 247, 237, 0.13)`,"--overlay-control-hover":`rgba(255, 247, 237, 0.24)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(9, 6, 5, 0.55)`,"--app-bg-image":`none`,"--surface-bg-image":`none`,"--card-bg-image":`linear-gradient(#f8f1e3, #f8f1e3)`,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`9px 9px 24px`,"--card-padding":`9px 9px 24px`,"--card-hover-transform":`translateY(-3px) rotate(-0.6deg)`,"--card-hover-shadow":`0 22px 40px var(--shadow-strong)`,"--selected-shadow":`0 0 0 2px var(--accent), 0 22px 40px var(--shadow-strong)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`blur(12px)`,"--panel-backdrop-filter":`blur(12px)`,"--surface-clip-path":`none`,"--control-transform":`none`},light:{"--font-ui":`"Inter", system-ui, sans-serif`,"--bg-primary":`#e7dfd2`,"--bg-secondary":`#fffaf2`,"--bg-tertiary":`#dfd0bb`,"--bg-elevated":`#ffffff`,"--surface-glass":`#fffaf2`,"--surface-strong":`#ffffff`,"--accent":`#c8443a`,"--accent-hover":`#a9362d`,"--accent-soft":`rgba(217, 79, 69, 0.12)`,"--accent-contrast":`#ffffff`,"--text-primary":`#31261c`,"--text-secondary":`#655240`,"--text-muted":`#7d6a58`,"--card-bg":`#fffaf2`,"--card-border":`rgba(49, 38, 28, 0.13)`,"--border":`rgba(49, 38, 28, 0.13)`,"--border-strong":`rgba(49, 38, 28, 0.23)`,"--toolbar-bg":`#fffaf2`,"--panel-bg":`#fffaf2`,"--input-bg":`rgba(49, 38, 28, 0.055)`,"--input-border":`rgba(49, 38, 28, 0.14)`,"--hover-bg":`rgba(49, 38, 28, 0.07)`,"--active-bg":`rgba(217, 79, 69, 0.12)`,"--scrollbar-thumb":`rgba(49, 38, 28, 0.22)`,"--shadow":`rgba(49, 38, 28, 0.16)`,"--shadow-strong":`rgba(49, 38, 28, 0.28)`,"--focus-ring":`rgba(50, 93, 119, 0.7)`,"--radius-xs":`2px`,"--radius-sm":`3px`,"--radius-md":`4px`,"--radius-lg":`5px`,"--radius-xl":`6px`,"--radius-round":`4px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`rgba(9, 6, 5, 0.88)`,"--overlay-control":`rgba(255, 250, 242, 0.14)`,"--overlay-control-hover":`rgba(255, 250, 242, 0.28)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(9, 6, 5, 0.46)`,"--app-bg-image":`none`,"--surface-bg-image":`none`,"--card-bg-image":`linear-gradient(#fffaf2, #fffaf2)`,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`9px 9px 24px`,"--card-padding":`9px 9px 24px`,"--card-hover-transform":`translateY(-3px) rotate(-0.6deg)`,"--card-hover-shadow":`0 22px 40px var(--shadow-strong)`,"--selected-shadow":`0 0 0 2px var(--accent), 0 22px 40px var(--shadow-strong)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`blur(12px)`,"--panel-backdrop-filter":`blur(12px)`,"--surface-clip-path":`none`,"--control-transform":`none`}},obsidian:{dark:{"--font-ui":`"Helvetica Neue", Helvetica, Arial, sans-serif`,"--bg-primary":`#0b0c10`,"--bg-secondary":`#111218`,"--bg-tertiary":`#24252f`,"--bg-elevated":`#111218`,"--surface-glass":`#0b0c10`,"--surface-strong":`#111218`,"--accent":`#c6bfd8`,"--accent-hover":`#e5dff1`,"--accent-soft":`#c6bfd81c`,"--accent-contrast":`#0b0c10`,"--text-primary":`#e4e0e9`,"--text-secondary":`#b2adbd`,"--text-muted":`#8f8a9c`,"--card-bg":`#0b0c10`,"--card-border":`#2a2a34`,"--border":`#2a2a34`,"--border-strong":`#e4e0e9`,"--toolbar-bg":`#0b0c10`,"--panel-bg":`#111218`,"--input-bg":`#17181f`,"--input-border":`#34333e`,"--hover-bg":`#252630`,"--active-bg":`#c6bfd826`,"--scrollbar-thumb":`#4a4756`,"--shadow":`#00000024`,"--shadow-strong":`#00000050`,"--focus-ring":`#c6bfd8`,"--overlay-bg":`#08090df5`,"--overlay-control":`#1a1b23`,"--overlay-control-hover":`#363440`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`#08090ddd`,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`0 10px 28px #00000038`,"--selected-shadow":`0 0 0 3px var(--accent)`,"--glow":`none`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--app-bg-image":`none`,"--surface-bg-image":`none`,"--card-bg-image":`none`},light:{"--font-ui":`"Helvetica Neue", Helvetica, Arial, sans-serif`,"--bg-primary":`#eceaef`,"--bg-secondary":`#f5f3f7`,"--bg-tertiary":`#dcd8e1`,"--bg-elevated":`#faf9fb`,"--surface-glass":`#eceaef`,"--surface-strong":`#f5f3f7`,"--accent":`#51435f`,"--accent-hover":`#34283f`,"--accent-soft":`#51435f14`,"--accent-contrast":`#ffffff`,"--text-primary":`#24202c`,"--text-secondary":`#5c5367`,"--text-muted":`#695f73`,"--card-bg":`#f8f7fa`,"--card-border":`#d3cdd9`,"--border":`#d3cdd9`,"--border-strong":`#24202c`,"--toolbar-bg":`#f5f3f7`,"--panel-bg":`#f5f3f7`,"--input-bg":`#fcfbfd`,"--input-border":`#c6bfce`,"--hover-bg":`#e2dde8`,"--active-bg":`#51435f1a`,"--scrollbar-thumb":`#aaa2b3`,"--shadow":`#00000024`,"--shadow-strong":`#00000050`,"--focus-ring":`#51435f`,"--overlay-bg":`#08090df5`,"--overlay-control":`#1a1b23`,"--overlay-control-hover":`#363440`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`#08090ddd`,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`0 10px 28px #00000038`,"--selected-shadow":`0 0 0 3px var(--accent)`,"--glow":`none`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--app-bg-image":`none`,"--surface-bg-image":`none`,"--card-bg-image":`none`}},bauhaus:{dark:{"--font-ui":`Arial, Helvetica, sans-serif`,"--bg-primary":`#20211f`,"--bg-secondary":`#282926`,"--bg-tertiary":`#343530`,"--bg-elevated":`#30312d`,"--surface-glass":`#282926`,"--surface-strong":`#30312d`,"--accent":`#ed624e`,"--accent-hover":`#f47c69`,"--accent-soft":`rgba(237, 98, 78, 0.14)`,"--accent-contrast":`#20211f`,"--text-primary":`#f2efdf`,"--text-secondary":`#d1cfbf`,"--text-muted":`#aaa99b`,"--card-bg":`#282926`,"--card-border":`#f2efdf`,"--border":`rgba(250, 250, 250, 0.28)`,"--border-strong":`#f2efdf`,"--toolbar-bg":`#20211f`,"--panel-bg":`#282926`,"--input-bg":`rgba(250, 250, 250, 0.08)`,"--input-border":`rgba(250, 250, 250, 0.24)`,"--hover-bg":`rgba(250, 204, 21, 0.13)`,"--active-bg":`rgba(242, 239, 223, 0.1)`,"--scrollbar-thumb":`rgba(250, 204, 21, 0.45)`,"--shadow":`rgba(0, 0, 0, 0)`,"--shadow-strong":`rgba(0, 0, 0, 0)`,"--focus-ring":`rgba(250, 204, 21, 0.32)`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`rgba(225, 29, 72, 0)`,"--hero-glow-2":`rgba(250, 204, 21, 0)`,"--overlay-bg":`rgba(20, 20, 19, 0.97)`,"--overlay-control":`rgba(250, 250, 250, 0.12)`,"--overlay-control-hover":`rgba(250, 204, 21, 0.24)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(0, 0, 0, 0.56)`,"--app-bg-image":Z,"--surface-bg-image":Z,"--card-bg-image":Z,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`0 0 0 2px var(--text-primary)`,"--selected-shadow":`0 0 0 3px var(--accent)`,"--glow":`none`,"--shadow-clearance":`0px`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`uppercase`},light:{"--font-ui":`Arial, Helvetica, sans-serif`,"--bg-primary":`#f1eedf`,"--bg-secondary":`#e9e5d6`,"--bg-tertiary":`#ded9c8`,"--bg-elevated":`#ffffff`,"--surface-glass":`#e9e5d6`,"--surface-strong":`#f1eedf`,"--accent":`#c63c2b`,"--accent-hover":`#be3827`,"--accent-soft":`rgba(220, 38, 38, 0.12)`,"--accent-contrast":`#ffffff`,"--text-primary":`#151515`,"--text-secondary":`#44403c`,"--text-muted":`#69675d`,"--card-bg":`#f5f2e7`,"--card-border":`#151515`,"--border":`rgba(21, 21, 21, 0.24)`,"--border-strong":`#151515`,"--toolbar-bg":`#f1eedf`,"--panel-bg":`#f1eedf`,"--input-bg":`rgba(21, 21, 21, 0.045)`,"--input-border":`rgba(21, 21, 21, 0.22)`,"--hover-bg":`rgba(250, 204, 21, 0.18)`,"--active-bg":`rgba(21, 21, 21, 0.07)`,"--scrollbar-thumb":`rgba(21, 21, 21, 0.28)`,"--shadow":`rgba(0, 0, 0, 0)`,"--shadow-strong":`rgba(0, 0, 0, 0)`,"--focus-ring":`rgba(37, 99, 235, 0.22)`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`rgba(220, 38, 38, 0)`,"--hero-glow-2":`rgba(250, 204, 21, 0)`,"--overlay-bg":`rgba(20, 20, 19, 0.97)`,"--overlay-control":`rgba(255, 250, 240, 0.14)`,"--overlay-control-hover":`rgba(250, 204, 21, 0.28)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(0, 0, 0, 0.48)`,"--app-bg-image":Z,"--surface-bg-image":Z,"--card-bg-image":Z,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`0 0 0 2px var(--text-primary)`,"--selected-shadow":`0 0 0 3px var(--accent)`,"--glow":`none`,"--shadow-clearance":`0px`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`uppercase`}},glass:{dark:{"--font-ui":`-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`,"--bg-primary":`#111c37`,"--bg-secondary":`#192742`,"--bg-tertiary":`#354561`,"--bg-elevated":`#253555`,"--surface-glass":`var(--liquid-fill)`,"--surface-strong":`var(--liquid-fill)`,"--accent":`#a3d8ff`,"--accent-hover":`#c2e6ff`,"--accent-soft":`#89caff30`,"--accent-contrast":`#062249`,"--text-primary":`#f8fbff`,"--text-secondary":`#e2ebfd`,"--text-muted":`#d7e5fc`,"--card-bg":`var(--liquid-fill)`,"--card-border":`#ffffff66`,"--border":`#d5e9ff30`,"--border-strong":`#eaf6ff55`,"--toolbar-bg":`var(--bg-secondary)`,"--panel-bg":`color-mix(in srgb, var(--bg-secondary) 90%, transparent)`,"--input-bg":`#06152e47`,"--input-border":`#cce0ff29`,"--hover-bg":`#ffffff1c`,"--active-bg":`#ffffff2c`,"--scrollbar-thumb":`rgba(207, 207, 207, 0.26)`,"--shadow":`rgba(9, 9, 9, 0.38)`,"--shadow-strong":`rgba(9, 9, 9, 0.56)`,"--focus-ring":`#98eaff`,"--radius-xs":`10px`,"--radius-sm":`14px`,"--radius-md":`18px`,"--radius-lg":`26px`,"--radius-xl":`36px`,"--radius-round":`999px`,"--hero-glow-1":`#77e0ff4d`,"--hero-glow-2":`#b695ff40`,"--overlay-bg":`rgba(9, 9, 9, 0.9)`,"--overlay-control":`rgba(207, 207, 207, 0.14)`,"--overlay-control-hover":`rgba(175, 175, 175, 0.24)`,"--viewer-fg":`var(--text-primary)`,"--viewer-bg":`#07132d80`,"--viewer-bg-hover":`#182b50d9`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(9, 9, 9, 0.56)`,"--app-bg-image":`radial-gradient(ellipse at 2% 54%, #11607a, transparent 56%), radial-gradient(ellipse at 95% 8%, #613d79, transparent 58%), linear-gradient(155deg, #0d1e40, #263666 60%, #125174)`,"--surface-bg-image":`none`,"--card-bg-image":Z,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`0 0 0 2px #ffffffcc`,"--selected-shadow":`0 0 0 1px #0f2441, 0 0 0 3px var(--accent)`,"--glow":`none`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`blur(18px) saturate(1.35)`,"--surface-clip-path":`none`,"--control-transform":`none`,"--glass-rim":`#d7ecff33`,"--glass-rim-strong":`#edfbff99`,"--glass-specular":`linear-gradient(155deg, #ebf8ff1c, transparent 42%, #c7e4ff08)`,"--glass-lens-shadow":`inset 0 1px 3px #ffffff1f, inset 0 -1px 2px #bddfff14, 0 2px 4px #050e2624, 0 12px 30px -12px #020e2e80`},light:{"--font-ui":`-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`,"--bg-primary":`#d5e7ff`,"--bg-secondary":`#edf4ff`,"--bg-tertiary":`#c3d5ec`,"--bg-elevated":`#f6faff`,"--surface-glass":`var(--liquid-fill)`,"--surface-strong":`var(--liquid-fill)`,"--accent":`#005bc4`,"--accent-hover":`#004ea8`,"--accent-soft":`#005bc41a`,"--accent-contrast":`#ffffff`,"--text-primary":`#0c1c38`,"--text-secondary":`#253b59`,"--text-muted":`#304662`,"--card-bg":`var(--liquid-fill)`,"--card-border":`#ffffff66`,"--border":`#173c6929`,"--border-strong":`#ffffffb3`,"--toolbar-bg":`var(--bg-secondary)`,"--panel-bg":`color-mix(in srgb, var(--bg-secondary) 90%, transparent)`,"--input-bg":`#28467010`,"--input-border":`#2338581a`,"--hover-bg":`#ffffff55`,"--active-bg":`#ffffff85`,"--scrollbar-thumb":`rgba(118, 118, 118, 0.24)`,"--shadow":`rgba(24, 24, 24, 0.16)`,"--shadow-strong":`rgba(24, 24, 24, 0.26)`,"--focus-ring":`#004da9`,"--radius-xs":`10px`,"--radius-sm":`14px`,"--radius-md":`18px`,"--radius-lg":`26px`,"--radius-xl":`36px`,"--radius-round":`999px`,"--hero-glow-1":`#ffffff80`,"--hero-glow-2":`#e6ceff73`,"--overlay-bg":`rgba(17, 17, 17, 0.84)`,"--overlay-control":`#162b5126`,"--overlay-control-hover":`rgba(118, 118, 118, 0.24)`,"--viewer-fg":`var(--text-primary)`,"--viewer-bg":`#ffffffa3`,"--viewer-bg-hover":`#ffffffeb`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(17, 17, 17, 0.44)`,"--app-bg-image":`radial-gradient(ellipse at 2% 54%, #96e5ef, transparent 55%), radial-gradient(ellipse at 93% 8%, #ffcfde, transparent 53%), linear-gradient(155deg, #dceeff, #b9bdfb 60%, #bee7fa)`,"--surface-bg-image":`none`,"--card-bg-image":Z,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`0 0 0 2px #ffffffcc`,"--selected-shadow":`0 0 0 1px #fff, 0 0 0 3px var(--accent)`,"--glow":`none`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`blur(18px) saturate(1.35)`,"--surface-clip-path":`none`,"--control-transform":`none`,"--glass-rim":`#ffffff78`,"--glass-rim-strong":`#ffffffed`,"--glass-specular":`linear-gradient(155deg, #ffffff60, transparent 42%, #ffffff18)`,"--glass-lens-shadow":`inset 0 1px 3px #ffffff66, inset 0 -1px 2px #ffffff40, 0 2px 4px #2240680d, 0 12px 30px -12px #1a326c40`}},minimal:{dark:{"--font-ui":`"Helvetica Neue", Helvetica, Arial, sans-serif`,"--bg-primary":`#111111`,"--bg-secondary":`#111111`,"--bg-tertiary":`#1b1b1b`,"--bg-elevated":`#141414`,"--surface-glass":`rgba(16, 16, 16, 0.9)`,"--surface-strong":`rgba(27, 27, 27, 0.96)`,"--accent":`#d4d4d4`,"--accent-hover":`#ffffff`,"--accent-soft":`rgba(212, 212, 212, 0.12)`,"--accent-contrast":`#111111`,"--text-primary":`#f5f5f5`,"--text-secondary":`#bdbdbd`,"--text-muted":`#999999`,"--card-bg":`transparent`,"--card-border":`transparent`,"--border":`rgba(255, 255, 255, 0.1)`,"--border-strong":`rgba(255, 255, 255, 0.2)`,"--toolbar-bg":`rgba(5, 5, 5, 0.92)`,"--panel-bg":`rgba(16, 16, 16, 0.96)`,"--input-bg":`transparent`,"--input-border":`rgba(255, 255, 255, 0.13)`,"--hover-bg":`rgba(255, 255, 255, 0.08)`,"--active-bg":`rgba(255, 255, 255, 0.13)`,"--scrollbar-thumb":`rgba(255, 255, 255, 0.1)`,"--shadow":`transparent`,"--shadow-strong":`transparent`,"--focus-ring":`#ffffff`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`rgba(0, 0, 0, 0.94)`,"--overlay-control":`rgba(255, 255, 255, 0.1)`,"--overlay-control-hover":`rgba(255, 255, 255, 0.2)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(0, 0, 0, 0.58)`,"--app-bg-image":Z,"--surface-bg-image":Z,"--card-bg-image":Z,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`none`,"--selected-shadow":`0 0 0 2px var(--accent)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`},light:{"--font-ui":`"Helvetica Neue", Helvetica, Arial, sans-serif`,"--bg-primary":`#ffffff`,"--bg-secondary":`#ffffff`,"--bg-tertiary":`#eeeeee`,"--bg-elevated":`#ffffff`,"--surface-glass":`rgba(255, 255, 255, 0.9)`,"--surface-strong":`rgba(255, 255, 255, 0.98)`,"--accent":`#111111`,"--accent-hover":`#444444`,"--accent-soft":`rgba(17, 17, 17, 0.08)`,"--accent-contrast":`#ffffff`,"--text-primary":`#111111`,"--text-secondary":`#555555`,"--text-muted":`#707070`,"--card-bg":`#ffffff`,"--card-border":`transparent`,"--border":`rgba(17, 17, 17, 0.1)`,"--border-strong":`rgba(17, 17, 17, 0.2)`,"--toolbar-bg":`#ffffff`,"--panel-bg":`rgba(255, 255, 255, 0.98)`,"--input-bg":`transparent`,"--input-border":`rgba(17, 17, 17, 0.12)`,"--hover-bg":`rgba(17, 17, 17, 0.06)`,"--active-bg":`rgba(17, 17, 17, 0.08)`,"--scrollbar-thumb":`rgba(17, 17, 17, 0.12)`,"--shadow":`transparent`,"--shadow-strong":`transparent`,"--focus-ring":`#111111`,"--radius-xs":`0px`,"--radius-sm":`0px`,"--radius-md":`0px`,"--radius-lg":`0px`,"--radius-xl":`0px`,"--radius-round":`0px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`rgba(0, 0, 0, 0.9)`,"--overlay-control":`rgba(255, 255, 255, 0.14)`,"--overlay-control-hover":`rgba(255, 255, 255, 0.28)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(0, 0, 0, 0.48)`,"--app-bg-image":Z,"--surface-bg-image":Z,"--card-bg-image":Z,"--bg-size":`auto`,"--surface-bg-size":`auto`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`none`,"--selected-shadow":`0 0 0 2px var(--accent)`,"--glow":`0 0 0 transparent`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`}},retroOs:{dark:{"--font-ui":`Tahoma, "MS Sans Serif", system-ui, sans-serif`,"--bg-primary":`#12204f`,"--bg-secondary":`#182a60`,"--bg-tertiary":`#263a78`,"--bg-elevated":`#1b2d66`,"--surface-glass":`#12204f`,"--surface-strong":`#182a60`,"--accent":`#9fe3ea`,"--accent-hover":`#c2f0f4`,"--accent-soft":`#9fe3ea24`,"--accent-contrast":`#12204f`,"--text-primary":`#e6f3f5`,"--text-secondary":`#bcd9e0`,"--text-muted":`#8fb4c4`,"--card-bg":`#12204f`,"--card-border":`#3a5f94`,"--border":`#3a5f94`,"--border-strong":`#5fa0b4`,"--toolbar-bg":`#12204f`,"--panel-bg":`#182a60`,"--input-bg":`rgba(0, 0, 0, 0.16)`,"--input-border":`rgba(244, 244, 245, 0.28)`,"--hover-bg":`#22377a`,"--active-bg":`#2a4288`,"--scrollbar-thumb":`rgba(244, 244, 245, 0.24)`,"--shadow":`rgba(0, 0, 0, 0.32)`,"--shadow-strong":`rgba(0, 0, 0, 0.5)`,"--focus-ring":`#f2dd7c`,"--radius-xs":`0px`,"--radius-sm":`1px`,"--radius-md":`2px`,"--radius-lg":`3px`,"--radius-xl":`3px`,"--radius-round":`2px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`rgba(0, 0, 0, 0.9)`,"--overlay-control":`rgba(244, 244, 245, 0.12)`,"--overlay-control-hover":`rgba(96, 165, 250, 0.22)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(0, 0, 0, 0.56)`,"--app-bg-image":`none`,"--surface-bg-image":`none`,"--card-bg-image":Z,"--bg-size":`18px 18px`,"--surface-bg-size":`100% 3px`,"--border-width":`1px`,"--border-style":`solid`,"--control-border-style":`solid`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`none`,"--selected-shadow":`0 0 0 2px var(--accent), inset 2px 2px 0 rgba(255,255,255,.18)`,"--glow":`none`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`},light:{"--font-ui":`Tahoma, "MS Sans Serif", system-ui, sans-serif`,"--bg-primary":`#bfc2c7`,"--bg-secondary":`#d9d9d9`,"--bg-tertiary":`#c7c7c7`,"--bg-elevated":`#eeeeee`,"--surface-glass":`rgba(217, 217, 217, 0.98)`,"--surface-strong":`rgba(238, 238, 238, 0.98)`,"--accent":`#234e7a`,"--accent-hover":`#1b3d61`,"--accent-soft":`rgba(37, 99, 235, 0.12)`,"--accent-contrast":`#ffffff`,"--text-primary":`#111111`,"--text-secondary":`#3f3f46`,"--text-muted":`#5b5d56`,"--card-bg":`#eeeeee`,"--card-border":`#8a8a8a`,"--border":`#8a8a8a`,"--border-strong":`#3f3f46`,"--toolbar-bg":`#d9d9d9`,"--panel-bg":`#d9d9d9`,"--input-bg":`#ffffff`,"--input-border":`#8a8a8a`,"--hover-bg":`rgba(37, 99, 235, 0.1)`,"--active-bg":`rgba(37, 99, 235, 0.16)`,"--scrollbar-thumb":`rgba(17, 17, 17, 0.3)`,"--shadow":`rgba(17, 17, 17, 0.16)`,"--shadow-strong":`rgba(17, 17, 17, 0.28)`,"--focus-ring":`#234e7a`,"--radius-xs":`0px`,"--radius-sm":`1px`,"--radius-md":`2px`,"--radius-lg":`3px`,"--radius-xl":`3px`,"--radius-round":`2px`,"--hero-glow-1":`transparent`,"--hero-glow-2":`transparent`,"--overlay-bg":`rgba(0, 0, 0, 0.88)`,"--overlay-control":`rgba(255, 255, 255, 0.14)`,"--overlay-control-hover":`rgba(37, 99, 235, 0.26)`,"--viewer-fg":`#ffffff`,"--viewer-bg":`var(--overlay-control)`,"--viewer-bg-hover":`var(--overlay-control-hover)`,"--viewer-border":`rgba(255, 255, 255, 0.12)`,"--image-overlay":`rgba(0, 0, 0, 0.48)`,"--app-bg-image":`none`,"--surface-bg-image":`none`,"--card-bg-image":Z,"--bg-size":`18px 18px`,"--surface-bg-size":`100% 3px`,"--border-width":`2px`,"--border-style":`outset`,"--control-border-style":`outset`,"--card-frame-width":`0px`,"--card-padding":`0px`,"--card-hover-transform":`none`,"--card-hover-shadow":`3px 3px 0 var(--shadow)`,"--selected-shadow":`0 0 0 2px var(--accent), inset 2px 2px 0 rgba(255,255,255,.44)`,"--glow":`none`,"--toolbar-backdrop-filter":`none`,"--panel-backdrop-filter":`none`,"--surface-clip-path":`none`,"--control-transform":`none`}},workbench:em,plum:SD,grove:wD},nO=e=>tO[e],rO={foreground:`#20211f`,background:`var(--bauhaus-yellow)`,border:`var(--bauhaus-yellow)`,shadow:`none`},iO={foreground:`#ffffff`,background:`var(--bauhaus-blue)`,border:`var(--bauhaus-blue)`,shadow:`none`},aO={app:{quiet:{selected:rO,selectedHover:{...rO,background:`color-mix(in srgb, var(--bauhaus-yellow) 82%, #20211f)`},selectedPress:{...rO,background:`color-mix(in srgb, var(--bauhaus-yellow) 70%, #20211f)`,shadow:`none`}},choice:{selected:iO,selectedHover:{...iO,background:`color-mix(in srgb, var(--bauhaus-blue) 82%, #ffffff)`},selectedPress:{...iO,background:`color-mix(in srgb, var(--bauhaus-blue) 70%, #20211f)`}}},overlay:{rest:{foreground:`var(--text-primary)`,background:`var(--panel-bg)`,border:`var(--border)`,shadow:`none`},hover:{foreground:`var(--text-primary)`,background:`var(--hover-bg)`,border:`var(--border)`,shadow:`none`},press:{foreground:`var(--text-primary)`,background:`var(--active-bg)`,border:`var(--border)`,shadow:`none`},selected:rO,selectedHover:{...rO,background:`color-mix(in srgb, var(--bauhaus-yellow) 82%, #20211f)`},selectedPress:{...rO,background:`color-mix(in srgb, var(--bauhaus-yellow) 70%, #20211f)`}}},oO={rest:{background:`transparent`},typography:{fontWeight:`500`}},sO={app:{action:{typography:oO.typography},quiet:oO,choice:oO},overlay:{rest:{background:`color-mix(in srgb, var(--card-bg) 92%, transparent)`},hover:{background:`var(--bg-tertiary)`,border:`var(--border-strong)`},press:{background:`var(--card-bg)`,border:`var(--border-strong)`}}},cO={style:`dashed`,offset:`4px`,width:`2px`,color:`var(--text-primary)`},lO={rest:{foreground:`#17130f`,background:`#fffaf0`,border:`#17130f`,shadow:`2px 3px 0 #07070b`},hover:{foreground:`#17130f`,background:`#ffefc2`,border:`#17130f`,shadow:`2px 3px 0 #07070b`},press:{foreground:`#17130f`,background:`#ffe08a`,border:`#17130f`,shadow:`1px 2px 0 #07070b`},selected:{foreground:`#17130f`,background:`#ffd02e`,border:`#17130f`,shadow:`2px 3px 0 #07070b`},selectedHover:{foreground:`#17130f`,background:`#ffdf70`,border:`#17130f`,shadow:`2px 3px 0 #07070b`},selectedPress:{foreground:`#17130f`,background:`#efbb0a`,border:`#17130f`,shadow:`none`},disabled:{foreground:`#6a6155`,background:`#efe3c8`,border:`#17130f`,shadow:`none`},focus:cO},uO={rest:{foreground:`#17130f`,background:`#fffaf0`,border:`#17130f`,shadow:`2px 2px 0 #17130f`},hover:{foreground:`#17130f`,background:`#ffefc2`,border:`#17130f`,shadow:`2px 2px 0 #17130f`},press:{foreground:`#17130f`,background:`#ffe08a`,border:`#17130f`,shadow:`1px 1px 0 #17130f`},selected:lO.selected,selectedHover:lO.selectedHover,selectedPress:lO.selectedPress},dO={app:{action:{focus:cO},quiet:{focus:cO,rest:{background:`transparent`,border:`transparent`},hover:{background:`color-mix(in srgb, var(--text-primary) 10%, var(--input-bg))`,border:`var(--text-primary)`},selected:lO.selected,selectedHover:lO.selectedHover,selectedPress:lO.selectedPress},choice:{focus:cO,selected:lO.selected,selectedHover:lO.selectedHover,selectedPress:lO.selectedPress},switch:{focus:cO,selected:lO.selected,selectedHover:lO.selectedHover,selectedPress:lO.selectedPress,switch:{knobChecked:`#17130f`},hover:{background:`color-mix(in srgb, var(--text-primary) 18%, var(--bg-tertiary))`,border:`var(--text-primary)`}}},viewer:{action:lO,quiet:lO,choice:lO,switch:{...lO,switch:{knob:`#17130f`,knobChecked:`#17130f`}}},overlay:uO},fO={color:`var(--focus-ring)`,width:`2px`,offset:`2px`,style:`solid`},pO={radius:`999px`},mO={fontSize:`11px`,fontWeight:`500`},hO={foreground:`var(--text-primary)`,background:`var(--liquid-control)`,border:`transparent`,shadow:`var(--liquid-chip-shadow)`},gO={geometry:pO,focus:fO,rest:{foreground:`var(--text-primary)`,background:`transparent`,border:`transparent`,shadow:`none`},hover:{background:`var(--hover-bg)`,border:`transparent`},press:{background:`var(--active-bg)`,border:`transparent`,shadow:`inset 0 1px 3px #001c4020`},selected:hO,selectedHover:{...hO,background:`color-mix(in srgb, var(--liquid-control) 90%, white)`},selectedPress:{...hO,background:`var(--active-bg)`,shadow:`inset 0 1px 3px #001c4020`}},_O={...gO,typography:mO,rest:{...gO.rest,background:`var(--viewer-bg)`,border:`var(--viewer-border)`},hover:{...gO.hover,background:`var(--viewer-bg-hover)`},press:{...gO.press,foreground:`var(--text-primary)`}},vO=`linear-gradient(180deg, #ffffff1a, transparent 70%)`,yO=`inset 0 1px 1px #ffffff59, 0 2px 6px #00266926`,bO={foreground:`#fff`,background:`#07162b99`,border:`#ffffff52`,shadow:yO,image:vO},xO={...bO,background:`#005bc4`},SO={app:{action:{focus:fO,geometry:pO,rest:{shadow:yO,image:vO},hover:{shadow:`inset 0 1px 1px #ffffff80, 0 3px 9px #00266940`,image:vO},press:{shadow:`inset 0 2px 4px #00194040`}},quiet:gO,choice:{...gO,typography:mO},switch:{focus:fO,switch:{knob:`#fff`,knobChecked:`#fff`},rest:{background:`#7085a459`,shadow:`inset 0 1px 3px #001b3a26`},hover:{background:`#7085a480`},press:{background:`#7085a49c`},selected:{background:`#15834b`,border:`transparent`,image:vO},selectedHover:{background:`#107642`,border:`transparent`,image:vO},selectedPress:{background:`#096236`,border:`transparent`}}},viewer:{action:_O,quiet:_O,choice:{...gO,typography:mO},switch:{focus:fO}},overlay:{rest:bO,hover:{...bO,background:`#07162bc4`},press:{...bO,background:`#07162bd9`,shadow:`none`},selected:xO,selectedHover:{...xO,background:`#004ea8`},selectedPress:{...xO,background:`#003c86`,shadow:`none`}}},CO={foreground:`var(--text-primary)`,background:`transparent`,border:`transparent`,shadow:`none`},wO={foreground:`var(--text-primary)`,background:`transparent`,border:`transparent`,shadow:`inset 0 -2px 0 var(--text-primary)`},TO={rest:CO,hover:{...CO,background:`var(--hover-bg)`},press:{...CO,background:`var(--active-bg)`},selected:wO,selectedHover:{...wO,background:`var(--hover-bg)`},selectedPress:{...wO,background:`var(--active-bg)`}},EO={rest:{foreground:`#ffffff`,background:`transparent`,border:`transparent`,shadow:`none`},hover:{foreground:`#ffffff`,background:`#ffffff18`,border:`transparent`,shadow:`none`},press:{foreground:`#ffffff`,background:`#ffffff28`,border:`transparent`,shadow:`none`},selected:{foreground:`#ffffff`,background:`transparent`,border:`transparent`,shadow:`inset 0 -2px 0 #ffffff`},selectedHover:{foreground:`#ffffff`,background:`#ffffff18`,border:`transparent`,shadow:`inset 0 -2px 0 #ffffff`},selectedPress:{foreground:`#ffffff`,background:`#ffffff28`,border:`transparent`,shadow:`inset 0 -2px 0 #ffffff`}},ek={rest:{foreground:`var(--text-primary)`,background:`color-mix(in srgb, var(--bg-primary) 88%, transparent)`,border:`transparent`,shadow:`none`},hover:{foreground:`var(--text-primary)`,background:`var(--bg-primary)`,border:`transparent`,shadow:`none`},press:{foreground:`var(--text-primary)`,background:`var(--bg-tertiary)`,border:`transparent`,shadow:`none`},selected:{foreground:`#ffffff`,background:`#111111`,border:`#111111`,shadow:`none`},selectedHover:{foreground:`#ffffff`,background:`#333333`,border:`#111111`,shadow:`none`},selectedPress:{foreground:`#ffffff`,background:`#000000`,border:`#111111`,shadow:`none`}},tk={app:{action:{typography:{fontWeight:`500`}},quiet:{...TO,typography:{fontWeight:`400`}},choice:{...TO,typography:{fontWeight:`400`}}},viewer:{action:EO,quiet:EO,choice:EO},overlay:ek},nk={foreground:`#131019`,background:`#c6bfd8`,border:`#e4e0e9`,shadow:`none`},rk={selected:nk,selectedHover:{...nk,background:`#d8d3e4`},selectedPress:{...nk,background:`#b0a8c4`}},ik={rest:{background:`transparent`,border:`transparent`},typography:{fontWeight:`500`}},ak={app:{action:{typography:{fontWeight:`500`}},quiet:{...rk,...ik},choice:{...rk,...ik}},viewer:{action:rk,quiet:rk,choice:{...rk,selected:{...nk,border:`#c6bfd8`}}},overlay:{rest:{foreground:`#ded7e8`,background:`#101017db`,border:`#82758d`,shadow:`none`},hover:{foreground:`#ded7e8`,background:`#1a1a24`,border:`#82758d`,shadow:`none`},press:{foreground:`#ded7e8`,background:`#0c0c12`,border:`#82758d`,shadow:`none`},...rk}},ok={foreground:`var(--text-primary)`,background:`color-mix(in srgb, var(--paper-blush) 24%, transparent)`,border:`var(--paper-blush)`,shadow:`none`},sk={selected:ok,selectedHover:{...ok,background:`color-mix(in srgb, var(--paper-blush) 32%, transparent)`},selectedPress:{...ok,background:`color-mix(in srgb, var(--paper-blush) 40%, transparent)`}},ck={foreground:`#17232d`,background:`var(--paper-blush)`,border:`var(--paper-blush)`,shadow:`none`},lk={rest:{foreground:`#17232d`,background:`#f7f7f2`,border:`transparent`,shadow:`none`},hover:{foreground:`#17232d`,background:`#ecece6`,border:`transparent`,shadow:`none`},press:{foreground:`#17232d`,background:`#e0e0da`,border:`transparent`,shadow:`none`},selected:ck,selectedHover:{...ck,background:`color-mix(in srgb, var(--paper-blush) 78%, #17232d)`},selectedPress:{...ck,background:`color-mix(in srgb, var(--paper-blush) 64%, #17232d)`}},uk={...lk,geometry:{radius:`50%`}},dk={app:{quiet:sk,choice:sk},viewer:{action:uk,quiet:uk,choice:lk},overlay:{rest:{foreground:`var(--text-primary)`,background:`var(--panel-bg)`,border:`var(--border)`,shadow:`none`},hover:{foreground:`var(--text-primary)`,background:`var(--hover-bg)`,border:`var(--border)`,shadow:`none`},press:{foreground:`var(--text-primary)`,background:`var(--active-bg)`,border:`var(--border)`,shadow:`none`},...sk}},fk={rest:{foreground:`#f4ebd8`,background:`#272823`,border:`transparent`,shadow:`none`},hover:{foreground:`#f4ebd8`,background:`#f4ebd81c`,border:`#f4ebd84d`,shadow:`none`},press:{foreground:`#f4ebd8`,background:`#f4ebd828`,border:`#f4ebd84d`,shadow:`none`},selected:{foreground:`#272823`,background:`#fff8e9`,border:`#fff8e9`,shadow:`none`},selectedHover:{foreground:`#272823`,background:`#fff3d6`,border:`#fff3d6`,shadow:`none`},selectedPress:{foreground:`#272823`,background:`#f0e2c4`,border:`#f0e2c4`,shadow:`none`}},pk={foreground:`#fffaf2`,background:`var(--polaroid-coral)`,border:`var(--polaroid-coral)`,shadow:`none`},mk={foreground:`#fffaf2`,background:`var(--polaroid-blue)`,border:`var(--polaroid-blue)`,shadow:`none`},hk={foreground:`#ffffff`,background:`color-mix(in srgb, var(--polaroid-coral) 86%, #31261c)`,border:`color-mix(in srgb, var(--polaroid-coral) 86%, #31261c)`,shadow:`none`},gk={foreground:`#ffffff`,background:`color-mix(in srgb, var(--polaroid-coral) 74%, #31261c)`,border:`color-mix(in srgb, var(--polaroid-coral) 74%, #31261c)`,shadow:`none`},_k={app:{action:{hover:hk,press:gk,selectedHover:hk,selectedPress:gk},quiet:{selected:mk,selectedHover:{...mk,background:`color-mix(in srgb, var(--polaroid-blue) 82%, #fffaf2)`},selectedPress:{...mk,background:`color-mix(in srgb, var(--polaroid-blue) 70%, #31261c)`}},choice:{selected:mk,selectedHover:{...mk,background:`color-mix(in srgb, var(--polaroid-blue) 82%, #fffaf2)`},selectedPress:{...mk,background:`color-mix(in srgb, var(--polaroid-blue) 70%, #31261c)`}},switch:{rest:{border:`var(--border-strong)`},selected:mk,selectedHover:{...mk,background:`color-mix(in srgb, var(--polaroid-blue) 82%, #fffaf2)`},selectedPress:{...mk,background:`color-mix(in srgb, var(--polaroid-blue) 70%, #31261c)`},switch:{knob:`#fffaf2`,knobChecked:`#fffaf2`}}},viewer:{action:fk,quiet:fk,choice:fk},overlay:{rest:{foreground:`#31261c`,background:`#fffaf2`,border:`rgba(49, 38, 28, 0.18)`,shadow:`0 1px 3px rgba(49, 38, 28, 0.24)`},hover:{foreground:`#31261c`,background:`#f6ecdc`,border:`var(--polaroid-coral)`,shadow:`0 1px 3px rgba(49, 38, 28, 0.24)`},press:{foreground:`#31261c`,background:`#ecdfca`,border:`var(--polaroid-coral)`,shadow:`none`},selected:pk,selectedHover:{...pk,background:`color-mix(in srgb, var(--polaroid-coral) 82%, #fffaf2)`},selectedPress:{...pk,background:`color-mix(in srgb, var(--polaroid-coral) 70%, #31261c)`}}},Q=(e,t,n,r,i=`none`)=>({foreground:e,background:t,border:n,shadow:r,image:i}),vk=e=>({color:e[`--focus-ring`],width:`2px`,offset:`3px`,style:`solid`}),yk=(e,t,n,r)=>({radius:e[`--radius-sm`],borderWidth:e[`--border-width`],borderStyle:e[`--control-border-style`],paddingInline:t,paddingBlock:n,minHeight:r,gap:`6px`,iconSize:`16px`}),bk=(e,t,n)=>({fontFamily:e[`--font-ui`],fontSize:t,fontWeight:n,letterSpacing:`normal`,textTransform:e[`--control-transform`]}),xk=()=>({duration:`150ms`,easing:`ease`}),Sk=e=>Q(e[`--text-muted`],e[`--input-bg`],e[`--border`],`none`),Ck=e=>({rest:Q(e[`--accent-contrast`],e[`--accent`],e[`--accent`],e[`--glow`]),hover:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent-hover`],e[`--card-hover-shadow`]),press:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent-hover`],`none`),selected:Q(e[`--accent-contrast`],e[`--accent`],e[`--accent`],e[`--glow`]),selectedHover:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent-hover`],e[`--glow`]),selectedPress:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent`],`none`),disabled:Sk(e),focus:vk(e),geometry:yk(e,`13px`,`7px`,`32px`),typography:bk(e,`13px`,`600`),motion:xk()}),wk=e=>({rest:Q(e[`--text-primary`],e[`--input-bg`],e[`--input-border`],`none`),hover:Q(e[`--text-primary`],e[`--hover-bg`],e[`--text-muted`],`none`),press:Q(e[`--text-primary`],e[`--active-bg`],e[`--accent`],`none`),selected:Q(e[`--accent-contrast`],e[`--accent`],e[`--accent`],e[`--glow`]),selectedHover:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent-hover`],e[`--glow`]),selectedPress:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent`],`none`),disabled:Sk(e),focus:vk(e),geometry:yk(e,`12px`,`6px`,`32px`),typography:bk(e,`13px`,`600`),motion:xk()}),Tk=e=>({rest:Q(e[`--text-primary`],e[`--bg-secondary`],e[`--border`],`none`),hover:Q(e[`--text-primary`],e[`--hover-bg`],e[`--accent`],`none`),press:Q(e[`--text-primary`],e[`--active-bg`],e[`--accent`],`none`),selected:Q(e[`--accent-contrast`],e[`--accent`],e[`--accent`],e[`--glow`]),selectedHover:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent-hover`],e[`--glow`]),selectedPress:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent-hover`],`none`),disabled:Sk(e),focus:vk(e),geometry:yk(e,`12px`,`6px`,`32px`),typography:bk(e,`13px`,`600`),motion:xk()}),Ek=e=>({rest:Q(e[`--text-primary`],e[`--bg-tertiary`],e[`--border`],`none`),hover:Q(e[`--text-primary`],e[`--hover-bg`],e[`--border-strong`],`none`),press:Q(e[`--text-primary`],e[`--active-bg`],e[`--border-strong`],`none`),selected:Q(e[`--accent-contrast`],e[`--accent`],e[`--accent`],`none`),selectedHover:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent-hover`],`none`),selectedPress:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent`],`none`),disabled:Sk(e),focus:vk(e),geometry:{...yk(e,`0px`,`0px`,`22px`),radius:e[`--radius-round`]},typography:bk(e,`13px`,`500`),motion:{duration:`200ms`,easing:`ease`},switch:{knob:e[`--text-primary`],knobChecked:e[`--accent-contrast`],width:`40px`,height:`22px`,knobSize:`14px`}}),eA=e=>({rest:Q(`var(--viewer-fg)`,`var(--viewer-bg)`,`var(--viewer-border)`,e[`--glow`]),hover:Q(`var(--viewer-fg)`,`var(--viewer-bg-hover)`,`var(--viewer-border)`,e[`--glow`]),press:Q(`var(--viewer-fg)`,`var(--viewer-bg-hover)`,`var(--viewer-border)`,`none`),selected:Q(e[`--accent-contrast`],e[`--accent`],e[`--accent`],e[`--glow`]),selectedHover:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent-hover`],e[`--glow`]),selectedPress:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent`],`none`),disabled:Q(`color-mix(in srgb, var(--viewer-fg) 45%, transparent)`,`var(--viewer-bg)`,`var(--viewer-border)`,`none`),focus:{...vk(e),color:`var(--viewer-fg)`,offset:`2px`},geometry:{...yk(e,`10px`,`4px`,`36px`),radius:e[`--radius-round`]},typography:bk(e,`12px`,`600`),motion:xk()}),tA=e=>({...eA(e),geometry:{...yk(e,`0px`,`0px`,`22px`),radius:e[`--radius-round`]},switch:{knob:`var(--viewer-fg)`,knobChecked:e[`--accent-contrast`],width:`40px`,height:`22px`,knobSize:`14px`}}),nA=e=>({rest:Q(e[`--text-primary`],e[`--overlay-control`],e[`--border`],`none`),hover:Q(e[`--text-primary`],e[`--overlay-control-hover`],e[`--border-strong`],`none`),press:Q(e[`--text-primary`],e[`--overlay-control-hover`],e[`--border-strong`],`none`),selected:Q(e[`--accent-contrast`],e[`--accent`],e[`--accent`],e[`--glow`]),selectedHover:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent-hover`],e[`--glow`]),selectedPress:Q(e[`--accent-contrast`],e[`--accent-hover`],e[`--accent`],`none`)}),rA=(e,t)=>{if(t===`viewer`){let t=eA(e);return{action:t,quiet:t,choice:t,switch:tA(e)}}return{action:Ck(e),quiet:wk(e),choice:Tk(e),switch:Ek(e)}},iA=e=>typeof e==`object`&&!!e&&!Array.isArray(e),aA=(e,t)=>{let n={...e};for(let[e,r]of Object.entries(t)){if(r===void 0)continue;let t=n[e];n[e]=iA(t)&&iA(r)?aA(t,r):r}return n},oA=(e,t)=>!t||!iA(e)||!iA(t)?e:aA(e,t),sA=(e,t)=>oA({app:rA(e,`app`),viewer:rA(e,`viewer`),overlay:nA(e)},t),cA=[`foreground`,`background`,`border`,`shadow`],lA=[`rest`,`hover`,`press`,`selected`,`selectedHover`,`selectedPress`],uA=(e,t)=>cA.every(n=>e[n]===t[n]),dA=(e,t)=>{for(let n of cA)if(!e[n])throw Error(`${t}.${n} is required`)},fA=(e,t,n)=>{if(uA(e,t))throw Error(`${n} must change at least one paint property`)},pA=(e,t)=>{for(let n of[`app`,`viewer`])for(let r of[`action`,`quiet`,`choice`,`switch`]){let i=e[n][r],a=`${t}/${n}/${r}`;for(let e of[`rest`,`hover`,`press`,`selected`,`selectedHover`,`selectedPress`,`disabled`])dA(i[e],`${a}/${e}`);if(fA(i.rest,i.hover,`${a} rest vs hover`),fA(i.selected,i.selectedHover,`${a} selected vs selected-hover`),fA(i.rest,i.press,`${a} rest vs press`),fA(i.selected,i.selectedPress,`${a} selected vs selected-press`),!i.focus.color||!i.focus.width||!i.focus.offset)throw Error(`${a}/focus is incomplete`);if(r===`switch`){let t=e[n].switch.switch;if(!t.knob||!t.knobChecked||!t.width||!t.height||!t.knobSize)throw Error(`${a}/switch extras are incomplete`)}}for(let n of lA)dA(e.overlay[n],`${t}/overlay/${n}`);fA(e.overlay.rest,e.overlay.hover,`${t}/overlay rest vs hover`),fA(e.overlay.selected,e.overlay.selectedHover,`${t}/overlay selected vs selected-hover`)},mA=e=>e===`selectedHover`?`selected-hover`:e===`selectedPress`?`selected-press`:e,hA=[`app`,`viewer`,`overlay`],gA=(e,t=hA)=>{let n={},r=(e,t)=>{n[e]=t},i=t.includes(`app`),a=t.includes(`viewer`),o=t.includes(`overlay`);for(let t of[`app`,`viewer`])if((t!==`app`||i)&&(t!==`viewer`||a))for(let n of[`action`,`quiet`,`choice`,`switch`]){let i=e[t][n],a=`--ui-${t}-${n}`;for(let e of[`rest`,`hover`,`press`,`selected`,`selectedHover`,`selectedPress`,`disabled`]){let t=mA(e);r(`${a}-${t}-fg`,i[e].foreground),r(`${a}-${t}-bg`,i[e].background),r(`${a}-${t}-border`,i[e].border),r(`${a}-${t}-shadow`,i[e].shadow),r(`${a}-${t}-image`,i[e].image??`none`)}if(r(`${a}-focus-color`,i.focus.color),r(`${a}-focus-width`,i.focus.width),r(`${a}-focus-offset`,i.focus.offset),r(`${a}-focus-style`,i.focus.style),r(`${a}-radius`,i.geometry.radius),r(`${a}-border-width`,i.geometry.borderWidth),r(`${a}-border-style`,i.geometry.borderStyle),r(`${a}-pad-x`,i.geometry.paddingInline),r(`${a}-pad-y`,i.geometry.paddingBlock),r(`${a}-min-height`,i.geometry.minHeight),r(`${a}-gap`,i.geometry.gap),r(`${a}-icon-size`,i.geometry.iconSize),r(`${a}-font-family`,i.typography.fontFamily),r(`${a}-font-size`,i.typography.fontSize),r(`${a}-font-weight`,i.typography.fontWeight),r(`${a}-letter-spacing`,i.typography.letterSpacing),r(`${a}-text-transform`,i.typography.textTransform),r(`${a}-duration`,i.motion.duration),r(`${a}-easing`,i.motion.easing),n===`switch`){let n=e[t].switch.switch;r(`${a}-knob`,n.knob),r(`${a}-knob-checked`,n.knobChecked),r(`${a}-width`,n.width),r(`${a}-height`,n.height),r(`${a}-knob-size`,n.knobSize)}}if(!o)return n;for(let t of lA){let n=mA(t);r(`--ui-overlay-${n}-fg`,e.overlay[t].foreground),r(`--ui-overlay-${n}-bg`,e.overlay[t].background),r(`--ui-overlay-${n}-border`,e.overlay[t].border),r(`--ui-overlay-${n}-shadow`,e.overlay[t].shadow),r(`--ui-overlay-${n}-image`,e.overlay[t].image??`none`)}return n},_A={foreground:`var(--retro-ink, var(--text-primary))`,background:`var(--retro-face, var(--input-bg))`,border:`var(--retro-edge, var(--border))`,shadow:`var(--retro-raised)`},vA={..._A,background:`color-mix(in srgb, var(--retro-face, var(--input-bg)) 78%, #ffffff)`,shadow:`var(--retro-raised)`},yA={..._A,shadow:`var(--retro-inset)`},bA={foreground:`#ffffff`,background:`#234e7a`,border:`#234e7a`,shadow:`var(--retro-inset)`},xA={rest:_A,hover:vA,press:yA,selected:bA,selectedHover:{...bA,background:`#1b3d61`,border:`#1b3d61`},selectedPress:{...bA,background:`#163250`,border:`#163250`,shadow:`var(--retro-inset)`},geometry:{radius:`0px`,borderWidth:`1px`,borderStyle:`solid`}},SA={foreground:`#d9f1f3`,background:`#1b2d66`,border:`#3a5f94`,shadow:`none`},CA={foreground:`#12204f`,background:`#7fcbd4`,border:`#7fcbd4`,shadow:`none`},wA={foreground:`#12204f`,background:`#9fe3ea`,border:`#9fe3ea`,shadow:`none`},TA={rest:SA,hover:{...SA,background:`#1f6f7a`,border:`#5fb3bf`},press:CA,selected:wA,selectedHover:{...wA,background:`#c2f0f4`},selectedPress:CA},EA={...TA,geometry:{radius:`0px`,borderWidth:`1px`,borderStyle:`solid`}},ej={rest:_A,hover:vA,press:yA,selected:bA,selectedHover:{...bA,background:`#1b3d61`,border:`#1b3d61`},selectedPress:{...bA,background:`#163250`,border:`#163250`}},tj=e=>e===`dark`?{app:{action:EA,quiet:EA,choice:EA},viewer:{action:EA,quiet:EA,choice:EA},overlay:TA}:{app:{action:xA,quiet:xA,choice:xA},viewer:{action:xA,quiet:xA,choice:xA},overlay:ej},nj={rest:{background:`transparent`,border:`transparent`},hover:{border:`transparent`},press:{border:`transparent`},geometry:{radius:`8px`},typography:{fontWeight:`500`}},rj={foreground:`var(--text-primary)`,background:`var(--active-bg)`,border:`transparent`,shadow:`none`},ij={...nj,selected:rj,selectedHover:{...rj,background:`var(--border-strong)`},selectedPress:{...rj,background:`var(--border-strong)`}},aj={foreground:`#ffffff`,border:`transparent`},oj={app:{action:{geometry:{radius:`8px`},typography:{fontWeight:`500`}},quiet:nj,choice:ij,switch:{hover:{background:`var(--border-strong)`},press:{background:`var(--border-strong)`}}},viewer:{action:{geometry:{radius:`8px`}},quiet:{geometry:{radius:`8px`}},choice:{geometry:{radius:`8px`}}},overlay:{rest:aj,hover:aj,press:aj}},sj={rest:{background:`transparent`,border:`transparent`},hover:{border:`transparent`},typography:{fontSize:`12px`,fontWeight:`500`}},cj={foreground:`var(--accent)`,background:`var(--bg-primary)`,border:`var(--border-strong)`},lj={app:{action:{typography:sj.typography},quiet:sj,choice:sj},viewer:{choice:{typography:sj.typography}},overlay:{rest:cj,hover:{...cj,background:`var(--bg-tertiary)`,border:`var(--accent)`},press:{...cj,background:`var(--active-bg)`,border:`var(--accent)`}}},uj=[`blueprint`,`terminal`,`paper`,`polaroid`,`obsidian`,`bauhaus`,`glass`,`minimal`,`retroOs`,`cartoon`,`workbench`,`plum`,`grove`],dj=[{value:`cartoon`,label:`Cartoon`,swatches:[`#ffd02e`,`#d43a26`,`#17130f`]},{value:`blueprint`,label:`Blueprint`,swatches:[`#234fa0`,`#dbe7fa`,`#f4f3ec`]},{value:`terminal`,label:`Terminal`,swatches:[`#7ee2a0`,`#0d1110`,`#f6f6f1`]},{value:`paper`,label:`Paper`,swatches:[`#526f86`,`#e8b4bc`,`#f7f7f2`]},{value:`polaroid`,label:`Polaroid`,swatches:[`#d94f45`,`#f6ead2`,`#5f7ea3`]},{value:`obsidian`,label:`Obsidian`,swatches:[`#0b0c10`,`#51435f`,`#c6bfd8`]},{value:`bauhaus`,label:`Bauhaus`,swatches:[`#c63c2b`,`#e8bb35`,`#254bbc`]},{value:`glass`,label:`Glass`,swatches:[`#93deef`,`#a698ed`,`#16254a`]},{value:`minimal`,label:`Minimal`,swatches:[`#111111`,`#777777`,`#f7f7f7`]},{value:`retroOs`,label:`Retro OS`,swatches:[`#2563eb`,`#c7c7c7`,`#3f3f46`]},{value:`workbench`,label:`Workbench`,swatches:[`#346bf1`,`#111111`,`#fcfcfc`]},{value:`plum`,label:`Plum`,swatches:[`#bf185e`,`#efdff3`,`#241e2a`]},{value:`grove`,label:`Grove`,swatches:[`#146345`,`#94dfb4`,`#192c25`]}],fj={cartoon:dO,blueprint:sO,terminal:lj,paper:dk,polaroid:_k,obsidian:ak,bauhaus:aO,glass:SO,minimal:tk,retroOs:tj,workbench:oj,plum:ED,grove:eO},pj=(e,t)=>typeof e==`function`?e(t):e,mj=(e,t)=>{let n=sA(nO(e)[t],pj(fj[e],t));return pA(n,`${e}/${t}`),n},hj=(e,t)=>({...nO(e)[t],...gA(mj(e,t))});for(let e of uj)mj(e,`light`),mj(e,`dark`);var gj=ys(`theme-pack`,[`blueprint`,`terminal`,`paper`,`polaroid`,`obsidian`,`bauhaus`,`glass`,`minimal`,`retroOs`,`cartoon`,`workbench`,`plum`,`grove`]),_j=ys(`theme-mode`,[`light`,`dark`]),vj=Object.fromEntries(uf.map(e=>[e,``])),yj=e=>typeof e==`function`?e():e??tv(),bj=e=>typeof e==`function`?e():e??iv(),xj=/Chrome\/|Chromium\//.test(navigator.userAgent),Sj=`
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
    --bauhaus-display: Futura, 'Century Gothic', 'Avenir Next', 'Helvetica Neue', Arial, sans-serif;
    input:focus-visible {
      outline: 2px solid var(--text-primary);
      outline-offset: 3px;
    }
    --header-inline-pad: 28px;
    #gallery-toolbar {
      min-height: 68px;
      padding: 14px var(--header-inline-pad);
      gap: 16px;
      overflow: visible;
      border-bottom: 2px solid var(--text-primary);
      box-shadow: none;
      border-image: linear-gradient(90deg, var(--bauhaus-red) 0 17%, var(--bauhaus-yellow) 17% 34%, var(--bauhaus-blue) 34% 51%, var(--text-primary) 51%) 1;
      border-bottom-width: 3px;
    }
    #gallery-brand {
      font-family: var(--bauhaus-display);
      font-size: 24px;
      font-weight: 700;
      letter-spacing: -.03em;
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
      letter-spacing: 0.04em;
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
    #gallery-empty [role='region'] {
      width: 100%;
      min-height: 460px;
      padding: 32px calc(min(460px, 46%) + 40px) 32px 0;
      border: none;
      background: none;
      box-shadow: none;
      overflow: visible;
      justify-items: start;
      align-content: center;
      gap: 24px;
    }
    #empty-gallery-mark { display: none; }
    #empty-gallery-title {
      font-family: var(--bauhaus-display);
      font-size: clamp(42px, 4.8vw, 70px);
      line-height: 1;
      font-weight: 700;
      letter-spacing: -0.045em;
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
      justify-content: center;
      min-height: 50px;
      margin-top: 8px;
      padding: 15px 20px;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }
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
      width: 8px; height: 8px;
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
    aside[role='dialog'] h2 { font: 700 26px var(--bauhaus-display); letter-spacing: -0.03em; }
    aside[role='dialog'] h3 {
      border-top: 1px solid var(--border);
      padding-top: 16px;
      letter-spacing: 0.04em;
    }
    [role='treeitem'][aria-selected='true'] { color: var(--text-primary); font-weight: 700; box-shadow: inset 3px 0 var(--accent); }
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
    --cartoon-ink: #17130f;
    --cartoon-spot: #ffd02e;
    --cartoon-display: 'Gallery Bangers', Impact, sans-serif;
    --folder-header-rail-height: 52px;
    --folder-toggle-inset: 22px;
    &[data-theme-mode='dark'] { --cartoon-ink: #07070b; }
    padding: 10px;
    gap: 10px;

    input:focus-visible, [tabindex='0']:focus-visible {
      outline: 2px dashed var(--text-primary);
      outline-offset: 4px;
    }
    svg { stroke-width: 2.2; flex-shrink: 0; }

    #gallery-toolbar {
      min-height: 64px;
      padding: 10px 18px;
      border: 2px solid var(--cartoon-ink);
      border-radius: 16px;
      box-shadow: 3px 4px 0 var(--cartoon-ink);
    }
    #gallery-brand {
      margin-right: 4px;
      font: 400 30px/1 var(--cartoon-display);
      letter-spacing: .02em;
      gap: 10px;
    }
    #gallery-brand > span:first-child {
      width: 32px; height: 32px;
      font-size: 20px;
      color: var(--cartoon-ink);
      background: var(--cartoon-spot);
      border: 2px solid var(--cartoon-ink);
      border-radius: 9px;
      box-shadow: 2px 2px 0 var(--cartoon-ink);
    }
    #gallery-toolbar input { width: 210px; }
    #gallery-workspace { gap: 12px; padding: 0 3px 4px 0; }
    #gallery-workspace > div:last-child {
      position: relative;
      isolation: isolate;
      background: var(--bg-secondary);
      border: 2px solid var(--cartoon-ink);
      border-radius: 16px;
      box-shadow: 3px 4px 0 var(--cartoon-ink);
    }
    /* A dot screen in one corner; photographs stay untouched. */
    #gallery-workspace > div:last-child::before {
      content: '';
      position: absolute;
      inset: 0;
      z-index: -1;
      pointer-events: none;
      border-radius: inherit;
      background: radial-gradient(circle, var(--cartoon-dots, #d43a26) 1.6px, transparent 1.9px) 0 0 / 8px 8px;
      opacity: .28;
      mask-image: linear-gradient(145deg, transparent 58%, #000);
    }
    &[data-theme-mode='dark'] { --cartoon-dots: #8b8fd6; }
    #gallery-pathbar {
      min-height: 52px;
      padding: 6px 16px;
      background: transparent;
      border: 0;
    }
    #gallery-pathbar nav { font: 400 22px/1 var(--cartoon-display); letter-spacing: .03em; }
    #gallery-pathbar nav span { font-weight: 400; }
    main { background: transparent; padding: 6px 16px 20px; }
    #gallery-folder-sidebar {
      border: 2px solid var(--cartoon-ink);
      border-radius: 16px;
      box-shadow: 3px 4px 0 var(--cartoon-ink);
      padding: 12px 10px;
    }
    #gallery-folder-sidebar [role='treeitem'] {
      min-height: 36px;
      font-weight: 600;
      border: 2px solid transparent;
    }
    #gallery-folder-sidebar [aria-selected='true'] {
      border-color: var(--cartoon-ink);
      box-shadow: 2px 2px 0 var(--cartoon-ink);
      color: #17130f;
      background: var(--cartoon-spot);
    }
    #gallery-folder-sidebar [aria-selected='true'] > :is(button, span:last-child) { color: #17130f; }
    [data-gap]:not([data-gap='none']) {
      display: flex;
      flex-direction: column;
      aspect-ratio: auto;
      box-shadow: none;
    }
    [data-gap]:not([data-gap='none']):hover { border-color: var(--cartoon-ink); box-shadow: var(--card-hover-shadow); }
    [data-gap][data-selected='true'] { box-shadow: var(--selected-shadow); }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative;
      inset: auto;
      aspect-ratio: 1;
      flex-shrink: 0;
      border-radius: 0;
    }
    /* Narration boxes sit under the picture instead of lettering over it. */
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: relative;
      margin: 0;
      padding: 8px 10px;
      border-top: 2px solid var(--cartoon-ink);
      border-radius: 0;
      background: var(--card-bg);
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div { color: var(--text-primary); font-weight: 600; }
    [data-gap]:not([data-gap='none']) [data-caption] > div + div { color: var(--text-muted); font-weight: 500; }
    [data-gap]:not([data-gap='none']):is(:hover, :focus-within, [data-selected='true']) [data-caption] { background: var(--cartoon-spot); }
    [data-gap]:not([data-gap='none']):is(:hover, :focus-within, [data-selected='true']) [data-caption] > div { color: #17130f; }

    #gallery-empty [role='region'] {
      width: min(540px, 100%);
      background: var(--bg-secondary);
      border: 3px solid var(--cartoon-ink);
      box-shadow: 7px 9px 0 var(--cartoon-ink);
    }
    #empty-gallery-mark {
      color: #17130f;
      background: var(--cartoon-spot);
      border: 3px solid var(--cartoon-ink);
      box-shadow: 4px 5px 0 var(--cartoon-ink);
      transform: rotate(-4deg);
    }
    #empty-gallery-title { font: 400 clamp(36px, 6vw, 50px)/1 var(--cartoon-display); letter-spacing: .02em; }
    --panel-end-gap: 6px;
    aside[role='dialog'] {
      top: 6px;
      right: 6px;
      bottom: 6px;
      height: auto;
      border: 2px solid var(--cartoon-ink);
      border-radius: 16px;
      box-shadow: none;
      max-width: calc(100vw - 12px);
      &[data-open='true'] { box-shadow: 3px 4px 0 var(--cartoon-ink); }
      h2 { font: 400 28px/1 var(--cartoon-display); letter-spacing: .03em; }
      h3 { margin-top: 22px; margin-bottom: 12px; }
    }
    #gallery-lightbox {
      #lightbox-toolbar > span { font: 400 20px var(--cartoon-display); }
    }
    @media (max-width: 700px) {
      padding: 6px;
      gap: 8px;
      #gallery-toolbar { padding: 8px 12px; min-height: 58px; }
      #gallery-workspace { gap: 8px; padding: 0 3px 4px 0; }
      #gallery-pathbar { flex-wrap: wrap; padding: 8px 12px; }
      main { padding: 4px 8px 14px; }
    }
    @media (prefers-reduced-motion: reduce) {
      [data-gap] { transition: none; }
      [data-gap]:hover { transform: none; }
    }
  }

  ${dp}
  
  &[data-theme-pack='polaroid'] {
    --polaroid-hand: 'Bradley Hand', 'Segoe Print', 'Ink Free', cursive;
    --polaroid-ink: #31261c;
    --polaroid-coral: #c8443a;
    --polaroid-blue: #426f97;
    --polaroid-paper: #fffaf2;
    --polaroid-tape: rgba(235, 202, 139, 0.9);
    --polaroid-desk: radial-gradient(ellipse at 50% 0%, #f3ecdf, transparent 70%), #e3dacb;
    --polaroid-spectrum: linear-gradient(90deg, #4a86ad 0 20%, #5f9b7d 0 40%, #e2b045 0 60%, #dc7f3e 0 80%, #c8443a 0);

    &[data-theme-mode='dark'] {
      --polaroid-desk: radial-gradient(ellipse at 50% 0%, #2b2621, transparent 70%), #1d1a17;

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
      box-shadow: none;
      position: relative;
    }
    #gallery-toolbar::after {
      content: '';
      position: absolute;
      bottom: -2px;
      left: 18px;
      width: 116px;
      height: 3px;
      background: var(--polaroid-spectrum);
      pointer-events: none;
    }
    #gallery-brand {
      color: var(--text-primary);
      font-family: 'Helvetica Neue', Arial, sans-serif;
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -0.05em;
      text-transform: none;
    }
    #gallery-brand > span:first-child {
      width: 34px;
      height: 34px;
      border-radius: 0;
      background: none;
      box-shadow: none;
    }
    #gallery-toolbar input {
      border-color: var(--input-border);
      border-radius: 2px;
      box-shadow: none;
    }
    #gallery-toolbar input:focus { border-color: var(--polaroid-coral); }

    [data-gap] {
      border-color: var(--card-border);
      box-shadow: 0 1px 2px var(--shadow), 0 8px 18px -4px var(--shadow);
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
      font-family: var(--polaroid-hand);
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
      padding: 20px 12px;
      background: none;
      backdrop-filter: none;
      box-shadow: none;
    }
    #gallery-folder-sidebar [role='treeitem'] {
      min-height: 34px;
      border-radius: 2px;
    }
    /* The open album is a paper label resting on the desk. */
    #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] {
      background: var(--polaroid-paper);
      color: var(--polaroid-ink);
      font-weight: 600;
      box-shadow: inset 3px 0 var(--polaroid-coral), 0 1px 2px var(--shadow), 0 6px 14px -6px var(--shadow-strong);
    }
    #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] > :is(button, span:last-child) { color: #7d6a58; }
    aside[role='dialog'] { border-left-color: var(--border); }
    aside[role='dialog'] h2 { font: 26px/1.2 var(--polaroid-hand); }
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

    /* The welcome card is itself a fresh print, with a sunset still developing. */
    #gallery-empty [role='region'] {
      --text-primary: var(--polaroid-ink);
      --text-secondary: #655240;
      width: min(440px, 100%);
      gap: 14px;
      padding: 18px 18px 32px;
      border: 0;
      background: var(--polaroid-paper);
      box-shadow: 0 1px 3px var(--shadow), 0 28px 60px -12px var(--shadow-strong);
      transform: rotate(-.8deg);
    }
    #empty-gallery-mark {
      width: 100%;
      height: clamp(150px, 26vh, 230px);
      margin-bottom: 8px;
      border-radius: 1px;
      background:
        radial-gradient(120% 90% at 18% 122%, #33424d 60%, transparent 60.4%),
        radial-gradient(130% 84% at 88% 124%, #4f6673 60%, transparent 60.4%),
        radial-gradient(circle at 62% 52%, #fff0c9 0 8%, #ffdf9e66 8.6%, transparent 34%),
        linear-gradient(#5d8ba8, #a9b9ae 34%, #efc58c 58%, #dd8a5b 78%);
      box-shadow: inset 0 0 0 1px #31261c1f, inset 0 0 40px #31261c30;
    }
    #empty-gallery-mark svg { display: none; }
    #empty-gallery-title { font: 400 clamp(26px, 5vw, 32px)/1.15 var(--polaroid-hand); letter-spacing: 0; }
    #empty-gallery-description { font-size: 14px; max-width: 340px; }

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
        font-family: var(--polaroid-hand);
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
      [data-gap]:hover,
      [data-gap]:focus-within { transform: none !important; }
    }
    @media (max-width: 600px) {
      #gallery-toolbar::after { left: 12px; }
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
      --retro-face: #182a60;
      --retro-paper: #12204f;
      --retro-ink: #9fe3ea;
      --retro-muted: #8fb4c4;
      --retro-light: #5fa0b4;
      --retro-edge: #3a5f94;
      --retro-desktop: #12204f;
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
      content: '';
      position: absolute;
      inset: 3px 3px auto;
      height: 28px;
      background: var(--retro-title);
      pointer-events: none;
    }
    #gallery-brand {
      position: absolute;
      top: 3px; left: 9px;
      height: 28px;
      gap: 7px;
      color: #fff;
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0;
    }
    #gallery-brand > span:first-child {
      width: 18px; height: 18px;
      font-size: 12px;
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
        linear-gradient(160deg, #4b8d88, #2f6c70);
      background-size: auto;
      box-shadow: inset 2px 2px 0 #193a3c80;
    }
    #gallery-folder-sidebar {
      padding: 12px 10px;
      border: 1px solid var(--retro-edge);
      box-shadow: var(--retro-raised);
      background-image: none;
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
      --far-font: ui-monospace, Menlo, 'Cascadia Mono', 'Lucida Console', Consolas, monospace;
      #gallery-toolbar, #gallery-pathbar, #gallery-folder-sidebar,
      main, aside[role='dialog'], button, input {
        font-family: var(--far-font);
        text-shadow: none;
      }
      #gallery-toolbar {
        min-height: 86px;
        padding-top: 34px;
        border: 1px solid #3a5f94;
        box-shadow: none;
      }
      #gallery-toolbar::before {
        background: #1f5f74;
        height: 24px;
      }
      #gallery-brand { height: 24px; color: #f2dd7c; font: bold 13px var(--far-font); }
      #gallery-brand > span:first-child {
        background: #12204f;
        border: 1px solid #9fe3ea;
        color: #9fe3ea;
        box-shadow: none;
      }
      #gallery-toolbar [data-ui='button'], #gallery-pathbar [data-ui='button'] {
        font-family: var(--far-font);
      }
      #gallery-toolbar input {
        color: #f2dd7c;
        background: #12204f;
        border: 1px solid #3a5f94;
        box-shadow: none;
      }
      #gallery-pathbar {
        --accent: #9fe3ea;
        background: #12204f;
        border: 1px solid #3a5f94;
        box-shadow: none;
      }
      main {
        background: #0a1330;
        border: 1px solid #3a5f94;
        border-top: 0;
        box-shadow: none;
      }
      #gallery-folder-sidebar {
        border: 1px solid #3a5f94;
        padding: 10px 6px;
        background: #12204f;
        box-shadow: none;
      }
      #gallery-folder-sidebar [role='tree'] {
        min-height: 0;
        padding: 0;
        border: 0;
        background: #12204f;
        box-shadow: none;
      }
      #gallery-folder-sidebar [role='treeitem'] {
        min-height: 28px;
        padding: 4px 3px;
        font: 13px var(--far-font);
        color: #9fe3ea;
      }
      #gallery-folder-sidebar [role='treeitem'] svg,
      #gallery-folder-sidebar [role='treeitem'] button svg {
        color: #9fe3ea;
        fill: none;
        filter: none;
      }
      #gallery-folder-sidebar [role='treeitem']:hover { background: #22377a; }
      #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] {
        background: #1f5f74;
        border: 1px solid transparent;
        color: #fff;
        box-shadow: none;
      }
      [data-gap], [data-gap][data-selected='true'] {
        border: 1px solid #3a5f94;
        background: #12204f;
        box-shadow: none;
      }
      [data-gap]:not([data-gap='none']) [data-caption] {
        background: #12204f;
        padding: 5px 6px;
      }
      [data-gap]:not([data-gap='none']) [data-caption] > div {
        color: #9fe3ea;
        font: 12px var(--far-font);
      }
      [data-gap][data-selected='true'] { outline: 1px solid #f2dd7c; }
      [data-gap][data-selected='true'] [data-caption] { background: #1f5f74; }
      [data-gap][data-selected='true'] [data-caption] > div { color: #f2dd7c; }
      aside[role='dialog'] {
        background: #182a60;
        color: #e6f3f5;
        --text-primary: #e6f3f5;
        --text-secondary: #bcd9e0;
        --text-muted: #8fb4c4;
        border: 1px solid #5fa0b4;
        box-shadow: none;
        backdrop-filter: none;
      }
      aside[role='dialog'] h2 {
        background: none;
        text-align: center;
        font: 16px var(--far-font);
      }
      #gallery-lightbox {
        background: #12204f;
        #lightbox-toolbar {
          border: 1px solid #5fa0b4;
          background: #12204f;
          box-shadow: none;
        }
        #lightbox-toolbar > span { color: #f2dd7c; font: 14px var(--far-font); }
        #lightbox-print { box-shadow: 0 0 0 1px #9fe3ea, 0 0 0 3px #12204f, 0 0 0 4px #3a5f94; }
        #lightbox-filmstrip { background: #12204f; border-top: 1px solid #3a5f94; }
        #slideshow-controls, #lightbox-scrubber {
          background: #1f5f74;
          color: #fff;
          border: 1px solid #5fa0b4;
          box-shadow: none;
          font-family: var(--far-font);
        }
      }
    }
    #gallery-empty [role='region'] {
      width: min(500px, 100%);
      padding: 0 32px 32px;
      gap: 16px;
      background: var(--retro-face);
      border: 1px solid var(--retro-edge);
      border-radius: 0;
      box-shadow: var(--retro-raised), 6px 8px 0 #0003;
    }
    #gallery-empty [role='region']::before {
      content: '';
      justify-self: stretch;
      margin: 3px -29px 16px;
      height: 24px;
      background: var(--retro-title);
    }
    #empty-gallery-mark {
      width: 56px; height: 56px;
      border: 1px solid var(--retro-edge);
      border-radius: 0;
      background: var(--retro-paper);
      color: var(--accent);
      font-size: 30px;
      box-shadow: var(--retro-inset);
    }
    #empty-gallery-title { font-size: 22px; letter-spacing: -.01em; }
    #empty-gallery-description { font-size: 13px; }
    #gallery-empty button { min-height: 36px; padding: 8px 24px; font-size: 13px; }
    @media (max-width: 600px) {
      --header-inline-pad: 8px;
      #gallery-toolbar { padding: 38px var(--header-inline-pad) 8px; }
    }
  }

  ${tm}
  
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
    /* An editorial opening page: the heading leads, the rest hangs below it. */
    #gallery-empty [role='region'] {
      width: min(760px, 100%);
      justify-items: start;
      gap: 0;
      padding: 0 0 4vh;
      background: none;
      border: 0;
      box-shadow: none;
    }
    #empty-gallery-mark {
      width: 44px; height: 44px;
      margin-bottom: 28px;
      border-radius: 50%;
      font-size: 22px;
    }
    #empty-gallery-title {
      font-size: clamp(38px, 7vw, 72px);
      line-height: 1;
      letter-spacing: -.05em;
      text-align: left;
    }
    #empty-gallery-description {
      margin: 28px 0 30px;
      padding-top: 18px;
      border-top: 3px solid var(--paper-blush);
      text-align: left;
    }
    #empty-gallery-browser-support { margin-bottom: 24px; text-align: left; }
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

  ${tp}
  
  &[data-theme-pack='obsidian'] {
    --obsidian-serif: 'Baskerville', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif;
    #gallery-workspace { min-height: 0; }
    button, input, select { border-radius: 2px; clip-path: none; }
    input:focus-visible, [tabindex='0']:focus-visible {
      outline: 2px solid var(--accent); outline-offset: 3px;
    }
    --header-inline-pad: 26px;
    #gallery-toolbar {
      min-height: 68px; padding: 14px var(--header-inline-pad); gap: 16px;
      border-bottom: 1px solid var(--border); box-shadow: none;
      overflow: visible;
    }
    #gallery-brand {
      font-family: var(--obsidian-serif); font-size: 24px;
      font-weight: 400; letter-spacing: .015em; gap: 12px;
    }
    #gallery-brand > span:first-child {
      width: 18px; height: 26px; border-radius: 0;
      background: conic-gradient(from 20deg at 47% 42%, #ddd7ea 0 17%, #8f87a1 0 36%, #3b3648 0 57%, #1d1a26 0 73%, #6d657c 0 88%, #b5adc6 0);
      clip-path: polygon(53% 0, 94% 27%, 100% 67%, 54% 100%, 8% 76%, 0 33%);
      box-shadow: none;
    }
    #gallery-brand svg { display: none; }
    #gallery-toolbar [data-ui='button'], #gallery-toolbar input {
      min-height: 34px; font-size: 12px; font-weight: 500; letter-spacing: .01em;
    }
    #gallery-toolbar [aria-label='View mode'] { gap: 3px; }
    #gallery-folder-sidebar {
      background: linear-gradient(170deg, #9f8fb00a, transparent 42%), var(--panel-bg);
      border-right: 1px solid var(--border); box-shadow: none;
      padding: 20px 14px; display: flex; flex-direction: column;
    }
    #gallery-folder-sidebar [role='tree'] { flex-shrink: 0; }
    #gallery-folder-sidebar [role='treeitem'] { font-size: 13px; min-height: 36px; border-radius: 0; }
    #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] {
      background: linear-gradient(90deg, var(--active-bg), transparent);
      color: var(--accent); box-shadow: inset 1px 0 var(--accent);
    }
    #gallery-folder-sidebar [role='tree'] { margin-bottom: 24px; }
    --folder-header-rail-height: 50px;
    #gallery-pathbar { min-height: 50px; padding: 8px var(--header-inline-pad); background: var(--bg-secondary); border-bottom: 1px solid var(--border); }
    #gallery-pathbar button { font-size: 12px; letter-spacing: .01em; font-weight: 500; min-height: 28px; }
    main { padding: 28px 32px 40px; background: var(--bg-primary); }
    [data-gap]:not([data-gap='none']) {
      aspect-ratio: auto; display: flex; flex-direction: column;
      padding: 7px; border: 1px solid var(--border); border-radius: 1px;
      background: var(--card-bg);
      box-shadow: none; transition: border-color 180ms, box-shadow 180ms;
    }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative; inset: auto; aspect-ratio: 1; flex-shrink: 0;
      border-radius: 0;
    }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: relative; margin: 0; padding: 11px 4px 6px;
      background: none; min-height: 34px;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div { color: var(--text-secondary); font-size: 11px; letter-spacing: 0; }
    [data-gap]:not([data-gap='none']) [data-caption] > div:first-child { color: var(--text-primary); font: 15px/1.2 var(--obsidian-serif); }
    [data-gap]:not([data-gap='none']):is(:hover, :focus-within) { border-color: var(--accent); box-shadow: var(--card-hover-shadow); }
    aside[role='dialog'] { border-left: 1px solid var(--border-strong); }
    aside[role='dialog'][data-open='true'] { box-shadow: -20px 0 50px #00000040; }
    aside[role='dialog'] h2 { font: 30px var(--obsidian-serif); letter-spacing: -.02em; }
    aside[role='dialog'] h3 { border-top: 1px solid var(--border); padding-top: 20px; font-size: 12px; font-weight: 500; letter-spacing: .02em; }
    aside[role='dialog'] [data-ui='button'][data-ui-role='choice'] { padding: 8px 12px; }
    input[type='range'] { accent-color: var(--accent); }
    #gallery-lightbox { background: #08090df7; }
    #gallery-lightbox :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber) { border-radius: 2px; backdrop-filter: none; box-shadow: none; }
    #gallery-lightbox #lightbox-toolbar { background: #101117ef; border-bottom: 1px solid #47404f; }
    #gallery-lightbox #lightbox-filmstrip { background: #101117ef; border-top: 1px solid #47404f; }
    #gallery-empty { min-height: 500px; padding: 28px; }
    /* No frame: the title is cut straight into the dark. */
    #gallery-empty [role='region'] {
      width: min(980px, 100%);
      gap: 26px;
      padding: 0 0 4vh;
      background: none;
      border: 0;
      box-shadow: none;
      overflow: visible;
    }
    #gallery-empty #empty-gallery-mark {
      width: 48px; height: 66px; border-radius: 0;
      background: conic-gradient(from 20deg at 47% 42%, #ddd7ea 0 17%, #8f87a1 0 36%, #3b3648 0 57%, #1d1a26 0 73%, #6d657c 0 88%, #b5adc6 0);
      clip-path: polygon(50% 0, 91% 29%, 100% 64%, 57% 100%, 8% 77%, 0 30%); box-shadow: none;
    }
    #empty-gallery-mark svg { opacity: 0; }
    #empty-gallery-title { font: 400 clamp(42px, 7.6vw, 96px)/1 var(--obsidian-serif); letter-spacing: -.025em; max-width: none; }
    #empty-gallery-description { max-width: 400px; line-height: 1.7; font-size: 14px; }
    #gallery-empty button { padding: 14px 26px; font-size: 13px; }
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
      [data-gap]:not([data-gap='none']) [data-caption] > div { font-size: 11px; }
      #gallery-empty { padding: 8px; min-height: 450px; }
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
    [data-gap] {
      border: 0;
      background: transparent;
      box-shadow: none;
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
    [data-view-mode='list'] [role='button'] {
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
    input:focus-visible, [tabindex]:focus-visible {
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

  
  &[data-theme-pack='terminal'] {
    --header-inline-pad: 20px;
    --folder-header-rail-height: 44px;
    --folder-toggle-bg: transparent;
    font-variant-ligatures: none;

    [data-terminal-bracket='true'] {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: .4em;
    }
    [data-terminal-bracket='true']::before { content: '['; opacity: .5; }
    [data-terminal-bracket='true']::after { content: ']'; opacity: .5; }

    #gallery-toolbar { min-height: 56px; box-shadow: none; }
    #gallery-brand {
      margin-right: 8px;
      font-size: 14px;
      font-weight: 600;
      letter-spacing: 0;
      text-transform: lowercase;
    }
    #gallery-brand::before { content: '❯'; color: var(--accent); }
    #gallery-brand::after {
      content: '';
      width: 8px; height: 16px;
      margin-left: -4px;
      background: var(--accent);
    }
    #gallery-brand > span:first-child { display: none; }
    #gallery-toolbar input { font-size: 12px; border-radius: 0; }
    #gallery-pathbar { min-height: 44px; }
    #gallery-pathbar nav { font-size: 13px; }

    #gallery-folder-sidebar { padding: 14px 10px; box-shadow: none; }
    [role='treeitem'] { font-size: 12px; border-radius: 0; }
    [role='treeitem'] > span:has(> svg) { display: none; }
    [role='treeitem'][aria-selected='true'] {
      color: var(--accent);
      background: var(--active-bg);
      box-shadow: inset 2px 0 var(--accent);
    }

    main { padding: 20px; background: var(--bg-primary); }
    [data-gap]:not([data-gap='none']) {
      display: flex;
      flex-direction: column;
      aspect-ratio: auto;
      border: 0;
    }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative;
      inset: auto;
      aspect-ratio: 1;
      flex-shrink: 0;
      outline: 1px solid var(--border);
      outline-offset: -1px;
    }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: static;
      margin: 0;
      padding: 7px 8px 8px;
      background: none;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div {
      color: var(--text-secondary);
      font-size: 11px;
      font-weight: 400;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div + div { color: var(--text-muted); }
    [data-gap]:not([data-gap='none']):is(:hover, :focus-within) [data-caption] { background: var(--hover-bg); }
    [data-gap]:not([data-gap='none']):is(:hover, :focus-within) [data-caption] > div:first-child { color: var(--accent); }
    [data-gap]:not([data-gap='none'])[data-selected='true'] [data-caption] { background: var(--accent); }
    [data-gap]:not([data-gap='none'])[data-selected='true'] [data-caption] > div { color: var(--accent-contrast); }

    aside[role='dialog'][data-open='true'] { box-shadow: none; border-left-color: var(--border-strong); }
    aside[role='dialog'] h2 { font-size: 14px; }

    aside[role='dialog'] [data-terminal-bracket='true'] { gap: 0; }

    #gallery-empty [role='region'] {
      width: min(620px, 100%);
      justify-items: start;
      gap: 18px;
      padding: 36px 32px;
      border: 1px solid var(--border-strong);
      box-shadow: none;
    }
    #empty-gallery-mark { display: none; }
    #empty-gallery-title {
      font-size: clamp(22px, 4vw, 28px);
      font-weight: 600;
      letter-spacing: -.02em;
      text-align: left;
    }
    #empty-gallery-description { font-size: 13px; line-height: 1.7; text-align: left; }
    #empty-gallery-browser-support { text-align: left; }
    #gallery-empty button { min-height: 38px; font-size: 13px; }

    #gallery-lightbox { background: var(--overlay-bg); }
  }

  
  &[data-theme-pack='workbench'] {
    --header-inline-pad: 16px;
    --folder-header-rail-height: 48px;
    --folder-toggle-bg: transparent;
    --overlay-control-radius: 7px;
    background: var(--bg-secondary);

    #gallery-toolbar {
      min-height: 52px;
      padding-block: 9px;
      border: 0;
      box-shadow: none;
    }
    #gallery-brand { margin-right: 6px; font-size: 15px; font-weight: 600; letter-spacing: -.01em; }
    #gallery-brand > span:first-child {
      width: 24px; height: 24px;
      font-size: 15px;
      color: var(--bg-elevated);
      background: var(--text-primary);
      border-radius: 6px;
      box-shadow: none;
    }
    #gallery-toolbar input { width: 220px; border-radius: 8px; }
    input:focus-visible { box-shadow: 0 0 0 3px var(--accent-soft); }

    #gallery-folder-sidebar {
      padding: 14px 8px;
      background: transparent;
      border: 0;
      box-shadow: none;
    }
    #gallery-folder-divider { display: none; }
    [role='treeitem'] { min-height: 32px; border-radius: 8px; font-weight: 500; }
    [role='treeitem'][aria-selected='true'] {
      color: var(--text-primary);
      background: var(--bg-elevated);
      box-shadow: 0 0 0 1px var(--border), 0 1px 2px var(--shadow);
    }

    /* The gallery is the one raised sheet; everything around it recedes. */
    #gallery-workspace { padding: 0 8px 8px; }
    #gallery-workspace > div:last-child {
      background: var(--bg-primary);
      border: 1px solid var(--border);
      border-radius: 12px;
      box-shadow: 0 1px 3px var(--shadow);
    }
    #gallery-pathbar { min-height: 48px; background: transparent; }
    main { padding: 16px; background: transparent; }

    [data-gap]:not([data-gap='none']) {
      display: flex;
      flex-direction: column;
      aspect-ratio: auto;
      overflow: visible;
      border: 0;
    }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative;
      inset: auto;
      aspect-ratio: 1;
      flex-shrink: 0;
      border-radius: 8px;
    }
    /* A hairline keeps pale photographs from dissolving into the sheet. */
    [data-gap]:not([data-gap='none']) > div:first-of-type::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--text-primary) 10%, transparent);
      transition: box-shadow 150ms ease-out;
    }
    [data-gap]:not([data-gap='none']):is(:hover, :focus-within) > div:first-of-type::after { box-shadow: inset 0 0 0 2px var(--accent); }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: static;
      margin: 0;
      padding: 8px 2px 10px;
      background: none;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div { color: var(--text-primary); font-size: 12.5px; font-weight: 500; }
    [data-gap]:not([data-gap='none']) [data-caption] > div + div { color: var(--text-muted); font-size: 11.5px; font-weight: 400; }

    aside[role='dialog'][data-open='true'] { box-shadow: -16px 0 48px var(--shadow-strong); }
    aside[role='dialog'] h3 { color: var(--text-muted); font-weight: 500; }

    /* Heading above, composer below: the description is the prompt. */
    #gallery-empty [role='region'] {
      width: min(640px, 100%);
      grid-template-columns: minmax(0, 1fr);
      gap: 0;
      padding: 0 0 6vh;
      overflow: visible;
      background: none;
      border: 0;
      box-shadow: none;
    }
    #gallery-empty [role='region']::before {
      content: '';
      grid-area: 3 / 1 / 5 / 2;
      place-self: stretch;
      background: var(--bg-elevated);
      border: 1px solid var(--border-strong);
      border-radius: 18px;
      box-shadow: 0 1px 2px var(--shadow), 0 16px 40px -16px var(--shadow-strong);
    }
    #empty-gallery-mark { display: none; }
    #empty-gallery-title {
      grid-area: 1 / 1;
      margin-bottom: 26px;
      font-size: clamp(26px, 4.6vw, 34px);
      font-weight: 600;
      letter-spacing: -.03em;
    }
    #empty-gallery-browser-support { grid-area: 2 / 1; margin-bottom: 16px; }
    #empty-gallery-description {
      grid-area: 3 / 1;
      justify-self: start;
      max-width: 500px;
      padding: 18px 20px 26px;
      font-size: 15px;
      text-align: left;
      color: var(--text-muted);
    }
    #gallery-empty button { grid-area: 4 / 1; justify-self: end; margin: 0 12px 12px; min-height: 38px; padding: 8px 18px; font-size: 14px; }

    #gallery-lightbox { background: #0a0a0a; }
    #gallery-lightbox :is(#lightbox-toolbar, #lightbox-filmstrip) { background: #0a0a0a; border-color: #232323; }
    #gallery-lightbox :is(#slideshow-controls, #lightbox-scrubber) {
      color: #f5f5f5;
      background: #161616;
      border: 1px solid #2a2a2a;
      border-radius: 12px;
    }

    @media (max-width: 760px) {
      --header-inline-pad: 12px;
      #gallery-folder-sidebar { background: var(--bg-secondary); border-right: 1px solid var(--border); }
      main { padding: 12px; }
    }
    @media (prefers-reduced-motion: reduce) {
      [data-gap] > div:first-of-type::after { transition: none; }
    }
  }

  
  &[data-theme-pack='plum'], &[data-theme-pack='grove'] {
    accent-color: var(--accent);
    main:has(#empty-gallery-title) { padding: 0; }
    #gallery-brand { margin-right: 6px; }
    [data-gap='none'] > div:first-child { border-radius: 0; }
    header, aside:not([role='dialog']) { box-shadow: none; }
    [data-gap] [data-caption] {
      background: linear-gradient(transparent, #080a0b99 50%, #07060bd9);
      padding-top: 42px;
    }
    [data-caption] [data-caption-size] { color: white; }
    [aria-labelledby='empty-gallery-title'] {
      box-shadow: none;
      border: none;
      background: none;
      padding: 0;
    }
  }

  &[data-theme-pack='plum'] {
    --overlay-control-radius: 50%;
    [role='treeitem'][data-selected='true'] {
      color: var(--accent);
      background: var(--bg-elevated);
    }
    [data-gap]:not([data-gap='none']) {
      padding: 5px;
      display: flex;
      flex-direction: column;
      aspect-ratio: auto;
    }
    [data-gap]:not([data-gap='none']) > div:first-child {
      position: relative;
      aspect-ratio: 1;
    }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: static;
      background: none;
      padding: 9px 7px 6px;
    }
    :is([data-density='micro'], [data-density='tiny']) [data-gap]:not([data-gap='none']) {
      padding: 2px;
      border-radius: 9px;
    }
    :is([data-density='micro'], [data-density='tiny']) [data-gap]:not([data-gap='none']) > div:first-child {
      border-radius: 6px;
    }
    [data-caption] [data-caption-name] { color: var(--text-primary); font-weight: 600; }
    [data-caption] [data-caption-size] { color: var(--text-muted); }
    [data-gap='none'] [data-caption] > div { color: white; }
    [data-selected='true'][data-gap] { background-color: var(--active-bg); }
    #gallery-brand > span:first-child { border-radius: 9px 9px 9px 2px; }
    #gallery-empty {
      background: radial-gradient(ellipse at 50% 35%, var(--bg-secondary), transparent 68%);
    }
    [aria-labelledby='empty-gallery-title'] { overflow: visible; isolation: isolate; }
    #empty-gallery-mark {
      margin: 24px;
      z-index: auto;
      position: relative;
      border-radius: 23px 23px 23px 6px;
      background: linear-gradient(145deg,#ee6ba6,#ae104c);
      color: white;
      box-shadow: 0 8px 20px #ae104c30, inset 0 1px #ffffff66;
    }
    #empty-gallery-mark::before, #empty-gallery-mark::after {
      content: '';
      position: absolute;
      width: 58px;
      height: 58px;
      border-radius: 18px 18px 5px 18px;
      border: 1px solid var(--border);
      background: radial-gradient(circle, var(--border-strong) 2px, transparent 3px) center / 10px 100% repeat-x,
        var(--bg-elevated);
      z-index: -1;
      box-shadow: 0 5px 12px var(--shadow);
      transform: translate(-52px, 8px) rotate(-13deg);
    }
    #empty-gallery-mark::after {
      background: var(--active-bg);
      transform: translate(51px, -7px) rotate(13deg);
    }
    #empty-gallery-title { letter-spacing: -.05em; }
  }

  &[data-theme-pack='grove'] {
    --grove-serif: Georgia, 'Times New Roman', serif;
    --sidebar-width: 216px;
    --header-inline-pad: 22px;
    #gallery-brand, aside h2, #empty-gallery-title {
      font-family: var(--grove-serif);
      font-weight: 400;
      letter-spacing: -.035em;
    }
    #gallery-brand { font-size: 24px; }
    aside[role='dialog'] h2 { font-size: 22px; }
    [data-view-mode='list'] [data-selected] > div:last-of-type > div:first-child {
      font: 17px var(--grove-serif);
    }
    [role='treeitem'][data-selected='true'] {
      color: var(--accent);
      background: var(--active-bg);
      box-shadow: inset 2px 0 var(--accent);
    }
    [data-density='comfortable'] [data-gap]:not([data-gap='none']) {
      aspect-ratio: 4 / 3;
      border: none;
    }
    [data-caption-name] { font-family: var(--grove-serif); font-size: 15px; }
    #gallery-empty {
      position: relative;
      padding-bottom: max(48px, 14vh);
    }
    #gallery-empty::before {
      content: '';
      position: absolute;
      inset: auto 0 0;
      height: min(34vh, 26vw, 360px);
      background: var(--accent);
      mask: url("data:image/svg+xml,%0A%20%20%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%201440%20300%22%20preserveAspectRatio%3D%22none%22%3E%0A%20%20%20%20%3Cdefs%3E%0A%20%20%20%20%20%20%3Cpath%20id%3D%22fir%22%20d%3D%22M0%200%20-7%2025%20-4%2023%20-12%2043%20-7%2041%20-17%2064%20-11%2061%20-21%2083%20-3%2080%20-2%20100%202%20100%203%2080%2021%2083%2011%2061%2017%2064%207%2041%2012%2043%204%2023%207%2025Z%22%2F%3E%0A%20%20%20%20%3C%2Fdefs%3E%0A%20%20%20%20%3Cpath%20opacity%3D%22.13%22%20d%3D%22M0%2086%20178%20114%20254%20109%20367%20160%20465%20137%20527%20153%20614%20125%20670%20141%20808%2080%20855%2092%20892%2084%20950%20110%20984%20104%201170%20170%201440%2050V300H0Z%22%2F%3E%0A%20%20%20%20%3Cpath%20opacity%3D%22.25%22%20d%3D%22M0%20176%20225%20112%20273%20124%20369%20105%20514%20174%20597%20188%20738%20226%20846%20174%20931%20162%201065%20102%201107%20110%201233%2057%201440%20145V300H0Z%22%2F%3E%0A%20%20%20%20%3Cpath%20opacity%3D%22.44%22%20d%3D%22M0%2066Q166%20101%20287%20168T611%20247L770%20269Q982%20181%201066%20177T1440%2066V300H0Z%22%2F%3E%0A%20%20%20%20%3Cg%20opacity%3D%22.76%22%3E%0A%20%20%20%20%20%20%3Cpath%20d%3D%22M0%20152Q167%20157%20336%20234T746%20281Q947%20276%201113%20224T1440%20144V300H0Z%22%2F%3E%0A%20%20%20%20%20%20%3Cuse%20href%3D%22%23fir%22%20transform%3D%22translate(24%2061)%20scale(1.3)%22%2F%3E%0A%20%20%20%20%20%20%3Cuse%20href%3D%22%23fir%22%20x%3D%2268%22%20y%3D%2294%22%2F%3E%0A%20%20%20%20%20%20%3Cuse%20href%3D%22%23fir%22%20transform%3D%22translate(111%2029)%20scale(1.8)%22%2F%3E%0A%20%20%20%20%20%20%3Cuse%20href%3D%22%23fir%22%20x%3D%22148%22%20y%3D%22100%22%2F%3E%0A%20%20%20%20%20%20%3Cuse%20href%3D%22%23fir%22%20transform%3D%22translate(182%20134)%20scale(.8)%22%2F%3E%0A%20%20%20%20%20%20%3Cuse%20href%3D%22%23fir%22%20transform%3D%22translate(247%20162)%20scale(.6)%22%2F%3E%0A%20%20%20%20%20%20%3Cuse%20href%3D%22%23fir%22%20transform%3D%22translate(1190%20167)%20scale(.6)%22%2F%3E%0A%20%20%20%20%20%20%3Cuse%20href%3D%22%23fir%22%20x%3D%221284%22%20y%3D%22104%22%2F%3E%0A%20%20%20%20%20%20%3Cuse%20href%3D%22%23fir%22%20transform%3D%22translate(1322%2067)%20scale(1.3)%22%2F%3E%0A%20%20%20%20%20%20%3Cuse%20href%3D%22%23fir%22%20transform%3D%22translate(1360%20109)%20scale(.8)%22%2F%3E%0A%20%20%20%20%20%20%3Cuse%20href%3D%22%23fir%22%20transform%3D%22translate(1412%208)%20scale(1.9)%22%2F%3E%0A%20%20%20%20%3C%2Fg%3E%0A%20%20%3C%2Fsvg%3E") center bottom / 100% 100% no-repeat;
      pointer-events: none;
    }
    &[data-theme-mode='dark'] #gallery-empty::before {
      background: linear-gradient(#70cca2, #35755c);
    }
    #empty-gallery-mark { display: none; }
    #empty-gallery-title { font-size: clamp(36px,5vw,54px); }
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
`,Cj=({children:e,pack:t,mode:n,includeAtmosphere:r=!1,bindDocument:i=!1,css:a=``})=>G(`div`,{ref:e=>{dD(),xf(),hD(),i&&gD();let t=sm(e);return()=>{t(),i&&yD()}},...gj.provide(()=>yj(t)),..._j.provide(()=>bj(n)),"attr:data-theme-pack":()=>yj(t),"attr:data-theme-mode":()=>bj(n),"attr:data-glass-animation":mv,"attr:data-glass-refraction":xj,style:()=>{let e={...vj,...hj(yj(t),bj(n))};return i&&vD(e),e},css:`
      ${Sj}${a}
    `},r?G(sp,null):null,G(Tp,null),e),wj=({children:e})=>G(Cj,{includeAtmosphere:!0,bindDocument:!0,css:`
      height: 100vh;
      height: 100dvh;
      overflow: hidden;
    `},G(`a`,{href:`#gallery-main`,css:`
        ${nf}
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
      `},`Skip to gallery`),e),Tj=`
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
`,Ej=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:rect`,{x:`4`,y:`5`,width:`16`,height:`14`,rx:`2`}),G(`svg:path`,{d:`M8 13l2.5-2.5 3 3 1.5-1.5 3 3`}),G(`svg:circle`,{cx:`15.5`,cy:`8.5`,r:`1.2`})),eM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:rect`,{x:`4`,y:`4`,width:`6`,height:`6`,rx:`1`}),G(`svg:rect`,{x:`14`,y:`4`,width:`6`,height:`6`,rx:`1`}),G(`svg:rect`,{x:`4`,y:`14`,width:`6`,height:`6`,rx:`1`}),G(`svg:rect`,{x:`14`,y:`14`,width:`6`,height:`6`,rx:`1`})),tM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:line`,{x1:`9`,y1:`6`,x2:`20`,y2:`6`}),G(`svg:line`,{x1:`9`,y1:`12`,x2:`20`,y2:`12`}),G(`svg:line`,{x1:`9`,y1:`18`,x2:`20`,y2:`18`}),G(`svg:circle`,{cx:`5`,cy:`6`,r:`1`}),G(`svg:circle`,{cx:`5`,cy:`12`,r:`1`}),G(`svg:circle`,{cx:`5`,cy:`18`,r:`1`})),nM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:rect`,{x:`4`,y:`5`,width:`16`,height:`14`,rx:`1.5`}),G(`svg:line`,{x1:`4`,y1:`10`,x2:`20`,y2:`10`}),G(`svg:line`,{x1:`4`,y1:`15`,x2:`20`,y2:`15`}),G(`svg:line`,{x1:`10`,y1:`5`,x2:`10`,y2:`19`}),G(`svg:line`,{x1:`15`,y1:`5`,x2:`15`,y2:`19`})),rM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.9`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:circle`,{cx:`12`,cy:`12`,r:`8.5`}),G(`svg:line`,{x1:`12`,y1:`11`,x2:`12`,y2:`16`}),G(`svg:circle`,{cx:`12`,cy:`8`,r:`0.6`,fill:`currentColor`,stroke:`none`})),iM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`currentColor`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M8 5.5v13l10-6.5z`})),aM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`currentColor`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M7 5h4v14H7zM13 5h4v14h-4z`})),oM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.9`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:circle`,{cx:`10.5`,cy:`10.5`,r:`5.5`}),G(`svg:line`,{x1:`15`,y1:`15`,x2:`20`,y2:`20`})),sM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M4 6h16`}),G(`svg:path`,{d:`M7 12h10`}),G(`svg:path`,{d:`M10 18h4`})),cM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.7`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M9.6 3.9c.1-.5.6-.9 1.1-.9h2.6c.5 0 1 .4 1.1.9l.2 1.3c.1.4.3.7.6.9l.3.2c.3.2.7.3 1.1.1l1.2-.5c.5-.2 1.1 0 1.4.5l1.3 2.2c.3.5.2 1.1-.3 1.4l-1 .8c-.3.2-.4.6-.4 1v.4c0 .4.1.7.4 1l1 .8c.4.4.6 1 .3 1.4l-1.3 2.2c-.3.5-.9.7-1.4.5l-1.2-.5c-.4-.1-.8-.1-1.1.1l-.3.2c-.3.2-.6.5-.6.9l-.2 1.3c-.1.5-.6.9-1.1.9h-2.6c-.5 0-1-.4-1.1-.9l-.2-1.3c-.1-.4-.3-.7-.6-.9l-.3-.2c-.3-.2-.7-.3-1.1-.1l-1.2.5c-.5.2-1.1 0-1.4-.5l-1.3-2.2c-.3-.5-.2-1.1.3-1.4l1-.8c.3-.2.4-.6.4-1v-.4c0-.4-.1-.7-.4-1l-1-.8c-.4-.4-.6-1-.3-1.4l1.3-2.2c.3-.5.9-.7 1.4-.5l1.2.5c.4.1.8.1 1.1-.1l.3-.2c.3-.2.6-.5.6-.9l.2-1.3z`}),G(`svg:circle`,{cx:`12`,cy:`12`,r:`3`})),lM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:circle`,{cx:`12`,cy:`12`,r:`4.5`}),G(`svg:line`,{x1:`12`,y1:`3`,x2:`12`,y2:`5`}),G(`svg:line`,{x1:`12`,y1:`19`,x2:`12`,y2:`21`}),G(`svg:line`,{x1:`4.2`,y1:`4.2`,x2:`5.6`,y2:`5.6`}),G(`svg:line`,{x1:`18.4`,y1:`18.4`,x2:`19.8`,y2:`19.8`}),G(`svg:line`,{x1:`3`,y1:`12`,x2:`5`,y2:`12`}),G(`svg:line`,{x1:`19`,y1:`12`,x2:`21`,y2:`12`}),G(`svg:line`,{x1:`4.2`,y1:`19.8`,x2:`5.6`,y2:`18.4`}),G(`svg:line`,{x1:`18.4`,y1:`5.6`,x2:`19.8`,y2:`4.2`})),uM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M20.5 14.5A7.7 7.7 0 0 1 9.5 3.5 8.8 8.8 0 1 0 20.5 14.5z`})),dM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M3.5 7.5h6l2 2h9v8.5a2 2 0 0 1-2 2h-15z`}),G(`svg:path`,{d:`M3.5 7.5v-2h5.5l2 2`})),fM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M3.5 7.5h6l2 2h9v8.5a2 2 0 0 1-2 2h-15z`}),G(`svg:path`,{d:`M3.5 7.5v-2h5.5l2 2`}),G(`svg:path`,{d:`M8 15h8`})),pM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`2`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M9 6l6 6-6 6`})),mM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`2`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M15 6l-6 6 6 6`})),hM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:rect`,{x:`4`,y:`5`,width:`16`,height:`14`,rx:`2`}),G(`svg:line`,{x1:`9.5`,y1:`5`,x2:`9.5`,y2:`19`})),gM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`2`,"attr:stroke-linecap":`round`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M6 6l12 12`}),G(`svg:path`,{d:`M18 6L6 18`})),_M=({filled:e})=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:e?`currentColor`:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M20.4 5.8a5.1 5.1 0 0 0-7.2 0L12 7l-1.2-1.2a5.1 5.1 0 0 0-7.2 7.2L12 21l8.4-8a5.1 5.1 0 0 0 0-7.2z`})),vM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`2.2`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M5 12.5l4.3 4.3L19 7`})),yM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:rect`,{x:`4.5`,y:`4.5`,width:`15`,height:`15`,rx:`3`})),bM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.9`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M12 4v10`}),G(`svg:path`,{d:`M8 10l4 4 4-4`}),G(`svg:path`,{d:`M5 19h14`})),xM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:rect`,{x:`5`,y:`5`,width:`11`,height:`11`,rx:`1.5`}),G(`svg:rect`,{x:`8`,y:`8`,width:`11`,height:`11`,rx:`1.5`}),G(`svg:path`,{d:`M8.5 14.5l2-2 1.5 1.5 2.5-2.5 1.5 1.5`})),SM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`2.2`,"attr:stroke-linecap":`round`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M6 12h12`})),CM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`2.2`,"attr:stroke-linecap":`round`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M12 6v12`}),G(`svg:path`,{d:`M6 12h12`})),wM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.8`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M8 4H4v4`}),G(`svg:path`,{d:`M16 4h4v4`}),G(`svg:path`,{d:`M20 16v4h-4`}),G(`svg:path`,{d:`M4 16v4h4`}),G(`svg:rect`,{x:`8`,y:`8`,width:`8`,height:`8`,rx:`1`})),TM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.9`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M8 4H4v4`}),G(`svg:path`,{d:`M16 4h4v4`}),G(`svg:path`,{d:`M20 16v4h-4`}),G(`svg:path`,{d:`M4 16v4h4`})),EM=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.9`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M8 18V6`}),G(`svg:path`,{d:`M4 10l4-4 4 4`}),G(`svg:path`,{d:`M15 8h5`}),G(`svg:path`,{d:`M15 13h4`}),G(`svg:path`,{d:`M15 18h2`})),eN=()=>G(`svg:svg`,{viewBox:`0 0 24 24`,css:$,fill:`none`,stroke:`currentColor`,"attr:stroke-width":`1.9`,"attr:stroke-linecap":`round`,"attr:stroke-linejoin":`round`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M8 6v12`}),G(`svg:path`,{d:`M4 14l4 4 4-4`}),G(`svg:path`,{d:`M15 8h2`}),G(`svg:path`,{d:`M15 13h4`}),G(`svg:path`,{d:`M15 18h5`})),tN=()=>G(`svg:svg`,{viewBox:`0 0 40 40`,width:`40`,height:`40`,fill:`none`,"attr:aria-hidden":`true`},G(`svg:path`,{d:`M8 6h24l4 22H4L8 6Z`,fill:`#f5eedb`,stroke:`#b9ad93`}),G(`svg:rect`,{x:`9`,y:`9`,width:`22`,height:`15`,rx:`2`,fill:`#30332f`}),G(`svg:rect`,{x:`11`,y:`11`,width:`5`,height:`3`,rx:`0.5`,fill:`#c6d5ce`}),G(`svg:circle`,{cx:`23`,cy:`17`,r:`6`,fill:`#171d1d`,stroke:`#929a90`}),G(`svg:circle`,{cx:`23`,cy:`17`,r:`3.2`,fill:`#426269`}),G(`svg:circle`,{cx:`22`,cy:`16`,r:`1`,fill:`#c6ded6`}),G(`svg:circle`,{cx:`12`,cy:`20`,r:`2`,fill:`#d95445`}),G(`svg:path`,{d:`M17 24v5`,stroke:`#df654b`,"attr:stroke-width":`2`}),G(`svg:path`,{d:`M19 24v5`,stroke:`#e8b546`,"attr:stroke-width":`2`}),G(`svg:path`,{d:`M21 24v5`,stroke:`#77a089`,"attr:stroke-width":`2`}),G(`svg:path`,{d:`M23 24v5`,stroke:`#6598b5`,"attr:stroke-width":`2`}),G(`svg:rect`,{x:`4`,y:`28`,width:`32`,height:`5`,rx:`1.5`,fill:`#30332f`}),G(`svg:path`,{d:`M12 30h16l2 8H10l2-8Z`,fill:`#fff9ed`,stroke:`#b9ad93`}),G(`svg:path`,{d:`M14 31h12l1 4H13l1-4Z`,fill:`#88a49a`})),nN=`380px`,rN=`300px`,iN=`300px`,aN=`0.3s cubic-bezier(0.4, 0, 0.2, 1)`,oN=(e,t)=>e?nN:t?rN:`0px`,sN=e=>e===`glass`?`12px`:`0px`,cN=(e,t,n)=>{let r=oN(e,t);return r===`0px`?n:n===`0px`?r:`calc(2 * ${n} + ${r})`},lN=`
  position: fixed;
  top: 0;
  right: 0;
  height: 100dvh;
  max-width: 100%;
  background: var(--bg-secondary);
  border-left: var(--border-width) var(--border-style) var(--border);
  z-index: 1000;
  transform: translateX(calc(100% + var(--panel-end-gap, 0px)));
  transition: transform ${aN}, box-shadow ${aN};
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
`,uN=`
  display: contents;
  ${gj.container(`glass`)} {
    display: block;
    min-height: 0;
    overflow: auto;
    padding: 12px;
    transform: translateZ(0);
  }
`,dN=`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  @container ${gj.style(`retroOs`)} and ${_j.style(`light`)} {
    --text-primary: #fff;
    --text-muted: #fff;
    background: var(--retro-title);
    padding: 3px;
    margin: -15px -15px 20px;
    gap: 8px;
  }
`,fN=({label:e,closeLabel:t,open:n,onClose:r,width:i,css:a,closeCss:o,heading:s,children:c})=>G(`aside`,{role:`dialog`,"aria-modal":`true`,"aria-label":e,"aria-hidden":()=>!Sf(n),"prop:inert":()=>!Sf(n),"attr:data-open":()=>String(Sf(n)),ref:am(`panel`),css:`
      ${lN}
      width: ${i};
      ${a??``}
    `},G(`div`,{css:uN},G(`div`,{css:dN},s??G(`h2`,{css:`
              font-size: 16px;
              font-weight: 600;
              color: var(--text-primary);
            `},e),G(K,{label:t,onClick:r,css:o},G(gM,null))),c)),pN=()=>G(fN,{label:`Filters`,closeLabel:`Close filters`,open:sx,onClose:()=>sx.set(!1),width:rN},G(`div`,{css:`margin-bottom: 16px;`},G(`input`,{type:`search`,placeholder:`Search by filename...`,"aria-label":`Search by filename`,"model:value":dy,css:`
          width: 100%;
          ${Tj}
        `})),G(`h3`,{css:`
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-secondary);
        margin-bottom: 8px;
      `},`File Types`),G(`div`,{css:`
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: calc(6px + var(--shadow-clearance, 0px));
        margin-bottom: 16px;
      `},G(wf,{label:`All types`,selected:()=>uy().size===0,onClick:by,css:`grid-column: 1 / -1;`}),sy.map(e=>G(wf,{label:e.label,selection:`checked`,selected:()=>uy().has(e.ext),onClick:()=>yy(e.ext),css:`min-width: 0; padding-inline: 6px;`}))),G(`h3`,{css:`
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-secondary);
        margin-bottom: 8px;
      `},`File Size (KB)`),G(`div`,{css:`display: flex; gap: 8px; margin-bottom: 16px;`},G(`input`,{type:`number`,placeholder:`Min`,"aria-label":`Minimum file size in KB`,value:_y,"on:input":e=>Sy(Number(e.currentTarget.value)),css:`
          width: 50%;
          ${Tj}
        `}),G(`input`,{type:`number`,placeholder:`Max`,"aria-label":`Maximum file size in KB`,value:vy,"on:input":e=>{let t=e.currentTarget.value;Cy(t===``?null:Number(t))},css:`
          width: 50%;
          ${Tj}
        `})),G(`div`,{css:`margin-bottom: 16px;`},G(Tf,{label:`Include Subfolders`,checked:fy,onToggle:fy.toggle})),G(Cf,{appearance:`quiet`,label:`Clear All Filters`,onClick:xy,css:`width: 100%;`})),mN=()=>G(`div`,{"aria-hidden":`true`,css:`display: none;`,ref:()=>(E8(),ow())}),hN=()=>G(`nav`,{"aria-label":`Folder path`,css:`
      display: flex;
      align-items: center;
      gap: 2px;
      font-size: 14px;
      padding: 6px 0;
      overflow-x: auto;
      white-space: nowrap;
      min-height: 32px;
    `},()=>{let e=_E();if(e.length===0)return G(`span`,{css:`color: var(--text-muted);`},`No folder`);let t=[];return e.forEach((n,r)=>{let i=r===e.length-1;r>0&&t.push(G(`span`,{css:`color: var(--text-muted); margin: 0 4px; user-select: none;`},`/`)),t.push(i?G(`span`,{css:`color: var(--text-primary); font-weight: 600;`},n.name):G(Cf,{appearance:`quiet`,label:n.name,onClick:()=>aw(n),size:`sm`,css:`padding: 2px 4px; min-height: 24px;`}))}),t}),gN=`var(--bauhaus-red)`,_N=`var(--bauhaus-yellow)`,vN=`var(--bauhaus-blue)`,yN=`var(--text-primary)`,bN={quarter:`M0 0H100A100 100 0 0 1 0 100Z`,half:`M0 0H100A50 50 0 0 1 0 0Z`,disc:`M50 22A28 28 0 1 1 50 78A28 28 0 1 1 50 22Z`,block:`M0 0H100V100H0Z`,bars:`M0 0H100V10H0ZM0 30H100V40H0ZM0 60H100V70H0ZM0 90H100V100H0Z`},xN=[[{shape:`quarter`,ink:gN,turn:180},{shape:`quarter`,ink:gN,turn:270},{shape:`bars`,ink:yN},{shape:`quarter`,ink:vN,turn:90}],[{shape:`quarter`,ink:gN,turn:90},{shape:`block`,ink:_N},{shape:`half`,ink:yN,turn:180},{shape:`block`,ink:vN}],[{shape:`disc`,ink:yN},{shape:`quarter`,ink:vN},{shape:`quarter`,ink:_N,turn:180},{shape:`half`,ink:gN,turn:90}],[{shape:`block`,ink:vN},{shape:`half`,ink:_N},{shape:`block`,ink:gN},{shape:`quarter`,ink:yN,turn:270}]],SN=[xN[2]],CN=({rows:e})=>G(`svg:svg`,{viewBox:`0 0 ${e[0].length*100} ${e.length*100}`,css:`display: block; width: 100%; height: auto;`},e.flatMap((e,t)=>e.map(({shape:e,ink:n,turn:r=0},i)=>G(`svg:path`,{d:bN[e],css:`
            fill: ${n};
          `,transform:`translate(${i*100} ${t*100}) rotate(${r} 50 50)`})))),wN=`
  display: none;
  ${gj.container(`bauhaus`)} {
    display: block;
    position: absolute;
    top: 50%;
    right: 0;
    width: min(460px, 46%);
    transform: translateY(-50%);
    background: var(--bg-secondary);
    @media (max-width: 600px) {
      position: relative;
      top: auto;
      width: min(260px, 100%);
      transform: none;
      grid-row: 5;
      margin-top: 12px;
    }
  }
`,TN=`
  display: none;
  ${gj.container(`bauhaus`)} {
    display: block;
    flex-shrink: 0;
    margin: auto 0 4px;
    padding-top: 40px;
  }
`,EN=()=>G(`div`,{"attr:aria-hidden":`true`,css:wN},G(CN,{rows:xN})),eP=()=>G(`div`,{"attr:aria-hidden":`true`,css:TN},G(CN,{rows:SN})),tP=()=>{let e=xS(),t=e?`empty-gallery-description`:`empty-gallery-description empty-gallery-browser-support`;return G(`div`,{id:`gallery-empty`,css:`
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 100%;
        padding: clamp(20px, 5vw, 48px);
        color: var(--text-secondary);
      `},G(`div`,{role:`region`,ref:am(`panel`),"attr:aria-labelledby":`empty-gallery-title`,"attr:aria-describedby":t,css:`
          width: min(560px, 100%);
          flex-shrink: 0;
          padding: clamp(28px, 6vw, 48px);
          border: max(var(--border-width), 1px) var(--border-style)
            var(--border-strong);
          border-radius: var(--radius-xl);
          background-color: var(--surface-strong);
          box-shadow:
            var(--glow),
            0 20px 56px var(--shadow);
          backdrop-filter: var(--panel-backdrop-filter);
          clip-path: var(--surface-clip-path);
          display: grid;
          justify-items: center;
          gap: 20px;
          position: relative;
          overflow: hidden;

          > * {
            position: relative;
            z-index: 1;
          }
        `},G(EN,null),G(`div`,{id:`empty-gallery-mark`,"attr:aria-hidden":`true`,css:`
            width: 72px;
            height: 72px;
            border-radius: var(--radius-lg);
            background: var(--accent);
            color: var(--accent-contrast);
            display: grid;
            place-items: center;
            font-size: 34px;
            box-shadow: var(--glow);
            user-select: none;
          `},G(Ej,null)),G(`h2`,{id:`empty-gallery-title`,css:`
            font-size: clamp(28px, 5vw, 38px);
            line-height: 1.1;
            font-weight: 700;
            letter-spacing: -0.03em;
            color: var(--text-primary);
            margin: 0;
            text-align: center;
            text-wrap: balance;
          `},`No folder open`),G(`p`,{id:`empty-gallery-description`,css:`
            font-size: 16px;
            margin: 0;
            text-align: center;
            max-width: 440px;
            line-height: 1.6;
            color: var(--text-secondary);
            text-wrap: pretty;
          `},`Choose a folder to browse its images.`),e?null:G(`div`,{id:`empty-gallery-browser-support`,role:`alert`,css:`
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
            `},`File System Access is unavailable in this browser. Open the gallery in Chrome, Edge, or another Chromium-based browser to choose local folders.`),G(Cf,{label:`Open Folder`,onClick:()=>TT(),disabled:!e,size:`lg`,title:e?`Open a local image folder`:`File System Access is unavailable in this browser`,describedBy:t,css:`min-width: 152px;`})))},nP={offset:P(0,`gallery.list.offset`),limit:P(1/0,`gallery.list.limit`)},rP=(e,t)=>vi(e,nP,t),iP=Eo(`(max-width: 760px)`),aP=ga(!1,`folderTree.compactVisible`),oP=()=>iP()?aP:hE,sP=F(()=>oP()(),`folderTree.visible`),cP=`
  display: flex;
  height: 100%;
  position: relative;
  @media (max-width: 760px) {
    position: absolute;
    inset: 0 auto 0 0;
    z-index: 20;
  }
`,lP=`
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
`,uP=`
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
`,dP=`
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
`,fP=`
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
`,pP=({row:e,depth:t})=>{let{expanded:n,isSelected:r,hasChildren:i,name:a}=e;return G(`div`,{role:`group`,"aria-label":a,css:`
        padding-left: ${t>0&&t<=5?12:0}px;
      `},G(`div`,{role:`treeitem`,"aria-label":e.label,"aria-selected":r,"aria-expanded":()=>i()?n():void 0,tabindex:0,"on:click":e.select,...af(e.select),"data-selected":r,css:`
          ${dP}
          &:focus-visible {
            outline: 3px solid var(--focus-ring);
            outline-offset: 2px;
          }
          &[data-selected='true'] {
            background: var(--active-bg);
            color: var(--accent);
            box-shadow: inset 0 0 0 var(--border-width) var(--card-border);
          }
        `},()=>i()?G(`button`,{type:`button`,"on:click":t=>{t.stopPropagation(),e.toggle()},"aria-label":()=>n()?`Collapse ${a()}`:`Expand ${a()}`,"data-expanded":n,css:`
                ${fP}
                &[data-expanded='true'] {
                  transform: rotate(90deg);
                }
              `},G(pM,null)):G(`span`,{css:`width: 16px; flex-shrink: 0;`}),G(`span`,{css:`flex-shrink: 0; font-size: 15px;`},G(dM,null)),G(`span`,{title:a,css:`
            overflow: hidden;
            text-overflow: ellipsis;
            flex: 1;
            min-width: 0;
          `},a),G(`span`,{css:`color: var(--text-muted); font-size: 11px; flex-shrink: 0;`},e.count)),()=>!n()||!i()?null:G(`div`,null,di(rP(e.children,`folderTree.${e.path}.rows`),e=>G(pP,{row:e,depth:t+1}))))},mP=()=>G(`div`,{css:cP},G(`div`,{id:`gallery-folder-sidebar`,"data-open":sP,"prop:inert":()=>!sP(),ref:am(`panel`),css:lP},G(`div`,{role:`tree`,"aria-label":`Folders`},G(`div`,{role:`treeitem`,"aria-selected":vE,tabindex:0,"on:click":()=>aw(null),...af(()=>aw(null)),"data-selected":vE,css:`
            ${dP}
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
          `},G(`span`,{css:`font-size: 15px;`},G(fM,null)),G(`span`,{"attr:data-folder-name":()=>Y()?.name??`All folders`},`All folders`)),G(`div`,{id:`gallery-folder-divider`,css:`height: 1px; background: var(--border); margin: 6px 0 10px;`}),()=>{let e=oE();return e?G(pP,{row:e,depth:0}):G(`div`,{css:`color: var(--text-muted); font-size: 13px; padding: 8px;`},`No folder opened`)}),G(eP,null)),G(K,{label:()=>sP()?`Hide folder tree`:`Show folder tree`,expanded:sP,onClick:()=>oP().toggle(),css:uP},G(hM,null))),hP=32;function gP(e=!1){let t=P(1,`imageWindow.columns`),n=P(e?60:100,`imageWindow.pitch`),r=na(X,{itemSize:n,columns:t,overscan:4},`imageWindow.virtual`),i=F(()=>({source:X(),columns:t(),pitch:n(),viewport:r.viewportSize()}),`imageWindow.layout`),a=F(()=>({layout:i(),view:r(),padding:r.padding(),inset:r.stickyInset()}),`imageWindow.requested`),o=P(()=>V(a),`imageWindow.rendered`),s=F(()=>o().view,`imageWindow.rows`).extend(()=>({items:F(()=>o().view.items,`imageWindow.items`)}));return{rows:s,padding:()=>o().padding,stickyInset:()=>o().inset,bind:function(i,c){let l=z(()=>{let a=getComputedStyle(i),o=parseFloat(a.rowGap)||0,s=e?i.querySelector(`tr[data-selected]`)?.getBoundingClientRect().height:parseFloat(a.gridTemplateRows);e||t.set(a.gridTemplateColumns.split(` `).length),s&&n.set(s+o);let l=getComputedStyle(c),u=e?i.querySelector(`thead`).getBoundingClientRect().height:parseFloat(l.paddingTop)+parseFloat(l.paddingBottom)-o;r.viewportSize.set(Math.max(1,c.clientHeight-u))}),u=new ResizeObserver(l);u.observe(c),u.observe(i),l(),r.scrollTo(c.scrollTop);let d=r.bindScroller(c,{observeViewport:!1}),f=V(o),p=aa(async()=>{let t=a(),n=f;if(f=t,!e&&n.layout===t.layout){let e=t.view.offset-n.view.offset,r=e+t.view.items.length-n.view.items.length;Math.min(Math.max(Math.abs(e),Math.abs(r)),t.view.items.length)>hP&&(await z(yE()),await z(yE()))}o.set(t)},`imageWindow.render`),m=aa(()=>{let{offset:e,items:t}=s();vS()?.previewRange.set({start:e,end:e+t.length})},`imageWindow.previews`);return()=>{u.disconnect(),p.unsubscribe(),m.unsubscribe(),d()}}}}var _P=({renderImage:e})=>{let t=gP(),n=()=>`${t.stickyInset()}px`;return G(nl,null,G(`div`,{"data-image-start":``,"style:height":()=>`${t.padding().before}px`}),G(`div`,{css:`
          position: sticky;
          display: grid;
          grid-template-columns: inherit;
          grid-auto-rows: inherit;
          gap: inherit;
        `,"style:top":n,"style:bottom":n,ref:e=>{let n=e.closest(`[data-view-mode]`);return t.bind(e,n.parentElement)}},di(t.rows,t=>{let n=()=>X.position(t)??0;return G(`div`,{"data-image-slot":`visible`,"attr:data-print":()=>n()%3,"attr:data-tilt":()=>n()%5,"style:display":`contents`},e(t))})),G(`div`,{"style:height":()=>`${t.padding().after}px`}))},vP=`
  transition:
    border-color 180ms ease-out,
    box-shadow 180ms ease-out,
    transform 180ms ease-out;
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`,yP=({image:e,css:t,slot:n})=>G(wf,{slot:n,label:()=>e.selected()?`Deselect ${e.source.name}`:`Select ${e.source.name}`,selected:()=>e.selected(),selection:`checked`,stopPropagation:!0,onClick:()=>xw(e),size:`icon`,css:t},()=>e.selected()?G(vM,null):G(yM,null)),bP=({image:e,css:t,slot:n})=>G(K,{slot:n,label:()=>e.favorite()?`Remove ${e.source.name} from favorites`:`Add ${e.source.name} to favorites`,selected:e.favorite,stopPropagation:!0,onClick:()=>e.favorite.toggle(),css:t},()=>G(_M,{filled:e.favorite()})),xP=`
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
`,SP=F(()=>dv()&&_9.density()===`comfortable`,`gallery.showGridSizeLabel`),CP=({image:e,renderThumbnail:t})=>{let n=e.source.name,{head:r,tail:i}=n2(n);return G(`div`,{...of(()=>`Open ${n}`,()=>uT(e)),"attr:data-selected":()=>e.selected(),"attr:data-gap":i9,css:`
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
        ${vP}

        &:focus-visible {
          outline: 3px solid var(--focus-ring);
          outline-offset: 2px;
        }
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
      `,"on:click":()=>uT(e),"on:pointerenter":t=>{t.pointerType===`mouse`&&aS(e,t.currentTarget)},"on:pointerleave":()=>oS(),"on:focus":t=>{t.currentTarget.matches(`:focus-visible`)&&aS(e,t.currentTarget,{immediate:!0})},"on:blur":()=>oS()},G(`div`,{css:`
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
        `},t(e)),G(`div`,{css:`
          position: absolute;
          inset: 0;
          opacity: var(--overlay-opacity);
          @media (prefers-reduced-motion: no-preference) {
            transition: opacity 0.15s ease;
          }
          pointer-events: none;
        `},G(yP,{image:e,slot:`overlay`,css:`
            position: absolute;
            top: var(--overlay-control-inset, 8px);
            left: var(--overlay-control-inset, 8px);
            ${xP}
          `}),G(bP,{image:e,slot:`overlay`,css:`
            position: absolute;
            top: var(--overlay-control-inset, 8px);
            right: var(--overlay-control-inset, 8px);
            ${xP}
          `})),G(`div`,{"attr:data-caption":n,css:`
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
        `},G(`div`,{"data-caption-name":``,css:`
            font-size: 12px;
            font-weight: 500;
            color: #fff;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          `},G(`span`,{"data-name":!0,css:`display: inline-flex; max-width: 100%; min-width: 0; vertical-align: top;`},G(`span`,{"data-name-head":!0,css:`min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;`},r),G(`span`,{"data-name-tail":!0,css:`flex-shrink: 0; white-space: pre;`},i))),G(`div`,{"data-caption-size":``,css:`
            font-size: 11px;
            color: rgba(255, 255, 255, 0.72);
            margin-top: 2px;
          `},()=>SP()?e.media.display.sizeLabel():``)))},wP=()=>G(`div`,{id:`gallery-loupe`,"aria-hidden":`true`,"attr:data-open":eS,"attr:data-placement":()=>T9()?.placement??`above`,"style:top":()=>`${T9()?.top??0}px`,"style:left":()=>`${T9()?.left??0}px`,"css:image-width":()=>`${T9()?.imageBox.width??240}px`,"css:image-height":()=>`${T9()?.imageBox.height??240}px`,css:`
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
    `},G(`div`,{"data-loupe-body":!0},()=>{let e=w9();return e?G(nl,null,G(`div`,{"data-loupe-image":!0},()=>{let t=e.media.thumbnail.data();return t?G(`img`,{src:t.url,alt:``,"style:image-orientation":g2(e.media.thumbnailMeta.data()?.exif,fv(),t.orientationBaked||e.media.display.isRawPipeline())}):null}),G(`div`,{"data-loupe-name":!0},e.source.name),G(`div`,{"data-loupe-meta":!0},()=>`${e.media.display.dimensionsLabel()} · ${e.media.display.sizeLabel()}`)):null})),TP=({image:e,renderThumbnail:t})=>G(`div`,{...of(()=>`Open ${e.source.name}`,()=>uT(e)),"attr:data-selected":()=>e.selected(),"css:preview-width":()=>`${S7()}px`,"css:preview-height":()=>`${C7()}px`,"on:click":()=>uT(e),css:`
        &:focus-visible {
          outline: 3px solid var(--focus-ring);
          outline-offset: 2px;
        }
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
        ${vP}

        &:hover {
          border-color: var(--accent);
          transform: var(--card-hover-transform);
          box-shadow: var(--card-hover-shadow);
        }
        &[data-selected='true'] {
          border-color: var(--accent);
          box-shadow: var(--selected-shadow);
        }
      `},G(yP,{image:e,css:`width: 26px; height: 26px;`}),G(`div`,{css:`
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
        `},t(e)),G(`div`,{css:`min-width: 0;`},G(`div`,{css:`
            font-size: 14px;
            font-weight: 650;
            color: var(--text-primary);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          `},e.source.name),G(`div`,{css:`
            margin-top: 4px;
            font-size: 12px;
            color: var(--text-muted);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          `},e.source.relativePath||e.source.path),G(`div`,{title:e.media.display.summaryLabel,css:`margin-top: 5px; font-size: 12px; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;`},e.media.display.summaryLabel)),G(bP,{image:e,css:`width: 34px; height: 34px;`})),EP=({renderThumbnail:e})=>G(_P,{renderImage:t=>G(TP,{renderThumbnail:e,image:t})}),eF=()=>{let e=rP(nD,`gallery.columnFilters`);return G(`div`,{css:`
        display: grid;
        flex-shrink: 0;
        max-height: 45%;
        overflow-y: auto;
        gap: 10px;
        padding: 12px;
        border-bottom: var(--border-width) var(--border-style)
          var(--card-border);
        background: var(--surface-glass);
      `},G(`div`,{css:`display: flex; align-items: center; gap: 10px; flex-wrap: wrap;`},G(`span`,{css:`font-size: 13px; font-weight: 700; color: var(--text-primary);`},`EXIF columns`),G(Cf,{appearance:`quiet`,size:`sm`,label:`Show all`,onClick:iD}),G(Cf,{appearance:`quiet`,size:`sm`,label:`Hide all`,onClick:aD}),G(`span`,{css:`font-size: 12px; color: var(--text-muted);`},()=>`${rD().length} of ${nD().length} shown`)),G(`div`,{css:`
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          max-height: 116px;
          overflow-x: hidden;
          overflow-y: auto;
        `},G(`span`,{"data-empty":()=>nD().length===0,css:`
            font-size: 12px;
            color: var(--text-muted);
            &[data-empty='false'] {
              display: none;
            }
          `},`No EXIF columns found yet`),di(e,e=>G(`label`,{css:`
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
            `},G(`input`,{type:`checkbox`,checked:()=>!eD().has(e),"on:change":()=>oD(e)}),G(`span`,{css:`min-width: 0; overflow: hidden; text-overflow: ellipsis;`},e)))))},tF=`
  min-width: 0;
  padding: 8px 10px;
  border-bottom: var(--border-width) var(--border-style) var(--card-border);
  color: var(--text-primary);
  font-size: 12px;
  line-height: 1.35;
  vertical-align: top;
  overflow-wrap: anywhere;
`,nF=({image:e,renderThumbnail:t,exifColumns:n})=>G(`tr`,{...sf(`Open ${e.source.name}`,()=>uT(e)),"aria-rowindex":()=>(X.position(e)??0)+2,"attr:data-selected":()=>e.selected(),"css:preview-width":()=>`${w7()}px`,"css:preview-height":()=>`${T7()}px`,"on:click":()=>uT(e),css:`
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
      `},G(`td`,{css:`
          ${tF}
          vertical-align: middle;
        `},G(yP,{image:e,css:`width: 24px; height: 24px; margin-inline: auto;`})),G(`td`,{css:tF},G(`div`,{css:`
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
          `},t(e))),G(`td`,{css:tF},G(`div`,{css:`min-width: 0;`},G(`div`,{css:`
              font-weight: 650;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            `},e.source.name),G(`div`,{css:`
              margin-top: 4px;
              color: var(--text-muted);
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            `},e.source.relativePath||e.source.path))),G(`td`,{css:tF},e.media.display.sizeLabel),G(`td`,{css:tF},e.media.display.dimensionsLabel),G(`td`,{css:tF},e.media.display.lastModifiedLabel),G(`td`,{css:tF},()=>e.media.meta.data()?.format??`unknown`),G(`td`,{css:tF},()=>e.media.meta.data()?.hasExifThumbnail?`yes`:`no`),di(n,t=>G(`td`,{css:tF},G(`div`,{css:`max-height: var(--preview-height); overflow: auto;`},()=>{let n=e.media.meta.data()?.exif;return n?d4(t,n[t]??``,n):``}))),G(`td`,{css:tF},G(bP,{image:e,css:`width: 30px; height: 30px;`}))),rF=68,iF=20,aF=260,oF=90,sF=120,cF=126,lF=94,uF=116,dF=160,fF=82,pF=`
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
`,mF=({renderThumbnail:e})=>{let t=gP(!0),n=rP(rD,`gallery.tableColumns`);return G(`div`,{css:`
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
      `},G(eF,null),G(`div`,{css:`
          flex: 1 1 auto;
          max-width: 100%;
          min-height: 0;
          min-width: 0;
          overflow: auto;
          overflow-anchor: none;
        `},G(`table`,{"aria-rowcount":()=>X().length+1,ref:e=>t.bind(e,e.parentElement),"css:min-table-width":()=>`${cD()}px`,"css:preview-column-width":()=>`${w7()+iF}px`,css:`
            width: 100%;
            min-width: max(100%, var(--min-table-width));
            border-collapse: collapse;
            table-layout: fixed;
          `},G(`colgroup`,null,G(`col`,{css:`
                width: ${rF}px;
              `}),G(`col`,{css:`width: var(--preview-column-width);`}),G(`col`,{css:`
                width: ${aF}px;
              `}),G(`col`,{css:`
                width: ${oF}px;
              `}),G(`col`,{css:`
                width: ${sF}px;
              `}),G(`col`,{css:`
                width: ${cF}px;
              `}),G(`col`,{css:`
                width: ${lF}px;
              `}),G(`col`,{css:`
                width: ${uF}px;
              `}),di(n,()=>G(`col`,{css:`
                  width: ${dF}px;
                `})),G(`col`,{css:`
                width: ${fF}px;
              `})),G(`thead`,null,G(`tr`,{"aria-rowindex":`1`},G(`th`,{css:pF},`Select`),G(`th`,{css:pF},`Preview`),G(`th`,{css:pF},`File`),G(`th`,{css:pF},`Size`),G(`th`,{css:pF},`Dimensions`),G(`th`,{css:pF},`Modified`),G(`th`,{css:pF},`Format`),G(`th`,{css:pF},`EXIF thumb`),di(n,e=>G(`th`,{css:pF,title:e},e)),G(`th`,{css:pF},`Favorite`))),G(`tbody`,null,G(`tr`,{"aria-hidden":`true`,"style:height":()=>`${t.padding().before}px`}),di(t.rows,t=>G(nF,{renderThumbnail:e,image:t,exifColumns:n})),G(`tr`,{"aria-hidden":`true`,"style:height":()=>`${t.padding().after}px`})))))};function hF(e){let t=new WeakMap;return n=>F(r=>{let i=n.media.display.thumbnail();if(!i)return null;let a=r??t.get(i)??G(`img`,{ref:e=>{let t=n.media.display.thumbnail.subscribe(t=>{t&&e.getAttribute(`src`)!==t.url&&(e.src=t.url)});return()=>{t(),e.isConnected||e.remove()}},alt:n.source.name,loading:`lazy`,decoding:e===`grid`?`async`:void 0,"style:image-orientation":e===`list`?void 0:()=>g2((e===`table`?n.media.meta:n.media.thumbnailMeta).data()?.exif,fv(),n.media.display.thumbnail()?.orientationBaked||n.media.display.isRawPipeline())});return t.set(i,a),a},`${e}Image.${n.source.id}.thumbnail`)}var gF=`
  ${gj.container(`bauhaus`)} {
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
  ${gj.container(`polaroid`)} {
      &:not([data-density='tiny']):not([data-density='micro'])
        [data-tilt='1'] > :is([data-gap='medium'], [data-gap='large'], [data-gap='xl']) {
        transform: rotate(-0.55deg);
      }
      &:not([data-density='tiny']):not([data-density='micro'])
        [data-tilt='3'] > :is([data-gap='medium'], [data-gap='large'], [data-gap='xl']) {
        transform: rotate(0.65deg);
      }
      [data-gap][data-selected='true']::before {
        content: '';
        position: absolute;
        top: clamp(1px, calc(var(--item-size, 220px) * 0.02), 3px);
        left: 50%;
        transform: translateX(-50%) rotate(-4deg);
        width: min(calc(var(--item-size, 220px) * 0.4), 68px);
        height: min(calc(var(--item-size, 220px) * 0.1), 17px);
        background: linear-gradient(105deg, rgba(255,255,255,.25), transparent 42%), var(--polaroid-tape);
        box-shadow: 0 2px 3px rgba(49, 38, 28, 0.18);
        opacity: 0.94;
        pointer-events: none;
        z-index: 3;
      }
      &[data-density='micro'] [data-gap][data-selected='true']::before {
        display: none;
      }
    }
`,_F=()=>G(`div`,{role:`status`,css:`
      grid-column: 1 / -1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 80px 20px;
      color: var(--text-secondary);
      gap: 12px;
    `},G(`div`,{css:`font-size: 48px; user-select: none;`},G(oM,null)),G(`p`,{css:`font-size: 16px; margin: 0; font-weight: 500;`},`No images found`),G(`p`,{css:`font-size: 14px; margin: 0; color: var(--text-muted);`},`Try adjusting your search or filter settings.`)),vF=F(()=>X().length>0,`gallery.hasVisibleImages`),yF=()=>G(`div`,{ref:e=>{let t=_9.ref(e),n=sS();return()=>{t(),n()}},"attr:data-view-mode":u7,"attr:data-density":_9.density,"attr:data-show-name":uv,"attr:data-show-size":dv,"css:image-fit":r9,"css:columns":()=>{let e=u7();return e===`list`||e===`table`?`1, minmax(0, 1fr)`:d7()===0?`auto-fill, minmax(min(200px, 100%), 1fr)`:`${_9.columnCount()}, minmax(0, 1fr)`},"css:gap":()=>`${_9.effectiveGap()}px`,"css:item-size":()=>{if(u7()!==`grid`)return``;let e=tv();return e===`glass`||e===`polaroid`?`${_9.itemSize()}px`:``},css:`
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
      ${gF}
    `},()=>!vF()&&wT.pending()===0?G(_F,null):null,bF(),G(wP,null));function bF(){let e={grid:hF(`grid`),list:hF(`list`),table:hF(`table`)};return()=>{if(!vF())return null;let t=u7(),n=e[t];return t===`table`?G(mF,{renderThumbnail:n}):t===`list`?G(EP,{renderThumbnail:n}):G(_P,{renderImage:e=>G(CP,{renderThumbnail:n,image:e})})}}var xF=[{value:`name`,label:`Name`},{value:`size`,label:`Size`},{value:`date`,label:`Date`},{value:`type`,label:`Type`},{value:`dimensions`,label:`Dimensions`}],SF=()=>G(`div`,{css:`
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    `},G(`div`,{role:`group`,"aria-label":`Sort by`,css:`
        display: flex;
        align-items: center;
        gap: 4px;
        flex-wrap: wrap;
      `},xF.map(e=>G(wf,{label:e.label,selected:()=>cy()===e.value,onClick:()=>cy.set(e.value)}))),G(K,{label:()=>ly()===`asc`?`Sort ascending`:`Sort descending`,onClick:wy,css:`flex-shrink: 0; width: 28px; height: 28px;`},()=>ly()===`asc`?G(EM,null):G(eN,null))),CF=()=>G(`div`,{id:`gallery-workspace`,ref:xE,"style:margin-right":()=>cN(cx(),sx(),sN(tv())),css:`
      flex: 1;
      position: relative;
      min-height: 0;
      overflow: hidden;
      display: flex;
    `},()=>mE()===`empty`?null:G(mP,null),G(`div`,{css:`flex: 1; min-width: 0; display: flex; flex-direction: column; overflow: hidden; container-type: inline-size;`},()=>mE()===`empty`?null:G(`div`,{id:`gallery-pathbar`,css:`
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
            `},G(`div`,{css:`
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
              `},G(hN,null),G(`span`,{id:`gallery-folder-count`,css:`
                  display: inline-flex;
                  align-items: center;
                  gap: 6px;
                  font-size: 12px;
                  color: var(--text-muted);
                  white-space: nowrap;
                  font-variant-numeric: tabular-nums;
                  flex-shrink: 0;
                `},()=>t2(X().length)||`0 images`,()=>wT.pending()>0||EC.loader.pending()>0?G(`span`,{role:`status`,"aria-label":`Scanning folder`,title:`Scanning folder`,css:`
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
                      `}):null)),G(`div`,{css:`flex: 1;`}),G(SF,null)),G(`main`,{id:`gallery-main`,tabindex:-1,css:`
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
        `},()=>mE()===`empty`?G(tP,null):G(yF,null)))),wF=`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 8px 0;
  border-bottom: 1px solid var(--border);
  gap: 12px;
`,TF=`
  color: var(--text-muted);
  font-size: 12px;
  min-width: 70px;
  max-width: 45%;
  overflow-wrap: anywhere;
`,EF=`
  color: var(--text-primary);
  font-size: 13px;
  text-align: right;
  overflow-wrap: anywhere;
  min-width: 0;
`,eI=()=>G(fN,{label:`Image details`,closeLabel:`Close details`,open:uE,onClose:()=>lx.set(!1),width:iN,closeCss:`position: sticky; top: 12px; z-index: 1;`,heading:G(`div`,null,G(`div`,{css:`font-size: 15px; font-weight: 750; color: var(--text-primary);`},`Image Details`),G(`div`,{css:`font-size: 12px; color: var(--text-muted); margin-top: 4px;`},`Lightbox image`)),css:`
      z-index: 1150;
      padding: 20px 16px;
    `},G(`div`,{"style:display":()=>sE()?`block`:`none`},G(tI,{label:`Filename`,value:()=>sE()?.source.name??``}),G(tI,{label:`Path`,value:()=>{let e=sE()?.source;return e?e.relativePath||e.path:``}}),G(tI,{label:`Size`,value:()=>sE()?.media.display.sizeLabel()??``}),G(tI,{label:`Dimensions`,value:()=>sE()?.media.display.dimensionsLabel()??``}),G(tI,{label:`Type`,value:()=>sE()?.media.display.typeLabel()??``}),G(tI,{label:`Modified`,value:()=>sE()?.media.display.lastModifiedLabel()??``}),G(tI,{label:`Format`,value:()=>{let e=sE();if(!e)return``;let t=e.media.meta.data()?.format;return t?t.toUpperCase():e.media.meta.pending()?`Loading…`:`Unavailable`}}),G(tI,{label:`EXIF thumb`,value:()=>{let e=sE();if(!e)return``;let t=e.media.meta.data();return t?t.hasExifThumbnail?`Yes`:`No`:e.media.meta.pending()?`Loading…`:`Unavailable`}}),G(`div`,{"style:display":()=>cE().length>0?`block`:`none`},G(`div`,{css:`font-size: 12px; font-weight: 700; color: var(--text-secondary); margin: 16px 0 8px; text-transform: uppercase; letter-spacing: 0.04em;`},`Camera`),()=>cE().map(e=>G(nI,{label:e.label,value:e.value,href:e.href}))),G(`div`,{"style:display":()=>lE().length>0?`block`:`none`},G(`div`,{css:`font-size: 12px; font-weight: 700; color: var(--text-secondary); margin: 16px 0 8px; text-transform: uppercase; letter-spacing: 0.04em;`},`EXIF`),()=>lE().map(([e,t])=>G(tI,{label:e,value:()=>t}))))),tI=({label:e,value:t})=>G(`div`,{css:wF},G(`span`,{css:TF},e),G(`span`,{css:EF},t)),nI=({label:e,value:t,href:n})=>G(`div`,{css:wF},G(`span`,{css:TF},e),n?G(`a`,{href:n,target:`_blank`,rel:`noopener noreferrer`,css:`
          ${EF}
          color: var(--accent);
          text-decoration: none;
          &:hover {
            text-decoration: underline;
          }
        `},t):G(`span`,{css:EF},t)),rI=()=>{let e=!window.matchMedia(`(hover: hover)`).matches,t=()=>hT().length>0,n=()=>_T()===`pending`||(q()?.media.thumbnailMeta.pending()??0)>0,r=()=>{let e=_T();return e===`pending`?`Copying image…`:e===`success`?`Copied! Copy again`:e===`error`?`Copy failed. Try again`:`Copy as JPEG`},i=e=>{gT()?.copy(e).catch(()=>{})},a;return G(`div`,{"aria-busy":()=>_T()===`pending`,"attr:data-copy-options-open":()=>t()&&gT()?.expanded(),"on:mousedown":e=>e.stopPropagation(),"on:mouseenter":()=>gT()?.expanded.set(!0),"on:mouseleave":e=>{let t=document.activeElement;t?.matches(`:focus-visible`)&&e.currentTarget.contains(t)||gT()?.expanded.set(!1)},"on:focusin":()=>gT()?.expanded.set(!0),"on:focusout":e=>{e.currentTarget.contains(e.relatedTarget)||gT()?.expanded.set(!1)},"on:keydown":e=>{e.key===`Escape`&&t()&&gT()?.expanded()&&(e.preventDefault(),e.stopPropagation(),a.focus({preventScroll:!0}),gT()?.expanded.set(!1))},css:`position: relative; display: flex; align-items: center;`},G(K,{surface:`viewer`,stopPropagation:!0,onBefore:wx,label:r,title:``,disabled:n,ref:e=>{a=e},onClick:()=>i()},()=>{let e=_T();return e===`success`?G(vM,null):e===`pending`?G(`span`,{"aria-hidden":`true`,css:`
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
              `}):G(xM,null)}),G(`span`,{role:`status`,"aria-live":`polite`,"aria-atomic":`true`,css:`
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        `},()=>{let e=_T();return e===`pending`?`Copying image…`:e===`success`?`Image copied`:e===`error`?`Copy failed. Try again.`:``}),()=>_T()===`error`&&G(`span`,{css:`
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
            `},`Copy failed. Try again.`),G(`div`,{role:`group`,"aria-label":`Copy resized image`,"style:display":()=>t()&&(gT()?.expanded()||e)?`flex`:`none`,css:`
          position: absolute;
          top: 100%;
          left: 0;
          padding-top: 6px;
          flex-direction: column;
          gap: 6px;
        `},()=>hT().map(({label:e,longEdge:t})=>G(K,{surface:`viewer`,stopPropagation:!0,onBefore:wx,label:`Copy at ${e}`,title:``,disabled:n,onClick:()=>i(t),css:`min-width: 62px; font-size: 12px; font-weight: 700;`},e))))},iI=`
  opacity: var(--control-opacity);
  pointer-events: var(--control-pointer);
  transition: opacity 0.35s ease;
  &:focus-within {
    opacity: 1;
    pointer-events: auto;
  }
`,aI=[{ms:1e3,label:`1s`},{ms:3e3,label:`3s`},{ms:5e3,label:`5s`},{ms:1e4,label:`10s`},{ms:3e4,label:`30s`}],oI=({onControlPress:e}={})=>{let t={activation:`press`,stopPropagation:!0,onBefore:e,surface:`viewer`};return G(`div`,{id:`slideshow-controls`,ref:am(`viewer`),css:`
        ${iI}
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
      `},G(K,{...t,label:()=>SE()?`Pause slideshow`:`Play slideshow`,selected:SE,onClick:()=>J()?.playing.toggle(),css:`width: 32px; height: 32px;`},()=>SE()?G(aM,null):G(iM,null)),aI.map(({ms:e,label:n})=>G(wf,{...t,label:()=>`Slideshow speed ${n}`,selected:()=>CE()===e,onClick:()=>CE.set(e)},n)),G(`div`,{role:`progressbar`,"aria-valuemin":0,"aria-valuemax":100,"aria-valuenow":EE,"aria-label":`Slideshow progress`,css:`
          width: 80px;
          height: 4px;
          background: var(--overlay-control);
          border-radius: var(--radius-round);
          overflow: hidden;
          margin-left: 4px;
        `},G(`div`,{"style:transform":()=>`scaleX(${EE()/100})`,css:`
            height: 100%;
            background: var(--accent);
            border-radius: var(--radius-round);
            transform-origin: left;
            @media (prefers-reduced-motion: no-preference) {
              transition: transform 0.05s linear;
            }
          `})))},sI=`
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 48px;
  height: 48px;
  z-index: 1010;
  font-size: 28px;
`,cI=500,lI=`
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
`,uI=(e,t,n=!1)=>{t.alt=e.source.name,t.draggable=!1;let r=g2(e.media.thumbnailMeta.data()?.exif,fv(),n);return r?t.style.imageOrientation=r:t.style.removeProperty(`image-orientation`),t},dI=({onImageElement:e})=>G(nl,null,()=>{let t=q();return t?G(`div`,{id:`lightbox-print`,"attr:data-caption":t.source.name,"style:width":()=>gx().width,"style:height":()=>gx().height,"style:transform":_x,css:lI},()=>{let n=t.media.thumbnail.data()?.url,r=t.media.viewer();if(!r)return null;let i=r.sizedImage.data(),a=r.sizedImageArtifact();if(a&&a.width>0&&a.height>0)return a.setAttribute(`role`,`img`),a.setAttribute(`aria-label`,t.source.name),a.style.pointerEvents=`auto`,e(a),a;if(!r.sizedImage.pending()&&i instanceof HTMLImageElement)return e(uI(t,i)),i;let o=r.rawDevelopedImage.data(),s=o??r.rawEmbeddedPreviewImage.data();return s?(e(uI(t,s,!!o)),s):n?G(`img`,{src:n,alt:t.source.name,draggable:!1,tabindex:-1,ref:e,"style:image-orientation":Cx}):null}):null}),fI=()=>{let e=rP(lT,`lightbox.thumbnails`),t=null,n=null,r=null,i=null,a=0,o=!1,s=()=>{r!==null&&cancelAnimationFrame(r),r=requestAnimationFrame(()=>{r=null,n?.focus({preventScroll:!0})})},c=e=>{n=e,e.tabIndex=-1,s()},l={activation:`press`,stopPropagation:!0,onBefore:wx,surface:`viewer`},u=()=>{if(i)return;let e=document.fullscreenElement===t;if(e&&performance.now()-a<cI)return;let n=e?document.exitFullscreen():t?.requestFullscreen();n&&(i=n,n.catch(()=>{}).finally(()=>{i=null}))};return G(`div`,{id:`gallery-lightbox`,role:`dialog`,"aria-modal":`true`,"aria-label":xx,tabindex:-1,ref:e=>{t=e;let i=z(()=>{let t=document.fullscreenElement===e;J()?.fullscreen.set(t),t&&(a=performance.now(),s())});e.focus({preventScroll:!0}),s(),i();let c=oo(document,`fullscreenchange`,i),l=oo(e,`pointerdown`,t=>{o=t.target===e},{capture:!0});return()=>{c(),l(),r!==null&&cancelAnimationFrame(r),t=null,n=null}},"attr:data-controls-visible":hx,"attr:data-details-open":()=>String(uE()),"on:keydown":yT,"on:click":e=>{o&&e.target===e.currentTarget&&dT()},"on:mousedown":e=>Tx(e.clientX,e.clientY),"on:mousemove":e=>{wx(),Ex(e.clientX,e.clientY)},"on:mouseup":e5,"on:mouseleave":e5,css:`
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
        transition: --lightbox-aside ${aN};
        /* On phones the modal panel overlays the viewer. */
        @media (min-width: 700px) and (min-height: 501px), (min-width: 800px) {
          &[data-details-open='true'] {
            --lightbox-aside: calc(
              ${iN} + var(--panel-end-gap, 0px)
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
      `},G(`div`,{id:`lightbox-toolbar`,"attr:data-copy-pending":()=>_T()===`pending`,ref:am(`viewer`),css:`
          ${iI}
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
        `},G(`span`,{"aria-live":`polite`,"aria-atomic":`true`,css:`color: #fff; font-size: 14px; font-family: monospace; white-space: nowrap;`},()=>cT()),G(`div`,{css:`
            display: flex;
            flex-wrap: wrap;
            justify-content: flex-end;
            align-items: center;
            gap: 8px;
            @container viewer (max-width: 560px) {
              gap: 4px;
            }
          `},G(K,{...l,label:Sx,title:Sx,selected:()=>q()?.favorite()??!1,onClick:vT},()=>G(_M,{filled:q()?.favorite()??!1})),G(K,{...l,label:`Download image`,onClick:fT},G(bM,null)),G(rI,null),G(K,{...l,label:`Zoom out`,onClick:oT},G(SM,null)),G(K,{...l,label:`Reset zoom`,onClick:sT},G(wM,null)),G(K,{...l,label:yx,title:yx,selected:()=>J()?.fullscreen()??!1,onClick:u},G(TM,null)),G(K,{...l,label:`Zoom in`,onClick:aT},G(CM,null)),G(K,{...l,label:bx,title:bx,expanded:lx,onClick:lx.toggle},G(rM,null)),G(K,{...l,label:`Close preview`,onClick:dT},G(gM,null)))),G(`div`,{id:`lightbox-stage`,ref:ww,"style:cursor":vx,css:`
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
        `},G(dI,{onImageElement:c})),G(K,{...l,ref:am(`viewer`),label:`Previous image`,onClick:()=>Ew(-1),css:`
          ${iI}
          ${sI} left: 16px;
        `},G(mM,null)),G(K,{...l,ref:am(`viewer`),label:`Next image`,onClick:()=>Ew(1),css:`
          ${iI}
          ${sI} right: 16px;
        `},G(pM,null)),G(oI,{onControlPress:wx}),G(`label`,{id:`lightbox-scrubber`,"data-visible":()=>ox()&&X().length>1,ref:am(`viewer`),css:`
          &[data-visible='false'] {
            display: none;
          }
          ${iI}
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
        `},G(`span`,null,`Folder position`),G(`input`,{type:`range`,min:`0`,max:nT,step:`1`,"aria-label":`Folder position`,"prop:value":tT,"on:input":e=>{e.currentTarget instanceof HTMLInputElement&&eT(e.currentTarget.valueAsNumber)},css:`accent-color: var(--accent);`})),G(`div`,{id:`lightbox-filmstrip`,ref:e=>{let t=am(`viewer`)(e),n=()=>{e.scrollWidth<=e.clientWidth||e.querySelector(`[data-ui-selected="true"]`)?.scrollIntoView({block:`nearest`,inline:`nearest`})},r=new ResizeObserver(n);r.observe(e);let i=0,a=q.subscribe(()=>{cancelAnimationFrame(i),i=requestAnimationFrame(n)});return()=>{cancelAnimationFrame(i),a(),r.disconnect(),t()}},css:`
          ${iI}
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
        `},di(e,e=>G(wf,{...l,selection:`current`,label:()=>`View ${e.source.name}`,title:()=>`View ${e.source.name}`,selected:()=>q()===e,onClick:()=>Tw(e),css:`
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
            `},G(`img`,{src:()=>e.media.thumbnail.data()?.url??``,alt:``,css:`
                width: 60px;
                height: 40px;
                object-fit: cover;
                border-radius: inherit;
                display: block;
              `,draggable:!1})))))},pI=()=>G(`div`,{css:`display: contents;`},()=>J()?G(fI,null):null),mI=()=>G(nl,null,G(`div`,{style:{display:`none`},ref:()=>{let e=!1;return iC.subscribe(z(t=>{e||t!==null&&Y()===null&&(wT.pending()>0||ET.pending()>0||(e=!0,ET().catch(e=>{D(e)||queueMicrotask(()=>{throw e})})))}))}}),()=>xT()===null?null:G(`div`,{role:`status`,css:`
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
          `},G(`span`,{css:`
              font-size: 14px;
              line-height: 1.4;
            `},`Restore your previous folder?`),G(Cf,{label:`Restore folder`,onClick:()=>eE(),css:`flex-shrink: 0;`}))),hI=[`none`,`small`,`medium`,`large`,`xl`],gI=[`contain`,`cover`,`fill`,`none`],_I=`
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
`,vI=({text:e})=>G(`h3`,{css:`
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-secondary);
      margin-bottom: 10px;
      margin-top: 20px;
    `},e),yI=({value:e,label:t,swatches:n})=>G(wf,{label:t,selected:()=>tv()===e,onClick:()=>tv.set(e),css:`
      width: 100%;
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 10px;
      align-items: center;
      text-align: left;
      padding: 10px;
    `},G(`span`,{css:`display: flex; gap: 3px;`},n.map(e=>G(`span`,{style:{background:e},css:`
            width: 14px;
            height: 32px;
            border-radius: var(--radius-sm);
            border: var(--border-width) var(--border-style) var(--card-border);
          `}))),G(`span`,{css:`font-size: 13px; font-weight: 700;`},t)),bI=({mode:e,label:t})=>G(wf,{label:t,selected:()=>rv()===e,onClick:()=>rv.set(e),css:`
      flex: 1;
      gap: 6px;
      font-weight: 700;
    `},G(`span`,{css:`
        width: 7px;
        height: 7px;
        border-radius: var(--radius-round);
        background: currentColor;
        flex-shrink: 0;
        opacity: 0.55;
      `}),t),xI=()=>G(fN,{label:`Settings`,closeLabel:`Close settings`,open:cx,onClose:()=>cx.set(!1),width:nN,css:`
      padding: 20px calc(20px + var(--shadow-clearance, 0px))
        calc(20px + var(--shadow-clearance, 0px)) 20px;

      [data-ui='button'][aria-pressed='true'] > span:first-child {
        opacity: 1;
      }
    `},G(vI,{text:`Grid Columns`}),G(`div`,{css:`
        display: flex;
        align-items: center;
        gap: 12px;
      `},G(`input`,{type:`range`,min:`0`,"attr:max":()=>String(_9.maxColumnCount()),step:`1`,"aria-label":`Grid columns`,"model:valueAsNumber":d7,css:`
          flex: 1;
          accent-color: var(--accent);
        `}),G(`span`,{css:`
          font-size: 13px;
          color: var(--text-secondary);
          min-width: 32px;
          text-align: center;
        `},o9)),G(vI,{text:`Grid Gap`}),G(`div`,{css:_I},hI.map(e=>G(wf,{label:e,selected:()=>i9()===e,onClick:()=>a9(e),bracket:!0}))),G(vI,{text:`Image Fit`}),G(`div`,{css:_I},gI.map(e=>G(wf,{label:e,selected:()=>r9()===e,onClick:()=>r9.change(e),bracket:!0}))),G(vI,{text:`UI Options`}),G(Tf,{label:`Show Image Names`,checked:uv,onToggle:uv.toggle}),G(Tf,{label:`Show File Sizes`,checked:dv,onToggle:dv.toggle}),G(Tf,{label:`Ignore EXIF Orientation`,checked:fv,onToggle:fv.toggle}),G(Tf,{label:`Develop RAW at Full Size`,checked:pv,onToggle:pv.toggle}),G(vI,{text:`Lightbox Navigation`}),G(Tf,{label:`Wrap at Folder Ends`,checked:ix,onToggle:ix.toggle}),G(Tf,{label:`Keep Zoom While Navigating`,checked:ax,onToggle:ax.toggle}),G(Tf,{label:`Show Folder Scrubber`,checked:ox,onToggle:ox.toggle}),G(vI,{text:`Theme`}),G(`div`,{css:`
        display: flex;
        gap: calc(6px + var(--shadow-clearance, 0px));
        margin-bottom: calc(12px + var(--shadow-clearance, 0px));
      `},G(bI,{mode:`light`,label:`Light`}),G(bI,{mode:`dark`,label:`Dark`}),G(bI,{mode:`system`,label:`System`})),G(`div`,{"data-visible":()=>tv()===`glass`,css:`
        &[data-visible='false'] {
          display: none;
        }
      `},G(Tf,{label:`Animate Glass Background`,checked:mv,onToggle:mv.toggle}),G(`p`,{css:`font-size: 12px; color: var(--text-secondary); margin: 0 0 12px;`},`Uses more power. Pauses when the tab is hidden and respects reduced motion.`)),G(`div`,{css:`display: grid; gap: calc(8px + var(--shadow-clearance, 0px));`},dj.map(e=>G(yI,{value:e.value,label:e.label,swatches:e.swatches}))),G(vI,{text:`Thumbnail Cache`}),G(`div`,{css:`display: flex; align-items: center; gap: 12px;`},G(`input`,{type:`range`,min:`0`,max:hv.max,step:hv.step,"aria-label":`Thumbnail cache`,"aria-valuetext":()=>`${gv()} MB`,"model:valueAsNumber":gv,css:`flex: 1; min-width: 0; accent-color: var(--accent);`}),G(`span`,{css:`
          font-size: 13px;
          font-variant-numeric: tabular-nums;
          color: var(--text-secondary);
          min-width: 60px;
          text-align: right;
        `},()=>`${gv()} MB`)),G(`p`,{css:`font-size: 12px; color: var(--text-secondary); margin: 6px 0 0;`},`Memory per folder for off-screen thumbnails. Set to 0 to disable caching.`)),SI=()=>G(K,{label:`Toggle theme`,title:`Toggle light/dark theme`,onClick:av},()=>iv()===`dark`?G(uM,null):G(lM,null)),CI=()=>{let e=P(!1,`toolbar.isFullscreen`),t=!1;return G(K,{label:()=>e()?`Exit Full Screen`:`Full Screen`,selected:e,disabled:!document.fullscreenEnabled,ref:()=>{let t=()=>{e.set(document.fullscreenElement===document.documentElement)};return t(),oo(document,`fullscreenchange`,t)},onClick:()=>{t||(t=!0,(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(e=>console.warn(`Unable to toggle full screen`,e)).finally(()=>{t=!1}))}},G(TM,null))},wI=()=>G(`header`,{id:`gallery-toolbar`,ref:am(`panel`),"style:margin-right":()=>cN(cx(),sx(),sN(tv())),css:`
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
    `},G(`div`,{css:`
        display: flex;
        align-items: center;
        gap: 10px;
        flex-shrink: 0;
        flex-wrap: wrap;
        max-width: 100%;
      `},G(`span`,{id:`gallery-brand`,css:`
          font-size: 18px;
          font-weight: 700;
          color: var(--text-primary);
          letter-spacing: -0.3px;
          user-select: none;
          display: inline-flex;
          align-items: center;
          gap: 8px;
        `},G(`span`,{css:`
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
          `},G(`span`,{css:`
              display: none;
              ${gj.container(`polaroid`)} {
                display: inline-flex;
              }
            `},G(tN,null)),G(`span`,{css:`
              display: inline-flex;
              ${gj.container(`polaroid`)} {
                display: none;
              }
            `},G(Ej,null))),G(`span`,null,`Gallery`)),G(Cf,{label:`Open`,onClick:()=>TT(),disabled:!xS(),bracket:!0,title:xS()?`Open a local image folder`:`File System Access is unavailable in this browser`}),()=>gE()?G(Cf,{appearance:`quiet`,label:`Reset`,onClick:()=>tE(),bracket:!0,title:`Unload the current folder`}):null),G(`div`,{css:`
        width: 1px;
        height: 24px;
        background: var(--border);
        flex-shrink: 0;
      `}),G(`div`,{role:`group`,"aria-label":`View mode`,css:`
        display: flex;
        align-items: center;
        gap: calc(4px + var(--shadow-clearance, 0px));
        flex-shrink: 0;
      `},G(wf,{label:`grid view`,selected:()=>u7()===`grid`,onClick:()=>bT(`grid`),size:`icon`},G(eM,null)),G(wf,{label:`list view`,selected:()=>u7()===`list`,onClick:()=>bT(`list`),size:`icon`},G(tM,null)),G(wf,{label:`table view`,selected:()=>u7()===`table`,onClick:()=>bT(`table`),size:`icon`},G(nM,null))),G(`div`,{css:`
        width: 1px;
        height: 24px;
        background: var(--border);
        flex-shrink: 0;
      `}),G(`div`,{"data-selection":()=>vw()>0,css:`
        flex-wrap: wrap;
        max-width: 100%;
        display: flex;
        align-items: center;
        gap: calc(8px + var(--shadow-clearance, 0px));
        flex-shrink: 0;
      `},()=>{let e=vw();return e===0?null:G(`span`,{css:`
              font-size: 13px;
              color: var(--text-primary);
              font-weight: 500;
              white-space: nowrap;
              background: var(--accent-soft);
              border: var(--border-width) var(--control-border-style)
                var(--card-border);
              border-radius: var(--radius-round);
              padding: 4px 9px;
            `},e,` selected`)},G(Cf,{appearance:`quiet`,label:`Select all`,onClick:()=>Sw(),bracket:!0}),G(`span`,{"style:display":()=>vw()>0?`contents`:`none`},G(Cf,{appearance:`quiet`,label:`Clear selection`,onClick:()=>Cw(),bracket:!0}))),G(`div`,{css:`flex: 1;`}),G(`div`,{css:`
        display: flex;
        align-items: center;
        gap: calc(8px + var(--shadow-clearance, 0px));
        flex-shrink: 0;
      `},G(`div`,{css:`position: relative; display: flex; align-items: center;`},G(`span`,{css:`
            position: absolute;
            left: 10px;
            display: inline-flex;
            font-size: 16px;
            color: var(--text-muted);
            pointer-events: none;
          `},G(oM,null)),G(`input`,{type:`search`,placeholder:`Search images...`,"aria-label":`Search images`,"model:value":dy,css:`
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
          `}))),G(`div`,{css:`
        width: 1px;
        height: 24px;
        background: var(--border);
        flex-shrink: 0;
      `}),G(`div`,{css:`display: flex; align-items: center; gap: calc(4px + var(--shadow-clearance, 0px)); flex-shrink: 0;`},G(K,{label:()=>{let e=gy();return e>0?`Filters, ${e} active`:`Filters`},title:`Filters`,expanded:sx,onClick:()=>ux(),css:`position: relative;`},G(sM,null),G(`span`,{"aria-hidden":`true`,"data-visible":()=>gy()>0,css:`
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
          `},gy)),G(K,{label:`Settings`,expanded:cx,onClick:()=>dx()},G(cM,null)),G(CI,null),G(SI,null))),TI=()=>G(`div`,{style:{display:`none`},ref:()=>pE()}),EI=()=>G(wj,null,G(mN,null),G(mI,null),G(TI,null),G(wI,null),G(CF,null),G(pI,null),G(xI,null),G(pN,null),G(eI,null));m(async()=>{Y()===null&&iC()===null&&(await z(aC())||Y()!==null||iC()!==null||sC({tree:tf(`tier-b`,`png-formats`)}))},`loadDevDefaultFolderIfNoSaved`);var{unmount:eL}=rl(document.getElementById(`app`),G(EI,null));