import { defineProdDiagnostics } from 'nostics';
import { ansiFormatter } from 'nostics/formatters/ansi';
import { createApp, provide, onErrorCaptured, onServerPrefetch, unref, createVNode, resolveDynamicComponent, shallowReactive, reactive, effectScope, hasInjectionContext, getCurrentInstance, inject, defineAsyncComponent, mergeProps, defineComponent, computed, getCurrentScope, toRef, watch, ref, h, isRef, customRef, watchEffect, onScopeDispose, isVNode, createCommentVNode, toValue, shallowRef, isReadonly, Suspense, Fragment, useSSRContext, isShallow, isReactive, toRaw } from 'vue';
import { e as createError, B as klona, C as getRequestHeader, D as isEqual, E as splitCookiesString, F as getResponseHeader, G as setCookie, H as getCookie, I as deleteCookie, $ as $fetch, t as joinURL, J as withQuery, K as sanitizeStatusCode, L as parseURL, M as decodePath, O as isScriptProtocol } from '../nitro/nitro.mjs';
import { b as baseURL } from '../routes/renderer.mjs';
import { RouterView, createMemoryHistory, createRouter, START_LOCATION, isNavigationFailure, NavigationFailureType } from 'vue-router';
import { walkResolver } from 'unhead/utils';
import { ssrRenderSuspense, ssrRenderComponent, ssrRenderVNode } from 'vue/server-renderer';

function flatHooks(configHooks, hooks = {}, parentName) {
	for (const key in configHooks) {
		const subHook = configHooks[key];
		const name = parentName ? `${parentName}:${key}` : key;
		if (typeof subHook === "object" && subHook !== null) flatHooks(subHook, hooks, name);
		else if (typeof subHook === "function") hooks[name] = subHook;
	}
	return hooks;
}
const createTask = /* @__PURE__ */ (() => {
	if (console.createTask) return console.createTask;
	const defaultTask = { run: (fn) => fn() };
	return () => defaultTask;
})();
function callHooks(hooks, args, startIndex, task) {
	for (let i = startIndex; i < hooks.length; i += 1) try {
		const result = task ? task.run(() => hooks[i](...args)) : hooks[i](...args);
		if (result && typeof result.then === "function") return Promise.resolve(result).then(() => callHooks(hooks, args, i + 1, task));
	} catch (error) {
		return Promise.reject(error);
	}
}
function serialTaskCaller(hooks, args, name) {
	if (hooks.length > 0) return callHooks(hooks, args, 0, createTask(name));
}
function parallelTaskCaller(hooks, args, name) {
	if (hooks.length > 0) {
		const task = createTask(name);
		return Promise.all(hooks.map((hook) => task.run(() => hook(...args))));
	}
}
function callEachWith(callbacks, arg0) {
	for (const callback of [...callbacks]) callback(arg0);
}
var Hookable = class {
	_hooks;
	_before;
	_after;
	_deprecatedHooks;
	_deprecatedMessages;
	constructor() {
		this._hooks = {};
		this._before = void 0;
		this._after = void 0;
		this._deprecatedMessages = void 0;
		this._deprecatedHooks = {};
		this.hook = this.hook.bind(this);
		this.callHook = this.callHook.bind(this);
		this.callHookWith = this.callHookWith.bind(this);
	}
	hook(name, function_, options = {}) {
		if (!name || typeof function_ !== "function") return () => {};
		const originalName = name;
		let dep;
		while (this._deprecatedHooks[name]) {
			dep = this._deprecatedHooks[name];
			name = dep.to;
		}
		if (dep && !options.allowDeprecated) {
			let message = dep.message;
			if (!message) message = `${originalName} hook has been deprecated` + (dep.to ? `, please use ${dep.to}` : "");
			if (!this._deprecatedMessages) this._deprecatedMessages = /* @__PURE__ */ new Set();
			if (!this._deprecatedMessages.has(message)) {
				console.warn(message);
				this._deprecatedMessages.add(message);
			}
		}
		if (!function_.name) try {
			Object.defineProperty(function_, "name", {
				get: () => "_" + name.replace(/\W+/g, "_") + "_hook_cb",
				configurable: true
			});
		} catch {}
		this._hooks[name] = this._hooks[name] || [];
		this._hooks[name].push(function_);
		return () => {
			if (function_) {
				this.removeHook(name, function_);
				function_ = void 0;
			}
		};
	}
	hookOnce(name, function_) {
		let _unreg;
		let _function = (...arguments_) => {
			if (typeof _unreg === "function") _unreg();
			_unreg = void 0;
			_function = void 0;
			return function_(...arguments_);
		};
		_unreg = this.hook(name, _function);
		return _unreg;
	}
	removeHook(name, function_) {
		const hooks = this._hooks[name];
		if (hooks) {
			const index = hooks.indexOf(function_);
			if (index !== -1) hooks.splice(index, 1);
			if (hooks.length === 0) this._hooks[name] = void 0;
		}
	}
	clearHook(name) {
		this._hooks[name] = void 0;
	}
	deprecateHook(name, deprecated) {
		this._deprecatedHooks[name] = typeof deprecated === "string" ? { to: deprecated } : deprecated;
		const _hooks = this._hooks[name] || [];
		this._hooks[name] = void 0;
		for (const hook of _hooks) this.hook(name, hook);
	}
	deprecateHooks(deprecatedHooks) {
		for (const name in deprecatedHooks) this.deprecateHook(name, deprecatedHooks[name]);
	}
	addHooks(configHooks) {
		const hooks = flatHooks(configHooks);
		const removeFns = Object.keys(hooks).map((key) => this.hook(key, hooks[key]));
		return () => {
			for (const unreg of removeFns) unreg();
			removeFns.length = 0;
		};
	}
	removeHooks(configHooks) {
		const hooks = flatHooks(configHooks);
		for (const key in hooks) this.removeHook(key, hooks[key]);
	}
	removeAllHooks() {
		this._hooks = {};
	}
	callHook(name, ...args) {
		return this.callHookWith(serialTaskCaller, name, args);
	}
	callHookParallel(name, ...args) {
		return this.callHookWith(parallelTaskCaller, name, args);
	}
	callHookWith(caller, name, args) {
		const event = this._before || this._after ? {
			name,
			args,
			context: {}
		} : void 0;
		if (this._before) callEachWith(this._before, event);
		const result = caller(this._hooks[name] ? [...this._hooks[name]] : [], args, name);
		if (result instanceof Promise) return result.finally(() => {
			if (this._after && event) callEachWith(this._after, event);
		});
		if (this._after && event) callEachWith(this._after, event);
		return result;
	}
	beforeEach(function_) {
		this._before = this._before || [];
		this._before.push(function_);
		return () => {
			if (this._before !== void 0) {
				const index = this._before.indexOf(function_);
				if (index !== -1) this._before.splice(index, 1);
			}
		};
	}
	afterEach(function_) {
		this._after = this._after || [];
		this._after.push(function_);
		return () => {
			if (this._after !== void 0) {
				const index = this._after.indexOf(function_);
				if (index !== -1) this._after.splice(index, 1);
			}
		};
	}
};
function createHooks() {
	return new Hookable();
}

const COOKIE_MAX_AGE_LIMIT = 3456e4;
function endIndex(str, min, len) {
	const index = str.indexOf(";", min);
	return index === -1 ? len : index;
}
function eqIndex(str, min, max) {
	const index = str.indexOf("=", min);
	return index < max ? index : -1;
}
function valueSlice(str, min, max) {
	if (min === max) return "";
	let start = min;
	let end = max;
	do {
		const code = str.charCodeAt(start);
		if (code !== 32 && code !== 9) break;
	} while (++start < end);
	while (end > start) {
		const code = str.charCodeAt(end - 1);
		if (code !== 32 && code !== 9) break;
		end--;
	}
	return str.slice(start, end);
}
const NullObject = /* @__PURE__ */ (() => {
	const C = function() {};
	C.prototype = Object.create(null);
	return C;
})();
function parse(str, options) {
	const obj = new NullObject();
	const len = str.length;
	if (len < 2) return obj;
	const dec = options?.decode || decode;
	const allowMultiple = options?.allowMultiple || false;
	let index = 0;
	do {
		const eqIdx = eqIndex(str, index, len);
		if (eqIdx === -1) break;
		const endIdx = endIndex(str, index, len);
		if (eqIdx > endIdx) {
			index = str.lastIndexOf(";", eqIdx - 1) + 1;
			continue;
		}
		const key = valueSlice(str, index, eqIdx);
		if (options?.filter && !options.filter(key)) {
			index = endIdx + 1;
			continue;
		}
		const val = dec(valueSlice(str, eqIdx + 1, endIdx));
		if (allowMultiple) {
			const existing = obj[key];
			if (existing === void 0) obj[key] = val;
			else if (Array.isArray(existing)) existing.push(val);
			else obj[key] = [existing, val];
		} else if (obj[key] === void 0) obj[key] = val;
		index = endIdx + 1;
	} while (index < len);
	return obj;
}
function decode(str) {
	if (!str.includes("%")) return str;
	try {
		return decodeURIComponent(str);
	} catch {
		return str;
	}
}
const maxAgeRegExp = /^-?\d+$/;
const _nullProto = /* @__PURE__ */ Object.getPrototypeOf({});
function parseSetCookie(str, options) {
	const len = str.length;
	let _endIdx = len;
	let eqIdx = -1;
	for (let i = 0; i < len; i++) {
		const c = str.charCodeAt(i);
		if (c === 59) {
			_endIdx = i;
			break;
		}
		if (c === 61 && eqIdx === -1) eqIdx = i;
	}
	if (eqIdx >= _endIdx) eqIdx = -1;
	const name = eqIdx === -1 ? "" : _trim(str, 0, eqIdx);
	if (name && name in _nullProto) return void 0;
	let value = eqIdx === -1 ? _trim(str, 0, _endIdx) : _trim(str, eqIdx + 1, _endIdx);
	if (!name && !value) return void 0;
	if (name.length + value.length > 4096) return void 0;
	if (options?.decode !== false) value = _decode(value, options?.decode);
	const setCookie = {
		name,
		value
	};
	let index = _endIdx + 1;
	while (index < len) {
		let endIdx = len;
		let attrEqIdx = -1;
		for (let i = index; i < len; i++) {
			const c = str.charCodeAt(i);
			if (c === 59) {
				endIdx = i;
				break;
			}
			if (c === 61 && attrEqIdx === -1) attrEqIdx = i;
		}
		if (attrEqIdx >= endIdx) attrEqIdx = -1;
		const attr = attrEqIdx === -1 ? _trim(str, index, endIdx) : _trim(str, index, attrEqIdx);
		const val = attrEqIdx === -1 ? void 0 : _trim(str, attrEqIdx + 1, endIdx);
		if (val === void 0 || val.length <= 1024) switch (attr.toLowerCase()) {
			case "httponly":
				setCookie.httpOnly = true;
				break;
			case "secure":
				setCookie.secure = true;
				break;
			case "partitioned":
				setCookie.partitioned = true;
				break;
			case "domain":
				if (val) setCookie.domain = (val.charCodeAt(0) === 46 ? val.slice(1) : val).toLowerCase();
				break;
			case "path":
				setCookie.path = val;
				break;
			case "max-age":
				if (val && maxAgeRegExp.test(val)) setCookie.maxAge = Math.min(Number(val), COOKIE_MAX_AGE_LIMIT);
				break;
			case "expires": {
				if (!val) break;
				const date = new Date(val);
				if (Number.isFinite(date.valueOf())) {
					const maxDate = new Date(Date.now() + COOKIE_MAX_AGE_LIMIT * 1e3);
					setCookie.expires = date > maxDate ? maxDate : date;
				}
				break;
			}
			case "priority": {
				if (!val) break;
				const priority = val.toLowerCase();
				if (priority === "low" || priority === "medium" || priority === "high") setCookie.priority = priority;
				break;
			}
			case "samesite": {
				if (!val) break;
				const sameSite = val.toLowerCase();
				if (sameSite === "lax" || sameSite === "strict" || sameSite === "none") setCookie.sameSite = sameSite;
				else setCookie.sameSite = "lax";
				break;
			}
			default: {
				const attrLower = attr.toLowerCase();
				if (attrLower && !(attrLower in _nullProto)) setCookie[attrLower] = val;
			}
		}
		index = endIdx + 1;
	}
	return setCookie;
}
function _trim(str, start, end) {
	if (start === end) return "";
	let s = start;
	let e = end;
	while (s < e && (str.charCodeAt(s) === 32 || str.charCodeAt(s) === 9)) s++;
	while (e > s && (str.charCodeAt(e - 1) === 32 || str.charCodeAt(e - 1) === 9)) e--;
	return str.slice(s, e);
}
function _decode(value, decode) {
	if (!decode && !value.includes("%")) return value;
	try {
		return (decode || decodeURIComponent)(value);
	} catch {
		return value;
	}
}

