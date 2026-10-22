/* eslint-disable */
this.BX = this.BX || {};
this.BX.Disk = this.BX.Disk || {};
(function (exports, main_core, main_core_events, pull_client, ui_a11y, disk_documentHeader) {
	'use strict';

	var helper_umd$1 = {exports: {}};

	var helper_umd = helper_umd$1.exports;

	var hasRequiredHelper_umd;

	function requireHelper_umd () {
		if (hasRequiredHelper_umd) return helper_umd$1.exports;
		hasRequiredHelper_umd = 1;
		(function (module, exports) {
			(function(_,j){j(exports);})(helper_umd,function(_){class j{constructor(){this.listeners=new Map;}on(e,t){let r=this.listeners.get(e);return r||(r=new Set,this.listeners.set(e,r)),r.add(t),()=>{var s;(s=this.listeners.get(e))==null||s.delete(t);}}emit(e,...t){const r=this.listeners.get(e);if(r)for(const s of [...r])try{s(...t);}catch{}}clear(){this.listeners.clear();}}const k={fetchTimeoutMs:1e4,fetchRetries:3,refreshFileTimeoutMs:15e3,recreateTimeoutMs:3e4,createReadyTimeoutMs:6e4,firstLoadRetries:2,firstLoadBudgetMs:9e4};class d extends Error{constructor(e,t,r){super(t??e,r!==void 0?{cause:r}:void 0),this.name="VibeOfficeError",this.code=e,Object.setPrototypeOf(this,d.prototype);}}function C(i,e){const t=new d("refresh-fetch-failed",i);return t.retryable=e,t}class I extends d{constructor(e,t){super("session-dead",e,t),this.name="SessionDeadError",Object.setPrototypeOf(this,I.prototype);}}function K(i){var t;if(!i||typeof i!="object")throw new d("invalid-open-config","openConfig is not an object");const e=i.urls;if(!e||!e.api_js||!e.events||!e.refresh)throw new d("invalid-open-config","openConfig.urls incomplete");if(!i.vo_sess)throw new d("invalid-open-config","openConfig.vo_sess missing");if(!i.session_id||!i.doc_id||!i.editor_key)throw new d("invalid-open-config","openConfig identity fields missing");if(!i.config||typeof i.config!="object")throw new d("invalid-open-config","openConfig.config missing");if(((t=i.config.document)==null?void 0:t.key)!==i.editor_key)throw new d("invalid-open-config","config.document.key != editor_key");return {docId:i.doc_id,sessionId:i.session_id,editorKey:i.editor_key,rev:i.rev,voSess:i.vo_sess,apiJsUrl:e.api_js,eventsUrl:e.events,refreshUrl:e.refresh,config:i.config}}function J(i,e,t){const r={...i,vo_sess:e},s=K(r);return t?s.refreshUrl=t:s.refreshUrl=r.urls.refresh,s}function N(i){return i.replace(/\/s\/[^/]+\//,"/s/***/")}function D(i){try{return new URL(i,typeof location<"u"?location.href:void 0)}catch{return}}function $(i,e){if(e.docId!==i.docId||e.sessionId!==i.sessionId)throw new d("invalid-open-config","refresh config belongs to another document or session")}function B(i,e){const t=D(i),r=D(e),s=typeof location<"u"?location.origin:"",n=t!==void 0&&r!==void 0&&(r.protocol==="https:"||r.protocol==="http:"&&(t.protocol==="http:"||r.origin===s));if(t===void 0||r===void 0||!n||r.origin!==t.origin)throw new d("api-js-load-failed",`refused api.js url ${N(e)}`)}function q(i){const e=new URLSearchParams(i.search);return e.sort(),e.toString()}function L(i,e){if(i===e)return  true;const t=D(i),r=D(e);return t===void 0||r===void 0?false:t.origin===r.origin&&t.pathname===r.pathname&&q(t)===q(r)}function V(i,e){const t=i.includes("?");return /[?&]vo_sess=/.test(i)?i:`${i}${t?"&":"?"}vo_sess=${encodeURIComponent(e)}`}function X(i,e){return new Promise((t,r)=>{const s=()=>{clearTimeout(n),e==null||e.removeEventListener("abort",s),r(C("refresh_url request cancelled",false));},n=setTimeout(()=>{e==null||e.removeEventListener("abort",s),t();},i);e==null||e.addEventListener("abort",s,{once:true}),e!=null&&e.aborted&&s();})}const Z=3e4;function O(i){return i===void 0?Number.POSITIVE_INFINITY:i-performance.now()}function F(i,e){if(i.aborted||performance.now()>=e)throw C("refresh_url request cancelled or timed out",true)}function H(i){var t,r;const e=(r=(t=i.headers)==null?void 0:t.get)==null?void 0:r.call(t,"Retry-After");if(!(e==null||!/^\d+$/.test(e.trim())))return Math.min(Number.parseInt(e,10)*1e3,Z)}async function Q(i,e,t){var c,h,l,y,f;const r=V(i,e);let s,n,o=false;for(let m=0;m<=t.retries;m++){if((c=t.signal)!=null&&c.aborted)throw C("refresh_url request cancelled",false);if(O(t.deadlineAt)<=0){o=true;break}if(m>0){const u=1e3*2**(m-1)+Math.floor(Math.random()*500),a=Math.max(n??0,u);if(n=void 0,a>=O(t.deadlineAt)){o=true;break}await X(a,t.signal);}if(O(t.deadlineAt)<=0){o=true;break}const w=new AbortController,p=Math.min(performance.now()+t.timeoutMs,t.deadlineAt??1/0);let S;const v=new Promise((u,a)=>{S=a;});v.catch(()=>{});const g=()=>{S(C("refresh_url request cancelled or timed out",true)),w.abort();};(h=t.signal)==null||h.addEventListener("abort",g,{once:true}),(l=t.signal)!=null&&l.aborted&&g();const E=setTimeout(g,Math.max(0,p-performance.now()));try{F(w.signal,p);const u=await Promise.race([fetch(r,{method:"GET",signal:w.signal,credentials:"omit",headers:{accept:"application/json"}}),v]);if(F(w.signal,p),u.status===401||u.status===403)throw new I(`refresh_url returned ${u.status}`);if(u.status===409){const T=H(u);if(T===void 0)throw C(`refresh_url returned ${u.status}`,!1);s=C(`refresh_url returned ${u.status}`,!0),n=T;continue}if(u.status>=500){s=C(`refresh_url returned ${u.status}`,!0),n=H(u);continue}if(!u.ok)throw C(`refresh_url returned ${u.status}`,!1);const a=await Promise.race([u.json(),v]);return F(w.signal,p),a}catch(u){if((y=t.signal)!=null&&y.aborted)throw C("refresh_url request cancelled",false);if(u instanceof I||u instanceof d&&u.code==="refresh-fetch-failed"&&u.retryable===false)throw u;s=u;}finally{clearTimeout(E),(f=t.signal)==null||f.removeEventListener("abort",g);}}throw new d("refresh-fetch-failed",o?"refresh_url retry budget exhausted":"refresh_url exhausted retries",s)}const P="vibeoffice-ds-api-js",x=6e4;function M(){return window}function b(i,e){return new d("api-js-load-failed",i,e)}class ee{constructor(e,t){this.url=e,this.script=t,this.pending=true,this.consumers=0,this.isCurrent=()=>M().__vibeofficeApiJsResource===this,this.onLoad=()=>{!this.pending||!this.isCurrent()||(window.DocsAPI?this.accept(window.DocsAPI):this.fail(b("api.js loaded but window.DocsAPI is undefined")));},this.onError=r=>{this.fail(b(`failed to load ${N(this.url)}`,r));},this.promise=new Promise((r,s)=>{this.resolve=r,this.reject=s;}),this.promise.catch(()=>{});}start(e,t){if(e){this.accept(e);return}this.script.addEventListener("load",this.onLoad),this.script.addEventListener("error",this.onError),this.timer=setTimeout(()=>{this.fail(b("api.js load timed out"));},Math.max(0,t-performance.now()));}wait(e){return this.consumers++,new Promise((t,r)=>{var l,y;let s=false,n;const o=(f,m)=>{var R;s||(s=true,clearTimeout(n),(R=e.signal)==null||R.removeEventListener("abort",c),this.consumers--,m?t(m):r(f),this.pending&&this.consumers===0&&this.fail(b("api.js load has no active consumers")));},c=()=>{var f;return o(b("api.js wait cancelled",(f=e.signal)==null?void 0:f.reason))},h=()=>e.deadlineAt!==void 0&&performance.now()>=e.deadlineAt;this.promise.then(f=>{var m;(m=e.signal)!=null&&m.aborted?c():h()?o(b("api.js wait timed out")):f.isCurrent()?o(void 0,f):o(b("api.js generation was replaced"));},f=>o(f)),(l=e.signal)==null||l.addEventListener("abort",c,{once:true}),(y=e.signal)!=null&&y.aborted?c():h()?o(b("api.js wait timed out")):e.deadlineAt!==void 0&&(n=setTimeout(()=>o(b("api.js wait timed out")),e.deadlineAt-performance.now()));})}retire(){var e;this.cleanup(),this.pending&&(this.pending=false,this.reject(b("api.js generation was reset"))),this.isCurrent()&&delete M().__vibeofficeApiJsResource,(e=this.script)==null||e.remove();}cleanup(){var e,t;clearTimeout(this.timer),(e=this.script)==null||e.removeEventListener("load",this.onLoad),(t=this.script)==null||t.removeEventListener("error",this.onError);}accept(e){!this.pending||!this.isCurrent()||(this.pending=false,this.cleanup(),this.accepted={api:e,isCurrent:()=>{var t;return this.isCurrent()&&((t=this.accepted)==null?void 0:t.api)===e}},this.resolve(this.accepted));}fail(e){!this.pending||!this.isCurrent()||(this.pending=false,this.reject(e),Y()?this.retire():this.cleanup());}}function te(i,e={}){var h;if(typeof window>"u"||typeof document>"u")return Promise.reject(b("no DOM environment"));if((h=e.signal)!=null&&h.aborted)return Promise.reject(b("api.js wait cancelled",e.signal.reason));if(e.deadlineAt!==void 0&&performance.now()>=e.deadlineAt)return Promise.reject(b("api.js wait timed out"));const t=M().__vibeofficeApiJsResource;if(t)return L(t.url,i)?t.wait(e):Promise.reject(b("api.js generation must be reset before changing its URL"));const r=document.getElementById(P);if(r&&!L(r.src,i))return Promise.reject(b("existing api.js script has a different URL"));const s=window.DocsAPI,n=r??(s?null:document.createElement("script"));n&&!r&&(n.id=P,n.type="text/javascript",n.async=true,n.src=i);const o=new ee(i,n);M().__vibeofficeApiJsResource=o,o.start(s,Math.max(performance.now()+x,e.deadlineAt??0));const c=o.wait(e);if(n&&!r)try{document.head.appendChild(n);}catch(l){return U(),c.catch(()=>{}),Promise.reject(b("failed to append api.js script",l))}return c}function U(){var e;if(typeof window>"u")return  true;if(!Y())return  false;const i=M().__vibeofficeApiJsResource;return i?i.retire():typeof document<"u"&&((e=document.getElementById(P))==null||e.remove()),true}function Y(){const i=Object.getOwnPropertyDescriptor(window,"DocsAPI");if(i&&!i.configurable)return  false;try{delete window.DocsAPI;}catch{return  false}return window.DocsAPI===void 0}const re=new Set(["onAppReady","onDocumentReady","onError","onRequestRefreshFile"]);class ie{constructor(e,t,r){this.element=e,this.documentServerEvents=t,this.hooks=r,this.instanceRef=null,this.lifetime=null,this.waiter=null,this.closed=false,typeof this.documentServerEvents.onOutdatedVersion=="function"&&console.warn("[vibeoffice] onOutdatedVersion is deprecated and not supported; recovery is driven via onRequestRefreshFile. Handler ignored.");}get instance(){return this.instanceRef}async create(e,t,r={}){var h,l,y;if(this.closed||(h=r.signal)!=null&&h.aborted)throw new d("editor-create-failed","editor creation cancelled");this.releaseInstance(true);const s=Math.min(r.deadlineAt??1/0,((l=this.waiter)==null?void 0:l.deadlineAt)??1/0),n={active:true,creating:true,deadlineAt:Number.isFinite(s)?s:void 0,controller:new AbortController,detach:()=>{var f;return (f=r.signal)==null?void 0:f.removeEventListener("abort",o)}},o=()=>{this.lifetime===n&&this.destroyInstance();};this.lifetime=n,this.waiter&&(this.waiter.lifetime=n),(y=r.signal)==null||y.addEventListener("abort",o,{once:true});let c;try{const f=await te(t,{signal:n.controller.signal,deadlineAt:n.deadlineAt});this.assertCreating(n,f,s);const m=this.buildConfig(e,n);this.assertCreating(n,f,s),c=new f.api.DocEditor(this.element,m),this.assertCreating(n,f,s),this.instanceRef=c,n.creating=!1;}catch(f){throw this.lifetime===n&&this.destroyInstance(),c&&this.destroyNativeInstance(c),f instanceof d?f:new d("editor-create-failed","new DocsAPI.DocEditor threw",f)}}recreate(e,t,r={}){return this.create(e,t,r)}refreshFile(e){var t;if(!this.instanceRef||!((t=this.lifetime)!=null&&t.active)||this.closed)throw new d("recovery-failed","no live instance for refreshFile");this.instanceRef.refreshFile(e);}waitForStep(e,t={}){this.cancelStep();const r=Math.min(performance.now()+e,t.deadlineAt??1/0),s=new Promise((n,o)=>{var R,w;let c=false,h;const l=p=>{var S;return c?false:(c=true,clearTimeout(h),(S=t.signal)==null||S.removeEventListener("abort",f),this.waiter===m&&(this.waiter=null),p?(m.lifetime&&this.lifetime===m.lifetime&&this.destroyInstance(),o(p),false):(n(),true))},y=()=>{l(new d("recovery-failed","step timed out"));},f=()=>{var p;l(new d("recovery-failed","step cancelled",(p=t.signal)==null?void 0:p.reason));},m={lifetime:this.lifetime,deadlineAt:r,onReady:()=>performance.now()>=r?(y(),false):l(),onError:p=>l(new d("recovery-failed","onError during step",p)),cancel:f};this.waiter=m,(R=t.signal)==null||R.addEventListener("abort",f,{once:true}),this.closed||(w=t.signal)!=null&&w.aborted?f():performance.now()>=r?y():h=setTimeout(y,r-performance.now());});return s.catch(()=>{}),s}cancelStep(){var e,t;(e=this.waiter)==null||e.cancel(),(t=this.lifetime)!=null&&t.creating&&this.destroyInstance();}destroyInstance(){this.releaseInstance(false);}destroy(){this.closed=true,this.destroyInstance();}releaseInstance(e){const t=this.lifetime;this.lifetime=null,t&&(t.active=false,t.detach(),t.controller.abort()),e||this.cancelStep();const r=this.instanceRef;this.instanceRef=null,r&&this.destroyNativeInstance(r);}destroyNativeInstance(e){try{e.destroyEditor();}catch{}}assertCreating(e,t,r){if(!this.isCurrent(e)||!t.isCurrent())throw new d("editor-create-failed","editor creation cancelled");if(performance.now()>=r)throw new d("editor-create-failed","editor creation timed out")}isCurrent(e){return !this.closed&&e.active&&this.lifetime===e}acceptEvent(e){return this.isCurrent(e)?e.deadlineAt!==void 0&&performance.now()>=e.deadlineAt?(this.destroyInstance(),false):true:false}buildConfig(e,t){const r={},s=this.documentServerEvents;for(const[n,o]of Object.entries(s))n==="onOutdatedVersion"||re.has(n)||(r[n]=c=>{this.acceptEvent(t)&&o(c);});return r.onAppReady=n=>{var o;this.acceptEvent(t)&&((o=s.onAppReady)==null||o.call(s,n));},r.onDocumentReady=n=>{var c;if(!this.acceptEvent(t))return;const o=this.waiter;if(o&&o.lifetime===t){if(!o.onReady())return}else this.hooks.onIdleDocumentReady();t.deadlineAt=void 0,t.detach(),(c=s.onDocumentReady)==null||c.call(s,n);},r.onError=n=>{var c;if(!this.acceptEvent(t))return;const o=this.waiter;o&&o.lifetime===t?o.onError(n.data):this.hooks.onIdleError(n.data),(c=s.onError)==null||c.call(s,n);},r.onRequestRefreshFile=n=>{var o;this.acceptEvent(t)&&(this.hooks.onRequestRefreshFile(),this.isCurrent(t)&&((o=s.onRequestRefreshFile)==null||o.call(s,n)));},{...e,events:r}}}const se=new Set(["api-js-load-failed","editor-create-failed","recovery-failed"]);function ne(i){return !(i instanceof I)&&i instanceof d&&se.has(i.code)}const z={"hello-mismatch":0,"session-refresh":1,"session-closed":2};class oe{constructor(){this.reject=null,this.deferred=null;}arm(e){let t;const r=new Promise((c,h)=>{t=h;});let s=false;const n=c=>{s=true,t(c);};this.reject=n;const o=this.deferred;return o!==null&&(this.deferred=null,o.editorKey===e&&this.fire(o.reason)),{interrupted:r,get signalled(){return s},disarm:()=>{this.reject===n&&(this.reject=null);}}}signal(e,t,r,s){if(this.reject===null){const n=this.deferred;if(n!==null&&n.editorKey===r&&z[n.kind]>z[e])return;this.deferred={kind:e,reason:t,editorKey:r,replay:s};return}this.fire(t);}replayPending(){const e=this.deferred;e!==null&&(this.deferred=null,e.replay());}fire(e){const t=this.reject;t!==null&&(this.reject=null,t(new d("editor-create-failed",`first load interrupted by ${e}`)));}}function G(i){if(!(i instanceof d))return "unknown-error";switch(i.code){case "api-js-load-failed":case "editor-create-failed":case "invalid-open-config":case "refresh-fetch-failed":case "session-dead":case "sse-degraded":case "recovery-failed":case "ds-error":return i.code;default:return "unknown-error"}}function A(i,e){if(e!=null&&e.aborted)throw new d("editor-create-failed","first load cancelled",e.reason);if(performance.now()>=i)throw new d("recovery-failed","first load attempt timed out")}async function ae(i,e,t,r,s,n,o){var w,p,S;const c={signal:n.signal,deadlineAt:r},h=s.interrupt.arm(e.editorKey);h.interrupted.catch(()=>{});let l;const y=new Promise((v,g)=>{l=g;});y.catch(()=>{});const f=()=>l(new d("editor-create-failed","first load cancelled",n.signal.reason)),m=()=>{var v;return n.abort((v=s.signal)==null?void 0:v.reason)};n.signal.addEventListener("abort",f,{once:true}),(w=s.signal)==null||w.addEventListener("abort",m,{once:true}),(p=s.signal)!=null&&p.aborted&&m();const R=setTimeout(()=>l(new d("recovery-failed","first load attempt timed out")),Math.max(0,r-performance.now()));try{A(r,n.signal);const v=i.waitForStep(r-performance.now(),c).then(()=>{o.ready=!0;});v.catch(()=>{});const g=(async()=>{h.signalled&&await h.interrupted,A(r,n.signal),t===0?await i.create(e.config,e.apiJsUrl,c):await i.recreate(e.config,e.apiJsUrl,c),A(r,n.signal),o.stage="ready",await v,A(r,n.signal);})();await Promise.race([g,h.interrupted,y]),h.signalled&&await h.interrupted,A(r,n.signal);}catch(v){throw n.abort(),i.destroyInstance(),v}finally{clearTimeout(R),n.signal.removeEventListener("abort",f),(S=s.signal)==null||S.removeEventListener("abort",m),h.disarm();}}async function ce(i,e,t,r){var S;let s=e,n;const o=performance.now(),c=o+t.createReadyTimeoutMs;let h,l=c,y=0,f,m,R="not-attempted";const w={stage:"api-create",ready:false},p=v=>{var g;return (g=r.signal)!=null&&g.aborted?"cancelled":performance.now()>=l?"timeout":G(v)};try{for(;;y++){l=y===0?c:Math.min(performance.now()+t.createReadyTimeoutMs,h),w.stage="api-create";const v=new AbortController;try{return A(l,r.signal),r.setState("creating"),await ae(i,s,y,l,r,v,w),A(l,r.signal),s}catch(g){if(v.abort(),i.destroyInstance(),h===void 0&&(n=g,f=p(g),h=performance.now()+t.firstLoadBudgetMs),(S=r.signal)!=null&&S.aborted||!ne(g))throw g;if(y>=t.firstLoadRetries||performance.now()>=h)throw m=p(g),n;console.warn("[vibeoffice] first load failed, refreshing config",y+1,G(g)),r.setState("refreshing"),w.stage="refresh",l=h;let E;try{A(l,r.signal);const u=await Q(s.refreshUrl,s.voSess,{timeoutMs:t.fetchTimeoutMs,retries:t.fetchRetries,deadlineAt:l,signal:r.signal});R="success",A(l,r.signal),w.stage="validate-config",E=J(u,s.voSess),A(l,r.signal);}catch(u){throw m=p(u),(R!=="success"||w.stage==="refresh")&&(R=u instanceof I?"session-dead":m==="cancelled"?"cancelled":m==="timeout"?"timeout":"failed"),u instanceof I?u:n}if($(e,E),B(e.apiJsUrl,E.apiJsUrl),A(l,r.signal),w.stage="apply-config",!L(s.apiJsUrl,E.apiJsUrl)&&!U())throw new d("api-js-load-failed","cannot replace existing DocsAPI");A(l,r.signal),s=E,r.setModel(s);}}}catch(v){const g=Object.freeze({initialFailure:f??p(v),refreshOutcome:R,finalReason:m??p(v),stage:w.stage,attempt:y+1,elapsedMs:Math.max(0,performance.now()-o),remainingMs:Math.max(0,l-performance.now()),ready:w.ready}),E=v instanceof I?new I(`first load failed: ${g.finalReason}`):new d(v instanceof d?v.code:"editor-create-failed",`first load failed: ${g.finalReason}`);throw E.diagnostic=g,E}}function de(i){const e={...i};return delete e.events,delete e.documentType,delete e.type,e}class le{constructor(e,t,r,s){this.host=e,this.cb=t,this.timeouts=r,this.pinned=s,this.inFlight=false,this.dirty=null,this.lifetime=new AbortController;}destroy(){this.dirty=null,this.lifetime.abort();}stopped(){return this.lifetime.signal.aborted||this.cb.getState()==="closed"}recover(e){if(!this.stopped()){if(this.inFlight){const t=this.dirty!==null&&this.dirty.expectedEditorKey===void 0;this.dirty=t?{...e,expectedEditorKey:void 0}:e;return}this.run(e);}}async run(e){this.inFlight=true;try{await this.cycle(e);}finally{this.inFlight=false;const t=this.dirty;this.dirty=null,t&&!this.stopped()&&(t.expectedEditorKey===void 0||t.expectedEditorKey!==this.cb.getModel().editorKey)&&this.run(t);}}async cycle(e){const t=this.cb.getModel();if(this.cb.setState("refreshing"),this.stopped())return;let r;try{const o=await Q(e.refreshUrlOverride??t.refreshUrl,t.voSess,{timeoutMs:this.timeouts.fetchTimeoutMs,retries:this.timeouts.fetchRetries,signal:this.lifetime.signal});if(this.stopped())return;r=J(o,t.voSess,e.refreshUrlOverride),$(this.pinned,r),B(this.pinned.apiJsUrl,r.apiJsUrl);}catch(o){if(this.stopped())return;if(o instanceof I){this.cb.setState("closed"),this.cb.emitSessionClosed("expired");return}if(this.cb.setState("error"),this.stopped())return;const c=o instanceof d?o:new d("recovery-failed","fetch failed",o);if(this.cb.emitError(c),this.stopped())return;this.cb.emitFailover({recovered:false,method:null,trigger:e.trigger,reason:e.reason,editorKey:t.editorKey});return}if(r.editorKey===t.editorKey){this.cb.setState("ready");return}try{const o=this.host.waitForStep(this.timeouts.refreshFileTimeoutMs,{signal:this.lifetime.signal});o.catch(()=>{});try{this.host.refreshFile(de(r.config));}catch(c){throw this.host.cancelStep(),await o.catch(()=>{}),c}await o,this.succeed(r,"refreshFile",e);return}catch{}if(this.stopped()||(this.cb.setState("recreating"),this.stopped()))return;const s={signal:this.lifetime.signal},n=this.host.waitForStep(this.timeouts.recreateTimeoutMs,s);n.catch(()=>{});try{if(!L(t.apiJsUrl,r.apiJsUrl)&&!U())throw new d("api-js-load-failed","cannot replace loaded DocsAPI");if(await this.host.recreate(r.config,r.apiJsUrl,s),this.stopped())return;await n,this.succeed(r,"recreate",e);return}catch(o){if(this.host.cancelStep(),await n.catch(()=>{}),this.stopped()||(this.cb.setState("error"),this.stopped())||(this.cb.emitError(o instanceof d?o:new d("recovery-failed","recreate failed",o)),this.stopped()))return;this.cb.emitFailover({recovered:false,method:null,trigger:e.trigger,reason:e.reason,editorKey:r.editorKey});}}succeed(e,t,r){this.stopped()||(this.cb.setModel(e),this.cb.setState("ready"),!this.stopped()&&(this.cb.emitDocumentReady(),!this.stopped()&&this.cb.emitFailover({recovered:true,method:t,trigger:r.trigger,reason:r.reason,editorKey:e.editorKey})));}}const fe=256,he=3e4,ue=5,me=1e3,pe=i=>new EventSource(i);class we{constructor(e,t,r,s=pe){this.cb=r,this.factory=s,this.es=null,this.closedByUs=false,this.reconnectAttempt=0,this.consecutiveInstantCloses=0,this.degradedEmitted=false,this.lastOpenAt=0,this.reconnectTimer=null,this.seenIds=new Set,this.seenQueue=[],this.url=V(e,t);}get closed(){return this.closedByUs}start(){this.closedByUs=false,this.connect();}close(){this.closedByUs=true,this.reconnectTimer!==null&&(clearTimeout(this.reconnectTimer),this.reconnectTimer=null),this.es&&(this.es.close(),this.es=null);}connect(){let e;try{e=this.factory(this.url);}catch{this.es=null,this.markInstantClose(),this.scheduleReconnect();return}this.es=e,this.lastOpenAt=0,e.addEventListener("open",()=>{this.lastOpenAt=Date.now(),this.reconnectAttempt=0;}),e.addEventListener("hello",t=>{const r=this.parseDeduped(t);r!==void 0&&this.cb.onHello(r);}),e.addEventListener("session-refresh",t=>{const r=t.lastEventId??"",s=this.parseDeduped(t);s!==void 0&&this.cb.onSessionRefresh(s,r);}),e.addEventListener("session-closed",t=>{const r=this.parseDeduped(t);r!==void 0&&(this.closedByUs=true,this.cb.onSessionClosed(r),this.es&&(this.es.close(),this.es=null));}),e.addEventListener("error",()=>{this.onError();});}parseDeduped(e){const t=e,r=t.lastEventId;if(r){if(this.seenIds.has(r))return;this.remember(r);}try{return JSON.parse(t.data)}catch{return}}remember(e){if(this.seenIds.add(e),this.seenQueue.push(e),this.seenQueue.length>fe){const t=this.seenQueue.shift();t!==void 0&&this.seenIds.delete(t);}}onError(){if(this.closedByUs)return;const e=this.es;if(!e||e.readyState!==EventSource.CLOSED)return;const t=this.lastOpenAt>0?Date.now()-this.lastOpenAt:0;this.lastOpenAt===0||t<me?this.markInstantClose():(this.consecutiveInstantCloses=0,this.degradedEmitted=false),e.close(),this.es=null,this.scheduleReconnect();}markInstantClose(){this.consecutiveInstantCloses++,this.consecutiveInstantCloses>=ue&&!this.degradedEmitted&&(this.degradedEmitted=true,this.cb.onDegraded());}scheduleReconnect(){if(this.closedByUs)return;const e=Math.min(1e3*2**this.reconnectAttempt,he);this.reconnectAttempt++,this.reconnectTimer=setTimeout(()=>{this.reconnectTimer=null,this.closedByUs||this.connect();},e);}}const W=Symbol("vibeoffice.eventSourceFactory");function ve(i){return i[W]}function ge(i){return i==="closed"?"expired":i}async function ye(i){const e=K(i.openConfig),t={...k,...i.timeouts??{}};let r=e,s="loading",n=false;const o=new oe,c=new j,h=()=>s,l=a=>{if(a===s)return;const T=s;s=a,c.emit("stateChange",a,T);};let y=false,f=null;const m=a=>{y||(f=a),c.emit("sessionClosed",a);},R={onRequestRefreshFile:()=>{p.recover({trigger:"ds-request"});},onIdleError:a=>{c.emit("error",new d("ds-error","api.js onError",a));},onIdleDocumentReady:()=>{c.emit("documentReady");}},w=new ie(i.element,i.documentServerEvents??{},R),p=new le(w,{getModel:()=>r,setModel:a=>{r=a;},setState:a=>l(a),getState:h,emitFailover:a=>c.emit("failover",a),emitDocumentReady:()=>c.emit("documentReady"),emitError:a=>c.emit("error",a),emitSessionClosed:a=>{E.close(),m(a);}},t,e),S=a=>{p.recover({trigger:"hello-mismatch",expectedEditorKey:a.editor_key});},v=a=>{p.recover({trigger:"session-refresh",reason:a.reason,refreshUrlOverride:a.refresh_url,expectedEditorKey:a.reason==="reopen"?void 0:a.editor_key});},g=a=>{l("closed"),m(ge(a.reason));},E=new we(e.eventsUrl,e.voSess,{onHello:a=>{if(s!=="closed"&&a.editor_key!==r.editorKey){if(!n){o.signal("hello-mismatch",`hello editor_key="${a.editor_key}"`,r.editorKey,()=>S(a));return}S(a);}},onSessionRefresh:a=>{if(s!=="closed"){if(!n){o.signal("session-refresh",`session-refresh reason=${a.reason}`,r.editorKey,()=>v(a));return}v(a);}},onSessionClosed:a=>{if(s!=="closed"){if(!n){o.signal("session-closed",`session-closed reason=${a.reason}`,r.editorKey,()=>g(a));return}g(a);}},onDegraded:()=>{s!=="closed"&&c.emit("error",new d("sse-degraded","SSE channel degraded"));}},ve(i));E.start();try{r=await ce(w,r,t,{setState:l,setModel:a=>{r=a;},interrupt:o});}catch(a){throw E.close(),p.destroy(),w.destroy(),l("error"),a instanceof d?a:new d("editor-create-failed","failed to create editor",a)}n=true,l("ready"),o.replayPending(),E.closed&&h()!=="closed"&&E.start();const u={get state(){return s},get editorKey(){return r.editorKey},get instance(){return w.instance},on(a,T){const Ee=c.on(a,T);if(a==="sessionClosed"&&f!==null)try{T(f);}catch{}return Ee},destroy(){E.close(),p.destroy(),w.destroy(),l("closed"),c.clear(),f=null;}};return y=true,u}_.DEFAULT_TIMEOUTS=k,_.EVENT_SOURCE_FACTORY=W,_.VibeOfficeError=d,_.createEditor=ye,Object.defineProperty(_,Symbol.toStringTag,{value:"Module"});});
			
		} (helper_umd$1, helper_umd$1.exports));
		return helper_umd$1.exports;
	}

	var helper_umdExports = requireHelper_umd();

	const SECONDS_TO_MARK_AS_STILL_WORKING = 60;

	/** The component serving the actions of this shell. */
	const COMPONENT_NAME = 'bitrix:disk.file.editor-vibeoffice';

	// The engine endpoint of ajax actions and the action ending an edit session, shared with the
	// OnlyOffice shell (@see BX.Disk.endEditSession in c_disk.js). Only the beacon of the unload path
	// addresses the action directly: `ajax.runAction` returns a promise nobody is left to await, and
	// the browser cancels its request together with the page.
	const AJAX_ENDPOINT = '/bitrix/services/main/ajax.php';
	const END_SESSION_ACTION = 'disk.api.onlyoffice.endSession';
	const ACCESS_CONTROL_TYPES = Object.freeze(['with-change-rights', 'with-sharing', 'without-edit', 'blocked-by-feature']);

	// The shape of a path of this very portal: one leading slash, no host of its own and no backslash
	// (@see isSamePortalPath).
	const PORTAL_PATH_SHAPE = /^\/(?!\/)[^\\]*$/;

	// The helper facade events the wrapper reacts to (HelperEvents, types.ts:178-186). Recovery
	// itself is fully owned by the helper, as is the loading UI; the wrapper subscribes only to what
	// it turns into Disk-side UI, so `stateChange` and `documentReady` are not among them.
	const HELPER_EVENTS = ['failover', 'sessionClosed', 'error'];

	// Session-close reasons the helper relays from the SSE channel (SseSessionClosed,
	// types.ts:116-119).
	const SESSION_CLOSED_SAVED = 'saved';
	const SESSION_CLOSED_REVOKED = 'revoked';
	const SESSION_CLOSED_EXPIRED = 'expired';

	// A session-close reaction that has to navigate the page (expired → reload, revoked/saved on a
	// standalone page → downgrade to view) is deferred by this long so the accompanying message is
	// actually painted before the navigation happens — an immediate `document.location` change would
	// swap the page before the toast is seen (parity with the OnlyOffice force-reload UX).
	const SESSION_CLOSE_NAVIGATION_DELAY_MS = 3000;

	// `document.saved` is delivered asynchronously after the editor reports `sessionClosed('saved')`.
	// Poll the host-side content version before opening the view, with a bounded fallback for a save
	// that does not produce a new version or a temporarily unavailable AJAX endpoint.
	const SAVED_CONFIRMATION_INITIAL_POLL_INTERVAL_MS = 1000;
	const SAVED_CONFIRMATION_MAX_POLL_INTERVAL_MS = 5000;
	const SAVED_CONFIRMATION_POLL_BACKOFF_FACTOR = 1.5;
	const SAVED_CONFIRMATION_POLL_JITTER_RATIO = 0.2;
	const SAVED_CONFIRMATION_TIMEOUT_MS = 30000;

	// The helper emits error(...) and failover({recovered:false}) synchronously for one recovery
	// failure; a failover within this window of the last surfaced error is that same event and its
	// toast is suppressed (see handleFailover).
	const FAILOVER_ERROR_DEDUP_WINDOW_MS = 1000;

	// VibeOfficeError.code → user-facing reaction (helper types.ts:199-207). Every code maps to a
	// localized message so the editor never fails silently. `terminal: true` means the editor is no
	// longer usable → a blocking messagebox; `terminal: false` is a transient degradation → a toast.
	// `sse-degraded` is the only non-terminal code here: the live channel is degraded but editing can
	// continue, so the actual terminal point stays on `sessionClosed`/a terminal `error`.
	// Exported for the test that keeps every code covered by a phrase of the extension; the entry
	// point does not re-export it, so the public surface stays `BX.Disk.Editor.Vibeoffice`.
	const ERROR_REACTIONS = {
		'api-js-load-failed': {
			messageId: 'DISK_EDITOR_VIBEOFFICE_ERR_API_JS_LOAD_FAILED',
			terminal: true
		},
		'editor-create-failed': {
			messageId: 'DISK_EDITOR_VIBEOFFICE_ERR_EDITOR_CREATE_FAILED',
			terminal: true
		},
		'invalid-open-config': {
			messageId: 'DISK_EDITOR_VIBEOFFICE_ERR_INVALID_OPEN_CONFIG',
			terminal: true
		},
		'refresh-fetch-failed': {
			messageId: 'DISK_EDITOR_VIBEOFFICE_ERR_REFRESH_FETCH_FAILED',
			terminal: false
		},
		'session-dead': {
			messageId: 'DISK_EDITOR_VIBEOFFICE_ERR_SESSION_DEAD',
			terminal: true
		},
		'sse-degraded': {
			messageId: 'DISK_EDITOR_VIBEOFFICE_ERR_SSE_DEGRADED',
			terminal: false
		},
		'recovery-failed': {
			messageId: 'DISK_EDITOR_VIBEOFFICE_ERR_RECOVERY_FAILED',
			terminal: true
		},
		'ds-error': {
			messageId: 'DISK_EDITOR_VIBEOFFICE_ERR_DS_ERROR',
			terminal: true
		}
	};

	// Fallback for an unknown / missing code: still surfaced (never silent), and treated as terminal.
	const ERROR_FALLBACK = {
		messageId: 'DISK_EDITOR_VIBEOFFICE_ERR_GENERIC',
		terminal: true
	};

	/**
	 * Disk wrapper around `@vibeoffice/helper`.
	 *
	 * Additive sibling of {@see OnlyOffice}, but the engine boundary is different: the native
	 * `DocsAPI.DocEditor` is NEVER created here — the helper's `createEditor` owns api.js
	 * loading, the SSE session channel and seamless failover/recreate. This class only:
	 *   - feeds the platform-signed `openConfig` to `createEditor` as-is,
	 *   - subscribes to the facade events and maps them onto Disk UI/channels,
	 *   - reuses the engine-orthogonal OnlyOffice behaviours (SidePanel close, endEditSession,
	 *     markAsStillWorking, onSaved/onClosed emits),
	 *   - tears the editor (SSE + native) down via `editor.destroy()` on unmount.
	 *
	 * `#documentServerEvents` is the pass-through seam for api.js handlers not reserved by the
	 * helper (e.g. `onRequestHistory*` for history, driven via `historyEnabled`).
	 */
	class Vibeoffice {
		// `@vibeoffice/helper` API, injected by index.js after the vendored UMD runs. Static so a
		// single capture serves every instance; tests can override it.
		static #helper = null;
		static setHelper(helper) {
			Vibeoffice.#helper = helper;
		}
		static getHelper() {
			return Vibeoffice.#helper;
		}
		openConfig = null;
		documentSession = null;
		object = null;
		attachedObject = null;
		context = null;
		targetNode = null;
		editorNode = null;
		elementId = null;
		linkToView = null;
		linkToDownload = null;
		linkToEdit = null;
		historyEnabled = false;
		texts = {};
		pullConfig = null;
		publicChannel = null;
		editor = null;
		documentWasChanged = false;
		#unsubscribers = [];
		#conflictNotified = false;
		#trackWorkTimer = null;
		#documentServerEvents = {};
		// Only a real server answer resets this; cache hits issue no request and leave it untouched.
		#badUserInfoAttempts = 0;
		// Author display names resolved through getUserInfo, keyed by userId (the response depends on
		// the user alone - infoToken only authorizes the call). The promise is cached, not the value,
		// so events arriving while a request is in flight join it instead of firing their own.
		#userNameCache = new Map();
		// Timestamps of the native "editor settled" events, used to gate document-change tracking
		// (see #handleDocumentStateChange). Parity with the OnlyOffice sibling.
		#caughtDocumentReady = null;
		#caughtInfoEvent = null;
		// When #handleError last surfaced a reaction to the user. The helper emits error(...) THEN
		// failover({recovered:false}) for the same recovery failure (helper.umd.cjs), so handleFailover
		// uses this to suppress its duplicate toast.
		#lastErrorNotifiedAt = null;
		// Pending deferred session-close navigation (expired / standalone downgrade-to-view),
		// cleared on destroy so it never navigates a torn-down editor.
		#pendingNavigationTimer = null;
		#lifecycleGeneration = 0;
		#destroyed = false;
		// The rename asked for last: the engine can ask again while the previous request is in flight
		// (a repeated Enter), and the answers resolve in any order, so only the last one is applied.
		#renameGeneration = 0;
		// A transition to editing being made right now. The button of the engine draws no waiting of its
		// own and the shell cannot disable it from outside the frame, so a repeated press is ignored: the
		// press already under way answers the engine itself, with a refusal or with leaving the page.
		#reopening = false;
		// Idempotency guard for handleClose(): SidePanel.Slider:onClose,
		// pagehide and postMessage 'closeIframe' can all fire it, but the teardown /
		// endEditSession must run once. Never reset (a new wrapper is a new instance).
		#closed = false;
		constructor(editorOptions) {
			const options = main_core.Type.isPlainObject(editorOptions) ? editorOptions : {};
			const headerComposition = disk_documentHeader.mapCompositionDtoToModel(options.headerComposition);
			this.openConfig = options.openConfig;
			this.documentSession = options.documentSession;
			this.object = options.object || {};
			this.attachedObject = options.attachedObject || {
				id: null
			};
			this.targetNode = options.targetNode;
			this.editorNode = options.editorNode;
			this.linkToView = options.linkToView;
			this.linkToDownload = options.linkToDownload;
			this.linkToEdit = options.linkToEdit;
			this.historyEnabled = options.historyEnabled === true;
			this.texts = options.texts || {};
			this.pullConfig = options.pullConfig || null;
			this.publicChannel = main_core.Type.isStringFilled(options.publicChannel) ? options.publicChannel : null;
			this.context = {
				currentUser: options.currentUser,
				documentSession: this.documentSession,
				object: this.object,
				attachedObject: this.attachedObject
			};

			// The api.js contract works with an element id. The template passes the node; resolve
			// it to its id (helper passes `element` straight into `new DocsAPI.DocEditor(id, ...)`).
			this.elementId = this.#resolveElementId(options.element, this.editorNode);

			// api.js handlers flow through here to the native DocsAPI editor: the helper (vendor
			// helper.umd.cjs) passes them straight through, except onAppReady/onDocumentReady/onError/
			// onRequestRefreshFile, which it wraps and calls ours after its own handling.
			// We wire the same document-change signal the OnlyOffice sibling uses:
			// onDocumentStateChange marks the document as changed once the editor has settled, so
			// endEditSession/emitEventOnClosed report a truthful `documentWasChanged` (it drives the
			// c_disk.js "document is being saved" balloon and its `vibeoffice` pull "saved" toast).
			// onDocumentReady/onInfo only timestamp the guard.
			// P4 history wiring (onRequestHistory*, gated by `historyEnabled`) lands here later.
			this.#documentServerEvents = {
				onDocumentReady: this.#handleNativeDocumentReady.bind(this),
				onInfo: this.#handleNativeInfo.bind(this),
				onDocumentStateChange: this.#handleDocumentStateChange.bind(this)
			};
			if (headerComposition !== null && headerComposition.elements.includes(disk_documentHeader.HeaderElement.Access) && Number.isInteger(headerComposition.object.id) && headerComposition.object.id > 0 && ACCESS_CONTROL_TYPES.includes(headerComposition.access.controlType)) {
				this.#documentServerEvents.onRequestSharingSettings = () => disk_documentHeader.openAccess(headerComposition);
			}
			if (headerComposition !== null && headerComposition.elements.includes(disk_documentHeader.HeaderElement.Rename)) {
				this.#documentServerEvents.onRequestRename = event => {
					void this.#handleRequestRename(event, headerComposition);
				};
			}

			// The declaration itself is what offers the transition: the engine draws the button of editing
			// in a viewing by the sole fact the handler is there, so the address the server gave for this
			// opening is the whole condition - no right of its own is decided here.
			if (main_core.Type.isStringFilled(this.linkToEdit)) {
				this.#documentServerEvents.onRequestEditRights = () => {
					void this.#handleRequestEditRights(headerComposition);
				};
			}
			this.loadDiskExtensionInTopWindow();
			if (this.isEditMode()) {
				this.#closeParentViewer();
			}
			this.bindEvents();
			this.#initPull();
			if (options.initialNotice === true) {
				this.#notify(this.#text('openingNotice', ''));
			}
			void this.#createEditor();
		}
		async #createEditor() {
			const lifecycleToken = this.#lifecycleGeneration;
			const createEditor = Vibeoffice.#helper?.createEditor;
			if (!main_core.Type.isFunction(createEditor)) {
				// The vendored helper UMD must have run (index.js side-effect import). If it did not,
				// the editor can never be created — surface the terminal reaction rather than only
				// logging, so the class keeps its "never fails silently" contract.
				if (this.#isCurrent(lifecycleToken)) {
					this.#handleError({
						code: 'editor-create-failed'
					});
				}
				return;
			}
			try {
				const editor = await createEditor({
					element: this.elementId,
					openConfig: this.openConfig,
					documentServerEvents: this.#documentServerEvents
				});
				if (!this.#isCurrent(lifecycleToken)) {
					editor.destroy();
					return;
				}
				this.editor = editor;
			} catch (error) {
				if (!this.#isCurrent(lifecycleToken)) {
					return;
				}

				// Initial creation failed; surface the reaction without masking diagnostics.
				console.error('[vibeoffice] createEditor failed', error);
				this.#handleError(error);
				return;
			}
			this.#subscribeFacadeEvents(lifecycleToken);
			if (this.isEditMode()) {
				this.registerTimerToTrackWork();
			}
		}
		#subscribeFacadeEvents(lifecycleToken) {
			const editor = this.editor;
			if (!editor || !this.#isCurrent(lifecycleToken)) {
				return;
			}
			const handlers = {
				failover: event => {
					if (this.#isCurrentEditor(editor, lifecycleToken)) {
						this.handleFailover(event);
					}
				},
				sessionClosed: reason => {
					if (this.#isCurrentEditor(editor, lifecycleToken)) {
						this.handleSessionClosed(reason);
					}
				},
				error: error => {
					if (this.#isCurrentEditor(editor, lifecycleToken)) {
						this.#handleError(error);
					}
				}
			};
			HELPER_EVENTS.forEach(event => {
				const off = editor.on(event, handlers[event]);
				if (main_core.Type.isFunction(off)) {
					this.#unsubscribers.push(off);
				}
			});
		}

		// region [P2.T2] facade event reactions ----------------------------------------------

		handleFailover(event) {
			if (!this.#isActive()) {
				return;
			}

			// The helper already attempted (and possibly completed) recovery on its own. The
			// wrapper only reflects the outcome in the UI — it never touches the platform session.
			if (event && event.recovered === true) {
				this.#notify(this.#text('failoverRecovered', 'DISK_EDITOR_VIBEOFFICE_FAILOVER_RECOVERED'), 'success');
				return;
			}

			// A failed recovery is emitted by the helper as error(...) immediately followed by
			// failover({recovered:false}) for the SAME event (helper.umd.cjs cycle()), so #handleError
			// has already surfaced it (terminal messagebox or transient toast). Skip this toast when an
			// error was just shown so the user sees one message, not two. With no preceding error we
			// still notify — never fail silently.
			if (this.#lastErrorNotifiedAt !== null && Date.now() - this.#lastErrorNotifiedAt < FAILOVER_ERROR_DEDUP_WINDOW_MS) {
				return;
			}
			this.#notify(this.#text('failoverFailed', 'DISK_EDITOR_VIBEOFFICE_FAILOVER_FAILED'));
		}
		handleSessionClosed(reason) {
			if (!this.#isActive()) {
				return;
			}
			switch (reason) {
				case SESSION_CLOSED_SAVED:
					// vibeoffice persists versions via webhook (backend), so the onSaved-equivalent
					// is driven by sessionClosed('saved'), NOT a pull command.
					this.emitEventOnSaved();
					this.#waitForSavedThenClose();
					break;
				case SESSION_CLOSED_REVOKED:
					// SDD-frontend: revoked → message + downgrade to view / close.
					this.#notify(this.#text('sessionRevoked', 'DISK_EDITOR_VIBEOFFICE_SESSION_REVOKED'));
					this.#closeSliderOrDowngradeToView();
					break;
				case SESSION_CLOSED_EXPIRED:
					// 401/403 from refresh is folded into 'expired' by the helper; no HTTP-code
					// handling needed on the front. Downgrade like 'revoked' does instead of reloading:
					// the current address may open editing again and take a fresh session slot, while
					// `linkToView` is pinned to viewing. Delayed so the message is seen first.
					this.#notify(this.#text('sessionExpired', 'DISK_EDITOR_VIBEOFFICE_SESSION_EXPIRED'));
					this.#scheduleNavigation(() => this.#downgradeToView());
					break;
			}
		}

		/**
		 * Single point for error reactions. Maps a `VibeOfficeError.code` (helper types.ts:199-207)
		 * onto a localized, user-facing reaction — never a silent failure. Terminal codes raise a
		 * blocking `ui.dialogs.messagebox`; transient codes (only `sse-degraded`) raise a toast and
		 * let editing continue. An unknown/missing code falls back to a generic terminal message.
		 *
		 * Only the standard UI surfaces (`ui.notification` / `ui.dialogs.messagebox`) are used; no
		 * custom popup class is introduced.
		 */
		#handleError(error) {
			if (!this.#isActive()) {
				return;
			}
			const reaction = this.#resolveErrorReaction(error);
			const message = main_core.Loc.getMessage(reaction.messageId) || '';

			// Mark that an error was just surfaced so a failover({recovered:false}) fired in the same
			// helper cycle does not double-notify the user (see handleFailover).
			this.#lastErrorNotifiedAt = Date.now();
			if (reaction.terminal) {
				this.#showErrorMessageBox(message);
			} else {
				this.#notify(message);
			}
		}

		// Resolve a `VibeOfficeError` onto its reaction descriptor (code → message + terminal flag).
		// The unit tests assert this mapping via the public `error` event (terminal → messagebox,
		// `sse-degraded`/`refresh-fetch-failed` → toast, unknown/missing code → generic terminal).
		#resolveErrorReaction(error) {
			const code = error && main_core.Type.isStringFilled(error.code) ? error.code : null;
			return code && ERROR_REACTIONS[code] ? ERROR_REACTIONS[code] : ERROR_FALLBACK;
		}
		#showErrorMessageBox(message) {
			if (!main_core.Type.isStringFilled(message)) {
				return;
			}

			// The page shell (template.php) loads `ui.dialogs.messagebox`; access it via the global,
			// mirroring the `BX.UI.Notification` usage in `#notify`. No custom popup is created.
			const MessageBox = BX.UI?.Dialogs?.MessageBox;
			if (MessageBox && main_core.Type.isFunction(MessageBox.alert)) {
				MessageBox.alert(message);
				return;
			}

			// Last-resort fallback so the failure is never swallowed if the extension is missing.
			this.#notify(message);
		}

		// endregion

		// region [FF-V1] document-change tracking (parity with OnlyOffice handleDocumentStateChange) --

		// Native api.js `onDocumentReady` / `onInfo`: `onInfo` passes through the helper untouched,
		// `onDocumentReady` is wrapped by it and called here after its own handling. They only timestamp
		// the moment the editor settled so the load-time / co-editing state changes below are not
		// mistaken for a genuine user edit.
		#handleNativeDocumentReady() {
			if (!this.#isActive()) {
				return;
			}
			this.#caughtDocumentReady = Date.now();
			this.#showDocumentName();
		}

		// The two places the page shows the name of the document, named from one owner so a rename
		// reaches both. The engine builds the iframe itself and leaves it without an accessible name,
		// and the page around it carries no header any more; it REPLACES the placeholder node with that
		// frame, so the search starts at the container around it - the only node of ours that survives
		// the drawing. The title of the page is written by the server once, while the shell is rendered
		// (`SetTitle` with the same stored name), and nothing else refreshes the tab afterwards.
		// Called when the document is ready (again after a failover recreate, which builds a new frame)
		// and after a rename, which is the other moment the name of the document changes.
		#showDocumentName() {
			if (!main_core.Type.isStringFilled(this.object.name)) {
				return;
			}
			const frame = this.targetNode?.querySelector('iframe');
			if (frame) {
				frame.title = this.object.name;
			}
			document.title = this.object.name;
		}
		#handleNativeInfo() {
			if (!this.#isActive()) {
				return;
			}
			this.#caughtInfoEvent = Date.now();
		}

		// Native api.js `onDocumentStateChange`. Same guard as the OnlyOffice sibling: ignore changes
		// fired before the editor settled or within 500ms of it (load-time echoes, incoming co-editing
		// deltas), then treat any change as a real edit. Once set, `documentWasChanged` makes
		// handleClose → endEditSession create the "document is being saved" balloon in c_disk.js, which
		// the `vibeoffice` pull command later turns into the "saved" toast; emitEventOnClosed also
		// reports the truthful flag to the hosts.
		#handleDocumentStateChange() {
			if (!this.#isActive()) {
				return;
			}
			if (this.#caughtDocumentReady === null || this.#caughtInfoEvent === null) {
				return;
			}
			if (Date.now() - Math.max(this.#caughtDocumentReady, this.#caughtInfoEvent) < 500) {
				return;
			}
			this.documentWasChanged = true;
		}

		// endregion

		/**
		 * The rename the editor asks for. The name is sent without the extension - it is appended by the
		 * server, so the entered one is stripped of it here; the server also makes an occupied name unique,
		 * so the name the object carries afterwards is not always the entered one and the person is told
		 * when it differs.
		 *
		 * The server also carries the stored name to the platform, which is what makes the header of the
		 * engine keep it. `editorSynchronized: false` says it did not get there - the engine will fall
		 * back to the name it was opened with on its next redraw - but the object is renamed either way,
		 * so that is not a refusal and nothing is said about it.
		 */
		async #handleRequestRename(event, composition) {
			if (!this.#isActive()) {
				return;
			}
			this.#renameGeneration += 1;
			const renameToken = this.#renameGeneration;
			const enteredName = main_core.Type.isStringFilled(event?.data) ? event.data.trim() : '';
			const newName = toEditableName(enteredName, composition.object.extension);
			const result = await disk_documentHeader.documentHeaderService.rename(this.documentSession.hash, newName);
			if (!this.#isLastRename(renameToken)) {
				return;
			}
			if (!result.success) {
				// The codes of the action are localized by the server; the two codes of the service itself
				// (UNEXPECTED, INVALID_RESPONSE) carry no message and are told with our own.
				const refusal = main_core.Type.isStringFilled(result.error.message) ? result.error.message : this.#text('renameFailed', 'DISK_EDITOR_VIBEOFFICE_RENAME_FAILED');
				this.#notify(refusal);
				return;
			}

			// Our own view of the name feeds everything the page names after the document - the frame and
			// the tab (`this.context.object` is the same object, so it follows along).
			if (main_core.Type.isStringFilled(result.data.name)) {
				this.object.name = result.data.name;
				this.#showDocumentName();
			}
			const actualName = toEditableName(result.data.name, composition.object.extension);
			if (actualName === newName) {
				return;
			}
			this.#notify(main_core.Loc.getMessage('DISK_EDITOR_VIBEOFFICE_RENAMED_TO', {
				'#NAME#': main_core.Text.encode(actualName)
			}), 'success');
		}

		/**
		 * Reopens the document by the edit address, where the server checks the rights again.
		 */
		async #handleRequestEditRights(composition) {
			if (!this.#isActive() || this.#reopening) {
				return;
			}
			this.#reopening = true;
			try {
				const outcome = isSamePortalPath(this.linkToEdit) ? await this.#reopenInEditing(composition) : 'unavailable';
				this.#answerTransition(outcome);
			} finally {
				this.#reopening = false;
			}
		}

		/**
		 * The button of the engine waits until it hears an answer, so every outcome but the leaving of the
		 * page is answered. A refusal of the gate of the limit shows the scenario of the restriction itself,
		 * and repeating the rights over it would name a reason the person does not have.
		 */
		#answerTransition(outcome) {
			if (outcome === 'opened') {
				return;
			}
			const refusal = outcome === 'refused' ? this.#text('editTransitionUnavailable', 'DISK_EDITOR_VIBEOFFICE_EDIT_TRANSITION_UNAVAILABLE') : this.#text('editRightsDenied', 'DISK_EDITOR_VIBEOFFICE_EDIT_RIGHTS_DENIED');
			this.#denyEditingRights(refusal);
		}

		/**
		 * Reports how the transition ended. The leaving of the page is announced by the header, and the answer
		 * of the transition tells the scenario of the restriction of the limit - which speaks to the person on
		 * its own - apart from a transition which was never made at all.
		 */
		async #reopenInEditing(composition) {
			let leaving = false;
			const onLeaving = () => {
				leaving = true;
			};

			// The wait can outlive the shell, so the teardown owns the release of the subscription as well;
			// whichever of the two comes first, the other one finds nothing left to release.
			let released = false;
			const release = () => {
				if (released) {
					return;
				}
				released = true;
				this.#unsubscribers = this.#unsubscribers.filter(off => off !== release);
				main_core_events.EventEmitter.unsubscribe(disk_documentHeader.BeforeStartEditEvent, onLeaving);
			};
			main_core_events.EventEmitter.subscribe(disk_documentHeader.BeforeStartEditEvent, onLeaving);
			this.#unsubscribers.push(release);
			let outcome = 'unavailable';
			try {
				outcome = await disk_documentHeader.startEdit({
					editorCode: disk_documentHeader.ServerChosenEditor,
					editUrl: this.linkToEdit,
					composition,
					// The button of the transition lives inside the engine, so the scenario of the restriction
					// has no control of ours to bind itself to.
					trigger: null,
					// The press is waited out by the gate, and the shell can be taken down in the meantime -
					// a document the person has just closed is not reopened in editing behind their back.
					isStillWanted: () => this.#isActive()
				});
			} catch (error) {
				// A transition broken on its way is a transition not made; the refusal is the answer to it,
				// but the breakage itself never disappears silently.
				console.error('[vibeoffice] startEdit failed', error);
				return 'unavailable';
			} finally {
				release();
			}
			return leaving ? 'opened' : outcome;
		}

		// The answer of a refusal belongs to the native editor: the facade of the helper carries its own
		// methods only, and the rest of the api.js surface is reached through the index signature of its type.
		#denyEditingRights(message) {
			const instance = this.editor?.instance;
			const deny = instance?.denyEditingRights;
			if (main_core.Type.isFunction(deny)) {
				deny.call(instance, message);
			}
		}

		// region engine-orthogonal behaviours reused from the OnlyOffice wrapper ---------------

		registerTimerToTrackWork() {
			if (!this.#isActive() || this.#trackWorkTimer !== null) {
				return;
			}
			this.#trackWorkTimer = setInterval(this.#trackWork.bind(this), SECONDS_TO_MARK_AS_STILL_WORKING * 1000);
		}
		#trackWork() {
			if (!this.#isActive()) {
				return;
			}

			// Mirrors the OnlyOffice wrapper's keep-alive: ping the component so the document
			// session is not garbage-collected while the user keeps editing. Requires the
			// `markAsStillWorkingSession` action on the vibeoffice component (backend).
			main_core.ajax.runComponentAction(COMPONENT_NAME, 'markAsStillWorkingSession', {
				mode: 'ajax',
				json: {
					documentSessionId: this.documentSession.id,
					documentSessionHash: this.documentSession.hash
				}
			}).catch(() => {});
		}
		bindEvents() {
			const onSliderClose = this.handleSliderClose.bind(this);
			main_core_events.EventEmitter.subscribe('SidePanel.Slider:onClose', onSliderClose);
			this.#unsubscribers.push(() => main_core_events.EventEmitter.unsubscribe('SidePanel.Slider:onClose', onSliderClose));

			// beforeunload cannot distinguish navigation from a page entering the back/forward cache.
			const onPageHide = event => {
				// A page put into the back/forward cache is not closed: it can be shown again with the
				// editor alive, so its session stays open.
				if (event?.persisted === true) {
					return;
				}
				this.handleClose(true);
			};
			main_core.Event.bind(window, 'pagehide', onPageHide);
			this.#unsubscribers.push(() => main_core.Event.unbind(window, 'pagehide', onPageHide));

			// Native window events reach the page only through Event.bind: EventEmitter keeps a registry
			// of its own and never calls addEventListener.
			const onMessage = event => {
				// 'closeIframe' is posted by the portal page embedding this editor in an iframe
				// (disk.onlyoffice-im-integration/create-document.js sends it with targetOrigin '*'). Both
				// pages are served by this portal, so a trusted message carries our own origin; anything
				// from another origin, or of another shape, is not ours and must not close the editor.
				if (event.origin !== window.location.origin || event.data !== 'closeIframe') {
					return;
				}
				this.handleClose(false);
			};
			main_core.Event.bind(window, 'message', onMessage);
			this.#unsubscribers.push(() => main_core.Event.unbind(window, 'message', onMessage));
		}
		loadDiskExtensionInTopWindow() {
			if (window.top !== window && !BX.getClass('window.top.BX.Disk.endEditSession')) {
				top.BX.loadExt('disk');
			}
		}

		// The 'Disk.OnlyOffice:*' event names below are the engine-agnostic contract of the hosts
		// (disk/document/editprocess.js, disk.folder.list, disk.documents, c_disk.js): they finalize
		// create/edit flows by listening to these exact names, whichever editor engine rendered the page.
		emitEventOnSaved() {
			const payload = {
				documentSession: this.documentSession,
				object: this.object
			};
			const sliderByWindow = BX.SidePanel?.Instance?.getSliderByWindow(window);
			if (sliderByWindow) {
				BX.SidePanel.Instance.postMessageAll(window, 'Disk.OnlyOffice:onSaved', payload);
			}
			main_core_events.EventEmitter.emit('Disk.OnlyOffice:onSaved', payload);
		}
		emitEventOnClosed() {
			let process = 'edit';
			const sliderByWindow = BX.SidePanel?.Instance?.getSliderByWindow(window);
			if (sliderByWindow) {
				process = sliderByWindow.getData().get('process') || 'edit';
				BX.SidePanel.Instance.postMessageAll(window, 'Disk.OnlyOffice:onClosed', {
					documentSession: this.documentSession,
					object: this.object,
					process,
					documentWasChanged: this.documentWasChanged
				});
			}
			main_core_events.EventEmitter.emit('Disk.OnlyOffice:onClosed', {
				documentSession: this.documentSession,
				object: this.object,
				process,
				documentWasChanged: this.documentWasChanged
			});
		}
		handleSliderClose(event) {
			if (!this.#isActive()) {
				return;
			}
			const currentSlider = BX.SidePanel?.Instance?.getSliderByWindow(window);
			if (!currentSlider) {
				return;
			}
			const uid = currentSlider.getData().get('uid');
			const [sliderEvent] = event.getData();
			if (sliderEvent.getSlider().getData().get('uid') !== uid) {
				return;
			}
			this.handleClose();
		}

		// `viaBeacon` tells the two ways out apart. Closing the slider and the 'closeIframe' message of
		// the embedding page leave the page alive: the answer of the server is what draws the "document
		// is being saved" balloon, so they keep the ordinary call. Leaving the page has nobody left to
		// read an answer, so it hands the same action to the browser as a beacon.
		handleClose(viaBeacon = false) {
			if (this.#closed || !this.#isActive()) {
				return;
			}
			this.#closed = true;

			// Tear down SSE + native editor (helper destroy(); index.ts:183).
			this.destroy();
			this.emitEventOnClosed();
			if (viaBeacon && this.#sendEndSessionBeacon()) {
				return;
			}
			top.BX.Disk.endEditSession({
				id: this.documentSession.id,
				hash: this.documentSession.hash,
				documentWasChanged: this.documentWasChanged
			});
		}

		// Returns whether the browser took the beacon over; the delivery itself is never guaranteed, and
		// a browser without sendBeacon returns false so the caller falls back to the ordinary call.
		// A repeated end of an already finished session is not an error on the server side.
		#sendEndSessionBeacon() {
			if (!main_core.Type.isFunction(navigator?.sendBeacon)) {
				return false;
			}
			return navigator.sendBeacon(main_core.Uri.addParam(AJAX_ENDPOINT, {
				action: END_SESSION_ACTION,
				sessid: main_core.Loc.getMessage('bitrix_sessid') ?? ''
			}), this.#buildEndSessionPayload());
		}

		// `documentWasChanged` is left out on purpose: the action does not ask for it, and the balloon
		// it drives needs a page that is still there to show it.
		#buildEndSessionPayload() {
			return new Blob([JSON.stringify({
				sessionId: this.documentSession.id,
				documentSessionHash: this.documentSession.hash
			})], {
				type: 'application/json'
			});
		}

		// endregion

		// The object channel carries viewer updates and conflict facts for exact editor sessions.
		#initPull() {
			if (!this.#isActive()) {
				return;
			}
			if (!this.pullConfig || !this.publicChannel) {
				return;
			}

			// Always start a fresh public-channel client with this object's pull config, exactly like
			// the OnlyOffice editor shell. A login session almost always already has a `BX.PULL`
			// (im/notifications) that is NOT listening on this object's public channel (object_{id}),
			// so reusing it would never deliver the `contentUpdated` command. The editor page owns the
			// channel, so replacing `BX.PULL` with a client started from `this.pullConfig` is safe.
			BX.PULL = new pull_client.PullClient({
				skipStorageInit: true
			});
			BX.PULL.start(this.pullConfig);
			if (!this.isViewMode()) {
				this.#unsubscribers.push(BX.PULL.subscribe({
					type: pull_client.PullClient.SubscriptionType.Server,
					moduleId: 'disk',
					command: 'vibeoffice',
					callback: this.#handleConflict.bind(this)
				}));
				return;
			}

			// params-form subscription on the object client we just started. A handler-literal
			// (getModuleId/getSubscriptionType/getMap) is a plain object, so `subscribe()` skips the
			// `attachCommandHandler` branch (emitter.js:95) and falls into the flat params branch with
			// every field undefined — the callback would never fire. The params-form registers the
			// callback under `disk`/`contentUpdated` directly; on emit it receives `data.params`
			// (the `{object, updatedBy}` payload) as its first argument (emitter.js:246-251), which is
			// exactly what `#handleContentUpdated(data)` expects.
			const unsubscribe = BX.PULL.subscribe({
				type: pull_client.PullClient.SubscriptionType.Server,
				moduleId: 'disk',
				command: 'contentUpdated',
				callback: this.#handleContentUpdated.bind(this)
			});
			this.#unsubscribers.push(unsubscribe);
		}
		#handleConflict(data) {
			const sessionId = Number(this.documentSession?.id);
			if (!this.#isActive() || this.#conflictNotified || data?.event !== 'conflict' || Number(data.object?.id) !== Number(this.object?.id) || !Number.isInteger(sessionId) || sessionId <= 0 || !Array.isArray(data.documentSessionIds) || !data.documentSessionIds.includes(sessionId)) {
				return;
			}
			this.#conflictNotified = true;
			this.#notify(main_core.Loc.getMessage('DISK_EDITOR_VIBEOFFICE_CONFLICT'), null, 'disk-vibeoffice-conflict-notification');
		}

		// Live host notification that the object got a new version. Three guards, in order:
		//  (1) ignore other objects (the channel is per-object, but be defensive);
		//  (2) ignore our own change (the editor closes the stale parent viewer before editing);
		//  (3) only act in VIEW mode — edit mode handles its own concurrency. Then show a toast
		//      naming the author with a clickable "Refresh".
		#handleContentUpdated(data) {
			if (!this.#isActive() || !data || !data.object) {
				return;
			}
			if (Number(data.object.id) !== Number(this.object?.id)) {
				return;
			}
			const updatedBy = data.object.updatedBy;
			if (!updatedBy) {
				return;
			}
			if (!this.isViewMode()) {
				return;
			}
			if (this.#isCurrentUser(updatedBy)) {
				return;
			}
			const lifecycleToken = this.#lifecycleGeneration;
			const infoToken = data.updatedBy?.infoToken;
			this.#resolveUserName(updatedBy, infoToken).then(userName => {
				if (this.#isCurrent(lifecycleToken)) {
					this.#notifyNonActualVersion(data.object.name, userName);
				}
			}, () => {
				if (this.#isCurrent(lifecycleToken)) {
					this.#notifyNonActualVersion(data.object.name, null);
				}
			});
		}
		#isCurrentUser(userId) {
			return Number(this.context.currentUser?.id) === Number(userId);
		}

		// Resolve the author's display name for parity with OnlyOffice (token-gated component
		// action). Rejects instead of throwing (the caller renders a name-less toast), so name
		// resolution never blocks the notification. The cache is read before the guards: they gate
		// issuing a NEW request, not a name already resolved under a token valid at that time.
		#resolveUserName(userId, infoToken) {
			const cacheKey = this.#resolveNameCacheKey(userId);
			const cached = this.#userNameCache.get(cacheKey);
			if (cached) {
				return cached;
			}
			if (!main_core.Type.isStringFilled(infoToken) || this.#badUserInfoAttempts >= 3) {
				return Promise.reject();
			}
			const request = new Promise((resolve, reject) => {
				// A failed attempt counts toward the breaker (a stably failing backend stops being
				// re-asked) and drops its cache entry, so a transient failure does not lock the name
				// out for the rest of the viewing session.
				const fail = () => {
					this.#badUserInfoAttempts += 1;
					this.#userNameCache.delete(cacheKey);
					reject();
				};
				main_core.ajax.runComponentAction(COMPONENT_NAME, 'getUserInfo', {
					mode: 'ajax',
					json: {
						documentSessionId: this.documentSession.id,
						documentSessionHash: this.documentSession.hash,
						userId,
						infoToken
					}
				}).then(response => {
					if (!this.#isActive()) {
						reject();
						return;
					}
					if (response.status === 'success' && response.data?.user?.name) {
						this.#badUserInfoAttempts = 0;
						resolve(response.data.user.name);
						return;
					}

					// A success response with no usable name is still a failed attempt: count it
					// toward the breaker threshold so a backend stably returning success-without-name
					// stops re-requesting getUserInfo on every contentUpdated.
					fail();
				}, () => {
					if (!this.#isActive()) {
						reject();
						return;
					}
					fail();
				});
			});

			// Cached before the request settles: that is what deduplicates concurrent lookups.
			if (cacheKey !== null) {
				this.#userNameCache.set(cacheKey, request);
			}
			return request;
		}

		// Cache slot for an author id, or null when the id is not a positive int: `updatedBy` comes
		// from a pull message, and Number() would collapse every non-numeric value onto one NaN slot
		// shared by unrelated authors. A slot-less id is still requested from the backend.
		#resolveNameCacheKey(userId) {
			const cacheKey = Number(userId);
			return Number.isInteger(cacheKey) && cacheKey > 0 ? cacheKey : null;
		}

		// Toast with a clickable "Refresh" anchor (matches the OnlyOffice `[data-refresh-btn]`
		// pattern). With an author name → the `#USER_NAME#` variant; without → the no-name variant
		// so the user is still notified when name resolution fails.
		#notifyNonActualVersion(objectName, userName) {
			if (!this.#isActive()) {
				return;
			}
			const messageId = main_core.Type.isStringFilled(userName) ? 'DISK_EDITOR_VIBEOFFICE_VIEW_NON_ACTUAL_VERSION' : 'DISK_EDITOR_VIBEOFFICE_VIEW_NON_ACTUAL_VERSION_NO_NAME';
			const replacements = {
				'#NAME#': main_core.Text.encode(objectName || '')
			};
			if (main_core.Type.isStringFilled(userName)) {
				replacements['#USER_NAME#'] = main_core.Text.encode(userName);
			}
			const message = main_core.Loc.getMessage(messageId, replacements);
			if (!main_core.Type.isStringFilled(message)) {
				return;
			}
			const content = main_core.Tag.render`<span data-testid="disk-vibeoffice-outdated-notification">${message}</span>`;
			const refreshButton = content.querySelector('[data-refresh-btn]');
			if (refreshButton) {
				refreshButton.setAttribute('data-testid', 'disk-vibeoffice-outdated-refresh-btn');
				main_core.Tag.style(refreshButton)`
				cursor: pointer;
			`;
				refreshButton.addEventListener('click', this.#reloadView.bind(this));
			}
			BX.UI?.Notification?.Center?.notify({
				content
			});
		}

		// endregion

		// Prefer the text the template handed in `texts`; fall back to the extension's own
		// localization. No user-facing string is ever hardcoded here.
		#text(textKey, messageId) {
			if (main_core.Type.isStringFilled(this.texts[textKey])) {
				return this.texts[textKey];
			}
			return main_core.Loc.getMessage(messageId) || '';
		}
		#notify(message, type = null, testId = null) {
			if (!this.#isActive() || !main_core.Type.isStringFilled(message)) {
				return;
			}
			const content = testId === null ? message : main_core.Tag.render`<span data-testid="${testId}">${main_core.Text.encode(message)}</span>`;
			BX.UI?.Notification?.Center?.notify({
				content,
				autoHideDelay: type === 'success' ? 3000 : 5000
			});

			// The balloon carries no live region, so a screen reader gets nothing from it. The toast
			// renders the message as HTML; the live region speaks plain text.
			ui_a11y.LiveAnnouncer.announce(main_core.Text.decode(message), type === 'success' ? 'polite' : 'assertive');
		}

		// Reaction to a closed session. Inside a slider we just close it (the host list / caller is
		// behind it). On a standalone page (external link / "open in new window") there is no slider to
		// close, so `#closeSlider`'s old `BX.SidePanel.Instance.close()` was a no-op that left a dead
		// editor on screen — downgrade to the document view instead. This satisfies the SDD requirement
		// (revoked → downgrade to view/close) and keeps `saved` from stranding the user on a finished
		// session.
		//
		// `deferNavigation` gates only the standalone navigation timing: revoked shows a message first,
		// so the navigation is delayed until it paints; saved shows no message, so it navigates at once
		// rather than leaving the user on the finished editor for the (message-only) delay.
		#closeSliderOrDowngradeToView(deferNavigation = true) {
			const currentSlider = BX.SidePanel?.Instance?.getSliderByWindow(window);
			if (currentSlider) {
				currentSlider.close();
				return;
			}
			if (!deferNavigation) {
				this.#downgradeToView();
				return;
			}

			// Deferred so a just-shown message (e.g. "access revoked") paints before we navigate.
			this.#scheduleNavigation(() => this.#downgradeToView());
		}
		#waitForSavedThenClose() {
			const startedAt = Date.now();
			let pollInterval = SAVED_CONFIRMATION_INITIAL_POLL_INTERVAL_MS;
			const scheduleNextCheck = check => {
				const elapsed = Date.now() - startedAt;
				if (elapsed >= SAVED_CONFIRMATION_TIMEOUT_MS) {
					this.#closeSliderOrDowngradeToView(false);
					return;
				}
				const jitterMultiplier = 1 + (Math.random() * 2 - 1) * SAVED_CONFIRMATION_POLL_JITTER_RATIO;
				const delay = Math.min(Math.max(SAVED_CONFIRMATION_INITIAL_POLL_INTERVAL_MS, Math.round(pollInterval * jitterMultiplier)), SAVED_CONFIRMATION_MAX_POLL_INTERVAL_MS, SAVED_CONFIRMATION_TIMEOUT_MS - elapsed);
				pollInterval = Math.min(pollInterval * SAVED_CONFIRMATION_POLL_BACKOFF_FACTOR, SAVED_CONFIRMATION_MAX_POLL_INTERVAL_MS);
				setTimeout(check, delay);
			};
			const check = () => {
				if (!this.#isActive()) {
					return;
				}
				main_core.ajax.runAction('disk.api.vibeoffice.waitForSaved', {
					json: {
						documentSessionHash: this.documentSession?.hash
					}
				}).then(response => {
					const ready = response?.status === 'success' && response?.data?.ready === true;
					if (ready || Date.now() - startedAt >= SAVED_CONFIRMATION_TIMEOUT_MS) {
						this.#closeSliderOrDowngradeToView(false);
						return;
					}
					scheduleNextCheck(check);
				}).catch(() => {
					if (Date.now() - startedAt >= SAVED_CONFIRMATION_TIMEOUT_MS) {
						this.#closeSliderOrDowngradeToView(false);
						return;
					}
					scheduleNextCheck(check);
				});
			};
			check();
		}
		#closeParentViewer() {
			const viewer = window.top?.BX?.UI?.Viewer?.Instance;
			if (viewer?.isOpen?.() && viewer?.getCurrentItem?.()) {
				viewer.close();
			}
		}

		// Leave the (now closed) editor for the plain document view. Prefer the server-built view URL;
		// fall back to a reload when it is absent so the stale editor is never left in place.
		#downgradeToView() {
			if (main_core.Type.isStringFilled(this.linkToView)) {
				document.location = this.linkToView;
				return;
			}
			document.location.reload();
		}

		// Run a page-navigating session-close reaction after a short delay so its message is seen
		// first. Single-shot: a second close reason cannot stack another navigation. Cleared on destroy
		// so a torn-down editor never navigates.
		#scheduleNavigation(navigate) {
			if (!this.#isActive() || this.#pendingNavigationTimer !== null) {
				return;
			}
			this.#pendingNavigationTimer = setTimeout(() => {
				this.#pendingNavigationTimer = null;
				if (this.#isActive()) {
					navigate();
				}
			}, SESSION_CLOSE_NAVIGATION_DELAY_MS);
		}
		#reloadView() {
			if (!this.#isActive()) {
				return;
			}
			if (this.isViewMode() && main_core.Type.isStringFilled(this.linkToView)) {
				document.location = this.linkToView;
				return;
			}
			document.location.reload();
		}
		#resolveElementId(element, fallbackNode) {
			if (main_core.Type.isStringFilled(element)) {
				return element;
			}
			if (main_core.Type.isDomNode(element) && element.id) {
				return element.id;
			}
			if (fallbackNode && fallbackNode.id) {
				return fallbackNode.id;
			}
			return null;
		}
		isEditMode() {
			return this.openConfig?.config?.editorConfig?.mode === 'edit';
		}
		isViewMode() {
			return !this.isEditMode();
		}
		getEditor() {
			return this.editor;
		}
		#isActive() {
			return !this.#destroyed;
		}
		#isCurrent(lifecycleToken) {
			return this.#isActive() && lifecycleToken === this.#lifecycleGeneration;
		}
		#isCurrentEditor(editor, lifecycleToken) {
			return this.#isCurrent(lifecycleToken) && this.editor === editor;
		}
		#isLastRename(renameToken) {
			return this.#isActive() && renameToken === this.#renameGeneration;
		}
		destroy() {
			if (!this.#isActive()) {
				return;
			}
			this.#destroyed = true;
			this.#lifecycleGeneration += 1;
			if (this.#trackWorkTimer !== null) {
				clearInterval(this.#trackWorkTimer);
				this.#trackWorkTimer = null;
			}
			if (this.#pendingNavigationTimer !== null) {
				clearTimeout(this.#pendingNavigationTimer);
				this.#pendingNavigationTimer = null;
			}
			this.#unsubscribers.forEach(off => {
				try {
					off();
				} catch (e) {
					// best-effort teardown
				}
			});
			this.#unsubscribers = [];
			this.#userNameCache.clear();
			if (this.editor) {
				this.editor.destroy();
				this.editor = null;
			}
		}
	}

	/**
	 * Guards the transition against an open redirect. A control character is refused too, because a browser
	 * drops it and follows what is left as `//host`.
	 */
	function isSamePortalPath(link) {
		return main_core.Type.isStringFilled(link) && PORTAL_PATH_SHAPE.test(link) && !carriesControlCharacter(link);
	}
	function carriesControlCharacter(value) {
		return [...value].some(character => {
			const code = character.codePointAt(0);
			return code < 0x20 || code === 0x7F;
		});
	}

	/**
	 * The name as the person edits it. The extension belongs to the object and is appended by the server,
	 * so the name it answers with is compared with the entered one without the extension.
	 */
	function toEditableName(storedName, extension) {
		const suffix = `.${extension}`;
		return extension !== '' && storedName.endsWith(suffix) ? storedName.slice(0, -suffix.length) : storedName;
	}

	// Vendored UMD build of `@vibeoffice/helper` (zero runtime deps). We do NOT build/ship the
	// helper from its source here; the published UMD artifact is the contract; where it came
	// from is recorded in `vendor/helper.provenance.json`.
	//
	// The API is imported BY VALUE, not via a `window.*` global: under chef/rollup the
	// commonjs plugin resolves the UMD through its CommonJS branch (`m(exports)`), so the API
	// is attached to `exports`, never to `window.VibeOffice`. A side-effect import would
	// therefore leave `window.VibeOffice` undefined in the built bundle. Importing the named
	// export lets rollup-commonjs hand us the real `createEditor`.
	Vibeoffice.setHelper({
		createEditor: helper_umdExports.createEditor
	});

	exports.Vibeoffice = Vibeoffice;

})(this.BX.Disk.Editor = this.BX.Disk.Editor || {}, BX, BX.Event, BX, BX.UI.Accessibility, BX.Disk);
//# sourceMappingURL=editor-vibeoffice.bundle.js.map