// node_modules/nuxt/dist/app/diagnostics/_shared.js
/**
* Shared configuration for the runtime (E<N>xxx) diagnostics catalogs.
*
* Catalogs are split by domain and imported directly where used (no barrel),
* so the browser bundle only pulls in the codes a module references. Pair the
* pure-call annotations on each `defineDiagnostics()` with dev-guarded,
* statement-level report calls so report-only diagnostics strip from production.
*
* Codes are stable, fully-qualified `NUXT_E<NNNN>` identifiers. Codes with a
* dedicated docs page resolve a `see:` URL via {@link docsBase}; the rest opt
* out with `docs: false`.
*/
function docsBase(code) {
	return `https://nuxt.com/docs/4.x/errors/${code.replace("NUXT_", "").toLowerCase()}`;
}
var ansi = (open, close) => (s) => `\x1B[${open}m${s}\x1B[${close}m`;
var colors = {
	red: ansi(31, 39),
	yellow: ansi(33, 39),
	cyan: ansi(36, 39),
	gray: ansi(90, 39),
	bold: ansi(1, 22),
	dim: ansi(2, 22)
};
ansiFormatter(colors);
var prodReporter = (diagnostic) => {
	console.error(`[${diagnostic.name}]`);
};
var prodReporters = [prodReporter];
// node_modules/nuxt/dist/app/diagnostics/core.js
/**
* E1xxx
* Core / Nuxt-instance / lifecycle runtime diagnostics.
*/
var appDiagnostics = /* #__PURE__ */ defineProdDiagnostics({
	docsBase,
	reporters: prodReporters
});
// node_modules/unctx/dist/index.mjs
function _getAsyncLocalStorage() {
	return globalThis.AsyncLocalStorage || globalThis.process?.getBuiltinModule?.("node:async_hooks")?.AsyncLocalStorage;
}
var _WeakRef = globalThis.WeakRef || class StrongRef {
	#value;
	constructor(value) {
		this.#value = value;
	}
	deref() {
		return this.#value;
	}
};
function createContext(opts = {}) {
	let currentInstance;
	let isSingleton = false;
	const checkConflict = (instance) => {
		if (currentInstance && currentInstance !== instance) throw new Error("Context conflict");
	};
	let als;
	if (opts.asyncContext) {
		const _AsyncLocalStorage = opts.AsyncLocalStorage || _getAsyncLocalStorage();
		if (_AsyncLocalStorage) als = new _AsyncLocalStorage();
		else console.warn("[unctx] `AsyncLocalStorage` is not provided.");
	}
	const _wrapInstance = (instance) => als && instance !== null && typeof instance === "object" ? { __unctx_weak: new _WeakRef(instance) } : instance;
	const _unwrapInstance = (store) => store && store.__unctx_weak ? store.__unctx_weak.deref() : store;
	const _getCurrentInstance = () => {
		if (als) {
			const store = als.getStore();
			if (store !== void 0) return _unwrapInstance(store);
		}
		return currentInstance;
	};
	return {
		use: () => {
			const _instance = _getCurrentInstance();
			if (_instance === void 0) throw new Error("Context is not available");
			return _instance;
		},
		tryUse: () => {
			return _getCurrentInstance() ?? null;
		},
		set: (instance, replace) => {
			if (!replace) checkConflict(instance);
			currentInstance = instance;
			isSingleton = true;
		},
		unset: () => {
			currentInstance = void 0;
			isSingleton = false;
		},
		call: (instance, callback) => {
			checkConflict(instance);
			currentInstance = instance;
			try {
				return als ? als.run(_wrapInstance(instance), callback) : callback();
			} finally {
				if (!isSingleton) currentInstance = void 0;
			}
		},
		async callAsync(instance, callback) {
			currentInstance = instance;
			const onRestore = () => {
				currentInstance = instance;
			};
			const onLeave = () => currentInstance === instance ? onRestore : void 0;
			asyncHandlers.add(onLeave);
			try {
				const r = als ? als.run(_wrapInstance(instance), callback) : callback();
				if (!isSingleton) currentInstance = void 0;
				return await r;
			} finally {
				asyncHandlers.delete(onLeave);
			}
		}
	};
}
function createNamespace(defaultOpts = {}) {
	const contexts = {};
	return { get(key, opts = {}) {
		if (!contexts[key]) contexts[key] = createContext({
			...defaultOpts,
			...opts
		});
		return contexts[key];
	} };
}
var _globalThis = typeof globalThis !== "undefined" ? globalThis : typeof self !== "undefined" ? self : typeof global !== "undefined" ? global : {};
var globalKey = "__unctx__";
var defaultNamespace = _globalThis[globalKey] || (_globalThis[globalKey] = createNamespace());
var getContext$1 = (key, opts = {}) => defaultNamespace.get(key, opts);
var asyncHandlersKey = "__unctx_async_handlers__";
var asyncHandlers = _globalThis[asyncHandlersKey] || (_globalThis[asyncHandlersKey] = /* @__PURE__ */ new Set());
function executeAsync(function_) {
	const restores = [];
	for (const leaveHandler of asyncHandlers) {
		const restore = leaveHandler();
		if (restore) restores.push(restore);
	}
	const restore = () => {
		for (const restore of restores) restore();
	};
	let awaitable = function_();
	if (awaitable && typeof awaitable === "object" && "catch" in awaitable) awaitable = awaitable.catch((error) => {
		restore();
		throw error;
	});
	return [awaitable, restore];
}
// node_modules/nuxt/dist/app/internal/context.js
globalThis.__nuxt_app_ctx__ ||= {};
function getContext(key, opts) {
	return getContext$1(key, opts);
}
// virtual:nuxt:node_modules%2F.cache%2Fnuxt%2F.nuxt%2Fnuxt.config.mjs
var nuxtLinkDefaults = {
	"componentName": "NuxtLink"};
// node_modules/nuxt/dist/app/nuxt.js
function getNuxtAppCtx(id = "nuxt-app") {
	return getContext(id, { asyncContext: false });
}
var NuxtPluginIndicator = "__nuxt_plugin";
/** @since 3.0.0 */
function createNuxtApp(options) {
	let hydratingCount = 0;
	const nuxtApp = {
		_id: options.id || "nuxt-app",
		_scope: effectScope(),
		provide: void 0,
		versions: {
			get nuxt() {
				return "4.6.4";
			},
			get vue() {
				return nuxtApp.vueApp.version;
			}
		},
		payload: shallowReactive({
			...options.ssrContext?.payload || {},
			data: shallowReactive({}),
			state: reactive({}),
			once: /* @__PURE__ */ new Set(),
			_errors: shallowReactive({})
		}),
		static: { data: {} },
		runWithContext(fn) {
			if (nuxtApp._scope.active && !getCurrentScope()) return nuxtApp._scope.run(() => callWithNuxt(nuxtApp, fn));
			return callWithNuxt(nuxtApp, fn);
		},
		isHydrating: false,
		deferHydration() {
			if (!nuxtApp.isHydrating) return () => {};
			hydratingCount++;
			let called = false;
			return () => {
				if (called) return;
				called = true;
				hydratingCount--;
				if (hydratingCount === 0) {
					nuxtApp.isHydrating = false;
					return nuxtApp.callHook("app:suspense:resolve");
				}
			};
		},
		_asyncDataPromises: {},
		_asyncData: shallowReactive({}),
		_state: shallowReactive({}),
		_payloadRevivers: {},
		...options
	};
	nuxtApp.payload.serverRendered = true;
	if (nuxtApp.ssrContext) {
		nuxtApp.payload.path = nuxtApp.ssrContext.url;
		nuxtApp.ssrContext.nuxt = nuxtApp;
		nuxtApp.ssrContext.payload = nuxtApp.payload;
		nuxtApp.ssrContext.config = {
			public: nuxtApp.ssrContext.runtimeConfig.public,
			app: nuxtApp.ssrContext.runtimeConfig.app
		};
	}
	nuxtApp.hooks = createHooks();
	nuxtApp.hook = nuxtApp.hooks.hook;
	{
		const runHooks = async (hooks, args) => {
			for (const hook of hooks) await nuxtApp.runWithContext(() => hook(...args));
		};
		const contextCaller = runHooks;
		nuxtApp.hooks.callHook = (name, ...args) => nuxtApp.hooks.callHookWith(contextCaller, name, args);
	}
	nuxtApp.callHook = nuxtApp.hooks.callHook;
	nuxtApp.provide = (name, value) => {
		const $name = "$" + name;
		defineGetter(nuxtApp, $name, value);
		defineGetter(nuxtApp.vueApp.config.globalProperties, $name, value);
	};
	defineGetter(nuxtApp.vueApp, "$nuxt", nuxtApp);
	defineGetter(nuxtApp.vueApp.config.globalProperties, "$nuxt", nuxtApp);
	const runtimeConfig = options.ssrContext.runtimeConfig;
	nuxtApp.provide("config", runtimeConfig);
	return nuxtApp;
}
/** @since 3.0.0 */
async function applyPlugin(nuxtApp, plugin) {
	if (typeof plugin === "function") {
		const run = () => nuxtApp.runWithContext(() => plugin(nuxtApp));
		const { provide } = await run() || {};
		if (provide && typeof provide === "object") for (const key in provide) nuxtApp.provide(key, provide[key]);
	}
}
/** @since 3.0.0 */
async function applyPlugins(nuxtApp, plugins) {
	let error;
	for (const plugin of plugins) try {
		await applyPlugin(nuxtApp, plugin);
	} catch (e) {
		if (!nuxtApp.payload.error) throw e;
		error ||= e;
	}
	if (error) throw nuxtApp.payload.error || error;
}
/** @since 3.0.0 */
/* @__NO_SIDE_EFFECTS__ */
function defineNuxtPlugin(plugin) {
	if (typeof plugin === "function") return plugin;
	const _name = plugin._name || plugin.name;
	delete plugin.name;
	return Object.assign(plugin.setup || (() => {}), plugin, {
		[NuxtPluginIndicator]: true,
		_name
	});
}
/**
* Ensures that the setup function passed in has access to the Nuxt instance via `useNuxtApp`.
* @param nuxt A Nuxt instance
* @param setup The function to call
* @since 3.0.0
*/
function callWithNuxt(nuxt, setup, args) {
	const fn = () => setup();
	const nuxtAppCtx = getNuxtAppCtx(nuxt._id);
	return nuxt.vueApp.runWithContext(() => nuxtAppCtx.callAsync(nuxt, fn));
}
function tryUseNuxtApp(id) {
	let nuxtAppInstance;
	if (hasInjectionContext()) nuxtAppInstance = getCurrentInstance()?.appContext.app.$nuxt;
	nuxtAppInstance ||= getNuxtAppCtx(id).tryUse();
	return nuxtAppInstance || null;
}
function useNuxtApp(id) {
	const nuxtAppInstance = tryUseNuxtApp(id);
	if (!nuxtAppInstance) throw appDiagnostics.NUXT_E1001();
	return nuxtAppInstance;
}
/** @since 3.0.0 */
/* @__NO_SIDE_EFFECTS__ */
function useRuntimeConfig(_event) {
	return useNuxtApp().$config;
}
function defineGetter(obj, key, val) {
	Object.defineProperty(obj, key, { get: () => val });
}
// node_modules/nuxt/dist/app/error.js
var NUXT_ERROR_SIGNATURE = "__nuxt_error";
/** @since 3.0.0 */
var isNuxtError = (error) => !!error && typeof error === "object" && "__nuxt_error" in error;
/** @since 3.0.0 */
var createError$2 = (error) => {
	if (isNuxtError(error)) return error;
	if (typeof error !== "string" && error?.statusText) error.message ??= error.statusText;
	const nuxtError = createError(error ?? {});
	Object.defineProperty(nuxtError, NUXT_ERROR_SIGNATURE, {
		value: true,
		configurable: false,
		writable: false
	});
	Object.defineProperty(nuxtError, "status", {
		get: () => nuxtError.statusCode,
		configurable: true
	});
	Object.defineProperty(nuxtError, "statusText", {
		get: () => nuxtError.statusMessage,
		configurable: true
	});
	return nuxtError;
};
/** An error raised deliberately with an HTTP status, as h3 recognises one. */
function isHTTPError(value) {
	return value instanceof Error && value.constructor?.__h3_error__ === true;
}
/**
* Wrap whatever the app threw. Anything other than an HTTP error is marked `unhandled`,
* which keeps its message and `data` out of the response and the payload. In development
* the thrown value and where the app was are remembered for the error report.
*
* @internal
*/
function createErrorFromThrown(thrown, context) {
	const error = createError$2(thrown);
	if (error !== thrown && !isHTTPError(thrown)) error.unhandled = true;
	return error;
}
// node_modules/nuxt/dist/app/utils.js
var PROBE_BASE_A = "https://a.invalid/probe/";
var PROBE_BASE_B = "https://b.invalid/probe/";
function parseAnchorURL(value, base = PROBE_BASE_A) {
	try {
		return new URL(value, base);
	} catch {
		return null;
	}
}
function resolvesWithoutBase(value) {
	const resolved = parseAnchorURL(value);
	return !!resolved && resolved.href === parseAnchorURL(value, PROBE_BASE_B)?.href;
}
/** Whether a URL string is a path rooted at the current origin, so carries no protocol. */
function isRootedPath(value) {
	if (value[0] !== "/" || value[1] === "/" || value[1] === "\\") return false;
	return value[1] !== "	" && value[1] !== "\n" && value[1] !== "\r" || !resolvesWithoutBase(value);
}
/** Whether a URL string carries its own protocol or authority. */
function isAbsoluteHref(value) {
	return !!value && !isRootedPath(value) && resolvesWithoutBase(value);
}
/** The script-capable protocol a URL string would navigate to, or `null` when it is safe. */
function getScriptProtocol(value) {
	if (!value || isRootedPath(value)) return null;
	let resolved = parseAnchorURL(value.replace(/[\u0000-\u001F\u007F\s]+/g, ""));
	while (resolved?.protocol === "view-source:") resolved = parseAnchorURL(resolved.pathname);
	if (!resolved) return "";
	return isScriptProtocol(resolved.protocol) ? resolved.protocol : null;
}
/** Returns the value unchanged when safe to use as an anchor `href`, or `null`. */
function sanitizeAnchorHref(value) {
	return getScriptProtocol(value) === null ? value : null;
}
// node_modules/nuxt/dist/app/components/injections.js
var LayoutMetaSymbol = Symbol("layout-meta");
var PageRouteSymbol = Symbol("route");
// node_modules/nuxt/dist/app/diagnostics/navigation.js
/**
* E2xxx
* Navigation / routing / middleware runtime diagnostics.
*/
var navigationDiagnostics = /* #__PURE__ */ defineProdDiagnostics({
	docsBase,
	reporters: prodReporters
});
// node_modules/nuxt/dist/app/composables/router.js
/** @since 3.0.0 */
var useRouter = (() => {
	return useNuxtApp()?.$router;
});
/**
* Whether the current effect scope is (a descendant of) the component instance's scope.
* A detached scope (e.g. `createSharedComposable`) outlives the component, so the
* per-page route injected there would freeze after navigation (#18903).
*/
function getParentScope(scope) {
	const internal = scope;
	return internal.parent ?? internal.subs?.sub;
}
function isScopeWithinInstance(instance) {
	const instanceScope = instance.scope;
	let scope = getCurrentScope();
	while (scope) {
		if (scope === instanceScope) return true;
		scope = getParentScope(scope);
	}
	return false;
}
/** @since 3.0.0 */
var useRoute$1 = (() => {
	if (hasInjectionContext()) {
		const instance = getCurrentInstance();
		if (!instance || isScopeWithinInstance(instance)) return inject(PageRouteSymbol, useNuxtApp()._route);
	}
	return useNuxtApp()._route;
});
/** @since 3.0.0 */
/* @__NO_SIDE_EFFECTS__ */
function defineNuxtRouteMiddleware(middleware) {
	return middleware;
}
/** @since 3.0.0 */
var isProcessingMiddleware = () => {
	try {
		if (useNuxtApp()._processingMiddleware) return true;
	} catch {
		return false;
	}
	return false;
};
var HTML_ATTR_UNSAFE_RE = /[&"'<>]/g;
var HTML_ATTR_ENCODE_MAP = {
	"&": "&amp;",
	"\"": "&quot;",
	"'": "&#x27;",
	"<": "&lt;",
	">": "&gt;"
};
function encodeForHtmlAttr(value) {
	return value.replace(HTML_ATTR_UNSAFE_RE, (c) => HTML_ATTR_ENCODE_MAP[c]);
}
function navigateTo(to, options) {
	to ||= "/";
	const toPath = typeof to === "string" ? to : "path" in to ? resolveRouteObject(to) : useRouter().resolve(to).href;
	const isExternalHost = isAbsoluteHref(toPath);
	const isExternal = options?.external || isExternalHost;
	if (isExternal) {
		if (!options?.external) throw navigationDiagnostics.NUXT_E2001({ toPath });
		const protocol = getScriptProtocol(toPath);
		if (protocol !== null) throw navigationDiagnostics.NUXT_E2002({
			toPath,
			protocol
		});
	}
	const inMiddleware = isProcessingMiddleware();
	const router = useRouter();
	const nuxtApp = useNuxtApp();
	if (nuxtApp.ssrContext) {
		const fullPath = typeof to === "string" || isExternal ? toPath : router.resolve(to).fullPath || "/";
		const location = isExternal ? toPath : joinURL((/* @__PURE__ */ useRuntimeConfig()).app.baseURL, fullPath);
		const redirect = async function(response) {
			await nuxtApp.callHook("app:redirected");
			const encodedHeader = encodeURL(location, isExternalHost);
			const encodedLoc = encodeForHtmlAttr(encodedHeader);
			nuxtApp.ssrContext["~renderResponse"] = {
				statusCode: sanitizeStatusCode(options?.redirectCode || 302, 302),
				body: `<!DOCTYPE html><html><head><meta http-equiv="refresh" content="0; url=${encodedLoc}"></head></html>`,
				headers: { location: encodedHeader }
			};
			return response;
		};
		if (!isExternal && inMiddleware) {
			let expectedPath = fullPath;
			if (typeof to === "string" && toPath.includes("?")) {
				const target = router.resolve(to);
				expectedPath = router.resolve({
					path: target.path,
					query: target.query,
					hash: target.hash
				}).fullPath || "/";
			}
			router.afterEach((final) => final.fullPath === expectedPath ? redirect(false) : void 0);
			return to;
		}
		return redirect(!inMiddleware ? void 0 : false);
	}
	if (isExternal) {
		nuxtApp._cookieWriters?.forEach((write) => write());
		(void 0).addEventListener("pagehide", (event) => {
			if (!event.persisted) nuxtApp._scope.stop();
		}, { once: true });
		if (options?.replace) (void 0).replace(toPath);
		else (void 0).href = toPath;
		if (inMiddleware) {
			if (!nuxtApp.isHydrating) return false;
			return new Promise(() => {});
		}
		return Promise.resolve();
	}
	const encodedTo = typeof to === "string" ? encodeRoutePath(to) : to;
	return options?.replace ? router.replace(encodedTo) : router.push(encodedTo);
}
/**
* @internal
*/
function resolveRouteObject(to) {
	return withQuery(to.path || "", to.query || {}) + (to.hash || "");
}
/**
* @internal
*/
function encodeURL(location, isExternalHost = false) {
	const url = new URL(location, "http://localhost");
	if (!isExternalHost) return url.pathname.replace(/^\/{2,}/, "/") + url.search + url.hash;
	if (location.startsWith("//")) return url.toString().replace(url.protocol, "");
	return url.toString();
}
/**
* Encode the pathname of a route location string. Ensures decoded paths like
* `/café` are percent-encoded to match vue-router's encoded route records.
* Already-encoded paths are not double-encoded.
* @internal
*/
function encodeRoutePath(url) {
	const parsed = parseURL(url);
	return encodeVueRouterPath(decodePath(parsed.pathname)) + parsed.search + parsed.hash;
}
var ENC_PIPE_RE = /%7C/g;
var ENC_BRACKET_OPEN_RE = /%5B/g;
var ENC_BRACKET_CLOSE_RE = /%5D/g;
var ENC_ENC_SLASH_RE = /%252F/gi;
var HASH_RE = /#/g;
var QUESTION_MARK_RE = /\?/g;
/**
* Apply vue-router's own path encoding, which leaves sub-delimiters like `&`
* and `+` literal. This must stay in sync with `encodeVueRouterPath` in
* `unrouting`, which encodes the route records we need to match against.
*/
function encodeVueRouterPath(value) {
	return encodeURI(value).replace(ENC_PIPE_RE, "|").replace(ENC_BRACKET_OPEN_RE, "[").replace(ENC_BRACKET_CLOSE_RE, "]").replace(HASH_RE, "%23").replace(QUESTION_MARK_RE, "%3F").replace(ENC_ENC_SLASH_RE, "%2F");
}
// node_modules/nuxt/dist/app/composables/error.js
/** @since 3.0.0 */
var useError = /* @__NO_SIDE_EFFECTS__ */ () => toRef(useNuxtApp().payload, "error");
/** @since 3.0.0 */
var showError = (error) => {
	const nuxtError = createError$2(error);
	try {
		const error = /* @__PURE__ */ useError();
		error.value ||= nuxtError;
	} catch {
		throw nuxtError;
	}
	return nuxtError;
};
/**
* Show the error page unless the current client is a crawler, in which case the
* bot receives the already server-rendered HTML instead (#32137, #35338).
*
* @internal
*/
var _showErrorUnlessCrawler = async (nuxtApp, error) => {
	await nuxtApp.runWithContext(() => showError(createErrorFromThrown(error)));
};
// virtual:nuxt:node_modules%2F.cache%2Fnuxt%2F.nuxt%2Ffetch.mjs
if (!globalThis.$fetch) globalThis.$fetch = $fetch.create({ baseURL: baseURL() });
var $fetch$1 = globalThis.$fetch;
// virtual:nuxt:node_modules%2F.cache%2Fnuxt%2F.nuxt%2Fglobal-polyfills.mjs
if (!("global" in globalThis)) globalThis.global = globalThis;
// node_modules/nuxt/dist/head/runtime/island-head.js
/**
* No-op `head.push` until the returned `unfreeze` runs. Plugin/transformer
* augmentations on the same head are unaffected.
*/
function freezeHead(head) {
	const realPush = head.push;
	head.push = () => ({
		dispose: () => {},
		patch: () => {},
		_i: 0
	});
	return () => {
		head.push = realPush;
	};
}
// node_modules/nuxt/dist/head/runtime/plugins/unhead.server.js
var plugin$2 = /* @__PURE__ */ defineNuxtPlugin({
	name: "nuxt:head",
	enforce: "pre",
	setup(nuxtApp) {
		const head = nuxtApp.ssrContext.head;
		if (nuxtApp.ssrContext.islandContext) {
			const unfreeze = freezeHead(head);
			nuxtApp.hooks.hookOnce("app:created", unfreeze);
		}
		nuxtApp.vueApp.use(head);
	}
});
// node_modules/nuxt/dist/pages/runtime/utils.js
var ROUTE_KEY_PARENTHESES_RE$1 = /(:\w+)\([^)]+\)/g;
var ROUTE_KEY_SYMBOLS_RE$1 = /(:\w+)[?+*]/g;
var ROUTE_KEY_NORMAL_RE$1 = /:\w+/g;
var interpolatePath = (route, match) => {
	return match.path.replace(ROUTE_KEY_PARENTHESES_RE$1, "$1").replace(ROUTE_KEY_SYMBOLS_RE$1, "$1").replace(ROUTE_KEY_NORMAL_RE$1, (r) => route.params[r.slice(1)]?.toString() || "");
};
var generateRouteKey$1 = (routeProps, override) => {
	const matchedRoute = routeProps.route.matched.find((m) => m.components?.default === routeProps.Component.type);
	const source = matchedRoute?.meta.key ?? (matchedRoute && interpolatePath(routeProps.route, matchedRoute));
	return typeof source === "function" ? source(routeProps.route) : source;
};
/** @since 3.9.0 */
function toArray(value) {
	return Array.isArray(value) ? value : [value];
}
// virtual:nuxt:node_modules%2F.cache%2Fnuxt%2F.nuxt%2Froute-rules.mjs
var virtual_nuxt_node_modules_2F_cache_2Fnuxt_2F_nuxt_2Froute_rules_default = () => ({});
// node_modules/nuxt/dist/app/components/vfor.js
/**
* Upper bound on `v-for` iterations expanded server-side in a server component or island.
* Island props are attacker-controllable, so a large numeric `v-for` source is a
* memory-amplification vector; this caps it.
*
* @internal
*/
var MAX_VFOR_LENGTH = 1e4;
/**
* Clamp a numeric `v-for` source before iteration. Only numbers are bounded (the
* amplification vector); other sources are returned unchanged.
*
* @internal
*/
function vforBound(source) {
	if (typeof source !== "number" || source <= 1e4) return source;
	return MAX_VFOR_LENGTH;
}
// node_modules/nuxt/dist/app/components/utils.js
var ROUTE_KEY_PARENTHESES_RE = /(:\w+)\([^)]+\)/g;
var ROUTE_KEY_SYMBOLS_RE = /(:\w+)[?+*]/g;
var ROUTE_KEY_NORMAL_RE = /:\w+/g;
function generateRouteKey(route) {
	const source = route?.meta.key ?? route.path.replace(ROUTE_KEY_PARENTHESES_RE, "$1").replace(ROUTE_KEY_SYMBOLS_RE, "$1").replace(ROUTE_KEY_NORMAL_RE, (r) => route.params[r.slice(1)]?.toString() || "");
	return typeof source === "function" ? source(route) : source;
}
/**
* Utility used within router guards
* return true if the route has been changed with a page change during navigation
*/
function isChangingPage(to, from) {
	if (to === from || from === START_LOCATION) return false;
	if (generateRouteKey(to) !== generateRouteKey(from)) return true;
	if (to.matched.every((comp, index) => comp.components && comp.components.default === from.matched[index]?.components?.default)) return false;
	return true;
}
// node_modules/nuxt/dist/pages/runtime/router.options.js
var router_options_default = { scrollBehavior(to, from, savedPosition) {
	const nuxtApp = useNuxtApp();
	const router = useRouter();
	const hashScrollBehaviour = router.options?.scrollBehaviorType ?? "auto";
	if (to.path.replace(/\/$/, "") === from.path.replace(/\/$/, "")) {
		if (from.hash && !to.hash) return savedPosition ?? {
			left: 0,
			top: 0
		};
		if (to.hash) return {
			el: to.hash,
			top: _getHashElementScrollMarginTop(to.hash),
			behavior: hashScrollBehaviour
		};
		return false;
	}
	if ((typeof to.meta.scrollToTop === "function" ? to.meta.scrollToTop(to, from) : to.meta.scrollToTop) === false) return false;
	if (from === START_LOCATION) return _calculatePosition(to, from, savedPosition, hashScrollBehaviour);
	return new Promise((resolve) => {
		const doScroll = () => {
			requestAnimationFrame(() => {
				if (router.currentRoute.value.fullPath !== to.fullPath) {
					resolve(false);
					return;
				}
				resolve(_calculatePosition(to, from, savedPosition, hashScrollBehaviour));
			});
		};
		nuxtApp.hooks.hookOnce("page:loading:end", () => {
			const transitionPromise = nuxtApp["~transitionPromise"];
			if (transitionPromise) transitionPromise.then(doScroll);
			else doScroll();
		});
	});
} };
function _getHashElementScrollMarginTop(hash) {
	const elem = (void 0).getElementById(hash.slice(1));
	if (!elem) return 0;
	return (Number.parseFloat(getComputedStyle(elem).scrollMarginTop) || 0) + (Number.parseFloat(getComputedStyle((void 0).documentElement).scrollPaddingTop) || 0);
}
function _calculatePosition(to, from, savedPosition, defaultHashScrollBehaviour) {
	if (savedPosition) return savedPosition;
	if (to.hash) return {
		el: to.hash,
		top: _getHashElementScrollMarginTop(to.hash),
		behavior: isChangingPage(to, from) ? defaultHashScrollBehaviour : "instant"
	};
	return {
		left: 0,
		top: 0
	};
}
var virtual_nuxt_node_modules_2F_cache_2Fnuxt_2F_nuxt_2Frouter_options_default = {
	hashMode: false,
	scrollBehaviorType: "auto",
	sensitive: false,
	...router_options_default
};
Object.assign(Object.create(null), {});
var pageIslandRoutes = Object.assign(Object.create(null), {});
// node_modules/nuxt/dist/pages/runtime/validate.js
var middleware$1 = /* @__PURE__ */ defineNuxtRouteMiddleware(async (to) => {
	let __temp, __restore;
	if (!to.meta?.validate) return;
	const result = ([__temp, __restore] = executeAsync(() => Promise.resolve(to.meta.validate(to))), __temp = await __temp, __restore(), __temp);
	if (result === true) return;
	return createError$2({
		fatal: false,
		status: result && (result.status || result.statusCode) || 404,
		statusText: result && (result.statusText || result.statusMessage) || `Page Not Found: ${to.fullPath}`,
		data: { path: to.fullPath }
	});
});
// node_modules/nuxt/dist/app/diagnostics/manifest.js
/**
* E5xxx
* App manifest / route-rules runtime diagnostics.
*/
var manifestDiagnostics = /* #__PURE__ */ defineProdDiagnostics({
	docsBase,
	reporters: prodReporters
});
// node_modules/nuxt/dist/app/composables/manifest.js
function routeRulesMatcher(path) {
	return virtual_nuxt_node_modules_2F_cache_2Fnuxt_2F_nuxt_2Froute_rules_default();
}
function getRouteRules(arg) {
	const path = typeof arg === "string" ? arg : arg.path;
	try {
		return routeRulesMatcher(path);
	} catch (e) {
		manifestDiagnostics.NUXT_E5003({
			path,
			cause: e
		});
		return {};
	}
}
// virtual:nuxt:node_modules%2F.cache%2Fnuxt%2F.nuxt%2Fmiddleware.mjs
var globalMiddleware = [middleware$1, /* @__PURE__ */ defineNuxtRouteMiddleware((to) => {
	if (!useNuxtApp().ssrContext?.islandContext) return;
	const rules = getRouteRules({ path: to.path });
	if (rules.redirect) {
		const path = rules.redirect.includes("#") ? rules.redirect : rules.redirect + to.hash;
		return navigateTo(path, { external: isAbsoluteHref(path) });
	}
})];
var namedMiddleware = {};
// virtual:nuxt:node_modules%2F.cache%2Fnuxt%2F.nuxt%2Froutes.mjs
var virtual_nuxt_node_modules_2F_cache_2Fnuxt_2F_nuxt_2Froutes_default = [
	{
		name: "auth-login",
		path: "/auth/login",
		alias: ["/login"],
		component: () => import('../build/login-B6uvU48_.mjs')
	},
	{
		name: "auth-register",
		path: "/auth/register",
		alias: ["/register"],
		component: () => import('../build/register-CHHVZkqy.mjs')
	},
	{
		name: "attractions-id",
		path: "/attractions/:id()",
		component: () => import('../build/_id_-KPt4M1Ac.mjs')
	},
	{
		name: "businesses-id",
		path: "/businesses/:id()",
		component: () => import('../build/_id_-i5pBrT-5.mjs')
	},
	{
		name: "planner-id",
		path: "/planner/:id()",
		component: () => import('../build/_id_-CIhNxKTo.mjs')
	},
	{
		name: "provinces-id",
		path: "/provinces/:id()",
		component: () => import('../build/_id_-Cg1kdaJL.mjs')
	},
	{
		name: "business",
		path: "/business",
		component: () => import('../build/business-BPasTqAb.mjs')
	},
	{
		name: "explore",
		path: "/explore",
		component: () => import('../build/explore-By1H0Eti.mjs')
	},
	{
		name: "planner",
		path: "/planner",
		component: () => import('../build/planner-BNOcgl_S.mjs')
	},
	{
		name: "profile",
		path: "/profile",
		component: () => import('../build/profile-D8ZKLDjn.mjs')
	},
	{
		name: "provinces",
		path: "/provinces",
		component: () => import('../build/provinces-brNGkZGE.mjs')
	},
	{
		name: "settings",
		path: "/settings",
		component: () => import('../build/settings-ly9UlmAo.mjs')
	},
	{
		name: "index",
		path: "/",
		component: () => import('../build/pages-DA5-KIDW.mjs')
	}
];
// node_modules/nuxt/dist/pages/runtime/plugins/router.js
var plugin$1 = /* @__PURE__ */ defineNuxtPlugin({
	name: "nuxt:router",
	enforce: "pre",
	async setup(nuxtApp) {
		let __temp, __restore;
		let routerBase = (/* @__PURE__ */ useRuntimeConfig()).app.baseURL;
		const history = virtual_nuxt_node_modules_2F_cache_2Fnuxt_2F_nuxt_2Frouter_options_default.history?.(routerBase) ?? createMemoryHistory(routerBase);
		const routes = virtual_nuxt_node_modules_2F_cache_2Fnuxt_2F_nuxt_2Frouter_options_default.routes ? ([__temp, __restore] = executeAsync(() => virtual_nuxt_node_modules_2F_cache_2Fnuxt_2F_nuxt_2Frouter_options_default.routes(virtual_nuxt_node_modules_2F_cache_2Fnuxt_2F_nuxt_2Froutes_default)), __temp = await __temp, __restore(), __temp) ?? virtual_nuxt_node_modules_2F_cache_2Fnuxt_2F_nuxt_2Froutes_default : virtual_nuxt_node_modules_2F_cache_2Fnuxt_2F_nuxt_2Froutes_default;
		let startPosition;
		const router = createRouter({
			...virtual_nuxt_node_modules_2F_cache_2Fnuxt_2F_nuxt_2Frouter_options_default,
			scrollBehavior: (to, from, savedPosition) => {
				if (from === START_LOCATION) {
					startPosition = savedPosition;
					return;
				}
				if (virtual_nuxt_node_modules_2F_cache_2Fnuxt_2F_nuxt_2Frouter_options_default.scrollBehavior) {
					router.options.scrollBehavior = virtual_nuxt_node_modules_2F_cache_2Fnuxt_2F_nuxt_2Frouter_options_default.scrollBehavior;
					if ("scrollRestoration" in (void 0).history) {
						const unsub = router.beforeEach(() => {
							unsub();
							(void 0).history.scrollRestoration = "manual";
						});
					}
					return virtual_nuxt_node_modules_2F_cache_2Fnuxt_2F_nuxt_2Frouter_options_default.scrollBehavior(to, START_LOCATION, startPosition || savedPosition);
				}
			},
			history,
			routes
		});
		nuxtApp.vueApp.use(router);
		const previousRoute = shallowRef(router.currentRoute.value);
		router.afterEach((_to, from) => {
			previousRoute.value = from;
		});
		Object.defineProperty(nuxtApp.vueApp.config.globalProperties, "previousRoute", { get: () => previousRoute.value });
		const initialURL = nuxtApp.ssrContext.url;
		const _route = shallowRef(router.currentRoute.value);
		const syncCurrentRoute = () => {
			_route.value = router.currentRoute.value;
		};
		router.afterEach((to, from) => {
			const lastTo = to.matched.at(-1)?.components?.default;
			const lastFrom = from.matched.at(-1)?.components?.default;
			if (lastTo === lastFrom) {
				if (generateRouteKey$1({
					route: to,
					Component: { type: lastTo }
				}) === generateRouteKey$1({
					route: from,
					Component: { type: lastFrom }
				})) syncCurrentRoute();
				return;
			}
			if (to.matched.length < from.matched.length && to.matched.every((m, i) => m.components?.default === from.matched[i]?.components?.default)) syncCurrentRoute();
		});
		const route = { sync: syncCurrentRoute };
		for (const key in _route.value) Object.defineProperty(route, key, {
			get: () => _route.value[key],
			enumerable: true
		});
		nuxtApp._route = shallowReactive(route);
		nuxtApp._middleware ||= {
			global: [],
			named: {}
		};
		const error = /* @__PURE__ */ useError();
		const isServerPage = nuxtApp.ssrContext?.islandContext?.name?.startsWith("page_");
		function endNavigation(to) {
			delete nuxtApp._processingMiddleware;
			delete nuxtApp._middlewareTo;
		}
		if (!nuxtApp.ssrContext?.islandContext || isServerPage) router.afterEach(async (to, _from, failure) => {
			endNavigation();
			if (failure) await nuxtApp.callHook("page:loading:end");
			if (failure?.type === 4) return;
			if (to.redirectedFrom && to.fullPath !== initialURL) await nuxtApp.runWithContext(() => navigateTo(to.fullPath || "/"));
		});
		router.onError(async (_error, to) => {
			endNavigation();
			await nuxtApp.callHook("page:loading:end");
		});
		try {
			[__temp, __restore] = executeAsync(() => router.push(initialURL)), __temp = await __temp, __restore();
			[__temp, __restore] = executeAsync(() => router.isReady()), await __temp, __restore();
		} catch (error) {
			[__temp, __restore] = executeAsync(() => _showErrorUnlessCrawler(nuxtApp, error)), await __temp, __restore();
		}
		const resolvedInitialRoute = router.currentRoute.value;
		syncCurrentRoute();
		if (nuxtApp.ssrContext?.islandContext && !isServerPage) return { provide: { router } };
		const initialLayout = nuxtApp.payload.state._layout;
		router.beforeEach(async (to, from) => {
			return runMiddleware(to, from);
		});
		async function runMiddleware(to, from) {
			await nuxtApp.callHook("page:loading:start");
			to.meta = reactive(to.meta);
			if (nuxtApp.isHydrating && initialLayout && !isReadonly(to.meta.layout)) to.meta.layout = initialLayout;
			nuxtApp._processingMiddleware = true;
			nuxtApp._middlewareTo = to;
			if (!nuxtApp.ssrContext?.islandContext || isServerPage) {
				const middlewareEntries = /* @__PURE__ */ new Set([...globalMiddleware, ...nuxtApp._middleware.global]);
				for (const component of to.matched) {
					const componentMiddleware = component.meta.middleware;
					if (!componentMiddleware) continue;
					for (const entry of toArray(componentMiddleware)) middlewareEntries.add(entry);
				}
				const routeRules = getRouteRules({ path: to.path });
				if (routeRules.appMiddleware) for (const key in routeRules.appMiddleware) if (routeRules.appMiddleware[key]) middlewareEntries.add(key);
				else middlewareEntries.delete(key);
				for (const entry of middlewareEntries) {
					const middleware = typeof entry === "string" ? nuxtApp._middleware.named[entry] || await namedMiddleware[entry]?.().then((r) => r.default || r) : entry;
					if (!middleware) throw navigationDiagnostics.NUXT_E2004({
						entry: String(entry),
						validMiddleware: void 0
					});
					try {
						const run = () => nuxtApp.runWithContext(() => middleware(to, from));
						const result = await run();
						if (result === false || result instanceof Error) {
							const error = result || createError$2({
								status: 404,
								statusText: `Page Not Found: ${initialURL}`
							});
							await nuxtApp.runWithContext(() => showError(error));
							return false;
						}
						if (result === true) continue;
						if (result === false) return result;
						if (result) {
							if (isNuxtError(result) && result.fatal) await nuxtApp.runWithContext(() => showError(result));
							return result;
						}
					} catch (err) {
						const error = createErrorFromThrown(err);
						if (error.fatal) await nuxtApp.runWithContext(() => showError(error));
						return error;
					}
				}
			}
		}
		if (isServerPage) router.beforeResolve((to) => {
			const expected = pageIslandRoutes[nuxtApp.ssrContext.islandContext.name];
			const actual = to.matched.find((m) => (m.components?.default)?.__nuxt_island)?.components?.default;
			if (!expected || expected !== actual?.__nuxt_island) {
				nuxtApp.ssrContext["~renderResponse"] = {
					statusCode: 400,
					statusMessage: "Invalid island request path"
				};
				return false;
			}
		});
		router.afterEach((to, _from, failure) => {
			if (to.matched.length === 0 && !error.value && !isNavigationFailure(failure, NavigationFailureType.aborted | NavigationFailureType.cancelled)) return nuxtApp.runWithContext(() => showError(createError$2({
				status: 404,
				fatal: false,
				statusText: `Page not found: ${to.fullPath}`,
				data: { path: to.fullPath }
			})));
		});
		nuxtApp.hooks.hookOnce("app:created", async () => {
			try {
				if ("name" in resolvedInitialRoute) resolvedInitialRoute.name = void 0;
				await router.replace({
					...resolvedInitialRoute,
					force: true
				});
				router.options.scrollBehavior = virtual_nuxt_node_modules_2F_cache_2Fnuxt_2F_nuxt_2Frouter_options_default.scrollBehavior;
			} catch (error) {
				await _showErrorUnlessCrawler(nuxtApp, error);
			}
		});
		return { provide: { router } };
	}
});
// node_modules/nuxt/dist/app/diagnostics/head.js
/**
* E6xxx
* Head / unhead runtime diagnostics.
*/
var unheadDiagnostics = /* #__PURE__ */ defineProdDiagnostics({
	docsBase,
	reporters: prodReporters
});
// node_modules/@unhead/vue/dist/shared/vue.DKb5ZKVl.mjs
var headSymbol = "usehead";
// @__NO_SIDE_EFFECTS__
function injectHead$1() {
	if (hasInjectionContext()) {
		const instance = inject(headSymbol);
		if (instance) return instance;
	}
	throw new Error("useHead() was called without provide context, ensure you call it through the setup() function.");
}
// node_modules/@unhead/vue/dist/shared/vue.D2XR8FqS.mjs
var VueResolver = /* @__PURE__ */ Object.assign((_, value) => isRef(value) ? toValue(value) : value, { _static: true });
// node_modules/@unhead/vue/dist/shared/vue.CXwiCT15.mjs
function useHead$1(input, options = {}) {
	const head = options.head || /* @__PURE__ */ injectHead$1();
	return head.ssr ? head.push(input || {}, options) : clientUseHead(head, input, options);
}
function clientUseHead(head, input, options = {}) {
	const scope = getCurrentScope();
	if (scope && !scope.active) return {
		patch() {},
		dispose() {},
		_i: -1
	};
	const deactivated = ref(false);
	if (options.onRendered && scope) {
		const _onRendered = options.onRendered;
		options = {
			...options,
			onRendered: (ctx) => scope.run(() => _onRendered(ctx))
		};
	}
	let entry;
	watchEffect(() => {
		const i = deactivated.value ? {} : walkResolver(input, VueResolver);
		if (entry) entry.patch(i);
		else entry = head.push(i, options);
	});
	if (getCurrentInstance()) ; else if (scope) onScopeDispose(() => entry.dispose());
	return entry;
}
// node_modules/nuxt/dist/head/runtime/composables.js
/**
* Injects the head client from the Nuxt context or Vue inject.
*/
function injectHead(nuxtApp) {
	const nuxt = nuxtApp || useNuxtApp();
	return nuxt.ssrContext?.head || nuxt.runWithContext(() => {
		if (hasInjectionContext()) {
			const head = inject("usehead");
			if (!head) throw unheadDiagnostics.NUXT_E6001();
			return head;
		}
	});
}
function useHead(input, options = {}) {
	return useHead$1(input, {
		head: options.head || injectHead(options.nuxt),
		...options
	});
}
// node_modules/nuxt/dist/app/diagnostics/state.js
/**
* E7xxx
* Payload / state / cookie runtime diagnostics.
*/
var stateDiagnostics = /* #__PURE__ */ defineProdDiagnostics({
	docsBase,
	reporters: prodReporters
});
// node_modules/nuxt/dist/app/composables/payload.js
/**
* This is an experimental function for configuring passing rich data from server -> client.
* @since 3.4.0
*/
function definePayloadReducer(name, reduce) {
	useNuxtApp().ssrContext["~payloadReducers"][name] = reduce;
}
// node_modules/nuxt/dist/app/plugins/revive-payload.server.js
var reducers = [
	["NuxtError", (data) => isNuxtError(data) && data.toJSON()],
	["EmptyShallowRef", (data) => isRef(data) && isShallow(data) && !data.value && (typeof data.value === "bigint" ? "0n" : JSON.stringify(data.value) || "_")],
	["EmptyRef", (data) => isRef(data) && !data.value && (typeof data.value === "bigint" ? "0n" : JSON.stringify(data.value) || "_")],
	["ShallowRef", (data) => isRef(data) && isShallow(data) && data.value],
	["ShallowReactive", (data) => isReactive(data) && isShallow(data) && toRaw(data)],
	["Ref", (data) => isRef(data) && data.value],
	["Reactive", (data) => isReactive(data) && toRaw(data)]
];
// virtual:nuxt:node_modules%2F.cache%2Fnuxt%2F.nuxt%2Fplugins.server.mjs
var virtual_nuxt_node_modules_2F_cache_2Fnuxt_2F_nuxt_2Fplugins_server_default = [
	plugin$2,
	plugin$1,
	/* @__PURE__ */ defineNuxtPlugin({
		name: "nuxt:revive-payload:server",
		setup() {
			for (const [reducer, fn] of reducers) definePayloadReducer(reducer, fn);
		}
	}),
	/* @__PURE__ */ defineNuxtPlugin({ name: "nuxt:global-components" })
];
// node_modules/nuxt/dist/app/components/route-provider.js
var defineRouteProvider = (name = "RouteProvider") => defineComponent({
	name,
	props: {
		route: {
			type: Object,
			required: true
		},
		vnode: Object,
		vnodeRef: Object,
		renderKey: String,
		trackRootNodes: Boolean,
		routeRecord: Object
	},
	setup(props) {
		const previousKey = props.renderKey;
		const previousRoute = props.route;
		const route = {};
		for (const key in props.route) Object.defineProperty(route, key, {
			get: () => previousKey === props.renderKey ? props.route[key] : previousRoute[key],
			enumerable: true
		});
		provide(PageRouteSymbol, shallowReactive(route));
		return () => {
			if (!props.vnode) return props.vnode;
			return h(props.vnode, { ref: props.vnodeRef });
		};
	}
});
var RouteProvider = defineRouteProvider();
// node_modules/nuxt/dist/pages/runtime/page.js
var page_default = defineComponent({
	name: "NuxtPage",
	inheritAttrs: false,
	props: {
		name: { type: String },
		transition: {
			type: [Boolean, Object],
			default: void 0
		},
		keepalive: {
			type: [Boolean, Object],
			default: void 0
		},
		route: { type: Object },
		pageKey: {
			type: [Function, String],
			default: null
		}
	},
	setup(props, { attrs, slots, expose }) {
		const nuxtApp = useNuxtApp();
		const pageRef = ref();
		inject(PageRouteSymbol, null);
		expose({ pageRef });
		inject(LayoutMetaSymbol, null);
		nuxtApp.deferHydration();
		return () => {
			return h(RouterView, {
				name: props.name,
				route: props.route,
				...attrs
			}, { default: markStableSlot((routeProps) => {
				return h(Suspense, { suspensible: true }, { default() {
					return h(RouteProvider, {
						vnode: slots.default ? normalizeSlot(slots.default, routeProps) : routeProps.Component,
						route: routeProps.route,
						vnodeRef: pageRef
					});
				} });
			}) });
		};
	}
});
function markStableSlot(fn) {
	const wrapped = ((routeProps) => {
		const result = fn(routeProps);
		if (Array.isArray(result)) return result;
		if (result == null || !isVNode(result)) return [createCommentVNode()];
		return [result];
	});
	wrapped._n = true;
	return wrapped;
}
function normalizeSlot(slot, data) {
	const slotContent = slot(data);
	return slotContent.length === 1 ? h(slotContent[0]) : h(Fragment, void 0, slotContent);
}
// node_modules/nuxt/dist/app/composables/ssr.js
/** @since 3.0.0 */
function useRequestEvent(nuxtApp) {
	nuxtApp ||= useNuxtApp();
	return nuxtApp.ssrContext?.event;
}
// node_modules/nuxt/dist/app/composables/cookie.js
function parseCookieValue(value) {
	if (value === "undefined") return;
	try {
		const parsed = JSON.parse(value);
		if (typeof parsed === "number" && String(parsed) !== value) return value;
		return parsed;
	} catch {
		return value;
	}
}
function resolveExpires(expires) {
	return typeof expires === "function" ? expires() : expires;
}
var CookieDefaults = {
	path: "/",
	watch: true,
	decode: (val) => val ? parseCookieValue(decodeURIComponent(val)) : val,
	encode: (val) => {
		if (typeof val !== "string" || val === "undefined") return encodeURIComponent(JSON.stringify(val));
		try {
			if (typeof JSON.parse(val) !== "string") return encodeURIComponent(JSON.stringify(val));
		} catch {}
		return encodeURIComponent(val);
	},
	refresh: false
};
function useCookie(name, _opts) {
	const opts = {
		...CookieDefaults,
		..._opts
	};
	opts.filter ??= (key) => key === name;
	const nuxtApp = useNuxtApp();
	const jar = readServerCookieJar(nuxtApp);
	const rawValue = opts.filter(name) ? jar[name] : void 0;
	const cookies = { [name]: rawValue === void 0 ? void 0 : opts.decode(rawValue) };
	let delay;
	if (opts.maxAge !== void 0) delay = opts.maxAge * 1e3;
	else if (opts.expires) {
		const expires = resolveExpires(opts.expires);
		if (expires) delay = expires.getTime() - Date.now();
	}
	const hasExpired = delay !== void 0 && delay <= 0;
	const cookie = cookieServerRef(name, klona(hasExpired ? void 0 : cookies[name] ?? opts.default?.()), opts, nuxtApp);
	if (!opts.readonly && rawValue === void 0) {
		const initialValue = cookie.value;
		if (initialValue !== void 0 && initialValue !== null) updateServerCookieJar(nuxtApp, name, opts.encode(initialValue));
	}
	{
		const writeFinalCookieValue = () => {
			const valueIsSame = isEqual(cookie.value, cookies[name]);
			if (opts.readonly || valueIsSame && !opts.refresh) return;
			nuxtApp._cookiesChanged ||= {};
			if (valueIsSame && opts.refresh && !nuxtApp._cookiesChanged[name]) return;
			nuxtApp._cookies ||= {};
			if (name in nuxtApp._cookies) {
				if (isEqual(cookie.value, nuxtApp._cookies[name])) return;
			}
			nuxtApp._cookies[name] = cookie.value;
			const encoded = cookie.value === null || cookie.value === void 0 ? void 0 : opts.encode(cookie.value);
			writeServerCookie(useRequestEvent(nuxtApp), name, encoded, opts);
		};
		const unhook = nuxtApp.hooks.hookOnce("app:rendered", writeFinalCookieValue);
		nuxtApp.hooks.hookOnce("app:error", () => {
			unhook();
			return writeFinalCookieValue();
		});
	}
	return cookie;
}
/**
* Cookie jar for the current request, seeded from the incoming `cookie` header.
*
* @see https://github.com/nuxt/nuxt/issues/22631
*/
function readServerCookieJar(nuxtApp) {
	const event = useRequestEvent(nuxtApp);
	const jar = nuxtApp._cookieJar ??= parse(getRequestHeader(event, "cookie") || "", { decode: identity });
	const setCookies = readResponseSetCookies(event);
	for (let i = nuxtApp._appliedSetCookies || 0; i < setCookies.length; i++) {
		const cookie = parseSetCookie(setCookies[i], { decode: false });
		if (!cookie) continue;
		if (cookie.maxAge !== void 0 && cookie.maxAge <= 0 || cookie.expires && cookie.expires.getTime() <= Date.now()) delete jar[cookie.name];
		else jar[cookie.name] = cookie.value;
	}
	nuxtApp._appliedSetCookies = setCookies.length;
	return jar;
}
function updateServerCookieJar(nuxtApp, name, value) {
	const jar = readServerCookieJar(nuxtApp);
	if (value === void 0) delete jar[name];
	else jar[name] = value;
}
function readResponseSetCookies(event) {
	return splitCookiesString(getResponseHeader(event, "set-cookie") ?? []);
}
var identity = (val) => val;
function toSerializeOptions(opts) {
	const { encode: _encode, decode: _decode, expires, ...rest } = opts;
	return {
		...rest,
		expires: resolveExpires(expires),
		encode: identity
	};
}
function writeServerCookie(event, name, value, opts = {}) {
	if (event) {
		const serializeOpts = toSerializeOptions(opts);
		if (value !== void 0) return setCookie(event, name, value, serializeOpts);
		if (getCookie(event, name) !== void 0 || responseSetsCookie(event, name)) return deleteCookie(event, name, serializeOpts);
	}
}
function responseSetsCookie(event, name) {
	for (const raw of readResponseSetCookies(event)) if (parseSetCookie(raw, { decode: false })?.name === name) return true;
	return false;
}
/**
* Custom ref that tracks explicit cookie writes on the server.
*
* This is required for the `refresh` option to ensure the cookie is
* re-written on SSR even when the value remains unchanged.
*/
function cookieServerRef(name, value, opts, nuxtApp) {
	const internalRef = ref(value);
	return customRef((track, trigger) => {
		return {
			get() {
				track();
				return internalRef.value;
			},
			set(newValue) {
				nuxtApp._cookiesChanged ||= {};
				nuxtApp._cookiesChanged[name] = true;
				if (!opts.readonly) updateServerCookieJar(nuxtApp, name, newValue === null || newValue === void 0 ? void 0 : opts.encode(newValue));
				internalRef.value = newValue;
				trigger();
			}
		};
	});
}
// node_modules/nuxt/dist/app/composables/state.js
var useStateKeyPrefix = "$s";
function useState(...args) {
	const autoKey = typeof args[args.length - 1] === "string" ? args.pop() : void 0;
	if (typeof args[0] !== "string") args.unshift(autoKey);
	const [_key, init] = args;
	if (!_key || typeof _key !== "string") throw stateDiagnostics.NUXT_E7009({ key: _key });
	if (init !== void 0 && typeof init !== "function") throw stateDiagnostics.NUXT_E7007({ type: typeof init });
	const key = useStateKeyPrefix + _key;
	const nuxtApp = useNuxtApp();
	const state = toRef(nuxtApp.payload.state, key);
	if (init) nuxtApp._state[key] ??= { _default: init };
	if (state.value === void 0 && init) {
		const initialValue = init();
		if (isRef(initialValue)) {
			nuxtApp.payload.state[key] = initialValue;
			return state;
		}
		state.value = initialValue;
	}
	return state;
}
// app/composables/useTheme.ts
function useTheme() {
	const preference = useCookie("theme", {
		sameSite: "lax",
		default: () => "system"
	});
	const systemDark = useState("theme-system-dark", () => false);
	const resolvedTheme = computed(() => {
		if (preference.value === "system") return systemDark.value ? "dark" : "light";
		return preference.value;
	});
	function applyDomTheme() {}
	function setTheme(next) {
		preference.value = next;
	}
	watch([preference, systemDark], applyDomTheme);
	return {
		preference,
		resolvedTheme,
		setTheme
	};
}
// app/data/home.ts
var VIBE_TAGS = [
	"Family Friendly",
	"Adventure",
	"Culture",
	"Nature",
	"Nightlife",
	"Local Food"
];
var BUSINESS_TYPES = [
	"Restaurant",
	"Hotel",
	"Coffee Shop",
	"Homestay",
	"Tour Guide",
	"Transportation"
];
var HERO_AVATARS = [
	{
		name: "Sophea Kem",
		src: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=96&q=80"
	},
	{
		name: "Dara Chan",
		src: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=96&q=80"
	},
	{
		name: "Elena Vance",
		src: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=96&q=80"
	},
	{
		name: "Sokha Mean",
		src: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=96&q=80"
	}
];
var RECOMMENDED_ATTRACTIONS = [
	{
		id: "angkor-wat",
		name: "Angkor Wat",
		province: "Siem Reap",
		location: "Siem Reap, Cambodia",
		category: "Temple",
		tags: [
			"Culture",
			"Family Friendly",
			"Adventure"
		],
		duration: "Half Day",
		bestTime: "Sunrise",
		highlight: "UNESCO Heritage",
		entryFee: "$37/pass",
		ticketPriceUsd: 37,
		popularityScore: 99,
		distanceFromCenterKm: 6.5,
		rating: 4.9,
		reviewCount: 4820,
		imageUrl: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80",
		gallery: [
			"https://images.unsplash.com/photo-1569154941061-e231b4725ef1?auto=format&fit=crop&w=1200&q=80",
			"https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
			"https://images.unsplash.com/photo-1528181304800-259b08848526?auto=format&fit=crop&w=1200&q=80"
		],
		videoPreviewUrl: "https://www.youtube.com/embed/5_9F0z2mX3k",
		description: "The largest religious monument in the world and the iconic symbol of Cambodia. Surrounded by a vast moat, Angkor Wat showcases classical Khmer architecture, intricate bas-relief galleries, and unforgettable lotus-bud towers reflected at sunrise.",
		history: "Built in the early 12th century by King Suryavarman II as a Hindu temple dedicated to Vishnu, Angkor Wat gradually transformed into a Buddhist temple toward the end of the 12th century and remains an active spiritual sanctuary today.",
		openingHours: "05:00 AM – 05:30 PM (Daily)",
		coordinates: {
			lat: 13.4125,
			lng: 103.867
		},
		weather: {
			tempC: 31,
			condition: "Partly Sunny",
			humidity: 64,
			bestSeason: "Nov – Feb (Cool & Dry)"
		},
		nearbyRestaurants: [{
			id: "nr-1",
			name: "Cuisine Wat Damnak",
			type: "Restaurant",
			cuisineOrStyle: "Fine Khmer Dining",
			priceRange: "$25 – $45",
			rating: 4.9,
			distanceKm: 5.8,
			imageUrl: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=400&q=80"
		}, {
			id: "nr-2",
			name: "Chanrey Tree Khmer Kitchen",
			type: "Restaurant",
			cuisineOrStyle: "Authentic Amok & Grill",
			priceRange: "$10 – $22",
			rating: 4.7,
			distanceKm: 5.4,
			imageUrl: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=400&q=80"
		}],
		nearbyHotels: [{
			id: "nh-1",
			name: "Phum Baitang Resort",
			type: "Hotel",
			cuisineOrStyle: "Luxury Villa Resort",
			priceRange: "$180/night",
			rating: 4.9,
			distanceKm: 7.2,
			imageUrl: "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=400&q=80"
		}, {
			id: "nh-2",
			name: "Viroth’s Boutique Hotel",
			type: "Hotel",
			cuisineOrStyle: "Modern Tropical Boutique",
			priceRange: "$95/night",
			rating: 4.8,
			distanceKm: 6,
			imageUrl: "https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=400&q=80"
		}],
		featured: true
	},
	{
		id: "koh-rong-samloem",
		name: "Koh Rong Samloem",
		province: "Preah Sihanouk",
		location: "Preah Sihanouk, Cambodia",
		category: "Island",
		tags: [
			"Nature",
			"Family Friendly",
			"Adventure"
		],
		duration: "Full Day",
		bestTime: "Nov – Apr",
		highlight: "Turquoise Bay",
		entryFee: "$25/ferry",
		ticketPriceUsd: 25,
		popularityScore: 95,
		distanceFromCenterKm: 24,
		rating: 4.8,
		reviewCount: 2140,
		imageUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80",
		gallery: ["https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80", "https://images.unsplash.com/photo-1519046904884-53103b34b206?auto=format&fit=crop&w=1200&q=80"],
		videoPreviewUrl: "https://www.youtube.com/embed/5_9F0z2mX3k",
		description: "A tranquil island paradise off the southern coast of Cambodia famed for powdery white sand at Saracen Bay, glowing bioluminescent plankton at night, and clear coral reefs ideal for snorkeling.",
		history: "Once a quiet fishing outpost with a French colonial lighthouse perched on its southern headland, Koh Rong Samloem has evolved into an eco-conscious island retreat preserving dense jungle interiors.",
		openingHours: "Open 24 Hours (Speed ferries 08:00 AM – 04:00 PM)",
		coordinates: {
			lat: 10.5947,
			lng: 103.3075
		},
		weather: {
			tempC: 29,
			condition: "Sunny & Breezy",
			humidity: 72,
			bestSeason: "Nov – Apr (Calm Sea)"
		},
		nearbyRestaurants: [{
			id: "nr-3",
			name: "Saracen Bay Seafood Grill",
			type: "Restaurant",
			cuisineOrStyle: "Fresh Kampot Pepper Crab",
			priceRange: "$12 – $24",
			rating: 4.7,
			distanceKm: .4,
			imageUrl: "https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=400&q=80"
		}],
		nearbyHotels: [{
			id: "nh-3",
			name: "Sol Beach Eco Bungalows",
			type: "Hotel",
			cuisineOrStyle: "Beachfront Eco Resort",
			priceRange: "$85/night",
			rating: 4.8,
			distanceKm: .3,
			imageUrl: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=400&q=80"
		}]
	},
	{
		id: "royal-palace-phnom-penh",
		name: "Royal Palace & Silver Pagoda",
		province: "Phnom Penh",
		location: "Phnom Penh, Cambodia",
		category: "Culture",
		tags: ["Culture", "Family Friendly"],
		duration: "2–3 Hours",
		bestTime: "Morning",
		highlight: "Khmer Architecture",
		entryFee: "$10/entry",
		ticketPriceUsd: 10,
		popularityScore: 93,
		distanceFromCenterKm: 1.5,
		rating: 4.7,
		reviewCount: 3190,
		imageUrl: "https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?auto=format&fit=crop&w=900&q=80",
		gallery: ["https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?auto=format&fit=crop&w=1200&q=80", "https://images.unsplash.com/photo-1508804185872-d7badad00f7d?auto=format&fit=crop&w=1200&q=80"],
		videoPreviewUrl: "https://www.youtube.com/embed/5_9F0z2mX3k",
		description: "Set along the Tonle Sap riverfront, this gleaming complex of golden spires, manicured gardens, and the Silver Pagoda (floored with over 5,000 silver tiles) is the official residence of the King of Cambodia.",
		history: "Constructed in 1866 under King Norodom after the royal capital relocated from Oudong to Phnom Penh, the palace blends classic Khmer roofs with ceremonial pavilions.",
		openingHours: "08:00 AM – 11:00 AM, 02:00 PM – 05:00 PM",
		coordinates: {
			lat: 11.5639,
			lng: 104.9313
		},
		weather: {
			tempC: 32,
			condition: "Warm & Clear",
			humidity: 66,
			bestSeason: "Nov – Feb"
		},
		nearbyRestaurants: [{
			id: "nr-4",
			name: "Malis Restaurant Phnom Penh",
			type: "Restaurant",
			cuisineOrStyle: "Living Cambodian Cuisine",
			priceRange: "$18 – $35",
			rating: 4.8,
			distanceKm: .9,
			imageUrl: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=400&q=80"
		}],
		nearbyHotels: [{
			id: "nh-4",
			name: "Palace Gate Hotel & Residence",
			type: "Hotel",
			cuisineOrStyle: "Heritage Boutique Hotel",
			priceRange: "$110/night",
			rating: 4.8,
			distanceKm: .4,
			imageUrl: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=400&q=80"
		}]
	},
	{
		id: "bokor-national-park",
		name: "Bokor National Park",
		province: "Kampot",
		location: "Kampot, Cambodia",
		category: "Nature",
		tags: [
			"Nature",
			"Adventure",
			"Family Friendly"
		],
		duration: "Full Day",
		bestTime: "Morning",
		highlight: "Cloud Forest",
		entryFee: "Free Entry",
		ticketPriceUsd: 0,
		popularityScore: 89,
		distanceFromCenterKm: 32,
		rating: 4.8,
		reviewCount: 1680,
		imageUrl: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80",
		gallery: ["https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80", "https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=1200&q=80"],
		videoPreviewUrl: "https://www.youtube.com/embed/5_9F0z2mX3k",
		description: "Rising over 1,000 meters above the Gulf of Thailand, Preah Monivong Bokor National Park offers cool misty ridges, Popokvil Waterfall, dramatic cliffside temples, and panoramic coastal views.",
		history: "Established as a cool-weather mountain hill station in the 1920s, Bokor blends atmospheric historic landmarks with protected Elephant Mountain rainforest.",
		openingHours: "06:00 AM – 06:00 PM (Daily)",
		coordinates: {
			lat: 10.6333,
			lng: 104.0167
		},
		weather: {
			tempC: 23,
			condition: "Cool & Misty",
			humidity: 80,
			bestSeason: "Oct – Mar"
		},
		nearbyRestaurants: [{
			id: "nr-5",
			name: "Kampot Riverfront Pepper House",
			type: "Restaurant",
			cuisineOrStyle: "Kampot Pepper Specialties",
			priceRange: "$8 – $18",
			rating: 4.7,
			distanceKm: 18,
			imageUrl: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=400&q=80"
		}],
		nearbyHotels: [{
			id: "nh-5",
			name: "Amber Kampot Riverside",
			type: "Hotel",
			cuisineOrStyle: "Riverside Pool Villas",
			priceRange: "$130/night",
			rating: 4.8,
			distanceKm: 16.5,
			imageUrl: "https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=400&q=80"
		}]
	},
	{
		id: "phnom-kulen-waterfall",
		name: "Phnom Kulen Waterfall",
		province: "Siem Reap",
		location: "Siem Reap, Cambodia",
		category: "Nature",
		tags: [
			"Nature",
			"Adventure",
			"Family Friendly",
			"Culture"
		],
		duration: "Full Day",
		bestTime: "Dry Season",
		highlight: "Sacred Mountain",
		entryFee: "$20/entry",
		ticketPriceUsd: 20,
		popularityScore: 91,
		distanceFromCenterKm: 48,
		rating: 4.7,
		reviewCount: 1940,
		imageUrl: "https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=900&q=80",
		gallery: ["https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=1200&q=80", "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80"],
		videoPreviewUrl: "https://www.youtube.com/embed/5_9F0z2mX3k",
		description: "Cambodia’s most sacred mountain plateau featuring a two-tiered emerald waterfall for swimming, the River of a Thousand Lingas carved into the riverbed, and a hilltop reclining Buddha.",
		history: "In 802 CE, King Jayavarman II proclaimed the birth of the Khmer Empire atop Phnom Kulen, whose sandstone quarries later supplied the stone to build Angkor Wat.",
		openingHours: "07:00 AM – 04:00 PM (Uphill traffic before 11:30 AM)",
		coordinates: {
			lat: 13.5667,
			lng: 104.1167
		},
		weather: {
			tempC: 27,
			condition: "Forest Breeze",
			humidity: 74,
			bestSeason: "Nov – Mar"
		},
		nearbyRestaurants: [{
			id: "nr-6",
			name: "Kulen Bamboo Hammock Kitchen",
			type: "Restaurant",
			cuisineOrStyle: "Grilled Chicken & Papaya Salad",
			priceRange: "$5 – $12",
			rating: 4.6,
			distanceKm: .6,
			imageUrl: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=400&q=80"
		}],
		nearbyHotels: [{
			id: "nh-6",
			name: "Banteay Srei Eco Lodge",
			type: "Hotel",
			cuisineOrStyle: "Countryside Homestay",
			priceRange: "$45/night",
			rating: 4.7,
			distanceKm: 18,
			imageUrl: "https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=400&q=80"
		}]
	},
	{
		id: "phnom-sampeau",
		name: "Phnom Sampeau & Bat Cave",
		province: "Battambang",
		location: "Battambang, Cambodia",
		category: "Culture",
		tags: [
			"Culture",
			"Adventure",
			"Nature"
		],
		duration: "3–4 Hours",
		bestTime: "Sunset",
		highlight: "Hilltop Pagoda",
		entryFee: "$3/entry",
		ticketPriceUsd: 3,
		popularityScore: 86,
		distanceFromCenterKm: 12,
		rating: 4.6,
		reviewCount: 1250,
		imageUrl: "https://images.unsplash.com/photo-1528181304800-259b08848526?auto=format&fit=crop&w=900&q=80",
		gallery: ["https://images.unsplash.com/photo-1528181304800-259b08848526?auto=format&fit=crop&w=1200&q=80", "https://images.unsplash.com/photo-1569154941061-e231b4725ef1?auto=format&fit=crop&w=1200&q=80"],
		videoPreviewUrl: "https://www.youtube.com/embed/5_9F0z2mX3k",
		description: "A dramatic limestone mountain rising above Battambang’s rice fields, crowned with gleaming pagodas and famous for the nightly spectacle of millions of bats streaming out at dusk.",
		history: "Steeped in Khmer folklore about Princess Rumsay Sok and modern Cambodian remembrance, Phnom Sampeau is both a spiritual hilltop and a striking natural wonder.",
		openingHours: "06:00 AM – 07:00 PM (Bat exodus ~5:45 PM)",
		coordinates: {
			lat: 13.0217,
			lng: 103.0992
		},
		weather: {
			tempC: 30,
			condition: "Golden Dusk",
			humidity: 62,
			bestSeason: "Nov – Feb"
		},
		nearbyRestaurants: [{
			id: "nr-7",
			name: "Jaan Bai Social Kitchen",
			type: "Restaurant",
			cuisineOrStyle: "Modern Battambang Flavors",
			priceRange: "$8 – $16",
			rating: 4.8,
			distanceKm: 11.5,
			imageUrl: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=400&q=80"
		}],
		nearbyHotels: [{
			id: "nh-7",
			name: "Maisons Wat Kor",
			type: "Hotel",
			cuisineOrStyle: "Traditional Wooden Stilt Resort",
			priceRange: "$75/night",
			rating: 4.8,
			distanceKm: 9.8,
			imageUrl: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=400&q=80"
		}]
	},
	{
		id: "pub-street-siem-reap",
		name: "Pub Street & Angkor Night Market",
		province: "Siem Reap",
		location: "Siem Reap, Cambodia",
		category: "Nightlife",
		tags: [
			"Nightlife",
			"Local Food",
			"Culture"
		],
		duration: "2–4 Hours",
		bestTime: "Evening",
		highlight: "Street Food & Music",
		entryFee: "Free Entry",
		ticketPriceUsd: 0,
		popularityScore: 90,
		distanceFromCenterKm: .5,
		rating: 4.6,
		reviewCount: 2890,
		imageUrl: "https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=900&q=80",
		gallery: ["https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=1200&q=80"],
		videoPreviewUrl: "https://www.youtube.com/embed/5_9F0z2mX3k",
		description: "Siem Reap’s vibrant pedestrian quarter glowing with lanterns, Khmer street food stalls, artisan craft markets, rooftop cocktail bars, and live acoustic performances.",
		history: "Centered around Old Market (Psar Chas), this lively district grew alongside Angkor tourism into Cambodia’s most famous evening dining and cultural hub.",
		openingHours: "05:00 PM – 02:00 AM (Daily)",
		coordinates: {
			lat: 13.3548,
			lng: 103.8548
		},
		weather: {
			tempC: 27,
			condition: "Warm Evening",
			humidity: 68,
			bestSeason: "Year-round"
		},
		nearbyRestaurants: [{
			id: "nr-8",
			name: "Khmer Grill Street Kitchen",
			type: "Restaurant",
			cuisineOrStyle: "Lok Lak & Num Banh Chok",
			priceRange: "$4 – $10",
			rating: 4.7,
			distanceKm: .1,
			imageUrl: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=400&q=80"
		}],
		nearbyHotels: [{
			id: "nh-8",
			name: "Lub d Siem Reap Boutique",
			type: "Hotel",
			cuisineOrStyle: "Social Boutique Stay",
			priceRange: "$38/night",
			rating: 4.7,
			distanceKm: .4,
			imageUrl: "https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?auto=format&fit=crop&w=400&q=80"
		}]
	},
	{
		id: "kep-crab-market-beach",
		name: "Kep Crab Market & National Park",
		province: "Kep",
		location: "Kep, Cambodia",
		category: "Island",
		tags: [
			"Local Food",
			"Nature",
			"Family Friendly"
		],
		duration: "Half Day",
		bestTime: "Late Afternoon",
		highlight: "Coastal Seafood",
		entryFee: "Free Entry",
		ticketPriceUsd: 0,
		popularityScore: 87,
		distanceFromCenterKm: 2,
		rating: 4.7,
		reviewCount: 1420,
		imageUrl: "https://images.unsplash.com/photo-1519046904884-53103b34b206?auto=format&fit=crop&w=900&q=80",
		gallery: ["https://images.unsplash.com/photo-1519046904884-53103b34b206?auto=format&fit=crop&w=1200&q=80"],
		videoPreviewUrl: "https://www.youtube.com/embed/5_9F0z2mX3k",
		description: "Famous across Southeast Asia for freshly steamed blue swimmer crab cooked with green Kampot peppercorns right by the sea, paired with breezy jungle hiking loops in Kep National Park.",
		history: "Once Cambodia’s glamorous 1950s seaside resort town, Kep retains a peaceful coastal charm loved by food travelers and families.",
		openingHours: "07:00 AM – 09:00 PM (Daily)",
		coordinates: {
			lat: 10.4833,
			lng: 104.2944
		},
		weather: {
			tempC: 29,
			condition: "Sea Breeze",
			humidity: 71,
			bestSeason: "Nov – Apr"
		},
		nearbyRestaurants: [{
			id: "nr-9",
			name: "Kimly Seafood Pavilion",
			type: "Restaurant",
			cuisineOrStyle: "Kampot Pepper Crab",
			priceRange: "$10 – $20",
			rating: 4.8,
			distanceKm: .2,
			imageUrl: "https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=400&q=80"
		}],
		nearbyHotels: [{
			id: "nh-9",
			name: "Knai Bang Chatt Resort",
			type: "Hotel",
			cuisineOrStyle: "Seaside Heritage Villas",
			priceRange: "$145/night",
			rating: 4.9,
			distanceKm: 1.1,
			imageUrl: "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=400&q=80"
		}]
	}
];
var INITIAL_REVIEWS = [
	{
		id: "rev-1",
		attractionId: "angkor-wat",
		author: "Sophea Kem",
		avatarUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=96&q=80",
		rating: 5,
		date: "2 days ago",
		comment: "Arrived at 5:15 AM for sunrise over the reflection pond. The RokMerl crowd tip saved us so much time!",
		photoUrl: "https://images.unsplash.com/photo-1569154941061-e231b4725ef1?auto=format&fit=crop&w=600&q=80",
		status: "approved"
	},
	{
		id: "rev-2",
		attractionId: "angkor-wat",
		author: "Daniel Brooks",
		avatarUrl: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=96&q=80",
		rating: 5,
		date: "1 week ago",
		comment: "Hiring a local licensed guide made the bas-relief stories come alive. Easily the highlight of our Cambodia trip.",
		status: "approved"
	},
	{
		id: "rev-3",
		attractionId: "koh-rong-samloem",
		author: "Amina Patel",
		avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=96&q=80",
		rating: 5,
		date: "5 days ago",
		comment: "Crystal-clear water and zero traffic noise. Sunset on Lazy Beach was unforgettable.",
		status: "approved"
	}
];
var INITIAL_SAVED_PLANS = [{
	id: "plan-siem-reap-3d",
	title: "3-Day Siem Reap Nature & Local Food Escape",
	prompt: "I have 3 days in Siem Reap with a budget of $250. I like nature and local food.",
	province: "Siem Reap",
	daysCount: 3,
	budgetUsd: 250,
	estimatedTotalUsd: 228,
	season: "Dry / Cool (Nov – Feb)",
	interests: [
		"Nature",
		"Local Food",
		"Culture"
	],
	createdAt: "Saved today",
	days: [
		{
			day: 1,
			theme: "Sunrise Heritage & Authentic Khmer Flavors",
			weatherTip: "31°C · Partly Sunny — start at 5:00 AM for cool morning light",
			stops: [
				{
					timeOfDay: "Morning",
					title: "Angkor Wat Sunrise & Inner Galleries",
					type: "Attraction",
					estimatedCostUsd: 37,
					notes: "1-day Angkor Pass + tuk-tuk from town ($15 split/solo).",
					attractionId: "angkor-wat"
				},
				{
					timeOfDay: "Afternoon",
					title: "Khmer Amok Lunch at Chanrey Tree & Lotus Farm Walk",
					type: "Dining",
					estimatedCostUsd: 18,
					notes: "Try traditional Fish Amok and fresh lotus tea."
				},
				{
					timeOfDay: "Evening",
					title: "Pub Street & Angkor Night Market Food Crawl",
					type: "Experience",
					estimatedCostUsd: 16,
					notes: "Sample grilled skewers, Num Banh Chok, and mango sticky rice.",
					attractionId: "pub-street-siem-reap"
				}
			]
		},
		{
			day: 2,
			theme: "Sacred Mountain & Jungle Waterfall",
			weatherTip: "27°C · Forest Breeze — bring swimwear and light hiking sandals",
			stops: [
				{
					timeOfDay: "Morning",
					title: "Phnom Kulen Waterfall & River of a Thousand Lingas",
					type: "Attraction",
					estimatedCostUsd: 45,
					notes: "$20 park entry + shared minivan ($25). Depart by 7:30 AM.",
					attractionId: "phnom-kulen-waterfall"
				},
				{
					timeOfDay: "Afternoon",
					title: "Hammock Lunch at Kulen Bamboo Kitchen",
					type: "Dining",
					estimatedCostUsd: 12,
					notes: "Charcoal-grilled mountain chicken with green papaya salad."
				},
				{
					timeOfDay: "Evening",
					title: "Phare, The Cambodian Circus & Riverside Dinner",
					type: "Experience",
					estimatedCostUsd: 28,
					notes: "World-class Khmer acrobatics supporting local youth."
				}
			]
		},
		{
			day: 3,
			theme: "Countryside Cycling & Coffee Roasters",
			weatherTip: "30°C · Clear Skies — ideal for morning cycling",
			stops: [
				{
					timeOfDay: "Morning",
					title: "Rice Paddy Cycling Tour & Local Morning Market",
					type: "Experience",
					estimatedCostUsd: 22,
					notes: "Explore quiet village trails and taste freshly steamed palm cakes."
				},
				{
					timeOfDay: "Afternoon",
					title: "Specialty Cambodian Coffee & Artisan Souvenirs",
					type: "Dining",
					estimatedCostUsd: 15,
					notes: "Relax at a shaded garden cafe in Wat Bo neighborhood."
				},
				{
					timeOfDay: "Evening",
					title: "Farewell Khmer Tasting Menu",
					type: "Dining",
					estimatedCostUsd: 35,
					notes: "Celebrate your trip with seasonal Siem Reap dishes."
				}
			]
		}
	]
}];
var INITIAL_BUSINESS_SERVICES = [
	{
		id: "srv-1",
		name: "Angkor Sunrise Private Tuk-Tuk & Guide",
		category: "Tour Guide",
		priceUsd: 45,
		unit: "per group",
		available: true
	},
	{
		id: "srv-2",
		name: "Traditional Khmer Amok Tasting Dinner",
		category: "Restaurant",
		priceUsd: 24,
		unit: "per guest",
		available: true
	},
	{
		id: "srv-3",
		name: "Garden Pool Villa (Breakfast Included)",
		category: "Homestay",
		priceUsd: 68,
		unit: "per night",
		available: true
	},
	{
		id: "srv-4",
		name: "Airport to Siem Reap Private SUV Transfer",
		category: "Transportation",
		priceUsd: 35,
		unit: "per trip",
		available: true
	}
];
var INITIAL_BUSINESS_BOOKINGS = [
	{
		id: "bk-101",
		guestName: "Elena Vance",
		serviceName: "Angkor Sunrise Private Tuk-Tuk & Guide",
		date: "2026-12-02",
		guests: 2,
		totalUsd: 45,
		status: "pending"
	},
	{
		id: "bk-102",
		guestName: "Marcus Chen",
		serviceName: "Garden Pool Villa (Breakfast Included)",
		date: "2026-12-04",
		guests: 3,
		totalUsd: 204,
		status: "confirmed"
	},
	{
		id: "bk-103",
		guestName: "Sophea Kem",
		serviceName: "Traditional Khmer Amok Tasting Dinner",
		date: "2026-12-05",
		guests: 4,
		totalUsd: 96,
		status: "pending"
	},
	{
		id: "bk-104",
		guestName: "Lucas Meyer",
		serviceName: "Airport to Siem Reap Private SUV Transfer",
		date: "2026-11-28",
		guests: 2,
		totalUsd: 35,
		status: "completed"
	}
];
var INITIAL_ADMIN_BUSINESSES = [
	{
		id: "ab-1",
		name: "Chanrey Tree Khmer Kitchen",
		owner: "Vanna Sok",
		type: "Restaurant",
		province: "Siem Reap",
		status: "active",
		rating: 4.8,
		monthlyViews: 4280
	},
	{
		id: "ab-2",
		name: "Sol Beach Eco Bungalows",
		owner: "Rithy Pich",
		type: "Hotel",
		province: "Preah Sihanouk",
		status: "active",
		rating: 4.8,
		monthlyViews: 3150
	},
	{
		id: "ab-3",
		name: "Kampot Pepper Roastery Cafe",
		owner: "Nary Chhim",
		type: "Coffee Shop",
		province: "Kampot",
		status: "pending",
		rating: 4.9,
		monthlyViews: 920
	},
	{
		id: "ab-4",
		name: "Angkor Heritage Licensed Guides",
		owner: "Bora Chea",
		type: "Tour Guide",
		province: "Siem Reap",
		status: "pending",
		rating: 4.9,
		monthlyViews: 1540
	}
];
var INITIAL_ADMIN_REPORTS = [
	{
		id: "rep-1",
		targetType: "Review",
		targetName: "Angkor Wat — Spam promotional link",
		reason: "Off-topic advertisement",
		reportedBy: "Dara Chan",
		date: "2026-11-25",
		status: "open"
	},
	{
		id: "rep-2",
		targetType: "Attraction",
		targetName: "Phnom Kulen Waterfall — Ticket update",
		reason: "Opening hour adjustment request",
		reportedBy: "Local Guide Team",
		date: "2026-11-24",
		status: "open"
	},
	{
		id: "rep-3",
		targetType: "Business",
		targetName: "Kep Express Van Service",
		reason: "Outdated contact number",
		reportedBy: "Amina Patel",
		date: "2026-11-20",
		status: "resolved"
	}
];
var UNIQUE_FEATURES = [
	{
		id: "smart-local-picks",
		title: "Smart AI Itinerary Builder",
		description: "Tell us your budget, days, and travel style — our AI generates a personalized day-by-day Cambodia trip plan in seconds."
	},
	{
		id: "transparent-travel-info",
		title: "Interactive Map & Local Insights",
		description: "Explore attractions with live weather, history, ticket prices, opening hours, and nearby restaurants and hotels."
	},
	{
		id: "seasonal-guidance",
		title: "Best-Time Travel Guidance",
		description: "Plan around sunrise crowds at Angkor Wat, calm island ferries in Koh Rong, and cool misty mornings on Bokor Mountain."
	},
	{
		id: "multi-province-planning",
		title: "Verified Local Businesses",
		description: "Connect directly with Cambodian restaurants, boutique homestays, coffee shops, tour guides, and trusted transport."
	}
];
var FEATURE_COLLAGE_IMAGES = {
	mainCity: "https://images.unsplash.com/photo-1508804185872-d7badad00f7d?auto=format&fit=crop&w=1000&q=80",
	insetTower: "https://images.unsplash.com/photo-1540611025311-01df3cef54b5?auto=format&fit=crop&w=700&q=80"
};
var CUSTOMER_TESTIMONIALS = [
	{
		id: "t-1",
		name: "Sophea Kem",
		location: "Phnom Penh, Cambodia",
		rating: 5,
		quote: "RokMerl helped our family plan a weekend in Kampot and Bokor National Park. Every spot recommended was breathtaking and easy to reach.",
		avatarUrl: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=160&q=80"
	},
	{
		id: "t-2",
		name: "Daniel Brooks",
		location: "United Kingdom",
		rating: 5,
		quote: "I typed \"3 days in Siem Reap with $250 for nature and local food\" and got an unforgettable sunrise + Kulen waterfall itinerary in seconds.",
		avatarUrl: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=160&q=80"
	},
	{
		id: "t-3",
		name: "Dara Chan",
		location: "Siem Reap, Cambodia",
		rating: 5,
		quote: "Had an amazing experience discovering Cambodia with RokMerl! From Angkor Wat to Koh Rong Samloem, every recommendation was spot on. Highly recommend!",
		avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=160&q=80"
	},
	{
		id: "t-4",
		name: "Amina Patel",
		location: "Singapore",
		rating: 5,
		quote: "Filtering by province and seeing nearby Khmer restaurants right on the attraction page made planning our 5-day route effortless.",
		avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&q=80"
	},
	{
		id: "t-5",
		name: "Sokha Mean",
		location: "Battambang, Cambodia",
		rating: 5,
		quote: "Love seeing Cambodian destinations showcased so clearly with best visiting times, weather tips, and entry details all in one place.",
		avatarUrl: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=160&q=80"
	}
];
// app/composables/useTourismStore.ts
var DEFAULT_PROFILE_IMAGE = "/icons/profile.png";
function useTourismStore() {
	const attractions = useState("rokmerl-attractions", () => [...RECOMMENDED_ATTRACTIONS]);
	const favoriteIds = useState("rokmerl-favorites", () => ["angkor-wat", "koh-rong-samloem"]);
	const reviews = useState("rokmerl-reviews", () => [...INITIAL_REVIEWS]);
	const savedPlans = useState("rokmerl-saved-plans", () => [...INITIAL_SAVED_PLANS]);
	const userCookie = useCookie("auth_user", {
		sameSite: "lax",
		default: () => null
	});
	const currentUser = useState("rokmerl-user", () => userCookie.value ? mapAuthUserToStoreUser(userCookie.value) : null);
	const businessServices = useState("rokmerl-biz-services", () => [...INITIAL_BUSINESS_SERVICES]);
	const businessBookings = useState("rokmerl-biz-bookings", () => [...INITIAL_BUSINESS_BOOKINGS]);
	const adminBusinesses = useState("rokmerl-admin-businesses", () => [...INITIAL_ADMIN_BUSINESSES]);
	const adminReports = useState("rokmerl-admin-reports", () => [...INITIAL_ADMIN_REPORTS]);
	function isFavorite(id) {
		return favoriteIds.value.includes(id);
	}
	function toggleFavorite(id) {
		if (favoriteIds.value.includes(id)) favoriteIds.value = favoriteIds.value.filter((item) => item !== id);
		else favoriteIds.value = [...favoriteIds.value, id];
	}
	function getAttractionById(id) {
		return attractions.value.find((item) => item.id === id);
	}
	function getReviewsForAttraction(attractionId) {
		return reviews.value.filter((rev) => rev.attractionId === attractionId);
	}
	function addReview(payload) {
		const newReview = {
			id: `rev-${Date.now()}`,
			attractionId: payload.attractionId,
			author: currentUser.value?.name ?? "Guest Traveler",
			avatarUrl: currentUser.value?.avatarUrl || "/icons/profile.png",
			rating: payload.rating,
			date: "Just now",
			comment: payload.comment,
			photoUrl: payload.photoUrl?.trim() || void 0,
			status: "approved"
		};
		reviews.value = [newReview, ...reviews.value];
	}
	function saveTripPlan(plan) {
		savedPlans.value = [plan, ...savedPlans.value];
	}
	function removeTripPlan(id) {
		savedPlans.value = savedPlans.value.filter((plan) => plan.id !== id);
	}
	function mapAuthUserToStoreUser(user) {
		const normalizedType = user.user_type?.toLowerCase();
		const normalizedRoles = (user.roles ?? []).map((r) => r.toLowerCase());
		let role = "tourist";
		if (normalizedType === "admin" || normalizedRoles.includes("admin")) role = "admin";
		else if (normalizedType === "business_owner" || normalizedType === "business" || normalizedRoles.includes("business") || normalizedRoles.includes("business owner")) role = "business";
		return {
			id: user.id,
			name: user.name,
			email: user.email,
			phone: user.phone,
			status: user.status,
			role,
			roles: user.roles,
			avatarUrl: user.avatarUrl || "/icons/profile.png"
		};
	}
	function setAuthUser(user) {
		currentUser.value = mapAuthUserToStoreUser(user);
	}
	function loginMock(name, email, role) {
		currentUser.value = {
			name: name.trim() || "RokMerl Traveler",
			email: email.trim() || "traveler@rokmerl.kh",
			role,
			avatarUrl: DEFAULT_PROFILE_IMAGE
		};
	}
	function logoutMock() {
		currentUser.value = null;
		useCookie("access_token").value = null;
		useCookie("token_type").value = null;
		useCookie("auth_user").value = null;
	}
	return {
		attractions,
		favoriteIds,
		reviews,
		savedPlans,
		currentUser,
		businessServices,
		businessBookings,
		adminBusinesses,
		adminReports,
		isFavorite,
		toggleFavorite,
		getAttractionById,
		getReviewsForAttraction,
		addReview,
		saveTripPlan,
		removeTripPlan,
		setAuthUser,
		loginMock,
		logoutMock
	};
}
// app/enums/role.ts
var UserType = /* @__PURE__ */ function(UserType) {
	UserType["USER"] = "user";
	UserType["BUSINESS_OWNER"] = "business_owner";
	UserType["ADMIN"] = "admin";
	return UserType;
}({});
// app/composables/useAuth.ts
function stripPermissionsForCookie(user) {
	const { permissions: _, ...cookieSafeUser } = user;
	return cookieSafeUser;
}
function useAuth() {
	const config = /* @__PURE__ */ useRuntimeConfig();
	const store = useTourismStore();
	const accessToken = useCookie("access_token", {
		sameSite: "lax",
		default: () => null
	});
	const tokenType = useCookie("token_type", {
		sameSite: "lax",
		default: () => "Bearer"
	});
	const userCookie = useCookie("auth_user", {
		sameSite: "lax",
		default: () => null
	});
	const permissions = useState("auth_permissions", () => ({}));
	const permissionsLoaded = useState("auth_permissions_loaded", () => false);
	if (userCookie.value && !store.currentUser.value) store.setAuthUser(userCookie.value);
	const isAuthenticated = computed(() => Boolean(accessToken.value));
	function getApiBase() {
		return String(config.public.apiBase || "").replace(/\/+$/, "");
	}
	function getAuthHeaders() {
		const headers = {
			Accept: "application/json",
			"Content-Type": "application/json"
		};
		if (accessToken.value) headers.Authorization = `${tokenType.value || "Bearer"} ${accessToken.value}`;
		return headers;
	}
	async function login(payload) {
		const response = await $fetch$1(`${getApiBase()}/auth/login`, {
			method: "POST",
			headers: {
				Accept: "application/json",
				"Content-Type": "application/json"
			},
			body: {
				email: payload.email.trim(),
				password: payload.password
			}
		});
		if (!response.success || !response.token?.accessToken) throw new Error(response.message || "Login failed. Please try again.");
		accessToken.value = response.token.accessToken;
		tokenType.value = response.token.tokenType || "Bearer";
		userCookie.value = stripPermissionsForCookie(response.data);
		store.setAuthUser(response.data);
		if (response.data.permissions) {
			permissions.value = response.data.permissions;
			permissionsLoaded.value = true;
		} else await fetchMe();
		return response;
	}
	async function register(payload) {
		const response = await $fetch$1(`${getApiBase()}/auth/register`, {
			method: "POST",
			headers: {
				Accept: "application/json",
				"Content-Type": "application/json"
			},
			body: {
				name: payload.name.trim(),
				email: payload.email.trim(),
				password: payload.password,
				password_confirmation: payload.password_confirmation,
				phone: payload.phone.trim(),
				user_type: payload.user_type
			}
		});
		if (!response.success) throw new Error(response.message || "Registration failed. Please try again.");
		if (response.token?.accessToken) {
			accessToken.value = response.token.accessToken;
			tokenType.value = response.token.tokenType || "Bearer";
		}
		if (response.data) {
			userCookie.value = stripPermissionsForCookie(response.data);
			store.setAuthUser(response.data);
			if (response.data.permissions) {
				permissions.value = response.data.permissions;
				permissionsLoaded.value = true;
			} else if (response.token?.accessToken) await fetchMe();
		}
		return response;
	}
	async function fetchMe() {
		if (!accessToken.value) return null;
		try {
			const response = await $fetch$1(`${getApiBase()}/me`, {
				method: "GET",
				headers: getAuthHeaders()
			});
			if (response?.data) {
				userCookie.value = stripPermissionsForCookie(response.data);
				permissions.value = response.data.permissions ?? {};
				permissionsLoaded.value = true;
				store.setAuthUser(response.data);
				return response.data;
			}
			return userCookie.value;
		} catch (err) {
			const status = err;
			if (status?.statusCode === 401 || status?.status === 401) clearSession();
			return userCookie.value;
		}
	}
	async function updateMe(payload) {
		const returnedUser = (await $fetch$1(`${getApiBase()}/update-me`, {
			method: "PUT",
			headers: getAuthHeaders(),
			body: payload
		}))?.data;
		if (returnedUser && typeof returnedUser === "object" && !Array.isArray(returnedUser) && typeof returnedUser.name === "string" && returnedUser.name.length > 0) {
			const merged = {
				...userCookie.value ?? {},
				...returnedUser
			};
			userCookie.value = stripPermissionsForCookie(merged);
			if (returnedUser.permissions) {
				permissions.value = returnedUser.permissions;
				permissionsLoaded.value = true;
			}
			store.setAuthUser(merged);
			return merged;
		}
		return await fetchMe();
	}
	async function updatePassword(payload) {
		await $fetch$1(`${getApiBase()}/update-password`, {
			method: "PUT",
			headers: getAuthHeaders(),
			body: payload
		});
	}
	function clearSession() {
		accessToken.value = null;
		tokenType.value = "Bearer";
		userCookie.value = null;
		permissions.value = {};
		permissionsLoaded.value = false;
		store.logoutMock();
	}
	async function logout() {
		try {
			if (accessToken.value) await $fetch$1(`${getApiBase()}/logout`, {
				method: "GET",
				headers: getAuthHeaders()
			});
		} finally {
			clearSession();
		}
	}
	function resolveRedirectPath(user) {
		const normalizedType = user.user_type?.toLowerCase();
		const normalizedRoles = (user.roles ?? []).map((r) => r.toLowerCase());
		if (normalizedType === UserType.ADMIN || normalizedRoles.includes("admin")) return "/explore";
		if (normalizedType === UserType.BUSINESS_OWNER || normalizedType === "business" || normalizedRoles.includes("business") || normalizedRoles.includes("business owner")) return "/business";
		return "/profile";
	}
	function extractError(err) {
		const fetchErr = err;
		const payload = fetchErr?.data;
		const fieldErrors = {};
		if (payload?.errors) {
			for (const [key, messages] of Object.entries(payload.errors)) if (messages?.[0]) fieldErrors[key] = messages[0];
		}
		return {
			message: payload?.message || fetchErr?.message || fetchErr?.statusMessage || "Unable to sign in. Please check your credentials and try again.",
			fieldErrors
		};
	}
	return {
		accessToken,
		tokenType,
		user: userCookie,
		permissions,
		permissionsLoaded,
		isAuthenticated,
		getAuthHeaders,
		login,
		register,
		fetchMe,
		updateMe,
		updatePassword,
		logout,
		resolveRedirectPath,
		extractError
	};
}
// app/app.vue?vue&type=script&setup=true&lang.ts
var app_vue_vue_type_script_setup_true_lang_default = /*@__PURE__*/ defineComponent({
	__name: "app",
	__ssrInlineRender: true,
	setup(__props) {
		const { preference } = useTheme();
		useAuth();
		useHead({
			htmlAttrs: { class: computed(() => preference.value === "dark" ? "dark" : "") },
			script: [{
				innerHTML: `(function(){try{var m=document.cookie.match(/(?:^|; )theme=([^;]*)/);var t=m?decodeURIComponent(m[1]):'system';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){}})();`,
				tagPosition: "head"
			}]
		});
		return (_ctx, _push, _parent, _attrs) => {
			_push(ssrRenderComponent(page_default, _attrs, null, _parent));
		};
	}
});
// app/app.vue
var _sfc_setup$2 = app_vue_vue_type_script_setup_true_lang_default.setup;
app_vue_vue_type_script_setup_true_lang_default.setup = (props, ctx) => {
	const ssrContext = useSSRContext();
	(ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("app.vue");
	return _sfc_setup$2 ? _sfc_setup$2(props, ctx) : void 0;
};
var app_default = app_vue_vue_type_script_setup_true_lang_default;
// node_modules/nuxt/dist/app/components/nuxt-error-page.vue
var _sfc_main$1 = {
	__name: "nuxt-error-page",
	__ssrInlineRender: true,
	props: { error: Object },
	setup(__props) {
		const _error = __props.error;
		const status = Number(_error.statusCode || 500);
		const is404 = status === 404;
		const statusText = _error.statusMessage ?? (is404 ? "Page Not Found" : "Internal Server Error");
		const description = _error.message || _error.toString();
		const stack = void 0;
		const _Error404 = defineAsyncComponent(() => import('../build/error-404-DnHaVENR.mjs'));
		const _Error = defineAsyncComponent(() => import('../build/error-500-DWb3RDRs.mjs'));
		const ErrorTemplate = is404 ? _Error404 : _Error;
		return (_ctx, _push, _parent, _attrs) => {
			_push(ssrRenderComponent(unref(ErrorTemplate), mergeProps({
				status: unref(status),
				statusText: unref(statusText),
				statusCode: unref(status),
				statusMessage: unref(statusText),
				description: unref(description),
				stack: unref(stack)
			}, _attrs), null, _parent));
		};
	}
};
var _sfc_setup$1 = _sfc_main$1.setup;
_sfc_main$1.setup = (props, ctx) => {
	const ssrContext = useSSRContext();
	(ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("../node_modules/nuxt/dist/app/components/nuxt-error-page.vue");
	return _sfc_setup$1 ? _sfc_setup$1(props, ctx) : void 0;
};
// virtual:nuxt:node_modules%2F.cache%2Fnuxt%2F.nuxt%2Fisland-renderer.mjs
var IslandRenderer = () => null;
// node_modules/nuxt/dist/app/components/nuxt-root.vue
var _sfc_main = {
	__name: "nuxt-root",
	__ssrInlineRender: true,
	setup(__props) {
		const nuxtApp = useNuxtApp();
		nuxtApp.deferHydration();
		nuxtApp.ssrContext.url;
		const SingleRenderer = false;
		provide(PageRouteSymbol, useRoute$1());
		nuxtApp.hooks.callHookWith((hooks) => hooks.map((hook) => hook()), "vue:setup", []);
		const error = /* @__PURE__ */ useError();
		const abortRender = error.value && !nuxtApp.ssrContext.error;
		function invokeAppErrorHandler(err, target, info) {
			const errorHandler = nuxtApp.vueApp.config.errorHandler;
			if (errorHandler && !errorHandler.__nuxt_default) try {
				errorHandler(err, target, info);
			} catch (handlerError) {
				console.error("[nuxt] Error in `app.config.errorHandler`", handlerError);
			}
		}
		onErrorCaptured((err, target, info) => {
			nuxtApp.hooks.callHook("vue:error", err, target, info)?.catch((hookError) => console.error("[nuxt] Error in `vue:error` hook", hookError));
			{
				const p = nuxtApp.runWithContext(() => showError(createErrorFromThrown(err, {
					route: nuxtApp._route
				})));
				onServerPrefetch(() => p);
				invokeAppErrorHandler(err, target, info);
				return false;
			}
		});
		const islandContext = nuxtApp.ssrContext.islandContext;
		return (_ctx, _push, _parent, _attrs) => {
			ssrRenderSuspense(_push, {
				default: () => {
					if (unref(abortRender)) _push(`<div></div>`);
					else if (unref(error)) _push(ssrRenderComponent(unref(_sfc_main$1), { error: unref(error) }, null, _parent));
					else if (unref(islandContext)) _push(ssrRenderComponent(unref(IslandRenderer), { context: unref(islandContext) }, null, _parent));
					else if (unref(SingleRenderer)) ssrRenderVNode(_push, createVNode(resolveDynamicComponent(unref(SingleRenderer)), null, null), _parent);
					else _push(ssrRenderComponent(unref(app_default), null, null, _parent));
				},
				_: 1
			});
		};
	}
};
var _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
	const ssrContext = useSSRContext();
	(ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("../node_modules/nuxt/dist/app/components/nuxt-root.vue");
	return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
// node_modules/nuxt/dist/app/entry.js
var entry$1 = async function createNuxtAppServer(ssrContext) {
	const vueApp = createApp(_sfc_main);
	const nuxt = createNuxtApp({
		vueApp,
		ssrContext
	});
	try {
		await applyPlugins(nuxt, virtual_nuxt_node_modules_2F_cache_2Fnuxt_2F_nuxt_2Fplugins_server_default);
		await nuxt.hooks.callHook("app:created", vueApp);
	} catch (error) {
		await nuxt.hooks.callHook("app:error", error);
		nuxt.payload.error ||= createErrorFromThrown(error, { route: nuxt._route });
	}
	if (ssrContext && (ssrContext["~renderResponse"] || ssrContext._renderResponse)) throw new Error("skipping render");
	return vueApp;
};
var entry_default = ((ssrContext) => entry$1(ssrContext));

const entry = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
	__proto__: null,
	default: entry_default
}, Symbol.toStringTag, { value: 'Module' }));

export { $fetch$1 as $, BUSINESS_TYPES as B, CUSTOMER_TESTIMONIALS as C, FEATURE_COLLAGE_IMAGES as F, HERO_AVATARS as H, UserType as U, VIBE_TAGS as V, useAuth as a, useRoute$1 as b, useTourismStore as c, useRouter as d, useRuntimeConfig as e, UNIQUE_FEATURES as f, useState as g, useTheme as h, isAbsoluteHref as i, encodeRoutePath as j, isRootedPath as k, useNuxtApp as l, nuxtLinkDefaults as m, navigateTo as n, entry as o, resolveRouteObject as r, sanitizeAnchorHref as s, tryUseNuxtApp as t, useHead as u, vforBound as v };
//# sourceMappingURL=entry.mjs.map
