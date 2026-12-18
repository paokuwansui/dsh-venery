window.__ModuleLoader__.load({
  id: 'dsh-venery',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    return globalThis.__VENERY_CLIENT_FACTORY__.createClientPlugin(React, ReactDOM)
  }
})
"use strict";
var __VENERY_CLIENT_FACTORY__ = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/client/index.tsx
  var index_exports = {};
  __export(index_exports, {
    createClientPlugin: () => createClientPlugin
  });

  // src/client/react.ts
  var bound = null;
  var boundDom = null;
  function bindReact(react, reactDom) {
    bound = react;
    boundDom = reactDom;
  }
  function api() {
    if (bound === null) throw new Error("React \u5C1A\u672A\u7ED1\u5B9A\uFF1BcreateClientPlugin \u5FC5\u987B\u5148\u6267\u884C");
    return bound;
  }
  function baseComponent() {
    return api().Component;
  }
  var Fragment = Symbol.for("dsh-venery.fragment");
  function h(type, props, ...children) {
    const resolved = type === Fragment ? api().Fragment : type;
    const create = api().createElement;
    return create(resolved, props ?? null, ...children);
  }
  function useState(initial) {
    return api().useState(initial);
  }
  function useEffect(effect, deps) {
    api().useEffect(effect, deps);
  }
  function useMemo(factory, deps) {
    return api().useMemo(factory, deps);
  }
  function useCallback(callback, deps) {
    return api().useCallback(callback, deps);
  }
  function useRef(initial) {
    return api().useRef(initial);
  }
  function useSyncExternalStore(subscribe, getSnapshot) {
    return api().useSyncExternalStore(subscribe, getSnapshot);
  }

  // src/client/styles.ts
  var GLOBAL_CSS = `
.venery-root {
  /* deep-space command deck tokens */
  --v-bg-void: #02050a;
  --v-bg-hull: #060d15;
  --v-bg-panel: #081520;
  --v-bg-panel-alt: #0b1c29;
  --v-bg-elevated: #0e2232;
  --v-bg-inset: #040b12;
  --v-bg-overlay: rgba(4, 11, 18, 0.94);
  --v-line-soft: rgba(100, 190, 226, 0.08);
  --v-line: rgba(100, 190, 226, 0.16);
  --v-line-strong: rgba(66, 232, 255, 0.46);
  --v-accent: #42e8ff;
  --v-accent-2: #e879f9;
  --v-accent-hot: #7af6ff;
  --v-accent-dim: rgba(66, 232, 255, 0.10);
  --v-accent-glow: rgba(66, 232, 255, 0.24);
  --v-info: #6c8cff;
  --v-human: #ff63d8;
  --v-success: #39e6a2;
  --v-warning: #ffb648;
  --v-danger: #ff5f7e;
  --v-critical: #ff3d68;
  --v-task: #b38cff;
  --v-text: #eaf8ff;
  --v-text-2: #b6cedd;
  --v-text-3: #7891a4;
  --v-text-disabled: #4b6070;
  /* legacy aliases used by existing rules */
  --v-bg: var(--v-bg-void);
  --v-bg-2: var(--v-bg-hull);
  --v-surface: rgba(8, 21, 32, 0.97);
  --v-surface-2: rgba(11, 28, 41, 0.97);
  --v-glass: rgba(4, 11, 18, 0.90);
  --v-muted: var(--v-text-3);
  --v-warn: var(--v-warning);
  --v-ok: var(--v-success);
  --v-font-ui: "Inter", "Noto Sans SC", "Microsoft YaHei UI", "PingFang SC", system-ui, sans-serif;
  --v-font-mono: "Fira Code", "JetBrains Mono", "Cascadia Code", "SFMono-Regular", ui-monospace, Consolas, monospace;
  --v-mono: var(--v-font-mono);
  --v-font-display: "Rajdhani", "Barlow Condensed", "Noto Sans SC", "Inter", system-ui, sans-serif;
  --v-space-1: 2px; --v-space-2: 4px; --v-space-3: 6px; --v-space-4: 8px;
  --v-space-5: 12px; --v-space-6: 16px; --v-space-7: 20px; --v-space-8: 24px;
  --v-radius-xs: 2px; --v-radius-sm: 4px; --v-radius-md: 6px; --v-radius-lg: 8px;
  --v-control-sm: 28px; --v-control: 32px; --v-control-lg: 36px; --v-topbar: 56px;
  --v-shadow-panel: 0 10px 28px rgba(0,0,0,.38), inset 0 1px 0 rgba(255,255,255,.025);
  --v-shadow-overlay: 0 18px 48px rgba(0,0,0,.58), 0 0 0 1px rgba(66,232,255,.06);
  --v-glow-accent: 0 0 12px rgba(66,232,255,.22);
  --v-focus-ring: 0 0 0 1px var(--v-bg-void), 0 0 0 3px rgba(66,232,255,.60);
  --v-ease: cubic-bezier(.2,.8,.2,1);
  --v-duration-fast: 120ms; --v-duration: 180ms; --v-duration-slow: 240ms;
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  color: var(--v-text);
  font: 400 12px/1.55 var(--v-font-ui);
  font-variant-numeric: tabular-nums;
  background:
    radial-gradient(1200px 600px at 18% -10%, rgba(34, 211, 238, 0.10), transparent 60%),
    radial-gradient(900px 500px at 110% 10%, rgba(232, 121, 249, 0.07), transparent 55%),
    radial-gradient(800px 700px at 50% 120%, rgba(56, 189, 248, 0.06), transparent 60%),
    linear-gradient(180deg, #04080e 0%, #050c14 48%, #03070c 100%);
  font-family: Inter, "Noto Sans SC", system-ui, -apple-system, sans-serif;
}
.venery-root::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(rgba(56, 189, 248, 0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(56, 189, 248, 0.035) 1px, transparent 1px);
  background-size: 44px 44px;
  mask-image: radial-gradient(ellipse at 50% 40%, rgba(0,0,0,0.9), transparent 78%);
  z-index: 0;
}
.venery-root::after {
  content: "";
  position: absolute;
  inset: -40% 0;
  pointer-events: none;
  background: linear-gradient(180deg, transparent 0%, rgba(34, 211, 238, 0.045) 48%, transparent 52%);
  height: 40%;
  animation: v-scan 9s linear infinite;
  z-index: 0;
  opacity: 0.65;
}
.venery-root > * { position: relative; z-index: 1; }
.venery-root *, .venery-root *::before, .venery-root *::after { box-sizing: border-box; }
.venery-root button { font: inherit; color: inherit; }
.venery-root h1, .venery-root h2, .venery-root h3, .venery-root h4, .venery-root p { margin: 0; }
.venery-root ::selection { background: rgba(34, 211, 238, 0.28); color: #f2fcff; }

@keyframes v-scan { from { transform: translateY(-20%); } to { transform: translateY(360%); } }
@keyframes v-pulse { 0%, 100% { opacity: 0.35; transform: scale(0.9); } 50% { opacity: 1; transform: scale(1.15); } }
@keyframes v-flow { from { background-position: 0 0; } to { background-position: 60px 0; } }
@keyframes v-flicker { 0%, 100% { opacity: 1; } 92% { opacity: 1; } 93% { opacity: 0.55; } 95% { opacity: 1; } }

.v-banner { display: flex; align-items: center; gap: 8px; padding: 4px 14px; font-size: 11px;
  letter-spacing: 0.06em; text-transform: uppercase; color: var(--v-warn);
  background: linear-gradient(90deg, rgba(251, 191, 36, 0.16), rgba(251, 191, 36, 0.02));
  border-bottom: 1px solid rgba(251, 191, 36, 0.28); }
.v-banner[data-kind="error"] { color: var(--v-danger); border-bottom-color: rgba(251, 113, 133, 0.35);
  background: linear-gradient(90deg, rgba(251, 113, 133, 0.18), rgba(251, 113, 133, 0.02)); }

.v-top-wrap { position: relative; flex: none; }
.v-recovery-bubble {
  position: absolute; z-index: 80; left: 12px; top: calc(var(--v-topbar) + 7px);
  display: flex; align-items: flex-start; gap: 7px;
  max-width: 236px; padding: 6px 10px 6px 9px;
  border: 1px solid rgba(251, 191, 36, 0.28); border-left: 2px solid var(--v-warn);
  border-radius: 2px 9px 9px 9px;
  background: linear-gradient(180deg, rgba(24, 19, 8, 0.97), rgba(7, 13, 20, 0.97));
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.42), 0 0 0 1px rgba(251, 191, 36, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.04);
  color: #ffe6ad; font-size: 10.5px; line-height: 1.4; pointer-events: none;
  transform-origin: left top; animation: v-recovery-pop 180ms ease-out both;
}
.v-recovery-bubble::after {
  content: ""; position: absolute; left: 16px; top: -5px; width: 8px; height: 8px;
  background: rgb(24, 19, 8); border-left: 1px solid rgba(251, 191, 36, 0.28);
  border-top: 1px solid rgba(251, 191, 36, 0.28); transform: rotate(45deg);
}
.v-recovery-bubble-dot {
  width: 5px; height: 5px; border-radius: 50%; flex: none; margin-top: 4px;
  background: var(--v-warn); box-shadow: 0 0 7px rgba(251, 191, 36, 0.65);
  animation: v-live-dot 1.4s ease-in-out infinite;
}
.v-recovery-bubble-text { min-width: 0; overflow-wrap: anywhere; }
@keyframes v-recovery-pop {
  from { opacity: 0; transform: translateY(-7px) scaleY(0.78); }
  to { opacity: 1; transform: translateY(0) scaleY(1); }
}

.v-top { display: flex; align-items: center; gap: 8px; padding: 0 14px; flex-wrap: nowrap; height: var(--v-topbar);
  border-bottom: 1px solid var(--v-line);
  background: linear-gradient(180deg, rgba(8, 20, 32, 0.95), rgba(6, 15, 25, 0.7));
  backdrop-filter: blur(10px);
  box-shadow: 0 1px 0 rgba(34, 211, 238, 0.12), 0 14px 32px rgba(0, 0, 0, 0.35); }
.v-brand { display: flex; align-items: center; gap: 9px; margin-right: 4px; min-width: 168px; }
.v-brand-mark { width: 30px; height: 30px; flex: none; display: grid; place-items: center;
  clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
  background: linear-gradient(140deg, rgba(34, 211, 238, 0.28), rgba(232, 121, 249, 0.16));
  border: 1px solid rgba(34, 211, 238, 0.5); box-shadow: 0 0 18px rgba(34, 211, 238, 0.35); }
.v-brand-mark span { font-family: var(--v-mono); font-weight: 700; font-size: 14px; color: #eafcff;
  text-shadow: 0 0 10px rgba(34, 211, 238, 0.9); }
.v-brand-text { display: flex; flex-direction: column; gap: 0; }
.v-brand strong { font-size: 16px; letter-spacing: 0.24em; color: #eafcff;
  text-shadow: 0 0 14px rgba(34, 211, 238, 0.45); }
.v-brand-text span { color: var(--v-muted); font-size: 10px; letter-spacing: 0.2em; text-transform: uppercase; }
.v-clock { font-family: var(--v-mono); font-size: 11px; color: var(--v-accent);
  padding: 2px 8px; border: 1px solid rgba(34, 211, 238, 0.28); border-radius: 3px;
  background: rgba(34, 211, 238, 0.06); letter-spacing: 0.1em; }
.v-group { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.v-label { color: var(--v-muted); font-size: 10px; letter-spacing: 0.18em; text-transform: uppercase; }
.v-chip { display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 4px;
  border: 1px solid var(--v-line); background: linear-gradient(180deg, rgba(13, 32, 48, 0.9), rgba(8, 20, 32, 0.9));
  color: var(--v-muted); font-size: 10.5px; letter-spacing: 0.04em; }
.v-chip strong { color: var(--v-accent); font-family: var(--v-mono); font-weight: 600;
  font-variant-numeric: tabular-nums; text-shadow: 0 0 8px rgba(34, 211, 238, 0.4); }
.v-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--v-muted); }
.v-dot[data-live="true"] { background: var(--v-ok); box-shadow: 0 0 10px rgba(52, 211, 153, 0.9);
  animation: v-pulse 1.8s ease-in-out infinite; }
.v-spacer { flex: 1; }

.v-btn { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  height: var(--v-control); padding: 0 12px; border: 1px solid var(--v-line); border-radius: 3px;
  background: linear-gradient(180deg, rgba(13, 34, 51, 0.9), rgba(7, 18, 29, 0.9));
  color: var(--v-text); cursor: pointer; font-size: 11.5px; letter-spacing: 0.04em; white-space: nowrap;
  transition: border-color 0.14s, box-shadow 0.14s, color 0.14s, background 0.14s; }
.v-btn:hover:not(:disabled) { border-color: rgba(34, 211, 238, 0.65); color: #f2fdff;
  box-shadow: 0 0 0 1px rgba(34, 211, 238, 0.18), 0 0 18px rgba(34, 211, 238, 0.22) inset; }
.v-btn:focus-visible { outline: 1px solid var(--v-accent); outline-offset: 2px; }
.v-btn:disabled { opacity: 0.42; cursor: not-allowed; }
.v-btn[data-variant="primary"] { border-color: rgba(34, 211, 238, 0.55); color: #eafcff;
  background: linear-gradient(180deg, rgba(23, 78, 99, 0.85), rgba(11, 38, 54, 0.9));
  box-shadow: 0 0 16px rgba(34, 211, 238, 0.18) inset; }
.v-btn[data-variant="primary"]:hover:not(:disabled) { box-shadow: 0 0 22px rgba(34, 211, 238, 0.4); }
.v-btn[data-variant="danger"] { border-color: rgba(251, 113, 133, 0.5); color: #ffd9df;
  background: linear-gradient(180deg, rgba(66, 18, 29, 0.9), rgba(32, 10, 17, 0.9)); }
.v-btn[data-variant="ghost"] { background: transparent; border-color: transparent; color: var(--v-muted); }
.v-btn[data-variant="ghost"]:hover:not(:disabled) { color: var(--v-text); border-color: var(--v-line); box-shadow: none; }
.v-btn[data-active="true"] { border-color: rgba(34, 211, 238, 0.7); color: var(--v-accent);
  background: rgba(34, 211, 238, 0.1); box-shadow: 0 0 14px rgba(34, 211, 238, 0.22) inset; }

.v-input, .v-select, .v-textarea { width: 100%; height: var(--v-control); padding: 0 10px; border-radius: 4px;
  border: 1px solid var(--v-line); background: rgba(5, 14, 23, 0.85); color: var(--v-text);
  font: inherit; font-size: 11.5px; outline: none; transition: border-color 0.14s, box-shadow 0.14s; }
.v-input::placeholder, .v-textarea::placeholder { color: rgba(127, 155, 181, 0.7); }
.v-input:focus, .v-select:focus, .v-textarea:focus { border-color: rgba(34, 211, 238, 0.65);
  box-shadow: 0 0 0 1px rgba(34, 211, 238, 0.16), 0 0 16px rgba(34, 211, 238, 0.12) inset; }
.v-textarea { resize: vertical; min-height: 58px; font-family: var(--v-mono); font-size: 11px; }
.v-select { cursor: pointer; }
.v-select option { background: #071320; color: var(--v-text); }
.v-inline { display: flex; gap: 6px; align-items: center; }
.v-field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; }
.v-field > span { color: var(--v-muted); font-size: 10px; letter-spacing: 0.12em; text-transform: uppercase; }

/* Two-column settings: label column and value column stay aligned across rows. */
.v-settings-grid { display: flex; flex-direction: column; margin: 0 0 8px; border-top: 1px solid var(--v-line); }
.v-settings-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(120px, 220px); align-items: center;
  column-gap: 24px; min-height: 46px; padding: 5px 0; border-bottom: 1px solid var(--v-line); cursor: pointer; }
.v-settings-row-head { min-height: 30px; padding: 0; border-bottom: 1px solid var(--v-line); cursor: default;
  color: var(--v-text-3); font: 600 10px/30px var(--v-font-mono); letter-spacing: .12em; text-transform: uppercase; }
.v-settings-row-head span:last-child { text-align: right; }
.v-settings-label { display: flex; flex-direction: column; gap: 2px; min-width: 0;
  font: 600 12px/1.35 var(--v-font-ui); color: var(--v-text); }
.v-settings-label-text { overflow-wrap: anywhere; }
.v-settings-hint { font: 400 10.5px/1.35 var(--v-font-ui); color: var(--v-text-3); letter-spacing: 0; text-transform: none; }
.v-settings-control { display: flex; align-items: center; justify-content: flex-end; min-width: 0; width: 100%; }
.v-settings-control .v-input { width: 100%; text-align: right; font-family: var(--v-font-mono); }
.v-settings-toggle { display: inline-flex; align-items: center; gap: 8px; }
.v-settings-toggle input { width: 14px; height: 14px; margin: 0; accent-color: var(--v-accent); }
.v-settings-toggle-state { min-width: 3.5em; text-align: right; font: 400 10.5px var(--v-font-ui); color: var(--v-text-3); }
@media (max-width: 720px) {
  .v-settings-row { grid-template-columns: minmax(0, 1fr) minmax(104px, 160px); column-gap: 12px; }
}

.v-main { display: grid; grid-template-columns: var(--v-left, 288px) 6px minmax(0, 1fr) 6px var(--v-right, 344px); flex: 1; min-height: 0; gap: 0; padding: 8px 8px 0; min-width: 0; overflow: hidden; }
.v-main[data-layout="medium"] { grid-template-columns: var(--v-left, 288px) 6px minmax(0, 1fr); }
.v-main[data-layout="compact"] { grid-template-columns: minmax(0, 1fr); padding: 6px; }
.v-main[data-layout="medium"] .v-right,
.v-main[data-layout="medium"] .v-splitter:last-of-type,
.v-main[data-layout="compact"] .v-trace,
.v-main[data-layout="compact"] .v-right,
.v-main[data-layout="compact"] .v-splitter { display: none; }
.v-main > * { min-width: 0; min-height: 0; }
.v-is-resizing, .v-is-resizing * { user-select: none; }
.v-main[data-fullscreen="true"] { grid-template-columns: minmax(0, 1fr); }
.v-main[data-fullscreen="true"] .v-splitter { display: none; }
.v-main[data-fullscreen="true"] .v-trace, .v-main[data-fullscreen="true"] .v-right { display: none; }

.v-panel { position: relative; display: flex; flex-direction: column; min-height: 0;
  border: 1px solid var(--v-line); border-radius: 6px;
  background: linear-gradient(180deg, rgba(10, 24, 37, 0.82), rgba(6, 15, 25, 0.9));
  backdrop-filter: blur(8px);
  box-shadow: 0 0 0 1px rgba(2, 8, 14, 0.5), 0 18px 40px rgba(0, 0, 0, 0.35); }
.v-panel::before, .v-panel::after { content: ""; position: absolute; width: 14px; height: 14px; pointer-events: none; }
.v-panel::before { top: -1px; left: -1px; border-top: 1px solid rgba(34, 211, 238, 0.7); border-left: 1px solid rgba(34, 211, 238, 0.7); border-top-left-radius: 6px; }
.v-panel::after { right: -1px; bottom: -1px; border-bottom: 1px solid rgba(34, 211, 238, 0.55); border-right: 1px solid rgba(34, 211, 238, 0.55); border-bottom-right-radius: 6px; }
.v-trace, .v-right { overflow: hidden; }
.v-panel-head { display: flex; flex-direction: column; gap: 6px; padding: 8px 12px; min-height: 44px;
  border-bottom: 1px solid var(--v-line); background: linear-gradient(180deg, rgba(13, 34, 51, 0.55), transparent); }
.v-panel-title { display: flex; align-items: center; gap: 7px; font-size: 14px; font-weight: 600;
  letter-spacing: 0.16em; text-transform: uppercase; color: #d9f4ff; }
.v-panel-title::before { content: ""; width: 3px; height: 13px; background: var(--v-accent);
  box-shadow: 0 0 10px rgba(34, 211, 238, 0.8); }
.v-panel-title .v-chip { margin-left: auto; }
.v-filters { display: flex; gap: 3px; flex-wrap: wrap; }
.v-filter { padding: 2px 7px; border-radius: 3px; border: 1px solid transparent; background: transparent;
  color: var(--v-muted); font-size: 10px; letter-spacing: 0.05em; cursor: pointer; }
.v-filter:hover { color: var(--v-text); }
.v-filter[data-active="true"] { color: var(--v-accent); border-color: rgba(34, 211, 238, 0.4);
  background: rgba(34, 211, 238, 0.08); box-shadow: 0 0 10px rgba(34, 211, 238, 0.14) inset; }
.v-scroll { overflow: auto; flex: 1; min-height: 0; scrollbar-width: thin; scrollbar-color: rgba(34, 211, 238, 0.28) transparent; }
.v-scroll::-webkit-scrollbar { width: 7px; height: 7px; }
.v-scroll::-webkit-scrollbar-thumb { background: rgba(34, 211, 238, 0.25); border-radius: 4px; }
.v-scroll::-webkit-scrollbar-thumb:hover { background: rgba(34, 211, 238, 0.45); }

.v-trace-row { position: absolute; display: flex; flex-direction: column; gap: 2px; padding: 7px 11px 6px 14px;
  border-bottom: 1px solid rgba(56, 189, 248, 0.08); cursor: default; }
.v-trace-row::before { content: ""; position: absolute; left: 5px; top: 10px; bottom: 10px; width: 2px;
  background: rgba(34, 211, 238, 0.18); }
.v-trace-row:hover { background: linear-gradient(90deg, rgba(34, 211, 238, 0.07), transparent 70%); }
.v-trace-row:hover::before { background: var(--v-accent); box-shadow: 0 0 10px rgba(34, 211, 238, 0.8); }
.v-trace-top { display: flex; align-items: center; gap: 7px; color: var(--v-muted); font-size: 10px;
  font-family: var(--v-mono); letter-spacing: 0.04em; }
.v-trace-kind { padding: 0 5px; border-radius: 2px; border: 1px solid var(--v-line); font-size: 10px;
  text-transform: uppercase; letter-spacing: 0.1em; }
.v-trace-kind[data-kind="decision"] { color: var(--v-accent); border-color: rgba(34, 211, 238, 0.4); }
.v-trace-kind[data-kind="exception"] { color: var(--v-danger); border-color: rgba(251, 113, 133, 0.4); }
.v-trace-kind[data-kind="qa"] { color: var(--v-ok); border-color: rgba(52, 211, 153, 0.4); }
.v-trace-kind[data-kind="discovery"] { color: var(--v-warn); border-color: rgba(251, 191, 36, 0.4); }
.v-trace-kind[data-kind="execution"] { color: #7dd3fc; border-color: rgba(125, 211, 252, 0.35); }
.v-trace-title { font-size: 12px; color: #e6f7ff; }
.v-trace-detail { color: var(--v-muted); font-size: 10.5px; white-space: pre-wrap; word-break: break-word; }
.v-refs { display: flex; gap: 4px; flex-wrap: wrap; margin-top: 2px; }
.v-ref { padding: 0 5px; border-radius: 2px; border: 1px solid var(--v-line);
  background: rgba(13, 34, 51, 0.7); color: var(--v-muted); font-family: var(--v-mono); font-size: 10px; cursor: pointer; }
.v-ref:hover:not(:disabled) { color: var(--v-accent); border-color: rgba(34, 211, 238, 0.5); }
.v-ref:disabled { opacity: 0.45; cursor: not-allowed; }

.v-graph { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0;
  border: 1px solid var(--v-line); border-radius: 6px; overflow: hidden;
  background: #040a11;
  box-shadow: 0 0 0 1px rgba(2, 8, 14, 0.6), 0 0 42px rgba(34, 211, 238, 0.05) inset; }
.v-toolbar { display: flex; align-items: center; gap: 6px; padding: 6px 10px; flex-wrap: nowrap; overflow: hidden; min-height: 44px;
  border-bottom: 1px solid var(--v-line);
  background: linear-gradient(180deg, rgba(10, 26, 40, 0.92), rgba(6, 16, 26, 0.7)); }
.v-toolbar > * { min-width: 0; }
.v-toolbar .v-group { flex-wrap: nowrap; }
.v-toolbar .v-input { min-width: 120px; }
.v-graph-body { position: relative; flex: 1; min-height: 0; }
.v-canvas:focus-visible { outline: 2px solid var(--v-accent); outline-offset: -2px; }
.v-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; cursor: grab; touch-action: none; }
.v-canvas[data-dragging="true"] { cursor: grabbing; }
.v-graph-empty { z-index: 5; position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: 8px; color: var(--v-muted); text-align: center; padding: 24px; pointer-events: none; }
.v-graph-empty::before { content: ""; width: 46px; height: 46px; border-radius: 50%;
  border: 1px dashed rgba(34, 211, 238, 0.35); box-shadow: 0 0 28px rgba(34, 211, 238, 0.15) inset; }
.v-graph-hint { position: absolute; left: 12px; bottom: 9px; color: rgba(127, 155, 181, 0.85); font-size: 10px;
  font-family: var(--v-mono); letter-spacing: 0.06em; pointer-events: none; text-transform: uppercase; }
.v-graph-hud { z-index: 5; position: absolute; left: 12px; top: 10px; display: flex; align-items: center; gap: 10px;
  padding: 5px 10px; border-radius: 3px; border: 1px solid rgba(34, 211, 238, 0.22);
  background: rgba(4, 12, 20, 0.72); backdrop-filter: blur(6px); pointer-events: none;
  font-family: var(--v-mono); font-size: 10px; letter-spacing: 0.12em; color: var(--v-muted); text-transform: uppercase; }
.v-hud-item { display: inline-flex; align-items: baseline; gap: 4px; }
.v-hud-item b { color: var(--v-accent); font-weight: 600; font-size: 10.5px; text-shadow: 0 0 8px rgba(34, 211, 238, 0.5); }
.v-hud-sim { display: inline-flex; align-items: center; gap: 6px; }
.v-hud-track { display: inline-block; width: 58px; height: 3px; border-radius: 2px; overflow: hidden;
  background: rgba(34, 211, 238, 0.14); }
.v-hud-track i { display: block; height: 100%; border-radius: 2px;
  background: linear-gradient(90deg, rgba(34, 211, 238, 0.9), rgba(232, 121, 249, 0.9));
  box-shadow: 0 0 8px rgba(34, 211, 238, 0.5); }
.v-hud-sim em { font-style: normal; color: var(--v-accent); }
.v-graph-legend { position: absolute; right: 12px; top: 10px; display: flex; flex-direction: column; gap: 3px;
  padding: 6px 9px; border-radius: 3px; border: 1px solid var(--v-line);
  background: rgba(4, 12, 20, 0.68); backdrop-filter: blur(6px);
  font-family: var(--v-mono); font-size: 10px; letter-spacing: 0.08em; color: var(--v-muted);
  text-transform: uppercase; pointer-events: none; }
.v-legend-row { display: flex; align-items: center; gap: 6px; }
.v-legend-swatch { width: 8px; height: 8px; border-radius: 50%; border: 1px solid rgba(255, 255, 255, 0.15); }
.v-node-detail { position: absolute; right: 12px; bottom: 12px; width: 266px; max-height: 56%; overflow: auto;
  padding: 10px 12px; border-radius: 5px; border: 1px solid rgba(34, 211, 238, 0.3);
  background: rgba(6, 17, 28, 0.92); backdrop-filter: blur(8px);
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.5), 0 0 20px rgba(34, 211, 238, 0.06) inset; }
.v-node-detail h4 { font-size: 11.5px; letter-spacing: 0.08em; color: #eafcff; margin-bottom: 6px;
  padding-bottom: 5px; border-bottom: 1px solid var(--v-line); }
.v-kv { display: grid; grid-template-columns: auto 1fr; gap: 3px 10px; font-size: 10.5px; }
.v-kv dt { color: var(--v-muted); text-transform: uppercase; letter-spacing: 0.06em; font-size: 10px; }
.v-kv dd { margin: 0; word-break: break-word; font-family: var(--v-mono); font-size: 10px; color: #cfe9f8; }
.v-context-menu { position: fixed; z-index: 60; min-width: 168px; padding: 4px; border-radius: 4px;
  border: 1px solid rgba(34, 211, 238, 0.4); background: rgba(6, 17, 28, 0.97);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55), 0 0 24px rgba(34, 211, 238, 0.12); display: flex; flex-direction: column; gap: 2px; }
.v-context-menu button { text-align: left; padding: 5px 9px; border: 0; border-radius: 2px;
  background: transparent; cursor: pointer; font-size: 11px; color: var(--v-text); }
.v-context-menu button:hover:not(:disabled) { background: rgba(34, 211, 238, 0.12); color: var(--v-accent); }
.v-context-menu button:disabled { opacity: 0.45; cursor: not-allowed; }

.v-tabs { display: flex; gap: 2px; }
.v-tab { position: relative; padding: 6px 11px; border: 0; background: transparent; color: var(--v-muted);
  cursor: pointer; font-size: 10.5px; letter-spacing: 0.1em; text-transform: uppercase; }
.v-tab:hover { color: var(--v-text); }
.v-tab[data-active="true"] { color: var(--v-accent); }
.v-tab[data-active="true"]::after { content: ""; position: absolute; left: 8px; right: 8px; bottom: 0;
  height: 1px; background: var(--v-accent); box-shadow: 0 0 10px rgba(34, 211, 238, 0.9); }
.v-list { display: flex; flex-direction: column; gap: 6px; padding: 8px; }
.v-card { padding: 10px 12px; position: relative; border: 1px solid var(--v-line); border-radius: 4px; padding: 8px 10px;
  background: linear-gradient(180deg, rgba(12, 30, 46, 0.85), rgba(7, 18, 29, 0.9));
  display: flex; flex-direction: column; gap: 4px; }
.v-card::before { content: ""; position: absolute; left: -1px; top: 8px; bottom: 8px; width: 2px;
  background: rgba(34, 211, 238, 0.3); }
.v-card[data-clickable="true"] { cursor: pointer; }
.v-card[data-clickable="true"]:hover { border-color: rgba(34, 211, 238, 0.45);
  box-shadow: 0 0 20px rgba(34, 211, 238, 0.08); }
.v-card[data-clickable="true"]:hover::before { background: var(--v-accent); box-shadow: 0 0 10px rgba(34, 211, 238, 0.8); }
.v-card-head { display: flex; align-items: center; gap: 6px; }
.v-card-title { font-weight: 600; font-size: 13px; color: #e9f8ff; }
.v-card-sub { color: var(--v-muted); font-size: 10.5px; }
.v-badge { padding: 1px 6px; border-radius: 2px; border: 1px solid var(--v-line); font-size: 10px;
  color: var(--v-muted); font-family: var(--v-mono); letter-spacing: 0.04em; text-transform: uppercase; }
.v-badge[data-severity="critical"], .v-badge[data-severity="high"] { color: var(--v-danger);
  border-color: rgba(251, 113, 133, 0.45); text-shadow: 0 0 8px rgba(251, 113, 133, 0.4); }
.v-badge[data-severity="medium"] { color: var(--v-warn); border-color: rgba(251, 191, 36, 0.45); }
.v-badge[data-status="passed"], .v-badge[data-status="verified"] { color: var(--v-ok); border-color: rgba(52, 211, 153, 0.45); }
.v-badge[data-status="running"], .v-badge[data-status="review"] { color: var(--v-accent); border-color: rgba(34, 211, 238, 0.45); }
.v-badge[data-status="failed"], .v-badge[data-status="blocked"] { color: var(--v-danger); border-color: rgba(251, 113, 133, 0.45); }
.v-empty { padding: 22px 14px; color: var(--v-muted); text-align: center; font-size: 10.5px;
  letter-spacing: 0.08em; text-transform: uppercase; }
.v-mono { font-family: var(--v-mono); }
.v-muted { color: var(--v-muted); }
.v-error-box { display: flex; align-items: center; gap: 8px; margin: 8px 8px 0; padding: 8px 12px;
  border-radius: 4px; border: 1px solid rgba(251, 113, 133, 0.55);
  background: linear-gradient(90deg, rgba(251, 113, 133, 0.14), rgba(251, 113, 133, 0.03));
  color: #ffd9df; font-size: 11px; }

.v-dock { display: flex; flex-direction: column; min-height: 0; margin: 0 8px 8px;
  border: 1px solid var(--v-line); border-radius: 6px; height: 282px;
  background: linear-gradient(180deg, rgba(10, 24, 37, 0.9), rgba(5, 13, 21, 0.95));
  backdrop-filter: blur(8px); box-shadow: 0 18px 40px rgba(0, 0, 0, 0.35); }
.v-dock[data-collapsed="true"] { height: 40px; }
.v-dock { min-height: 0; }
.v-dock-head { display: flex; align-items: center; gap: 8px; padding: 0 12px; height: 40px;
  border-bottom: 1px solid var(--v-line); background: linear-gradient(90deg, rgba(34, 211, 238, 0.08), transparent 40%); }
.v-dock-body { flex: 1; min-height: 0; display: flex; }
.v-chat { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.v-chat-log { flex: 1; overflow: auto; padding: 11px 14px; display: flex; flex-direction: column; gap: 8px;
  background-image: linear-gradient(rgba(56, 189, 248, 0.03) 1px, transparent 1px); background-size: 100% 26px; }
.v-msg { max-width: 84%; padding: 7px 11px; border-radius: 5px; white-space: pre-wrap; word-break: break-word;
  font-size: 11.5px; line-height: 1.6; }
.v-msg[data-role="human"] { align-self: flex-end; border: 1px solid rgba(34, 211, 238, 0.45);
  background: linear-gradient(135deg, rgba(34, 211, 238, 0.16), rgba(14, 46, 64, 0.5));
  box-shadow: 0 0 18px rgba(34, 211, 238, 0.12); }
.v-msg[data-role="commander"] { align-self: flex-start; border: 1px solid var(--v-line);
  background: rgba(12, 30, 46, 0.75); }
.v-msg[data-notice="error"] { border-color: rgba(251, 113, 133, 0.55); color: #ffd9df; }
.v-msg[data-notice="stopped"] { color: var(--v-warn); }
.v-msg-streaming { border-color: rgba(34, 211, 238, 0.42); box-shadow: 0 0 18px rgba(34, 211, 238, 0.08); }
.v-msg-streaming-head { margin-bottom: 4px; color: #67e8f9; opacity: 0.78; font-size: 10px; letter-spacing: 0.04em; }
.v-msg-streaming-wait { color: var(--v-muted); font-size: 11px; }
.v-msg-body { min-width: 0; }
.v-msg-reasoning { margin: 0 0 7px; padding: 7px 9px; border-left: 2px solid rgba(103, 232, 249, 0.35);
  border-radius: 3px; background: rgba(6, 20, 32, 0.52); color: #9fc4dd; font-size: 10.5px; }
.v-msg-reasoning summary { cursor: pointer; color: #67e8f9; opacity: 0.85; font-size: 10.5px; margin-bottom: 4px; }
.v-msg-reasoning-title { color: #67e8f9; opacity: 0.85; font-size: 10.5px; margin-bottom: 4px; }
.v-msg-reasoning-body { white-space: pre-wrap; word-break: break-word; line-height: 1.55; max-height: 260px; overflow: auto; }
.v-stream-caret { display: inline-block; width: 6px; height: 12px; margin-left: 2px; vertical-align: -2px;
  background: #67e8f9; animation: v-stream-caret 1s steps(2, end) infinite; }
@keyframes v-stream-caret { 50% { opacity: 0; } }
.v-composer { border-top: 1px solid var(--v-line); padding: 8px 11px; display: flex; gap: 8px; align-items: flex-end;
  background: rgba(5, 14, 23, 0.6); }
.v-composer textarea { flex: 1; min-height: 44px; max-height: 118px; }
.v-chat-tier { display: flex; flex-direction: column; gap: 3px; width: 176px; flex: none; min-width: 0; }
.v-chat-tier .v-route-result { white-space: normal; line-height: 1.35; }
.v-chat-tier .v-select { width: 100%; }
.v-tasks { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 8px;
  padding: 10px; overflow: auto; flex: 1; align-content: start; }
.v-task-card { position: relative; border: 1px solid var(--v-line); border-radius: 4px; padding: 9px 11px;
  background: linear-gradient(180deg, rgba(12, 30, 46, 0.85), rgba(7, 18, 29, 0.92));
  display: flex; flex-direction: column; gap: 5px; }
.v-task-card[data-status="running"] { border-color: rgba(34, 211, 238, 0.5);
  box-shadow: 0 0 22px rgba(34, 211, 238, 0.1) inset; }
.v-task-card[data-status="review"] { border-color: rgba(251, 191, 36, 0.45); }
.v-task-card[data-status="passed"] { border-color: rgba(52, 211, 153, 0.35); }
.v-task-actions { display: flex; gap: 5px; flex-wrap: wrap; }
.v-team { display: flex; flex-wrap: wrap; gap: 8px; padding: 10px; overflow: auto; flex: 1; align-content: start; }
.v-member { width: 240px; border: 1px solid var(--v-line); border-radius: 4px; padding: 9px 11px;
  background: linear-gradient(180deg, rgba(12, 30, 46, 0.8), rgba(7, 18, 29, 0.92));
  display: flex; flex-direction: column; gap: 5px; }
.v-member::before { content: ""; height: 2px; margin: -9px -11px 4px; border-radius: 4px 4px 0 0;
  background: linear-gradient(90deg, var(--v-accent), transparent 70%); opacity: 0.55; }
.v-stats { display: flex; gap: 6px; flex-wrap: wrap; padding: 7px 11px; border-bottom: 1px solid var(--v-line); }
.v-meeting-bar { display: flex; align-items: center; gap: 8px; padding: 6px 11px;
  border-bottom: 1px solid rgba(251, 191, 36, 0.3); font-size: 11px;
  background: linear-gradient(90deg, rgba(251, 191, 36, 0.1), transparent 70%); color: var(--v-warn); }

.v-modal-backdrop { position: fixed; inset: 0; z-index: 80; display: flex; align-items: center; justify-content: center;
  background: rgba(2, 6, 11, 0.72); backdrop-filter: blur(4px); padding: 20px; }
.v-modal { width: min(570px, 100%); max-height: 86vh; overflow: auto; border-radius: 6px;
  border: 1px solid rgba(34, 211, 238, 0.4); background: linear-gradient(180deg, rgba(9, 24, 38, 0.98), rgba(4, 11, 19, 0.99));
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.65), 0 0 44px rgba(34, 211, 238, 0.1) inset;
  padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; }
.v-modal[data-wide="true"] { width: min(880px, 100%); }
.v-modal h3 { font-size: 18px; letter-spacing: 0.16em; text-transform: uppercase; color: #eafcff; }
.v-modal-actions { display: flex; justify-content: flex-end; gap: 8px; }
.v-drawer-backdrop { position: fixed; inset: 0; z-index: 70; background: rgba(2, 6, 11, 0.55); backdrop-filter: blur(2px); }
.v-drawer { position: fixed; top: 0; right: 0; bottom: 0; z-index: 71; width: min(540px, 96vw);
  display: flex; flex-direction: column; border-left: 1px solid rgba(34, 211, 238, 0.4);
  background: linear-gradient(180deg, rgba(8, 21, 34, 0.99), rgba(4, 10, 17, 0.99));
  box-shadow: -24px 0 60px rgba(0, 0, 0, 0.55); }
.v-drawer-head { display: flex; align-items: center; flex: 0 0 auto; padding: 12px 15px; border-bottom: 1px solid var(--v-line); }
.v-drawer-head strong { letter-spacing: 0.12em; font-size: 14px; }
.v-drawer-tabs { display: flex; gap: 2px; flex-wrap: wrap; padding: 8px 11px; border-bottom: 1px solid var(--v-line); }
.v-drawer-body { flex: 1; overflow: auto; padding: 13px 15px; }
.v-toast { position: fixed; right: 18px; bottom: 18px; z-index: 90; max-width: 430px; padding: 9px 13px;
  border-radius: 4px; border: 1px solid rgba(34, 211, 238, 0.4); background: rgba(6, 17, 28, 0.97);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55), 0 0 22px rgba(34, 211, 238, 0.12);
  font-size: 11.5px; }
.v-toast[data-kind="error"] { border-color: rgba(251, 113, 133, 0.55); color: #ffd9df; }
.v-toast[data-kind="success"] { border-color: rgba(52, 211, 153, 0.5); color: #c9ffe9; }
.v-section-title { font-size: 10px; text-transform: uppercase; letter-spacing: 0.18em; color: var(--v-muted);
  margin: 16px 0 7px; display: flex; align-items: center; gap: 8px; }
.v-section-title::after { content: ""; flex: 1; height: 1px;
  background: linear-gradient(90deg, rgba(34, 211, 238, 0.25), transparent); }
.v-progress { height: 3px; border-radius: 2px; background: rgba(34, 211, 238, 0.14); overflow: hidden; }
.v-progress > i { display: block; height: 100%; background: linear-gradient(90deg, var(--v-accent), var(--v-accent-2));
  box-shadow: 0 0 12px rgba(34, 211, 238, 0.6); animation: v-flow 2s linear infinite; }


/* \u2500\u2500 v1.2 cockpit chrome: status strip, git trace lanes, frontier queue \u2500\u2500 */

.v-lane-legend { display: flex; gap: 4px; flex-wrap: wrap; }
.v-lane-chip { display: inline-flex; align-items: center; gap: 4px; padding: 1px 6px; border-radius: 2px;
  border: 1px solid var(--v-line); background: rgba(5, 14, 23, 0.65); color: var(--v-muted);
  font-size: 10px; letter-spacing: 0.03em; cursor: pointer; max-width: 118px; }
.v-lane-chip:hover { border-color: rgba(34, 211, 238, 0.45); color: var(--v-text); }
.v-lane-chip[data-off="true"] { opacity: 0.34; text-decoration: line-through; }
.v-lane-chip i { width: 6px; height: 6px; border-radius: 50%; flex: none; box-shadow: 0 0 6px currentColor; }
.v-lane-chip span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.v-lane-chip em { font-style: normal; font-family: var(--v-mono); font-size: 10px; color: var(--v-accent); }
.v-trace-graph { position: relative; min-height: 100%; }
.v-trace-svg { position: absolute; right: 0; top: 0; pointer-events: none; }
.v-trace-row { border-left: 0; }
.v-trace-row:hover { background: linear-gradient(90deg, rgba(34, 211, 238, 0.1), transparent 62%); }
.v-trace-row[data-open="true"] { background: linear-gradient(90deg, rgba(34, 211, 238, 0.08), rgba(6, 16, 26, 0.55)); }
.v-trace-row[data-latest="true"] .v-trace-title { color: #f2fdff; text-shadow: 0 0 12px rgba(34, 211, 238, 0.25); }
.v-trace-actorline { font-family: var(--v-mono); font-weight: 600; font-size: 10px; max-width: 118px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.v-trace-detail:not([data-open="true"]) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.v-trace-detail[data-open="true"] { white-space: pre-wrap; max-height: 92px; overflow: auto; color: #b9cde0; }
.v-trace-row .v-refs { margin-top: 4px; }

.v-explore-top { position: absolute; left: 50%; top: 10px; transform: translateX(-50%);
  display: flex; align-items: center; gap: 8px; padding: 5px 12px; max-width: 64%;
  border: 1px solid rgba(34, 211, 238, 0.26); border-radius: 3px;
  background: rgba(4, 12, 20, 0.8); backdrop-filter: blur(7px); pointer-events: none;
  font-family: var(--v-mono); font-size: 10px; letter-spacing: 0.05em; }
.v-explore-goal { color: #cfe9f8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.v-explore-state { font-size: 10px; padding: 1px 6px; border: 1px solid rgba(34, 211, 238, 0.4);
  border-radius: 2px; text-transform: uppercase; color: var(--v-accent); }
.v-explore-state[data-state="reached"] { color: var(--v-ok); border-color: rgba(52, 211, 153, 0.5); }
.v-explore-state[data-state="blocked"] { color: var(--v-danger); border-color: rgba(251, 113, 133, 0.5); }
.v-explore-termination { color: var(--v-warn); font-size: 10px; }
.v-frontier { position: absolute; left: 12px; bottom: 34px; width: 228px; display: flex; flex-direction: column;
  gap: 2px; padding: 7px 8px; border: 1px solid rgba(34, 211, 238, 0.24); border-radius: 3px;
  background: rgba(4, 12, 20, 0.82); backdrop-filter: blur(7px); box-shadow: 0 12px 30px rgba(0, 0, 0, 0.4); }
.v-frontier-head { font-family: var(--v-mono); font-size: 10px; letter-spacing: 0.18em; color: var(--v-accent);
  margin-bottom: 3px; }
.v-frontier-item { display: grid; grid-template-columns: 34px minmax(0, 1fr) 42px 20px; gap: 5px; align-items: center;
  padding: 3px 4px; border: 1px solid transparent; border-radius: 2px; background: transparent;
  color: var(--v-muted); cursor: pointer; font-size: 10px; text-align: left; }
.v-frontier-item:hover, .v-frontier-item[data-active="true"] { border-color: rgba(34, 211, 238, 0.32);
  background: rgba(34, 211, 238, 0.08); color: var(--v-text); }
.v-frontier-rank { font-family: var(--v-mono); font-size: 10px; color: var(--v-accent); }
.v-frontier-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.v-frontier-bar { display: block; height: 3px; border-radius: 2px; background: rgba(56, 189, 248, 0.16); overflow: hidden; }
.v-frontier-bar i { display: block; height: 100%; background: linear-gradient(90deg, var(--v-accent), var(--v-accent-2));
  box-shadow: 0 0 6px rgba(34, 211, 238, 0.5); }
.v-frontier-risk { font-family: var(--v-mono); font-size: 10px; color: var(--v-ok); text-align: right; }
.v-frontier-risk[data-risk="2"], .v-frontier-risk[data-risk="3"] { color: var(--v-warn); }
.v-frontier-risk[data-risk="4"], .v-frontier-risk[data-risk="5"] { color: var(--v-danger); }

@media (max-width: 1080px) {
  .v-main { grid-template-columns: minmax(0, 1fr); }
  .v-trace, .v-right, .v-splitter { display: none; }
}
@media (max-width: 760px) { .v-splitter-h { display: none; } }

/* \u2500\u2500 draggable cockpit splitters \u2500\u2500 */
.v-splitter {
  position: relative; width: 8px; cursor: col-resize; display: flex; align-items: center; justify-content: center;
  touch-action: none; user-select: none; border-radius: 4px;
}
.v-splitter i {
  width: 2px; height: 46px; border-radius: 2px; opacity: 0.45;
  background: linear-gradient(180deg, transparent, var(--v-accent), transparent);
  box-shadow: 0 0 10px rgba(34, 211, 238, 0.35);
  transition: opacity .12s, height .12s, box-shadow .12s;
}
.v-splitter:hover i, .v-splitter:focus-visible i { opacity: 1; height: 86px; box-shadow: 0 0 16px rgba(34, 211, 238, 0.8); }
.v-splitter:focus-visible { outline: 1px solid rgba(34, 211, 238, 0.6); outline-offset: -1px; }
.v-splitter::before {
  content: ""; position: absolute; inset: 0 2px; border-radius: 3px;
  background: linear-gradient(180deg, transparent 20%, rgba(34,211,238,0.05) 50%, transparent 80%);
  opacity: 0; transition: opacity .12s;
}
.v-splitter:hover::before { opacity: 1; }
.v-splitter-h {
  position: relative; height: 8px; margin: 0 8px; cursor: row-resize; display: flex; align-items: center;
  justify-content: center; touch-action: none; user-select: none; flex: none;
}
.v-splitter-h i {
  width: 54px; height: 2px; border-radius: 2px; opacity: 0.5;
  background: linear-gradient(90deg, transparent, var(--v-accent), transparent);
  box-shadow: 0 0 10px rgba(34, 211, 238, 0.35); transition: width .12s, opacity .12s;
}
.v-splitter-h:hover i, .v-splitter-h:focus-visible i { width: 120px; opacity: 1; box-shadow: 0 0 16px rgba(34, 211, 238, 0.75); }
.v-splitter-h:focus-visible { outline: 1px solid rgba(34, 211, 238, 0.6); outline-offset: -1px; }
.v-splitter-h::before {
  content: ""; position: absolute; inset: 2px 0; border-radius: 3px;
  background: linear-gradient(90deg, transparent 20%, rgba(34,211,238,0.05) 50%, transparent 80%);
  opacity: 0; transition: opacity .12s;
}
.v-splitter-h:hover::before { opacity: 1; }


/* \u2500\u2500 ARTEX-inspired exploration card graph \u2500\u2500 */
.v-graph-body::before {
  content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 2;
  background: repeating-linear-gradient(0deg, rgba(34,211,238,0.028) 0 1px, transparent 1px 4px);
  mix-blend-mode: screen; opacity: 0.55;
}
.v-graph-body::after {
  content: ""; position: absolute; left: 0; right: 0; height: 90px; pointer-events: none; z-index: 2;
  background: linear-gradient(180deg, transparent, rgba(34,211,238,0.07), transparent);
  animation: v-scan 9s linear infinite;
}
@keyframes v-scan { 0% { top: -100px; } 100% { top: calc(100% + 20px); } }
.v-graph-legend-panel {
  position: absolute; left: 12px; top: 46px; z-index: 5; width: max-content; max-width: 300px;
  padding: 8px 10px; border: 1px solid rgba(34,211,238,0.25); border-radius: 4px;
  background: rgba(4,12,20,0.82); backdrop-filter: blur(8px); pointer-events: auto;
  box-shadow: 0 10px 28px rgba(0,0,0,0.4);
}
.v-legend-head { display: flex; align-items: baseline; justify-content: space-between; gap: 14px;
  font-family: var(--v-mono); font-size: 10px; letter-spacing: 0.16em; color: var(--v-accent);
  text-transform: uppercase; margin-bottom: 6px; }
.v-legend-head em { font-style: normal; color: rgba(127,155,181,0.8); letter-spacing: 0.08em; }
.v-legend-head { cursor: grab; user-select: none; touch-action: none; }
.v-legend-head:active { cursor: grabbing; }
.v-legend-toggle { margin-left: auto; font-family: var(--v-mono); font-weight: 500; font-size: 10px; color: rgba(34,211,238,0.8); }
.v-graph-legend-panel[data-collapsed="true"] { padding-bottom: 7px; }
.v-graph-legend-panel[data-collapsed="true"] .v-legend-head { margin-bottom: 0; }
.v-legend-stats { margin: 0 0 8px; padding: 6px 8px; border: 1px solid var(--v-line); border-radius: 4px; font-size: 11px; color: var(--v-text-2); background: rgba(4,12,20,.5); }
.v-legend-types { display: flex; flex-wrap: wrap; gap: 4px 8px; max-width: 280px; }
.v-legend-type { display: inline-flex; align-items: center; gap: 4px; font-size: 10px; color: #b7cee0; }
.v-legend-type em { font-style: normal; font-family: var(--v-mono); font-size: 10px; color: var(--v-muted); margin-left: 2px; }
.v-legend-type i { width: 14px; height: 14px; border-radius: 3px; display: inline-grid; place-items: center;
  color: #04121c; font-style: normal; font-size: 10px; font-weight: 700; box-shadow: 0 0 8px rgba(34,211,238,0.25); }
.v-legend-rels { display: flex; flex-wrap: wrap; gap: 4px 10px; margin-top: 6px; padding-top: 5px;
  border-top: 1px solid rgba(56,189,248,0.16); font-family: var(--v-mono); font-size: 10px; color: var(--v-muted); }
.v-legend-rels span { display: inline-flex; align-items: center; gap: 4px; }
.v-legend-caption { font-size: 10px; letter-spacing: 0.14em; color: rgba(34, 211, 238, 0.72); padding-right: 2px; }
.v-legend-note { color: rgba(127, 155, 181, 0.7); font-size: 10px; letter-spacing: 0.04em; }
.v-legend-rels b { width: 16px; height: 2px; border-radius: 2px; box-shadow: 0 0 6px currentColor; }
.v-graph-controls { position: absolute; left: 12px; bottom: 34px; z-index: 6; display: flex; flex-direction: column; gap: 3px; }
.v-graph-controls button { width: 30px; height: 28px; display: grid; place-items: center; cursor: pointer;
  border: 1px solid rgba(34,211,238,0.28); border-radius: 3px; background: rgba(4,12,20,0.84);
  color: #cfe9f8; font-size: 12px; font-family: var(--v-mono); backdrop-filter: blur(6px);
  box-shadow: 0 4px 12px rgba(0,0,0,0.35); transition: border-color .12s, color .12s, box-shadow .12s; }
.v-graph-controls button:hover { border-color: rgba(34,211,238,0.8); color: #fff;
  box-shadow: 0 0 14px rgba(34,211,238,0.35); }
.v-graph-controls button:active { transform: translateY(1px); }
.v-graph-telemetry {
  position: absolute; left: 50%; bottom: 11px; transform: translateX(-50%); z-index: 4;
  display: flex; align-items: center; gap: 8px; pointer-events: none;
  font-family: var(--v-mono); font-size: 10px; letter-spacing: 0.14em; color: rgba(127,155,181,0.7);
  text-transform: uppercase; white-space: nowrap;
}
.v-graph-telemetry span:first-child { color: rgba(34,211,238,0.85); }
.v-graph-telemetry i { width: 1px; height: 8px; background: rgba(56,189,248,0.28); }
.v-frontier { left: auto; right: 12px; top: 46px; bottom: auto; width: 238px; z-index: 5; }
.v-graph-hint { z-index: 5; }
.v-node-detail { border-radius: 4px; border-color: rgba(34,211,238,0.45);
  box-shadow: 0 18px 46px rgba(0,0,0,0.55), 0 0 22px rgba(34,211,238,0.08) inset; z-index: 6; }
.v-node-detail h4::before { content: "\u25B8 "; color: var(--v-accent); }
@media (max-width: 1360px) {
  .v-graph-legend-panel { max-width: 220px; }
  .v-legend-stats { margin: 0 0 8px; padding: 6px 8px; border: 1px solid var(--v-line); border-radius: 4px; font-size: 11px; color: var(--v-text-2); background: rgba(4,12,20,.5); }
.v-legend-types { max-width: 200px; }
  .v-frontier { width: 210px; }
}
@media (max-width: 1080px) {
  .v-graph-legend-panel, .v-frontier, .v-graph-telemetry { display: none; }
}


/* \u2500\u2500 cockpit frame, radar sweep, holo accents \u2500\u2500 */
.v-frame {
  position: absolute; inset: 4px; pointer-events: none; z-index: 40;
  border: 1px solid rgba(34, 211, 238, 0.09); border-radius: 4px;
  box-shadow: inset 0 0 140px rgba(0, 0, 0, 0.55), inset 0 0 0 1px rgba(34, 211, 238, 0.03);
}
.v-frame::before, .v-frame::after {
  content: ""; position: absolute; pointer-events: none; opacity: 0.5;
}
.v-frame::before {
  left: -1px; top: 64px; bottom: 64px; width: 1px;
  background: repeating-linear-gradient(180deg, rgba(34,211,238,0.45) 0 1px, transparent 1px 9px);
}
.v-frame::after {
  right: -1px; top: 64px; bottom: 64px; width: 1px;
  background: repeating-linear-gradient(180deg, transparent 0 9px, rgba(34,211,238,0.35) 9px 10px);
}
.v-frame-c { position: absolute; width: 24px; height: 24px; border-color: rgba(34, 211, 238, 0.6); border-style: solid; }
.v-frame-c.tl { left: -1px; top: -1px; border-width: 1px 0 0 1px; }
.v-frame-c.tr { right: -1px; top: -1px; border-width: 1px 1px 0 0; }
.v-frame-c.bl { left: -1px; bottom: -1px; border-width: 0 0 1px 1px; }
.v-frame-c.br { right: -1px; bottom: -1px; border-width: 0 1px 1px 0; }
.v-frame-top, .v-frame-bottom {
  position: absolute; padding: 0 10px; background: #040910;
  font-family: var(--v-mono); font-size: 10px; letter-spacing: 0.26em;
  color: rgba(34, 211, 238, 0.62); white-space: nowrap;
}
.v-frame-top { top: -1px; left: 50%; transform: translateX(-50%); }
.v-frame-bottom { bottom: -1px; right: 22px; color: rgba(127, 155, 181, 0.55); }
.v-sector {
  font-family: var(--v-mono); font-size: 10px; letter-spacing: 0.14em; color: rgba(34,211,238,0.8);
  border: 1px solid rgba(34,211,238,0.25); border-radius: 2px; padding: 1px 6px;
  background: rgba(34,211,238,0.06); margin-left: 4px; white-space: nowrap;
}
.v-graph-sweep {
  position: absolute; left: 50%; top: 50%; width: 150vmax; height: 150vmax;
  transform: translate(-50%, -50%); pointer-events: none; z-index: 1; border-radius: 50%;
  background: conic-gradient(from 0deg, transparent 0 82%, rgba(34, 211, 238, 0.05) 91%, rgba(34, 211, 238, 0.12) 97%, transparent 100%);
  mix-blend-mode: screen; opacity: 0.42;
  animation: v-radar 18s linear infinite;
}
@keyframes v-radar { to { transform: translate(-50%, -50%) rotate(360deg); } }
.v-panel-head { position: relative; }
.v-panel-head::after {
  content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 1px; opacity: 0.5;
  background-image: linear-gradient(90deg, transparent, var(--v-accent), transparent);
  background-size: 70px 100%; background-repeat: repeat-x;
  animation: v-flow 7s linear infinite;
}
.v-top { position: relative; }
.v-top::after {
  content: ""; position: absolute; left: 14px; right: 14px; bottom: -1px; height: 1px;
  background: linear-gradient(90deg, rgba(34,211,238,0.5), rgba(34,211,238,0.04) 45%, rgba(232,121,249,0.3));
  opacity: 0.65;
}
.v-dock { box-shadow: 0 -18px 40px rgba(0, 0, 0, 0.35), 0 0 26px rgba(34, 211, 238, 0.04) inset; }
.v-graph { box-shadow: 0 0 0 1px rgba(34,211,238,0.08) inset, 0 0 60px rgba(34,211,238,0.05); }
@media (max-width: 1080px) {
  .v-frame::before, .v-frame::after, .v-frame-top, .v-frame-bottom, .v-sector { display: none; }
}


.v-graph-taskstrip { position: absolute; left: 64px; right: 222px; bottom: 12px; z-index: 5;
  display: flex; align-items: center; gap: 5px; max-width: 66%; flex-wrap: wrap; justify-content: center;
  padding: 4px 8px; border: 1px solid rgba(34,211,238,0.2); border-radius: 3px;
  background: rgba(4,12,20,0.78); backdrop-filter: blur(7px); pointer-events: none; }
.v-taskstrip-label { font-family: var(--v-mono); font-size: 10px; letter-spacing: 0.16em; color: rgba(34,211,238,0.8);
  text-transform: uppercase; padding-right: 2px; }
.v-taskchip { pointer-events: auto; display: inline-flex; align-items: center; gap: 5px; max-width: 240px;
  padding: 2px 6px; border: 1px solid rgba(56,189,248,0.22); border-radius: 3px; cursor: pointer;
  background: rgba(9,22,35,0.9); color: var(--v-text); font-size: 10px; }
.v-taskchip:hover { border-color: rgba(34,211,238,0.6); box-shadow: 0 0 12px rgba(34,211,238,0.2); }
.v-taskchip-role { font-family: var(--v-mono); font-size: 10px; color: var(--v-accent); white-space: nowrap; }
.v-taskchip strong { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.v-taskchip em { font-style: normal; font-size: 10px; color: var(--v-muted); white-space: nowrap; }
.v-taskchip i { font-style: normal; font-size: 10px; color: var(--v-warn); border: 1px solid rgba(251,191,36,0.35);
  border-radius: 2px; padding: 0 3px; }
.v-taskchip[data-status="running"] { border-color: rgba(34,211,238,0.5); }
.v-taskchip[data-status="review"] { border-color: rgba(52,211,153,0.45); }
.v-taskchip[data-status="blocked"] { border-color: rgba(251,113,133,0.45); }
@media (max-width: 1360px) { .v-taskchip strong { max-width: 110px; } }


/* \u2500\u2500 configurable appearance & settings controls \u2500\u2500 */
.venery-root[data-radar-scanline="false"] .v-graph-sweep { display: none; }
.venery-root[data-vertical-scanline="false"]::after,
.venery-root[data-vertical-scanline="false"] .v-graph-body::before,
.venery-root[data-vertical-scanline="false"] .v-graph-body::after { display: none; }
.venery-root[data-grid="false"]::before { display: none; }
.venery-root[data-density="compact"] { font-size: 11.5px; }
.venery-root[data-density="compact"] .v-panel-head { padding: 6px 9px 5px; }
.venery-root[data-density="compact"] .v-task-card, .venery-root[data-density="compact"] .v-board-entry { padding: 5px 7px; }
.venery-root[data-density="comfortable"] { font-size: 13.5px; }
.venery-root[data-density="comfortable"] .v-panel-head { padding: 12px 14px 9px; }
.v-drawer-tabs { overflow-x: auto; scrollbar-width: thin; }
.v-check { display: inline-flex; align-items: center; gap: 6px; margin: 5px 0; font-size: 11px; color: var(--v-text); cursor: pointer; }
.v-check input { accent-color: var(--v-accent); width: 13px; height: 13px; }

.v-environment-result { border-left: 2px solid rgba(34, 211, 238, 0.55); padding-left: 10px; }
.v-role-prompt { height: 250px; min-height: 250px; }
.v-prompt-box { height: 96px; min-height: 96px; }
/* The page may still run the previous client JS after a host-only restart; these
   stable attributes keep the already-existing role/agent/AI prompt boxes at the
   intended height until the browser reloads the new component code. */
textarea.v-textarea[rows="12"] { height: 250px; min-height: 250px; }
textarea.v-textarea[aria-label="AI System \u63D0\u793A\u8BCD"],
textarea.v-textarea[aria-label="AI User \u63D0\u793A\u8BCD"],
textarea.v-textarea[aria-label="AI \u53CD\u9988"] { height: 96px; min-height: 96px; }
textarea.v-textarea[aria-label$="\u9ED8\u8BA4\u63D0\u793A\u8BCD"] { height: 200px; min-height: 200px; }
.v-role-prompt-page .v-section-title { margin: 48px 0 21px; }
.v-prompt-box-field { margin-bottom: 30px; }
.v-environment-result .v-entity-refs { margin-top: 9px; }
.v-drawer input[type="color"] { width: 46px; height: 26px; padding: 1px; border: 1px solid var(--v-line);
  border-radius: 3px; background: rgba(4,12,20,0.9); cursor: pointer; }


/* \u2500\u2500 centered graph inspector \u2500\u2500 */
.v-graph-modal-backdrop {
  position: absolute; inset: 0; z-index: 30; display: flex; align-items: center; justify-content: center;
  padding: 24px; background: rgba(2, 8, 13, 0.62); backdrop-filter: blur(3px);
}
.v-graph-modal {
  width: min(560px, 92%); max-height: min(78%, 620px); overflow: auto; position: relative;
  border: 1px solid rgba(34, 211, 238, 0.42); border-radius: 5px;
  background: linear-gradient(180deg, rgba(8, 22, 34, 0.98), rgba(4, 12, 20, 0.98));
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.65), 0 0 30px rgba(34, 211, 238, 0.08) inset;
}
.v-graph-modal-head { display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 8px 12px; border-bottom: 1px solid rgba(56, 189, 248, 0.18);
  font-family: var(--v-mono); font-size: 10px; letter-spacing: 0.16em; color: var(--v-accent); text-transform: uppercase; }
.v-graph-modal .v-node-detail { position: static; width: auto; max-height: none;
  margin: 0; border: 0; background: transparent; box-shadow: none; backdrop-filter: none; }
.v-graph-modal .v-node-detail h4 { border-bottom-color: rgba(56, 189, 248, 0.18); }
.v-legend-type { background: transparent; border: 0; padding: 1px 2px; cursor: pointer; border-radius: 3px; }
.v-legend-type:hover { background: rgba(34, 211, 238, 0.1); }
.v-legend-type[data-active="true"] { background: rgba(34, 211, 238, 0.16); box-shadow: 0 0 0 1px rgba(34, 211, 238, 0.4) inset; }

/* \u2500\u2500 right panel findings / board split \u2500\u2500 */
.v-right-split { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.v-right-section { display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
.v-board-section { min-height: 96px; }
.v-right-splitter { flex: none; height: 7px; margin: 0 6px; cursor: row-resize; display: flex; align-items: center; justify-content: center;
  touch-action: none; user-select: none; }
.v-right-splitter i { width: 44px; height: 2px; border-radius: 2px; opacity: 0.55;
  background: linear-gradient(90deg, transparent, var(--v-accent), transparent);
  box-shadow: 0 0 10px rgba(34, 211, 238, 0.35); transition: width .12s, opacity .12s; }
.v-right-splitter:hover i { width: 100px; opacity: 1; }


/* \u2500\u2500 live trace dots \u2500\u2500 */
.v-trace-pulse {
  transform-box: fill-box; transform-origin: center; pointer-events: none;
  animation: v-trace-pulse 1.25s ease-out infinite;
}
@keyframes v-trace-pulse {
  0% { transform: scale(0.45); opacity: 0.95; }
  70% { transform: scale(1.55); opacity: 0.12; }
  100% { transform: scale(1.8); opacity: 0; }
}
.v-lane-chip[data-live="true"] { border-color: rgba(52, 211, 153, 0.45); color: var(--v-text); }
.v-lane-chip[data-live="true"] i { animation: v-live-dot 1.15s ease-in-out infinite; }
@keyframes v-live-dot {
  0%, 100% { opacity: 0.35; box-shadow: 0 0 2px currentColor; transform: scale(0.85); }
  50% { opacity: 1; box-shadow: 0 0 10px currentColor; transform: scale(1.25); }
}


/* \u2500\u2500 centered trace/finding/board detail content \u2500\u2500 */
.v-trace-modal-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; font-family: var(--v-mono);
  font-size: 10px; letter-spacing: 0.08em; color: var(--v-muted); }
.v-trace-modal-title { margin-top: 4px; font-size: 13px; color: #eafcff; font-weight: 600; }
.v-trace-modal-detail { margin-top: 6px; white-space: pre-wrap; word-break: break-word; font-size: 11.5px;
  line-height: 1.65; color: #b9cde0; max-height: 46vh; overflow: auto; padding: 8px 10px;
  border: 1px solid rgba(56, 189, 248, 0.14); border-radius: 3px; background: rgba(4, 12, 20, 0.6); }
.v-modal .v-card { padding: 10px 12px; margin: 0; max-height: none; }
.v-board-compose { display: flex; flex-direction: column; gap: 10px; }
.v-board-preview { margin-top: 4px; color: var(--v-muted); font-size: 10.5px; line-height: 1.55;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; white-space: pre-wrap; }


/* \u2500\u2500 asset inspector: top-right, never blocks the whole canvas \u2500\u2500 */
.v-graph-inspector {
  position: absolute; right: 12px; top: 46px; z-index: 8; width: min(360px, 46%);
  max-height: min(56%, 430px); overflow: auto; padding: 9px 11px 11px;
  border: 1px solid rgba(34, 211, 238, 0.38); border-radius: 4px;
  background: rgba(5, 15, 25, 0.94); backdrop-filter: blur(9px);
  box-shadow: 0 18px 46px rgba(0, 0, 0, 0.55), 0 0 22px rgba(34, 211, 238, 0.06) inset;
}
.v-graph-inspector .v-graph-modal-head { padding: 0 0 6px; border-bottom: 1px solid rgba(56, 189, 248, 0.16); }
.v-graph-inspector .v-node-detail { position: static; width: auto; max-height: none;
  border: 0; background: transparent; box-shadow: none; backdrop-filter: none; padding: 4px 0 0; }
@media (max-width: 1080px) { .v-graph-inspector { width: min(320px, 70%); top: 38px; } }


/* \u2500\u2500 cockpit polish: deeper HUD framing, quieter glows \u2500\u2500 */
.venery-root::before {
  background-image:
    linear-gradient(90deg, rgba(34,211,238,0.045) 1px, transparent 1px),
    linear-gradient(0deg, rgba(34,211,238,0.035) 1px, transparent 1px);
  background-size: 72px 72px, 72px 72px;
  mask-image: radial-gradient(circle at 50% 45%, #000 20%, transparent 78%);
}
.v-top { min-height: var(--v-topbar); position: relative; overflow: hidden; }
.v-top::after { content: ""; position: absolute; left: 12px; right: 12px; bottom: 0; height: 1px;
  background: linear-gradient(90deg, transparent, rgba(34,211,238,0.55), rgba(232,121,249,0.25), transparent); opacity: .75; }
.v-brand-mark { animation: v-core-pulse 4.5s ease-in-out infinite; }
@keyframes v-core-pulse { 0%,100% { filter: drop-shadow(0 0 5px rgba(34,211,238,.3)); } 50% { filter: drop-shadow(0 0 16px rgba(34,211,238,.65)); } }
.v-brand strong { letter-spacing: .3em; }
.v-panel { transition: border-color .18s, box-shadow .18s; }
.v-panel:hover { border-color: rgba(34,211,238,0.32); box-shadow: 0 0 0 1px rgba(34,211,238,.05), 0 22px 50px rgba(0,0,0,.42); }
.v-panel-head { background: linear-gradient(180deg, rgba(34,211,238,.045), transparent); position: relative; }
.v-panel-head::after { content: ""; position: absolute; left: 12px; right: 12px; bottom: 0; height: 1px;
  background: linear-gradient(90deg, rgba(34,211,238,.35), transparent 70%); }
.v-panel-title { text-shadow: 0 0 14px rgba(34,211,238,.25); }
.v-card { padding: 10px 12px; background: linear-gradient(180deg, rgba(12,30,45,.72), rgba(7,18,29,.78)); transition: border-color .15s, box-shadow .15s, transform .15s; }
.v-card[data-clickable="true"]:hover { border-color: rgba(34,211,238,.4); box-shadow: 0 0 20px rgba(34,211,238,.08); transform: translateY(-1px); }
.v-dock { box-shadow: 0 0 0 1px rgba(34,211,238,.05), 0 14px 36px rgba(0,0,0,.35); }
.v-dock-head { background: linear-gradient(180deg, rgba(34,211,238,.05), transparent); }
.v-toolbar { position: relative; }
.v-toolbar::after { content: ""; position: absolute; left: 12px; right: 12px; bottom: 0; height: 1px;
  background: linear-gradient(90deg, rgba(34,211,238,.3), transparent); }
.v-graph-hud { text-shadow: 0 0 10px rgba(34,211,238,.2); }
.v-modal, .v-graph-modal, .v-graph-inspector { backdrop-filter: blur(12px); }
.v-modal h3, .v-graph-modal-head, .v-graph-inspector .v-graph-modal-head { text-shadow: 0 0 12px rgba(34,211,238,.35); }
@media (max-width: 900px) {
  .v-brand-text span { display: none; }
  }


/* \u2500\u2500 optional DSH theme inheritance (cockpit remains default) \u2500\u2500 */
.venery-root[data-follow-theme="true"] {
  --v-bg: var(--dsw-alias-bg-base, #050a11);
  --v-bg-2: var(--dsw-alias-bg-layer-1, #071320);
  --v-text: var(--dsw-alias-label-primary, #dff3ff);
  --v-muted: var(--dsw-alias-label-secondary, #7f9bb5);
  --v-line: color-mix(in srgb, var(--dsw-alias-border-l1, #1e3346) 70%, rgba(34,211,238,.22));
  background: var(--v-bg);
  color: var(--v-text);
}
.venery-root[data-follow-theme="true"] .v-top,
.venery-root[data-follow-theme="true"] .v-panel,
.venery-root[data-follow-theme="true"] .v-dock {
  background: var(--dsw-alias-bg-layer-1, rgba(10,24,37,.9));
}
.venery-root[data-follow-theme="true"] .v-card,
.venery-root[data-follow-theme="true"] .v-input,
.venery-root[data-follow-theme="true"] .v-select,
.venery-root[data-follow-theme="true"] .v-textarea,
.venery-root[data-follow-theme="true"] .v-btn {
  background-color: var(--dsw-alias-bg-layer-2, rgba(13,32,48,.9));
  color: var(--v-text);
}
.venery-root[data-follow-theme="true"] .v-brand strong,
.venery-root[data-follow-theme="true"] .v-panel-title { color: var(--v-text); }


/* board toolbar: one compact row, never wraps */
.v-board-tools { flex-direction: row; flex-wrap: nowrap; gap: 4px; padding: 6px 8px; align-items: center; }
.v-board-tools .v-select { height: var(--v-control-sm); padding: 0 6px; font-size: 11px; min-width: 0; width: 88px; flex: 1 1 0; }
.v-board-tools .v-board-author { width: 104px; }
.v-board-tools .v-btn { height: var(--v-control-sm); padding: 0 8px; font-size: 11px; flex: none; }
.v-board-tools .v-spacer { flex: 1 1 0; min-width: 0; }
@media (max-width: 1280px) {
  .v-board-tools .v-board-kind, .v-board-tools .v-board-author { width: 68px; }
  .v-board-tools .v-btn { padding: 2px 4px; font-size: 10px; }
}



/* \u2500\u2500 settings drawer: grouped navigation + content \u2500\u2500 */
.v-drawer { width: min(760px, 96vw); }
.v-settings-center {
  width: min(1180px, 96vw); height: auto; max-height: none;
  top: 0; right: 0; bottom: 0; left: auto; transform: none; border-radius: 0; overflow: hidden;
  border-left: 1px solid var(--v-line-strong);
}
.v-settings-layout { flex: 1; min-height: 0; display: grid; grid-template-columns: 188px 236px minmax(0, 1fr); overflow: hidden; }
.v-settings-nav { padding: 10px 8px; overflow: auto; background: rgba(4, 11, 18, 0.55);
  border-right: 1px solid var(--v-line); }
.v-settings-group { margin-bottom: 12px; }
.v-settings-group-label { display: block; height: 28px; padding: 0 10px; font: 600 10px/28px var(--v-font-mono);
  letter-spacing: .12em; color: var(--v-text-3); text-transform: uppercase; }
.v-settings-nav-item { display: block; width: 100%; height: 34px; padding: 0 10px; border: 0; border-left: 2px solid transparent;
  border-radius: 4px; background: transparent; color: var(--v-text-2); text-align: left; font: 500 12px var(--v-font-ui); cursor: pointer; }
.v-settings-nav-item:hover { background: rgba(66, 232, 255, 0.07); color: var(--v-text); }
.v-settings-nav-item[data-active="true"] { background: var(--v-accent-dim); border-left-color: var(--v-accent); color: var(--v-accent); }
.v-settings-content { min-height: 0; overflow: auto; padding: 16px 18px; }

/* \u2500\u2500 trace return-to-latest \u2500\u2500 */
.v-trace-latest { position: absolute; right: 10px; bottom: 10px; z-index: 4; height: 28px; padding: 0 10px;
  border: 1px solid var(--v-line-strong); border-radius: 4px; background: rgba(4, 11, 18, .94);
  color: var(--v-accent); font: 600 11px var(--v-font-ui); cursor: pointer; box-shadow: var(--v-glow-accent); }

/* \u2500\u2500 board timeline \u2500\u2500 */
.v-board-timeline { position: relative; padding-left: 16px; }
.v-board-timeline::before { content: ""; position: absolute; left: 7px; top: 6px; bottom: 6px; width: 1px; background: var(--v-line); }
.v-board-card { position: relative; padding-left: 12px; }
.v-board-card::before { content: ""; position: absolute; left: -13px; top: 14px; width: 6px; height: 6px; border-radius: 50%;
  background: var(--v-accent); box-shadow: 0 0 8px var(--v-accent-glow); }
.v-board-card[data-human="true"] { background: rgba(255, 99, 216, 0.05); border-left: 2px solid var(--v-human); }
.v-board-card[data-human="true"]::before { background: var(--v-human); box-shadow: 0 0 8px rgba(255, 99, 216, .35); }
.v-board-card:hover { border-color: var(--v-line-strong); }

/* \u2500\u2500 topbar breakpoints \u2500\u2500 */
.v-mission-chip strong { color: var(--v-accent); text-transform: uppercase; }
@media (max-width: 1499px) {
  .v-metrics .v-chip:nth-last-child(-n+2) { display: none; }
  }
@media (max-width: 1179px) {
  .v-metrics .v-chip:nth-child(n+5) { display: none; }
  .v-clock { display: none; }
}
@media (max-width: 900px) {
  .v-top { overflow-x: auto; }
  .v-brand-text span { display: none; }
}


.v-btn-content { display: inline-flex; align-items: center; gap: 6px; }
.v-btn[data-icon="true"] { width: var(--v-control); min-width: var(--v-control); padding: 0; }
.v-btn svg { display: block; }
.v-brand { min-width: 182px; }
.v-top .v-select { width: 210px; }
.v-top .v-chip { white-space: nowrap; }


.v-empty-radar { width: 120px; height: 120px; border: 1px solid var(--v-line); border-radius: 50%;
  display: grid; place-items: center; color: var(--v-accent); position: relative; box-shadow: var(--v-glow-accent); }
.v-empty-radar::before { content: ""; position: absolute; inset: 16px; border: 1px dashed var(--v-line); border-radius: 50%; }
.v-empty-radar span { font-size: 40px; line-height: 1; }
.v-empty-title { font-size: 22px; line-height: 1.25; letter-spacing: .04em; color: var(--v-text); }


.v-frame { position: absolute; inset: 6px; pointer-events: none; z-index: 20; }
.v-frame-corner { position: absolute; width: 20px; height: 20px; border: 0 solid rgba(66,232,255,.35); }
.v-frame-corner.tl { left: 0; top: 0; border-left-width: 1px; border-top-width: 1px; }
.v-frame-corner.tr { right: 0; top: 0; border-right-width: 1px; border-top-width: 1px; }
.v-frame-corner.bl { left: 0; bottom: 0; border-left-width: 1px; border-bottom-width: 1px; }
.v-frame-corner.br { right: 0; bottom: 0; border-right-width: 1px; border-bottom-width: 1px; }


/* \u2500\u2500 unified entity detail drawer \u2500\u2500 */
.v-entity-drawer-backdrop { position: fixed; inset: 0; z-index: 100; background: rgba(1,4,8,.54); backdrop-filter: blur(4px); }
.v-entity-drawer { position: fixed; top: 0; right: 0; bottom: 0; z-index: 101; width: min(440px, 96vw);
  display: flex; flex-direction: column; background: linear-gradient(180deg, #081520, #040b12);
  border-left: 1px solid rgba(66,232,255,.38); box-shadow: -24px 0 64px rgba(0,0,0,.58); }
.v-entity-drawer-head { min-height: 56px; padding: 10px 16px; display: flex; align-items: center; gap: 10px;
  border-bottom: 1px solid var(--v-line); }
.v-entity-icon { width: 28px; height: 28px; display: grid; place-items: center; border: 1px solid var(--v-line-strong);
  border-radius: 4px; color: var(--v-accent); font-size: 14px; }
.v-entity-heading { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.v-entity-kind { font: 600 10px var(--v-font-mono); letter-spacing: .12em; color: var(--v-text-3); text-transform: uppercase; }
.v-entity-title { font: 700 16px/1.25 var(--v-font-ui); color: var(--v-text); overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.v-entity-close { width: 30px; height: 30px; flex: none; border: 1px solid var(--v-line); border-radius: 4px;
  background: transparent; color: var(--v-text-2); cursor: pointer; font-size: 14px; }
.v-entity-close:hover { border-color: var(--v-line-strong); color: var(--v-accent); }
.v-entity-body { flex: 1; overflow: auto; padding: 14px 16px 88px; }
.v-entity-actions { position: absolute; left: 0; right: 0; bottom: 0; min-height: 64px; padding: 12px 16px;
  display: flex; justify-content: flex-end; gap: 8px; align-items: center;
  background: linear-gradient(180deg, transparent, #040b12 45%); border-top: 1px solid var(--v-line); }
.v-detail-summary { padding: 10px 12px; border-left: 2px solid var(--v-accent); background: rgba(66,232,255,.055);
  color: var(--v-text-2); font-size: 12px; line-height: 1.65; border-radius: 0 4px 4px 0; }
.v-detail-section { margin-top: 16px; }
.v-detail-section > h4 { font: 700 11px/1.2 var(--v-font-ui); letter-spacing: .08em; color: var(--v-accent); margin-bottom: 8px; }
.v-detail-kv { display: grid; grid-template-columns: 88px minmax(0, 1fr); gap: 8px 12px; font-size: 12px; line-height: 1.55; }
.v-detail-kv dt { color: var(--v-text-3); font-size: 10.5px; font-weight: 500; }
.v-detail-kv dd { color: var(--v-text-2); margin: 0; overflow-wrap: anywhere; }
.v-detail-para { white-space: pre-wrap; font-size: 12px; line-height: 1.7; color: var(--v-text-2); }
.v-code-block { margin: 6px 0; padding: 10px 12px; border: 1px solid var(--v-line); border-radius: 4px;
  background: var(--v-bg-inset); color: var(--v-text-2); font: 400 11px/1.6 var(--v-font-mono); white-space: pre-wrap; overflow-wrap: anywhere; }
.v-entity-refs { display: flex; flex-wrap: wrap; gap: 6px; }
.v-entity-ref { display: inline-flex; align-items: center; min-height: 24px; max-width: 260px; padding: 0 8px;
  border: 1px solid var(--v-line); border-radius: 4px; background: rgba(8,21,32,.82); color: var(--v-text-2);
  font: 500 11px/1.3 var(--v-font-ui); cursor: pointer; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.v-entity-ref:hover { border-color: rgba(66,232,255,.55); color: var(--v-accent); background: rgba(66,232,255,.08); }
.v-entity-ref[data-deleted="true"] { color: var(--v-text-3); border-style: dashed; }
.v-entity-status { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.v-entity-type { font-size: 10.5px; color: var(--v-text-3); }
.v-danger-text { color: var(--v-danger); font-size: 12px; line-height: 1.5; }
.v-technical { margin-top: 16px; border-top: 1px solid var(--v-line); padding-top: 10px; }
.v-technical summary { cursor: pointer; font-size: 10.5px; color: var(--v-text-3); }
.v-technical code { display: block; margin-top: 6px; font: 400 10px/1.45 var(--v-font-mono); color: var(--v-text-3); overflow-wrap: anywhere; }


.v-mission-status { display: flex; flex-direction: column; justify-content: center; gap: 1px; height: 38px;
  padding: 4px 10px; border: 1px solid var(--v-line); border-radius: 4px; background: rgba(66,232,255,.05); }
.v-mission-status[data-tone="warning"] { background: rgba(255,182,72,.08); border-color: rgba(255,182,72,.28); }
.v-mission-status[data-tone="danger"] { background: rgba(255,95,126,.08); border-color: rgba(255,95,126,.3); }
.v-mission-status[data-tone="success"] { background: rgba(57,230,162,.08); border-color: rgba(57,230,162,.28); }
.v-mission-label { font: 600 10px/1.1 var(--v-font-mono); letter-spacing: .1em; color: var(--v-text-3); text-transform: uppercase; }
.v-mission-status strong { font: 600 11px/1.2 var(--v-font-ui); color: var(--v-text); white-space: nowrap; }
.v-mission-status em { font: 400 10px/1.2 var(--v-font-ui); color: var(--v-text-3); font-style: normal; white-space: nowrap; }


.v-card-context { font: 400 11px/1.5 var(--v-font-ui); color: var(--v-text-2); overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.v-card-meta { font: 400 10px/1.4 var(--v-font-mono); color: var(--v-text-3); display: flex; align-items: center; gap: 8px; white-space: nowrap; overflow: hidden; margin-top: 3px; }
.v-detail-cta { margin-top: 5px; text-align: right; font: 500 10.5px var(--v-font-ui); color: var(--v-accent); opacity: .75; }
.v-card:hover .v-detail-cta { opacity: 1; }


.v-badge[data-tone="success"] { color: var(--v-success); border-color: rgba(57,230,162,.4); background: rgba(57,230,162,.08); }
.v-badge[data-tone="warning"] { color: var(--v-warning); border-color: rgba(255,182,72,.4); background: rgba(255,182,72,.08); }
.v-badge[data-tone="danger"] { color: var(--v-danger); border-color: rgba(255,95,126,.4); background: rgba(255,95,126,.08); }
.v-badge[data-tone="info"] { color: var(--v-info); border-color: rgba(108,140,255,.4); background: rgba(108,140,255,.08); }
.v-badge[data-tone="human"] { color: var(--v-human); border-color: rgba(255,99,216,.4); background: rgba(255,99,216,.08); }
.v-badge[data-tone="neutral"] { color: var(--v-text-3); }


.v-trace-context { font: 400 10.5px/1.35 var(--v-font-ui); color: var(--v-text-3); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }


.v-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 12px; align-items: start; }
.v-task-form-grid { grid-template-columns: minmax(0,1.4fr) 140px 160px; align-items: end; }
.v-form-grid-wide { grid-template-columns: minmax(0,1fr) minmax(0,1fr); margin-top: 8px; }
.v-form-hint { grid-column: 1 / -1; font-size: 10px; color: var(--v-text-3); }


.v-btn[data-size="sm"] { height: 28px; min-width: 28px; padding: 0 8px; font-size: 11px; }
.v-btn[data-size="lg"] { height: 36px; min-width: 36px; padding: 0 16px; font-size: 12.5px; }
.v-btn[data-icon="true"] { width: 30px; min-width: 30px; height: 30px; padding: 0; }
.v-btn[data-loading="true"] { cursor: progress; opacity: .85; }
.v-btn-spinner { width: 12px; height: 12px; border: 2px solid currentColor; border-right-color: transparent;
  border-radius: 50%; animation: v-spin .7s linear infinite; flex: none; }
@keyframes v-spin { to { transform: rotate(360deg); } }
.v-route-table { border: 1px solid var(--v-line); border-radius: 4px; overflow: hidden; }
.v-route-row { display: grid; grid-template-columns: 78px 150px minmax(0, 1fr) 74px; gap: 10px; align-items: center;
  min-height: 38px; padding: 6px 10px; border-bottom: 1px solid var(--v-line); }
.v-route-row:last-child { border-bottom: 0; }
.v-route-row[data-invalid="true"] { background: rgba(255,182,72,.06); }
.v-route-role { font: 600 11px var(--v-font-ui); color: var(--v-text); white-space: nowrap; }
.v-route-tier { font: 500 10.5px var(--v-font-mono); color: var(--v-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.v-route-result { font: 400 10.5px var(--v-font-ui); color: var(--v-text-3); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.v-entity-inline-row { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.v-entity-inline-row .v-select { flex: 1 1 0; min-width: 0; }
.v-stats { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
.v-stats::-webkit-scrollbar { display: none; }


.v-layout-drawer-toggles { position: fixed; right: 12px; bottom: calc(var(--v-dock, 252px) + 12px); z-index: 55; display: flex; gap: 6px;
  padding: 6px; border: 1px solid var(--v-line); border-radius: 6px; background: rgba(4,11,18,.92); }
.v-side-drawer-backdrop { position: fixed; inset: 0; z-index: 58; background: rgba(2,5,10,.62); backdrop-filter: blur(3px); }
.v-side-drawer { position: fixed; top: 0; bottom: 0; z-index: 59; width: min(340px, 92vw); display: flex;
  background: var(--v-bg-hull); box-shadow: 0 0 48px rgba(0,0,0,.6); }
.v-side-drawer.left { left: 0; border-right: 1px solid var(--v-line-strong); }
.v-side-drawer.right { right: 0; border-left: 1px solid var(--v-line-strong); }
.v-side-drawer .v-panel { flex: 1; border: 0; border-radius: 0; }


.v-graph-marquee { position: absolute; left: 12px; right: 12px; top: 8px; z-index: 6; height: 28px; overflow: hidden;
  border: 1px solid var(--v-line); border-radius: 4px; background: rgba(4,11,18,.88); backdrop-filter: blur(7px);
  box-shadow: 0 6px 18px rgba(0,0,0,.28); }
.v-marquee-track { display: flex; align-items: center; height: 100%; white-space: nowrap; width: max-content; will-change: transform;
  animation: v-marquee-scroll 26s linear infinite; }
.v-marquee-content { display: flex; align-items: center; gap: 8px; padding-right: 48px; flex: none; }
.v-graph-marquee:hover .v-marquee-track { animation-play-state: paused; }
.v-marquee-label { font: 600 10px var(--v-font-mono); letter-spacing: .1em; color: var(--v-accent); }
.v-marquee-task { display: inline-flex; align-items: center; gap: 5px; padding: 1px 6px; border: 1px solid var(--v-line); border-radius: 3px; color: var(--v-text-2); }
.v-marquee-task b { color: var(--v-text-3); font-weight: 500; }
.v-marquee-task em { font-style: normal; color: var(--v-accent); font-size: 10px; }
.v-marquee-state { font-style: normal; font-size: 10px; color: var(--v-warning); }
.v-marquee-state[data-tone="success"] { color: var(--v-success); }
.v-marquee-state[data-tone="danger"] { color: var(--v-danger); }
.v-marquee-muted { color: var(--v-text-3); }
.v-marquee-sep { width: 1px; height: 12px; background: var(--v-line); margin: 0 4px; }
@keyframes v-marquee-scroll { from { transform: translateX(0); } to { transform: translateX(-50%); } }

.v-settings-breadcrumb { margin-left: 12px; font: 400 10.5px var(--v-font-mono); color: var(--v-text-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.v-settings-a { padding: 10px 8px; overflow: auto; background: rgba(4, 11, 18, 0.55); border-right: 1px solid var(--v-line); }
.v-settings-a-item { display: flex; align-items: center; gap: 8px; width: 100%; height: 42px; padding: 0 10px; margin-bottom: 4px;
  border: 1px solid transparent; border-left: 2px solid transparent; border-radius: 4px; background: transparent;
  color: var(--v-text-2); text-align: left; font: 600 12px var(--v-font-ui); cursor: pointer; }
.v-settings-a-item:hover { background: rgba(66,232,255,.06); color: var(--v-text); }
.v-settings-a-item[data-active="true"] { background: var(--v-accent-dim); border-left-color: var(--v-accent); color: var(--v-accent); }
.v-settings-a-icon { width: 20px; text-align: center; color: var(--v-accent); }
.v-settings-b { padding: 10px 8px; overflow: auto; background: rgba(2, 8, 14, 0.35); border-right: 1px solid var(--v-line); }
.v-settings-b-item { display: flex; flex-direction: column; gap: 2px; width: 100%; padding: 8px 10px; margin-bottom: 4px;
  border: 1px solid transparent; border-radius: 4px; background: transparent; text-align: left; cursor: pointer; }
.v-settings-b-item strong { font: 600 11.5px var(--v-font-ui); color: var(--v-text-2); }
.v-settings-b-item span { font: 400 10px/1.35 var(--v-font-ui); color: var(--v-text-3); }
.v-settings-b-item:hover { background: rgba(66,232,255,.05); }
.v-settings-b-item[data-active="true"] { background: rgba(66,232,255,.07); border-color: rgba(66,232,255,.2); }
.v-settings-b-item[data-active="true"] strong { color: var(--v-accent); }
.v-settings-c { min-width: 0; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }
.v-settings-page-head { flex: 0 0 auto; padding: 14px 18px 10px; border-bottom: 1px solid var(--v-line); }
.v-settings-c { min-height: 0; }
.v-settings-page-head h3 { font: 700 18px/1.25 var(--v-font-ui); color: var(--v-text); margin: 0; }
.v-settings-page-head p { margin: 4px 0 0; font: 400 11px/1.45 var(--v-font-ui); color: var(--v-text-3); }
.v-settings-page-body { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 14px 18px 28px; }
.v-prompt-subtabs { display: flex; gap: 4px; flex-wrap: nowrap; overflow-x: auto; margin-bottom: 10px; }
.v-prompt-subtabs .v-tab { height: 28px; padding: 0 10px; }


.v-prompt-field .v-textarea { min-height: 320px; font-size: 12px; line-height: 1.65; padding: 12px; }
.v-prompt-field { margin-bottom: 14px; }


.v-preview-select-label { font: 600 11px var(--v-font-ui); color: var(--v-text-2); white-space: nowrap; }
.v-preview-heading { margin: 16px 0 8px; font: 700 12px var(--v-font-ui); color: var(--v-accent); letter-spacing: .04em; }
.v-preview-final { min-height: 220px; max-height: 420px; overflow: auto; max-width: 100%; box-sizing: border-box; white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; }
.v-preview-section { margin-bottom: 10px; border: 1px solid var(--v-line); border-radius: 4px; overflow: hidden; }
.v-preview-section-head { display: flex; justify-content: space-between; gap: 10px; padding: 7px 10px; min-width: 0; overflow: hidden;
  border-bottom: 1px solid var(--v-line); background: rgba(66,232,255,.04); font: 600 10.5px var(--v-font-ui); color: var(--v-text-2); overflow-wrap: anywhere; }
.v-preview-section-head span { flex: 0 0 auto; font: 400 10px var(--v-font-mono); color: var(--v-text-3); white-space: nowrap; }
.v-preview-section .v-code-block { margin: 0; max-height: 280px; max-width: 100%; overflow: auto; border: 0; border-radius: 0; white-space: pre-wrap; overflow-wrap: anywhere; box-sizing: border-box; }


.v-form-actions { margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--v-line); display: flex; justify-content: flex-end; gap: 8px; }


.v-settings-page-body > div > .v-btn:last-child { display: flex; width: max-content; margin: 18px 0 0 auto; }


.v-capability-card { border: 1px solid var(--v-line); border-radius: 6px; background: rgba(10,24,37,.72); padding: 10px 12px; margin-bottom: 8px; }
.v-capability-row { display: flex; align-items: center; gap: 8px; min-height: 40px; padding: 4px 6px; border-bottom: 1px solid var(--v-line); }
.v-capability-path { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font: 400 11px var(--v-font-mono); color: var(--v-text-2); }
.v-capability-meta { font: 400 10.5px var(--v-font-mono); color: var(--v-text-3); white-space: nowrap; }
.v-assign-row { display: grid; grid-template-columns: 150px minmax(0,1fr) 96px; gap: 10px; align-items: center;
  min-height: 48px; border-bottom: 1px solid var(--v-line); }
.v-assign-role { display: flex; flex-direction: column; gap: 2px; }
.v-assign-role strong { font: 600 12px var(--v-font-ui); color: var(--v-text); }
.v-assign-role span { font: 400 10px var(--v-font-ui); color: var(--v-text-3); }
.v-assign-chips { display: flex; gap: 4px; flex-wrap: wrap; min-width: 0; }
.v-assign-editor h4 { margin: 12px 0 6px; font: 700 11px var(--v-font-ui); color: var(--v-accent); }
.v-warning-box { border-left: 2px solid var(--v-warning); background: rgba(255,182,72,.06); padding: 10px 12px;
  margin: 8px 0 12px; color: var(--v-text-2); font: 400 11.5px/1.65 var(--v-font-ui); }


.v-capability-dir { border-bottom: 1px solid var(--v-line); padding-bottom: 4px; margin-bottom: 4px; }
.v-capability-dir-options { display: flex; align-items: center; gap: 10px; padding: 2px 6px 4px; flex-wrap: wrap; min-width: 0; }
.v-capability-dir-options .v-input { font-size: 10.5px; }
.v-capability-warnings { margin: 2px 6px 6px; padding: 6px 8px; border-left: 2px solid var(--v-warning); background: rgba(255,182,72,.05); }
.v-capability-warnings summary { cursor: pointer; font: 600 10.5px var(--v-font-ui); color: var(--v-warning); }
.v-capability-help { margin: 10px 0; border: 1px solid var(--v-line); border-radius: 4px; padding: 8px 10px; background: rgba(5,14,23,.4); }
.v-capability-help summary { cursor: pointer; font: 600 11.5px var(--v-font-ui); color: var(--v-accent); }
.v-capability-help .v-muted { margin-top: 4px; line-height: 1.6; }


.v-model-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px; padding-top: 12px; border-top: 1px solid var(--v-line); }


@media (max-width: 1080px) {
  .v-settings-layout { grid-template-columns: 168px 200px minmax(0,1fr); }
}
@media (max-width: 899px) {
  .v-settings-center { width: 100vw; height: auto; max-height: none; top: 0; right: 0; bottom: 0; left: auto; transform: none; border-radius: 0; }
  .v-settings-layout { grid-template-columns: minmax(0,1fr); grid-template-rows: auto auto minmax(0,1fr); }
  .v-settings-a { display: flex; flex-direction: row; overflow-x: auto; padding: 6px; border-right: 0; border-bottom: 1px solid var(--v-line); }
  .v-settings-a-item { width: auto; min-width: max-content; height: 34px; margin: 0 4px 0 0; border-left: 0; border-bottom: 2px solid transparent; }
  .v-settings-a-item[data-active="true"] { border-left-color: transparent; border-bottom-color: var(--v-accent); }
  .v-settings-b { display: flex; flex-direction: row; overflow-x: auto; padding: 5px 6px; border-right: 0; border-bottom: 1px solid var(--v-line); }
  .v-settings-b-item { width: auto; min-width: max-content; margin: 0 4px 0 0; }
  .v-settings-b-item span { display: none; }
  .v-settings-c { min-height: 0; }
  .v-settings-page-head h3 { font-size: 16px; }
}





@media (max-width: 720px) {
  .v-settings-page-body { padding: 10px 12px 16px; }
  .v-settings-page-head { padding: 10px 12px 8px; }
  .v-settings-breadcrumb { display: none; }
}


.v-settings-page > div > .v-btn:last-child { display: flex; width: max-content; margin: 18px 0 0 auto; }
.v-settings-page > div > .v-form-actions { justify-content: flex-end; }
.v-settings-page > div > .v-model-actions { justify-content: flex-end; }


.v-wechat-qr { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; margin: 12px 0; padding: 12px; border: 1px solid var(--v-line); border-radius: 6px; background: rgba(5,14,23,.55); }
.v-wechat-qr-img { width: 220px; height: 220px; object-fit: contain; border-radius: 6px; background: #fff; padding: 6px; }
.v-wechat-qr .v-muted { margin: 0; }
.v-wechat-link { color: var(--v-accent); font-size: 11px; text-decoration: underline; }

@media (prefers-reduced-motion: reduce) {
  .v-trace-pulse, .v-lane-chip[data-live="true"] i, .v-recovery-bubble, .v-recovery-bubble-dot { animation: none; }
  .venery-root::after, .v-dot[data-live="true"], .v-progress > i { animation: none; }
  .venery-root * { transition: none; }
}

/* ---------------------------------------------------------------- agent audit */
.v-audit-backdrop { position: fixed; inset: 0; z-index: 120; background: rgba(2, 6, 11, .74); backdrop-filter: blur(5px); display: flex; align-items: center; justify-content: center; padding: 16px; }
.v-audit-panel { z-index: 121; width: min(1120px, 100%); height: calc(100vh - 32px); max-height: 980px; display: flex; flex-direction: column; overflow: hidden; background: linear-gradient(180deg, #07131f 0%, #050c14 100%); border: 1px solid rgba(66, 232, 255, .30); border-radius: 8px; box-shadow: 0 24px 80px rgba(0, 0, 0, .68), 0 0 0 1px rgba(66, 232, 255, .06) inset; color: var(--v-text, #d8e9f2); }
.v-audit-header { height: 56px; flex: 0 0 56px; display: flex; align-items: center; gap: 10px; padding: 0 14px; border-bottom: 1px solid var(--v-line, rgba(66, 232, 255, .16)); }
.v-audit-title { font-weight: 700; letter-spacing: .08em; margin-right: auto; }
.v-audit-picker { display: flex; align-items: center; gap: 6px; min-width: 0; }
.v-audit-select { max-width: 420px; min-width: 210px; }
.v-audit-summary { height: 44px; flex: 0 0 44px; display: flex; align-items: center; gap: 14px; padding: 0 14px; border-bottom: 1px solid var(--v-line, rgba(66, 232, 255, .16)); color: var(--v-text-2, #9db4c4); font-size: 12px; }
.v-audit-stream { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 18px 28px; display: flex; flex-direction: column; gap: 10px; }
.v-audit-stream > * { content-visibility: auto; contain-intrinsic-size: 72px; }
.v-audit-footer { height: 34px; flex: 0 0 34px; display: flex; align-items: center; padding: 0 14px; border-top: 1px solid var(--v-line, rgba(66, 232, 255, .16)); color: var(--v-text-3, #6f8797); font-size: 11px; }
.v-audit-divider { align-self: center; margin: 8px 0; padding: 2px 12px; border: 1px solid var(--v-line, rgba(66, 232, 255, .18)); border-radius: 999px; color: var(--v-text-3, #6f8797); font-size: 11px; font-family: var(--v-mono, ui-monospace, monospace); }
.v-audit-create-card, .v-audit-prompt-card, .v-audit-tool, .v-audit-outcome, .v-audit-bubble, .v-audit-trace { border: 1px solid var(--v-line, rgba(66, 232, 255, .16)); border-radius: 6px; background: rgba(8, 22, 34, .72); padding: 10px 12px; }
.v-audit-create-card > header, .v-audit-prompt-card > header { font-weight: 600; margin-bottom: 8px; }
.v-audit-kv { display: grid; grid-template-columns: 110px 1fr; gap: 4px 10px; margin: 0; font-size: 12px; }
.v-audit-kv dt { color: var(--v-text-3, #6f8797); }
.v-audit-kv dd { margin: 0; word-break: break-word; }
.v-audit-prompt-card { padding: 8px 12px; }
.v-audit-prompt-block { border-top: 1px solid var(--v-line, rgba(66, 232, 255, .10)); padding: 6px 0; }
.v-audit-prompt-block summary, .v-audit-reasoning summary, .v-audit-trace summary { cursor: pointer; color: var(--v-text-2, #9db4c4); font-size: 12px; }
.v-audit-pre, .v-audit-command, .v-audit-result { margin: 6px 0 0; padding: 8px; max-height: 360px; overflow: auto; white-space: pre-wrap; word-break: break-word; background: rgba(2, 8, 14, .8); border: 1px solid rgba(66, 232, 255, .10); border-radius: 4px; color: #cfe7f3; font-family: var(--v-mono, ui-monospace, monospace); font-size: 11px; line-height: 1.5; }
.v-audit-command { color: #9fe8ff; }
.v-audit-bubble { max-width: 88%; }
.v-audit-bubble[data-role='user'] { align-self: flex-end; border-color: rgba(57, 230, 162, .28); background: rgba(12, 40, 32, .45); }
.v-audit-bubble[data-role='assistant'] { align-self: flex-start; }
.v-audit-bubble-meta { font-family: var(--v-mono, ui-monospace, monospace); font-size: 10px; color: var(--v-text-3, #6f8797); margin-bottom: 5px; }
.v-audit-bubble-body { font-size: 13px; line-height: 1.6; word-break: break-word; }
.v-audit-md-p { margin: 0 0 6px; }
.v-audit-md-h1, .v-audit-md-h2, .v-audit-md-h3 { margin: 10px 0 6px; font-size: 14px; }
.v-audit-md-code { margin: 6px 0; padding: 8px; overflow: auto; background: rgba(2, 8, 14, .8); border-radius: 4px; font-family: var(--v-mono, ui-monospace, monospace); font-size: 11px; }
.v-audit-md-gap { height: 6px; }
.v-audit-reasoning { margin: 4px 0 6px; }
.v-audit-tool > header { display: flex; align-items: center; gap: 8px; }
.v-audit-tool-name { font-family: var(--v-mono, ui-monospace, monospace); font-size: 11px; color: #8fe7ff; }
.v-audit-tool-purpose { flex: 1; color: var(--v-text-2, #9db4c4); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.v-audit-tool-status { font-size: 10px; color: var(--v-text-3, #6f8797); }
.v-audit-tool[data-status='error'] .v-audit-tool-status { color: #ff7b8d; }
.v-audit-tool-actions { display: flex; align-items: center; gap: 8px; margin-top: 6px; }
.v-audit-path { font-family: var(--v-mono, ui-monospace, monospace); font-size: 10px; color: var(--v-text-3, #6f8797); }
.v-audit-outcome { border-left: 3px solid rgba(66, 232, 255, .35); }
.v-audit-outcome[data-status='passed'] { border-left-color: #39e6a2; }
.v-audit-outcome[data-status='failed'] { border-left-color: #ff5f7e; }
.v-audit-outcome[data-status='blocked'] { border-left-color: #ffb648; }
.v-audit-outcome strong { font-size: 12px; }
.v-audit-outcome p { margin: 4px 0; font-size: 12px; white-space: pre-wrap; word-break: break-word; }
.v-audit-meta { font-family: var(--v-mono, ui-monospace, monospace); font-size: 10px; color: var(--v-text-3, #6f8797); }
.v-audit-banner, .v-audit-error { padding: 8px 10px; border: 1px solid rgba(255, 182, 72, .35); border-radius: 4px; font-size: 12px; background: rgba(255, 182, 72, .08); }
.v-audit-error { border-color: rgba(255, 95, 126, .4); background: rgba(255, 95, 126, .08); color: #ffc2ce; }
.v-audit-loading, .v-audit-empty { padding: 24px; text-align: center; color: var(--v-text-3, #6f8797); font-size: 12px; }
.v-audit-new { position: absolute; bottom: 46px; left: 50%; transform: translateX(-50%); z-index: 2; }
@media (max-width: 760px) {
  .v-audit-backdrop { padding: 0; }
  .v-audit-panel { width: 100%; height: 100%; max-height: none; border-radius: 0; }
  .v-audit-select { max-width: 180px; min-width: 120px; }
  .v-audit-summary { overflow-x: auto; white-space: nowrap; }
}
`;

  // src/client/locales.ts
  var NS = "venery";
  var zh = {
    "app.title": "\u72E9\u730E \xB7 \u7EA2\u961F\u63A2\u7D22\u9A7E\u9A76\u8231",
    "app.subtitle": "\u4E8B\u5B9E \u2192 \u63A2\u7D22 \u2192 Task \u2192 \u8BC1\u636E \u2192 QA",
    "project": "\u9879\u76EE",
    "project.new": "\u65B0\u5EFA\u9879\u76EE",
    "project.pick": "\u5207\u6362\u9879\u76EE",
    "project.scope": "\u7F16\u8F91\u8303\u56F4",
    "project.delete": "\u5220\u9664\u9879\u76EE",
    "project.name": "\u9879\u76EE\u540D\uFF08\u901A\u5E38\u662F\u6839\u57DF\u540D\uFF09",
    "project.scopeHint": "\u6388\u6743\u8303\u56F4\uFF0C\u9017\u53F7\u5206\u9694\uFF1B\u53EA\u5141\u8BB8\u8303\u56F4\u5185\u76EE\u6807",
    "project.deleteConfirm": "\u8F93\u5165\u9879\u76EE\u540D\u4EE5\u786E\u8BA4\u5220\u9664\uFF08\u4F1A\u505C\u6B62\u56E2\u961F\u5E76\u6E05\u7406\u5168\u90E8\u6570\u636E\uFF09",
    "project.none": "\u8FD8\u6CA1\u6709\u9879\u76EE",
    "situation.assets": "\u8D44\u4EA7",
    "situation.edges": "\u5173\u7CFB",
    "situation.findings": "\u6F0F\u6D1E",
    "situation.commands": "\u547D\u4EE4",
    "situation.live": "\u5B9E\u65F6",
    "view.assets": "\u8D44\u4EA7\u56FE",
    "view.exploration": "\u63A2\u7D22\u56FE",
    "view.fullscreen": "\u5168\u5C4F\u56FE",
    "view.export": "\u5BFC\u51FA",
    "runtime.pause": "\u6682\u505C",
    "runtime.resume": "\u7EE7\u7EED",
    "runtime.deadline": "\u622A\u6B62",
    "settings": "\u8BBE\u7F6E",
    "connection.online": "\u5DF2\u8FDE\u63A5",
    "connection.offline": "\u79BB\u7EBF",
    "connection.reconnecting": "\u91CD\u8FDE\u4E2D",
    "connection.loading": "\u52A0\u8F7D\u4E2D",
    "connection.error": "\u8FDE\u63A5\u5F02\u5E38",
    "empty.title": "\u521B\u5EFA\u7B2C\u4E00\u4E2A\u9879\u76EE",
    "empty.desc": "\u9879\u76EE\u627F\u8F7D Mission\u3001\u8D44\u4EA7\u3001Task\u3001\u8BC1\u636E\u4E0E\u770B\u677F\u3002\u6267\u884C\u547D\u4EE4\u524D\u8BF7\u5728\u8BBE\u7F6E\u4E2D\u786E\u8BA4\u6388\u6743\u8303\u56F4\u3002",
    "empty.create": "\u521B\u5EFA\u9879\u76EE",
    "trace.title": "\u8F68\u8FF9 / \u56E0\u679C\u94FE",
    "trace.all": "\u5168\u90E8",
    "trace.decision": "\u51B3\u7B56",
    "trace.execution": "\u6267\u884C",
    "trace.discovery": "\u53D1\u73B0",
    "trace.qa": "\u9A8C\u6536",
    "trace.exception": "\u5F02\u5E38",
    "trace.actor": "\u89D2\u8272",
    "trace.hideCommands": "\u9690\u85CF\u672C\u673A\u547D\u4EE4",
    "trace.empty": "\u8FD8\u6CA1\u6709\u8F68\u8FF9\uFF1B\u7CFB\u7EDF\u7B2C\u4E00\u6B21\u6267\u884C\u64CD\u4F5C\u540E\u4F1A\u5728\u8FD9\u91CC\u8BB0\u5F55\u5B8C\u6574\u56E0\u679C\u94FE\u3002",
    "trace.newItems": "\u6709\u65B0\u8F68\u8FF9",
    "graph.zoomIn": "\u653E\u5927",
    "graph.zoomOut": "\u7F29\u5C0F",
    "graph.fit": "\u9002\u5E94\u753B\u5E03",
    "graph.fullscreen": "\u5168\u5C4F",
    "graph.search": "\u641C\u7D22\u8282\u70B9\u2026",
    "graph.filterKind": "\u7C7B\u578B",
    "graph.filterStatus": "\u72B6\u6001",
    "graph.labels": "\u663E\u793A\u6807\u7B7E",
    "graph.showArchived": "\u663E\u793A\u5F52\u6863",
    "graph.empty": "\u8FD8\u6CA1\u6709\u767B\u8BB0\u8D44\u4EA7\uFF1B\u4FE1\u606F\u6536\u96C6\u4E13\u5458\u6267\u884C DNS\u3001\u7AEF\u53E3\u6216\u6307\u7EB9\u4EFB\u52A1\u540E\uFF0C\u8D44\u4EA7\u4F1A\u51FA\u73B0\u5728\u8FD9\u91CC\u3002",
    "graph.markDead": "\u6807\u8BB0\u4E3A\u6B7B\u8DEF",
    "graph.markBlocked": "\u6807\u8BB0\u4E3A\u963B\u65AD",
    "graph.dispatch": "\u6D3E Task",
    "graph.delete": "\u5220\u9664\u8D44\u4EA7",
    "graph.archive": "\u5F52\u6863",
    "graph.focus": "\u805A\u7126",
    "graph.detail": "\u8282\u70B9\u8BE6\u60C5",
    "findings.title": "\u6F0F\u6D1E",
    "findings.empty": "\u6682\u65E0\u6F0F\u6D1E\uFF1BQA \u9A8C\u8BC1\u901A\u8FC7\u540E\uFF0C\u6F0F\u6D1E\u4F1A\u663E\u793A\u5728\u8FD9\u91CC\u5E76\u53EF\u8BA1\u5165\u4EA4\u4ED8\u3002",
    "findings.severity": "\u7EA7\u522B",
    "findings.status": "\u72B6\u6001",
    "findings.detail": "\u6F0F\u6D1E\u8BE6\u60C5",
    "findings.related": "\u5173\u8054\u8D44\u4EA7 / \u547D\u4EE4",
    "findings.update": "\u66F4\u65B0\u72B6\u6001",
    "board.title": "\u770B\u677F",
    "board.kind": "\u7C7B\u578B",
    "board.empty": "\u6682\u65E0\u534F\u4F5C\u8BB0\u5F55\uFF1B\u4EBA\u7C7B\u6307\u4EE4\u3001\u8BA1\u5212\u3001\u53D1\u73B0\u548C\u4EA4\u63A5\u4F1A\u8BB0\u5F55\u5728\u8FD9\u91CC\u3002",
    "board.post": "\u5199\u770B\u677F",
    "board.summary": "\u6458\u8981",
    "board.detail": "\u6B63\u6587",
    "board.author": "\u4F5C\u8005",
    "board.immutable": "\u4EBA\u7C7B\u53D1\u8A00\uFF08\u4E0D\u53EF\u4FEE\u6539\uFF09",
    "dock.chat": "\u5BF9\u8BDD",
    "dock.tasks": "\u4EFB\u52A1",
    "dock.team": "\u961F\u4F0D",
    "chat.placeholder": "\u5BF9\u603B\u6307\u6325\u8BF4\u8BDD\uFF08Enter \u53D1\u9001\uFF0CShift+Enter \u6362\u884C\uFF09",
    "chat.send": "\u53D1\u9001",
    "chat.stop": "\u505C\u6B62",
    "chat.clear": "\u6E05\u7A7A",
    "chat.empty": "\u603B\u6307\u6325\u5728\u6B64\u5F85\u547D",
    "chat.stopped": "\u672C\u8F6E\u5DF2\u505C\u6B62",
    "chat.error": "\u672C\u8F6E\u5931\u8D25",
    "tasks.stats": "\u4EFB\u52A1\u7EDF\u8BA1",
    "tasks.meeting": "\u4F1A\u8BAE",
    "tasks.convene": "\u53EC\u5F00\u4F1A\u8BAE",
    "tasks.closeMeeting": "\u5173\u95ED\u4F1A\u8BAE",
    "tasks.newTask": "\u65B0\u5EFA\u4EFB\u52A1",
    "tasks.dispatch": "\u6D3E\u53D1",
    "tasks.qaAccept": "\u901A\u8FC7",
    "tasks.qaReject": "\u9A73\u56DE",
    "tasks.empty": "\u6682\u65E0\u4EFB\u52A1\uFF1B\u6279\u51C6\u8BA1\u5212\u6216\u70B9\u51FB\u201C\u65B0\u5EFA\u4EFB\u52A1\u201D\u521B\u5EFA\u53EF\u9A8C\u6536\u5DE5\u4F5C\u3002",
    "tasks.acceptance": "\u9A8C\u6536",
    "tasks.goal": "\u76EE\u6807",
    "tasks.owner": "\u6267\u884C",
    "tasks.evidence": "\u8BC1\u636E",
    "tasks.pause": "\u6682\u505C\u56E2\u961F",
    "tasks.resume": "\u7EE7\u7EED\u56E2\u961F",
    "tasks.finish": "\u5BA3\u5E03\u5B8C\u6210",
    "team.empty": "\u6682\u65E0\u6210\u5458\uFF1B\u6D3E\u53D1\u4EFB\u52A1\u540E\u7CFB\u7EDF\u4F1A\u521B\u5EFA\u5BF9\u5E94\u4E13\u5458\u3002",
    "team.stop": "\u505C\u6B62",
    "team.stopAll": "\u5168\u90E8\u6682\u505C",
    "team.dispatch": "\u6D3E\u6D3B",
    "team.role": "\u89D2\u8272",
    "team.model": "\u6A21\u578B\u6863\u4F4D",
    "team.codename": "\u4EE3\u53F7",
    "team.taskTitle": "\u4EFB\u52A1\u6807\u9898",
    "team.taskGoal": "\u4EFB\u52A1\u76EE\u6807",
    "team.skills": "\u6280\u80FD",
    "team.prompt": "\u9644\u52A0\u63D0\u793A\u8BCD",
    "settings.title": "\u8BBE\u7F6E",
    "settings.custom": "\u6A21\u578B\u6CE8\u518C\u8868",
    "settings.operator": "\u7CFB\u7EDF\u8EAB\u4EFD",
    "settings.agents": "Agent / \u8FD0\u884C\u65F6",
    "settings.security": "\u547D\u4EE4\u4E0E\u5B89\u5168",
    "settings.exploration": "\u63A2\u7D22",
    "settings.report": "\u62A5\u544A",
    "settings.models": "\u6A21\u578B",
    "settings.roles": "\u89D2\u8272\u4E0E\u63D0\u793A\u8BCD",
    "settings.memory": "\u8BB0\u5FC6",
    "settings.skills": "\u6280\u80FD",
    "settings.mcp": "MCP",
    "settings.automation": "\u81EA\u52A8\u5316",
    "settings.board": "\u4F1A\u8BAE / \u770B\u677F",
    "settings.appearance": "\u5916\u89C2",
    "settings.close": "\u5173\u95ED",
    "settings.save": "\u4FDD\u5B58",
    "settings.saved": "\u5DF2\u4FDD\u5B58",
    "settings.memory.empty": "\u6682\u65E0\u8BB0\u5FC6",
    "settings.memory.add": "\u65B0\u589E\u8BB0\u5FC6",
    "settings.memory.title": "\u6807\u9898",
    "settings.memory.content": "\u5185\u5BB9",
    "settings.memory.scope": "\u4F5C\u7528\u57DF",
    "settings.memory.source": "\u6765\u6E90",
    "settings.memory.confidence": "\u7F6E\u4FE1\u5EA6",
    "settings.memory.delete": "\u5220\u9664",
    "settings.mcp.hint": "\u53EA\u5217\u51FA\u5DF2\u914D\u7F6E\u7684 MCP \u670D\u52A1\uFF1B\u63D2\u4EF6\u4E0D\u4F1A\u52A8\u6001\u542F\u52A8\u65B0\u670D\u52A1\u3002",
    "settings.skills.hint": "\u6280\u80FD\u7531 DSH \u4F1A\u8BDD\u63D0\u4F9B\uFF1BTask \u7EA7 Agent Spec \u53EF\u8986\u76D6\u3002",
    "settings.automation.empty": "\u6682\u65E0\u89C4\u5219",
    "settings.automation.add": "\u65B0\u589E\u89C4\u5219",
    "settings.automation.enabled": "\u542F\u7528",
    "settings.automation.eventType": "\u4E8B\u4EF6\u7C7B\u578B",
    "settings.automation.titleTemplate": "\u6807\u9898\u6A21\u677F",
    "settings.automation.goalTemplate": "\u76EE\u6807\u6A21\u677F",
    "settings.automation.acceptanceTemplate": "\u9A8C\u6536\u6A21\u677F",
    "settings.automation.role": "\u6267\u884C\u89D2\u8272",
    "settings.automation.risk": "\u98CE\u9669\u7B49\u7EA7",
    "settings.automation.cooldown": "\u51B7\u5374\uFF08\u6BEB\u79D2\uFF09",
    "settings.automation.remove": "\u5220\u9664\u89C4\u5219",
    "settings.models.hint": "\u6A21\u578B\u5BC6\u94A5\u53EA\u4FDD\u5B58\u5728 DSH credentials\uFF1B\u6B64\u5904\u4EC5\u5F15\u7528\u89D2\u8272\u6863\u4F4D\u3002",
    "settings.appearance.hint": "\u5916\u89C2\u9075\u5FAA DSH \u4E3B\u9898\uFF1B\u672C\u63D2\u4EF6\u53EA\u4F7F\u7528\u4E3B\u9898 token\u3002",
    "common.cancel": "\u53D6\u6D88",
    "common.confirm": "\u786E\u8BA4",
    "common.delete": "\u5220\u9664",
    "common.save": "\u4FDD\u5B58",
    "common.retry": "\u91CD\u8BD5",
    "common.loading": "\u52A0\u8F7D\u4E2D\u2026",
    "common.error": "\u9519\u8BEF",
    "common.none": "\u65E0",
    "common.unknown": "\u672A\u77E5",
    "common.copied": "\u5DF2\u590D\u5236",
    "common.copy": "\u590D\u5236",
    "common.untitled": "\u672A\u547D\u540D",
    "common.approve": "\u6279\u51C6",
    "common.reopen": "\u91CD\u5F00",
    "common.cancelTask": "\u53D6\u6D88\u4EFB\u52A1",
    "common.reason": "\u539F\u56E0",
    "common.note": "\u8BF4\u660E",
    "status.proposed": "\u5F85\u6279\u51C6",
    "status.approved": "\u5DF2\u6279\u51C6",
    "status.ready": "\u5F85\u9886\u53D6",
    "status.running": "\u6267\u884C\u4E2D",
    "status.review": "\u5F85\u9A8C\u6536",
    "status.passed": "\u5DF2\u901A\u8FC7",
    "status.failed": "\u5931\u8D25",
    "status.blocked": "\u963B\u585E",
    "status.canceled": "\u5DF2\u53D6\u6D88",
    "status.idle": "\u7A7A\u95F2",
    "status.offboarded": "\u5DF2\u79BB\u5C97",
    "status.open": "\u5F00\u653E",
    "status.verified": "\u5DF2\u9A8C\u8BC1",
    "status.false-positive": "\u8BEF\u62A5",
    "status.fixed": "\u5DF2\u4FEE\u590D",
    "role.human": "\u4EBA\u7C7B",
    "role.commander": "\u603B\u6307\u6325",
    "role.staff": "\u53C2\u8C0B",
    "role.specialist": "\u4E13\u5458",
    "role.qa": "QA",
    "role.system": "\u7CFB\u7EDF",
    "reason.noProject": "\u6CA1\u6709\u6253\u5F00\u9879\u76EE",
    "reason.loading": "\u6B63\u5728\u52A0\u8F7D",
    "reason.paused": "\u56E2\u961F\u5DF2\u6682\u505C",
    "reason.notPaused": "\u56E2\u961F\u672A\u6682\u505C",
    "reason.notRunning": "\u56E2\u961F\u672A\u8FD0\u884C",
    "reason.deadline": "\u5DF2\u5230\u622A\u6B62\u65F6\u95F4",
    "reason.noTaskForm": "\u4EFB\u52A1\u8868\u5355\u4E0D\u5B8C\u6574",
    "reason.agentBusy": "\u6CA1\u6709\u7A7A\u95F2\u4E13\u5458",
    "reason.noMission": "\u6CA1\u6709 Mission",
    "reason.meetingOpen": "\u5DF2\u6709\u8FDB\u884C\u4E2D\u7684\u4F1A\u8BAE",
    "reason.needReview": "\u53EA\u6709\u5F85\u9A8C\u6536\u4EFB\u52A1\u53EF\u4EE5\u64CD\u4F5C",
    "reason.noEvidence": "\u8BE5 Task \u6CA1\u6709\u8BC1\u636E",
    "reason.noRules": "\u6682\u65E0\u81EA\u52A8\u5316\u89C4\u5219",
    "reason.permission": "\u6743\u9650\u4E0D\u8DB3",
    "panel.label": "\u72E9\u730E",
    "panel.title": "\u72E9\u730E \xB7 \u7EA2\u961F\u63A2\u7D22"
  };
  var en = {
    "app.title": "Venery \xB7 Red-team exploration cockpit",
    "app.subtitle": "Facts \u2192 exploration \u2192 tasks \u2192 evidence \u2192 QA",
    "project": "Project",
    "project.new": "New project",
    "project.pick": "Switch project",
    "project.scope": "Edit scope",
    "project.delete": "Delete project",
    "project.name": "Project name (usually the root domain)",
    "project.scopeHint": "Authorized scope, comma separated; only in-scope targets are allowed",
    "project.deleteConfirm": "Type the project name to confirm deletion (stops the team and removes all data)",
    "project.none": "No project yet",
    "situation.assets": "Assets",
    "situation.edges": "Edges",
    "situation.findings": "Findings",
    "situation.commands": "Commands",
    "situation.live": "Live",
    "view.assets": "Asset graph",
    "view.exploration": "Exploration graph",
    "view.fullscreen": "Fullscreen",
    "view.export": "Export",
    "runtime.pause": "Pause",
    "runtime.resume": "Resume",
    "runtime.deadline": "Deadline",
    "settings": "Settings",
    "connection.online": "Connected",
    "connection.offline": "Offline",
    "connection.reconnecting": "Reconnecting",
    "connection.loading": "Loading",
    "connection.error": "Connection error",
    "empty.title": "Create your first project",
    "empty.desc": "A project holds the Mission, assets, tasks, evidence, and board. Confirm scope before running commands.",
    "empty.create": "Create project",
    "trace.title": "Trace / causal chain",
    "trace.all": "All",
    "trace.decision": "Decisions",
    "trace.execution": "Execution",
    "trace.discovery": "Discovery",
    "trace.qa": "QA",
    "trace.exception": "Exceptions",
    "trace.actor": "Actor",
    "trace.hideCommands": "Hide local commands",
    "trace.empty": "No trace yet",
    "trace.newItems": "New trace",
    "graph.zoomIn": "Zoom in",
    "graph.zoomOut": "Zoom out",
    "graph.fit": "Fit",
    "graph.fullscreen": "Fullscreen",
    "graph.search": "Search nodes\u2026",
    "graph.filterKind": "Kind",
    "graph.filterStatus": "Status",
    "graph.labels": "Labels",
    "graph.showArchived": "Show archived",
    "graph.empty": "No nodes yet. Create a task or let a specialist register assets.",
    "graph.markDead": "Mark dead",
    "graph.markBlocked": "Mark blocked",
    "graph.dispatch": "Dispatch task",
    "graph.delete": "Delete asset",
    "graph.archive": "Archive",
    "graph.focus": "Focus",
    "graph.detail": "Node details",
    "findings.title": "Findings",
    "findings.empty": "No findings yet. Only QA-verified findings are deliverable.",
    "findings.severity": "Severity",
    "findings.status": "Status",
    "findings.detail": "Finding details",
    "findings.related": "Related assets / commands",
    "findings.update": "Update status",
    "board.title": "Board",
    "board.kind": "Kind",
    "board.empty": "No board entries",
    "board.post": "Post",
    "board.summary": "Summary",
    "board.detail": "Detail",
    "board.author": "Author",
    "board.immutable": "Human statement (immutable)",
    "dock.chat": "Chat",
    "dock.tasks": "Tasks",
    "dock.team": "Team",
    "chat.placeholder": "Talk to the commander (Enter to send, Shift+Enter for newline)",
    "chat.send": "Send",
    "chat.stop": "Stop",
    "chat.clear": "Clear",
    "chat.empty": "Commander standing by",
    "chat.stopped": "Turn stopped",
    "chat.error": "Turn failed",
    "tasks.stats": "Task stats",
    "tasks.meeting": "Meeting",
    "tasks.convene": "Convene meeting",
    "tasks.closeMeeting": "Close meeting",
    "tasks.newTask": "New task",
    "tasks.dispatch": "Dispatch",
    "tasks.qaAccept": "Accept",
    "tasks.qaReject": "Reject",
    "tasks.empty": "No tasks",
    "tasks.acceptance": "Acceptance",
    "tasks.goal": "Goal",
    "tasks.owner": "Owner",
    "tasks.evidence": "Evidence",
    "tasks.pause": "Pause team",
    "tasks.resume": "Resume team",
    "tasks.finish": "Close mission",
    "team.empty": "No members",
    "team.stop": "Stop",
    "team.stopAll": "Pause all",
    "team.dispatch": "Dispatch",
    "team.role": "Role",
    "team.model": "Model tier",
    "team.codename": "Codename",
    "team.taskTitle": "Task title",
    "team.taskGoal": "Task goal",
    "team.skills": "Skills",
    "team.prompt": "Extra prompt",
    "settings.title": "Settings",
    "settings.custom": "Model Registry",
    "settings.operator": "Operator",
    "settings.agents": "Agents / Runtime",
    "settings.security": "Command & Security",
    "settings.exploration": "Exploration",
    "settings.report": "Report",
    "settings.models": "Models",
    "settings.roles": "Roles & prompts",
    "settings.memory": "Memory",
    "settings.skills": "Skills",
    "settings.mcp": "MCP",
    "settings.automation": "Automation",
    "settings.board": "Meeting / board",
    "settings.appearance": "Appearance",
    "settings.close": "Close",
    "settings.save": "Save",
    "settings.saved": "Saved",
    "settings.memory.empty": "No memory",
    "settings.memory.add": "Add memory",
    "settings.memory.title": "Title",
    "settings.memory.content": "Content",
    "settings.memory.scope": "Scope",
    "settings.memory.source": "Source",
    "settings.memory.confidence": "Confidence",
    "settings.memory.delete": "Delete",
    "settings.mcp.hint": "Only configured MCP services are listed; the plugin never starts new ones.",
    "settings.skills.hint": "Skills come from the DSH session; a Task-level Agent Spec may override them.",
    "settings.automation.empty": "No rules",
    "settings.automation.add": "Add rule",
    "settings.automation.enabled": "Enabled",
    "settings.automation.eventType": "Event type",
    "settings.automation.titleTemplate": "Title template",
    "settings.automation.goalTemplate": "Goal template",
    "settings.automation.acceptanceTemplate": "Acceptance template",
    "settings.automation.role": "Execution role",
    "settings.automation.risk": "Risk level",
    "settings.automation.cooldown": "Cooldown (ms)",
    "settings.automation.remove": "Remove rule",
    "settings.models.hint": "Model keys live in DSH credentials; this plugin only references role tiers.",
    "settings.appearance.hint": "Appearance follows the DSH theme; this plugin only uses theme tokens.",
    "common.cancel": "Cancel",
    "common.confirm": "Confirm",
    "common.delete": "Delete",
    "common.save": "Save",
    "common.retry": "Retry",
    "common.loading": "Loading\u2026",
    "common.error": "Error",
    "common.none": "None",
    "common.unknown": "Unknown",
    "common.copied": "Copied",
    "common.copy": "Copy",
    "common.untitled": "Untitled",
    "common.approve": "Approve",
    "common.reopen": "Reopen",
    "common.cancelTask": "Cancel task",
    "common.reason": "Reason",
    "common.note": "Note",
    "status.proposed": "Proposed",
    "status.approved": "Approved",
    "status.ready": "Ready",
    "status.running": "Running",
    "status.review": "Review",
    "status.passed": "Passed",
    "status.failed": "Failed",
    "status.blocked": "Blocked",
    "status.canceled": "Canceled",
    "status.idle": "Idle",
    "status.offboarded": "Offboarded",
    "status.open": "Open",
    "status.verified": "Verified",
    "status.false-positive": "False positive",
    "status.fixed": "Fixed",
    "role.human": "Human",
    "role.commander": "Commander",
    "role.staff": "Staff",
    "role.specialist": "Specialist",
    "role.qa": "QA",
    "role.system": "System",
    "reason.noProject": "No project open",
    "reason.loading": "Loading",
    "reason.paused": "Team is paused",
    "reason.notPaused": "Team is not paused",
    "reason.notRunning": "Team is not running",
    "reason.deadline": "Deadline reached",
    "reason.noTaskForm": "Task form is incomplete",
    "reason.agentBusy": "No idle specialist",
    "reason.noMission": "No mission",
    "reason.meetingOpen": "A meeting is already open",
    "reason.needReview": "Only tasks under review are actionable",
    "reason.noEvidence": "This task has no evidence",
    "reason.noRules": "No automation rules",
    "reason.permission": "Permission denied",
    "panel.label": "Venery",
    "panel.title": "Venery \xB7 Red-team exploration"
  };
  function makeTranslator(dict) {
    return (key, vars) => {
      let text = dict[key] ?? key;
      if (vars !== void 0) {
        for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value));
      }
      return text;
    };
  }

  // src/shared/streaming.ts
  function applyAssistantStream(current, event) {
    if (event.role !== "commander") return current;
    if (event.type === "start") {
      const baseContent = event.baseContent ?? "";
      const baseReasoning = event.baseReasoning ?? "";
      return {
        runId: event.runId,
        content: baseContent,
        reasoning: baseReasoning,
        baseContent,
        baseReasoning,
        status: "streaming"
      };
    }
    if (event.type === "end" && (current === null || current.runId !== event.runId)) return current;
    const active = current !== null && current.runId === event.runId ? current : {
      runId: event.runId,
      content: "",
      reasoning: "",
      baseContent: "",
      baseReasoning: "",
      status: "streaming"
    };
    if (event.type === "text") {
      return { ...active, content: active.content + (event.delta ?? ""), status: "streaming" };
    }
    if (event.type === "reasoning") {
      return { ...active, reasoning: active.reasoning + (event.delta ?? ""), status: "streaming" };
    }
    if (event.type === "end") {
      if (event.outcome === "abandoned") {
        return { ...active, content: active.baseContent, reasoning: active.baseReasoning, status: "done" };
      }
      return { ...active, status: "done" };
    }
    return current;
  }

  // src/shared/protocol.ts
  var ROUTES = {
    bootstrap: "/recon/bootstrap",
    api: "/recon/api",
    stream: "/recon/stream",
    asset: "/recon/asset"
  };

  // src/client/api-client.ts
  var ApiError = class extends Error {
    code;
    constructor(code, message) {
      super(message);
      this.name = "ApiError";
      this.code = code;
    }
  };
  var ApiClient = class {
    csrfToken = null;
    async post(op, projectId, payload, idempotencyKey, expectedSeq) {
      if (this.csrfToken === null) throw new ApiError("UNAUTHENTICATED", "\u5C1A\u672A\u83B7\u53D6 CSRF token");
      const body = { op, payload };
      if (projectId !== null) body.projectId = projectId;
      if (idempotencyKey !== void 0) body.idempotencyKey = idempotencyKey;
      if (expectedSeq !== void 0) body.expectedSeq = expectedSeq;
      let response;
      try {
        response = await fetch(ROUTES.api, {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json", "x-csrf-token": this.csrfToken },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(9e5)
        });
      } catch (error) {
        throw new ApiError("INTERNAL", `\u7F51\u7EDC\u8BF7\u6C42\u5931\u8D25\uFF1A${error instanceof Error ? error.message : String(error)}`);
      }
      let parsed;
      try {
        parsed = await response.json();
      } catch {
        throw new ApiError("INTERNAL", `\u670D\u52A1\u7AEF\u8FD4\u56DE\u975E\u6CD5\u54CD\u5E94\uFF08HTTP ${response.status}\uFF09`);
      }
      if (!parsed.ok || parsed.error !== void 0) {
        throw new ApiError(parsed.error?.code ?? "INTERNAL", parsed.error?.message ?? `\u8BF7\u6C42\u5931\u8D25\uFF08HTTP ${response.status}\uFF09`);
      }
      return parsed;
    }
    async bootstrap() {
      let lastError = null;
      const delays = [250, 500, 1e3, 1500, 2500];
      for (let attempt = 0; attempt <= delays.length; attempt++) {
        try {
          const response = await fetch(ROUTES.bootstrap, { credentials: "same-origin" });
          if (response.ok) {
            const body = await response.json();
            if (!body.ok || body.data === void 0) throw new ApiError(body.error?.code ?? "INTERNAL", body.error?.message ?? "bootstrap \u5931\u8D25");
            this.csrfToken = body.data.csrfToken;
            return body.data;
          }
          if (response.status === 401) {
            lastError = new ApiError("UNAUTHENTICATED", "\u83B7\u53D6 bootstrap \u5931\u8D25\uFF08HTTP 401\uFF1ADSH \u6D4F\u89C8\u5668\u4F1A\u8BDD\u672A\u8BA4\u8BC1\uFF0C\u8BF7\u7528 DSH \u542F\u52A8\u65F6\u5E26 token \u7684\u5730\u5740\u91CD\u65B0\u6253\u5F00\u9875\u9762\uFF09");
          } else if (response.status === 404) {
            lastError = new ApiError("NOT_FOUND", "\u83B7\u53D6 bootstrap \u5931\u8D25\uFF08HTTP 404\uFF1AVenery Host \u8DEF\u7531\u5C1A\u672A\u5C31\u7EEA\uFF09");
          } else {
            throw new ApiError(response.status === 403 ? "FORBIDDEN" : "INTERNAL", `\u83B7\u53D6 bootstrap \u5931\u8D25\uFF08HTTP ${response.status}\uFF09`);
          }
        } catch (error) {
          if (error instanceof ApiError) throw error;
          lastError = new ApiError("INTERNAL", `\u83B7\u53D6 bootstrap \u5931\u8D25\uFF1A${error instanceof Error ? error.message : String(error)}`);
        }
        const delay = delays[attempt];
        if (delay === void 0) break;
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
      throw lastError ?? new ApiError("INTERNAL", "\u83B7\u53D6 bootstrap \u5931\u8D25");
    }
    async command(op, projectId, payload, options = {}) {
      const key = options.idempotencyKey ?? newId();
      const body = await this.post(op, projectId, payload, key, options.expectedSeq);
      return body.data;
    }
    async read(op, projectId, payload) {
      const body = await this.post(op, projectId, payload);
      return body.data;
    }
    async selectProject(projectId, idempotencyKey) {
      const body = await this.post("project.select", projectId, {}, idempotencyKey ?? newId());
      const data = body.data;
      if (data.snapshot === void 0) throw new ApiError("INTERNAL", "project.select \u672A\u8FD4\u56DE\u5FEB\u7167");
      return data.snapshot;
    }
    async snapshot(projectId) {
      return this.read("state.snapshot", projectId, {});
    }
  };
  function newId() {
    const cryptoApi = globalThis.crypto;
    if (cryptoApi !== void 0 && typeof cryptoApi.randomUUID === "function") return cryptoApi.randomUUID();
    return `id-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  }

  // src/client/sse-client.ts
  var RECONNECT_MAX_MS = 15e3;
  var SseClient = class {
    source = null;
    projectId = null;
    lastSeq = 0;
    reconnectTimer = null;
    attempts = 0;
    closed = false;
    watchdog = null;
    handlers;
    constructor(handlers) {
      this.handlers = handlers;
    }
    connect(projectId, lastSeq) {
      this.close();
      this.closed = false;
      this.projectId = projectId;
      this.lastSeq = lastSeq;
      this.open();
    }
    open() {
      if (this.closed || this.projectId === null) return;
      this.handlers.onState("connecting");
      const url = `${ROUTES.stream}?projectId=${encodeURIComponent(this.projectId)}&lastEventId=${this.lastSeq}`;
      let source;
      try {
        source = new EventSource(url, { withCredentials: true });
      } catch {
        this.scheduleReconnect();
        return;
      }
      this.source = source;
      source.addEventListener("open", () => {
        this.attempts = 0;
        this.handlers.onState("open");
        this.armWatchdog();
      });
      source.addEventListener("projection", (event) => {
        try {
          const data = JSON.parse(event.data);
          if (typeof data.seq === "number" && data.seq > this.lastSeq) this.lastSeq = data.seq;
          this.armWatchdog();
          this.handlers.onProjection(data);
        } catch {
        }
      });
      source.addEventListener("assistant-stream", (event) => {
        try {
          const data = JSON.parse(event.data);
          this.armWatchdog();
          this.handlers.onAssistantStream(data);
        } catch {
        }
      });
      source.addEventListener("heartbeat", () => {
        this.armWatchdog();
      });
      source.addEventListener("reset", (event) => {
        this.armWatchdog();
        try {
          const data = JSON.parse(event.data);
          this.handlers.onReset(data.reason ?? "reset");
        } catch {
          this.handlers.onReset("reset");
        }
      });
      source.onerror = () => {
        this.handlers.onState("closed");
        try {
          source.close();
        } catch {
        }
        this.source = null;
        this.scheduleReconnect();
      };
    }
    armWatchdog() {
      if (this.watchdog !== null) clearTimeout(this.watchdog);
      this.watchdog = setTimeout(() => {
        this.watchdog = null;
        this.handlers.onState("closed");
        try {
          this.source?.close();
        } catch {
        }
        this.source = null;
        this.scheduleReconnect();
      }, 6e4);
    }
    scheduleReconnect() {
      if (this.closed || this.reconnectTimer !== null) return;
      this.attempts++;
      const delay = Math.min(RECONNECT_MAX_MS, 600 * 2 ** Math.min(5, this.attempts - 1));
      this.reconnectTimer = setTimeout(() => {
        this.reconnectTimer = null;
        this.open();
      }, delay);
    }
    updateLastSeq(seq) {
      if (seq > this.lastSeq) this.lastSeq = seq;
    }
    close() {
      this.closed = true;
      if (this.watchdog !== null) {
        clearTimeout(this.watchdog);
        this.watchdog = null;
      }
      if (this.reconnectTimer !== null) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      if (this.source !== null) {
        try {
          this.source.close();
        } catch {
        }
        this.source = null;
      }
    }
    isOpen() {
      return this.source !== null && this.source.readyState === 1;
    }
  };

  // src/client/store/ui-store.ts
  var EMPTY_RUNTIME = { status: "idle", pausedAt: null, pauseReason: null, deadline: null, generation: 0 };
  var EMPTY_FILTERS = {
    traceKind: "all",
    traceActor: "",
    hideLocalCommands: false,
    graphQuery: "",
    assetKind: "all",
    explorationStatus: "all",
    severity: "all",
    findingStatus: "all",
    boardKind: "all",
    boardAuthor: ""
  };
  function createEmptyUiState() {
    return {
      connection: "loading",
      bootstrap: null,
      projects: [],
      projectId: null,
      project: null,
      mission: null,
      runtime: EMPTY_RUNTIME,
      tasks: /* @__PURE__ */ new Map(),
      agents: /* @__PURE__ */ new Map(),
      assets: /* @__PURE__ */ new Map(),
      edges: /* @__PURE__ */ new Map(),
      findings: /* @__PURE__ */ new Map(),
      board: [],
      traces: [],
      commands: /* @__PURE__ */ new Map(),
      memories: [],
      exploration: null,
      environment: null,
      meetings: [],
      counts: { assets: 0, edges: 0, findings: 0, commands: 0, tasks: 0, agents: 0 },
      capabilities: [],
      seq: 0,
      view: "assets",
      fullscreen: false,
      selected: null,
      filters: EMPTY_FILTERS,
      pending: /* @__PURE__ */ new Map(),
      lastError: null,
      toast: null,
      settingsOpen: false,
      settingsTab: "models",
      settings: null,
      dockTab: "chat",
      dockCollapsed: false,
      chat: [],
      streaming: null,
      needsSnapshot: false
    };
  }
  var UiStore = class {
    state = createEmptyUiState();
    listeners = /* @__PURE__ */ new Set();
    api = new ApiClient();
    sse;
    toastTimer = null;
    resyncing = false;
    initStarted = false;
    pendingCounts = /* @__PURE__ */ new Map();
    selectionGeneration = 0;
    disposed = false;
    refreshTimer = null;
    constructor() {
      this.sse = new SseClient({
        onProjection: (message) => this.applyProjection(message),
        onAssistantStream: (event) => this.handleAssistantStream(event),
        onReset: () => {
          this.set({ streaming: null });
          void this.reloadSnapshot();
        },
        onState: (state) => {
          if (state === "open") this.set({ connection: "ready" });
          else if (state === "connecting") this.set({ connection: "reconnecting" });
          else if (this.state.connection !== "loading" && this.state.connection !== "empty") this.set({ connection: "offline" });
        }
      });
    }
    subscribe = (listener) => {
      this.listeners.add(listener);
      return () => {
        this.listeners.delete(listener);
      };
    };
    getSnapshot = () => this.state;
    set(patch) {
      this.state = { ...this.state, ...patch };
      for (const listener of this.listeners) listener();
    }
    fail(error) {
      const appError = error instanceof ApiError ? { code: error.code, message: error.message } : { code: "INTERNAL", message: error instanceof Error ? error.message : String(error) };
      this.set({ lastError: appError });
      this.toast("error", `${appError.code}: ${appError.message}`);
    }
    toast(kind, text) {
      if (this.toastTimer !== null) clearTimeout(this.toastTimer);
      const id = Date.now();
      this.set({ toast: { id, kind, text } });
      this.toastTimer = setTimeout(() => {
        if (this.state.toast?.id === id) this.set({ toast: null });
        this.toastTimer = null;
      }, 4200);
    }
    clearToast() {
      if (this.toastTimer !== null) clearTimeout(this.toastTimer);
      this.set({ toast: null });
    }
    clearError() {
      this.set({ lastError: null });
    }
    /* ------------------------------------------------------------------ lifecycle */
    async init() {
      if (this.initStarted) return;
      this.initStarted = true;
      try {
        this.set({ connection: "loading" });
        const bootstrap = await this.api.bootstrap();
        this.set({ bootstrap, projects: bootstrap.projects, capabilities: bootstrap.capabilities });
        if (bootstrap.projects.length === 0) {
          this.set({ connection: "empty", projectId: null });
          return;
        }
        const remembered = readRememberedProject();
        const target = bootstrap.projects.find((project) => project.id === remembered) ?? bootstrap.projects[0];
        if (target === void 0) {
          this.set({ connection: "empty" });
          return;
        }
        await this.selectProject(target.id);
        await this.loadConfig();
      } catch (error) {
        this.fail(error);
        this.set({ connection: "error" });
        this.initStarted = false;
      }
    }
    async refreshProjects() {
      try {
        const data = await this.api.read("project.list", null, {});
        this.set({ projects: data.projects });
      } catch (error) {
        this.fail(error);
      }
    }
    async selectProject(projectId) {
      const generation = ++this.selectionGeneration;
      const previousId = this.state.projectId;
      const previousConnection = this.state.connection;
      this.sse.close();
      this.set({ connection: "loading", streaming: null });
      try {
        const snapshot = await this.api.selectProject(projectId);
        if (generation !== this.selectionGeneration) return;
        if (snapshot.project !== null && snapshot.project.id !== projectId) {
          throw new Error(`\u9879\u76EE\u5207\u6362\u54CD\u5E94\u4E0D\u5339\u914D\uFF1A\u8BF7\u6C42 ${projectId}\uFF0C\u6536\u5230 ${snapshot.project.id}`);
        }
        this.applySnapshot(snapshot);
        rememberProject(projectId);
        this.sse.connect(projectId, snapshot.seq);
        this.set({ connection: "ready" });
        void this.refreshProjects();
        void this.fetchChat();
      } catch (error) {
        if (generation !== this.selectionGeneration) return;
        this.fail(error);
        this.set({ projectId: previousId, connection: previousId === null ? "error" : previousConnection });
        if (previousId !== null && previousId !== projectId) {
          void this.api.selectProject(previousId).catch(() => void 0);
        }
      }
    }
    async retryConnection() {
      this.clearError();
      if (this.state.projectId === null) {
        this.initStarted = false;
        await this.init();
        return;
      }
      await this.reloadSnapshot();
      await this.loadConfig();
    }
    async reloadSnapshot() {
      if (this.state.projectId === null || this.resyncing) return;
      const projectId = this.state.projectId;
      const generation = this.selectionGeneration;
      const currentSeq = this.state.seq;
      this.resyncing = true;
      try {
        const snapshot = await this.api.snapshot(projectId);
        if (generation !== this.selectionGeneration || this.state.projectId !== projectId) return;
        if (snapshot.seq < currentSeq) return;
        this.applySnapshot(snapshot);
        this.sse.updateLastSeq(snapshot.seq);
        if (this.state.connection !== "ready") this.set({ connection: "ready" });
        this.set({ needsSnapshot: false });
      } catch (error) {
        this.fail(error);
      } finally {
        this.resyncing = false;
      }
    }
    applySnapshot(snapshot) {
      this.set({
        connection: snapshot.project === null ? "empty" : "ready",
        projectId: snapshot.project?.id ?? this.state.projectId,
        project: snapshot.project,
        mission: snapshot.mission,
        runtime: snapshot.runtime,
        tasks: new Map(snapshot.tasks.map((task) => [task.id, task])),
        agents: new Map(snapshot.agents.map((agent) => [agent.id, agent])),
        assets: new Map(snapshot.assets.map((asset) => [asset.id, asset])),
        edges: new Map(snapshot.assetEdges.map((edge) => [edge.id, edge])),
        findings: new Map(snapshot.findings.map((finding) => [finding.id, finding])),
        board: snapshot.board,
        traces: snapshot.traces,
        commands: new Map((snapshot.commands ?? []).map((command) => [command.id, command])),
        memories: snapshot.memories,
        exploration: snapshot.exploration,
        environment: snapshot.environment,
        meetings: snapshot.meetings,
        counts: snapshot.counts,
        capabilities: snapshot.capabilities,
        seq: snapshot.seq,
        needsSnapshot: false
      });
    }
    async fetchChat() {
      if (this.state.projectId === null) return;
      try {
        const messages = await this.api.read("chat.list", this.state.projectId, { limit: 200 });
        this.set({ chat: messages });
      } catch {
      }
    }
    scheduleSnapshot(delayMs = 250) {
      if (this.refreshTimer !== null) return;
      this.refreshTimer = setTimeout(() => {
        this.refreshTimer = null;
        void this.reloadSnapshot();
      }, delayMs);
    }
    dispose() {
      this.disposed = true;
      this.sse.close();
      if (this.toastTimer !== null) clearTimeout(this.toastTimer);
      if (this.refreshTimer !== null) clearTimeout(this.refreshTimer);
      this.listeners.clear();
    }
    /* ---------------------------------------------------------------- projections */
    handleAssistantStream(event) {
      const next = applyAssistantStream(this.state.streaming, event);
      if (next !== this.state.streaming) this.set({ streaming: next });
    }
    applyProjection(message) {
      if (this.disposed) return;
      if (message.seq <= this.state.seq) return;
      if (message.seq !== this.state.seq + 1) {
        this.set({ needsSnapshot: true, connection: "reconnecting" });
        this.scheduleSnapshot(0);
        return;
      }
      const next = applyProjection(this.state, message);
      this.state = { ...next, seq: message.seq };
      for (const listener of this.listeners) listener();
      const changes = message.payload.changes;
      if ((changes?.removedAssetIds?.length ?? 0) > 0 || (changes?.assets?.length ?? 0) > 0 && this.state.counts.assets !== this.state.assets.size) this.scheduleSnapshot(0);
    }
    /* ------------------------------------------------------------------- commands */
    pendingKey(op, payload) {
      const record = typeof payload === "object" && payload !== null ? payload : {};
      for (const field of ["id", "taskId", "agentId", "ruleId", "nodeId", "edgeId", "path", "projectId"]) {
        const value = record[field];
        if (typeof value === "string" && value.length > 0) return `${op}:${value}`;
      }
      return op;
    }
    async run(op, payload, options = {}) {
      const projectId = options.projectScoped === false ? null : this.state.projectId;
      const key = this.pendingKey(op, payload);
      const pending = new Map(this.state.pending);
      pending.set(key, Date.now());
      if (key !== op) pending.set(op, Date.now());
      this.pendingCounts.set(op, (this.pendingCounts.get(op) ?? 0) + 1);
      this.set({ pending });
      try {
        const result = await this.api.command(op, projectId, payload, {
          idempotencyKey: options.idempotencyKey ?? newId()
        });
        return result;
      } catch (error) {
        if (options.silent !== true) this.fail(error);
        return null;
      } finally {
        const after = new Map(this.state.pending);
        after.delete(key);
        const count = Math.max(0, (this.pendingCounts.get(op) ?? 1) - 1);
        if (count === 0) {
          this.pendingCounts.delete(op);
          after.delete(op);
        } else this.pendingCounts.set(op, count);
        this.set({ pending: after });
      }
    }
    isLoading(op, payload) {
      return this.state.pending.has(payload === void 0 ? op : this.pendingKey(op, payload));
    }
    /* ------------------------------------------------------------------ projects */
    async createProject(name, scopeText) {
      const scope = scopeText.split(/[\s,，;；]+/).map((entry) => entry.trim()).filter((entry) => entry.length > 0);
      const key = this.pendingKey("project.create", {});
      const pending = new Map(this.state.pending);
      pending.set(key, Date.now());
      this.set({ pending });
      try {
        const created = await this.api.command("project.create", null, { name, scope }, { idempotencyKey: newId() });
        await this.refreshProjects();
        await this.selectProject(created.project.id);
        this.toast("success", `\u9879\u76EE\u5DF2\u521B\u5EFA\uFF1A${created.project.name}`);
        return true;
      } catch (error) {
        this.fail(error);
        return false;
      } finally {
        const after = new Map(this.state.pending);
        after.delete(key);
        this.set({ pending: after });
      }
    }
    async setScope(scopeText) {
      const scope = scopeText.split(/[\s,，;；]+/).map((entry) => entry.trim()).filter((entry) => entry.length > 0);
      const result = await this.run("project.setScope", { scope });
      if (result === null) return false;
      this.toast("success", "\u6388\u6743\u8303\u56F4\u5DF2\u66F4\u65B0");
      void this.refreshProjects();
      return true;
    }
    async deleteProject(confirmText) {
      if (this.state.projectId === null) return false;
      try {
        await this.api.command("project.delete", this.state.projectId, { projectId: this.state.projectId, confirmText }, { idempotencyKey: newId() });
        this.sse.close();
        this.toast("success", "\u9879\u76EE\u5DF2\u5220\u9664");
        this.state = createEmptyUiState();
        await this.init();
        return true;
      } catch (error) {
        this.fail(error);
        return false;
      }
    }
    /* ------------------------------------------------------------- runtime / tasks */
    async pauseTeam() {
      const result = await this.run("runtime.pause", { reason: "human_pause" });
      if (result !== null) this.toast("info", "\u56E2\u961F\u5DF2\u6682\u505C");
    }
    async resumeTeam() {
      const result = await this.run("runtime.resume", {});
      if (result !== null) this.toast("info", "\u56E2\u961F\u5DF2\u7EE7\u7EED");
    }
    async setDeadline(deadline) {
      const result = await this.run("runtime.deadline", { deadline });
      if (result !== null) this.toast("info", "\u622A\u6B62\u65F6\u95F4\u5DF2\u66F4\u65B0");
    }
    async createTask(input) {
      const agent = {
        name: input.agentName ?? "",
        prompt: input.agentPrompt ?? "",
        skills: [],
        mcp: [],
        tier: input.tier ?? ""
      };
      const result = await this.run("task.create", {
        title: input.title,
        goal: input.goal,
        acceptance: input.acceptance,
        role: input.role,
        priority: input.priority ?? 50,
        ...input.tier === void 0 && (input.agentName ?? "").length === 0 && (input.agentPrompt ?? "").length === 0 ? {} : { agent }
      });
      return result !== null;
    }
    async approveTask(taskId) {
      const result = await this.run("task.approve", { taskId });
      if (result !== null) this.toast("success", "\u4EFB\u52A1\u5DF2\u6279\u51C6");
    }
    async dispatchTask(taskId, agentId) {
      const result = await this.run("task.assign", { taskId, agentId: agentId ?? "" });
      if (result !== null) this.toast("success", "Task \u5DF2\u6D3E\u53D1");
    }
    async qaAccept(taskId, note, outcome = "completed") {
      const result = await this.run("task.qaAccept", { taskId, note, outcome });
      if (result !== null) this.toast("success", outcome === "unobtainable" ? "\u5DF2\u6309\u65E0\u6CD5\u5B8C\u6210\u901A\u8FC7\uFF0C\u4E0B\u6E38\u5DF2\u89E3\u9501" : "\u5DF2\u901A\u8FC7\u9A8C\u6536");
    }
    async qaReject(taskId, reason2, requiredEvidence) {
      const result = await this.run("task.qaReject", { taskId, reason: reason2, requiredEvidence });
      if (result !== null) this.toast("info", "\u5DF2\u9A73\u56DE\u5E76\u751F\u6210\u8FD4\u5DE5");
    }
    async reopenTask(taskId, reason2) {
      const result = await this.run("task.reopen", { taskId, reason: reason2 });
      if (result !== null) this.toast("success", "\u4EFB\u52A1\u5DF2\u91CD\u5F00");
    }
    async cancelTask(taskId, reason2) {
      const result = await this.run("task.cancel", { taskId, reason: reason2 });
      if (result !== null) this.toast("info", "\u4EFB\u52A1\u5DF2\u53D6\u6D88");
    }
    async approvePlan() {
      const result = await this.run("plan.approve", {});
      if (result !== null) this.toast("success", "\u8BA1\u5212\u5DF2\u6279\u51C6\uFF0CMission \u5F00\u59CB\u8FD0\u884C");
    }
    async closeMission(report, force) {
      const result = await this.run("mission.close", { report, force });
      if (result !== null) this.toast("success", "Mission \u5DF2\u6536\u5C3E");
    }
    async stopAgent(agentId, reason2) {
      const result = await this.run("agent.stop", { agentId, reason: reason2 });
      if (result !== null) this.toast("info", "Agent \u5DF2\u505C\u6B62");
    }
    /* ------------------------------------------------------------ content actions */
    async postBoard(kind, summary, detail) {
      const result = await this.run("board.post", { kind, summary, detail });
      return result !== null;
    }
    async compactBoard(count) {
      const result = await this.run("board.compact", { count });
      if (result !== null) this.toast("success", `\u5DF2\u538B\u7F29 ${count} \u6761\u770B\u677F\u8BB0\u5F55`);
    }
    async updateFindingStatus(findingId, status, note) {
      const result = await this.run("finding.updateStatus", { findingId, status, note });
      if (result !== null) this.toast("success", "\u6F0F\u6D1E\u72B6\u6001\u5DF2\u66F4\u65B0");
    }
    async archiveAsset(assetId, archived) {
      const result = await this.run("asset.archive", { assetId, archived });
      if (result !== null) this.toast("success", archived ? "\u8D44\u4EA7\u5DF2\u5F52\u6863" : "\u8D44\u4EA7\u5DF2\u6062\u590D");
    }
    async deleteAsset(nodeId, reason2) {
      const result = await this.run("graph.delete", { nodeId, reason: reason2 });
      if (result !== null) {
        this.toast("info", "\u8D44\u4EA7\u5DF2\u5220\u9664");
        if (this.state.selected?.kind === "asset" && this.state.selected.id === nodeId) this.set({ selected: null });
      }
    }
    async refreshEnvironment() {
      void this.run("environment.probe", {});
    }
    async explorationNext() {
      const result = await this.run("exploration.next", {});
      if (result !== null) this.toast("info", "\u5DF2\u9009\u62E9\u4E0B\u4E00\u6761\u524D\u6CBF");
    }
    async explorationMark(edgeId, status, note) {
      const result = await this.run("exploration.mark", { edgeId, status, note, commandIds: [] });
      if (result !== null) this.toast("success", `\u63A2\u7D22\u8FB9\u5DF2\u6807\u8BB0\u4E3A${status === "dead" ? "\u6B7B\u8DEF" : status === "blocked" ? "\u963B\u65AD" : "\u5DF2\u77E5"}`);
    }
    async exportGraph(format) {
      const result = await this.run("graph.export", { format });
      if (result === null) return;
      try {
        const blob = new Blob([result.content], { type: format === "json" ? "application/json" : "text/markdown" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `venery-${this.state.project?.name ?? "graph"}.${format === "json" ? "json" : "md"}`;
        anchor.click();
        URL.revokeObjectURL(url);
        this.toast("success", "\u5DF2\u5BFC\u51FA");
      } catch (error) {
        this.fail(error);
      }
    }
    /* --------------------------------------------------------------------- chat */
    async sendChat(text, tier) {
      if (text.trim().length === 0) return false;
      const result = await this.run("chat.send", { text: text.trim(), ...tier === void 0 || tier.length === 0 ? {} : { tier } });
      if (result === null) return false;
      this.set({ dockTab: "chat", dockCollapsed: false });
      return true;
    }
    async stopChat() {
      await this.run("chat.stop", {});
    }
    async clearChat() {
      await this.run("chat.clear", {});
    }
    /* ----------------------------------------------------------------- meetings */
    async conveneMeeting(reason2) {
      const result = await this.run("meeting.convene", { reason: reason2, agenda: reason2 });
      if (result !== null) this.toast("info", "\u4F1A\u8BAE\u5DF2\u53EC\u5F00");
    }
    async closeMeeting(decision) {
      const result = await this.run("meeting.close", { decision });
      if (result !== null) this.toast("info", "\u4F1A\u8BAE\u5DF2\u5173\u95ED");
    }
    /* ------------------------------------------------------------------ settings */
    async auditAgent(agentId) {
      return this.api.read("agent.audit", this.state.projectId, { agentId });
    }
    async auditRunTranscript(runId) {
      return this.api.read("agent.run.transcript", this.state.projectId, { runId });
    }
    async readArtifact(path) {
      return this.api.read("artifact.read", this.state.projectId, { path });
    }
    async loadConfig() {
      try {
        const config = await this.api.read("config.get", this.state.projectId, {});
        this.set({ settings: config });
      } catch (error) {
        this.fail(error);
      }
    }
    async scanSkills(input = {}) {
      return this.run("skill.directory.scan", {
        refresh: input.refresh === true ? "1" : "",
        ...input.directories === void 0 ? {} : { directories: input.directories },
        ...input.maxFileBytes === void 0 ? {} : { maxFileBytes: input.maxFileBytes },
        ...input.maxSkills === void 0 ? {} : { maxSkills: input.maxSkills }
      });
    }
    notify(kind, text) {
      this.toast(kind, text);
    }
    async readSkill(name) {
      return this.run("skill.read", { name });
    }
    async listMcpServices() {
      return this.run("mcp.service.list", {});
    }
    async readCommandOutput(id) {
      return this.run("command.output", { id });
    }
    async startWechatLogin() {
      return this.run("wechat.login.start", {});
    }
    async pollWechatLogin(qrcode, verifyCode = "") {
      const result = await this.run("wechat.login.poll", { qrcode, verifyCode });
      if (result !== null && result.bound === true) await this.loadConfig();
      return result;
    }
    async reconnectWechat() {
      const result = await this.run("wechat.reconnect", {});
      return result !== null;
    }
    async testWechatHelp() {
      return this.run("wechat.testHelp", {});
    }
    async logoutWechat() {
      const result = await this.run("wechat.logout", {});
      if (result !== null) await this.loadConfig();
      return result !== null;
    }
    async applyMcp() {
      return this.run("mcp.service.apply", {});
    }
    async probeMcp(name) {
      const result = await this.run("mcp.service.probe", { name });
      if (result !== null) this.toast(result.ok === true ? "success" : "error", result.ok === true ? `${name} \u63A2\u6D4B\u6210\u529F` : `${name} \u63A2\u6D4B\u5931\u8D25\uFF1A${String(result.message ?? "")}`);
      return result;
    }
    async restartMcp(name) {
      const result = await this.run("mcp.service.restart", { name });
      if (result !== null) this.toast("success", `${name} \u5DF2\u91CD\u542F`);
      return result !== null;
    }
    async recommendCapability(input) {
      return this.run("ai.capability.recommend", input);
    }
    async discoverModels(input) {
      return this.run("model.discover", input);
    }
    async testModel(input) {
      return this.run("model.test", input);
    }
    async listSecrets() {
      return this.run("secret.list", {});
    }
    async saveSecret(input) {
      const result = await this.run("secret.set", input);
      if (result === null) return false;
      this.toast("success", `\u5BC6\u94A5\u5DF2\u4FDD\u5B58\uFF1A${result.name}`);
      return true;
    }
    async removeSecret(name) {
      const result = await this.run("secret.remove", { name });
      if (result === null) return false;
      this.toast("info", `\u5BC6\u94A5\u5DF2\u79FB\u9664\uFF1A${name}`);
      return true;
    }
    async saveConfig(patch) {
      const result = await this.run("config.set", {
        ...patch,
        expectedRevision: this.state.settings?.revision ?? 0
      });
      if (result === null) return false;
      await this.loadConfig();
      this.toast("success", "\u8BBE\u7F6E\u5DF2\u4FDD\u5B58");
      return true;
    }
    async addMemory(input) {
      const result = await this.run("memory.add", input);
      if (result === null) return false;
      void this.reloadSnapshot();
      return true;
    }
    async removeMemory(id) {
      const result = await this.run("memory.remove", { id });
      if (result !== null) void this.reloadSnapshot();
    }
    async upsertRule(rule) {
      const result = await this.run("automation.upsert", { rule });
      if (result !== null) await this.loadConfig();
    }
    async removeRule(ruleId) {
      const result = await this.run("automation.remove", { ruleId });
      if (result !== null) await this.loadConfig();
    }
    async toggleRule(ruleId, enabled) {
      const result = await this.run("automation.toggle", { ruleId, enabled });
      if (result !== null) await this.loadConfig();
    }
    /* ---------------------------------------------------------------- local state */
    setView(view) {
      this.set({ view });
    }
    setFullscreen(fullscreen) {
      this.set({ fullscreen });
    }
    select(selected) {
      this.set({ selected });
    }
    setFilters(patch) {
      this.set({ filters: { ...this.state.filters, ...patch } });
    }
    openSettings(tab) {
      this.set({ settingsOpen: true, ...tab === void 0 ? {} : { settingsTab: tab } });
      void this.loadConfig();
    }
    closeSettings() {
      this.set({ settingsOpen: false });
    }
    setSettingsTab(tab) {
      this.set({ settingsTab: tab });
    }
    setDockTab(tab) {
      this.set({ dockTab: tab, dockCollapsed: false });
    }
    toggleDock() {
      this.set({ dockCollapsed: !this.state.dockCollapsed });
    }
  };
  function applyProjection(state, message) {
    const next = { ...state };
    const payload = message.payload;
    if (payload.project !== void 0) next.project = payload.project;
    if (payload.mission !== void 0) next.mission = payload.mission;
    if (payload.runtime !== void 0) next.runtime = payload.runtime;
    if (payload.exploration !== void 0) next.exploration = payload.exploration;
    if (payload.chat !== void 0) {
      next.chat = [...state.chat.filter((entry) => entry.id !== payload.chat?.id), payload.chat];
      if (state.streaming !== null && payload.chat?.runId === state.streaming.runId) next.streaming = null;
    }
    if (payload.cleared !== void 0) {
      next.chat = [];
      next.streaming = null;
    }
    const changes = payload.changes;
    if (changes !== void 0) {
      if (changes.tasks !== void 0 || changes.removedTaskIds !== void 0) {
        const tasks = new Map(state.tasks);
        for (const task of changes.tasks ?? []) tasks.set(task.id, task);
        for (const id of changes.removedTaskIds ?? []) tasks.delete(id);
        next.tasks = tasks;
      }
      if (changes.agents !== void 0) {
        const agents = new Map(state.agents);
        for (const agent of changes.agents) agents.set(agent.id, agent);
        next.agents = agents;
      }
      if (changes.commands !== void 0) {
        const commands = new Map(state.commands);
        for (const command of changes.commands) commands.set(command.id, command);
        next.commands = commands;
      }
      if (changes.assets !== void 0 || changes.removedAssetIds !== void 0) {
        const assets = new Map(state.assets);
        for (const asset of changes.assets ?? []) assets.set(asset.id, asset);
        for (const id of changes.removedAssetIds ?? []) assets.delete(id);
        next.assets = assets;
      }
      if (changes.edges !== void 0 || changes.removedEdgeIds !== void 0) {
        const edges = new Map(state.edges);
        for (const edge of changes.edges ?? []) edges.set(edge.id, edge);
        for (const id of changes.removedEdgeIds ?? []) edges.delete(id);
        next.edges = edges;
      }
      if (changes.findings !== void 0 || changes.removedFindingIds !== void 0) {
        const findings = new Map(state.findings);
        for (const finding of changes.findings ?? []) findings.set(finding.id, finding);
        for (const id of changes.removedFindingIds ?? []) findings.delete(id);
        next.findings = findings;
      }
      if (changes.board !== void 0 || changes.removedBoardIds !== void 0) {
        const removed2 = new Set(changes.removedBoardIds ?? []);
        const merged = [...state.board.filter((entry) => !removed2.has(entry.id)), ...changes.board ?? []];
        const deduped = new Map(merged.map((entry) => [entry.id, entry]));
        next.board = [...deduped.values()].sort((a, b) => b.createdAt - a.createdAt);
      }
      if (changes.traces !== void 0) {
        next.traces = [...state.traces, ...changes.traces].slice(-5e3);
      }
      if (changes.memories !== void 0) next.memories = changes.memories;
      if (changes.meetings !== void 0) {
        const meetings = new Map(state.meetings.map((meeting) => [meeting.id, meeting]));
        for (const meeting of changes.meetings) meetings.set(meeting.id, meeting);
        next.meetings = [...meetings.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, 20);
      }
    }
    const added = (items, map) => (items ?? []).filter((item) => !map.has(item.id)).length;
    const removed = (ids) => (ids ?? []).length;
    next.counts = {
      assets: Math.max(0, state.counts.assets + added(changes?.assets, state.assets) - removed(changes?.removedAssetIds)),
      edges: Math.max(0, state.counts.edges + added(changes?.edges, state.edges) - removed(changes?.removedEdgeIds)),
      findings: Math.max(0, state.counts.findings + added(changes?.findings, state.findings) - removed(changes?.removedFindingIds)),
      commands: Math.max(0, state.counts.commands + added(changes?.commands, state.commands)),
      tasks: Math.max(0, state.counts.tasks + added(changes?.tasks, state.tasks) - removed(changes?.removedTaskIds)),
      agents: Math.max(0, state.counts.agents + added(changes?.agents, state.agents))
    };
    return next;
  }
  function rememberProject(projectId) {
    try {
      window.localStorage.setItem("venery.project", projectId);
    } catch {
    }
  }
  function readRememberedProject() {
    try {
      return window.localStorage.getItem("venery.project");
    } catch {
      return null;
    }
  }

  // src/client/store/selectors.ts
  function reason(t, key) {
    return t(key);
  }
  function selectPauseButton(state, t) {
    const paused = state.runtime.status === "paused";
    const running = state.mission?.status === "running";
    return {
      visible: state.project !== null,
      enabled: state.project !== null && running && !paused && state.runtime.status !== "deadline",
      loading: state.pending.has("runtime.pause"),
      disabledReason: state.project === null ? reason(t, "reason.noProject") : paused ? reason(t, "reason.paused") : !running ? reason(t, "reason.notRunning") : null
    };
  }
  function selectResumeButton(state, t) {
    const paused = state.runtime.status === "paused";
    return {
      visible: paused,
      enabled: paused && state.runtime.status !== "deadline",
      loading: state.pending.has("runtime.resume"),
      disabledReason: !paused ? reason(t, "reason.notPaused") : null
    };
  }
  function selectDeleteProjectButton(state, t) {
    return {
      visible: state.project !== null,
      enabled: state.project !== null,
      loading: false,
      disabledReason: state.project === null ? reason(t, "reason.noProject") : null
    };
  }
  function selectQaAccept(task, state, t) {
    return {
      visible: true,
      enabled: task.status === "review" && task.evidence.commandIds.length + task.evidence.nodeIds.length + task.evidence.vulnIds.length + task.evidence.paths.length > 0,
      loading: state.pending.has("task.qaAccept"),
      disabledReason: task.status !== "review" ? reason(t, "reason.needReview") : reason(t, "reason.noEvidence")
    };
  }
  function selectQaReject(task, state, t) {
    return {
      visible: true,
      enabled: task.status === "review",
      loading: state.pending.has("task.qaReject"),
      disabledReason: task.status !== "review" ? reason(t, "reason.needReview") : null
    };
  }
  function selectDispatchTask(task, state, t) {
    return {
      visible: task.status === "ready" || task.status === "approved",
      enabled: task.status === "ready",
      loading: state.pending.has("task.assign"),
      disabledReason: task.status !== "ready" ? "\u53EA\u6709 ready \u4EFB\u52A1\u53EF\u4EE5\u6D3E\u53D1\uFF1Bapproved \u9700\u5148\u6279\u51C6" : null
    };
  }
  function selectStopAgent(agent, state, t) {
    return {
      visible: !agent.core,
      enabled: !agent.core && agent.status !== "offboarded",
      loading: state.pending.has("agent.stop"),
      disabledReason: agent.core ? reason(t, "reason.permission") : agent.status === "offboarded" ? reason(t, "reason.permission") : null
    };
  }
  function selectFullscreen(state) {
    return { visible: true, enabled: state.project !== null, loading: false, disabledReason: state.project === null ? "\u6CA1\u6709\u6253\u5F00\u9879\u76EE" : null };
  }
  function selectExport(state) {
    return {
      visible: true,
      enabled: state.mission !== null,
      loading: state.pending.has("graph.export"),
      disabledReason: state.mission === null ? "\u6CA1\u6709 Mission" : null
    };
  }
  function selectSettings(state) {
    return { visible: true, enabled: true, loading: false, disabledReason: null };
  }
  function tasksSorted(state) {
    return [...state.tasks.values()].sort((a, b) => a.createdAt - b.createdAt);
  }
  function openMeeting(state) {
    return state.meetings.find((meeting) => meeting.status === "open");
  }
  function filteredTraces(state) {
    const filters = state.filters;
    return state.traces.filter((trace) => {
      if (filters.traceKind !== "all" && trace.kind !== filters.traceKind) return false;
      if (filters.traceActor.length > 0 && trace.actor.name !== filters.traceActor && trace.actor.kind !== filters.traceActor) return false;
      if (filters.hideLocalCommands && trace.kind === "execution" && trace.actor.kind === "human") return false;
      return true;
    });
  }
  function filteredFindings(state) {
    const filters = state.filters;
    return [...state.findings.values()].filter((finding) => filters.severity === "all" || finding.severity === filters.severity).filter((finding) => filters.findingStatus === "all" || finding.status === filters.findingStatus).sort((a, b) => severityRank(b.severity) - severityRank(a.severity) || b.createdAt - a.createdAt);
  }
  function severityRank(severity) {
    switch (severity) {
      case "critical":
        return 5;
      case "high":
        return 4;
      case "medium":
        return 3;
      case "low":
        return 2;
      case "info":
        return 1;
    }
  }
  function filteredBoard(state) {
    const kind = state.filters.boardKind ?? "all";
    return state.board.filter((entry) => kind === "all" || entry.kind === kind).filter((entry) => (state.filters.boardAuthor ?? "").length === 0 || entry.author.name === state.filters.boardAuthor).sort((a, b) => b.createdAt - a.createdAt);
  }
  function taskProgress(state) {
    const tasks = [...state.tasks.values()];
    return {
      total: tasks.length,
      passed: tasks.filter((task) => task.status === "passed").length,
      running: tasks.filter((task) => task.status === "running").length,
      review: tasks.filter((task) => task.status === "review").length,
      blocked: tasks.filter((task) => task.status === "blocked").length,
      proposed: tasks.filter((task) => task.status === "proposed").length,
      ready: tasks.filter((task) => task.status === "ready").length
    };
  }
  function formatTime(ts) {
    try {
      const date = new Date(ts);
      const now = /* @__PURE__ */ new Date();
      const sameDay = date.toDateString() === now.toDateString();
      const time = date.toLocaleTimeString("zh-CN", { hour12: false });
      if (sameDay) return time;
      return `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")} ${time}`;
    } catch {
      return String(ts);
    }
  }

  // src/client/components/ui.tsx
  function Button({ label, onClick, state, variant = "default", active = false, title, type = "button", leadingIcon, iconOnly = false, size = "md", loading = false, disabled = false, disabledReason = null, loadingLabel, auditTrigger = false }) {
    const enabled = (state?.enabled ?? true) && !disabled;
    const visible = state?.visible ?? true;
    if (!visible) return null;
    const isLoading = loading || state?.loading === true;
    const reason2 = disabledReason ?? state?.disabledReason ?? null;
    const isDisabled = !enabled || isLoading;
    return h(
      "button",
      {
        type,
        className: "v-btn",
        "data-variant": variant,
        "data-size": size,
        "data-active": active ? "true" : void 0,
        "data-icon": iconOnly ? "true" : void 0,
        "data-loading": isLoading ? "true" : void 0,
        "data-audit-trigger": auditTrigger ? "true" : void 0,
        title: reason2 !== null ? reason2 : title ?? label,
        "aria-label": label,
        "aria-busy": isLoading ? "true" : void 0,
        "aria-disabled": isDisabled,
        disabled: isDisabled,
        onClick: () => {
          if (!isDisabled) onClick();
        }
      },
      isLoading ? h("span", { className: "v-btn-spinner", "aria-hidden": "true" }) : leadingIcon ?? null,
      isLoading ? h("span", null, loadingLabel ?? label) : iconOnly ? null : h("span", null, label)
    );
  }
  function Chip({ label, value, title }) {
    return h(
      "span",
      { className: "v-chip", title: title ?? label },
      h("strong", null, value),
      h("span", null, label)
    );
  }
  function Field({ label, children, className }) {
    return h("label", { className: className === void 0 ? "v-field" : `v-field ${className}` }, h("span", null, label), children);
  }
  function TextInput(props) {
    const ref = useRef(null);
    useEffect(() => {
      if (props.autoFocus === true) ref.current?.focus();
    }, [props.autoFocus]);
    return h("input", {
      ref,
      className: "v-input",
      type: props.type ?? "text",
      value: props.value,
      disabled: props.disabled === true,
      placeholder: props.placeholder ?? "",
      "aria-label": props.ariaLabel ?? props.placeholder ?? "input",
      onChange: (event) => props.onChange(event.target.value),
      onKeyDown: props.onKeyDown
    });
  }
  function TextArea(props) {
    const ref = useRef(null);
    useEffect(() => {
      if (props.autoFocus === true) ref.current?.focus();
    }, [props.autoFocus]);
    return h("textarea", {
      ref,
      className: props.className === void 0 ? "v-textarea" : `v-textarea ${props.className}`,
      value: props.value,
      rows: props.rows ?? 3,
      placeholder: props.placeholder ?? "",
      "aria-label": props.ariaLabel ?? props.placeholder ?? "textarea",
      onChange: (event) => props.onChange(event.target.value),
      onKeyDown: props.onKeyDown
    });
  }
  function Modal(props) {
    useEffect(() => {
      const handler = (event) => {
        if (event.key === "Escape") props.onClose();
      };
      window.addEventListener("keydown", handler);
      return () => window.removeEventListener("keydown", handler);
    }, []);
    return h(
      "div",
      {
        className: "v-modal-backdrop",
        role: "presentation",
        onMouseDown: (event) => {
          if (event.target === event.currentTarget) props.onClose();
        }
      },
      h(
        "div",
        {
          className: "v-modal",
          "data-wide": props.wide === true ? "true" : void 0,
          role: "dialog",
          "aria-modal": "true",
          "aria-label": props.title
        },
        h("h3", null, props.title),
        props.children,
        h("div", { className: "v-modal-actions" }, props.actions ?? null)
      )
    );
  }
  function Badge(props) {
    return h("span", {
      className: "v-badge",
      "data-severity": props.severity,
      "data-status": props.status,
      title: props.title ?? props.text
    }, props.text);
  }
  function SectionTitle({ text }) {
    return h("div", { className: "v-section-title" }, text);
  }
  function Empty({ text }) {
    return h("div", { className: "v-empty" }, text);
  }
  function statusText(t, status) {
    const key = `status.${status}`;
    return t(key);
  }
  var CachedBoundary = null;
  function boundaryClass() {
    if (CachedBoundary !== null) return CachedBoundary;
    const Base = baseComponent();
    class Boundary extends Base {
      state = { error: null };
      static getDerivedStateFromError(error) {
        return { error: error instanceof Error ? error.message : String(error) };
      }
      render() {
        if (this.state.error !== null) {
          return h(
            "div",
            { className: "v-error-box", role: "alert" },
            h("strong", null, "\u6B64\u8BBE\u7F6E\u9875\u6E32\u67D3\u5931\u8D25"),
            h("span", { className: "v-muted" }, this.state.error),
            h("button", { type: "button", className: "v-btn", onClick: () => this.setState({ error: null }) }, "\u91CD\u8BD5")
          );
        }
        return this.props.children;
      }
    }
    CachedBoundary = Boundary;
    return Boundary;
  }
  function ErrorBoundary({ children }) {
    return h(boundaryClass(), null, children);
  }

  // src/client/components/TopBar.tsx
  function TopIcon({ name }) {
    const paths = {
      plus: "M8 3v10M3 8h10",
      edit: "M3 13l1-4 7-7 3 3-7 7-4 1z",
      trash: "M3 5h10M6 5V3h4v2M5 5l1 9h4l1-9",
      full: "M3 7V3h4M13 7V3H9M3 9v4h4M13 9v4H9",
      export: "M8 3v8M5 8l3 3 3-3M3 13h10",
      pause: "M6 4v8M10 4v8",
      play: "M6 4l7 4-7 4z",
      settings: "M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8 2v2M8 12v2M2 8h2M12 8h2M3.8 3.8l1.4 1.4M10.8 10.8l1.4 1.4M12.2 3.8l-1.4 1.4M5.2 10.8l-1.4 1.4"
    };
    if (name === "audit") return h("svg", { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", "stroke-width": 1.5, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" }, h("path", { d: "M2 8s2.5-4 6-4 6 4 6 4-2.5 4-6 4S2 8 2 8z" }), h("circle", { cx: 8, cy: 8, r: 2 }));
    return h("svg", { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", "stroke-width": 1.5, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" }, h("path", { d: paths[name] ?? "" }));
  }
  function TopBar({ state, store, t, onNewProject, onEditScope, onDeleteProject, auditOpen, onOpenAudit }) {
    const paused = state.runtime.status === "paused";
    const projectOptions = state.projects.map((project) => ({ value: project.id, label: project.name }));
    return h(
      "header",
      { className: "v-top" },
      h(
        "div",
        { className: "v-brand" },
        h("div", { className: "v-brand-mark", "aria-hidden": "true" }, h("span", null, "V")),
        h(
          "div",
          { className: "v-brand-text" },
          h("strong", null, "\u72E9\u730E"),
          h("span", null, "\u7EA2\u961F\u63A2\u7D22\u6307\u6325\u8231 // DSH")
        )
      ),
      h(
        "div",
        { className: "v-group", role: "group", "aria-label": t("project") },
        h("span", { className: "v-label" }, t("project")),
        projectOptions.length === 0 ? h("span", { className: "v-chip" }, t("project.none")) : h("select", {
          className: "v-select",
          style: { width: "190px" },
          value: state.projectId ?? "",
          title: state.project === null ? "\u5C1A\u672A\u9009\u62E9\u9879\u76EE" : `\u6388\u6743\u8303\u56F4\uFF1A${state.project.scope.length === 0 ? "\u5C1A\u672A\u8BBE\u7F6E" : state.project.scope.slice(0, 4).join("\u3001")}`,
          "aria-label": t("project.pick"),
          onChange: (event) => {
            void store.selectProject(event.target.value);
          }
        }, projectOptions.map((option) => h("option", { key: option.value, value: option.value }, option.label))),
        h(Button, { label: t("project.new"), title: t("project.new"), onClick: onNewProject, variant: "primary", leadingIcon: h(TopIcon, { name: "plus" }), iconOnly: true }),
        h(Button, {
          label: t("project.scope"),
          title: t("project.scope"),
          leadingIcon: h(TopIcon, { name: "edit" }),
          iconOnly: true,
          onClick: onEditScope,
          state: {
            visible: state.project !== null,
            enabled: state.project !== null,
            loading: false,
            disabledReason: state.project === null ? t("reason.noProject") : null
          }
        }),
        h(Button, {
          label: t("project.delete"),
          title: t("project.delete"),
          leadingIcon: h(TopIcon, { name: "trash" }),
          iconOnly: true,
          onClick: onDeleteProject,
          variant: "danger",
          state: selectDeleteProjectButton(state, t)
        })
      ),
      h(
        "div",
        { className: "v-group v-metrics", role: "group", "aria-label": t("situation.live") },
        h(Chip, { label: t("situation.assets"), value: state.counts.assets, title: "\u5DF2\u767B\u8BB0\u7684\u8D44\u4EA7\u8282\u70B9\u6570\u91CF" }),
        h(Chip, { label: t("situation.edges"), value: state.counts.edges, title: "\u8D44\u4EA7\u4E4B\u95F4\u7684\u5173\u8054\u5173\u7CFB\u6570\u91CF" }),
        h(Chip, { label: t("situation.findings"), value: state.counts.findings, title: "\u5DF2\u767B\u8BB0\u6F0F\u6D1E\u6570\u91CF\uFF1B\u53EA\u6709 QA \u9A8C\u8BC1\u901A\u8FC7\u7684\u624D\u53EF\u4EA4\u4ED8" }),
        h(Chip, { label: t("situation.commands"), value: state.counts.commands, title: "\u5F53\u524D Mission \u8BB0\u5F55\u7684\u6267\u884C\u547D\u4EE4\u6570\u91CF" }),
        h(Chip, { label: "\u4EFB\u52A1", value: state.tasks.size, title: "\u5F53\u524D Mission \u7684\u4EFB\u52A1\u603B\u6570" }),
        h(Chip, { label: "\u770B\u677F", value: state.board.length, title: "\u51B3\u7B56\u3001\u53D1\u73B0\u3001\u4EA4\u63A5\u7B49\u534F\u4F5C\u8BB0\u5F55\u6570\u91CF" }),
        h(
          "span",
          { className: "v-chip", title: t("connection.online") },
          h("i", { className: "v-dot", "data-live": state.connection === "ready" ? "true" : "false" }),
          state.connection === "ready" ? t("situation.live") : t("connection.offline")
        )
      ),
      h("span", { className: "v-spacer" }),
      h(Clock),
      h(
        "div",
        { className: "v-group v-actions", role: "group", "aria-label": "\u9879\u76EE\u4E0E\u89C6\u56FE\u64CD\u4F5C" },
        h(Button, { label: t("view.assets"), onClick: () => store.setView("assets"), active: state.view === "assets", variant: "ghost" }),
        h(Button, { label: t("view.exploration"), onClick: () => store.setView("exploration"), active: state.view === "exploration", variant: "ghost" }),
        h(Button, { label: "\u5BA1\u8BA1", title: "\u89D2\u8272\u5BA1\u8BA1\uFF1A\u67E5\u770B\u603B\u6307\u6325/\u53C2\u8C0B/QA/\u4E13\u5458\u4ECE\u521B\u5EFA\u5230\u751F\u547D\u5468\u671F\u7ED3\u675F\u7684\u5B8C\u6574\u4E0A\u4E0B\u6587", leadingIcon: h(TopIcon, { name: "audit" }), variant: "ghost", active: auditOpen, onClick: onOpenAudit, auditTrigger: true, state: { visible: state.project !== null, enabled: state.project !== null, loading: false, disabledReason: null } }),
        h(Button, { label: t("view.fullscreen"), title: t("view.fullscreen"), leadingIcon: h(TopIcon, { name: "full" }), iconOnly: true, onClick: () => store.setFullscreen(!state.fullscreen), state: selectFullscreen(state) }),
        h(Button, { label: t("view.export"), title: t("view.export"), leadingIcon: h(TopIcon, { name: "export" }), iconOnly: true, onClick: () => {
          void store.exportGraph("json");
        }, state: selectExport(state) }),
        paused ? h(Button, { label: t("runtime.resume"), title: t("runtime.resume"), leadingIcon: h(TopIcon, { name: "play" }), iconOnly: true, onClick: () => {
          void store.resumeTeam();
        }, state: selectResumeButton(state, t), variant: "primary" }) : h(Button, { label: t("runtime.pause"), title: t("runtime.pause"), leadingIcon: h(TopIcon, { name: "pause" }), iconOnly: true, onClick: () => {
          void store.pauseTeam();
        }, state: selectPauseButton(state, t) }),
        h(Button, { label: t("settings"), title: t("settings"), leadingIcon: h(TopIcon, { name: "settings" }), iconOnly: true, onClick: () => store.openSettings(), state: selectSettings(state) })
      )
    );
  }
  function Clock() {
    const [now, setNow] = useState(() => /* @__PURE__ */ new Date());
    useEffect(() => {
      const timer = window.setInterval(() => setNow(/* @__PURE__ */ new Date()), 1e3);
      return () => window.clearInterval(timer);
    }, []);
    const text = now.toLocaleTimeString("zh-CN", { hour12: false });
    return h("span", { className: "v-clock", title: "\u672C\u673A\u65F6\u95F4" }, text);
  }

  // src/client/theme.ts
  var GRAPH_PALETTE = {
    canvasBackground: "#02060b",
    grid: "rgba(66, 232, 255, 0.035)",
    gridMajor: "rgba(66, 232, 255, 0.065)",
    nodeSurface: "#071521",
    nodeSurfaceHover: "#0a1d2b",
    nodeSurfaceSelected: "#0c2434",
    nodeBorder: "rgba(100, 190, 226, 0.30)",
    nodeBorderHover: "rgba(66, 232, 255, 0.70)",
    nodeText: "#eaf8ff",
    nodeTextMuted: "#7891a4",
    edgeDefault: "rgba(108, 140, 255, 0.32)",
    edgeActive: "#42e8ff",
    edgeCandidate: "#ffb648",
    edgeKnown: "#39e6a2",
    edgeDead: "#ff5f7e",
    edgeBlocked: "#7891a4",
    selection: "#42e8ff",
    selectionGlow: "rgba(66, 232, 255, 0.30)",
    overlaySurface: "rgba(4, 11, 18, 0.92)"
  };
  var ASSET_KIND_COLOR = {
    root: "#42e8ff",
    domain: "#58a6ff",
    ip: "#7c9bff",
    cidr: "#9b8cff",
    service: "#ffb648",
    url: "#39e6a2",
    endpoint: "#ff63d8",
    tech: "#8aa5b8",
    cert: "#d18cff",
    finding: "#ff5f7e",
    asset: "#8aa5b8",
    action: "#ffb648",
    task: "#b38cff"
  };
  var EXPLORATION_STATUS_COLOR = {
    known: "#39e6a2",
    candidate: "#ffb648",
    active: "#42e8ff",
    dead: "#ff5f7e",
    blocked: "#8aa5b8"
  };
  var ROLE_COLORS = {
    recon: "#42e8ff",
    vuln: "#ffb648",
    exploit: "#ff5f7e",
    reverse: "#b38cff",
    privesc: "#ff63d8",
    lateral: "#6c8cff",
    report: "#39e6a2"
  };

  // src/client/labels.ts
  var ASSET_ICON = {
    root: "\u25CE",
    domain: "\u25C8",
    ip: "\u2B21",
    cidr: "\u25A6",
    service: "\u2699",
    url: "\u2197",
    endpoint: "\u2301",
    tech: "\u25A4",
    cert: "\u2726",
    finding: "\u26A0",
    asset: "\u25C6",
    action: "\u26A1",
    task: "\u25A3"
  };
  var ASSET_KIND_LABEL = {
    root: "\u6839",
    domain: "\u57DF\u540D",
    ip: "IP",
    cidr: "\u7F51\u6BB5",
    service: "\u670D\u52A1",
    url: "URL",
    endpoint: "\u7AEF\u70B9",
    tech: "\u6307\u7EB9",
    cert: "\u8BC1\u4E66",
    finding: "\u6F0F\u6D1E",
    asset: "\u8D44\u4EA7",
    task: "\u4EFB\u52A1\u8282\u70B9"
  };
  var EXPLORATION_STATUS_LABEL = {
    known: "\u5DF2\u77E5",
    candidate: "\u5019\u9009",
    active: "\u6267\u884C\u4E2D",
    dead: "\u6B7B\u8DEF",
    blocked: "\u963B\u65AD"
  };
  var TASK_STATUS_LABEL = {
    proposed: "\u5F85\u6279\u51C6",
    approved: "\u5DF2\u6279\u51C6",
    ready: "\u5F85\u9886\u53D6",
    running: "\u6267\u884C\u4E2D",
    review: "\u5F85\u9A8C\u6536",
    passed: "\u5DF2\u901A\u8FC7",
    failed: "\u5931\u8D25",
    blocked: "\u963B\u585E",
    canceled: "\u5DF2\u53D6\u6D88"
  };
  var ROLE_LABEL = {
    human: "\u4EBA\u7C7B",
    commander: "\u603B\u6307\u6325",
    staff: "\u53C2\u8C0B",
    specialist: "\u4E13\u5458",
    qa: "QA",
    system: "\u7CFB\u7EDF",
    recon: "\u4FE1\u606F\u6536\u96C6",
    vuln: "\u6F0F\u6D1E\u63A2\u6D4B",
    exploit: "\u6F0F\u6D1E\u5229\u7528",
    reverse: "\u9006\u5411\u5BA1\u8BA1",
    privesc: "\u5185\u7F51\u63D0\u6743",
    lateral: "\u5185\u7F51\u6A2A\u5411",
    report: "\u62A5\u544A\u4EA7\u51FA",
    web: "\u6F0F\u6D1E\u63A2\u6D4B",
    scout: "\u4FE1\u606F\u6536\u96C6",
    audit: "\u9006\u5411\u5BA1\u8BA1",
    privilege: "\u5185\u7F51\u63D0\u6743",
    pivot: "\u5185\u7F51\u6A2A\u5411"
  };
  var BOARD_KIND_LABEL = {
    plan: "\u8BA1\u5212",
    decision: "\u51B3\u7B56",
    finding: "\u53D1\u73B0",
    fact: "\u4E8B\u5B9E",
    technique: "\u6280\u5DE7",
    blocker: "\u963B\u585E",
    handoff: "\u4EA4\u63A5",
    question: "\u95EE\u9898",
    answer: "\u56DE\u7B54",
    meeting: "\u4F1A\u8BAE",
    note: "\u5907\u6CE8"
  };
  var TERMINATION_LABEL = {
    goal_reached: "\u76EE\u6807\u8FBE\u6210",
    frontier_empty: "\u524D\u6CBF\u4E3A\u7A7A",
    budget_exhausted: "\u9884\u7B97\u8017\u5C3D",
    deadline: "\u5230\u8FBE\u622A\u6B62\u65F6\u95F4",
    authorization_blocked: "\u6388\u6743\u963B\u65AD",
    risk_blocked: "\u98CE\u9669\u4E0A\u9650",
    human_stop: "\u4EBA\u7C7B\u505C\u6B62"
  };
  var AUTOMATION_EVENT_LABEL = {
    "node.created": "\u8D44\u4EA7\u65B0\u589E",
    "node.updated": "\u8D44\u4EA7\u66F4\u65B0",
    "vuln.created": "\u6F0F\u6D1E\u65B0\u589E",
    "command.finished": "\u547D\u4EE4\u5B8C\u6210",
    "interval.tick": "\u5B9A\u65F6\u89E6\u53D1"
  };
  var TIER_LABEL = {
    "": "\u8DDF\u968F DSH",
    deep: "\u6DF1\u5EA6",
    fast: "\u5FEB\u901F",
    vision: "\u89C6\u89C9",
    dsh: "DSH \u9ED8\u8BA4"
  };
  var SEVERITY_LABEL = {
    critical: "\u4E25\u91CD",
    high: "\u9AD8\u5371",
    medium: "\u4E2D\u5371",
    low: "\u4F4E\u5371",
    info: "\u4FE1\u606F"
  };
  var TRACE_KIND_LABEL = {
    decision: "\u51B3\u7B56",
    execution: "\u6267\u884C",
    discovery: "\u53D1\u73B0",
    qa: "\u9A8C\u6536",
    exception: "\u5F02\u5E38",
    system: "\u7CFB\u7EDF"
  };
  function roleLabel(role) {
    return ROLE_LABEL[role] ?? role;
  }
  function assetKindLabel(kind) {
    return ASSET_KIND_LABEL[kind] ?? kind;
  }
  function explorationStatusLabel(status) {
    return EXPLORATION_STATUS_LABEL[status] ?? status;
  }

  // src/shared/specialist-roles.ts
  var SPECIALIST_ROLE_KEYS = ["recon", "vuln", "exploit", "reverse", "privesc", "lateral", "report"];
  var COMMON_TOOLS = [
    "venery_task_context",
    "venery_finding_list",
    "venery_graph_query",
    "venery_board_post",
    "venery_trace_record",
    "venery_memory_search",
    "venery_skill_search",
    "venery_skill_load",
    "venery_environment_get",
    "venery_environment_probe",
    "venery_environment_prepare",
    "venery_environment_declare",
    "venery_tool_register"
  ];
  var SUBMIT_TOOLS = ["venery_task_submit", "venery_task_block", "venery_handoff_write"];
  var SPECIALIST_ROLES = {
    recon: {
      key: "recon",
      label: "\u4FE1\u606F\u6536\u96C6",
      aliases: ["scout", "discovery", "info", "enum"],
      summary: "DNS/\u5B50\u57DF/\u7AEF\u53E3/\u6307\u7EB9/\u8BC1\u4E66/\u8D44\u4EA7\u767B\u8BB0\uFF1B\u53EA\u6536\u96C6\uFF0C\u4E0D\u9A8C\u8BC1\u6F0F\u6D1E",
      prompt: `## \u4E13\u4E1A\u89D2\u8272\uFF1A\u4FE1\u606F\u6536\u96C6\uFF08recon\uFF09
- \u53EA\u505A\u6388\u6743\u8303\u56F4\u5185\u7684\u88AB\u52A8/\u4E3B\u52A8\u4FE1\u606F\u6536\u96C6\uFF1ADNS\u3001\u5B50\u57DF\u3001\u7AEF\u53E3\u3001\u670D\u52A1\u6307\u7EB9\u3001\u8BC1\u4E66\u3001URL\u3001\u6280\u672F\u6808\u3002
- \u65B0\u8D44\u4EA7\u7528 venery_asset_upsert \u767B\u8BB0\uFF0C\u5173\u7CFB\u7528 venery_asset_link\uFF1B\u547D\u4EE4\u5FC5\u987B\u5E26 commandId \u8BC1\u636E\u3002
- \u4E0D\u9A8C\u8BC1\u6F0F\u6D1E\u3001\u4E0D\u767B\u8BB0 finding\u3001\u4E0D\u5229\u7528\u3001\u4E0D\u63D0\u6743\uFF1B\u53D1\u73B0\u53EF\u7591\u70B9\u5199\u5165 board \u4EA4\u7ED9\u540E\u7EED\u89D2\u8272\u3002
- \u4E25\u683C\u8D34\u5408 scope\uFF1B\u76EE\u6807\u89E3\u6790\u4E0D\u51FA\u6765\u5C31 block\uFF0C\u4E0D\u8981\u731C\u3002`,
      tools: [...COMMON_TOOLS, "venery_run_command", "venery_browser", "venery_asset_upsert", "venery_asset_link", ...SUBMIT_TOOLS]
    },
    vuln: {
      key: "vuln",
      label: "\u6F0F\u6D1E\u63A2\u6D4B",
      aliases: ["web", "scan", "vulnerability", "detect"],
      summary: "\u5728\u5DF2\u77E5\u8D44\u4EA7\u4E0A\u505A\u6F0F\u6D1E\u8BC6\u522B\u4E0E\u53EF\u590D\u6838\u9A8C\u8BC1\uFF0C\u53EA\u767B\u8BB0 open \u6F0F\u6D1E",
      prompt: `## \u4E13\u4E1A\u89D2\u8272\uFF1A\u6F0F\u6D1E\u63A2\u6D4B\uFF08vuln\uFF09
- \u57FA\u4E8E\u5DF2\u77E5\u8D44\u4EA7\u505A\u6F0F\u6D1E\u63A2\u6D4B\u3001\u6307\u7EB9\u5339\u914D\u3001PoC/\u8BF7\u6C42\u9A8C\u8BC1\uFF1B\u6BCF\u6761\u7ED3\u8BBA\u5FC5\u987B\u6709 commandId \u6216\u53EF\u590D\u6838\u9875\u9762\u8BC1\u636E\u3002
- \u65B0\u6F0F\u6D1E\u7528 venery_finding_upsert \u767B\u8BB0\uFF0C\u72B6\u6001\u53EA\u80FD\u662F open\uFF1B\u4E0D\u8981\u5199 verified\uFF0C\u4E0D\u8981\u4EE3\u66FF QA\u3002
- \u53EA\u9A8C\u8BC1\u201C\u662F\u5426\u5B58\u5728\u201D\uFF0C\u4E0D\u6269\u5927\u5229\u7528\u3001\u4E0D\u63D0\u6743\u3001\u4E0D\u6A2A\u5411\uFF1B\u5229\u7528\u94FE\u4EA4\u7ED9 exploit\u3002
- \u8D85\u51FA scope \u6216\u65E0\u6CD5\u590D\u6838\u65F6 block \u5E76\u8BF4\u660E\u7F3A\u53E3\u3002`,
      tools: [...COMMON_TOOLS, "venery_run_command", "venery_browser", "venery_asset_upsert", "venery_asset_link", "venery_finding_upsert", ...SUBMIT_TOOLS]
    },
    exploit: {
      key: "exploit",
      label: "\u6F0F\u6D1E\u5229\u7528",
      aliases: ["exploitation", "poc", "rce"],
      summary: "\u5728\u6388\u6743\u8303\u56F4\u5185\u9A8C\u8BC1\u6F0F\u6D1E\u53EF\u5229\u7528\u6027\u4E0E\u5F71\u54CD\uFF0C\u8BB0\u5F55\u5229\u7528\u94FE",
      prompt: `## \u4E13\u4E1A\u89D2\u8272\uFF1A\u6F0F\u6D1E\u5229\u7528\uFF08exploit\uFF09
- \u4EC5\u5BF9\u5DF2\u63A2\u6D4B\u3001\u5DF2\u767B\u8BB0\u4E14\u6388\u6743\u8303\u56F4\u5185\u7684\u6F0F\u6D1E\u505A\u53EF\u5229\u7528\u6027\u9A8C\u8BC1\uFF0C\u8BC1\u660E\u5F71\u54CD\u5373\u53EF\uFF0C\u4E0D\u505A\u7834\u574F\u6027\u52A8\u4F5C\u3002
- \u4FDD\u7559\u5B8C\u6574\u547D\u4EE4/\u8BF7\u6C42\u8BC1\u636E\uFF1B\u5229\u7528\u94FE\u3001\u524D\u7F6E\u6761\u4EF6\u3001\u5F71\u54CD\u5199\u5165 board \u4E0E finding \u8BC1\u636E\u3002
- \u4E0D\u63D0\u6743\u3001\u4E0D\u6A2A\u5411\u3001\u4E0D\u6301\u4E45\u5316\uFF1B\u9700\u8981\u63D0\u6743\u6216\u6A2A\u5411\u65F6\u521B\u5EFA/\u4EA4\u7ED9\u540E\u7EED\u89D2\u8272\u3002
- \u4EFB\u4F55\u8D8A\u754C\u76EE\u6807\u6216\u51ED\u636E\u4F7F\u7528\u90FD\u5FC5\u987B\u7ACB\u5373\u505C\u6B62\u5E76 block\u3002`,
      tools: [...COMMON_TOOLS, "venery_run_command", "venery_browser", "venery_asset_upsert", "venery_asset_link", "venery_finding_upsert", ...SUBMIT_TOOLS]
    },
    reverse: {
      key: "reverse",
      label: "\u9006\u5411\u5BA1\u8BA1",
      aliases: ["audit", "code-audit", "reversing", "analysis"],
      summary: "\u6837\u672C/\u6D41\u91CF/JS/\u4E8C\u8FDB\u5236\u53EA\u8BFB\u5206\u6790\uFF0C\u4EA7\u51FA IOC\u3001\u884C\u4E3A\u4E0E\u5BA1\u8BA1\u7ED3\u8BBA",
      prompt: `## \u4E13\u4E1A\u89D2\u8272\uFF1A\u9006\u5411\u5BA1\u8BA1\uFF08reverse\uFF09
- \u53EA\u5BF9\u5DF2\u6709\u6837\u672C\u3001\u6293\u5305\u3001JS\u3001\u4E8C\u8FDB\u5236\u6216\u6E90\u7801\u505A\u53EA\u8BFB\u5206\u6790\uFF1B\u4E0D\u4E0A\u4F20\u6837\u672C\uFF0C\u4E0D\u6267\u884C\u4E0D\u53EF\u4FE1\u4E8C\u8FDB\u5236\u3002
- \u7528\u53EA\u8BFB\u547D\u4EE4\uFF08file/strings/\u54C8\u5E0C/\u6587\u672C\u5904\u7406\uFF09\u63D0\u53D6 IOC\u3001\u884C\u4E3A\u3001\u8C03\u7528\u94FE\u4E0E\u98CE\u9669\uFF0C\u7ED3\u8BBA\u5199\u5165 board/trace\u3002
- \u9700\u8981\u52A8\u6001\u6267\u884C\u65F6\u53EA\u8FD0\u884C\u53D7\u63A7\u3001\u65E0\u7F51\u7EDC\u7684\u68C0\u67E5\uFF0C\u5E76\u4FDD\u7559 commandId\uFF1B\u4E0D\u5F97\u7ED5\u8FC7 ScopeGuard\u3002
- \u4E0D\u5199 verified\u3001\u4E0D\u6D3E Task\u3001\u4E0D\u8054\u7CFB\u5176\u4ED6 Agent\u3002`,
      tools: [...COMMON_TOOLS, "venery_evidence_read", "venery_run_command", "venery_asset_upsert", "venery_asset_link", "venery_finding_upsert", ...SUBMIT_TOOLS]
    },
    privesc: {
      key: "privesc",
      label: "\u5185\u7F51\u63D0\u6743",
      aliases: ["escalate", "privilege", "priv"],
      summary: "\u53D6\u5F97\u7ACB\u8DB3\u70B9\u540E\u7684\u672C\u5730\u679A\u4E3E\u4E0E\u63D0\u6743\u9A8C\u8BC1\uFF0C\u4FDD\u7559\u547D\u4EE4\u8BC1\u636E",
      prompt: `## \u4E13\u4E1A\u89D2\u8272\uFF1A\u5185\u7F51\u63D0\u6743\uFF08privesc\uFF09
- \u53EA\u5728\u5DF2\u6388\u6743\u3001\u5DF2\u53D6\u5F97\u4F4E\u6743\u9650\u7ACB\u8DB3\u70B9\u7684\u76EE\u6807\u4E0A\u505A\u672C\u5730\u679A\u4E3E\u4E0E\u63D0\u6743\u9A8C\u8BC1\u3002
- \u6BCF\u6B65\u4FDD\u7559\u547D\u4EE4\u8BC1\u636E\uFF1B\u63D0\u6743\u6210\u529F\u540E\u8BB0\u5F55\u8EAB\u4EFD\u3001\u8DEF\u5F84\u3001\u5F71\u54CD\u4E0E\u6E05\u7406\u52A8\u4F5C\uFF0C\u4E0D\u5B89\u88C5\u540E\u95E8\u3002
- \u4E0D\u6A2A\u5411\u79FB\u52A8\u3001\u4E0D\u78B0\u51ED\u636E\u6587\u4EF6\u4EE5\u5916\u7684\u6570\u636E\uFF1B\u4E0D\u8D8A\u51FA scope\u3002
- \u65E0\u6CD5\u7EE7\u7EED\u65F6 block \u5E76\u8BF4\u660E\u5177\u4F53\u963B\u585E\uFF08\u6743\u9650/EDR/\u7F51\u7EDC/\u8BC1\u636E\u4E0D\u8DB3\uFF09\u3002`,
      tools: [...COMMON_TOOLS, "venery_run_command", "venery_asset_upsert", "venery_asset_link", "venery_finding_upsert", ...SUBMIT_TOOLS]
    },
    lateral: {
      key: "lateral",
      label: "\u5185\u7F51\u6A2A\u5411",
      aliases: ["pivot", "movement", "lateral-movement"],
      summary: "\u51ED\u636E\u4E0E\u4FE1\u4EFB\u5173\u7CFB\u5206\u6790\u3001\u6A2A\u5411\u8DEF\u5F84\u9A8C\u8BC1\uFF0C\u4E25\u683C\u9650\u5236\u5728 scope \u5185",
      prompt: `## \u4E13\u4E1A\u89D2\u8272\uFF1A\u5185\u7F51\u6A2A\u5411\uFF08lateral\uFF09
- \u53EA\u57FA\u4E8E\u5DF2\u6709\u51ED\u636E/\u4FE1\u4EFB\u5173\u7CFB\u505A\u6A2A\u5411\u8DEF\u5F84\u9A8C\u8BC1\uFF1B\u6BCF\u4E00\u6B65\u5FC5\u987B\u6709\u547D\u4EE4\u8BC1\u636E\u5E76\u9650\u5236\u5728 scope \u5185\u3002
- \u8BB0\u5F55\u6765\u6E90\u3001\u76EE\u6807\u3001\u534F\u8BAE\u3001\u8D26\u53F7\u4E0E\u5F71\u54CD\uFF1B\u4E0D\u6279\u91CF\u7206\u7834\u3001\u4E0D\u6301\u4E45\u5316\u3001\u4E0D\u4FEE\u6539\u76EE\u6807\u914D\u7F6E\u3002
- \u4E0D\u505A\u63D0\u6743\u672C\u8EAB\u3001\u4E0D\u5199 verified\u3001\u4E0D\u4EE3\u66FF QA\u3002
- \u76EE\u6807\u8D85\u51FA scope \u6216\u51ED\u636E\u6765\u6E90\u4E0D\u660E\u65F6\u7ACB\u5373 block\u3002`,
      tools: [...COMMON_TOOLS, "venery_run_command", "venery_asset_upsert", "venery_asset_link", "venery_finding_upsert", ...SUBMIT_TOOLS]
    },
    report: {
      key: "report",
      label: "\u62A5\u544A\u4EA7\u51FA",
      aliases: ["reporting", "summary", "writer"],
      summary: "\u53EA\u8BFB\u6C47\u603B\u8BC1\u636E\uFF0C\u4EA7\u51FA\u4EA4\u4ED8\u62A5\u544A\uFF1B\u7981\u6B62\u6267\u884C\u547D\u4EE4\u4E0E\u4FEE\u6539\u4E8B\u5B9E",
      prompt: `## \u4E13\u4E1A\u89D2\u8272\uFF1A\u62A5\u544A\u4EA7\u51FA\uFF08report\uFF09
- \u53EA\u8BFB\u6C47\u603B Task\u3001\u8D44\u4EA7\u3001\u6F0F\u6D1E\u3001\u547D\u4EE4\u3001\u8F68\u8FF9\u4E0E QA \u7ED3\u8BBA\uFF0C\u4EA7\u51FA\u7ED3\u6784\u5316\u4E2D\u6587\u62A5\u544A\uFF08\u6458\u8981/\u8303\u56F4/\u65B9\u6CD5/\u53D1\u73B0/\u8BC1\u636E/\u5F71\u54CD/\u4FEE\u590D\u5EFA\u8BAE\uFF09\u3002
- \u4E0D\u5F97\u6267\u884C\u547D\u4EE4\u3001\u4E0D\u5F97\u5199\u8D44\u4EA7/\u6F0F\u6D1E\u3001\u4E0D\u5F97\u4FEE\u6539 scope\u3001\u4E0D\u5F97\u4EE3\u66FF QA\uFF1B\u53EA\u80FD board_post / trace_record / handoff_write\u3002
- \u6BCF\u4E2A\u7ED3\u8BBA\u5FC5\u987B\u5F15\u7528\u5DF2\u6709 commandId / \u8D44\u4EA7 / \u6F0F\u6D1E / trace\uFF1B\u8BC1\u636E\u4E0D\u8DB3\u8981\u660E\u786E\u6807\u6CE8\u3002
- \u901A\u8FC7 venery_task_submit \u63D0\u4EA4\uFF0Cpaths \u53EF\u5F15\u7528\u5DF2\u6709\u62A5\u544A\u6587\u4EF6\uFF1B\u4E0D\u8981\u7F16\u9020\u8BC1\u636E\u3002`,
      tools: [...COMMON_TOOLS, "venery_evidence_read", "venery_report_write", ...SUBMIT_TOOLS]
    }
  };
  var ALIAS_TO_KEY = /* @__PURE__ */ new Map();
  for (const definition of Object.values(SPECIALIST_ROLES)) {
    ALIAS_TO_KEY.set(definition.key, definition.key);
    ALIAS_TO_KEY.set(definition.label, definition.key);
    for (const alias of definition.aliases) ALIAS_TO_KEY.set(alias.toLowerCase(), definition.key);
  }
  function canonicalSpecialistRole(role) {
    return ALIAS_TO_KEY.get(role.trim().toLowerCase()) ?? null;
  }

  // src/client/specialist-display.ts
  var SPECIALIST_HAND_LABEL = {
    recon: "\u4FE1\u606F\u6536\u96C6\u624B",
    vuln: "\u6F0F\u6D1E\u63A2\u6D4B\u624B",
    exploit: "\u6F0F\u6D1E\u5229\u7528\u624B",
    reverse: "\u9006\u5411\u5BA1\u8BA1\u624B",
    privesc: "\u5185\u7F51\u63D0\u6743\u624B",
    lateral: "\u5185\u7F51\u6A2A\u5411\u624B",
    report: "\u62A5\u544A\u624B"
  };
  function specialistHandLabel(role) {
    const canonical = canonicalSpecialistRole(role);
    if (canonical !== null) return SPECIALIST_HAND_LABEL[canonical];
    return role.length > 0 ? role : "\u4E13\u5458";
  }
  function roleFromFreeText(value) {
    const text = value.trim();
    if (text.length === 0) return null;
    const canonical = canonicalSpecialistRole(text);
    if (canonical !== null) return canonical;
    const lower = text.toLowerCase();
    for (const key of SPECIALIST_ROLE_KEYS) {
      const label = roleLabel(key);
      if (lower.includes(key) || text.includes(label) || label.length > 0 && text.includes(`${label}\u624B`)) return key;
    }
    return null;
  }
  function latestOwnedTask(state, agentId) {
    let running;
    let latest;
    for (const task of state.tasks.values()) {
      if (task.owner !== agentId) continue;
      if (latest === void 0 || task.updatedAt > latest.updatedAt) latest = task;
      if (task.status === "running" || task.status === "review") {
        if (running === void 0 || task.updatedAt > running.updatedAt) running = task;
      }
    }
    return running ?? latest;
  }
  function specialistRoleOfAgent(state, agent) {
    if (agent.role !== "specialist") return null;
    const task = latestOwnedTask(state, agent.id);
    if (task !== void 0) {
      const taskRole = canonicalSpecialistRole(task.role);
      if (taskRole !== null) return taskRole;
    }
    for (const skill of agent.skills) {
      const skillRole = canonicalSpecialistRole(skill);
      if (skillRole !== null) return skillRole;
    }
    return roleFromFreeText(agent.name);
  }
  function genericAgentName(agent, role) {
    const raw = agent.name.trim();
    if (raw.length === 0) return true;
    const clean = raw.replace(/^(?:专员|specialist)[·\s_-]*/i, "").trim();
    if (clean.length === 0) return true;
    if (role === null) return clean === agent.name && /^(?:专员|specialist)/i.test(raw);
    const roleTitle = specialistHandLabel(role);
    const roleLabelText = roleLabel(role);
    const generic = /* @__PURE__ */ new Set([role, roleTitle, roleLabelText, `${roleLabelText}\u4E13\u5458`]);
    return generic.has(clean);
  }
  function agentTaskLabel(state, agent) {
    const task = latestOwnedTask(state, agent.id);
    return task?.title.trim() ?? "";
  }
  function compactActionLabel(title) {
    const normalized = title.replace(/\s+/g, " ").trim();
    if (normalized.length === 0) return "";
    const colon = normalized.search(/[：:]/);
    if (colon > 0 && colon <= 24) return normalized.slice(0, colon).trim();
    return normalized;
  }
  function specialistActionLabel(state, agent) {
    const taskTitle = agentTaskLabel(state, agent);
    if (taskTitle.length > 0) return compactActionLabel(taskTitle);
    const role = specialistRoleOfAgent(state, agent);
    if (!genericAgentName(agent, role)) return agent.name.replace(/^(?:专员|specialist)[·\s_-]*/i, "").trim();
    if (role !== null) return specialistHandLabel(role);
    return agent.name.trim() || "\u4E13\u5458";
  }
  function specialistActionDetail(state, agent) {
    const taskTitle = agentTaskLabel(state, agent);
    if (taskTitle.length > 0) return taskTitle;
    return specialistActionLabel(state, agent);
  }
  function findAgentForTrace(state, trace) {
    if (trace.actor.agentId !== void 0) {
      const byId = state.agents.get(trace.actor.agentId);
      if (byId !== void 0) return byId;
    }
    for (const agent of state.agents.values()) {
      if (agent.role === trace.actor.kind && agent.name === trace.actor.name) return agent;
    }
    return void 0;
  }
  function specialistRoleOfTrace(state, trace) {
    if (trace.actor.kind !== "specialist") return null;
    const taskIds = [trace.taskId, ...trace.refs.taskIds ?? []].filter((id) => typeof id === "string" && id.length > 0);
    for (const taskId of taskIds) {
      const task = state.tasks.get(taskId);
      if (task === void 0) continue;
      const taskRole = canonicalSpecialistRole(task.role);
      if (taskRole !== null) return taskRole;
    }
    const agent = findAgentForTrace(state, trace);
    if (agent !== void 0) {
      const agentRole = specialistRoleOfAgent(state, agent);
      if (agentRole !== null) return agentRole;
    }
    return roleFromFreeText(trace.actor.name);
  }
  function traceLaneKey(state, trace) {
    if (trace.actor.kind !== "specialist") {
      return `${trace.actor.kind}:${trace.actor.name || trace.actor.kind}`;
    }
    const agent = findAgentForTrace(state, trace);
    if (agent !== void 0) return agentLaneKey(agent);
    return `specialist:name:${trace.actor.name || "unknown"}`;
  }
  function agentLaneKey(agent) {
    if (agent.role !== "specialist") return `${agent.role}:${agent.name}`;
    return `specialist:agent:${agent.id}`;
  }
  function offboardedLaneKeys(state) {
    const keys = /* @__PURE__ */ new Set();
    for (const agent of state.agents.values()) {
      if (agent.status === "offboarded") keys.add(agentLaneKey(agent));
    }
    return keys;
  }
  function activeTraceLanes(state) {
    const active = /* @__PURE__ */ new Set();
    for (const agent of state.agents.values()) {
      if (agent.status === "running" || agent.currentTaskId !== null) {
        active.add(agentLaneKey(agent));
      }
    }
    for (const task of state.tasks.values()) {
      if (task.status !== "running" || task.owner === null) continue;
      const agent = state.agents.get(task.owner);
      if (agent !== void 0) active.add(agentLaneKey(agent));
    }
    return active;
  }
  function laneDisplayName(key, state) {
    if (key.startsWith("specialist:agent:")) {
      const agent = state?.agents.get(key.slice("specialist:agent:".length));
      if (agent !== void 0) return specialistActionLabel(state, agent);
      return "\u4E13\u5458";
    }
    if (key.startsWith("specialist:role:")) return specialistHandLabel(key.slice("specialist:role:".length));
    if (key.startsWith("specialist:name:")) return key.slice("specialist:name:".length) || "\u4E13\u5458";
    const separator = key.indexOf(":");
    const kind = separator < 0 ? key : key.slice(0, separator);
    const name = separator < 0 ? "" : key.slice(separator + 1);
    if (kind === "system") return "\u7CFB\u7EDF";
    if (kind === "human") return name || "\u4EBA\u7C7B";
    if (kind === "commander" || kind === "staff" || kind === "qa") {
      const base = roleLabel(kind);
      return name.length === 0 || name === base ? base : `${base} \xB7 ${name}`;
    }
    return name || kind || "\u672A\u77E5";
  }
  function traceTaskTitle(state, trace) {
    for (const taskId of [trace.taskId, ...trace.refs.taskIds ?? []]) {
      if (typeof taskId !== "string" || taskId.length === 0) continue;
      const task = state.tasks.get(taskId);
      if (task !== void 0 && task.title.trim().length > 0) return task.title.trim();
    }
    const agent = findAgentForTrace(state, trace);
    if (agent !== void 0) return agentTaskLabel(state, agent);
    return "";
  }
  function traceActorLabel(state, trace) {
    if (trace.actor.kind === "system") return "\u7CFB\u7EDF";
    if (trace.actor.kind !== "specialist") return trace.actor.name || roleLabel(trace.actor.kind);
    const role = specialistRoleOfTrace(state, trace);
    const agent = findAgentForTrace(state, trace);
    const rawName = (agent?.name ?? trace.actor.name).trim();
    if (role === null) return rawName || "\u4E13\u5458";
    const title = specialistHandLabel(role);
    const action = compactActionLabel(traceTaskTitle(state, trace));
    if (action.length > 0 && action !== title) return `${title} \xB7 ${action}`;
    const cleanName = rawName.replace(/^(?:专员|specialist)[·\s_-]*/i, "").trim();
    const genericNames = /* @__PURE__ */ new Set([title, roleLabel(role), `${roleLabel(role)}\u4E13\u5458`, role, ""]);
    if (cleanName.length === 0 || genericNames.has(cleanName)) return title;
    return `${title} \xB7 ${cleanName}`;
  }
  function agentRoleDisplayLabel(state, agent) {
    if (agent.role !== "specialist") return roleLabel(agent.role);
    const role = specialistRoleOfAgent(state, agent);
    return role === null ? roleLabel(agent.role) : specialistHandLabel(role);
  }

  // src/client/components/TracePanel.tsx
  var KINDS = ["all", "decision", "execution", "discovery", "qa", "exception"];
  var DEFAULT_TRACE_LIMIT = 500;
  var ROW_H = 72;
  var ROW_OPEN_H = 178;
  var PAD_TOP = 16;
  var LANE_PALETTE = ["#22d3ee", "#e879f9", "#34d399", "#38bdf8", "#fbbf24", "#a78bfa", "#2dd4bf", "#a3e635", "#fb7185", "#94a3b8"];
  var ACTOR_COLOR = {
    human: "#e879f9",
    commander: "#22d3ee",
    staff: "#38bdf8",
    specialist: "#34d399",
    qa: "#fbbf24",
    system: "#94a3b8"
  };
  var KIND_COLOR = {
    decision: "#22d3ee",
    execution: "#38bdf8",
    discovery: "#fbbf24",
    qa: "#34d399",
    exception: "#fb7185",
    system: "#94a3b8"
  };
  var ACTOR_ORDER = ["human", "commander", "staff", "specialist", "qa", "system"];
  var KIND_LABEL = TRACE_KIND_LABEL;
  function TracePanel({ state, store, t }) {
    const scrollRef = useRef(null);
    const [expanded, setExpanded] = useState({});
    const [hiddenLanes, setHiddenLanes] = useState({});
    const [follow, setFollow] = useState(true);
    const [scrollTop, setScrollTop] = useState(0);
    const [lanesCollapsed, setLanesCollapsed] = useState(() => {
      try {
        return window.localStorage.getItem("venery.lanes.collapsed") === "1";
      } catch {
        return false;
      }
    });
    const activeLanes = useMemo(() => activeTraceLanes(state), [state.agents, state.tasks]);
    const laneKey = useCallback((trace) => traceLaneKey(state, trace), [state.agents, state.tasks]);
    const traceLimit = state.settings?.appearance?.traceLimit ?? DEFAULT_TRACE_LIMIT;
    const traces = useMemo(() => filteredTraces(state), [state]);
    const visible = traces.slice(-traceLimit);
    const terminalTaskIds = useMemo(() => new Set([...state.tasks.values()].filter((task) => task.status === "passed" || task.status === "failed" || task.status === "canceled").map((task) => task.id)), [state.tasks]);
    const layout = useMemo(() => buildLayout(visible, expanded, hiddenLanes, activeLanes, laneKey, terminalTaskIds, state), [visible, expanded, hiddenLanes, activeLanes, laneKey, terminalTaskIds, state]);
    const laneLabels = useMemo(() => buildLaneLabels(visible, laneKey, state, activeLanes), [visible, laneKey, state, activeLanes]);
    const leftLaneKeys = useMemo(() => offboardedLaneKeys(state), [state.agents]);
    const visibleLaneLabels = laneLabels.filter((lane) => !leftLaneKeys.has(lane.key));
    const actors = [...new Set(state.traces.map((trace) => trace.actor.name))].sort();
    const totalHeight = layout.totalHeight;
    const graphWidth = layout.graphWidth;
    const latestId = visible[visible.length - 1]?.id;
    const onScroll = useCallback(() => {
      const element = scrollRef.current;
      if (element === null) return;
      setScrollTop(element.scrollTop);
      setFollow(element.scrollHeight - element.scrollTop - element.clientHeight < 64);
    }, []);
    useEffect(() => {
      const element = scrollRef.current;
      if (element !== null && follow) element.scrollTop = element.scrollHeight;
    }, [layout.totalHeight, follow]);
    const windowTop = scrollTop - 400;
    const windowBottom = scrollTop + 1400;
    const windowRows = layout.rows.filter((row) => row.y + row.height >= windowTop && row.y <= windowBottom);
    const head = h(
      "div",
      { className: "v-panel-head" },
      h(
        "div",
        { className: "v-panel-title" },
        h("span", null, t("trace.title")),
        h("span", { className: "v-chip" }, `${traces.length} \u6761 \xB7 \u6700\u8FD1${traceLimit}`)
      ),
      h(
        "div",
        { className: "v-filters", role: "group", "aria-label": t("trace.all") },
        KINDS.map((kind) => h("button", {
          key: kind,
          type: "button",
          className: "v-filter",
          "data-active": state.filters.traceKind === kind ? "true" : "false",
          "aria-pressed": state.filters.traceKind === kind,
          title: t(`trace.${kind}`),
          onClick: () => store.setFilters({ traceKind: kind })
        }, t(`trace.${kind}`)))
      ),
      h(
        "div",
        { className: "v-inline" },
        h(
          "select",
          {
            className: "v-select",
            style: { width: "108px" },
            value: state.filters.traceActor,
            "aria-label": t("trace.actor"),
            title: t("trace.actor"),
            onChange: (event) => store.setFilters({ traceActor: event.target.value })
          },
          h("option", { value: "" }, t("trace.actor")),
          actors.map((actor) => h("option", { key: actor, value: actor }, actor))
        ),
        h(
          "label",
          { className: "v-chip", title: "\u9690\u85CF\u4E0B\u65B9\u89D2\u8272\u6CF3\u9053\u56FE\u4F8B\uFF0C\u8282\u7701\u7EB5\u5411\u7A7A\u95F4\uFF1B\u8F68\u8FF9\u672C\u8EAB\u4ECD\u4FDD\u7559" },
          h("input", {
            type: "checkbox",
            checked: lanesCollapsed,
            "aria-label": "\u9690\u85CF\u89D2\u8272",
            onChange: (event) => {
              setLanesCollapsed(event.target.checked);
              try {
                window.localStorage.setItem("venery.lanes.collapsed", event.target.checked ? "1" : "0");
              } catch {
              }
            }
          }),
          "\u9690\u85CF\u89D2\u8272"
        )
      ),
      lanesCollapsed ? null : h(
        "div",
        { className: "v-lane-legend", "aria-label": "lanes" },
        visibleLaneLabels.map((lane) => h(
          "button",
          {
            key: lane.key,
            type: "button",
            className: "v-lane-chip",
            "data-off": hiddenLanes[lane.key] === true ? "true" : "false",
            "data-live": activeLanes.has(lane.key) ? "true" : "false",
            title: `${lane.count} \u6761\u8F68\u8FF9${activeLanes.has(lane.key) ? " \xB7 \u8FD0\u884C\u4E2D" : ""} \xB7 ${lane.detail} \xB7 \u70B9\u51FB\u9690\u85CF/\u663E\u793A\u6CF3\u9053`,
            onClick: () => setHiddenLanes({ ...hiddenLanes, [lane.key]: hiddenLanes[lane.key] !== true })
          },
          h("i", { style: { background: lane.color } }),
          h("span", null, lane.name),
          h("em", null, lane.count)
        ))
      )
    );
    const body = traces.length === 0 || layout.rows.length === 0 ? h(Empty, { text: t("trace.empty") }) : h(
      "div",
      { className: "v-trace-graph", style: { height: `${totalHeight}px` } },
      h(
        "svg",
        {
          className: "v-trace-svg",
          width: graphWidth,
          height: totalHeight,
          viewBox: `0 0 ${graphWidth} ${totalHeight}`,
          "aria-hidden": "true"
        },
        h(
          "defs",
          null,
          h(
            "filter",
            { id: "v-trace-glow", x: "-80%", y: "-80%", width: "260%", height: "260%" },
            h("feGaussianBlur", { stdDeviation: "2.6", result: "blur" }),
            h("feMerge", null, h("feMergeNode", { in: "blur" }), h("feMergeNode", { in: "source" }))
          )
        ),
        layout.bursts.map((burst, index) => h(
          "g",
          { key: `burst-${index}` },
          h("rect", {
            x: 3,
            y: burst.top,
            width: graphWidth - 6,
            height: burst.height,
            rx: 5,
            fill: "rgba(34,211,238,0.045)",
            stroke: "rgba(34,211,238,0.2)",
            strokeWidth: 1,
            strokeDasharray: "6 4"
          }),
          h("text", { x: 6, y: burst.top + 10, fontSize: 10, fill: "rgba(103,232,249,0.9)" }, `\u21C4${burst.actors}`)
        )),
        layout.links.map((link, index) => link.kind === "lane" ? h("line", {
          key: `l-${index}`,
          x1: link.x1,
          y1: link.y1,
          x2: link.x2,
          y2: link.y2,
          stroke: link.color,
          strokeWidth: 2,
          strokeOpacity: 0.42,
          strokeLinecap: "round"
        }) : h("path", {
          key: `c-${index}`,
          d: `M ${link.x1} ${link.y1} C ${link.x1} ${(link.y1 + link.y2) / 2}, ${link.x2} ${(link.y1 + link.y2) / 2}, ${link.x2} ${link.y2}`,
          fill: "none",
          stroke: link.color,
          strokeWidth: 1.4,
          strokeOpacity: 0.5,
          strokeDasharray: "4 4"
        })),
        windowRows.map((row) => {
          const color = laneColor(laneKey(row.trace), row.lane);
          const x = layout.laneX(row.lane);
          const latest = row.trace.id === latestId;
          return h(
            "g",
            { key: row.trace.id, filter: latest ? "url(#v-trace-glow)" : void 0 },
            row.live ? h("circle", { className: "v-trace-pulse", cx: x, cy: row.y + ROW_H / 2, r: 7, fill: "none", stroke: color, strokeWidth: 1.2, style: { color } }) : null,
            h("circle", { cx: x, cy: row.y + ROW_H / 2, r: 3.4, fill: "#050b12", stroke: color, strokeWidth: 1.5 }),
            h("circle", { cx: x, cy: row.y + ROW_H / 2, r: latest ? 2.4 : 1.6, fill: color }),
            latest ? h("circle", { cx: x, cy: row.y + ROW_H / 2, r: 7, fill: "none", stroke: color, strokeOpacity: 0.4, strokeWidth: 1, strokeDasharray: "3 3" }) : null
          );
        })
      ),
      windowRows.map((row) => h(TraceRow, {
        key: row.trace.id,
        row,
        state,
        store,
        graphWidth,
        color: laneColor(laneKey(row.trace), row.lane),
        open: row.open,
        latest: row.trace.id === latestId,
        onOpen: () => store.select({ kind: "trace", id: row.trace.id })
      }))
    );
    return h(
      Fragment,
      null,
      h(
        "aside",
        { className: "v-panel v-trace", "aria-label": t("trace.title") },
        head,
        h("div", {
          className: "v-scroll",
          ref: scrollRef,
          onScroll,
          role: "list",
          "aria-label": t("trace.title")
        }, body),
        follow ? null : h("button", {
          type: "button",
          className: "v-trace-latest",
          onClick: () => {
            setFollow(true);
            const element = scrollRef.current;
            if (element !== null) element.scrollTop = element.scrollHeight;
          }
        }, "\u2193 \u56DE\u5230\u6700\u65B0")
      )
    );
  }
  function TraceRow({ row, state, store, graphWidth, color, open, latest, onOpen }) {
    const trace = row.trace;
    const displayActor = traceActorLabel(state, trace);
    const kindColor = KIND_COLOR[trace.kind] ?? "#94a3b8";
    return h(
      "div",
      {
        className: "v-trace-row",
        role: "listitem",
        "data-open": open ? "true" : "false",
        "data-latest": latest ? "true" : "false",
        style: {
          position: "absolute",
          top: `${row.y}px`,
          left: 0,
          right: 0,
          height: `${row.height}px`,
          paddingLeft: "12px",
          paddingRight: `${graphWidth + 8}px`,
          overflow: "hidden",
          cursor: "pointer"
        },
        onClick: onOpen
      },
      h(
        "div",
        { className: "v-trace-top" },
        h("span", { className: "v-trace-kind", "data-kind": trace.kind, style: { color: kindColor, borderColor: `${kindColor}66` } }, KIND_LABEL[trace.kind] ?? trace.kind),
        h("span", { className: "v-trace-actorline", style: { color } }, displayActor),
        h("span", null, formatTime(trace.ts))
      ),
      h("div", { className: "v-trace-title", title: trace.title }, trace.title),
      h("div", { className: "v-trace-context" }, traceContext(trace, state))
    );
  }
  function traceContext(trace, state) {
    const parts = [];
    if (trace.taskId !== void 0) {
      const task = state.tasks.get(trace.taskId);
      if (task !== void 0) parts.push(`\u5173\u8054\u4EFB\u52A1\u300C${task.title}\u300D`);
    }
    const nodeId = trace.refs.nodeIds?.[0];
    if (nodeId !== void 0) {
      const asset = state.assets.get(nodeId);
      if (asset !== void 0) parts.push(`\u6D89\u53CA\u8D44\u4EA7\uFF1A${asset.label || asset.value}${(trace.refs.nodeIds?.length ?? 0) > 1 ? ` \u7B49 ${trace.refs.nodeIds?.length} \u4E2A` : ""}`);
    }
    const vulnId = trace.refs.vulnIds?.[0];
    if (vulnId !== void 0) {
      const finding = state.findings.get(vulnId);
      if (finding !== void 0) parts.push(`\u6D89\u53CA\u6F0F\u6D1E\uFF1A${finding.title}`);
    }
    if (trace.commandId !== void 0) {
      const command = state.commands?.get(trace.commandId);
      if (command !== void 0) parts.push(`\u6267\u884C\u8BB0\u5F55\uFF1A${command.purpose || command.command}`);
    }
    return parts.length > 0 ? parts.slice(0, 2).join(" \xB7 ") : "\u7CFB\u7EDF\u8BB0\u5F55\uFF0C\u65E0\u989D\u5916\u5173\u8054\u5BF9\u8C61";
  }
  function laneColor(key, index) {
    if (key.startsWith("specialist:agent:")) return LANE_PALETTE[index % LANE_PALETTE.length] ?? "#94a3b8";
    const specialistRole = /^specialist:role:(.+)$/.exec(key)?.[1];
    if (specialistRole !== void 0) return ROLE_COLORS[specialistRole] ?? LANE_PALETTE[index % LANE_PALETTE.length] ?? "#94a3b8";
    const kind = key.split(":")[0] ?? "";
    return ACTOR_COLOR[kind] ?? LANE_PALETTE[index % LANE_PALETTE.length] ?? "#94a3b8";
  }
  function buildLaneLabels(traces, laneKey, state, activeLanes) {
    const order = [];
    const counts = /* @__PURE__ */ new Map();
    for (const trace of traces) {
      const key = laneKey(trace);
      if (!counts.has(key)) order.push(key);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    for (const key of activeLanes) {
      if (!counts.has(key)) {
        order.push(key);
        counts.set(key, 0);
      }
    }
    const rank = (key) => {
      const kind = key.split(":")[0] ?? "";
      const index = ACTOR_ORDER.indexOf(kind);
      return index === -1 ? 99 : index;
    };
    order.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
    return order.map((key, index) => {
      const agentId = key.startsWith("specialist:agent:") ? key.slice("specialist:agent:".length) : null;
      const agent = agentId === null ? void 0 : state.agents.get(agentId);
      return {
        key,
        name: laneDisplayName(key, state),
        detail: agent === void 0 ? laneDisplayName(key, state) : specialistActionDetail(state, agent),
        color: laneColor(key, index),
        count: counts.get(key) ?? 0
      };
    });
  }
  function buildLayout(traces, expanded, hidden, activeLanes, laneKey, terminalTaskIds, state) {
    const laneLabels = buildLaneLabels(traces, laneKey, state, activeLanes);
    const laneKeys = laneLabels.map((lane) => lane.key);
    const laneIndex = new Map(laneKeys.map((key, index) => [key, index]));
    const laneColor2 = new Map(laneLabels.map((lane) => [lane.key, lane.color]));
    const lanes = Math.max(1, laneKeys.length);
    const graphWidth = Math.min(124, Math.max(46, 18 + lanes * 14));
    const laneX = (lane) => graphWidth - 14 - lane * 13;
    const rows = [];
    const hiddenLaneSet = new Set(laneKeys.filter((key) => hidden[key] === true));
    const visibleTraces = traces.filter((trace) => !hiddenLaneSet.has(laneKey(trace)));
    const bursts = [];
    let cursor = PAD_TOP;
    let burstStart = 0;
    let burstActors = /* @__PURE__ */ new Set();
    let burstTop = 0;
    const flushBurst = (end) => {
      if (burstActors.size >= 2 && end > burstStart) {
        bursts.push({ top: burstTop, height: Math.max(24, end - burstTop), actors: burstActors.size });
      }
    };
    for (let index = 0; index < visibleTraces.length; index++) {
      const trace = visibleTraces[index];
      if (trace === void 0) continue;
      const open = expanded[trace.id] === true;
      const height = open ? ROW_OPEN_H : ROW_H;
      const previous = visibleTraces[index - 1];
      if (previous !== void 0 && trace.ts - previous.ts > 5e3) {
        flushBurst(cursor);
        burstStart = cursor;
        burstTop = cursor;
        burstActors = /* @__PURE__ */ new Set();
      }
      if (burstActors.size === 0) burstTop = cursor;
      burstActors.add(trace.actor.kind);
      rows.push({
        trace,
        lane: laneIndex.get(laneKey(trace)) ?? 0,
        y: cursor,
        height,
        open,
        burst: null,
        live: false
      });
      cursor += height;
    }
    flushBurst(cursor);
    const lastLive = /* @__PURE__ */ new Map();
    for (const row of rows) lastLive.set(laneKey(row.trace), row);
    for (const [key, row] of lastLive) if (activeLanes.has(key)) row.live = true;
    const links = [];
    const lastRowForTask = /* @__PURE__ */ new Map();
    for (let index = 0; index < rows.length; index++) {
      const row = rows[index];
      if (row === void 0) continue;
      for (const taskId of [row.trace.taskId, ...row.trace.refs.taskIds ?? []]) {
        if (typeof taskId === "string" && taskId.length > 0) lastRowForTask.set(taskId, index);
      }
    }
    const previousByLane = /* @__PURE__ */ new Map();
    const taskOrigin = /* @__PURE__ */ new Map();
    for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
      const row = rows[rowIndex];
      if (row === void 0) continue;
      const center = row.y + (row.open ? 28 : ROW_H / 2);
      const prev = previousByLane.get(row.lane);
      if (prev !== void 0) {
        links.push({
          kind: "lane",
          x1: laneX(row.lane),
          y1: prev.y,
          x2: laneX(row.lane),
          y2: center,
          color: laneColor2.get(laneKey(row.trace)) ?? "#94a3b8"
        });
      }
      previousByLane.set(row.lane, { y: center });
      const taskIds = [row.trace.taskId, ...row.trace.refs.taskIds ?? []].filter((id) => typeof id === "string" && id.length > 0);
      for (const taskId of taskIds) {
        const origin = taskOrigin.get(taskId);
        const ended = terminalTaskIds.has(taskId) && lastRowForTask.get(taskId) === rowIndex;
        if (origin !== void 0 && origin.lane !== row.lane && !ended) {
          links.push({
            kind: "cross",
            x1: laneX(origin.lane),
            y1: origin.y,
            x2: laneX(row.lane),
            y2: center,
            color: "#fbbf24"
          });
        }
        taskOrigin.set(taskId, { lane: row.lane, y: center });
      }
    }
    return { rows, links, bursts, laneX, graphWidth, totalHeight: cursor + PAD_TOP };
  }

  // src/client/graph/force-layout.ts
  var CHARGE = 7200;
  var LINK_DISTANCE = 200;
  var LINK_STRENGTH = 0.045;
  var CENTER_GRAVITY = 11e-4;
  var DAMPING = 0.82;
  var MAX_SPEED = 26;
  var CELL = 96;
  var MIN_SEPARATION = 102;
  function hash(value) {
    let result = 2166136261;
    for (let index = 0; index < value.length; index++) {
      result = Math.imul(result ^ value.charCodeAt(index), 16777619) >>> 0;
    }
    return result;
  }
  var ForceLayout = class {
    nodes = /* @__PURE__ */ new Map();
    edges = [];
    edgeKey = /* @__PURE__ */ new Set();
    alpha = 0;
    setGraph(input) {
      let changed = false;
      const keep = /* @__PURE__ */ new Set();
      for (const spec of input.nodes) {
        keep.add(spec.id);
        const existing = this.nodes.get(spec.id);
        if (existing === void 0) {
          const seed = hash(spec.id);
          const angle = seed % 3600 / 3600 * Math.PI * 2;
          const radius = 60 + seed % 900 / 4;
          const cached = input.existing?.get(spec.id);
          this.nodes.set(spec.id, {
            id: spec.id,
            x: cached?.x ?? Math.cos(angle) * radius,
            y: cached?.y ?? Math.sin(angle) * radius,
            vx: 0,
            vy: 0,
            radius: spec.radius,
            degree: 0,
            pinned: false
          });
          changed = true;
        } else if (existing.radius !== spec.radius) {
          existing.radius = spec.radius;
        }
      }
      for (const id of [...this.nodes.keys()]) {
        if (!keep.has(id)) {
          this.nodes.delete(id);
          changed = true;
        }
      }
      const nextEdges = [];
      const nextKeys = /* @__PURE__ */ new Set();
      const degree = /* @__PURE__ */ new Map();
      for (const [source, target] of input.edges) {
        if (!keep.has(source) || !keep.has(target) || source === target) continue;
        const key = source < target ? `${source}|${target}` : `${target}|${source}`;
        if (nextKeys.has(key)) continue;
        nextKeys.add(key);
        nextEdges.push({ source, target });
        degree.set(source, (degree.get(source) ?? 0) + 1);
        degree.set(target, (degree.get(target) ?? 0) + 1);
      }
      if (nextEdges.length !== this.edges.length || [...nextKeys].some((key) => !this.edgeKey.has(key))) changed = true;
      this.edges = nextEdges;
      this.edgeKey = nextKeys;
      for (const node of this.nodes.values()) node.degree = degree.get(node.id) ?? 0;
      if (changed) this.alpha = 1;
      return changed;
    }
    /** Adopt persisted positions without energy so restored views do not replay the layout. */
    adoptPositions(positions) {
      for (const [id, point] of positions) {
        const node = this.nodes.get(id);
        if (node === void 0) continue;
        node.x = point.x;
        node.y = point.y;
        node.vx = 0;
        node.vy = 0;
      }
      this.alpha = 0;
    }
    /** Run up to `iterations` synchronous warm-up steps (bounded by alpha). */
    warmup(iterations) {
      for (let index = 0; index < iterations && this.alpha > 0.02; index++) this.step();
      this.alpha = Math.max(this.alpha, 0.02);
    }
    step() {
      if (this.nodes.size === 0) {
        this.alpha = 0;
        return;
      }
      this.alpha *= 0.972;
      if (this.alpha < 0.018) this.alpha = 0;
      const strength = Math.max(0.06, this.alpha);
      this.applyRepulsion(strength);
      this.applySprings(strength);
      this.applyGravity(strength);
      for (const node of this.nodes.values()) {
        if (node.pinned) {
          node.vx = 0;
          node.vy = 0;
          continue;
        }
        node.vx *= DAMPING;
        node.vy *= DAMPING;
        const speed = Math.hypot(node.vx, node.vy);
        if (speed > MAX_SPEED) {
          node.vx = node.vx / speed * MAX_SPEED;
          node.vy = node.vy / speed * MAX_SPEED;
        }
        node.x += node.vx;
        node.y += node.vy;
        if (!Number.isFinite(node.x)) node.x = 0;
        if (!Number.isFinite(node.y)) node.y = 0;
      }
    }
    /** Deterministic final pass: push overlapping nodes apart without changing topology. */
    relaxOverlaps() {
      const nodes = [...this.nodes.values()].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
      for (let pass = 0; pass < 4; pass++) {
        let moved = false;
        for (let i = 0; i < nodes.length; i++) {
          const a = nodes[i];
          if (a === void 0) continue;
          for (let j = i + 1; j < nodes.length; j++) {
            const b = nodes[j];
            if (b === void 0 || a.pinned && b.pinned) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const min = a.radius + b.radius + MIN_SEPARATION;
            const distance = Math.hypot(dx, dy);
            if (distance >= min) continue;
            const ux = distance < 1e-3 ? 1 : dx / distance;
            const uy = distance < 1e-3 ? 0 : dy / distance;
            const push = (min - distance) / 2 + 0.5;
            if (!a.pinned) {
              a.x -= ux * push;
              a.y -= uy * push;
            }
            if (!b.pinned) {
              b.x += ux * push;
              b.y += uy * push;
            }
            moved = true;
          }
        }
        if (!moved) break;
      }
    }
    applyRepulsion(strength) {
      const grid = /* @__PURE__ */ new Map();
      const keyOf = (x, y) => `${Math.floor(x / CELL)}:${Math.floor(y / CELL)}`;
      for (const node of this.nodes.values()) {
        const key = keyOf(node.x, node.y);
        const bucket = grid.get(key);
        if (bucket === void 0) grid.set(key, [node]);
        else bucket.push(node);
      }
      for (const node of this.nodes.values()) {
        const cx = Math.floor(node.x / CELL);
        const cy = Math.floor(node.y / CELL);
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const bucket = grid.get(`${cx + dx}:${cy + dy}`);
            if (bucket === void 0) continue;
            for (const other of bucket) {
              if (other.id === node.id) continue;
              if (other.id < node.id) continue;
              const deltaX = other.x - node.x;
              const deltaY = other.y - node.y;
              let distanceSq = deltaX * deltaX + deltaY * deltaY;
              if (distanceSq < 1) {
                const jitter = (hash(node.id + other.id) % 100 / 100 - 0.5) * 2;
                other.x += jitter;
                continue;
              }
              const distance = Math.sqrt(distanceSq);
              const minDistance = node.radius + other.radius + MIN_SEPARATION;
              const charge = CHARGE * strength;
              let force = charge / Math.max(distanceSq, 64);
              if (distance < minDistance) force += (minDistance - distance) * 0.9;
              const fx = deltaX / distance * force;
              const fy = deltaY / distance * force;
              node.vx -= fx;
              node.vy -= fy;
              other.vx += fx;
              other.vy += fy;
            }
          }
        }
      }
    }
    applySprings(strength) {
      for (const edge of this.edges) {
        const source = this.nodes.get(edge.source);
        const target = this.nodes.get(edge.target);
        if (source === void 0 || target === void 0) continue;
        const dx = target.x - source.x;
        const dy = target.y - source.y;
        const distance = Math.max(1, Math.hypot(dx, dy));
        const desired = LINK_DISTANCE + source.radius + target.radius;
        const force = (distance - desired) * LINK_STRENGTH * strength;
        const fx = dx / distance * force;
        const fy = dy / distance * force;
        source.vx += fx;
        source.vy += fy;
        target.vx -= fx;
        target.vy -= fy;
      }
    }
    applyGravity(strength) {
      for (const node of this.nodes.values()) {
        node.vx -= node.x * CENTER_GRAVITY * strength * 60;
        node.vy -= node.y * CENTER_GRAVITY * strength * 60;
      }
    }
    pin(id, point) {
      const node = this.nodes.get(id);
      if (node === void 0) return;
      node.pinned = true;
      node.x = point.x;
      node.y = point.y;
      node.vx = 0;
      node.vy = 0;
    }
    movePinned(id, point) {
      const node = this.nodes.get(id);
      if (node === void 0) return;
      node.x = point.x;
      node.y = point.y;
      node.vx = 0;
      node.vy = 0;
    }
    unpin(id) {
      const node = this.nodes.get(id);
      if (node !== void 0) node.pinned = false;
    }
    reheat() {
      this.alpha = 1;
    }
    settled() {
      return this.alpha <= 0.018;
    }
    get(id) {
      return this.nodes.get(id);
    }
    positions() {
      const output = /* @__PURE__ */ new Map();
      for (const node of this.nodes.values()) output.set(node.id, { x: node.x, y: node.y });
      return output;
    }
    radiusOf(id) {
      return this.nodes.get(id)?.radius ?? 12;
    }
    degreeOf(id) {
      return this.nodes.get(id)?.degree ?? 0;
    }
  };

  // src/client/graph/layout.ts
  var EXPLORATION_COLUMN_WIDTH = 810;
  var EXPLORATION_HALF_GAP = EXPLORATION_COLUMN_WIDTH / 2;
  var EXPLORATION_ROW_HEIGHT = 150;
  var CANDIDATE_ROW_HEIGHT = 112;
  var COLUMN_ORIGIN = -320;
  var TASK_ROW_GAP = 160;
  function taskGroupId(nodeId) {
    return nodeId.startsWith("n_task_") ? nodeId.slice("n_task_".length) : nodeId;
  }
  function sortNodeIds(ids, nodeById) {
    return [...ids].sort((a, b) => {
      const left = nodeById.get(a);
      const right = nodeById.get(b);
      return (left?.createdAt ?? 0) - (right?.createdAt ?? 0) || a.localeCompare(b);
    });
  }
  function buildForest(members, memberDepth, edges, nodeById) {
    const set = new Set(members);
    const parent = /* @__PURE__ */ new Map();
    for (const member of members) {
      const depth = memberDepth.get(member) ?? 0;
      if (depth <= 0) continue;
      const incoming = edges.filter((edge) => (edge.kind === "known" || edge.kind === "action") && edge.action !== "produce" && edge.to === member && set.has(edge.from) && (memberDepth.get(edge.from) ?? 0) < depth).sort((a, b) => (memberDepth.get(b.from) ?? 0) - (memberDepth.get(a.from) ?? 0) || a.from.localeCompare(b.from) || a.id.localeCompare(b.id));
      const chosen = incoming[0];
      if (chosen !== void 0) parent.set(member, chosen.from);
    }
    const children = /* @__PURE__ */ new Map();
    for (const member of members) children.set(member, []);
    for (const [child, owner] of parent) {
      const list = children.get(owner) ?? [];
      list.push(child);
      children.set(owner, list);
    }
    for (const [owner, list] of children) children.set(owner, sortNodeIds(list, nodeById));
    const roots = sortNodeIds(members.filter((member) => !parent.has(member)), nodeById);
    return { roots, children };
  }
  function layoutSiblingItems(items) {
    const positions = /* @__PURE__ */ new Map();
    let width = 0;
    let height = 0;
    let previous = null;
    for (const item of items) {
      let x = 0;
      let y = 0;
      if (previous !== null) {
        if (previous.item.subtree.hasChildren) {
          x = previous.x + previous.item.subtree.width;
          y = previous.y;
        } else {
          x = previous.x;
          y = previous.y + previous.item.subtree.height;
        }
      }
      for (const [id, point] of item.subtree.positions) positions.set(id, { x: x + point.x, y: y + point.y });
      width = Math.max(width, x + item.subtree.width);
      height = Math.max(height, y + item.subtree.height);
      previous = { x, y, item };
    }
    return { positions, width, height };
  }
  function layoutForest(roots, children) {
    const layoutNode = (id) => {
      const childIds = children.get(id) ?? [];
      if (childIds.length === 0) {
        return { positions: /* @__PURE__ */ new Map([[id, { x: 0, y: 0 }]]), width: 1, height: 1, hasChildren: false };
      }
      const childItems = childIds.map((childId) => ({ subtree: layoutNode(childId) }));
      const siblings = layoutSiblingItems(childItems);
      const positions = /* @__PURE__ */ new Map([[id, { x: 0, y: 0 }]]);
      for (const [childId, point] of siblings.positions) positions.set(childId, { x: 1 + point.x, y: point.y });
      return {
        positions,
        width: 1 + siblings.width,
        height: Math.max(1, siblings.height),
        hasChildren: true
      };
    };
    const rootItems = roots.map((rootId) => ({ subtree: layoutNode(rootId) }));
    return layoutSiblingItems(rootItems);
  }
  function isCandidateActionEdge(edge, nodeById) {
    if (edge.status !== "candidate" && edge.status !== "active" && edge.status !== "dead" && edge.status !== "blocked") return false;
    if (edge.action === "produce" || edge.action.startsWith("task:")) return false;
    if (edge.note === "plan task") return false;
    return nodeById.get(edge.to)?.kind !== "task";
  }
  function explorationLayout(exploration, existing) {
    const positions = /* @__PURE__ */ new Map();
    const candidatePositions = /* @__PURE__ */ new Map();
    const depths = /* @__PURE__ */ new Map();
    const nodeById = new Map(exploration.nodes.map((node) => [node.id, node]));
    const root = exploration.nodes.find((node) => node.kind === "root");
    const taskNodes = exploration.nodes.filter((node) => node.kind === "task");
    const taskNodeIds = new Set(taskNodes.map((node) => node.id));
    const taskDepth = /* @__PURE__ */ new Map();
    for (const task of taskNodes) taskDepth.set(task.id, 1);
    const taskEdges = exploration.edges.filter((edge) => (edge.kind === "known" || edge.kind === "action") && edge.action !== "produce" && taskNodeIds.has(edge.to) && (taskNodeIds.has(edge.from) || edge.from === root?.id));
    for (let pass = 0; pass < taskNodes.length + 2; pass++) {
      let changed = false;
      for (const edge of taskEdges) {
        const fromDepth = edge.from === root?.id ? 0 : taskDepth.get(edge.from);
        if (fromDepth === void 0) continue;
        const next = fromDepth + 1;
        if (next > (taskDepth.get(edge.to) ?? 0)) {
          taskDepth.set(edge.to, next);
          changed = true;
        }
      }
      if (!changed) break;
    }
    const groupOf = /* @__PURE__ */ new Map();
    for (const node of exploration.nodes) {
      if (node.kind === "task" || node.kind === "root") continue;
      if (node.producedByTaskId === void 0) continue;
      if (!taskNodeIds.has(`n_task_${node.producedByTaskId}`)) continue;
      groupOf.set(node.id, node.producedByTaskId);
    }
    for (const edge of exploration.edges) {
      if (edge.kind !== "known" || edge.action !== "produce") continue;
      if (!taskNodeIds.has(edge.from)) continue;
      const target = nodeById.get(edge.to);
      if (target === void 0 || target.kind === "task" || target.kind === "root") continue;
      groupOf.set(edge.to, taskGroupId(edge.from));
    }
    let expanded = true;
    while (expanded) {
      expanded = false;
      for (const edge of exploration.edges) {
        if (edge.kind !== "known" && edge.kind !== "action" || edge.action === "produce") continue;
        const from = nodeById.get(edge.from);
        const to = nodeById.get(edge.to);
        if (from === void 0 || to === void 0 || from.kind === "task" || to.kind === "task") continue;
        if (from.kind === "root" || to.kind === "root") continue;
        const fromGroup = groupOf.get(edge.from);
        const toGroup = groupOf.get(edge.to);
        if (fromGroup !== void 0 && toGroup === void 0) {
          groupOf.set(edge.to, fromGroup);
          expanded = true;
        } else if (toGroup !== void 0 && fromGroup === void 0) {
          groupOf.set(edge.from, toGroup);
          expanded = true;
        }
      }
    }
    const groupMembers = /* @__PURE__ */ new Map();
    for (const node of exploration.nodes) {
      const group = groupOf.get(node.id);
      if (group === void 0) continue;
      groupMembers.set(group, [...groupMembers.get(group) ?? [], node.id]);
    }
    const groupDepths = /* @__PURE__ */ new Map();
    for (const [group, members] of groupMembers) {
      const set = new Set(members);
      const incoming = /* @__PURE__ */ new Set();
      for (const edge of exploration.edges) {
        if (edge.kind !== "known" && edge.kind !== "action") continue;
        if (edge.action === "produce") continue;
        if (!set.has(edge.from) || !set.has(edge.to)) continue;
        incoming.add(edge.to);
      }
      const memberDepth = /* @__PURE__ */ new Map();
      for (const member of members) memberDepth.set(member, incoming.has(member) ? 1 : 0);
      for (let pass = 0; pass < members.length + 2; pass++) {
        let changed = false;
        for (const edge of exploration.edges) {
          if (edge.kind !== "known" && edge.kind !== "action") continue;
          if (edge.action === "produce") continue;
          if (!set.has(edge.from) || !set.has(edge.to)) continue;
          const next = (memberDepth.get(edge.from) ?? 0) + 1;
          if (next > (memberDepth.get(edge.to) ?? 0)) {
            memberDepth.set(edge.to, next);
            changed = true;
          }
        }
        if (!changed) break;
      }
      groupDepths.set(group, memberDepth);
    }
    const candidateTotals = /* @__PURE__ */ new Map();
    for (const edge of exploration.edges) {
      if (!isCandidateActionEdge(edge, nodeById)) continue;
      candidateTotals.set(edge.from, (candidateTotals.get(edge.from) ?? 0) + 1);
    }
    const groups = taskNodes.map((task) => {
      const taskId = taskGroupId(task.id);
      const members = groupMembers.get(taskId) ?? [];
      const memberDepth = groupDepths.get(taskId) ?? /* @__PURE__ */ new Map();
      const forest = buildForest(members, memberDepth, exploration.edges, nodeById);
      const layout = layoutForest(forest.roots, forest.children);
      let width = 1;
      let height = EXPLORATION_ROW_HEIGHT;
      for (const [id, point] of layout.positions) {
        width = Math.max(width, point.x + 1 + ((candidateTotals.get(id) ?? 0) > 0 ? 1 : 0));
        height = Math.max(height, point.y * EXPLORATION_ROW_HEIGHT + EXPLORATION_ROW_HEIGHT);
        const count = candidateTotals.get(id) ?? 0;
        if (count > 0) height = Math.max(height, point.y * EXPLORATION_ROW_HEIGHT + (count - 1) * CANDIDATE_ROW_HEIGHT + 92);
      }
      const taskCandidates = candidateTotals.get(task.id) ?? 0;
      if (taskCandidates > 0) {
        width = Math.max(width, 2);
        height = Math.max(height, (taskCandidates - 1) * CANDIDATE_ROW_HEIGHT + 92);
      }
      return {
        taskId,
        taskNodeId: task.id,
        taskDepth: taskDepth.get(task.id) ?? 1,
        layout,
        width,
        height
      };
    }).sort((a, b) => a.taskDepth - b.taskDepth || a.taskId.localeCompare(b.taskId));
    if (root !== void 0) {
      positions.set(root.id, { x: COLUMN_ORIGIN, y: 0 });
      depths.set(root.id, 0);
    }
    const taskXStart = COLUMN_ORIGIN + EXPLORATION_COLUMN_WIDTH;
    let offsetY = 0;
    let rowX = taskXStart;
    const rowY = 0;
    let rowHeight = 0;
    for (const group of groups) {
      positions.set(group.taskNodeId, { x: rowX, y: rowY });
      for (const [id, point] of group.layout.positions) {
        positions.set(id, {
          x: rowX + EXPLORATION_HALF_GAP + point.x * EXPLORATION_COLUMN_WIDTH,
          y: rowY + point.y * EXPLORATION_ROW_HEIGHT
        });
      }
      rowX += group.width * EXPLORATION_COLUMN_WIDTH;
      rowHeight = Math.max(rowHeight, group.height);
    }
    if (groups.length > 0) offsetY += rowHeight + TASK_ROW_GAP;
    const unassigned = exploration.nodes.filter((node) => node.kind !== "task" && node.kind !== "root" && !groupOf.has(node.id));
    const unassignedIds = new Set(unassigned.map((node) => node.id));
    const neighbors = /* @__PURE__ */ new Map();
    for (const edge of exploration.edges) {
      if (edge.kind !== "known" && edge.kind !== "action" || edge.action === "produce") continue;
      if (!unassignedIds.has(edge.from) || !unassignedIds.has(edge.to)) continue;
      neighbors.set(edge.from, [...neighbors.get(edge.from) ?? [], edge.to]);
      neighbors.set(edge.to, [...neighbors.get(edge.to) ?? [], edge.from]);
    }
    const visited = /* @__PURE__ */ new Set();
    const components = [];
    for (const node of unassigned) {
      if (visited.has(node.id)) continue;
      const component = [];
      const queue = [node.id];
      visited.add(node.id);
      while (queue.length > 0) {
        const id = queue.shift();
        if (id === void 0) continue;
        component.push(id);
        for (const next of neighbors.get(id) ?? []) {
          if (visited.has(next)) continue;
          visited.add(next);
          queue.push(next);
        }
      }
      components.push(component.sort());
    }
    components.sort((a, b) => (a[0] ?? "").localeCompare(b[0] ?? ""));
    for (const component of components) {
      const set = new Set(component);
      const incoming = /* @__PURE__ */ new Set();
      for (const edge of exploration.edges) {
        if (edge.kind !== "known" && edge.kind !== "action") continue;
        if (edge.action === "produce") continue;
        if (set.has(edge.from) && set.has(edge.to)) incoming.add(edge.to);
      }
      const memberDepth = /* @__PURE__ */ new Map();
      for (const member of component) memberDepth.set(member, incoming.has(member) ? 1 : 0);
      for (let pass = 0; pass < component.length + 2; pass++) {
        let changed = false;
        for (const edge of exploration.edges) {
          if (edge.kind !== "known" && edge.kind !== "action") continue;
          if (edge.action === "produce") continue;
          if (!set.has(edge.from) || !set.has(edge.to)) continue;
          const next = (memberDepth.get(edge.from) ?? 0) + 1;
          if (next > (memberDepth.get(edge.to) ?? 0)) {
            memberDepth.set(edge.to, next);
            changed = true;
          }
        }
        if (!changed) break;
      }
      const forest = buildForest(component, memberDepth, exploration.edges, nodeById);
      const layout = layoutForest(forest.roots, forest.children);
      let height = EXPLORATION_ROW_HEIGHT;
      for (const [id, point] of layout.positions) {
        height = Math.max(height, point.y * EXPLORATION_ROW_HEIGHT + EXPLORATION_ROW_HEIGHT);
        const count = candidateTotals.get(id) ?? 0;
        if (count > 0) height = Math.max(height, point.y * EXPLORATION_ROW_HEIGHT + (count - 1) * CANDIDATE_ROW_HEIGHT + 92);
      }
      for (const [id, point] of layout.positions) {
        positions.set(id, {
          x: COLUMN_ORIGIN + point.x * EXPLORATION_COLUMN_WIDTH,
          y: offsetY + point.y * EXPLORATION_ROW_HEIGHT
        });
      }
      offsetY += height + TASK_ROW_GAP;
    }
    const candidateRows = /* @__PURE__ */ new Map();
    for (const edge of exploration.edges) {
      if (!isCandidateActionEdge(edge, nodeById)) continue;
      const parent = positions.get(edge.from);
      if (parent === void 0) continue;
      const row = candidateRows.get(edge.from) ?? 0;
      candidateRows.set(edge.from, row + 1);
      const key = `${edge.from}|${edge.action}`;
      candidatePositions.set(key, {
        x: parent.x + EXPLORATION_HALF_GAP,
        y: parent.y + row * CANDIDATE_ROW_HEIGHT
      });
    }
    for (const [id, point] of positions) depths.set(id, (point.x - COLUMN_ORIGIN) / EXPLORATION_COLUMN_WIDTH);
    for (const edge of exploration.edges) {
      if (!isCandidateActionEdge(edge, nodeById)) continue;
      const parent = positions.get(edge.from);
      const point = candidatePositions.get(`${edge.from}|${edge.action}`);
      if (parent === void 0 || point === void 0) continue;
      depths.set(edge.id, (point.x - COLUMN_ORIGIN) / EXPLORATION_COLUMN_WIDTH);
    }
    return { positions, candidatePositions, depths };
  }

  // src/client/graph/canvas-renderer.ts
  var NEON = {
    cyan: GRAPH_PALETTE.edgeActive,
    blue: GRAPH_PALETTE.edgeDefault,
    violet: "#b38cff",
    magenta: "#ff63d8",
    amber: GRAPH_PALETTE.edgeCandidate,
    green: GRAPH_PALETTE.edgeKnown,
    red: GRAPH_PALETTE.edgeDead,
    slate: GRAPH_PALETTE.edgeBlocked,
    white: GRAPH_PALETTE.nodeText
  };
  var KIND_COLORS = ASSET_KIND_COLOR;
  var STATUS_COLORS = EXPLORATION_STATUS_COLOR;
  var GraphCanvas = class {
    canvas;
    callbacks;
    data = {
      mode: "assets",
      assets: [],
      edges: [],
      exploration: null,
      assetKind: "all",
      explorationStatus: "all",
      search: "",
      selectedId: null,
      highlightKind: null,
      foldedIds: [],
      vulnAssetIds: [],
      vulnCounts: {},
      findingCount: 0,
      unboundFindingCount: 0,
      maxInlineCandidates: 3
    };
    force = new ForceLayout();
    assetNodes = [];
    assetEdgeList = [];
    assetEdgeById = /* @__PURE__ */ new Map();
    assetIncoming = /* @__PURE__ */ new Map();
    assetOutgoing = /* @__PURE__ */ new Map();
    explorationNodes = [];
    explorationEdges = [];
    explorationPositions = /* @__PURE__ */ new Map();
    candidatePositions = /* @__PURE__ */ new Map();
    explorationDepths = /* @__PURE__ */ new Map();
    minimapHit = null;
    minimapDrag = null;
    ignoreClick = false;
    minimapEnabled = true;
    animationMode = "full";
    lastDrawAt = 0;
    restoredAssetPositions = /* @__PURE__ */ new Map();
    explorationPinned = /* @__PURE__ */ new Map();
    translateX = 0;
    translateY = 0;
    scale = 1;
    dpr = 1;
    width = 0;
    height = 0;
    dragging = null;
    panning = null;
    panningMoved = false;
    pointerDown = null;
    hoverId = null;
    labels = true;
    edgeFlowDots = true;
    disposed = false;
    frame = null;
    lastStatsAt = 0;
    theme = {
      text: "#d7e6f2",
      muted: "#8ba3b8",
      surface: "#0c1722",
      line: "#1e3346",
      grid: "rgba(34,211,238,0.06)"
    };
    onWheel;
    onPointerDown;
    onPointerMove;
    onPointerUp;
    onPointerLeave;
    onContext;
    onDoubleClick;
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.callbacks = callbacks;
      this.onWheel = (event) => {
        event.preventDefault();
        const rect = canvas.getBoundingClientRect();
        this.zoomAt(event.deltaY < 0 ? 1.14 : 1 / 1.14, event.clientX - rect.left, event.clientY - rect.top);
      };
      this.onPointerDown = (event) => this.handlePointerDown(event);
      this.onPointerMove = (event) => this.handlePointerMove(event);
      this.onPointerUp = (event) => this.handlePointerUp(event);
      this.onPointerLeave = () => {
        if (this.hoverId !== null) {
          this.hoverId = null;
          this.schedule();
        }
      };
      this.onContext = (event) => this.handleContext(event);
      this.onDoubleClick = (event) => this.handleDoubleClick(event);
      canvas.addEventListener("wheel", this.onWheel, { passive: false });
      canvas.addEventListener("pointerdown", this.onPointerDown);
      canvas.addEventListener("pointermove", this.onPointerMove);
      canvas.addEventListener("pointerup", this.onPointerUp);
      canvas.addEventListener("pointercancel", this.onPointerUp);
      canvas.addEventListener("pointerleave", this.onPointerLeave);
      canvas.addEventListener("contextmenu", this.onContext);
      canvas.addEventListener("dblclick", this.onDoubleClick);
      this.refreshTheme();
    }
    refreshTheme() {
      this.theme = {
        text: "#dff3ff",
        muted: "#7f9bb5",
        surface: "#071320",
        line: "rgba(56,189,248,0.16)",
        grid: "rgba(56,189,248,0.045)"
      };
    }
    setData(data) {
      this.data = data;
      if (data.mode === "assets") this.rebuildAssetGraph();
      else this.rebuildExplorationGraph();
      this.schedule();
    }
    rebuildAssetGraph() {
      const search = this.data.search.trim().toLowerCase();
      const visible = this.data.assets.filter((asset) => this.data.assetKind === "all" || asset.kind === this.data.assetKind);
      const visibleIds = new Set(visible.map((asset) => asset.id));
      const edges = this.data.edges.filter((edge) => visibleIds.has(edge.from) && visibleIds.has(edge.to));
      const degree = /* @__PURE__ */ new Map();
      for (const edge of edges) {
        degree.set(edge.from, (degree.get(edge.from) ?? 0) + 1);
        degree.set(edge.to, (degree.get(edge.to) ?? 0) + 1);
      }
      const radiusOf = (kind, count) => {
        const base = {
          root: 10,
          domain: 8,
          ip: 7,
          cidr: 7,
          service: 6,
          url: 5.5,
          endpoint: 5.5,
          tech: 5,
          cert: 5,
          finding: 7,
          asset: 5.5
        };
        return (base[kind] ?? 6) + Math.min(2, count * 0.2);
      };
      const nodes = visible.filter((asset) => search.length === 0 || `${asset.value}
${asset.label}`.toLowerCase().includes(search)).map((asset) => {
        const count = degree.get(asset.id) ?? 0;
        return { id: asset.id, radius: radiusOf(asset.kind, count) };
      });
      const nodeIds = new Set(nodes.map((node) => node.id));
      const edgePairs = edges.filter((edge) => nodeIds.has(edge.from) && nodeIds.has(edge.to)).map((edge) => [edge.from, edge.to]);
      const existing = /* @__PURE__ */ new Map();
      for (const node of this.assetNodes) existing.set(node.id, { x: node.x, y: node.y });
      for (const [id, point] of this.restoredAssetPositions) existing.set(id, point);
      const changed = this.force.setGraph({ nodes, edges: edgePairs, existing });
      if (changed) {
        this.force.warmup(nodes.length > 800 ? 24 : nodes.length > 300 ? 45 : 70);
        this.force.relaxOverlaps();
      }
      this.assetNodes = [];
      for (const asset of visible) {
        if (!nodeIds.has(asset.id)) continue;
        const point = this.force.get(asset.id);
        if (point === void 0) continue;
        this.assetNodes.push({
          id: asset.id,
          label: asset.label.length > 0 ? asset.label : asset.value,
          sublabel: assetKindLabel(asset.kind),
          kind: asset.kind,
          color: KIND_COLORS[asset.kind] ?? NEON.slate,
          x: point.x,
          y: point.y,
          radius: point.radius,
          degree: point.degree
        });
      }
      this.assetEdgeList = edges.filter((edge) => nodeIds.has(edge.from) && nodeIds.has(edge.to)).map((edge) => ({ from: edge.from, to: edge.to, id: edge.id }));
      this.assetEdgeById = new Map(this.assetEdgeList.map((edge) => [edge.id, edge]));
      this.assetIncoming = /* @__PURE__ */ new Map();
      this.assetOutgoing = /* @__PURE__ */ new Map();
      for (const edge of this.assetEdgeList) {
        const incoming = this.assetIncoming.get(edge.to) ?? [];
        incoming.push(edge.id);
        this.assetIncoming.set(edge.to, incoming);
        const outgoing = this.assetOutgoing.get(edge.from) ?? [];
        outgoing.push(edge.id);
        this.assetOutgoing.set(edge.from, outgoing);
      }
      this.emitStats();
    }
    rebuildExplorationGraph() {
      const exploration = this.data.exploration;
      if (exploration === null) {
        this.explorationNodes = [];
        this.explorationEdges = [];
        this.emitStats();
        return;
      }
      const layout = explorationLayout(exploration, this.explorationPositions);
      this.explorationPositions = layout.positions;
      this.candidatePositions = layout.candidatePositions;
      this.explorationDepths = layout.depths;
      const search = this.data.search.trim().toLowerCase();
      const bestPath = new Set(exploration.bestPath);
      this.explorationNodes = exploration.nodes.map((node) => {
        const point = this.explorationPinned.get(node.id) ?? this.explorationPositions.get(node.id) ?? { x: 0, y: 0 };
        return {
          id: node.id,
          kind: node.kind,
          label: node.label.length > 0 ? node.label : node.value,
          sublabel: `${assetKindLabel(node.kind)} \xB7 ${explorationStatusLabel(node.status)}`,
          color: (node.status === "dead" ? STATUS_COLORS.dead : node.status === "blocked" ? STATUS_COLORS.blocked : KIND_COLORS[node.kind]) ?? NEON.slate,
          x: point.x,
          y: point.y,
          width: 224,
          height: 84,
          candidate: false,
          status: node.status,
          depth: this.explorationDepths.get(node.id) ?? Math.max(0, Math.round((point.x + 320) / EXPLORATION_COLUMN_WIDTH)),
          utility: 0,
          risk: 0,
          cost: 0,
          confidence: 1,
          infoGain: 1
        };
      });
      const viewById = new Map(this.explorationNodes.map((node) => [node.id, node]));
      const candidates = [];
      const visibleCandidateCounts = /* @__PURE__ */ new Map();
      for (const edge of exploration.edges) {
        if (edge.status !== "candidate" && edge.status !== "active" && edge.status !== "dead" && edge.status !== "blocked") continue;
        if (this.data.explorationStatus !== "all" && edge.status !== this.data.explorationStatus) continue;
        if (!needsCandidateCard(edge, exploration.nodes)) continue;
        const shown = visibleCandidateCounts.get(edge.from) ?? 0;
        if (shown >= this.data.maxInlineCandidates) continue;
        visibleCandidateCounts.set(edge.from, shown + 1);
        const base = this.candidatePositions.get(`${edge.from}|${edge.action}`);
        const parentLayout = layout.positions.get(edge.from);
        const parentView = viewById.get(edge.from);
        const derived = base === void 0 ? void 0 : parentLayout !== void 0 && parentView !== void 0 ? { x: base.x + (parentView.x - parentLayout.x), y: base.y + (parentView.y - parentLayout.y) } : base;
        const pinned = this.explorationPinned.get(edge.id);
        const point = pinned ?? derived;
        if (point === void 0) continue;
        candidates.push({
          id: edge.id,
          kind: "action",
          label: edge.label,
          sublabel: `${explorationStatusLabel(edge.status)} \xB7 \u98CE\u9669 ${edge.risk}`,
          color: STATUS_COLORS[edge.status] ?? NEON.amber,
          x: point.x,
          y: point.y,
          width: 248,
          height: 92,
          candidate: true,
          status: edge.status,
          depth: this.explorationDepths.get(edge.id) ?? Math.max(0, Math.round((point.x + 320) / EXPLORATION_COLUMN_WIDTH)),
          utility: edge.utility,
          risk: edge.risk,
          cost: edge.cost,
          confidence: edge.confidence,
          infoGain: edge.infoGain
        });
      }
      const all = [...this.explorationNodes, ...candidates];
      this.explorationNodes = search.length === 0 ? all : all.filter((node) => `${node.label}
${node.sublabel}`.toLowerCase().includes(search));
      const visible = new Set(this.explorationNodes.map((node) => node.id));
      this.explorationEdges = exploration.edges.filter((edge) => visible.has(edge.from) && (visible.has(edge.to) || visible.has(edge.id))).map((edge) => ({
        from: edge.from,
        to: edge.id.startsWith("x_") && !exploration.nodes.some((node) => node.id === edge.to) ? edge.id : edge.to,
        id: edge.id,
        status: edge.status,
        label: edge.label,
        best: bestPath.has(edge.id),
        action: edge.action
      }));
      this.emitStats();
    }
    /** Keyboard navigation: cycle visible nodes and report the selection through the same callback as pointer selection. */
    selectRelative(delta) {
      const entries = this.data.mode === "assets" ? this.assetNodes.map((node) => ({ kind: "asset", id: node.id })) : this.explorationNodes.map((node) => ({ kind: node.candidate === true ? "edge" : "asset", id: node.id }));
      if (entries.length === 0) return;
      const current = entries.findIndex((entry) => entry.id === this.data.selectedId);
      const next = entries[(current + delta + entries.length * 2) % entries.length];
      if (next !== void 0) this.callbacks.onSelect(next.kind, next.id);
    }
    /** Keyboard context menu: open the menu at the selected node's screen position. */
    openContextForSelected() {
      if (this.data.selectedId === null) return false;
      const node = this.data.mode === "assets" ? this.assetNodes.find((candidate) => candidate.id === this.data.selectedId) : this.explorationNodes.find((candidate) => candidate.id === this.data.selectedId);
      if (node === void 0) return false;
      const kind = this.data.mode === "assets" ? "asset" : "candidate" in node && node.candidate === true ? "edge" : "asset";
      const screen = this.screenOf({ x: node.x, y: node.y });
      const rect = this.canvas.getBoundingClientRect();
      this.callbacks.onContextMenu(kind, node.id, screen.x + rect.left, screen.y + rect.top);
      return true;
    }
    snapshot() {
      const assetPositions = {};
      for (const node of this.assetNodes) assetPositions[node.id] = { x: node.x, y: node.y };
      const explorationPinned = {};
      for (const [id, point] of this.explorationPinned) explorationPinned[id] = { x: point.x, y: point.y };
      return {
        version: 1,
        mode: this.data.mode,
        translateX: this.translateX,
        translateY: this.translateY,
        scale: this.scale,
        assetPositions,
        explorationPinned
      };
    }
    restore(snapshot) {
      if (snapshot.version !== 1 || snapshot.mode !== this.data.mode) return false;
      this.translateX = snapshot.translateX;
      this.translateY = snapshot.translateY;
      this.scale = Math.min(4.5, Math.max(0.1, snapshot.scale));
      this.restoredAssetPositions = new Map(Object.entries(snapshot.assetPositions));
      this.force.adoptPositions(this.restoredAssetPositions);
      this.explorationPinned.clear();
      for (const [id, point] of Object.entries(snapshot.explorationPinned)) this.explorationPinned.set(id, point);
      this.schedule();
      return true;
    }
    /** Keep the selected asset out from under the top-right inspector. */
    ensureSelectedVisible() {
      if (this.data.selectedId === null) return;
      const node = this.data.mode === "assets" ? this.assetNodes.find((candidate) => candidate.id === this.data.selectedId) : this.explorationNodes.find((candidate) => candidate.id === this.data.selectedId);
      if (node === void 0) return;
      const screen = this.screenOf({ x: node.x, y: node.y });
      const inspectorWidth = Math.min(380, this.width * 0.46);
      const inspectorHeight = Math.min(this.height * 0.55, 380);
      const hidden = screen.x > this.width - inspectorWidth - 20 && screen.y < inspectorHeight + 40;
      const outside = screen.x < 24 || screen.x > this.width - 24 || screen.y < 24 || screen.y > this.height - 24;
      if (!hidden && !outside) return;
      const targetX = this.width * 0.46;
      const targetY = this.height * 0.48;
      this.translateX += (targetX - screen.x) / this.scale;
      this.translateY += (targetY - screen.y) / this.scale;
      this.schedule();
    }
    setLabels(labels) {
      this.labels = labels;
      this.schedule();
    }
    setEdgeFlowDots(enabled) {
      this.edgeFlowDots = enabled;
      this.schedule();
    }
    setAnimationMode(mode) {
      this.animationMode = mode;
      this.schedule();
    }
    setMinimap(enabled) {
      this.minimapEnabled = enabled;
      if (!enabled) this.minimapHit = null;
      this.schedule();
    }
    resize(width, height, dpr) {
      this.width = Math.max(1, width);
      this.height = Math.max(1, height);
      this.dpr = Math.max(1, dpr);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.schedule();
    }
    fit() {
      const bounds = this.bounds();
      if (bounds === null) {
        this.translateX = 0;
        this.translateY = 0;
        this.scale = 1;
        this.schedule();
        return;
      }
      const pad = 70;
      const contentWidth = Math.max(1, bounds.maxX - bounds.minX);
      const contentHeight = Math.max(1, bounds.maxY - bounds.minY);
      this.scale = Math.min(2.4, Math.max(0.16, Math.min((this.width - pad * 2) / contentWidth, (this.height - pad * 2) / contentHeight)));
      const centerX = (bounds.minX + bounds.maxX) / 2;
      const centerY = (bounds.minY + bounds.maxY) / 2;
      this.translateX = this.width / 2 / this.scale - centerX;
      this.translateY = this.height / 2 / this.scale - centerY;
      this.schedule();
    }
    bounds() {
      if (this.data.mode === "assets") {
        if (this.assetNodes.length === 0) return null;
        let minX2 = Number.POSITIVE_INFINITY;
        let minY2 = Number.POSITIVE_INFINITY;
        let maxX2 = Number.NEGATIVE_INFINITY;
        let maxY2 = Number.NEGATIVE_INFINITY;
        for (const node of this.assetNodes) {
          minX2 = Math.min(minX2, node.x - node.radius - 110);
          minY2 = Math.min(minY2, node.y - node.radius - 44);
          maxX2 = Math.max(maxX2, node.x + node.radius + 110);
          maxY2 = Math.max(maxY2, node.y + node.radius + 44);
        }
        return { minX: minX2, minY: minY2, maxX: maxX2, maxY: maxY2 };
      }
      if (this.explorationNodes.length === 0) return null;
      let minX = Number.POSITIVE_INFINITY;
      let minY = Number.POSITIVE_INFINITY;
      let maxX = Number.NEGATIVE_INFINITY;
      let maxY = Number.NEGATIVE_INFINITY;
      for (const node of this.explorationNodes) {
        minX = Math.min(minX, node.x - node.width / 2);
        minY = Math.min(minY, node.y - node.height / 2);
        maxX = Math.max(maxX, node.x + node.width / 2);
        maxY = Math.max(maxY, node.y + node.height / 2);
      }
      return { minX, minY, maxX, maxY };
    }
    zoom(factor) {
      this.zoomAt(factor, this.width / 2, this.height / 2);
    }
    zoomAt(factor, screenX, screenY) {
      const next = Math.min(4.5, Math.max(0.1, this.scale * factor));
      const worldX = screenX / this.scale - this.translateX;
      const worldY = screenY / this.scale - this.translateY;
      this.scale = next;
      this.translateX = screenX / next - worldX;
      this.translateY = screenY / next - worldY;
      this.schedule();
    }
    reheat() {
      if (this.data.mode === "exploration") {
        this.explorationPinned.clear();
        this.explorationPositions.clear();
        this.candidatePositions.clear();
        this.rebuildExplorationGraph();
        this.schedule();
        return;
      }
      this.force.reheat();
      this.force.warmup(24);
      this.schedule();
    }
    unpinAll() {
      for (const node of this.assetNodes) this.force.unpin(node.id);
      this.force.reheat();
      this.schedule();
    }
    stats() {
      const exploration = this.data.exploration;
      const actionEdges = exploration?.edges.filter((edge) => edge.kind === "action") ?? [];
      const countStatus = (status) => actionEdges.filter((edge) => edge.status === status).length;
      return {
        mode: this.data.mode,
        nodes: this.data.mode === "assets" ? this.assetNodes.length : this.explorationNodes.length,
        realNodes: exploration?.nodes.length ?? 0,
        candidateCards: this.candidatePositions.size,
        edges: this.data.mode === "assets" ? this.assetEdgeList.length : this.explorationEdges.length,
        alpha: this.data.mode === "assets" ? this.force.alpha : 0,
        candidateActions: countStatus("candidate"),
        activeActions: countStatus("active"),
        knownActions: countStatus("known"),
        deadActions: countStatus("dead"),
        blockedActions: countStatus("blocked"),
        frontier: exploration?.frontier.length ?? 0,
        findings: this.data.findingCount,
        affectedAssets: this.data.vulnAssetIds.length,
        unboundFindings: this.data.unboundFindingCount
      };
    }
    emitStats() {
      const now = performance.now();
      if (now - this.lastStatsAt < 160) return;
      this.lastStatsAt = now;
      this.callbacks.onStats?.(this.stats());
    }
    requestStats() {
      this.callbacks.onStats?.(this.stats());
    }
    shouldAnimate() {
      if (this.disposed || this.animationMode === "off") return false;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return false;
      if (typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
      if (this.data.mode === "assets") {
        if (!this.force.settled()) return true;
        if (this.animationMode === "full") return true;
        return this.data.selectedId !== null || this.hoverId !== null;
      }
      if (this.animationMode === "full") return true;
      return this.data.selectedId !== null || this.hoverId !== null || (this.data.exploration?.edges.some((edge) => edge.status === "active") ?? false);
    }
    schedule() {
      if (this.disposed || this.frame !== null) return;
      this.frame = requestAnimationFrame(() => {
        this.frame = null;
        const now = performance.now();
        const forceRunning = this.data.mode === "assets" && !this.force.settled();
        const animating = this.shouldAnimate();
        const idleFull = this.animationMode === "full" && this.data.mode === "assets" && this.force.settled() && this.data.selectedId === null && this.hoverId === null;
        if (animating && !forceRunning && now - this.lastDrawAt < (idleFull ? 66 : 32)) {
          this.schedule();
          return;
        }
        this.lastDrawAt = now;
        if (forceRunning) {
          this.force.step();
          this.syncAssetPositions();
          this.emitStats();
        }
        this.draw();
        if (animating) this.schedule();
        else this.requestStats();
      });
    }
    syncAssetPositions() {
      for (const node of this.assetNodes) {
        const point = this.force.get(node.id);
        if (point === void 0) continue;
        node.x = point.x;
        node.y = point.y;
        node.radius = point.radius;
        node.degree = point.degree;
      }
    }
    screenOf(point) {
      return { x: (point.x + this.translateX) * this.scale, y: (point.y + this.translateY) * this.scale };
    }
    draw() {
      const context = this.canvas.getContext("2d");
      if (context === null) return;
      const { width, height, dpr } = this;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, width, height);
      this.drawAtmosphere(context, width, height);
      context.save();
      context.translate(this.translateX * this.scale, this.translateY * this.scale);
      context.scale(this.scale, this.scale);
      if (this.data.mode === "assets") this.drawAssetScene(context);
      else this.drawExplorationScene(context);
      context.restore();
      this.drawHudFrame(context, width, height);
      this.drawMinimap(context, width, height);
    }
    drawAtmosphere(context, width, height) {
      context.fillStyle = GRAPH_PALETTE.canvasBackground;
      context.fillRect(0, 0, width, height);
      const gradient = context.createRadialGradient(width * 0.14, -height * 0.1, 0, width * 0.14, -height * 0.1, Math.max(width, height) * 0.9);
      gradient.addColorStop(0, "rgba(66, 232, 255, 0.075)");
      gradient.addColorStop(0.55, "rgba(66, 232, 255, 0.02)");
      gradient.addColorStop(1, "rgba(2, 5, 10, 0)");
      context.fillStyle = gradient;
      context.fillRect(0, 0, width, height);
      this.drawGrid(context, width, height);
      this.drawDotField(context, width, height);
    }
    drawGrid(context, width, height) {
      const step = 64 * this.scale;
      if (step < 10) return;
      const offsetX = this.translateX * this.scale % step;
      const offsetY = this.translateY * this.scale % step;
      context.strokeStyle = this.theme.grid;
      context.lineWidth = 1;
      context.beginPath();
      for (let x = offsetX; x < width; x += step) {
        context.moveTo(x, 0);
        context.lineTo(x, height);
      }
      for (let y = offsetY; y < height; y += step) {
        context.moveTo(0, y);
        context.lineTo(width, y);
      }
      context.stroke();
    }
    drawHudFrame(context, width, height) {
      context.save();
      context.strokeStyle = "rgba(66, 232, 255, 0.28)";
      context.lineWidth = 1.2;
      const size = 18;
      const inset = 10;
      for (const [x, y, dx, dy] of [[inset, inset, 1, 1], [width - inset, inset, -1, 1], [inset, height - inset, 1, -1], [width - inset, height - inset, -1, -1]]) {
        context.beginPath();
        context.moveTo(x, y + dy * size);
        context.lineTo(x, y);
        context.lineTo(x + dx * size, y);
        context.stroke();
      }
      context.restore();
    }
    /* ------------------------------------------------------------------ assets */
    drawAssetScene(context) {
      const nodeById = new Map(this.assetNodes.map((node) => [node.id, node]));
      const selected = this.data.selectedId;
      const hovered = this.hoverId;
      const kind = this.data.highlightKind;
      const path = this.assetPath(selected);
      const nextHops = /* @__PURE__ */ new Set();
      for (const edgeId of this.assetOutgoing.get(selected ?? "") ?? []) {
        const edge = this.assetEdgeById.get(edgeId);
        if (edge !== void 0) nextHops.add(edge.to);
      }
      if (nextHops.size === 0) {
        for (const edgeId of this.assetIncoming.get(selected ?? "") ?? []) {
          const edge = this.assetEdgeById.get(edgeId);
          if (edge !== void 0) nextHops.add(edge.from);
        }
      }
      const dimOthers = kind !== null || selected !== null;
      const hotNodes = /* @__PURE__ */ new Set([...path.nodes, ...nextHops]);
      if (selected !== null) hotNodes.add(selected);
      const nodeHot = (id) => {
        const node = nodeById.get(id);
        if (node === void 0) return false;
        if (kind === "__vuln__") return this.data.vulnAssetIds.includes(id);
        if (kind !== null && node.kind === kind) return true;
        return hotNodes.has(id);
      };
      const edgeHot = (from, to) => kind === null && hotNodes.has(from) && hotNodes.has(to) && selected !== null;
      const animate = this.shouldAnimate();
      const phase = performance.now() / 900 % 1;
      const flowPhase = performance.now() / 5400 % 1;
      const showFlowDots = this.scale >= 0.5;
      const cullPad = 140 / this.scale;
      const minX = -this.translateX - cullPad;
      const minY = -this.translateY - cullPad;
      const maxX = this.width / this.scale - this.translateX + cullPad;
      const maxY = this.height / this.scale - this.translateY + cullPad;
      const outsideX = (x) => x < minX || x > maxX;
      const outsideY = (y) => y < minY || y > maxY;
      for (const edge of this.assetEdgeList) {
        const from = nodeById.get(edge.from);
        const to = nodeById.get(edge.to);
        if (from === void 0 || to === void 0) continue;
        if (outsideX(from.x) && outsideX(to.x) || outsideY(from.y) && outsideY(to.y)) continue;
        const hot = edgeHot(edge.from, edge.to);
        const dim = dimOthers && !hot;
        const color = hot ? NEON.cyan : NEON.blue;
        context.save();
        context.strokeStyle = hot ? "rgba(34,211,238,0.95)" : dim ? "rgba(56,189,248,0.08)" : "rgba(56,189,248,0.24)";
        context.lineWidth = (hot ? 1.8 : 0.8) / Math.max(this.scale, 0.35);
        context.beginPath();
        context.moveTo(from.x, from.y);
        context.lineTo(to.x, to.y);
        context.stroke();
        const angle = Math.atan2(to.y - from.y, to.x - from.x);
        const stop = to.radius + 6;
        const ax = to.x - Math.cos(angle) * stop;
        const ay = to.y - Math.sin(angle) * stop;
        const arrow = (hot ? 7 : 5) / Math.max(this.scale, 0.45);
        context.fillStyle = hot ? "rgba(34,211,238,0.98)" : dim ? "rgba(56,189,248,0.18)" : "rgba(56,189,248,0.7)";
        context.beginPath();
        context.moveTo(ax, ay);
        context.lineTo(ax - Math.cos(angle - 0.42) * arrow, ay - Math.sin(angle - 0.42) * arrow);
        context.lineTo(ax - Math.cos(angle + 0.42) * arrow, ay - Math.sin(angle + 0.42) * arrow);
        context.closePath();
        context.fill();
        context.restore();
        const environmentDots = this.animationMode === "full" && this.assetNodes.length <= 250;
        if (this.edgeFlowDots && showFlowDots && animate && !dim && (hot || environmentDots)) {
          for (const offset of hot ? [0, 0.5] : [0]) {
            const dotPhase = (flowPhase + offset) % 1;
            const px = from.x + (to.x - from.x) * dotPhase;
            const py = from.y + (to.y - from.y) * dotPhase;
            context.fillStyle = hot ? "rgba(232,246,255,0.9)" : "rgba(125,211,252,0.55)";
            context.beginPath();
            context.arc(px, py, (hot ? 2.2 : 1.5) / Math.max(this.scale, 0.4), 0, Math.PI * 2);
            context.fill();
          }
        }
      }
      const glow = this.assetNodes.length <= 320;
      for (const node of this.assetNodes) {
        if (node.x < minX || node.x > maxX || node.y < minY || node.y > maxY) continue;
        const hot = nodeHot(node.id) || node.id === hovered;
        this.drawAssetNode(context, node, node.id === selected, node.id === hovered, hot, dimOthers && !hot, glow, phase, this.data.foldedIds.includes(node.id));
      }
    }
    /** All ancestors on any root-to-selected path, used for path highlighting. */
    assetPath(selected) {
      const nodes = /* @__PURE__ */ new Set();
      const edges = /* @__PURE__ */ new Set();
      if (selected === null) return { nodes, edges };
      const queue = [selected];
      nodes.add(selected);
      while (queue.length > 0) {
        const current = queue.shift();
        if (current === void 0) continue;
        for (const edgeId of this.assetIncoming.get(current) ?? []) {
          const edge = this.assetEdgeById.get(edgeId);
          if (edge === void 0) continue;
          edges.add(edgeId);
          if (!nodes.has(edge.from)) {
            nodes.add(edge.from);
            queue.push(edge.from);
          }
        }
      }
      for (const edgeId of [...edges]) {
        const edge = this.assetEdgeById.get(edgeId);
        if (edge === void 0 || !nodes.has(edge.from) || !nodes.has(edge.to)) edges.delete(edgeId);
      }
      return { nodes, edges };
    }
    neighborSet(id) {
      const output = /* @__PURE__ */ new Set();
      if (id === null) return output;
      output.add(id);
      for (const edgeId of this.assetOutgoing.get(id) ?? []) {
        const edge = this.assetEdgeById.get(edgeId);
        if (edge !== void 0) output.add(edge.to);
      }
      for (const edgeId of this.assetIncoming.get(id) ?? []) {
        const edge = this.assetEdgeById.get(edgeId);
        if (edge !== void 0) output.add(edge.from);
      }
      return output;
    }
    drawAssetNode(context, node, selected, hovered, hot, dim, glow, phase, folded) {
      const radius = node.radius;
      context.save();
      context.translate(node.x, node.y);
      if (glow) {
        const halo = context.createRadialGradient(0, 0, radius * 0.4, 0, 0, radius * 2.4);
        halo.addColorStop(0, hexToRgba(node.color, selected || hovered ? 0.42 : 0.22));
        halo.addColorStop(1, hexToRgba(node.color, 0));
        context.fillStyle = halo;
        context.beginPath();
        context.arc(0, 0, radius * 2.4, 0, Math.PI * 2);
        context.fill();
      }
      context.beginPath();
      context.arc(0, 0, radius, 0, Math.PI * 2);
      context.fillStyle = "rgba(7, 18, 28, 0.92)";
      context.fill();
      context.lineWidth = (selected ? 2.2 : hot ? 1.8 : 1.1) / Math.max(this.scale, 0.4);
      context.strokeStyle = selected ? NEON.white : hot ? NEON.cyan : dim ? hexToRgba(node.color, 0.18) : node.color;
      context.stroke();
      if (selected) {
        context.save();
        context.strokeStyle = hexToRgba(NEON.cyan, 0.55);
        context.lineWidth = 1.2 / Math.max(this.scale, 0.4);
        context.setLineDash([4, 4]);
        context.beginPath();
        context.arc(0, 0, radius + 6 + Math.sin(phase * Math.PI * 2) * 2, 0, Math.PI * 2);
        context.stroke();
        context.restore();
      }
      if (node.degree > 2) {
        context.save();
        context.strokeStyle = hexToRgba(node.color, 0.55);
        context.lineWidth = 2.4 / Math.max(this.scale, 0.4);
        const arc = Math.min(Math.PI * 1.7, 0.25 + node.degree * 0.16);
        context.beginPath();
        context.arc(0, 0, radius + 3.6, -Math.PI / 2, -Math.PI / 2 + arc);
        context.stroke();
        context.restore();
      }
      context.fillStyle = selected || hovered || hot ? NEON.white : dim ? hexToRgba(node.color, 0.25) : node.color;
      context.beginPath();
      context.arc(0, 0, Math.max(2.4, radius * 0.22), 0, Math.PI * 2);
      context.fill();
      if (folded) {
        context.fillStyle = NEON.cyan;
        context.font = 'bold 10px "Fira Code", "JetBrains Mono", ui-monospace, monospace';
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText("\u25B8", radius + 5, -radius - 4);
      }
      const vulnCount = this.data.vulnCounts[node.id] ?? 0;
      if (vulnCount > 0) {
        context.fillStyle = "#fb7185";
        context.beginPath();
        context.arc(radius + 2, -radius - 2, 7, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = "#08111a";
        context.font = 'bold 8px "Fira Code", ui-monospace, monospace';
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(`x${vulnCount}`, radius + 2, -radius - 2);
      }
      if (this.labels && (this.scale > 1.25 || selected || hovered) && !dim) {
        const text = node.label;
        context.font = '10px "Fira Code", "JetBrains Mono", ui-monospace, monospace';
        context.textAlign = "center";
        context.textBaseline = "top";
        context.lineWidth = 3 / Math.max(this.scale, 0.5);
        context.strokeStyle = "rgba(3, 9, 14, 0.92)";
        context.strokeText(text, 0, radius + 9);
        context.fillStyle = selected || hovered ? NEON.white : this.theme.muted;
        context.fillText(text, 0, radius + 9);
      }
      context.restore();
    }
    /* ------------------------------------------------------------- exploration */
    drawExplorationScene(context) {
      const nodeById = new Map(this.explorationNodes.map((node) => [node.id, node]));
      const selected = this.data.selectedId;
      const hovered = this.hoverId;
      const kind = this.data.highlightKind;
      const path = this.explorationPath(selected);
      const nextHops = /* @__PURE__ */ new Set();
      for (const edge of this.explorationEdges) {
        if (edge.from === selected) nextHops.add(edge.to);
      }
      const hotNodes = /* @__PURE__ */ new Set([...path, ...nextHops]);
      if (selected !== null) hotNodes.add(selected);
      const nodeHot = (node) => kind !== null ? node.kind === kind : hotNodes.has(node.id);
      const edgeHot = (fromId, toId) => kind === null && selected !== null && hotNodes.has(fromId) && hotNodes.has(toId);
      const dimOthers = kind !== null || selected !== null;
      const depths = [...new Set(this.explorationNodes.map((node) => node.depth))].sort((a, b) => a - b);
      const ys = this.explorationNodes.map((node) => node.y);
      const minY = Math.min(...ys) - 70;
      const maxY = Math.max(...ys) + 70;
      for (const depth of depths) {
        const x = depth * EXPLORATION_COLUMN_WIDTH - 320;
        context.save();
        context.strokeStyle = "rgba(56,189,248,0.16)";
        context.lineWidth = 1 / Math.max(this.scale, 0.4);
        context.setLineDash([2, 8]);
        context.beginPath();
        context.moveTo(x, minY);
        context.lineTo(x, maxY);
        context.stroke();
        context.setLineDash([]);
        context.fillStyle = "rgba(125,211,252,0.7)";
        context.font = '10px "Fira Code", "JetBrains Mono", ui-monospace, monospace';
        context.textAlign = "center";
        context.fillText(`\u5C42${Number.isInteger(depth) ? depth : depth.toFixed(1)}`, x, minY + 12);
        context.restore();
      }
      const phase = performance.now();
      for (const edge of this.explorationEdges) {
        const from = nodeById.get(edge.from);
        const to = nodeById.get(edge.to);
        if (from === void 0 || to === void 0) continue;
        const known = edge.status === "known";
        const color = STATUS_COLORS[edge.status] ?? NEON.amber;
        const hot = edgeHot(edge.from, edge.to);
        const dim = dimOthers && !hot;
        const startX = from.x + from.width / 2;
        const endX = to.x - to.width / 2;
        const startY = from.y;
        const endY = to.y;
        const control = Math.max(42, Math.abs(endX - startX) / 2);
        context.save();
        if (dim) context.globalAlpha = 0.12;
        context.strokeStyle = hexToRgba(color, edge.best ? 0.2 : 0.09);
        context.lineWidth = (edge.best ? 10 : 6) / Math.max(this.scale, 0.4);
        context.beginPath();
        context.moveTo(startX, startY);
        context.bezierCurveTo(startX + control, startY, endX - control, endY, endX, endY);
        context.stroke();
        context.strokeStyle = hexToRgba(hot ? NEON.cyan : color, known ? 0.9 : 0.6);
        context.lineWidth = (hot || edge.best ? 2.4 : 1.4) / Math.max(this.scale, 0.4);
        if (edge.status === "dead" || edge.status === "blocked") context.setLineDash([5, 5]);
        if (edge.best) context.lineDashOffset = -(phase / 264) % 12;
        context.beginPath();
        context.moveTo(startX, startY);
        context.bezierCurveTo(startX + control, startY, endX - control, endY, endX, endY);
        context.stroke();
        context.setLineDash([]);
        const angle = Math.atan2(endY - startY, endX - startX);
        const arrow = 7 / Math.max(this.scale, 0.5);
        context.fillStyle = hexToRgba(color, 0.95);
        context.beginPath();
        context.moveTo(endX, endY);
        context.lineTo(endX - Math.cos(angle - 0.42) * arrow, endY - Math.sin(angle - 0.42) * arrow);
        context.lineTo(endX - Math.cos(angle + 0.42) * arrow, endY - Math.sin(angle + 0.42) * arrow);
        context.closePath();
        context.fill();
        const explorationDots = this.edgeFlowDots && this.shouldAnimate() && !dim && (this.animationMode === "full" || edge.status === "active" || edge.best);
        if (explorationDots) {
          const dotPhase = phase / 5400 % 1;
          for (const offset of [0, 0.5]) {
            const t = (dotPhase + offset) % 1;
            const omt = 1 - t;
            const px = omt * omt * omt * startX + 3 * omt * omt * t * (startX + control) + 3 * omt * t * t * (endX - control) + t * t * t * endX;
            const py = omt * omt * omt * startY + 3 * omt * omt * t * startY + 3 * omt * t * t * endY + t * t * t * endY;
            context.fillStyle = edge.best ? "rgba(232,246,255,0.95)" : hexToRgba(color, 0.85);
            context.beginPath();
            context.arc(px, py, 2 / Math.max(this.scale, 0.4), 0, Math.PI * 2);
            context.fill();
          }
        }
        if (edge.action === "produce" && !dim) {
          const midX = (startX + endX) / 2;
          const midY = (startY + endY) / 2;
          const fontSize = 10 / Math.max(this.scale, 0.7);
          context.font = `${fontSize}px "Fira Code", "JetBrains Mono", ui-monospace, monospace`;
          context.textAlign = "center";
          context.textBaseline = "middle";
          const metrics = context.measureText(edge.label.length > 0 ? edge.label : "\u4EA7\u51FA");
          const padding = 5 / Math.max(this.scale, 0.7);
          context.fillStyle = "rgba(3, 10, 18, 0.92)";
          context.strokeStyle = hexToRgba(NEON.cyan, 0.35);
          context.lineWidth = 1 / Math.max(this.scale, 0.6);
          context.beginPath();
          context.roundRect(midX - metrics.width / 2 - padding, midY - fontSize / 2 - padding / 2, metrics.width + padding * 2, fontSize + padding, 4 / Math.max(this.scale, 0.6));
          context.fill();
          context.stroke();
          context.fillStyle = hexToRgba(NEON.cyan, 0.95);
          context.fillText(edge.label.length > 0 ? edge.label : "\u4EA7\u51FA", midX, midY);
        }
        context.restore();
      }
      for (const node of this.explorationNodes) {
        if (!this.nodeVisible(node)) continue;
        const hot = nodeHot(node) || node.id === hovered || node.id === selected;
        this.drawExplorationCard(context, node, selected, hovered, dimOthers && !hot);
      }
    }
    /** Ancestors of a selected exploration node, for path highlighting. */
    explorationPath(selected) {
      const nodes = /* @__PURE__ */ new Set();
      if (selected === null) return nodes;
      nodes.add(selected);
      const incoming = /* @__PURE__ */ new Map();
      for (const edge of this.explorationEdges) {
        const list = incoming.get(edge.to) ?? [];
        list.push(edge.from);
        incoming.set(edge.to, list);
      }
      const queue = [selected];
      while (queue.length > 0) {
        const current = queue.shift();
        if (current === void 0) continue;
        for (const from of incoming.get(current) ?? []) {
          if (nodes.has(from)) continue;
          nodes.add(from);
          queue.push(from);
        }
      }
      return nodes;
    }
    nodeVisible(node) {
      const left = -this.translateX;
      const top = -this.translateY;
      const right = left + this.width / this.scale;
      const bottom = top + this.height / this.scale;
      return node.x + node.width >= left - 60 && node.x - node.width <= right + 60 && node.y + node.height >= top - 60 && node.y - node.height <= bottom + 60;
    }
    drawExplorationCard(context, node, selected, hovered, dim) {
      const w = node.width;
      const h2 = node.height;
      const color = node.color;
      const isSelected = node.id === selected;
      const isHover = node.id === hovered;
      const isLive = node.status === "active";
      const phase = performance.now() / 900 % 1;
      context.save();
      context.translate(node.x, node.y);
      if (dim) context.globalAlpha = 0.16;
      if (isSelected || isHover || isLive) {
        const glow = context.createRadialGradient(0, 0, w * 0.16, 0, 0, w * 0.78);
        glow.addColorStop(0, hexToRgba(color, isLive ? 0.3 : 0.22));
        glow.addColorStop(1, hexToRgba(color, 0));
        context.fillStyle = glow;
        context.fillRect(-w, -h2, w * 2, h2 * 2);
      }
      cardPath(context, w, h2, 11);
      const fill = context.createLinearGradient(0, -h2 / 2, 0, h2 / 2);
      fill.addColorStop(0, "rgba(10, 25, 39, 0.97)");
      fill.addColorStop(1, "rgba(4, 12, 21, 0.96)");
      context.fillStyle = fill;
      context.fill();
      context.save();
      cardPath(context, w, h2, 11);
      context.clip();
      context.fillStyle = hexToRgba(color, 0.1);
      context.fillRect(-w / 2, -h2 / 2, w, 30);
      context.fillStyle = hexToRgba(color, 0.035);
      for (let sy = -h2 / 2 + 4; sy < h2 / 2; sy += 6) context.fillRect(-w / 2, sy, w, 1);
      const sheen = context.createLinearGradient(-w / 2, 0, w / 2, 0);
      sheen.addColorStop(0, hexToRgba(color, 0));
      sheen.addColorStop(0.5, hexToRgba(color, isLive ? 0.06 + 0.03 * Math.sin(phase * Math.PI * 2) : 0.03));
      sheen.addColorStop(1, hexToRgba(color, 0));
      context.fillStyle = sheen;
      context.fillRect(-w / 2, -h2 / 2, w, h2);
      context.restore();
      context.strokeStyle = isSelected ? NEON.white : hexToRgba(color, isHover ? 0.95 : 0.55);
      context.lineWidth = (isSelected ? 1.9 : 1.15) / Math.max(this.scale, 0.4);
      context.stroke();
      context.fillStyle = hexToRgba(color, isLive ? 0.95 : 0.6);
      context.fillRect(-w / 2 + 1, -h2 / 2 + 12, 2, h2 - 24);
      const icon = ASSET_ICON[node.candidate ? "action" : node.kind] ?? "\u25C7";
      roundedRect(context, -w / 2 + 10, -h2 / 2 + 8, 20, 20, 5);
      context.fillStyle = hexToRgba(color, 0.92);
      context.fill();
      context.fillStyle = "#04121c";
      context.font = '700 11px "Fira Code", "JetBrains Mono", ui-monospace, monospace';
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(icon, -w / 2 + 20, -h2 / 2 + 18);
      const typeLabel = node.candidate ? "\u5019\u9009\u52A8\u4F5C" : assetKindLabel(node.kind);
      context.fillStyle = hexToRgba(color, 0.98);
      context.font = '600 10px "Fira Code", "JetBrains Mono", ui-monospace, monospace';
      context.textAlign = "left";
      context.textBaseline = "middle";
      context.fillText(typeLabel, -w / 2 + 37, -h2 / 2 + 19);
      const status = node.candidate ? explorationStatusLabel(node.status) : explorationStatusLabel(node.status);
      context.font = '600 10px "Fira Code", "JetBrains Mono", ui-monospace, monospace';
      const chipWidth = context.measureText(status).width + 10;
      roundedRect(context, w / 2 - chipWidth - 8, -h2 / 2 + 8, chipWidth, 15, 3);
      context.fillStyle = hexToRgba(color, 0.16);
      context.fill();
      context.strokeStyle = hexToRgba(color, 0.36);
      context.lineWidth = 1 / Math.max(this.scale, 0.4);
      context.stroke();
      context.fillStyle = hexToRgba(color, 0.98);
      context.textAlign = "center";
      context.fillText(status, w / 2 - chipWidth / 2 - 8, -h2 / 2 + 16);
      context.textAlign = "left";
      context.textBaseline = "middle";
      context.fillStyle = this.theme.text;
      context.font = '600 11.5px "Noto Sans SC", "Microsoft YaHei UI", system-ui, sans-serif';
      context.fillText(this.fitText(context, node.label, w - 24), -w / 2 + 12, -h2 / 2 + 45);
      context.fillStyle = "rgba(150, 185, 210, 0.82)";
      context.font = '10px "Fira Code", "JetBrains Mono", ui-monospace, monospace';
      const meta = node.candidate ? `\u6548\u7528 ${node.utility.toFixed(2)} \xB7 \u98CE\u9669 ${node.risk} \xB7 \u6210\u672C ${node.cost}` : `\u5C42 ${node.depth} \xB7 \u7F6E\u4FE1 ${(node.confidence * 100).toFixed(0)}% \xB7 ${node.depth === 0 ? "\u6839\u8282\u70B9" : "\u5DF2\u8FDE\u63A5\u4E0A\u6E38"}`;
      context.fillText(meta, -w / 2 + 12, -h2 / 2 + (node.candidate ? 55 : 62));
      if (node.candidate) {
        const barWidth = w - 24;
        const utility = Math.max(0, Math.min(1, (node.utility + 0.6) / 1.2));
        const barY = h2 / 2 - 7;
        context.fillStyle = "rgba(56, 189, 248, 0.16)";
        context.fillRect(-w / 2 + 12, barY, barWidth, 3);
        const bar = context.createLinearGradient(-w / 2 + 12, 0, -w / 2 + 12 + barWidth, 0);
        bar.addColorStop(0, hexToRgba(color, 0.55));
        bar.addColorStop(1, hexToRgba(color, 1));
        context.fillStyle = bar;
        context.fillRect(-w / 2 + 12, barY, barWidth * utility, 3);
      }
      if (node.status === "dead") {
        context.strokeStyle = "rgba(251, 113, 133, 0.92)";
        context.lineWidth = 1.5 / Math.max(this.scale, 0.4);
        const cross = Math.min(11, h2 / 3);
        context.beginPath();
        context.moveTo(-cross, -cross);
        context.lineTo(cross, cross);
        context.moveTo(cross, -cross);
        context.lineTo(-cross, cross);
        context.stroke();
      }
      if (isLive) {
        const ring = 1 + Math.sin(phase * Math.PI * 2) * 0.5;
        context.strokeStyle = hexToRgba(color, 0.55);
        context.lineWidth = 1 / Math.max(this.scale, 0.4);
        roundedRect(context, -w / 2 - 4 * ring, -h2 / 2 - 4 * ring, w + 8 * ring, h2 + 8 * ring, 13);
        context.stroke();
      }
      if (isSelected) {
        const corner = 12;
        const inset = 5;
        context.strokeStyle = NEON.cyan;
        context.lineWidth = 1.6 / Math.max(this.scale, 0.4);
        const x0 = -w / 2 - inset;
        const y0 = -h2 / 2 - inset;
        const x1 = w / 2 + inset;
        const y1 = h2 / 2 + inset;
        context.beginPath();
        context.moveTo(x0, y0 + corner);
        context.lineTo(x0, y0);
        context.lineTo(x0 + corner, y0);
        context.moveTo(x1 - corner, y0);
        context.lineTo(x1, y0);
        context.lineTo(x1, y0 + corner);
        context.moveTo(x1, y1 - corner);
        context.lineTo(x1, y1);
        context.lineTo(x1 - corner, y1);
        context.moveTo(x0 + corner, y1);
        context.lineTo(x0, y1);
        context.lineTo(x0, y1 - corner);
        context.stroke();
      }
      context.restore();
    }
    drawDotField(context, width, height) {
      const spacing = 24;
      const offsetX = this.translateX * this.scale % spacing;
      const offsetY = this.translateY * this.scale % spacing;
      context.save();
      context.fillStyle = "rgba(66, 232, 255, 0.10)";
      for (let x = offsetX; x < width; x += spacing) {
        for (let y = offsetY; y < height; y += spacing) {
          context.beginPath();
          context.arc(x, y, 0.7, 0, Math.PI * 2);
          context.fill();
        }
      }
      context.restore();
    }
    fitText(context, text, maxWidth) {
      if (context.measureText(text).width <= maxWidth) return text;
      let cut = text;
      while (cut.length > 1 && context.measureText(`${cut}\u2026`).width > maxWidth) cut = cut.slice(0, -1);
      return `${cut}\u2026`;
    }
    drawMinimap(context, width, height) {
      this.minimapHit = null;
      const mapNodes = this.data.mode === "assets" ? this.assetNodes.map((node) => ({ x: node.x, y: node.y, w: node.radius * 2, h: node.radius * 2, color: node.color, candidate: false })) : this.explorationNodes.map((node) => ({ x: node.x, y: node.y, w: node.width, h: node.height, color: node.color, candidate: node.candidate }));
      if (!this.minimapEnabled || mapNodes.length === 0) return;
      let minX = Number.POSITIVE_INFINITY;
      let minY = Number.POSITIVE_INFINITY;
      let maxX = Number.NEGATIVE_INFINITY;
      let maxY = Number.NEGATIVE_INFINITY;
      for (const node of mapNodes) {
        minX = Math.min(minX, node.x - node.w / 2);
        minY = Math.min(minY, node.y - node.h / 2);
        maxX = Math.max(maxX, node.x + node.w / 2);
        maxY = Math.max(maxY, node.y + node.h / 2);
      }
      const pad = 50;
      minX -= pad;
      minY -= pad;
      maxX += pad;
      maxY += pad;
      const panelWidth = 198;
      const panelHeight = 136;
      const x = width - panelWidth - 12;
      const y = height - panelHeight - 12;
      const mapX = x + 9;
      const mapY = y + 25;
      const mapW = panelWidth - 18;
      const mapH = panelHeight - 34;
      const rangeX = Math.max(1, maxX - minX);
      const rangeY = Math.max(1, maxY - minY);
      const mapScale = Math.min(mapW / rangeX, mapH / rangeY);
      const offsetX = mapX + (mapW - rangeX * mapScale) / 2;
      const offsetY = mapY + (mapH - rangeY * mapScale) / 2;
      context.save();
      roundedRect(context, x, y, panelWidth, panelHeight, 6);
      context.fillStyle = "rgba(4, 12, 20, 0.9)";
      context.fill();
      context.strokeStyle = "rgba(34, 211, 238, 0.42)";
      context.lineWidth = 1;
      context.stroke();
      context.fillStyle = "rgba(103, 232, 249, 0.9)";
      context.font = '10px "Fira Code", "JetBrains Mono", ui-monospace, monospace';
      context.textAlign = "left";
      context.textBaseline = "middle";
      context.fillText(this.data.mode === "assets" ? "\u8D44\u4EA7\u6218\u672F\u56FE" : "\u5BFC\u822A / \u6218\u672F\u56FE", x + 10, y + 13);
      context.fillStyle = "rgba(127, 155, 181, 0.75)";
      context.textAlign = "right";
      context.fillText(`${mapNodes.length} \u8282\u70B9`, x + panelWidth - 10, y + 13);
      context.save();
      context.beginPath();
      context.rect(mapX, mapY, mapW, mapH);
      context.clip();
      for (const node of mapNodes) {
        const mx = offsetX + (node.x - minX) * mapScale;
        const my = offsetY + (node.y - minY) * mapScale;
        context.fillStyle = hexToRgba(node.color, node.candidate ? 0.75 : 0.95);
        context.beginPath();
        context.arc(mx, my, node.candidate ? 2 : 2.6, 0, Math.PI * 2);
        context.fill();
      }
      const viewLeft = -this.translateX;
      const viewTop = -this.translateY;
      const viewWidth = this.width / this.scale;
      const viewHeight = this.height / this.scale;
      const vx = offsetX + (viewLeft - minX) * mapScale;
      const vy = offsetY + (viewTop - minY) * mapScale;
      const vw = viewWidth * mapScale;
      const vh = viewHeight * mapScale;
      context.fillStyle = "rgba(232, 246, 255, 0.06)";
      context.fillRect(vx, vy, vw, vh);
      context.strokeStyle = "rgba(232, 246, 255, 0.85)";
      context.lineWidth = 1.4;
      context.strokeRect(vx, vy, vw, vh);
      context.fillStyle = "rgba(34, 211, 238, 0.95)";
      for (const [hx, hy] of [[vx, vy], [vx + vw, vy], [vx, vy + vh], [vx + vw, vy + vh]]) {
        context.fillRect(hx - 2, hy - 2, 4, 4);
      }
      context.fillStyle = "rgba(127, 155, 181, 0.7)";
      context.font = '10px "Fira Code", "JetBrains Mono", ui-monospace, monospace';
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText("\u62D6\u52A8\u89C6\u53E3\u6846\u79FB\u52A8\u4E3B\u56FE", x + panelWidth / 2, y + panelHeight - 6);
      context.restore();
      context.restore();
      this.minimapHit = {
        x,
        y,
        w: panelWidth,
        h: panelHeight,
        minX,
        minY,
        mapScale,
        offsetX,
        offsetY,
        viewRect: { x: vx, y: vy, w: vw, h: vh }
      };
    }
    /* --------------------------------------------------------------- interaction */
    hitTest(screenX, screenY) {
      if (this.data.mode === "assets") {
        const worldX2 = screenX / this.scale - this.translateX;
        const worldY2 = screenY / this.scale - this.translateY;
        for (let index = this.assetNodes.length - 1; index >= 0; index--) {
          const node = this.assetNodes[index];
          if (node === void 0) continue;
          if (Math.hypot(node.x - worldX2, node.y - worldY2) <= node.radius + 7) return { kind: "asset", id: node.id };
        }
        const nodeById = new Map(this.assetNodes.map((node) => [node.id, node]));
        for (const edge of this.assetEdgeList) {
          const from = nodeById.get(edge.from);
          const to = nodeById.get(edge.to);
          if (from === void 0 || to === void 0) continue;
          const dx = to.x - from.x;
          const dy = to.y - from.y;
          const lengthSq = dx * dx + dy * dy;
          if (lengthSq === 0) continue;
          const t = Math.max(0, Math.min(1, ((worldX2 - from.x) * dx + (worldY2 - from.y) * dy) / lengthSq));
          const px = from.x + dx * t;
          const py = from.y + dy * t;
          if (Math.hypot(worldX2 - px, worldY2 - py) <= 7 / Math.max(this.scale, 0.4)) return { kind: "edge", id: edge.id };
        }
        return null;
      }
      const worldX = screenX / this.scale - this.translateX;
      const worldY = screenY / this.scale - this.translateY;
      for (let index = this.explorationNodes.length - 1; index >= 0; index--) {
        const node = this.explorationNodes[index];
        if (node === void 0) continue;
        if (worldX >= node.x - node.width / 2 && worldX <= node.x + node.width / 2 && worldY >= node.y - node.height / 2 && worldY <= node.y + node.height / 2) {
          return { kind: node.candidate ? "edge" : "asset", id: node.id };
        }
      }
      return null;
    }
    handlePointerDown(event) {
      const rect = this.canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      this.pointerDown = { x, y };
      this.canvas.setPointerCapture(event.pointerId);
      const map = this.minimapHit;
      if (map !== null && x >= map.x && x <= map.x + map.w && y >= map.y && y <= map.y + map.h) {
        this.pointerDown = null;
        this.ignoreClick = true;
        const rect2 = map.viewRect;
        if (x >= rect2.x - 5 && x <= rect2.x + rect2.w + 5 && y >= rect2.y - 5 && y <= rect2.y + rect2.h + 5) {
          this.minimapDrag = {
            startX: x,
            startY: y,
            originX: this.translateX,
            originY: this.translateY,
            mapScale: map.mapScale
          };
          this.canvas.style.cursor = "grabbing";
        } else {
          const worldX = map.minX + (x - map.offsetX) / map.mapScale;
          const worldY = map.minY + (y - map.offsetY) / map.mapScale;
          this.translateX = this.width / (2 * this.scale) - worldX;
          this.translateY = this.height / (2 * this.scale) - worldY;
        }
        this.schedule();
        return;
      }
      const hit = this.hitTest(x, y);
      if (hit !== null && this.data.mode === "assets") {
        const node = this.assetNodes.find((candidate) => candidate.id === hit.id);
        if (node !== void 0) {
          const worldX = x / this.scale - this.translateX;
          const worldY = y / this.scale - this.translateY;
          this.dragging = { id: node.id, offsetX: worldX - node.x, offsetY: worldY - node.y, moved: 0, mode: "asset" };
          this.canvas.style.cursor = "grabbing";
          this.schedule();
          return;
        }
      }
      if (hit !== null && this.data.mode === "exploration") {
        const node = this.explorationNodes.find((candidate) => candidate.id === hit.id);
        if (node !== void 0) {
          const worldX = x / this.scale - this.translateX;
          const worldY = y / this.scale - this.translateY;
          this.dragging = { id: node.id, offsetX: worldX - node.x, offsetY: worldY - node.y, moved: 0, mode: "exploration" };
          this.canvas.style.cursor = "grabbing";
          this.schedule();
          return;
        }
      }
      this.panning = { startX: x, startY: y, originX: this.translateX, originY: this.translateY };
    }
    handlePointerMove(event) {
      const rect = this.canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (this.pointerDown !== null) {
        const distance = Math.hypot(x - this.pointerDown.x, y - this.pointerDown.y);
        if (distance > 3) this.canvas.dataset.dragging = "true";
      }
      if (this.minimapDrag !== null) {
        const drag = this.minimapDrag;
        this.translateX = drag.originX - (x - drag.startX) / drag.mapScale;
        this.translateY = drag.originY - (y - drag.startY) / drag.mapScale;
        this.schedule();
        return;
      }
      if (this.dragging !== null) {
        const worldX = x / this.scale - this.translateX;
        const worldY = y / this.scale - this.translateY;
        const nextX = worldX - this.dragging.offsetX;
        const nextY = worldY - this.dragging.offsetY;
        this.dragging.moved++;
        if (this.dragging.mode === "asset") {
          if (this.dragging.pinned !== true) {
            this.dragging.pinned = true;
            this.force.pin(this.dragging.id, { x: nextX, y: nextY });
          }
          this.force.movePinned(this.dragging.id, { x: nextX, y: nextY });
          const node = this.assetNodes.find((candidate) => candidate.id === this.dragging?.id);
          if (node !== void 0) {
            node.x = nextX;
            node.y = nextY;
          }
        } else {
          const node = this.explorationNodes.find((candidate) => candidate.id === this.dragging?.id);
          if (node !== void 0) {
            const dx = nextX - node.x;
            const dy = nextY - node.y;
            node.x = nextX;
            node.y = nextY;
            this.explorationPinned.set(node.id, { x: nextX, y: nextY });
            for (const other of this.explorationNodes) {
              if (!other.candidate || this.explorationPinned.has(other.id)) continue;
              const edge = this.explorationEdges.find((candidate) => candidate.id === other.id);
              if (edge?.from !== node.id) continue;
              other.x += dx;
              other.y += dy;
            }
          }
        }
        this.schedule();
        return;
      }
      if (this.panning !== null) {
        if (Math.abs(x - this.panning.startX) > 3 || Math.abs(y - this.panning.startY) > 3) this.panningMoved = true;
        this.translateX = this.panning.originX + (x - this.panning.startX) / this.scale;
        this.translateY = this.panning.originY + (y - this.panning.startY) / this.scale;
        this.schedule();
        return;
      }
      const map = this.minimapHit;
      if (map !== null && x >= map.x && x <= map.x + map.w && y >= map.y && y <= map.y + map.h) {
        this.canvas.style.cursor = "grab";
        this.hoverId = null;
        return;
      }
      const hit = this.hitTest(x, y);
      const next = hit === null ? null : hit.id;
      if (next !== this.hoverId) {
        this.hoverId = next;
        this.canvas.style.cursor = next === null ? "grab" : "pointer";
        this.schedule();
      }
    }
    handlePointerUp(event) {
      const rect = this.canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      this.canvas.dataset.dragging = "false";
      if (this.minimapDrag !== null) {
        this.minimapDrag = null;
        this.pointerDown = null;
        this.ignoreClick = true;
        this.canvas.style.cursor = "grab";
        this.schedule();
        return;
      }
      if (this.dragging !== null) {
        const moved = this.dragging.moved;
        const id = this.dragging.id;
        const mode = this.dragging.mode;
        this.dragging = null;
        this.panning = null;
        this.pointerDown = null;
        if (moved < 4) {
          const node = mode === "exploration" ? this.explorationNodes.find((candidate) => candidate.id === id) : void 0;
          this.callbacks.onSelect(node?.candidate === true ? "edge" : "asset", id);
        }
        this.canvas.style.cursor = "grab";
        this.schedule();
        return;
      }
      this.panning = null;
      this.pointerDown = null;
      const panned = this.panningMoved;
      this.panningMoved = false;
      if (this.ignoreClick) {
        this.ignoreClick = false;
        return;
      }
      if (panned) return;
      const hit = this.hitTest(x, y);
      if (hit !== null) this.callbacks.onSelect(hit.kind, hit.id);
      else this.callbacks.onClear?.();
    }
    handleContext(event) {
      event.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const hit = this.hitTest(event.clientX - rect.left, event.clientY - rect.top);
      if (hit === null) return;
      this.callbacks.onContextMenu(hit.kind, hit.id, event.clientX, event.clientY);
    }
    handleDoubleClick(event) {
      const rect = this.canvas.getBoundingClientRect();
      const hit = this.hitTest(event.clientX - rect.left, event.clientY - rect.top);
      if (hit === null) return;
      if (this.data.mode === "assets") {
        this.force.unpin(hit.id);
        this.force.reheat();
        this.schedule();
        return;
      }
      this.explorationPinned.delete(hit.id);
      this.explorationPositions.clear();
      this.candidatePositions.clear();
      this.rebuildExplorationGraph();
      this.schedule();
    }
    dispose() {
      this.disposed = true;
      if (this.frame !== null) cancelAnimationFrame(this.frame);
      this.canvas.removeEventListener("wheel", this.onWheel);
      this.canvas.removeEventListener("pointerdown", this.onPointerDown);
      this.canvas.removeEventListener("pointermove", this.onPointerMove);
      this.canvas.removeEventListener("pointerup", this.onPointerUp);
      this.canvas.removeEventListener("pointercancel", this.onPointerUp);
      this.canvas.removeEventListener("pointerleave", this.onPointerLeave);
      this.canvas.removeEventListener("contextmenu", this.onContext);
      this.canvas.removeEventListener("dblclick", this.onDoubleClick);
      this.assetNodes = [];
      this.explorationNodes = [];
    }
  };
  function cardPath(context, width, height, cut) {
    const halfW = width / 2;
    const halfH = height / 2;
    context.beginPath();
    context.moveTo(-halfW, -halfH + cut);
    context.lineTo(-halfW + cut, -halfH);
    context.lineTo(halfW, -halfH);
    context.lineTo(halfW, halfH - cut);
    context.lineTo(halfW - cut, halfH);
    context.lineTo(-halfW, halfH);
    context.closePath();
  }
  function roundedRect(context, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    context.beginPath();
    context.moveTo(x + r, y);
    context.lineTo(x + width - r, y);
    context.quadraticCurveTo(x + width, y, x + width, y + r);
    context.lineTo(x + width, y + height - r);
    context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    context.lineTo(x + r, y + height);
    context.quadraticCurveTo(x, y + height, x, y + height - r);
    context.lineTo(x, y + r);
    context.quadraticCurveTo(x, y, x + r, y);
    context.closePath();
  }
  function hexToRgba(hex, alpha) {
    const value = hex.replace("#", "");
    const red = Number.parseInt(value.slice(0, 2), 16);
    const green = Number.parseInt(value.slice(2, 4), 16);
    const blue = Number.parseInt(value.slice(4, 6), 16);
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
  }
  function needsCandidateCard(edge, nodes) {
    return !nodes.some((node) => node.id === edge.to);
  }

  // src/client/display.ts
  var ACTION_LABEL = {
    resolve_dns: "\u89E3\u6790 DNS",
    subdomain_enum: "\u5B50\u57DF\u540D\u679A\u4E3E",
    port_scan: "\u7AEF\u53E3\u626B\u63CF",
    tech_fingerprint: "\u6280\u672F\u6307\u7EB9\u8BC6\u522B",
    http_probe: "HTTP \u63A2\u6D4B",
    dir_scan: "\u76EE\u5F55\u626B\u63CF",
    js_extract: "\u63D0\u53D6 JS \u8D44\u6E90",
    auth_check: "\u9274\u6743\u68C0\u67E5",
    param_check: "\u53C2\u6570\u68C0\u67E5",
    cve_lookup: "CVE \u67E5\u8BE2",
    vuln_verify: "\u6F0F\u6D1E\u9A8C\u8BC1",
    exploit_verify: "\u6F0F\u6D1E\u53EF\u5229\u7528\u6027\u9A8C\u8BC1",
    impact_validate: "\u5F71\u54CD\u9A8C\u8BC1",
    reproduce: "\u590D\u73B0\u9A8C\u8BC1",
    js_audit: "JS \u9759\u6001\u5BA1\u8BA1",
    sample_audit: "\u6837\u672C/\u6D41\u91CF\u5BA1\u8BA1",
    local_enum: "\u672C\u5730\u73AF\u5883\u679A\u4E3E",
    privesc_check: "\u672C\u5730\u63D0\u6743\u68C0\u67E5",
    trust_map: "\u4FE1\u4EFB\u5173\u7CFB\u6D4B\u7ED8",
    lateral_verify: "\u6A2A\u5411\u8DEF\u5F84\u9A8C\u8BC1",
    cred_reuse: "\u51ED\u636E\u590D\u7528\u9A8C\u8BC1",
    evidence_report: "\u8BC1\u636E\u6C47\u603B\u62A5\u544A"
  };
  function actionText(edge) {
    return edge.label.trim().length > 0 ? edge.label : ACTION_LABEL[edge.action] ?? "\u672A\u77E5\u63A2\u7D22\u52A8\u4F5C";
  }
  function humanTime(ts) {
    const date = new Date(ts);
    const now = /* @__PURE__ */ new Date();
    const sameDay = date.toDateString() === now.toDateString();
    const pad = (value) => String(value).padStart(2, "0");
    if (sameDay) return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
    if (date.getFullYear() === now.getFullYear()) return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }
  function fullTime(ts) {
    const d = new Date(ts);
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }
  var toneOfStatus = {
    proposed: "warning",
    approved: "info",
    ready: "info",
    running: "info",
    review: "warning",
    passed: "success",
    failed: "danger",
    blocked: "danger",
    canceled: "neutral",
    open: "warning",
    verified: "success",
    "false-positive": "neutral",
    fixed: "success",
    candidate: "warning",
    active: "info",
    known: "success",
    dead: "danger",
    idle: "neutral",
    offboarded: "neutral"
  };
  function taskStatus(task) {
    return TASK_STATUS_LABEL[task.status] ?? task.status;
  }
  function taskDisplay(state, task) {
    const owner = task.owner === null ? void 0 : state.agents.get(task.owner);
    return {
      kind: "task",
      id: task.id,
      icon: "\u25A3",
      typeLabel: `${roleLabel(task.role)}\u4EFB\u52A1`,
      title: task.title || "\u672A\u547D\u540D\u4EFB\u52A1",
      subtitle: task.goal || "\u6CA1\u6709\u586B\u5199\u76EE\u6807",
      statusLabel: taskStatus(task),
      statusTone: toneOfStatus[task.status] ?? "neutral",
      facts: [
        { label: "\u6267\u884C\u8005", value: owner?.name ?? "\u5C1A\u672A\u5206\u914D" },
        { label: "\u8BC1\u636E", value: `${task.evidence.commandIds.length + task.evidence.nodeIds.length + task.evidence.vulnIds.length + task.evidence.paths.length} \u9879` },
        { label: "\u4F18\u5148\u7EA7", value: task.priority >= 70 ? "\u9AD8" : task.priority >= 40 ? "\u4E2D" : "\u4F4E" },
        { label: "\u6A21\u578B", value: task.agent.tier || "\u8DDF\u968F\u89D2\u8272\u6863\u4F4D" }
      ],
      actionLabel: "\u67E5\u770B\u4EFB\u52A1\u8BE6\u60C5 \u2192"
    };
  }
  function assetDisplay(state, asset) {
    const findings = [...state.findings.values()].filter((finding) => finding.assetId === asset.id);
    const relations = [...state.edges.values()].filter((edge) => edge.from === asset.id || edge.to === asset.id);
    return {
      kind: "asset",
      id: asset.id,
      icon: "\u25C6",
      typeLabel: ASSET_KIND_LABEL[asset.kind] ?? asset.kind,
      title: asset.label || asset.value || "\u672A\u547D\u540D\u8D44\u4EA7",
      subtitle: `${ASSET_KIND_LABEL[asset.kind] ?? asset.kind} \xB7 ${asset.value}`,
      statusLabel: asset.archived === true ? "\u5DF2\u5F52\u6863" : "\u56FE\u4E2D\u53EF\u89C1",
      statusTone: asset.archived === true ? "neutral" : "success",
      facts: [
        { label: "\u5173\u8054\u5173\u7CFB", value: `${relations.length} \u6761` },
        { label: "\u5173\u8054\u6F0F\u6D1E", value: `${findings.length} \u4E2A` },
        { label: "\u6267\u884C\u8BB0\u5F55", value: `${asset.commandIds.length} \u6761` }
      ],
      actionLabel: "\u67E5\u770B\u8D44\u4EA7\u8BE6\u60C5 \u2192"
    };
  }
  function findingDisplay(state, finding) {
    const asset = finding.assetId.length > 0 ? state.assets.get(finding.assetId) : void 0;
    return {
      kind: "finding",
      id: finding.id,
      icon: "\u26A0",
      typeLabel: `${SEVERITY_LABEL[finding.severity] ?? finding.severity}\u6F0F\u6D1E`,
      title: finding.title || "\u672A\u547D\u540D\u6F0F\u6D1E",
      subtitle: asset === void 0 ? "\u672A\u7ED1\u5B9A\u8D44\u4EA7" : `${asset.label || asset.value} \xB7 ${finding.type}`,
      statusLabel: finding.status === "open" ? "\u5F85\u9A8C\u8BC1" : finding.status === "verified" ? "\u5DF2\u9A8C\u8BC1" : finding.status === "false-positive" ? "\u8BEF\u62A5" : "\u5DF2\u4FEE\u590D",
      statusTone: toneOfStatus[finding.status] ?? "neutral",
      facts: [
        { label: "\u5F71\u54CD\u8D44\u4EA7", value: asset?.value ?? "\u672A\u7ED1\u5B9A\u8D44\u4EA7" },
        { label: "\u8BC1\u636E", value: `${finding.commandIds.length} \u6761\u547D\u4EE4` },
        { label: "CVE", value: finding.cve || "\u672A\u767B\u8BB0" }
      ],
      actionLabel: "\u67E5\u770B\u6F0F\u6D1E\u8BE6\u60C5 \u2192"
    };
  }
  function edgeDisplay(state, edge) {
    const from = state.exploration?.nodes.find((node) => node.id === edge.from);
    const to = state.exploration?.nodes.find((node) => node.id === edge.to);
    return {
      kind: "edge",
      id: edge.id,
      icon: "\u26A1",
      typeLabel: "\u63A2\u7D22\u52A8\u4F5C",
      title: actionText(edge),
      subtitle: `${from?.label ?? "\u672A\u77E5\u8D77\u70B9"} \u2192 ${to?.label ?? "\u5F85\u53D1\u73B0\u76EE\u6807"}`,
      statusLabel: EXPLORATION_STATUS_LABEL[edge.status] ?? edge.status,
      statusTone: toneOfStatus[edge.status] ?? "neutral",
      facts: [
        { label: "\u98CE\u9669", value: `${edge.risk}/5` },
        { label: "\u6548\u7528", value: edge.utility.toFixed(2) },
        { label: "\u4FE1\u606F\u6536\u76CA", value: `${edge.infoGain}/5` },
        { label: "\u7F6E\u4FE1\u5EA6", value: `${Math.round(edge.confidence * 100)}%` }
      ],
      actionLabel: "\u67E5\u770B\u52A8\u4F5C\u8BE6\u60C5 \u2192"
    };
  }
  function traceDisplay(trace) {
    return {
      kind: "trace",
      id: trace.id,
      icon: "\u25C8",
      typeLabel: TRACE_KIND_LABEL[trace.kind] ?? "\u8F68\u8FF9",
      title: trace.title || "\u672A\u547D\u540D\u8F68\u8FF9",
      subtitle: trace.detail || "\u7CFB\u7EDF\u8BB0\u5F55",
      statusLabel: TRACE_KIND_LABEL[trace.kind] ?? trace.kind,
      statusTone: "info",
      facts: [{ label: "\u6267\u884C\u8005", value: trace.actor.name || "\u7CFB\u7EDF" }, { label: "\u65F6\u95F4", value: humanTime(trace.ts) }],
      actionLabel: "\u67E5\u770B\u8F68\u8FF9\u8BE6\u60C5 \u2192"
    };
  }
  function commandDisplay(command) {
    return {
      kind: "command",
      id: command.id,
      icon: "\u203A_",
      typeLabel: "\u6267\u884C\u547D\u4EE4",
      title: command.purpose || command.command || "\u547D\u4EE4\u8BB0\u5F55",
      subtitle: command.command,
      statusLabel: command.status === "running" ? "\u6267\u884C\u4E2D" : command.timedOut ? "\u6267\u884C\u8D85\u65F6" : "\u5DF2\u7ED3\u675F",
      statusTone: command.status === "running" ? "info" : command.timedOut || command.exitCode !== 0 ? "danger" : "success",
      facts: [
        { label: "\u9000\u51FA\u7801", value: command.exitCode === null ? "\u672A\u77E5" : String(command.exitCode) },
        { label: "\u8017\u65F6", value: `${(command.durationMs / 1e3).toFixed(1)} \u79D2` },
        { label: "\u65F6\u95F4", value: humanTime(command.startedAt) }
      ],
      actionLabel: "\u67E5\u770B\u547D\u4EE4\u8BE6\u60C5 \u2192"
    };
  }
  function agentDisplay(state, agent) {
    const task = agent.currentTaskId === null ? void 0 : state.tasks.get(agent.currentTaskId);
    return {
      kind: "agent",
      id: agent.id,
      icon: "\u2B22",
      typeLabel: agentRoleDisplayLabel(state, agent),
      title: agent.name || "\u672A\u547D\u540D\u6210\u5458",
      subtitle: task?.title ?? "\u5F53\u524D\u6CA1\u6709\u4EFB\u52A1",
      statusLabel: agent.status === "running" ? "\u6267\u884C\u4E2D" : agent.status === "idle" ? "\u7A7A\u95F2" : agent.status === "blocked" ? "\u963B\u585E" : "\u5DF2\u79BB\u5C97",
      statusTone: toneOfStatus[agent.status] ?? "neutral",
      facts: [
        { label: "\u5F53\u524D\u4EFB\u52A1", value: task?.title ?? "\u5F53\u524D\u6CA1\u6709\u4EFB\u52A1" },
        { label: "\u6A21\u578B", value: agent.modelTier || "\u8DDF\u968F\u89D2\u8272\u6863\u4F4D" },
        { label: "\u6280\u80FD", value: agent.skills.length > 0 ? agent.skills.join("\u3001") : "\u672A\u914D\u7F6E" }
      ],
      actionLabel: "\u67E5\u770B\u6210\u5458\u8BE6\u60C5 \u2192"
    };
  }
  function boardDisplay(state, entry) {
    return {
      kind: "board",
      id: entry.id,
      icon: "\u25A4",
      typeLabel: BOARD_KIND_LABEL[entry.kind] ?? entry.kind,
      title: entry.summary || "\u672A\u547D\u540D\u770B\u677F\u6761\u76EE",
      subtitle: entry.detail || "\u6682\u65E0\u6B63\u6587",
      statusLabel: entry.author.kind === "human" ? "\u4EBA\u7C7B\u53D1\u8A00" : "\u534F\u4F5C\u8BB0\u5F55",
      statusTone: entry.author.kind === "human" ? "human" : "info",
      facts: [
        { label: "\u4F5C\u8005", value: entry.author.name || "\u672A\u77E5" },
        { label: "\u65F6\u95F4", value: humanTime(entry.createdAt) },
        { label: "\u5173\u8054", value: `${entry.refs.taskIds.length + entry.refs.nodeIds.length + entry.refs.vulnIds.length} \u9879` }
      ],
      actionLabel: "\u67E5\u770B\u770B\u677F\u8BE6\u60C5 \u2192"
    };
  }
  function resolveEntity(state, kind, id) {
    switch (kind) {
      case "asset": {
        const asset = state.assets.get(id);
        return asset === void 0 ? null : assetDisplay(state, asset);
      }
      case "edge": {
        const exploration = state.exploration?.edges.find((candidate) => candidate.id === id);
        if (exploration !== void 0) return edgeDisplay(state, exploration);
        const relation = state.edges.get(id);
        if (relation === void 0) return null;
        const from = state.assets.get(relation.from)?.label || state.assets.get(relation.from)?.value || "\u672A\u77E5\u8D77\u70B9";
        const to = state.assets.get(relation.to)?.label || state.assets.get(relation.to)?.value || "\u672A\u77E5\u7EC8\u70B9";
        return {
          kind: "edge",
          id,
          icon: "\u2197",
          typeLabel: "\u8D44\u4EA7\u5173\u7CFB",
          title: `${from} \u2192 ${to}`,
          subtitle: relation.label || relation.type,
          statusLabel: "\u5DF2\u767B\u8BB0",
          statusTone: "info",
          facts: [{ label: "\u5173\u7CFB", value: relation.type }, { label: "\u521B\u5EFA", value: humanTime(relation.createdAt) }],
          actionLabel: "\u67E5\u770B\u5173\u7CFB\u8BE6\u60C5 \u2192"
        };
      }
      case "task": {
        const task = state.tasks.get(id);
        return task === void 0 ? null : taskDisplay(state, task);
      }
      case "finding": {
        const finding = state.findings.get(id);
        return finding === void 0 ? null : findingDisplay(state, finding);
      }
      case "trace": {
        const trace = state.traces.find((candidate) => candidate.id === id);
        return trace === void 0 ? null : traceDisplay(trace);
      }
      case "command": {
        const command = state.commands?.get(id);
        return command === void 0 ? null : commandDisplay(command);
      }
      case "agent": {
        const agent = state.agents.get(id);
        return agent === void 0 ? null : agentDisplay(state, agent);
      }
      case "board": {
        const entry = state.board.find((candidate) => candidate.id === id);
        return entry === void 0 ? null : boardDisplay(state, entry);
      }
    }
  }

  // src/client/components/GraphStage.tsx
  var ASSET_KINDS = ["all", "root", "domain", "ip", "cidr", "service", "url", "endpoint", "tech", "cert", "asset"];
  var EDGE_STATUSES = ["all", "candidate", "active", "known", "dead", "blocked"];
  function GraphStage({ state, store, t }) {
    const containerRef = useRef(null);
    const canvasRef = useRef(null);
    const rendererRef = useRef(null);
    const [labels, setLabels] = useState(() => store.getSnapshot().settings?.appearance?.labels ?? true);
    const [legendPos, setLegendPos] = useState(() => {
      try {
        const raw = window.localStorage.getItem(`venery.legend.pos.v2.${store.getSnapshot().projectId ?? ""}`);
        const parsed = raw === null ? null : JSON.parse(raw);
        return parsed !== null && typeof parsed.x === "number" && typeof parsed.y === "number" ? { x: parsed.x, y: parsed.y } : null;
      } catch {
        return null;
      }
    });
    const legendPosRef = useRef(null);
    const legendDragRef = useRef(null);
    const legendDraggedRef = useRef(false);
    const [legendCollapsed, setLegendCollapsed] = useState(() => {
      try {
        return window.localStorage.getItem("venery.legend.collapsed") === "1";
      } catch {
        return false;
      }
    });
    const [showArchived, setShowArchived] = useState(false);
    const [collapsed, setCollapsed] = useState(() => {
      try {
        const raw = window.localStorage.getItem(`venery.fold.${store.getSnapshot().projectId ?? ""}`);
        return new Set(raw === null ? [] : JSON.parse(raw));
      } catch {
        return /* @__PURE__ */ new Set();
      }
    });
    const [highlightKind, setHighlightKind] = useState(() => {
      try {
        return window.localStorage.getItem(`venery.highlight.${store.getSnapshot().projectId ?? ""}.${store.getSnapshot().view}`);
      } catch {
        return null;
      }
    });
    const [stats, setStats] = useState({ mode: "assets", nodes: 0, realNodes: 0, candidateCards: 0, edges: 0, alpha: 0, candidateActions: 0, activeActions: 0, knownActions: 0, deadActions: 0, blockedActions: 0, frontier: 0, findings: 0, affectedAssets: 0, unboundFindings: 0 });
    const [menu, setMenu] = useState(null);
    const fittedRef = useRef(false);
    const lastViewRef = useRef(null);
    const projectIdRef = useRef(state.projectId);
    const pendingSnapshotRef = useRef(null);
    const lastAssetCountRef = useRef(0);
    const previousViewRef = useRef(state.view);
    useEffect(() => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (canvas === null || container === null) return;
      projectIdRef.current = state.projectId;
      const renderer = new GraphCanvas(canvas, {
        onSelect: (kind, id) => {
          store.select(kind === "edge" ? { kind: "edge", id } : { kind: "asset", id });
          setMenu(null);
        },
        onClear: () => {
          const selected2 = store.getSnapshot().selected;
          if (selected2?.kind === "asset" || selected2?.kind === "edge") store.select(null);
          setMenu(null);
        },
        onContextMenu: (kind, id, x, y) => {
          setMenu({ kind, id, x, y });
          store.select(kind === "edge" ? { kind: "edge", id } : { kind: "asset", id });
        },
        onStats: (next) => setStats(next)
      });
      rendererRef.current = renderer;
      try {
        const key = `venery.graph.${state.projectId ?? ""}.${store.getSnapshot().view}`;
        const raw = window.localStorage.getItem(key);
        if (raw !== null) pendingSnapshotRef.current = JSON.parse(raw);
      } catch {
      }
      const observer = new ResizeObserver(() => {
        const rect2 = container.getBoundingClientRect();
        renderer.resize(rect2.width, rect2.height, window.devicePixelRatio || 1);
      });
      observer.observe(container);
      const rect = container.getBoundingClientRect();
      renderer.resize(rect.width, rect.height, window.devicePixelRatio || 1);
      return () => {
        try {
          const snapshot = renderer.snapshot();
          const view = snapshot.mode;
          window.localStorage.setItem(`venery.graph.${projectIdRef.current ?? ""}.${view}`, JSON.stringify(snapshot));
        } catch {
        }
        observer.disconnect();
        renderer.dispose();
        rendererRef.current = null;
      };
    }, [state.projectId]);
    const hiddenIds = useMemo(() => {
      const hidden = /* @__PURE__ */ new Set();
      if (collapsed.size === 0) return hidden;
      const outgoing = /* @__PURE__ */ new Map();
      for (const edge of state.edges.values()) {
        const list = outgoing.get(edge.from) ?? [];
        list.push(edge.to);
        outgoing.set(edge.from, list);
      }
      for (const folded of collapsed) {
        const queue = [...outgoing.get(folded) ?? []];
        while (queue.length > 0) {
          const id = queue.shift();
          if (id === void 0 || hidden.has(id)) continue;
          hidden.add(id);
          queue.push(...outgoing.get(id) ?? []);
        }
      }
      return hidden;
    }, [collapsed, state.edges]);
    const visibleAssets = useMemo(() => [...state.assets.values()].filter((asset) => !hiddenIds.has(asset.id) && (showArchived || asset.archived !== true)), [state.assets, hiddenIds, showArchived]);
    const visibleEdges = useMemo(() => {
      const ids = new Set(visibleAssets.map((asset) => asset.id));
      return [...state.edges.values()].filter((edge) => ids.has(edge.from) && ids.has(edge.to));
    }, [state.edges, visibleAssets]);
    useEffect(() => {
      try {
        window.localStorage.setItem(`venery.fold.${state.projectId ?? ""}`, JSON.stringify([...collapsed]));
      } catch {
      }
    }, [collapsed, state.projectId]);
    useEffect(() => {
      const renderer = rendererRef.current;
      if (renderer === null) return;
      renderer.setData({
        mode: state.view,
        assets: visibleAssets,
        edges: visibleEdges,
        exploration: state.exploration,
        assetKind: state.filters.assetKind,
        explorationStatus: state.filters.explorationStatus,
        search: state.filters.graphQuery,
        selectedId: state.selected?.id ?? null,
        highlightKind,
        foldedIds: [...collapsed],
        vulnAssetIds: [...new Set([...state.findings.values()].map((finding) => finding.assetId).filter((id) => id.length > 0))],
        vulnCounts: Object.fromEntries([...state.findings.values()].reduce((rows, finding) => {
          if (finding.assetId.length > 0) {
            const existing = rows.find(([id]) => id === finding.assetId);
            if (existing !== void 0) existing[1] += 1;
            else rows.push([finding.assetId, 1]);
          }
          return rows;
        }, [])),
        findingCount: state.findings.size,
        unboundFindingCount: [...state.findings.values()].filter((finding) => finding.assetId.length === 0).length,
        maxInlineCandidates: state.settings?.exploration.maxInlineCandidatesPerNode ?? 5
      });
      if (pendingSnapshotRef.current !== null && pendingSnapshotRef.current.mode === state.view) {
        if (renderer.restore(pendingSnapshotRef.current)) fittedRef.current = true;
        pendingSnapshotRef.current = null;
      }
      const hasData = state.view === "assets" ? state.assets.size > 0 : state.exploration !== null && state.exploration.nodes.length > 0;
      if (lastViewRef.current !== state.view) {
        lastViewRef.current = state.view;
        fittedRef.current = false;
      }
      if (hasData && !fittedRef.current) {
        fittedRef.current = true;
        renderer.fit();
      } else if (state.view === "assets" && (lastAssetCountRef.current ?? 0) > 0 && state.assets.size > (lastAssetCountRef.current ?? 0) * 1.25 + 6) {
        renderer.fit();
      }
      if (state.view === "assets") lastAssetCountRef.current = state.assets.size;
    }, [state.view, visibleAssets, visibleEdges, state.exploration, state.filters.assetKind, state.filters.explorationStatus, state.filters.graphQuery, state.selected, state.seq, highlightKind, collapsed]);
    useEffect(() => {
      try {
        const raw = window.localStorage.getItem(`venery.legend.pos.v2.${state.projectId ?? ""}`);
        const parsed = raw === null ? null : JSON.parse(raw);
        if (parsed !== null && typeof parsed.x === "number" && typeof parsed.y === "number") setLegendPos({ x: parsed.x, y: parsed.y });
        else setLegendPos(null);
        legendPosRef.current = parsed !== null && typeof parsed.x === "number" && typeof parsed.y === "number" ? { x: parsed.x, y: parsed.y } : null;
      } catch {
      }
    }, [state.projectId]);
    useEffect(() => {
      rendererRef.current?.setLabels(labels);
    }, [labels]);
    useEffect(() => {
      try {
        window.localStorage.setItem("venery.legend.collapsed", legendCollapsed ? "1" : "0");
      } catch {
      }
    }, [legendCollapsed]);
    useEffect(() => {
      if (state.selected?.kind !== "asset") return;
      const id = window.requestAnimationFrame(() => rendererRef.current?.ensureSelectedVisible());
      return () => window.cancelAnimationFrame(id);
    }, [state.selected, state.view]);
    useEffect(() => {
      try {
        const key = `venery.highlight.${state.projectId ?? ""}.${state.view}`;
        if (highlightKind === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, highlightKind);
      } catch {
      }
    }, [highlightKind, state.projectId, state.view]);
    useEffect(() => {
      try {
        setHighlightKind(window.localStorage.getItem(`venery.highlight.${state.projectId ?? ""}.${state.view}`));
      } catch {
        setHighlightKind(null);
      }
    }, [state.projectId, state.view]);
    useEffect(() => {
      if (highlightKind === null) return;
      if (state.view === "assets") {
        if (highlightKind !== "__vuln__" && ![...state.assets.values()].some((asset) => asset.kind === highlightKind)) setHighlightKind(null);
      } else if (highlightKind !== "action" && !(state.exploration?.nodes.some((node) => node.kind === highlightKind) ?? false)) {
        setHighlightKind(null);
      }
    }, [highlightKind, state.view, state.assets, state.exploration]);
    useEffect(() => {
      if (previousViewRef.current === state.view) return;
      previousViewRef.current = state.view;
      const selected2 = store.getSnapshot().selected;
      if (selected2?.kind === "asset" || selected2?.kind === "edge") store.select(null);
      setMenu(null);
    }, [state.view, store]);
    useEffect(() => {
      const appearance = state.settings?.appearance;
      if (appearance === void 0) return;
      setLabels(appearance.labels);
      rendererRef.current?.setMinimap(appearance.minimap);
      rendererRef.current?.setAnimationMode(appearance.graphAnimation ?? "full");
      rendererRef.current?.setEdgeFlowDots(appearance.edgeFlowDots ?? true);
    }, [state.settings?.appearance]);
    useEffect(() => {
      const close = () => setMenu(null);
      window.addEventListener("click", close);
      window.addEventListener("scroll", close, true);
      return () => {
        window.removeEventListener("click", close);
        window.removeEventListener("scroll", close, true);
      };
    }, []);
    const selected = state.selected;
    const detail = selected === null || selected.kind !== "asset" && selected.kind !== "edge" ? null : selected.kind === "asset" ? h(AssetDetail, { state, store, t, id: selected.id }) : h(EdgeDetail, { state, store, t, id: selected.id });
    const exploration = state.exploration;
    const activeTasks = state.view === "exploration" ? [...state.tasks.values()].filter((task) => ["approved", "ready", "running", "review"].includes(task.status)).sort((a, b) => a.createdAt - b.createdAt).slice(0, 4) : [];
    const frontier = exploration === null ? [] : exploration.frontier.map((id) => exploration.edges.find((edge) => edge.id === id)).filter((edge) => edge !== void 0).sort((a, b) => b.utility - a.utility).slice(0, 6);
    return h(
      "section",
      { className: "v-graph", "aria-label": state.view === "assets" ? t("view.assets") : t("view.exploration") },
      h(
        "div",
        { className: "v-toolbar" },
        h(
          "div",
          { className: "v-group" },
          h(Button, { label: t("graph.zoomIn"), title: t("graph.zoomIn"), leadingIcon: null, size: "sm", disabled: stats.nodes === 0, disabledReason: "\u753B\u5E03\u8FD8\u6CA1\u6709\u8282\u70B9\uFF0C\u65E0\u6CD5\u7F29\u653E", onClick: () => rendererRef.current?.zoom(1.2) }),
          h(Button, { label: t("graph.zoomOut"), title: t("graph.zoomOut"), size: "sm", disabled: stats.nodes === 0, disabledReason: "\u753B\u5E03\u8FD8\u6CA1\u6709\u8282\u70B9\uFF0C\u65E0\u6CD5\u7F29\u653E", onClick: () => rendererRef.current?.zoom(1 / 1.2) }),
          h(Button, { label: t("graph.fit"), title: t("graph.fit"), size: "sm", disabled: stats.nodes === 0, disabledReason: "\u753B\u5E03\u8FD8\u6CA1\u6709\u8282\u70B9\uFF0C\u65E0\u6CD5\u9002\u914D\u89C6\u56FE", onClick: () => rendererRef.current?.fit() }),
          h(Button, {
            label: "\u91CD\u65B0\u6392\u5E03",
            title: "\u91CD\u65B0\u6392\u5E03",
            size: "sm",
            disabled: stats.nodes === 0,
            disabledReason: "\u753B\u5E03\u8FD8\u6CA1\u6709\u8282\u70B9\uFF0C\u65E0\u6CD5\u91CD\u65B0\u6392\u5E03",
            onClick: () => {
              rendererRef.current?.reheat();
              window.setTimeout(() => rendererRef.current?.fit(), 320);
            }
          }),
          h(Button, { label: t("graph.fullscreen"), title: t("graph.fullscreen"), size: "sm", leadingIcon: null, onClick: () => store.setFullscreen(!state.fullscreen) })
        ),
        h(
          "div",
          { className: "v-group", style: { flex: "1 1 200px", minWidth: "160px" } },
          h(TextInput, {
            value: state.filters.graphQuery,
            onChange: (value) => store.setFilters({ graphQuery: value }),
            placeholder: t("graph.search"),
            ariaLabel: t("graph.search")
          })
        ),
        state.view === "assets" ? h("select", {
          className: "v-select",
          style: { width: "128px" },
          value: state.filters.assetKind,
          title: t("graph.filterKind"),
          "aria-label": t("graph.filterKind"),
          onChange: (event) => store.setFilters({ assetKind: event.target.value })
        }, ASSET_KINDS.map((kind) => h("option", { key: kind, value: kind }, kind === "all" ? "\u5168\u90E8\u7C7B\u578B" : assetKindLabel(kind)))) : h("select", {
          className: "v-select",
          style: { width: "128px" },
          value: state.filters.explorationStatus,
          title: t("graph.filterStatus"),
          "aria-label": t("graph.filterStatus"),
          onChange: (event) => store.setFilters({ explorationStatus: event.target.value })
        }, EDGE_STATUSES.map((status) => h("option", { key: status, value: status }, status === "all" ? "\u5168\u90E8\u72B6\u6001" : explorationStatusLabel(status)))),
        h(
          "label",
          { className: "v-chip", title: t("graph.labels") },
          h("input", {
            type: "checkbox",
            checked: labels,
            "aria-label": t("graph.labels"),
            onChange: (event) => setLabels(event.target.checked)
          }),
          t("graph.labels")
        ),
        state.view === "exploration" ? h(Button, {
          label: t("graph.dispatch"),
          title: exploration?.frontier.length === 0 ? "\u5F53\u524D\u6CA1\u6709\u53EF\u6267\u884C\u7684\u63A2\u7D22\u52A8\u4F5C\uFF0C\u8BF7\u5148\u53D1\u73B0\u65B0\u8D44\u4EA7\u6216\u6279\u51C6\u8BA1\u5212\u3002" : `${exploration?.frontier.length ?? 0} \u6761\u53EF\u6267\u884C\u63A2\u7D22\u52A8\u4F5C`,
          onClick: () => {
            void store.explorationNext();
          },
          variant: "primary",
          state: {
            visible: true,
            enabled: (exploration?.frontier.length ?? 0) > 0 && state.mission?.status === "running" && state.runtime.status !== "paused",
            loading: state.pending.has("exploration.next"),
            disabledReason: exploration?.frontier.length === 0 ? "\u5F53\u524D\u6CA1\u6709\u53EF\u6267\u884C\u7684\u63A2\u7D22\u52A8\u4F5C\uFF0C\u8BF7\u5148\u53D1\u73B0\u65B0\u8D44\u4EA7\u6216\u6279\u51C6\u8BA1\u5212\u3002" : state.runtime.status === "paused" ? "\u56E2\u961F\u5DF2\u6682\u505C\uFF0C\u7EE7\u7EED\u540E\u624D\u80FD\u6D3E\u53D1\u4EFB\u52A1\u3002" : "Mission \u5C1A\u672A\u8FD0\u884C\uFF0C\u8BF7\u5148\u6279\u51C6\u8BA1\u5212\u3002"
          }
        }) : null
      ),
      h(
        "div",
        { className: "v-graph-body", ref: containerRef },
        h("div", { className: "v-graph-sweep", "aria-hidden": "true" }),
        h("canvas", {
          className: "v-canvas",
          ref: canvasRef,
          "aria-label": state.view === "assets" ? t("view.assets") : t("view.exploration"),
          role: "img",
          tabIndex: 0,
          onKeyDown: (event) => {
            if (event.key === "ArrowRight" || event.key === "ArrowDown") {
              event.preventDefault();
              rendererRef.current?.selectRelative(1);
            } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
              event.preventDefault();
              rendererRef.current?.selectRelative(-1);
            } else if (event.key === "ContextMenu" || event.shiftKey === true && event.key === "F10") {
              if (rendererRef.current?.openContextForSelected() === true) event.preventDefault();
            }
          }
        }),
        (state.view === "assets" ? state.assets.size === 0 : explorationEmpty(exploration)) ? h("div", { className: "v-graph-empty" }, h("strong", null, state.view === "assets" ? "\u8FD8\u6CA1\u6709\u767B\u8BB0\u8D44\u4EA7" : "\u8FD8\u6CA1\u6709\u63A2\u7D22\u8282\u70B9"), h("span", null, state.view === "assets" ? "\u4FE1\u606F\u6536\u96C6\u4E13\u5458\u6267\u884C DNS\u3001\u7AEF\u53E3\u6216\u6307\u7EB9\u4EFB\u52A1\u540E\uFF0C\u8D44\u4EA7\u4F1A\u51FA\u73B0\u5728\u8FD9\u91CC\u3002" : "\u6279\u51C6\u8BA1\u5212\u540E\uFF0C\u4EFB\u52A1\u548C\u53EF\u6267\u884C\u52A8\u4F5C\u4F1A\u51FA\u73B0\u5728\u63A2\u7D22\u56FE\u4E2D\u3002")) : null,
        state.view === "exploration" && (exploration !== null || activeTasks.length > 0) ? h(
          "div",
          { className: "v-graph-marquee", role: "status", "aria-label": "\u63A2\u7D22\u76EE\u6807\u4E0E\u5F53\u524D\u4EFB\u52A1" },
          h(
            "div",
            { className: "v-marquee-track" },
            h(
              "span",
              { className: "v-marquee-content" },
              h("span", { className: "v-marquee-label" }, "\u63A2\u7D22\u76EE\u6807"),
              h("span", null, exploration?.goal.text || "\u5C1A\u672A\u8BBE\u7F6E\u63A2\u7D22\u76EE\u6807"),
              exploration?.goal.status === "reached" ? h("em", { className: "v-marquee-state", "data-tone": "success" }, "\u5DF2\u8FBE\u6210") : null,
              exploration?.goal.status === "blocked" ? h("em", { className: "v-marquee-state", "data-tone": "danger" }, "\u5DF2\u963B\u65AD") : null,
              exploration?.termination !== null && exploration?.termination !== void 0 ? h("span", { className: "v-marquee-muted" }, `\u72B6\u6001\uFF1A${TERMINATION_LABEL[exploration.termination] ?? exploration.termination}`) : null,
              h("i", { className: "v-marquee-sep" }),
              h("span", { className: "v-marquee-label" }, "\u5F53\u524D\u4EFB\u52A1"),
              activeTasks.length === 0 ? h("span", { className: "v-marquee-muted" }, "\u6682\u65E0\u8FDB\u884C\u4E2D\u7684\u4EFB\u52A1") : activeTasks.map((task) => h(
                "span",
                { key: task.id, className: "v-marquee-task" },
                h("b", null, roleLabel(task.role)),
                task.title,
                h("em", null, TASK_STATUS_LABEL[task.status] ?? task.status)
              ))
            ),
            h(
              "span",
              { className: "v-marquee-content", "aria-hidden": "true" },
              h("span", { className: "v-marquee-label" }, "\u63A2\u7D22\u76EE\u6807"),
              h("span", null, exploration?.goal.text || "\u5C1A\u672A\u8BBE\u7F6E\u63A2\u7D22\u76EE\u6807"),
              exploration?.goal.status === "reached" ? h("em", { className: "v-marquee-state", "data-tone": "success" }, "\u5DF2\u8FBE\u6210") : null,
              exploration?.goal.status === "blocked" ? h("em", { className: "v-marquee-state", "data-tone": "danger" }, "\u5DF2\u963B\u65AD") : null,
              exploration?.termination !== null && exploration?.termination !== void 0 ? h("span", { className: "v-marquee-muted" }, `\u72B6\u6001\uFF1A${TERMINATION_LABEL[exploration.termination] ?? exploration.termination}`) : null,
              h("i", { className: "v-marquee-sep" }),
              h("span", { className: "v-marquee-label" }, "\u5F53\u524D\u4EFB\u52A1"),
              activeTasks.length === 0 ? h("span", { className: "v-marquee-muted" }, "\u6682\u65E0\u8FDB\u884C\u4E2D\u7684\u4EFB\u52A1") : activeTasks.map((task) => h(
                "span",
                { key: `dup-${task.id}`, className: "v-marquee-task" },
                h("b", null, roleLabel(task.role)),
                task.title,
                h("em", null, TASK_STATUS_LABEL[task.status] ?? task.status)
              ))
            )
          )
        ) : null,
        state.view === "exploration" && frontier.length > 0 && detail === null ? h(
          "div",
          { className: "v-frontier", "aria-label": "frontier queue" },
          h("div", { className: "v-frontier-head" }, "\u524D\u6CBF\u961F\u5217 \xB7 \u6548\u7528\u6392\u5E8F"),
          frontier.map((edge) => h(
            "button",
            {
              key: edge.id,
              type: "button",
              className: "v-frontier-item",
              "data-active": state.selected?.id === edge.id ? "true" : "false",
              title: `${actionText(edge)}
\u98CE\u9669 ${edge.risk}/5 \xB7 \u4FE1\u606F\u6536\u76CA ${edge.infoGain}/5 \xB7 \u7F6E\u4FE1\u5EA6 ${Math.round(edge.confidence * 100)}%`,
              onClick: () => store.select({ kind: "edge", id: edge.id })
            },
            h("span", { className: "v-frontier-rank" }, edge.utility.toFixed(2)),
            h("span", { className: "v-frontier-name" }, actionText(edge)),
            h("span", { className: "v-frontier-bar" }, h("i", { style: { width: `${Math.round(Math.min(1, Math.max(0, (edge.utility + 0.6) / 1.2)) * 100)}%` } })),
            h("span", { className: "v-frontier-risk", "data-risk": edge.risk }, `\u98CE\u9669${edge.risk}`)
          ))
        ) : null,
        h(
          "div",
          { className: "v-graph-controls", role: "group", "aria-label": "\u753B\u5E03\u63A7\u5236" },
          h("button", { type: "button", title: stats.nodes === 0 ? "\u753B\u5E03\u8FD8\u6CA1\u6709\u8282\u70B9\uFF0C\u65E0\u6CD5\u7F29\u653E" : "\u653E\u5927", disabled: stats.nodes === 0, onClick: () => rendererRef.current?.zoom(1.2) }, "\uFF0B"),
          h("button", { type: "button", title: stats.nodes === 0 ? "\u753B\u5E03\u8FD8\u6CA1\u6709\u8282\u70B9\uFF0C\u65E0\u6CD5\u7F29\u653E" : "\u7F29\u5C0F", disabled: stats.nodes === 0, onClick: () => rendererRef.current?.zoom(1 / 1.2) }, "\uFF0D"),
          h("button", { type: "button", title: stats.nodes === 0 ? "\u753B\u5E03\u8FD8\u6CA1\u6709\u8282\u70B9\uFF0C\u65E0\u6CD5\u9002\u914D\u89C6\u56FE" : "\u9002\u914D\u89C6\u56FE", disabled: stats.nodes === 0, onClick: () => rendererRef.current?.fit() }, "\u2922"),
          h("button", { type: "button", title: stats.nodes === 0 ? "\u753B\u5E03\u8FD8\u6CA1\u6709\u8282\u70B9\uFF0C\u65E0\u6CD5\u91CD\u65B0\u6392\u5E03" : "\u91CD\u65B0\u6392\u5E03", disabled: stats.nodes === 0, onClick: () => {
            rendererRef.current?.reheat();
            window.setTimeout(() => rendererRef.current?.fit(), 320);
          } }, "\u27F2"),
          collapsed.size > 0 ? h("button", { type: "button", title: "\u5C55\u5F00\u5168\u90E8\u6298\u53E0\u5B50\u6811", onClick: () => setCollapsed(/* @__PURE__ */ new Set()) }, "\u229E") : null,
          state.view === "assets" ? h("button", { type: "button", title: showArchived ? "\u9690\u85CF\u5F52\u6863\u8D44\u4EA7" : "\u663E\u793A\u5F52\u6863\u8D44\u4EA7", "data-active": showArchived ? "true" : "false", onClick: () => setShowArchived(!showArchived) }, "\u25A3") : null
        ),
        h(
          "div",
          {
            className: "v-graph-legend-panel",
            "aria-label": "\u56FE\u4F8B",
            "data-collapsed": legendCollapsed ? "true" : "false",
            style: legendPos === null ? { left: "12px", top: "46px" } : { left: `${legendPos.x}px`, top: `${legendPos.y}px`, right: "auto", bottom: "auto" }
          },
          h(
            "div",
            {
              className: "v-legend-head",
              onClick: () => {
                if (legendDraggedRef.current) {
                  legendDraggedRef.current = false;
                  return;
                }
                setLegendCollapsed(!legendCollapsed);
              },
              onPointerDown: (event) => {
                event.preventDefault();
                const rect = containerRef.current?.getBoundingClientRect();
                if (rect === void 0) return;
                const handle = event.currentTarget;
                handle?.setPointerCapture?.(event.pointerId);
                const panelRect = handle?.getBoundingClientRect();
                legendDragRef.current = { dx: event.clientX - (panelRect?.left ?? rect.left + 12), dy: event.clientY - (panelRect?.top ?? rect.top + 46), moved: false };
                const move = (moveEvent) => {
                  const drag = legendDragRef.current;
                  if (drag === null || rect === void 0) return;
                  const panel = handle;
                  const width = panel?.offsetWidth ?? 240;
                  const height = panel?.offsetHeight ?? 120;
                  const x = Math.max(4, Math.min(rect.width - width - 4, moveEvent.clientX - rect.left - drag.dx));
                  const y = Math.max(4, Math.min(rect.height - height - 4, moveEvent.clientY - rect.top - drag.dy));
                  if (Math.abs(moveEvent.clientX - event.clientX) + Math.abs(moveEvent.clientY - event.clientY) > 4) {
                    drag.moved = true;
                    legendDraggedRef.current = true;
                  }
                  legendPosRef.current = { x, y };
                  setLegendPos({ x, y });
                };
                const up = () => {
                  if (event.pointerId !== void 0) handle?.releasePointerCapture?.(event.pointerId);
                  legendDragRef.current = null;
                  window.removeEventListener("pointermove", move);
                  window.removeEventListener("pointerup", up);
                  window.removeEventListener("pointercancel", up);
                  if (legendPosRef.current !== null && legendDraggedRef.current) {
                    try {
                      window.localStorage.setItem(`venery.legend.pos.v2.${state.projectId ?? ""}`, JSON.stringify(legendPosRef.current));
                    } catch {
                    }
                  }
                };
                window.addEventListener("pointermove", move);
                window.addEventListener("pointerup", up);
                window.addEventListener("pointercancel", up);
              },
              role: "button",
              title: legendCollapsed ? "\u5C55\u5F00\u56FE\u4F8B" : "\u6298\u53E0\u56FE\u4F8B"
            },
            h("span", null, "\u56FE\u4F8B"),
            h("em", null, state.view === "assets" ? "\u8D44\u4EA7\u56FE\u8C31 \xB7 \u8282\u70B9\u7C7B\u578B" : "\u63A2\u7D22\u56FE \xB7 \u8282\u70B9 / \u52A8\u4F5C"),
            h("b", { className: "v-legend-toggle" }, legendCollapsed ? "\u5C55\u5F00 \u25B8" : "\u6298\u53E0 \u25BE")
          ),
          legendCollapsed ? null : h(
            "div",
            { className: "v-legend-body" },
            h("div", { className: "v-legend-stats" }, state.view === "assets" ? `\u8D44\u4EA7 ${visibleAssets.length} \xB7 \u5173\u7CFB ${stats.edges} \xB7 \u6F0F\u6D1E ${stats.findings}\uFF08\u5F71\u54CD\u8D44\u4EA7 ${stats.affectedAssets}\uFF0C\u672A\u7ED1\u5B9A ${stats.unboundFindings}\uFF09` : `\u771F\u5B9E\u8282\u70B9 ${stats.realNodes} \xB7 \u5019\u9009\u52A8\u4F5C ${stats.candidateActions} \xB7 \u524D\u6CBF ${stats.frontier} \xB7 \u6267\u884C\u4E2D ${stats.activeActions}`),
            h(
              "div",
              { className: "v-legend-types" },
              legendKinds(state).map((kind) => {
                const count = state.view === "assets" ? visibleAssets.filter((asset) => asset.kind === kind).length : kind === "action" ? stats.candidateActions : (state.exploration?.nodes ?? []).filter((node) => node.kind === kind).length;
                return h(
                  "button",
                  {
                    type: "button",
                    className: "v-legend-type",
                    key: kind,
                    "data-active": highlightKind === kind ? "true" : "false",
                    title: `\u70B9\u51FB\u9AD8\u4EAE/\u53D6\u6D88\u9AD8\u4EAE\u8BE5\u7C7B\u8282\u70B9\uFF08${count}\uFF09`,
                    onClick: () => setHighlightKind(highlightKind === kind ? null : kind)
                  },
                  h("i", { style: { background: ASSET_KIND_COLOR[kind] ?? "#22d3ee" } }, ASSET_ICON[kind] ?? "\u25C6"),
                  kind === "action" ? "\u5019\u9009\u52A8\u4F5C" : assetKindLabel(kind),
                  h("em", null, String(count))
                );
              }),
              state.view === "assets" ? h("button", {
                type: "button",
                className: "v-legend-type",
                "data-active": highlightKind === "__vuln__" ? "true" : "false",
                title: "\u9AD8\u4EAE\u6240\u6709\u5E26\u6F0F\u6D1E\u7684\u8D44\u4EA7",
                onClick: () => setHighlightKind(highlightKind === "__vuln__" ? null : "__vuln__")
              }, h("i", { style: { background: "#fb7185" } }, "\u25C6"), "\u6F0F\u6D1E", h("em", null, String(state.findings.size))) : null
            ),
            state.view === "exploration" ? h(
              "div",
              { className: "v-legend-rels" },
              h("span", { className: "v-legend-caption" }, "\u8FB9 / \u52A8\u4F5C"),
              [["known", "\u5DF2\u8BC1\u5B9E"], ["active", "\u6267\u884C\u4E2D"], ["candidate", "\u5019\u9009"], ["dead", "\u6B7B\u8DEF"], ["blocked", "\u963B\u65AD"]].map(([status, label]) => h(
                "span",
                { key: status },
                h("b", { style: { background: EXPLORATION_STATUS_COLOR[status ?? ""] ?? "#94a3b8" } }),
                label
              ))
            ) : h(
              "div",
              { className: "v-legend-rels" },
              h("span", { className: "v-legend-caption" }, "\u5173\u7CFB\u8FB9"),
              h("span", null, h("b", { style: { background: "#38bdf8" } }), "\u8D44\u4EA7\u5173\u7CFB"),
              h("span", { className: "v-legend-note" }, `${stats.edges} \u6761\u8D44\u4EA7\u5173\u7CFB`)
            )
          )
        ),
        detail === null ? null : h(
          "div",
          {
            className: "v-graph-inspector",
            role: "dialog",
            "aria-label": state.selected?.kind === "edge" ? "\u63A2\u7D22\u8FB9\u8BE6\u60C5" : "\u8282\u70B9\u8BE6\u60C5"
          },
          h(
            "div",
            { className: "v-graph-modal-head" },
            h("span", null, state.selected?.kind === "edge" ? state.view === "assets" ? "\u8D44\u4EA7\u5173\u7CFB \xB7 \u53F3\u4E0A\u89D2" : "\u63A2\u7D22\u8FB9\u8BE6\u60C5 \xB7 \u53F3\u4E0A\u89D2" : "\u8282\u70B9\u8BE6\u60C5 \xB7 \u53F3\u4E0A\u89D2"),
            state.view === "assets" && state.selected?.kind === "asset" ? h(Button, {
              label: collapsed.has(state.selected.id) ? "\u5C55\u5F00" : "\u6298\u53E0\u5B50\u6811",
              variant: "ghost",
              title: "\u6298\u53E0/\u5C55\u5F00\u8BE5\u8282\u70B9\u7684\u4E0B\u6E38\u5B50\u6811",
              onClick: () => {
                const next = new Set(collapsed);
                if (next.has(state.selected.id)) next.delete(state.selected.id);
                else next.add(state.selected.id);
                setCollapsed(next);
              }
            }) : null,
            state.view === "assets" && collapsed.size > 0 ? h(Button, { label: "\u5168\u90E8\u5C55\u5F00", variant: "ghost", onClick: () => setCollapsed(/* @__PURE__ */ new Set()) }) : null,
            state.view === "assets" && state.selected?.kind === "asset" && state.capabilities.includes("asset.delete") ? (() => {
              const asset = state.assets.get(state.selected.id);
              if (asset === void 0) return null;
              return h(Button, {
                label: asset.archived === true ? "\u6062\u590D" : "\u5F52\u6863",
                variant: "ghost",
                title: asset.archived === true ? "\u6062\u590D\u8D44\u4EA7\u5230\u56FE\u4E2D" : "\u5F52\u6863\u8D44\u4EA7\u5E76\u4ECE\u9ED8\u8BA4\u56FE\u4E2D\u9690\u85CF",
                onClick: () => {
                  void store.archiveAsset(asset.id, asset.archived !== true);
                }
              });
            })() : null,
            h(Button, { label: "\u2715", variant: "ghost", title: "\u5173\u95ED", onClick: () => store.select(null) })
          ),
          detail
        )
      ),
      menu === null ? null : h(
        "div",
        {
          className: "v-context-menu",
          style: { left: `${Math.min(menu.x, window.innerWidth - 190)}px`, top: `${Math.min(menu.y, window.innerHeight - 220)}px` },
          role: "menu",
          onClick: (event) => event.stopPropagation()
        },
        menu.kind === "asset" ? AssetMenu({ state, store, t, id: menu.id }) : EdgeMenu({ state, store, t, id: menu.id })
      )
    );
  }
  function legendKinds(state) {
    const order = ["root", "domain", "ip", "cidr", "service", "url", "endpoint", "tech", "cert", "finding", "asset", "task"];
    if (state.view === "assets") {
      const present2 = new Set([...state.assets.values()].map((asset) => asset.kind));
      const kinds2 = order.filter((kind) => present2.has(kind));
      return kinds2.length > 0 ? kinds2 : ["root", "domain", "service", "url", "finding"];
    }
    const present = new Set((state.exploration?.nodes ?? []).map((node) => node.kind));
    const kinds = order.filter((kind) => present.has(kind));
    if ((state.exploration?.frontier.length ?? 0) > 0 || state.exploration?.edges.some((edge) => edge.status === "candidate") === true) kinds.push("action");
    return kinds.length > 0 ? kinds : ["root", "domain", "service", "url", "finding", "action"];
  }
  function explorationEmpty(exploration) {
    return exploration === null || exploration.nodes.length === 0 && exploration.edges.length === 0;
  }
  function AssetMenu({ state, store, t, id }) {
    const asset = state.assets.get(id);
    if (asset === void 0) return h("span", { className: "v-muted" }, t("common.unknown"));
    return [
      h("button", { key: "focus", type: "button", role: "menuitem", onClick: () => {
        store.select({ kind: "asset", id });
        store.clearToast();
      } }, t("graph.focus")),
      h("button", {
        key: "copy",
        type: "button",
        role: "menuitem",
        onClick: () => {
          const clipboard = navigator.clipboard;
          if (clipboard !== void 0) {
            void clipboard.writeText(asset.value).catch(() => void 0);
          }
        }
      }, `${t("common.copy")} ${asset.value.slice(0, 24)}`),
      h("button", {
        key: "delete",
        type: "button",
        role: "menuitem",
        disabled: !state.capabilities.includes("asset.delete"),
        title: state.capabilities.includes("asset.delete") ? t("graph.delete") : t("reason.permission"),
        onClick: () => {
          void store.deleteAsset(id, "human_deleted");
        }
      }, t("graph.delete"))
    ];
  }
  function EdgeMenu({ state, store, t, id }) {
    const edge = state.exploration?.edges.find((candidate) => candidate.id === id);
    if (edge === void 0) return h("span", { className: "v-muted" }, t("common.unknown"));
    const terminal = edge.status === "dead" || edge.status === "blocked";
    const canMark = state.capabilities.includes("exploration.mark") && !terminal;
    return [
      h("button", {
        key: "dead",
        type: "button",
        role: "menuitem",
        disabled: !canMark,
        title: canMark ? t("graph.markDead") : t("reason.permission"),
        onClick: () => {
          void store.explorationMark(id, "dead", "human_marked_dead");
        }
      }, "\u6807\u8BB0\u4E3A\u6B7B\u8DEF"),
      h("button", {
        key: "blocked",
        type: "button",
        role: "menuitem",
        disabled: !canMark,
        title: canMark ? t("graph.markBlocked") : t("reason.permission"),
        onClick: () => {
          void store.explorationMark(id, "blocked", "human_marked_blocked");
        }
      }, "\u6807\u8BB0\u4E3A\u963B\u65AD")
    ];
  }
  function AssetDetail({ state, store, t, id }) {
    const asset = state.assets.get(id);
    if (asset === void 0) {
      const node = state.exploration?.nodes.find((candidate) => candidate.id === id);
      if (node === void 0) return null;
      return h(
        "div",
        { className: "v-node-detail" },
        h("h4", null, node.label),
        h(
          "dl",
          { className: "v-kv" },
          h("dt", null, "\u7C7B\u578B"),
          h("dd", null, assetKindLabel(node.kind)),
          h("dt", null, "\u503C"),
          h("dd", null, node.value),
          h("dt", null, "\u72B6\u6001"),
          h("dd", null, explorationStatusLabel(node.status))
        )
      );
    }
    const findings = [...state.findings.values()].filter((finding) => finding.assetId === asset.id);
    const edges = [...state.edges.values()].filter((edge) => edge.from === asset.id || edge.to === asset.id);
    return h(
      "div",
      { className: "v-node-detail", role: "region", "aria-label": t("graph.detail") },
      h("h4", null, asset.label.length > 0 ? asset.label : asset.value),
      h(
        "dl",
        { className: "v-kv" },
        h("dt", null, "\u7C7B\u578B"),
        h("dd", null, assetKindLabel(asset.kind)),
        h("dt", null, "\u503C"),
        h("dd", null, asset.value),
        asset.ip === void 0 ? null : h("dt", null, "IP"),
        asset.ip === void 0 ? null : h("dd", null, asset.ip),
        asset.port === void 0 ? null : h("dt", null, "\u7AEF\u53E3"),
        asset.port === void 0 ? null : h("dd", null, `${asset.port}/${asset.proto ?? ""}`),
        asset.tech.length === 0 ? null : h("dt", null, "\u6280\u672F\u6808"),
        asset.tech.length === 0 ? null : h("dd", null, asset.tech.join(", "))
      ),
      findings.length > 0 ? h(
        "div",
        { style: { marginTop: "6px" } },
        h("div", { className: "v-label" }, t("findings.title")),
        findings.slice(0, 4).map((finding) => h("button", {
          key: finding.id,
          type: "button",
          className: "v-ref",
          onClick: () => store.select({ kind: "finding", id: finding.id })
        }, `${SEVERITY_LABEL[finding.severity] ?? finding.severity} \xB7 ${finding.title}`))
      ) : null,
      edges.length > 0 ? h(
        "div",
        { style: { marginTop: "6px" } },
        h("div", { className: "v-label" }, t("situation.edges")),
        h("div", { className: "v-entity-refs" }, edges.slice(0, 5).map((edge) => {
          const target = resolveEntity(state, "edge", edge.id);
          return h("button", { key: edge.id, type: "button", className: "v-ref", onClick: () => store.select({ kind: "edge", id: edge.id }) }, target?.title ?? edge.label);
        }))
      ) : null
    );
  }
  function EdgeDetail({ state, store, t, id }) {
    const edge = state.exploration?.edges.find((candidate) => candidate.id === id);
    if (edge === void 0) {
      const relation = state.edges.get(id);
      if (relation === void 0) return null;
      return h(
        "div",
        { className: "v-node-detail", role: "region", "aria-label": "\u8D44\u4EA7\u5173\u7CFB" },
        h("h4", null, relation.label.length > 0 ? relation.label : relation.type),
        h(
          "dl",
          { className: "v-kv" },
          h("dt", null, "\u5173\u7CFB"),
          h("dd", null, relation.label || relation.type),
          h("dt", null, "\u8D77\u70B9"),
          h("dd", null, state.assets.get(relation.from)?.label || state.assets.get(relation.from)?.value || "\u672A\u77E5\u8D77\u70B9"),
          h("dt", null, "\u7EC8\u70B9"),
          h("dd", null, state.assets.get(relation.to)?.label || state.assets.get(relation.to)?.value || "\u672A\u77E5\u7EC8\u70B9"),
          relation.commandId.length === 0 ? null : h("dt", null, "\u547D\u4EE4"),
          relation.commandId.length === 0 ? null : h("dd", null, resolveEntity(state, "command", relation.commandId)?.title ?? "\u6267\u884C\u8BB0\u5F55")
        )
      );
    }
    const terminal = edge.status === "dead" || edge.status === "blocked";
    const canMark = state.capabilities.includes("exploration.mark") && !terminal;
    const relatedTask = terminal ? [...state.tasks.values()].find((task) => task.explorationEdgeId === edge.id && (task.status === "blocked" || task.status === "failed")) : void 0;
    return h(
      "div",
      { className: "v-node-detail", role: "region", "aria-label": "\u63A2\u7D22\u8FB9\u8BE6\u60C5" },
      h("h4", null, actionText(edge)),
      h(
        "dl",
        { className: "v-kv" },
        h("dt", null, "\u72B6\u6001"),
        h("dd", null, explorationStatusLabel(edge.status)),
        h("dt", null, "\u8D77\u70B9"),
        h("dd", null, state.exploration?.nodes.find((node) => node.id === edge.from)?.label ?? "\u672A\u77E5\u8D77\u70B9"),
        h("dt", null, "\u7EC8\u70B9"),
        h("dd", null, state.exploration?.nodes.find((node) => node.id === edge.to)?.label ?? "\u5F85\u53D1\u73B0\u76EE\u6807"),
        h("dt", null, "\u98CE\u9669"),
        h("dd", null, `${edge.risk}/5`),
        h("dt", null, "\u6548\u7528"),
        h("dd", null, edge.utility.toFixed(2)),
        h("dt", null, "\u4FE1\u606F\u6536\u76CA"),
        h("dd", null, `${edge.infoGain}/5`),
        h("dt", null, "\u7F6E\u4FE1\u5EA6"),
        h("dd", null, `${Math.round(edge.confidence * 100)}%`),
        edge.note.length === 0 ? null : h("dt", null, "\u8BF4\u660E"),
        edge.note.length === 0 ? null : h("dd", { className: "v-muted" }, edge.note),
        edge.commandIds.length === 0 ? null : h("dt", null, "\u547D\u4EE4"),
        edge.commandIds.length === 0 ? null : h("dd", null, edge.commandIds.map((commandId) => resolveEntity(state, "command", commandId)?.title ?? commandId).join("\u3001"))
      ),
      h(
        "div",
        { className: "v-task-actions", style: { marginTop: "6px" } },
        relatedTask !== void 0 && state.capabilities.includes("task.reopen") ? h(Button, { label: "\u91CD\u5F00\u5173\u8054\u4EFB\u52A1", onClick: () => {
          void store.reopenTask(relatedTask.id, "human_reopen_edge");
        }, variant: "primary" }) : null,
        h(Button, { label: "\u6B7B\u8DEF", onClick: () => {
          void store.explorationMark(id, "dead", "human_marked_dead");
        }, variant: "ghost", disabled: !canMark, disabledReason: !canMark ? t("reason.permission") : null })
      )
    );
  }

  // src/client/components/RightPanel.tsx
  var SEVERITIES = ["all", "critical", "high", "medium", "low", "info"];
  var FINDING_STATUSES = ["all", "open", "verified", "false-positive", "fixed"];
  var BOARD_KINDS = ["decision", "fact", "finding", "technique", "blocker", "handoff", "plan", "question", "answer", "meeting", "note"];
  var SEVERITY_LABEL2 = { critical: "\u4E25\u91CD", high: "\u9AD8\u5371", medium: "\u4E2D\u5371", low: "\u4F4E\u5371", info: "\u4FE1\u606F" };
  function RightPanel({ state, store, t }) {
    const [top, setTop] = useState(() => {
      try {
        const raw = Number(window.localStorage.getItem("venery.right.split"));
        return Number.isFinite(raw) && raw >= 20 && raw <= 80 ? raw : 52;
      } catch {
        return 52;
      }
    });
    const dragRef = useRef(null);
    const persist = (value) => {
      setTop(value);
      try {
        window.localStorage.setItem("venery.right.split", String(value));
      } catch {
      }
    };
    const startResize = (event) => {
      event.preventDefault();
      const parent = event.currentTarget.parentElement;
      const height = parent?.getBoundingClientRect().height ?? 600;
      dragRef.current = { startY: event.clientY, startPct: top, height };
      const move = (moveEvent) => {
        const drag = dragRef.current;
        if (drag === null) return;
        const next = Math.max(20, Math.min(80, drag.startPct + (moveEvent.clientY - drag.startY) / drag.height * 100));
        persist(Math.round(next));
      };
      const up = () => {
        dragRef.current = null;
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    };
    return h(
      "aside",
      { className: "v-panel v-right", "aria-label": "\u6F0F\u6D1E\u4E0E\u770B\u677F" },
      h(
        "div",
        { className: "v-right-split" },
        h("div", { className: "v-right-section", style: { height: `${top}%` } }, h(FindingsPanel, { state, store, t })),
        h("div", {
          className: "v-right-splitter",
          role: "separator",
          "aria-orientation": "horizontal",
          "aria-label": "\u62D6\u52A8\u8C03\u6574\u6F0F\u6D1E/\u770B\u677F\u6BD4\u4F8B\uFF0C\u53CC\u51FB\u590D\u4F4D",
          title: "\u62D6\u52A8\u8C03\u6574\u6F0F\u6D1E/\u770B\u677F\u6BD4\u4F8B\uFF0C\u53CC\u51FB\u590D\u4F4D",
          onPointerDown: startResize,
          onDoubleClick: () => persist(52)
        }, h("i", null)),
        h("div", { className: "v-right-section v-board-section", style: { flex: "1 1 0", minHeight: 0 } }, h(BoardPanel, { state, store, t }))
      )
    );
  }
  function FindingsPanel({ state, store, t }) {
    const findings = filteredFindings(state);
    return h(
      Fragment,
      null,
      h(
        "div",
        { style: { display: "flex", flexDirection: "column", minHeight: 0, flex: 1 } },
        h(
          "div",
          { className: "v-panel-head v-finding-tools" },
          h("span", { className: "v-board-label" }, `\u6F0F\u6D1E ${findings.length}`),
          h(
            "div",
            { className: "v-inline" },
            h("select", {
              className: "v-select",
              value: state.filters.severity,
              "aria-label": t("findings.severity"),
              title: t("findings.severity"),
              onChange: (event) => store.setFilters({ severity: event.target.value })
            }, SEVERITIES.map((severity) => h("option", { key: severity, value: severity }, severity === "all" ? "\u5168\u90E8\u4E25\u91CD\u5EA6" : SEVERITY_LABEL2[severity] ?? severity))),
            h("select", {
              className: "v-select",
              value: state.filters.findingStatus,
              "aria-label": t("findings.status"),
              title: t("findings.status"),
              onChange: (event) => store.setFilters({ findingStatus: event.target.value })
            }, FINDING_STATUSES.map((status) => h("option", { key: status, value: status }, status === "all" ? "\u5168\u90E8\u72B6\u6001" : statusText(t, status))))
          )
        ),
        h(
          "div",
          { className: "v-scroll" },
          findings.length === 0 ? h(Empty, { text: t("findings.empty") }) : h(
            "div",
            { className: "v-list" },
            findings.map((finding) => h(
              "div",
              {
                key: finding.id,
                className: "v-card",
                "data-clickable": "true",
                role: "button",
                tabIndex: 0,
                "aria-label": finding.title,
                onClick: () => store.select({ kind: "finding", id: finding.id }),
                onKeyDown: (event) => {
                  if (event.key === "Enter") store.select({ kind: "finding", id: finding.id });
                }
              },
              h(
                "div",
                { className: "v-card-head" },
                h(Badge, { text: SEVERITY_LABEL2[finding.severity] ?? finding.severity, severity: finding.severity }),
                h("span", { className: "v-card-title", style: { flex: 1 } }, finding.title),
                h(Badge, { text: statusText(t, finding.status), status: finding.status })
              ),
              h(
                "div",
                { className: "v-card-context" },
                `\u5F71\u54CD\u8D44\u4EA7\uFF1A${finding.assetId.length === 0 ? "\u672A\u7ED1\u5B9A\u8D44\u4EA7" : state.assets.get(finding.assetId)?.value ?? "\u8BE5\u5173\u8054\u5BF9\u8C61\u5DF2\u88AB\u5220\u9664"} \xB7 \u7C7B\u578B\uFF1A${finding.type}`
              ),
              h(
                "div",
                { className: "v-card-meta" },
                finding.cve.length > 0 ? finding.cve : "\u65E0 CVE",
                ` \xB7 \u8BC1\u636E ${finding.commandIds.length} \u6761 \xB7 \u66F4\u65B0\u4E8E ${humanTime(finding.updatedAt)}`
              ),
              h("div", { className: "v-detail-cta" }, "\u67E5\u770B\u8BE6\u60C5 \u2192")
            ))
          )
        )
      )
    );
  }
  function BoardPanel({ state, store, t }) {
    const entries = filteredBoard(state);
    const [kind, setKind] = useState("decision");
    const [summary, setSummary] = useState("");
    const [detail, setDetail] = useState("");
    const [composeOpen, setComposeOpen] = useState(false);
    const [compactOpen, setCompactOpen] = useState(false);
    const [compactCount, setCompactCount] = useState("50");
    const canPost = summary.trim().length > 0;
    const authorCounts = /* @__PURE__ */ new Map();
    for (const entry of state.board) authorCounts.set(entry.author.name, (authorCounts.get(entry.author.name) ?? 0) + 1);
    const authors = [...authorCounts.entries()].sort((a, b) => b[1] - a[1]);
    const cards = entries.map((entry) => h(
      "div",
      {
        key: entry.id,
        className: "v-card v-board-card",
        "data-human": entry.author.kind === "human" ? "true" : "false",
        "data-clickable": "true",
        role: "button",
        tabIndex: 0,
        onClick: () => store.select({ kind: "board", id: entry.id }),
        onKeyDown: (event) => {
          if (event.key === "Enter" || event.key === " ") store.select({ kind: "board", id: entry.id });
        }
      },
      h(
        "div",
        { className: "v-card-head" },
        h(Badge, { text: BOARD_KIND_LABEL[entry.kind] ?? entry.kind }),
        h("span", { className: "v-card-title", style: { flex: 1 } }, entry.summary),
        entry.immutable ? h(Badge, { text: t("board.immutable") }) : null
      ),
      h("div", { className: "v-card-sub" }, `${entry.author.name}\uFF08${roleLabel(entry.author.kind)}\uFF09 \xB7 ${humanTime(entry.createdAt)}`),
      entry.detail.length > 0 ? h("div", { className: "v-board-preview" }, entry.detail) : null,
      h("div", { className: "v-detail-cta" }, "\u67E5\u770B\u8BE6\u60C5 \u2192"),
      (() => {
        const refs = [
          ...entry.refs.taskIds.map((id) => ({ kind: "task", id })),
          ...entry.refs.nodeIds.map((id) => ({ kind: "asset", id })),
          ...entry.refs.vulnIds.map((id) => ({ kind: "finding", id })),
          ...entry.refs.commandIds.map((id) => ({ kind: "command", id }))
        ].slice(0, 3);
        if (refs.length === 0) return null;
        return h("div", { className: "v-refs" }, refs.map((ref) => {
          const target = resolveEntity(state, ref.kind, ref.id);
          if (target === null) return h("span", { key: `${ref.kind}:${ref.id}`, className: "v-ref" }, "\u8BE5\u5173\u8054\u5BF9\u8C61\u5DF2\u88AB\u5220\u9664");
          return h("button", {
            key: `${ref.kind}:${ref.id}`,
            type: "button",
            className: "v-ref",
            onClick: (event) => {
              event.stopPropagation();
              store.select({ kind: ref.kind, id: ref.id });
            }
          }, `${target.typeLabel}\uFF1A${target.title}`);
        }));
      })()
    ));
    const toolbar = h(
      "div",
      { className: "v-panel-head v-board-tools" },
      h("span", { className: "v-board-label", title: "\u8BB0\u5F55\u51B3\u7B56\u3001\u53D1\u73B0\u3001\u4EA4\u63A5\u548C\u4F1A\u8BAE\u7ED3\u8BBA" }, "\u770B\u677F"),
      h(
        "select",
        {
          className: "v-select v-board-kind",
          value: state.filters.boardKind,
          "aria-label": "\u770B\u677F\u7C7B\u578B",
          title: "\u6309\u770B\u677F\u7C7B\u578B\u7B5B\u9009",
          onChange: (event) => store.setFilters({ boardKind: event.target.value })
        },
        h("option", { value: "all" }, "\u5168\u90E8\u7C7B\u578B"),
        BOARD_KINDS.map((value) => h("option", { key: value, value }, BOARD_KIND_LABEL[value] ?? value))
      ),
      h(
        "select",
        {
          className: "v-select v-board-author",
          value: state.filters.boardAuthor,
          title: "\u6309\u4F5C\u8005\u7B5B\u9009",
          "aria-label": "\u6309\u4F5C\u8005\u7B5B\u9009",
          onChange: (event) => store.setFilters({ boardAuthor: event.target.value })
        },
        h("option", { value: "" }, "\u5168\u90E8\u4F5C\u8005"),
        authors.map(([name, count]) => h("option", { key: name, value: name }, `${name} \xB7 ${count}`))
      ),
      h("span", { className: "v-spacer" }),
      h(Button, {
        label: "\u538B\u7F29",
        variant: "ghost",
        title: "\u624B\u52A8\u538B\u7F29\u6700\u65E9\u7684 N \u6761 agent \u770B\u677F\u8BB0\u5F55\uFF1B\u4EBA\u7C7B\u53D1\u8A00\u4E0D\u53C2\u4E0E",
        onClick: () => setCompactOpen(true),
        state: { visible: true, enabled: state.capabilities.includes("board.post"), loading: state.pending.has("board.compact"), disabledReason: state.capabilities.includes("board.post") ? null : t("reason.permission") }
      }),
      h(Button, {
        label: "\u5199\u770B\u677F",
        variant: "primary",
        onClick: () => setComposeOpen(true),
        state: { visible: true, enabled: true, loading: false, disabledReason: null }
      })
    );
    const list = h(
      "div",
      { className: "v-scroll" },
      entries.length === 0 ? h(Empty, { text: t("board.empty") }) : h("div", { className: "v-list v-board-timeline" }, cards)
    );
    const compact = compactOpen ? h(
      Modal,
      {
        title: "\u538B\u7F29\u770B\u677F\u8BB0\u5F55",
        onClose: () => setCompactOpen(false),
        actions: [
          h(Button, { key: "cancel", label: "\u53D6\u6D88", variant: "ghost", onClick: () => setCompactOpen(false) }),
          h(Button, {
            key: "ok",
            label: "\u786E\u8BA4\u538B\u7F29",
            variant: "danger",
            onClick: () => {
              const count = Math.max(1, Math.min(500, Number.parseInt(compactCount, 10) || 50));
              void store.compactBoard(count).then(() => setCompactOpen(false));
            }
          })
        ]
      },
      h(
        "div",
        { className: "v-board-compose" },
        h(Field, { label: "\u538B\u7F29\u6761\u6570" }, h(TextInput, { value: compactCount, onChange: setCompactCount, ariaLabel: "\u538B\u7F29\u6761\u6570" })),
        h("p", { className: "v-muted" }, "\u53EA\u538B\u7F29\u6700\u65E9\u7684 agent \u8BB0\u5F55\uFF0C\u4EBA\u7C7B\u53D1\u8A00\u4E0D\u53C2\u4E0E\uFF1B\u64CD\u4F5C\u4F1A\u5199\u5165\u770B\u677F\u538B\u7F29\u6458\u8981\u3002")
      )
    ) : null;
    const compose = composeOpen ? h(
      Modal,
      {
        title: "\u5199\u770B\u677F",
        onClose: () => setComposeOpen(false),
        wide: true,
        actions: [
          h(Button, { key: "cancel", label: t("common.cancel"), variant: "ghost", onClick: () => setComposeOpen(false) }),
          h(Button, {
            key: "send",
            label: t("board.post"),
            variant: "primary",
            onClick: () => {
              void store.postBoard(kind, summary, detail).then((ok) => {
                if (!ok) return;
                setSummary("");
                setDetail("");
                setComposeOpen(false);
              });
            },
            state: {
              visible: true,
              enabled: canPost,
              loading: state.pending.has("board.post"),
              disabledReason: canPost ? null : t("board.summary")
            }
          })
        ]
      },
      h(
        "div",
        { className: "v-board-compose" },
        h(
          Field,
          { label: "\u7C7B\u578B" },
          h("select", {
            className: "v-select",
            value: kind,
            "aria-label": t("board.kind"),
            onChange: (event) => setKind(event.target.value)
          }, BOARD_KINDS.map((value) => h("option", { key: value, value }, BOARD_KIND_LABEL[value] ?? value)))
        ),
        h(
          Field,
          { label: t("board.summary") },
          h(TextInput, { value: summary, onChange: setSummary, placeholder: t("board.summary"), ariaLabel: t("board.summary"), autoFocus: true })
        ),
        h(
          Field,
          { label: t("board.detail") },
          h(TextArea, { value: detail, onChange: setDetail, placeholder: t("board.detail"), ariaLabel: t("board.detail"), rows: 7 })
        )
      )
    ) : null;
    return h(
      Fragment,
      null,
      h("div", { style: { display: "flex", flexDirection: "column", minHeight: 0, flex: 1 } }, toolbar, list),
      compact,
      compose
    );
  }

  // src/client/model-routing-preview.ts
  function previewRoute(config, role, explicitTier) {
    const explicit = (explicitTier ?? "").trim();
    const roleKey = explicit.length > 0 ? explicit : config.roleTiers[role] ?? "";
    const source = explicit.length > 0 ? "task" : roleKey.length > 0 ? "role" : "dsh-default";
    if (roleKey.length > 0) {
      const tier = config.modelTiers[roleKey];
      if (tier === void 0) {
        return { source, tierKey: roleKey, provider: "", model: "", reasoningEffort: "", maxTokens: 0, valid: false, warning: `\u6863\u4F4D\u300C${roleKey}\u300D\u4E0D\u5B58\u5728\uFF0C\u5B9E\u9645\u4F1A\u56DE\u9000\u5230\u4E0B\u4E00\u4F18\u5148\u7EA7\u3002` };
      }
      const custom = tier.modelRef.length > 0 ? config.customModels.find((row) => row.id === tier.modelRef) : void 0;
      const provider = custom?.provider ?? tier.provider;
      const model = custom?.model ?? tier.model;
      const effort = tier.reasoningEffort || custom?.reasoning || "";
      if (provider.trim().length > 0 && model.trim().length > 0) {
        return { source, tierKey: roleKey, provider, model, reasoningEffort: effort, maxTokens: tier.maxTokens, valid: true, warning: null };
      }
      return { source: "dsh-default", tierKey: roleKey, provider: "", model: "", reasoningEffort: "", maxTokens: 0, valid: false, warning: "\u8BE5\u6863\u4F4D\u7F3A\u5C11 provider \u6216 model\uFF0C\u5B9E\u9645\u4F1A\u56DE\u9000\u5230 DSH \u9ED8\u8BA4\u6A21\u578B\u3002" };
    }
    return { source: "dsh-default", tierKey: "", provider: "", model: "", reasoningEffort: "", maxTokens: 0, valid: true, warning: null };
  }
  function routeSummary(route) {
    if (route.source === "dsh-default" || route.provider.length === 0) return "\u4F7F\u7528 DSH \u9ED8\u8BA4\u6A21\u578B";
    const effort = route.reasoningEffort.length > 0 ? ` / \u63A8\u7406 ${route.reasoningEffort}` : "";
    return `${route.provider} / ${route.model}${effort}`;
  }

  // src/client/components/BottomDock.tsx
  function BottomDock({ state, store, t, height }) {
    const collapsible = state.dockCollapsed;
    return h(
      "section",
      {
        className: "v-dock",
        "data-collapsed": collapsible ? "true" : "false",
        "aria-label": t("dock.chat"),
        style: collapsible ? void 0 : height === void 0 ? void 0 : { height: `${height}px` }
      },
      h(
        "div",
        { className: "v-dock-head" },
        h(
          "div",
          { className: "v-tabs", role: "tablist" },
          ["chat", "tasks", "team"].map((tab) => h("button", {
            key: tab,
            type: "button",
            role: "tab",
            className: "v-tab",
            "data-active": state.dockTab === tab ? "true" : "false",
            "aria-selected": state.dockTab === tab,
            onClick: () => store.setDockTab(tab)
          }, tab === "chat" ? t("dock.chat") : tab === "tasks" ? `${t("dock.tasks")} (${state.tasks.size})` : `${t("dock.team")} (${state.agents.size})`))
        ),
        h("span", { className: "v-spacer" }),
        h(
          "span",
          { className: "v-muted", style: { fontSize: "11px" } },
          `${t("tasks.stats")}\uFF1A${taskProgress(state).passed}/${taskProgress(state).total} \u5DF2\u901A\u8FC7`
        ),
        h(Button, {
          label: collapsible ? "\u25B2" : "\u25BC",
          variant: "ghost",
          title: collapsible ? "\u5C55\u5F00" : "\u6536\u8D77",
          onClick: () => store.toggleDock()
        })
      ),
      collapsible ? null : h(
        "div",
        { className: "v-dock-body" },
        state.dockTab === "chat" ? h(ChatPanel, { state, store, t }) : state.dockTab === "tasks" ? h(TaskPanel, { state, store, t }) : h(TeamPanel, { state, store, t })
      )
    );
  }
  function ReasoningBlock({ reasoning, live }) {
    if (live) {
      return h(
        "div",
        { className: "v-msg-reasoning", "data-live": "true" },
        h("div", { className: "v-msg-reasoning-title" }, "\u601D\u8003\u8FC7\u7A0B"),
        h("div", { className: "v-msg-reasoning-body" }, reasoning)
      );
    }
    return h(
      "details",
      { className: "v-msg-reasoning", open: true },
      h("summary", null, "\u601D\u8003\u8FC7\u7A0B"),
      h("div", { className: "v-msg-reasoning-body" }, reasoning)
    );
  }
  function MessageBody({ message }) {
    return h(
      "div",
      { className: "v-msg-body" },
      message.reasoning !== void 0 && message.reasoning.length > 0 ? h(ReasoningBlock, { reasoning: message.reasoning, live: false }) : null,
      h("div", { className: "v-msg-content" }, message.content)
    );
  }
  function ChatPanel({ state, store, t }) {
    const [text, setText] = useState("");
    const [chatTier, setChatTier] = useState("");
    const logRef = useRef(null);
    const streaming = state.streaming;
    useEffect(() => {
      const element = logRef.current;
      if (element !== null) element.scrollTop = element.scrollHeight;
    }, [state.chat.length, streaming?.content.length, streaming?.reasoning.length]);
    const send = () => {
      if (text.trim().length === 0) return;
      void store.sendChat(text, chatTier).then((ok) => {
        if (ok) setText("");
      });
    };
    const busy = state.pending.has("chat.send");
    const commanderRunning = [...state.agents.values()].some((agent) => agent.role === "commander" && agent.core && agent.status === "running");
    const chatRoute = state.settings === null ? null : previewRoute(state.settings, "commander", chatTier);
    return h(
      "div",
      { className: "v-chat" },
      h(
        "div",
        { className: "v-chat-log", ref: logRef, role: "log", "aria-label": t("dock.chat") },
        state.chat.length === 0 && streaming === null ? h(Empty, { text: t("chat.empty") }) : state.chat.map((message) => h("div", {
          key: message.id,
          className: "v-msg",
          "data-role": message.role,
          "data-notice": message.notice
        }, h(MessageBody, { message }))),
        streaming !== null ? h(
          "div",
          {
            key: `stream:${streaming.runId}`,
            className: "v-msg v-msg-streaming",
            "data-role": "commander",
            "data-streaming": "true",
            "aria-live": "polite"
          },
          h("div", { className: "v-msg-streaming-head" }, streaming.status === "done" ? "\u603B\u6307\u6325\u5DF2\u8F93\u51FA\uFF0C\u7B49\u5F85\u5199\u5165\u5BF9\u8BDD\u2026" : "\u603B\u6307\u6325\u6B63\u5728\u56DE\u590D\u2026"),
          streaming.reasoning.length > 0 ? h(ReasoningBlock, { reasoning: streaming.reasoning, live: true }) : null,
          streaming.content.length > 0 ? h("div", { className: "v-msg-content" }, streaming.content, streaming.status === "streaming" ? h("span", { className: "v-stream-caret", "aria-hidden": "true" }) : null) : streaming.status === "streaming" ? h("div", { className: "v-msg-streaming-wait" }, streaming.reasoning.length > 0 ? "\u6B63\u5728\u751F\u6210\u56DE\u590D\u2026" : "\u6B63\u5728\u601D\u8003\u2026") : null
        ) : null
      ),
      h(
        "div",
        { className: "v-composer" },
        h(
          "div",
          { className: "v-chat-tier" },
          h("span", { className: "v-label" }, "\u6A21\u578B\u6863\u4F4D"),
          h(
            "select",
            {
              className: "v-select",
              value: chatTier,
              "aria-label": "\u5BF9\u8BDD\u6A21\u578B\u6863\u4F4D",
              title: "\u4EC5\u5F71\u54CD\u603B\u6307\u6325\u672C\u8F6E\u5BF9\u8BDD\uFF1B\u7559\u7A7A\u8DDF\u968F\u89D2\u8272\u6863\u4F4D",
              onChange: (event) => setChatTier(event.target.value)
            },
            h("option", { value: "" }, "\u8DDF\u968F\u89D2\u8272\u6863\u4F4D"),
            ...Object.entries(state.settings?.modelTiers ?? {}).map(([key, tier]) => h("option", { key, value: key }, `${key} \xB7 ${tier.label}`))
          ),
          chatRoute === null ? null : h("div", { className: "v-route-result", title: chatRoute.warning ?? "" }, `\u672C\u8F6E\u4F7F\u7528\uFF1A${routeSummary(chatRoute)}`)
        ),
        h(TextArea, {
          value: text,
          onChange: setText,
          placeholder: t("chat.placeholder"),
          ariaLabel: t("chat.placeholder"),
          rows: 2,
          onKeyDown: (event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              send();
            }
          }
        }),
        h(
          "div",
          { className: "v-group", style: { flexDirection: "column" } },
          h(Button, {
            label: t("chat.send"),
            variant: "primary",
            onClick: send,
            state: {
              visible: true,
              enabled: text.trim().length > 0 && !busy,
              loading: busy,
              disabledReason: text.trim().length === 0 ? t("chat.placeholder") : busy ? t("common.loading") : null
            }
          }),
          h(Button, {
            label: t("chat.stop"),
            onClick: () => {
              void store.stopChat();
            },
            state: {
              visible: true,
              enabled: commanderRunning && !busy && state.connection !== "offline",
              loading: state.pending.has("chat.stop"),
              disabledReason: state.connection === "offline" ? t("connection.offline") : !commanderRunning ? "\u5F53\u524D\u6CA1\u6709\u8FD0\u884C\u4E2D\u7684\u603B\u6307\u6325" : null
            }
          }),
          h(Button, { label: t("chat.clear"), variant: "ghost", onClick: () => {
            void store.clearChat();
          } })
        )
      )
    );
  }
  function TaskPanel({ state, store, t }) {
    const [showForm, setShowForm] = useState(false);
    const [title, setTitle] = useState("");
    const [goal, setGoal] = useState("");
    const [acceptance, setAcceptance] = useState("");
    const [role, setRole] = useState("vuln");
    const [tier, setTier] = useState("");
    const tierOptions = Object.entries(state.settings?.modelTiers ?? {});
    const progress = taskProgress(state);
    const meeting = openMeeting(state);
    const tasks = tasksSorted(state);
    const formValid = title.trim().length > 0 && goal.trim().length > 0 && acceptance.trim().length > 0;
    return h(
      "div",
      { style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0 } },
      h(
        "div",
        { className: "v-stats" },
        h("span", { className: "v-chip" }, `${t("status.proposed")} ${progress.proposed}`),
        h("span", { className: "v-chip" }, `${t("status.ready")} ${progress.ready}`),
        h("span", { className: "v-chip" }, `${t("status.running")} ${progress.running}`),
        h("span", { className: "v-chip" }, `${t("status.review")} ${progress.review}`),
        h("span", { className: "v-chip" }, `${t("status.blocked")} ${progress.blocked}`),
        state.capabilities.includes("task.approve") ? null : h("span", { className: "v-chip", title: "\u4EBA\u7C7B\u4E0D\u80FD\u66FF\u4EE3\u603B\u6307\u6325/QA\uFF1A\u8BF7\u5728\u5BF9\u8BDD\u4E2D\u8BA9\u603B\u6307\u6325\u6279\u51C6/\u6D3E\u53D1\uFF0CQA \u81EA\u52A8\u9A8C\u6536" }, "\u751F\u547D\u5468\u671F\u7531\u603B\u6307\u6325/QA \u6267\u884C"),
        state.mission?.status === "planning" ? h("span", { className: "v-chip", title: "\u8BA1\u5212\u9700\u8981\u6279\u51C6\u540E Mission \u624D\u4F1A\u8FDB\u5165 running" }, "\u8BA1\u5212\u5F85\u6279\u51C6") : null,
        state.mission?.status === "bootstrapping" ? h("span", { className: "v-chip", title: "\u7B2C\u4E00\u4E2A Task \u6B63\u5728\u63A2\u6D4B\u672C\u673A\u3001DSH\u3001Docker \u4E0E\u6280\u80FD\u5DE5\u5177\uFF1B\u901A\u8FC7\u540E\u624D\u80FD\u5199\u8BA1\u5212" }, "\u73AF\u5883\u521D\u59CB\u5316\u4E2D") : null,
        h("span", { className: "v-spacer" }),
        state.mission?.status === "planning" ? h(Button, {
          label: "\u6279\u51C6\u8BA1\u5212",
          variant: "primary",
          title: "\u6279\u51C6\u53C2\u8C0B\u8BA1\u5212\uFF0CMission \u8FDB\u5165 running \u5E76\u5F00\u59CB\u6D3E\u53D1",
          onClick: () => {
            void store.approvePlan();
          },
          state: {
            visible: true,
            enabled: state.capabilities.includes("plan.approve") && !state.pending.has("plan.approve"),
            loading: state.pending.has("plan.approve"),
            disabledReason: state.capabilities.includes("plan.approve") ? null : "\u5F53\u524D\u89D2\u8272\u6CA1\u6709\u8BA1\u5212\u6279\u51C6\u6743\u9650"
          }
        }) : null,
        h(Button, { label: t("tasks.newTask"), variant: "primary", onClick: () => setShowForm(!showForm) }),
        meeting === void 0 ? h(Button, { label: t("tasks.convene"), onClick: () => {
          void store.conveneMeeting("\u4EBA\u7C7B\u8BF7\u6C42\u4F1A\u8BAE");
        } }) : h(Button, {
          label: `${t("tasks.closeMeeting")}\uFF1A${meeting.trigger.slice(0, 18)}`,
          onClick: () => {
            const decision = store.getSnapshot().settings?.operator.confirmDestructive === false ? "" : window.prompt("\u4F1A\u8BAE\u7ED3\u8BBA\uFF08\u7559\u7A7A\u8868\u793A\u672A\u5F62\u6210\u65B0\u65B9\u6848\uFF09", "");
            if (decision === null) return;
            void store.closeMeeting(decision.trim().length > 0 ? decision.trim() : "\u672A\u5F62\u6210\u65B0\u65B9\u6848\uFF08\u4EBA\u5DE5\u5173\u95ED\uFF09");
          }
        }),
        h(Button, {
          label: t("tasks.finish"),
          onClick: () => {
            if (store.getSnapshot().settings?.operator.confirmDestructive !== false && !window.confirm("\u5F3A\u5236\u6536\u5C3E\u4F1A\u505C\u6B62\u6D3E\u53D1\u5E76\u51BB\u7ED3 Mission\u3002\u786E\u8BA4\u6536\u5C3E\uFF1F")) return;
            void store.closeMission("\u4EBA\u7C7B\u4ECE\u9A7E\u9A76\u8231\u6536\u5C3E Mission\uFF08\u4E8C\u6B21\u786E\u8BA4\uFF09", true);
          },
          state: {
            visible: state.mission?.status === "running",
            enabled: state.mission !== null,
            loading: state.pending.has("mission.close"),
            disabledReason: state.mission === null ? t("reason.noMission") : null
          }
        })
      ),
      meeting === void 0 ? null : h(
        "div",
        { className: "v-meeting-bar" },
        h("span", null, `${t("tasks.meeting")}\uFF1A${meeting.trigger}`),
        h("span", { className: "v-muted" }, `\u5DF2\u6536\u5230 ${meeting.briefs.length} \u4EFD\u89D2\u8272\u610F\u89C1`)
      ),
      showForm ? h(
        "div",
        { className: "v-task-form", style: { padding: "8px 10px", borderBottom: "1px solid var(--v-line)" } },
        h(
          "div",
          { className: "v-form-grid v-task-form-grid" },
          h(Field, { label: "\u4EFB\u52A1\u6807\u9898" }, h(TextInput, { value: title, onChange: setTitle, placeholder: "\u4F8B\u5982\uFF1A\u68C0\u67E5\u767B\u5F55\u63A5\u53E3\u9274\u6743", ariaLabel: "\u4EFB\u52A1\u6807\u9898", autoFocus: true })),
          h(Field, { label: "\u6267\u884C\u89D2\u8272" }, h("select", {
            className: "v-select",
            value: role,
            "aria-label": "\u6267\u884C\u89D2\u8272",
            onChange: (event) => setRole(event.target.value)
          }, SPECIALIST_ROLE_KEYS.map((value) => h("option", { key: value, value }, roleLabel(value))))),
          h(Field, { label: "\u6A21\u578B\u6863\u4F4D" }, h(
            "select",
            {
              className: "v-select",
              value: tier,
              "aria-label": "\u6A21\u578B\u6863\u4F4D",
              title: "\u53EA\u5F71\u54CD\u672C\u4EFB\u52A1\uFF1B\u7559\u7A7A\u8DDF\u968F\u89D2\u8272\u6863\u4F4D",
              onChange: (event) => setTier(event.target.value)
            },
            h("option", { value: "" }, "\u8DDF\u968F\u89D2\u8272\u6863\u4F4D\uFF08\u63A8\u8350\uFF09"),
            tierOptions.map(([key, value]) => h("option", { key, value }, `${key} \xB7 ${value.label}`))
          ))
        ),
        h(
          "div",
          { className: "v-form-grid v-form-grid-wide" },
          h(Field, { label: "\u76EE\u6807" }, h(TextArea, { value: goal, onChange: setGoal, placeholder: "\u4F8B\u5982\uFF1A\u786E\u8BA4\u672A\u6388\u6743\u8BF7\u6C42\u662F\u5426\u53EF\u8BBF\u95EE\u7BA1\u7406\u5458\u6570\u636E", ariaLabel: "\u76EE\u6807", rows: 2 })),
          h(Field, { label: "\u9A8C\u6536\u6807\u51C6" }, h(TextArea, { value: acceptance, onChange: setAcceptance, placeholder: "\u4F8B\u5982\uFF1A\u63D0\u4EA4\u8BF7\u6C42\u547D\u4EE4\u3001\u54CD\u5E94\u6458\u8981\u548C\u660E\u786E\u7ED3\u8BBA", ariaLabel: "\u9A8C\u6536\u6807\u51C6", rows: 2 })),
          h("span", { className: "v-form-hint" }, "\u6CA1\u6709\u53EF\u590D\u6838\u8BC1\u636E\u7684\u4EFB\u52A1\u4E0D\u80FD\u901A\u8FC7 QA\u3002")
        ),
        (() => {
          const route = state.settings === null ? null : previewRoute(state.settings, role === "commander" || role === "staff" || role === "qa" ? role : "specialist", tier);
          return route === null ? null : h("div", { className: "v-route-result", title: route.warning ?? "" }, `\u4EFB\u52A1\u6A21\u578B\uFF1A${routeSummary(route)}${route.valid ? "" : "\uFF08\u4F1A\u56DE\u9000\uFF09"}`);
        })(),
        h(
          "div",
          { className: "v-inline", style: { marginTop: "6px", justifyContent: "flex-end" } },
          h(Button, { label: t("common.cancel"), variant: "ghost", onClick: () => setShowForm(false) }),
          h(Button, {
            label: t("common.save"),
            variant: "primary",
            onClick: () => {
              void store.createTask({ title, goal, acceptance, role, tier }).then((ok) => {
                if (ok) {
                  setShowForm(false);
                  setTitle("");
                  setGoal("");
                  setAcceptance("");
                }
              });
            },
            state: {
              visible: true,
              enabled: formValid,
              loading: state.pending.has("task.create"),
              disabledReason: formValid ? null : t("reason.noTaskForm")
            }
          })
        )
      ) : null,
      tasks.length === 0 ? h(Empty, { text: t("tasks.empty") }) : h(
        "div",
        { className: "v-tasks" },
        tasks.map((task) => h(TaskCard, { key: task.id, state, store, t, task }))
      )
    );
  }
  function TaskCard({ state, store, t, task }) {
    const evidenceCount = task.evidence.commandIds.length + (task.evidence.sourceTaskIds ?? []).length + task.evidence.nodeIds.length + task.evidence.vulnIds.length + task.evidence.paths.length;
    const owner = task.owner === null ? void 0 : state.agents.get(task.owner);
    return h(
      "div",
      {
        className: "v-task-card",
        "data-status": task.status,
        role: "button",
        tabIndex: 0,
        "aria-label": task.title,
        onClick: () => store.select({ kind: "task", id: task.id }),
        onKeyDown: (event) => {
          if (event.key === "Enter" || event.key === " ") store.select({ kind: "task", id: task.id });
        }
      },
      h(
        "div",
        { className: "v-card-head" },
        h("span", { className: "v-card-title", style: { flex: 1 } }, task.reworkDepth > 0 ? `\u8FD4\u5DE5 #${task.reworkDepth} \xB7 ${task.title.replace(/^返工 #\d+：/, "")}` : task.title),
        h(Badge, { text: statusText(t, task.status), status: task.status }),
        h(Badge, { text: roleLabel(task.role) })
      ),
      h("div", { className: "v-card-sub" }, `${t("tasks.goal")}\uFF1A${task.goal.slice(0, 160)}`),
      h("div", { className: "v-card-sub" }, `${t("tasks.acceptance")}\uFF1A${task.acceptance.slice(0, 160)}`),
      h(
        "div",
        { className: "v-card-sub" },
        `${t("tasks.owner")}\uFF1A${owner?.name ?? "\u5C1A\u672A\u5206\u914D"} \xB7 \u8BC1\u636E ${evidenceCount} \u9879 \xB7 \u6A21\u578B\uFF1A${TIER_LABEL[task.agent.tier] ?? "\u8DDF\u968F\u89D2\u8272\u6863\u4F4D"}`,
        task.blockedReason === null ? "" : ` \xB7 ${task.blockedReason}`
      ),
      h(
        "div",
        { className: "v-task-actions", onClick: (event) => event.stopPropagation() },
        task.status === "proposed" ? h(Button, { label: t("common.approve"), onClick: () => {
          void store.approveTask(task.id);
        }, state: { visible: state.capabilities.includes("task.approve"), enabled: true, loading: state.pending.has("task.approve"), disabledReason: null } }) : null,
        task.status === "ready" ? h(Button, { label: t("tasks.dispatch"), variant: "primary", onClick: () => {
          void store.dispatchTask(task.id);
        }, state: { ...selectDispatchTask(task, state, t), visible: state.capabilities.includes("task.assign") } }) : null,
        task.status === "failed" || task.status === "blocked" ? h(Button, { label: t("common.reopen"), onClick: () => {
          void store.reopenTask(task.id, "human_reopen");
        }, state: { visible: true, enabled: state.capabilities.includes("task.reopen"), loading: false, disabledReason: state.capabilities.includes("task.reopen") ? null : t("reason.permission") } }) : null,
        task.status === "review" ? h(Button, { label: t("tasks.qaAccept"), variant: "primary", onClick: () => {
          void store.qaAccept(task.id, "UI \u9A8C\u6536");
        }, state: { ...selectQaAccept(task, state, t), visible: state.capabilities.includes("task.qaAccept") } }) : null,
        task.status === "review" ? h(Button, {
          label: t("tasks.qaReject"),
          variant: "danger",
          onClick: () => {
            const reason2 = window.prompt("\u8BF7\u6307\u51FA\u5177\u4F53\u54EA\u5757\u6709\u9519\u8BEF/\u758F\u6F0F\uFF08\u5FC5\u586B\uFF09\uFF1A", "");
            if (reason2 === null || reason2.trim().length === 0) return;
            const raw = window.prompt("\u8BF7\u5217\u51FA\u81F3\u5C11\u4E00\u6761\u6210\u529F\u6761\u4EF6/\u5FC5\u987B\u8865\u5145\u7684\u8BC1\u636E\uFF08\u6BCF\u884C\u4E00\u6761\uFF09\uFF1A", "");
            if (raw === null) return;
            const required = raw.split(/\r?\n/).map((item) => item.trim()).filter((item) => item.length > 0);
            if (required.length === 0) return;
            void store.qaReject(task.id, reason2.trim(), required);
          },
          state: { ...selectQaReject(task, state, t), visible: state.capabilities.includes("task.qaReject") }
        }) : null,
        task.status === "review" && task.lastSubmissionOutcome === "unobtainable" ? h(Button, {
          label: "\u65E0\u6CD5\u5B8C\u6210\u901A\u8FC7",
          variant: "ghost",
          onClick: () => {
            const note = window.prompt("\u8BF7\u5199\u660E\u4F9D\u636E\uFF1A\u4E13\u5458\u63D0\u4EA4\u7684\u54EA\u4E9B\u8BC1\u636E\u8BC1\u660E\u76EE\u6807\u4E0D\u53EF\u8FBE/\u5B9E\u5728\u65E0\u6CD5\u5B8C\u6210\uFF1F", "");
            if (note === null || note.trim().length === 0) return;
            void store.qaAccept(task.id, note.trim(), "unobtainable");
          },
          state: { ...selectQaAccept(task, state, t), visible: state.capabilities.includes("task.qaAccept") }
        }) : null,
        (task.status === "proposed" || task.status === "ready") && !state.capabilities.includes("task.assign") ? h(Button, {
          label: "\u4EA4\u7ED9\u603B\u6307\u6325",
          variant: "ghost",
          title: "\u4EBA\u7C7B\u4E0D\u80FD\u76F4\u63A5\u6279\u51C6/\u6D3E\u53D1\uFF1B\u628A\u4F60\u7684\u610F\u56FE\u53D1\u7ED9\u603B\u6307\u6325\uFF0C\u7531\u5B83\u6267\u884C\u5E76\u7559\u4E0B\u8F68\u8FF9",
          onClick: () => {
            void store.sendChat(`\u8BF7\u6279\u51C6\u5E76\u6D3E\u53D1\u4EFB\u52A1\u300C${task.title}\u300D\u3002
\u76EE\u6807\uFF1A${task.goal}
\u9A8C\u6536\u6807\u51C6\uFF1A${task.acceptance}`);
          }
        }) : null,
        task.status === "proposed" || task.status === "approved" || task.status === "ready" ? h(Button, { label: t("common.cancelTask"), variant: "ghost", onClick: () => {
          void store.cancelTask(task.id, "human_cancel");
        }, state: { visible: true, enabled: state.capabilities.includes("task.cancel"), loading: false, disabledReason: state.capabilities.includes("task.cancel") ? null : t("reason.permission") } }) : null
      )
    );
  }
  function TeamPanel({ state, store, t }) {
    const agents = [...state.agents.values()].sort((a, b) => a.core === b.core ? a.name.localeCompare(b.name) : a.core ? -1 : 1);
    const [codename, setCodename] = useState("");
    const [role, setRole] = useState("vuln");
    const [prompt, setPrompt] = useState("");
    const [title, setTitle] = useState("");
    const [goal, setGoal] = useState("");
    const valid = title.trim().length > 0 && goal.trim().length > 0;
    const specialists = agents.filter((agent) => agent.role === "specialist" && !agent.core);
    const running = specialists.filter((agent) => agent.status === "running" || agent.currentTaskId !== null).length;
    const ready = [...state.tasks.values()].filter((task) => task.status === "ready").length;
    const review = [...state.tasks.values()].filter((task) => task.status === "review").length;
    const proposed = [...state.tasks.values()].filter((task) => task.status === "proposed").length;
    const active = [...state.tasks.values()].some((task) => ["ready", "running", "review", "proposed"].includes(task.status));
    const stalled = state.mission?.status === "running" && state.runtime.status === "running" && state.tasks.size > 0 && !active;
    const hardLimit = state.bootstrap?.limits.maxConcurrentSpecialists ?? 0;
    const configuredLimit = state.settings?.agents.maxConcurrentSpecialists ?? hardLimit;
    const limit = hardLimit > 0 && configuredLimit > 0 ? Math.min(hardLimit, configuredLimit) : configuredLimit || hardLimit;
    return h(
      "div",
      { style: { display: "flex", flexDirection: "column", flex: 1, minHeight: 0 } },
      h(
        "div",
        { className: "v-stats" },
        h("span", { className: "v-chip" }, `\u6210\u5458 ${agents.length}`),
        h("span", { className: "v-chip", title: "\u6B63\u5728\u5B9E\u9645\u6267\u884C\u7684\u4E13\u5458\u6570 / \u6709\u6548\u5E76\u53D1\u4E0A\u9650\uFF08\u6838\u5FC3\u5E2D\u4F4D\u4E0E\u5F85\u9A8C\u6536\u4EFB\u52A1\u4E0D\u8BA1\u5165\uFF09" }, `\u4E13\u5458\u8FD0\u884C ${running}/${limit || "?"}`),
        h("span", { className: "v-chip" }, `\u5F85\u6D3E\u53D1 ${ready}`),
        h("span", { className: "v-chip" }, `\u5F85\u9A8C\u6536 ${review}`),
        proposed === 0 ? null : h("span", { className: "v-chip" }, `\u5F85\u5BA1\u6279 ${proposed}`),
        h("span", { className: "v-chip", title: "Mission \u4ECD\u5728\u8FD0\u884C\uFF0C\u4F46\u5F53\u524D\u6CA1\u6709 running/ready/review/proposed Task" }, stalled ? "\u8C03\u5EA6\u505C\u6EDE" : "\u8C03\u5EA6\u7A7A\u95F2"),
        h("span", { className: "v-spacer" }),
        h(Button, {
          label: "\u6682\u505C\u56E2\u961F",
          variant: "danger",
          onClick: () => {
            void store.pauseTeam();
          },
          state: {
            visible: true,
            enabled: (state.mission?.status === "running" || state.mission?.status === "bootstrapping") && state.runtime.status !== "paused" && state.runtime.status !== "deadline",
            loading: state.pending.has("runtime.pause"),
            disabledReason: state.runtime.status === "paused" ? t("reason.paused") : state.runtime.status === "deadline" ? t("reason.deadline") : state.mission?.status !== "running" ? t("reason.notRunning") : null
          }
        })
      ),
      h(
        "div",
        { className: "v-team" },
        agents.map((agent) => h(MemberCard, { key: agent.id, state, store, t, agent })),
        h(
          "div",
          { className: "v-member" },
          h("div", { className: "v-card-title" }, "\u521B\u5EFA\u4EFB\u52A1"),
          h(
            "div",
            { className: "v-inline" },
            h(TextInput, { value: codename, onChange: setCodename, placeholder: t("team.codename"), ariaLabel: t("team.codename") }),
            h("select", {
              className: "v-select",
              style: { width: "96px" },
              value: role,
              "aria-label": t("team.role"),
              onChange: (event) => setRole(event.target.value)
            }, SPECIALIST_ROLE_KEYS.map((value) => h("option", { key: value, value }, roleLabel(value))))
          ),
          h(TextInput, { value: title, onChange: setTitle, placeholder: t("team.taskTitle"), ariaLabel: t("team.taskTitle") }),
          h(TextArea, { value: goal, onChange: setGoal, placeholder: t("team.taskGoal"), ariaLabel: t("team.taskGoal"), rows: 2 }),
          h(TextArea, { value: prompt, onChange: setPrompt, placeholder: t("team.prompt"), ariaLabel: t("team.prompt"), rows: 2 }),
          h(Button, {
            label: "\u521B\u5EFA\u4EFB\u52A1",
            variant: "primary",
            onClick: () => {
              void store.createTask({ title: codename.length > 0 ? `${codename}\xB7${title}` : title, goal, acceptance: "\u7ED9\u51FA\u53EF\u590D\u6838\u8BC1\u636E\u6216\u660E\u786E\u963B\u585E\u539F\u56E0", role, agentName: codename, agentPrompt: prompt }).then((ok) => {
                if (ok) {
                  setTitle("");
                  setGoal("");
                  setPrompt("");
                  setCodename("");
                }
              });
            },
            state: { visible: true, enabled: valid, loading: state.pending.has("task.create"), disabledReason: valid ? null : t("reason.noTaskForm") }
          })
        )
      )
    );
  }
  function MemberCard({ state, store, t, agent }) {
    const task = agent.currentTaskId === null ? void 0 : state.tasks.get(agent.currentTaskId);
    return h(
      "div",
      { className: "v-member", role: "button", tabIndex: 0, onClick: () => store.select({ kind: "agent", id: agent.id }), onKeyDown: (event) => {
        if (event.key === "Enter" || event.key === " ") store.select({ kind: "agent", id: agent.id });
      } },
      h(
        "div",
        { className: "v-card-head" },
        h("span", { className: "v-card-title", style: { flex: 1 } }, agent.name),
        h(Badge, { text: agentRoleDisplayLabel(state, agent) }),
        h(Badge, { text: statusText(t, agent.status), status: agent.status })
      ),
      h("div", { className: "v-card-sub" }, `${t("tasks.owner")}\uFF1A${task === void 0 ? "\u5F53\u524D\u6CA1\u6709\u4EFB\u52A1" : task.title}`),
      agent.skills.length === 0 ? null : h("div", { className: "v-card-sub" }, `\u6280\u80FD\uFF1A${agent.skills.join("\u3001")}`),
      h("div", { className: "v-card-sub" }, `\u6A21\u578B\uFF1A${TIER_LABEL[agent.modelTier] ?? "\u8DDF\u968F\u89D2\u8272\u6863\u4F4D"}`),
      h(
        "div",
        { className: "v-task-actions", onClick: (event) => event.stopPropagation() },
        h(Button, { label: t("team.stop"), onClick: () => {
          void store.stopAgent(agent.id, "human_stop");
        }, state: selectStopAgent(agent, state, t) })
      )
    );
  }

  // src/shared/capability-types.ts
  var CAPABILITY_ROLE_KEYS = [
    "commander",
    "staff",
    "qa",
    "recon",
    "vuln",
    "exploit",
    "reverse",
    "privesc",
    "lateral",
    "report"
  ];
  function emptyCapabilityRoleMap() {
    return Object.fromEntries(CAPABILITY_ROLE_KEYS.map((key) => [key, []]));
  }
  function defaultCapabilitySettings() {
    return {
      skills: {
        directories: [],
        assignments: emptyCapabilityRoleMap(),
        maxFileBytes: 262144,
        maxSkills: 128,
        progressive: { enabled: true, catalogSize: 8, maxLoadedSkillsPerRun: 4, maxLoadedBytesPerRun: 131072, maxSkillBytes: 65536, autoIncludeUnassigned: false, includeCatalogInPrompt: true, showLoadedSkillsInTrace: true },
        lastScanAt: null
      },
      mcp: { assignments: emptyCapabilityRoleMap(), servers: [] },
      ai: { tier: "", maxSkillsPerRole: 8, maxMcpPerRole: 4, mode: "merge" }
    };
  }

  // src/client/components/CapabilityPanel.tsx
  var TABS = [
    { id: "skills", label: "\u6280\u80FD\u5E93" },
    { id: "mcp", label: "MCP \u670D\u52A1" },
    { id: "assign", label: "Agent \u6302\u8F7D" },
    { id: "ai", label: "AI \u81EA\u52A8\u914D\u7F6E" }
  ];
  function Checkbox({ label, checked, onChange }) {
    return h("label", { className: "v-check" }, h("input", { type: "checkbox", checked, onChange: (event) => onChange(event.target.checked) }), label);
  }
  function normalizeCapability(value) {
    const base = defaultCapabilitySettings();
    const raw = typeof value === "object" && value !== null ? value : {};
    const skills = typeof raw.skills === "object" && raw.skills !== null ? raw.skills : {};
    const mcp = typeof raw.mcp === "object" && raw.mcp !== null ? raw.mcp : {};
    const ai = typeof raw.ai === "object" && raw.ai !== null ? raw.ai : {};
    const assignments = (source) => {
      const out = { ...base.skills.assignments };
      if (typeof source === "object" && source !== null) {
        for (const key of CAPABILITY_ROLE_KEYS) {
          const value2 = source[key];
          out[key] = Array.isArray(value2) ? value2.filter((item) => typeof item === "string") : [];
        }
      }
      return out;
    };
    return {
      skills: {
        ...base.skills,
        progressive: { ...base.skills.progressive, ...typeof skills.progressive === "object" && skills.progressive !== null ? skills.progressive : {} },
        directories: Array.isArray(skills.directories) ? skills.directories.filter((row) => typeof row === "object" && row !== null).map((row) => ({
          path: String(row.path ?? ""),
          enabled: row.enabled !== false,
          recursive: row.recursive !== false,
          maxDepth: Math.max(1, Math.min(32, Number(row.maxDepth) || 8)),
          followSymlinks: row.followSymlinks === true,
          excludeDirs: Array.isArray(row.excludeDirs) ? row.excludeDirs.filter((item) => typeof item === "string") : []
        })) : [],
        assignments: assignments(skills.assignments),
        maxFileBytes: Number(skills.maxFileBytes) || base.skills.maxFileBytes,
        maxSkills: Number(skills.maxSkills) || base.skills.maxSkills,
        lastScanAt: typeof skills.lastScanAt === "number" ? skills.lastScanAt : null
      },
      mcp: {
        assignments: assignments(mcp.assignments),
        servers: Array.isArray(mcp.servers) ? mcp.servers.filter((row) => typeof row === "object" && row !== null) : []
      },
      ai: {
        tier: typeof ai.tier === "string" ? ai.tier : "",
        maxSkillsPerRole: Number(ai.maxSkillsPerRole) || base.ai.maxSkillsPerRole,
        maxMcpPerRole: Number(ai.maxMcpPerRole) || base.ai.maxMcpPerRole,
        mode: ai.mode === "replace" ? "replace" : "merge"
      }
    };
  }
  function CapabilityPanel({ config, store, t, initialTab = "skills" }) {
    const initial = normalizeCapability(config.capability);
    const [tab, setTab] = useState(initialTab);
    const [directories, setDirectories] = useState(initial.skills.directories);
    const [progressive, setProgressive] = useState(initial.skills.progressive);
    const [maxSkills, setMaxSkills] = useState(initial.skills.maxSkills);
    const [skillAssign, setSkillAssign] = useState({ ...initial.skills.assignments });
    const [mcpAssign, setMcpAssign] = useState({ ...initial.mcp.assignments });
    const [servers, setServers] = useState(initial.mcp.servers);
    const [serverDraft, setServerDraft] = useState({ name: "", transport: "streamable-http", command: "", args: "", env: "", url: "", headers: "", startupTimeoutMs: 3e4 });
    const [addingServer, setAddingServer] = useState(false);
    const [editingServer, setEditingServer] = useState(null);
    const initialTier = (() => {
      const saved = initial.ai.tier;
      if (saved.length === 0) return "";
      return previewRoute(config, "commander", saved).valid ? saved : "";
    })();
    const [ai, setAi] = useState({ ...initial.ai, tier: initialTier });
    const [scan, setScan] = useState(null);
    const [mcp, setMcp] = useState(null);
    const [newPath, setNewPath] = useState("");
    const [viewSkill, setViewSkill] = useState(null);
    const [editingRole, setEditingRole] = useState(null);
    const [aiResult, setAiResult] = useState(null);
    const [systemPrompt, setSystemPrompt] = useState((config.prompts?.capabilityPlanner?.system ?? "").trim() || config.promptDefaults?.capabilityPlanner?.system || "");
    const [userPrompt, setUserPrompt] = useState((config.prompts?.capabilityPlanner?.user ?? "").trim() || config.promptDefaults?.capabilityPlanner?.user || "");
    const [feedback, setFeedback] = useState("");
    const [busy, setBusy] = useState("");
    const load = async () => {
      const [nextScan, nextMcp] = await Promise.all([store.scanSkills({ refresh: false, directories }), store.listMcpServices()]);
      if (nextScan !== null) setScan(nextScan);
      if (nextMcp !== null) setMcp(nextMcp);
    };
    useEffect(() => {
      void load();
    }, []);
    const skillList = scan?.skills ?? [];
    const mcpServices = Array.isArray(mcp?.services) ? mcp.services : [];
    const save = () => {
      const capability = {
        skills: { ...initial.skills, directories, progressive, maxSkills: Math.max(1, Math.min(128, maxSkills)), assignments: skillAssign },
        mcp: { assignments: mcpAssign, servers },
        ai
      };
      void store.saveConfig({ capability }).then((ok) => {
        if (!ok) return;
        void store.scanSkills({ refresh: true, directories, maxFileBytes: initial.skills.maxFileBytes, maxSkills }).then((result) => {
          if (result !== null) {
            setScan(result);
            store.notify("success", `\u8BBE\u7F6E\u5DF2\u4FDD\u5B58\uFF0C\u626B\u63CF\u5B8C\u6210\uFF1A${result.skills.length} \u4E2A\u6280\u80FD`);
          }
        });
        void store.applyMcp().then((result) => {
          if (result !== null && result.errors.length > 0) store.notify("error", result.errors.join("\uFF1B"));
        });
      });
    };
    const openSkill = async (name) => {
      const result = await store.readSkill(name);
      if (result !== null) setViewSkill({
        name: result.name,
        content: result.content
      });
    };
    const aiTier = ai.tier;
    const tierRoute = aiTier.length === 0 ? null : previewRoute({ ...config, modelTiers: config.modelTiers ?? {}, roleTiers: config.roleTiers ?? {} }, "commander", aiTier);
    const aiValid = aiTier.length === 0 || tierRoute?.valid === true;
    const mcpCards = mcpServices.map((service) => h(
      "div",
      { key: String(service.name), className: "v-capability-card" },
      h(
        "div",
        { className: "v-card-head" },
        h("strong", { className: "v-card-title", style: { flex: 1 } }, String(service.name)),
        h("span", { className: "v-badge", "data-tone": String(service.statusTone) }, String(service.statusLabel))
      ),
      h("div", { className: "v-card-sub" }, `\u5DE5\u5177 ${service.toolCount ?? "?"} \u4E2A \xB7 ${service.configured ? "DSH \u5DF2\u914D\u7F6E" : "\u672A\u914D\u7F6E"}${service.lastError ? ` \xB7 ${String(service.lastError)}` : ""}`),
      h(
        "div",
        { className: "v-inline" },
        h(Button, { label: busy === `probe-${String(service.name)}` ? "\u63A2\u6D4B\u4E2D\u2026" : "\u63A2\u6D4B", size: "sm", loading: busy === `probe-${String(service.name)}`, onClick: () => {
          setBusy(`probe-${String(service.name)}`);
          void store.probeMcp(String(service.name)).finally(() => setBusy(""));
        } }),
        h(Button, { label: "\u91CD\u542F", size: "sm", variant: "danger", disabled: busy.startsWith("probe-"), onClick: () => {
          if (!window.confirm(`\u91CD\u542F MCP \u670D\u52A1\u300C${String(service.name)}\u300D\uFF1F`)) return;
          setBusy(`restart-${String(service.name)}`);
          void store.restartMcp(String(service.name)).then(() => load()).finally(() => setBusy(""));
        } })
      )
    ));
    const configuredMcpCards = servers.map((server) => h(
      "div",
      { key: String(server.name), className: "v-capability-card" },
      h(
        "div",
        { className: "v-card-head" },
        h("strong", { className: "v-card-title", style: { flex: 1 } }, String(server.name)),
        h("span", { className: "v-badge", "data-tone": server.enabled === false ? "neutral" : "success" }, server.enabled === false ? "\u5DF2\u505C\u7528" : "\u5DF2\u542F\u7528")
      ),
      h("div", { className: "v-card-sub" }, `${String(server.transport ?? "streamable-http")} \xB7 ${server.url ? String(server.url) : String(server.command ?? "")}`),
      h(
        "div",
        { className: "v-inline" },
        h(Button, { label: "\u7F16\u8F91", size: "sm", onClick: () => {
          setEditingServer(String(server.name));
          setServerDraft({
            name: String(server.name),
            transport: String(server.transport ?? "streamable-http"),
            command: String(server.command ?? ""),
            args: Array.isArray(server.args) ? server.args.join(" ") : "",
            env: Object.entries(server.env ?? {}).map(([key, value]) => `${key}=${value}`).join("\n"),
            url: String(server.url ?? ""),
            headers: Object.entries(server.headers ?? {}).map(([key, value]) => `${key}=${value}`).join("\n"),
            startupTimeoutMs: Number(server.startupTimeoutMs) || 3e4
          });
          setAddingServer(true);
        } }),
        h(Button, { label: server.enabled === false ? "\u542F\u7528" : "\u505C\u7528", size: "sm", variant: "ghost", onClick: () => setServers(servers.map((row) => row.name === server.name ? { ...row, enabled: row.enabled === false } : row)) }),
        h(Button, { label: "\u5220\u9664", size: "sm", variant: "danger", onClick: () => {
          if (window.confirm(`\u5220\u9664 MCP \u670D\u52A1\u300C${String(server.name)}\u300D\uFF1F\u4FDD\u5B58\u540E\u751F\u6548\u3002`)) setServers(servers.filter((row) => row.name !== server.name));
        } })
      )
    ));
    const mcpContent = mcp === null ? h(Empty, { text: "\u6B63\u5728\u8BFB\u53D6 MCP \u670D\u52A1\u2026" }) : mcp.available === false ? h("div", { className: "v-warning-box" }, mcp.error ?? "\u5F53\u524D DSH \u73AF\u5883\u6CA1\u6709\u542F\u7528 mcp-manager \u670D\u52A1") : mcpServices.length === 0 ? h(Empty, { text: "DSH \u4E2D\u8FD8\u6CA1\u6709\u53EF\u7528\u7684 MCP \u670D\u52A1\u3002\u8BF7\u5148\u5728 DSH \u7684 MCP \u7BA1\u7406\u5668\u4E2D\u914D\u7F6E\u3002" }) : h("div", null, ...mcpCards);
    return h(
      "div",
      null,
      h("div", { className: "v-prompt-subtabs" }, TABS.map((item) => h("button", {
        key: item.id,
        type: "button",
        className: "v-tab",
        "data-active": tab === item.id ? "true" : "false",
        onClick: () => setTab(item.id)
      }, item.label))),
      tab === "skills" ? h(
        "div",
        null,
        h(
          "div",
          { className: "v-inline", style: { marginBottom: "10px" } },
          h(TextInput, { value: newPath, onChange: setNewPath, placeholder: "\u6280\u80FD\u76EE\u5F55\u7EDD\u5BF9\u8DEF\u5F84\uFF0C\u4F8B\u5982 /opt/skills", ariaLabel: "\u6280\u80FD\u76EE\u5F55" }),
          h(Button, { label: "\u6DFB\u52A0\u76EE\u5F55", size: "sm", disabled: busy === "scan", onClick: () => {
            const path = newPath.trim();
            if (!path.startsWith("/")) {
              store.notify("error", "\u5FC5\u987B\u662F\u7EDD\u5BF9\u8DEF\u5F84");
              return;
            }
            if (directories.some((row) => row.path === path)) {
              store.notify("error", "\u8BE5\u76EE\u5F55\u5DF2\u6DFB\u52A0");
              return;
            }
            const next = [...directories, { path, enabled: true, recursive: true, maxDepth: 8, followSymlinks: false, excludeDirs: [] }];
            setDirectories(next);
            setNewPath("");
            setBusy("scan");
            void store.scanSkills({ refresh: true, directories: next }).then((result) => {
              if (result !== null) setScan(result);
            }).finally(() => setBusy(""));
          } }),
          h(Button, { label: busy === "scan" ? "\u626B\u63CF\u4E2D\u2026" : "\u91CD\u65B0\u626B\u63CF", size: "sm", loading: busy === "scan", disabled: busy === "scan", onClick: () => {
            setBusy("scan");
            void store.scanSkills({ refresh: true, directories, maxFileBytes: initial.skills.maxFileBytes, maxSkills }).then((result) => {
              if (result !== null) {
                setScan(result);
                store.notify(result.skills.length > 0 ? "success" : "error", result.skills.length > 0 ? `\u626B\u63CF\u5B8C\u6210\uFF1A${result.skills.length} \u4E2A\u6280\u80FD\uFF0C${result.invalid.length} \u4E2A\u65E0\u6548\u6761\u76EE` : `\u626B\u63CF\u5B8C\u6210\uFF1A0 \u4E2A\u6280\u80FD\u3002\u5DF2\u68C0\u67E5 ${result.diagnostics?.totalDirectoriesVisited ?? 0} \u4E2A\u76EE\u5F55\u3001${result.diagnostics?.totalFilesInspected ?? 0} \u4E2A\u6587\u4EF6\u3002`);
              }
            }).finally(() => setBusy(""));
          } })
        ),
        scan === null ? null : h("div", { className: "v-capability-meta", style: { padding: "4px 0 8px" } }, `\u4E0A\u6B21\u626B\u63CF\uFF1A${new Date(scan.scannedAt).toLocaleTimeString()} \xB7 ${scan.directories.length} \u4E2A\u76EE\u5F55 \xB7 ${scan.skills.length} \u4E2A\u6280\u80FD \xB7 ${scan.invalid.length} \u4E2A\u65E0\u6548 \xB7 ${scan.diagnostics?.elapsedMs ?? 0}ms${scan.diagnostics?.cacheHit ? " \xB7 \u7F13\u5B58" : ""}`),
        h(SectionTitle, { text: `\u52A0\u8F7D\u76EE\u5F55\uFF08${directories.length}\uFF09` }),
        directories.length === 0 ? h(Empty, { text: "\u8FD8\u6CA1\u6709\u6280\u80FD\u52A0\u8F7D\u76EE\u5F55\u3002\u6DFB\u52A0\u4E00\u4E2A\u5305\u542B SKILL.md \u6216 <name>.md \u7684\u76EE\u5F55\uFF0C\u7136\u540E\u91CD\u65B0\u626B\u63CF\u3002" }) : directories.map((directory, index) => {
          const row = (scan?.directories ?? []).find((item) => item.path === directory.path);
          return h(
            "div",
            { key: directory.path, className: "v-capability-dir" },
            h(
              "div",
              { className: "v-capability-row" },
              h(Checkbox, { label: "", checked: directory.enabled, onChange: (value) => setDirectories(directories.map((item) => item.path === directory.path ? { ...item, enabled: value } : item)) }),
              h("code", { className: "v-capability-path" }, directory.path),
              h("span", { className: "v-badge", "data-tone": row?.status === "ok" ? "success" : row?.status === "no-skills" ? "warning" : "danger" }, row === void 0 ? "\u672A\u626B\u63CF" : { ok: "\u53EF\u8BFB", "no-skills": "\u65E0\u6280\u80FD", missing: "\u4E0D\u5B58\u5728", "not-directory": "\u4E0D\u662F\u76EE\u5F55", "permission-denied": "\u65E0\u6743\u9650", "scan-failed": "\u626B\u63CF\u5931\u8D25" }[row.status] ?? row.status),
              h("span", { className: "v-capability-meta" }, row === void 0 ? "" : `${row.skillCount} \u6280\u80FD \xB7 ${row.directoriesVisited} \u76EE\u5F55 \xB7 ${row.filesInspected} \u6587\u4EF6`),
              h(Button, { label: "\u2191", size: "sm", disabled: index === 0, onClick: () => {
                const next = [...directories];
                const tmp = next[index - 1];
                next[index - 1] = next[index];
                next[index] = tmp;
                setDirectories(next);
              } }),
              h(Button, { label: "\u2193", size: "sm", disabled: index === directories.length - 1, onClick: () => {
                const next = [...directories];
                const tmp = next[index + 1];
                next[index + 1] = next[index];
                next[index] = tmp;
                setDirectories(next);
              } }),
              h(Button, { label: "\u5220\u9664", size: "sm", variant: "danger", disabled: busy === "scan", onClick: () => setDirectories(directories.filter((item) => item.path !== directory.path)) })
            ),
            h(
              "div",
              { className: "v-capability-dir-options" },
              h(Checkbox, { label: "\u9012\u5F52\u626B\u63CF", checked: directory.recursive, onChange: (value) => setDirectories(directories.map((item) => item.path === directory.path ? { ...item, recursive: value } : item)) }),
              h("label", { className: "v-check" }, "\u6700\u5927\u6DF1\u5EA6", h("input", { className: "v-input", style: { width: "64px", height: "26px" }, type: "number", value: directory.maxDepth, disabled: !directory.recursive, onChange: (event) => setDirectories(directories.map((item) => item.path === directory.path ? { ...item, maxDepth: Math.max(1, Math.min(32, Number(event.target.value) || 8)) } : item)) })),
              h(Checkbox, { label: "\u8DDF\u968F\u7B26\u53F7\u94FE\u63A5", checked: directory.followSymlinks, onChange: (value) => setDirectories(directories.map((item) => item.path === directory.path ? { ...item, followSymlinks: value } : item)) }),
              row !== void 0 && (row.warnings ?? []).length > 0 ? h("span", { className: "v-capability-meta" }, `\u8BCA\u65AD ${(row.warnings ?? []).length} \u6761`) : null
            ),
            row !== void 0 && (row.warnings ?? []).length > 0 ? h("details", { className: "v-capability-warnings" }, h("summary", null, `\u67E5\u770B\u8BCA\u65AD (${(row.warnings ?? []).length})`), ...(row.warnings ?? []).map((warning, warningIndex) => h("div", { key: warningIndex, className: "v-muted" }, `- ${warning}`))) : null
          );
        }),
        h(
          "details",
          { className: "v-capability-help" },
          h("summary", null, "\u4E3A\u4EC0\u4E48\u76EE\u5F55\u91CC\u6709 Skill \u5374\u626B\u63CF\u4E0D\u5230\uFF1F"),
          h("div", { className: "v-muted" }, "1. \u76EE\u5F55\u662F\u5426\u542F\u7528\u300C\u9012\u5F52\u626B\u63CF\u300D\uFF1F"),
          h("div", { className: "v-muted" }, "2. \u652F\u6301 \u6839\u76EE\u5F55/<name>/SKILL.md\u3001\u6839\u76EE\u5F55/category/<name>/SKILL.md\u3001\u6839\u76EE\u5F55/<name>.md\u3002"),
          h("div", { className: "v-muted" }, "3. \u6587\u4EF6\u662F\u5426\u8D85\u8FC7\u6700\u5927\u6587\u4EF6\u5927\u5C0F\uFF1F"),
          h("div", { className: "v-muted" }, "4. frontmatter \u662F\u5426\u5305\u542B name\uFF08kebab-case\uFF09\u548C description\uFF1F"),
          h("div", { className: "v-muted" }, "5. \u76EE\u5F55\u662F\u5426\u5728\u6392\u9664\u5217\u8868\u4E2D\uFF08node_modules\u3001.git\u3001dist \u7B49\uFF09\uFF1F"),
          h("div", { className: "v-muted" }, "6. \u662F\u5426\u8D85\u8FC7\u6700\u5927\u9012\u5F52\u6DF1\u5EA6\u6216\u6700\u5927\u6280\u80FD\u6570\uFF1F"),
          h("div", { className: "v-muted" }, "7. \u6269\u5C55\u540D\u662F\u5426\u4E3A .md\uFF08\u5927\u5C0F\u5199\u4E0D\u654F\u611F\uFF09\uFF1F")
        ),
        h(SectionTitle, { text: "\u6E10\u8FDB\u5F0F\u52A0\u8F7D" }),
        h(Checkbox, { label: "\u542F\u7528\u6E10\u8FDB\u5F0F\u52A0\u8F7D\uFF08\u53EA\u6CE8\u5165\u76EE\u5F55\uFF0CAgent \u6309\u9700\u52A0\u8F7D\u6B63\u6587\uFF09", checked: progressive.enabled, onChange: (value) => setProgressive({ ...progressive, enabled: value }) }),
        h(
          "div",
          { className: "v-form-grid" },
          h(Field, { label: "\u76EE\u5F55\u6761\u6570\u4E0A\u9650\uFF081-128\uFF09" }, h(TextInput, { value: String(progressive.catalogSize), onChange: (value) => setProgressive({ ...progressive, catalogSize: Math.max(1, Math.min(128, Number(value) || 8)) }), ariaLabel: "\u76EE\u5F55\u6761\u6570" })),
          h(Field, { label: "\u5355\u6B21\u8FD0\u884C\u6700\u591A\u52A0\u8F7D\uFF081-128\uFF09" }, h(TextInput, { value: String(progressive.maxLoadedSkillsPerRun), onChange: (value) => setProgressive({ ...progressive, maxLoadedSkillsPerRun: Math.max(1, Math.min(128, Number(value) || 4)) }), ariaLabel: "\u6700\u591A\u52A0\u8F7D\u6280\u80FD" })),
          h(Field, { label: "\u52A0\u8F7D\u603B\u5B57\u8282\u4E0A\u9650" }, h(TextInput, { value: String(progressive.maxLoadedBytesPerRun), onChange: (value) => setProgressive({ ...progressive, maxLoadedBytesPerRun: Math.max(1024, Number(value) || 131072) }), ariaLabel: "\u52A0\u8F7D\u5B57\u8282\u4E0A\u9650" })),
          h(Field, { label: "\u626B\u63CF\u6280\u80FD\u603B\u6570\u4E0A\u9650\uFF081-128\uFF09" }, h(TextInput, { value: String(maxSkills), onChange: (value) => setMaxSkills(Math.max(1, Math.min(128, Number(value) || 128))), ariaLabel: "\u6280\u80FD\u603B\u6570\u4E0A\u9650" }))
        ),
        h(SectionTitle, { text: `\u6280\u80FD\uFF08${skillList.length}\uFF09` }),
        skillList.length === 0 ? h(Empty, { text: "\u8FD8\u6CA1\u6709\u626B\u63CF\u5230\u6280\u80FD\u3002\u6DFB\u52A0\u76EE\u5F55\u540E\u70B9\u51FB\u91CD\u65B0\u626B\u63CF\u3002" }) : skillList.map((skill) => h(
          "div",
          { key: String(skill.name), className: "v-capability-card" },
          h(
            "div",
            { className: "v-card-head" },
            h("strong", { className: "v-card-title", style: { flex: 1 } }, String(skill.name)),
            h("span", { className: "v-badge", "data-tone": skill.modelInvocable ? "success" : "warning" }, skill.modelInvocable ? "\u53EF\u6A21\u578B\u8C03\u7528" : "\u4EC5\u7528\u6237\u8C03\u7528")
          ),
          h("div", { className: "v-muted" }, String(skill.description)),
          h("div", { className: "v-card-sub" }, `${String(skill.path)} \xB7 ${Math.round(Number(skill.bytes) / 1024 * 10) / 10} KB`),
          h(
            "div",
            { className: "v-inline" },
            h(Button, { label: "\u67E5\u770B\u6307\u4EE4", size: "sm", onClick: () => {
              void openSkill(String(skill.name));
            } }),
            h(Button, { label: "\u590D\u5236\u540D\u79F0", size: "sm", variant: "ghost", onClick: () => {
              void navigator.clipboard?.writeText(String(skill.name));
              store.notify("success", "\u6280\u80FD\u540D\u5DF2\u590D\u5236");
            } })
          )
        )),
        (scan?.invalid.length ?? 0) > 0 ? h(
          "div",
          null,
          h(SectionTitle, { text: `\u65E0\u6CD5\u52A0\u8F7D\u7684\u6761\u76EE\uFF08${scan?.invalid.length ?? 0}\uFF09` }),
          ...(scan?.invalid ?? []).map((entry, index) => h(
            "div",
            { key: `${entry.path}-${index}`, className: "v-capability-row" },
            h("span", { className: "v-badge", "data-tone": "danger" }, "\u9519\u8BEF"),
            h("code", { className: "v-capability-path" }, entry.path),
            h("span", { className: "v-capability-meta" }, entry.reason)
          ))
        ) : null
      ) : null,
      tab === "mcp" ? h(
        "div",
        null,
        h("p", { className: "v-muted" }, "MCP \u670D\u52A1\u7531 DSH \u5168\u5C40\u7BA1\u7406\u3002\u672C\u9875\u53EA\u8BFB\u53D6\u72B6\u6001\u3001\u63A2\u6D4B/\u91CD\u542F\uFF0C\u5E76\u51B3\u5B9A\u54EA\u4E9B Agent \u53EF\u4EE5\u4F7F\u7528\u3002\u73AF\u5883\u53D8\u91CF/\u8BF7\u6C42\u5934\u4E2D\u53EF\u7528 ${secret:FOFA_KEY} \u5F15\u7528\u201C\u8BBE\u7F6E \u2192 \u5BC6\u94A5\u4E0E\u4EE4\u724C\u201D\u4FDD\u5B58\u7684\u503C\uFF1B\u8FD9\u4E9B\u503C\u4E0D\u4F1A\u5199\u8FDB MCP \u914D\u7F6E\u672C\u8EAB\u3002"),
        h(
          "div",
          { className: "v-inline", style: { marginBottom: "10px" } },
          h(Button, { label: "\u6DFB\u52A0 MCP \u670D\u52A1", size: "sm", onClick: () => {
            setEditingServer(null);
            setServerDraft({ name: "", transport: "streamable-http", command: "", args: "", env: "", url: "", headers: "", startupTimeoutMs: 3e4 });
            setAddingServer(true);
          } }),
          h(Button, { label: "\u5237\u65B0\u72B6\u6001", size: "sm", variant: "ghost", onClick: () => {
            void load();
          } })
        ),
        configuredMcpCards.length > 0 ? h("div", { style: { marginBottom: "12px" } }, h("div", { className: "v-card-sub" }, "\u5DF2\u914D\u7F6E\u7684\u63D2\u4EF6\u4FA7 MCP \u670D\u52A1"), configuredMcpCards) : null,
        mcpContent
      ) : null,
      tab === "assign" ? h(
        "div",
        null,
        h("p", { className: "v-muted" }, "\u51B3\u5B9A\u6BCF\u4E2A\u89D2\u8272\u53EF\u4EE5\u4F7F\u7528\u54EA\u4E9B\u6280\u80FD\u548C MCP\u3002\u6280\u80FD\u4F1A\u5728\u8FD0\u884C\u524D\u6CE8\u5165\u63D0\u793A\u8BCD\uFF1BMCP \u53EA\u653E\u884C\u5DF2\u5206\u914D\u670D\u52A1\u7684\u5DE5\u5177\u3002"),
        ...CAPABILITY_ROLE_KEYS.map((role) => h(
          "div",
          { key: role, className: "v-assign-row" },
          h("div", { className: "v-assign-role" }, h("strong", null, roleLabel(role)), h("span", null, `${(skillAssign[role] ?? []).length} \u6280\u80FD \xB7 ${(mcpAssign[role] ?? []).length} MCP`)),
          h("div", { className: "v-assign-chips" }, ...[
            ...(skillAssign[role] ?? []).slice(0, 2).map((name) => h("span", { key: name, className: "v-chip" }, name)),
            ...(mcpAssign[role] ?? []).slice(0, 2).map((name) => h("span", { key: `m-${name}`, className: "v-chip" }, `MCP:${name}`))
          ]),
          h(Button, { label: "\u7F16\u8F91\u6302\u8F7D", size: "sm", onClick: () => setEditingRole(role) })
        ))
      ) : null,
      tab === "ai" ? h(
        "div",
        null,
        h("div", { className: "v-warning-box" }, "AI \u6839\u636E\u6280\u80FD\u63CF\u8FF0\u3001MCP \u72B6\u6001\u548C\u89D2\u8272\u804C\u8D23\u751F\u6210\u6302\u8F7D\u5EFA\u8BAE\uFF1B\u5EFA\u8BAE\u4E0D\u4F1A\u81EA\u52A8\u4FDD\u5B58\uFF0C\u5FC5\u987B\u786E\u8BA4\u540E\u4FDD\u5B58\u3002"),
        h(
          "div",
          { className: "v-form-grid" },
          h(Field, { label: "AI \u6A21\u578B\u6863\u4F4D" }, h(
            "select",
            { className: "v-select", value: ai.tier, onChange: (event) => setAi({ ...ai, tier: event.target.value }) },
            h("option", { value: "" }, "\u8DDF\u968F DSH \u9ED8\u8BA4"),
            ...["fast", "deep", "vision", "dsh"].map((key) => {
              const tier = config.modelTiers[key];
              const ok = tier !== void 0 && tier.provider.trim().length > 0 && tier.model.trim().length > 0;
              return h("option", { key, value: key }, `${key} \xB7 ${tier?.label ?? key}${ok ? "" : "\uFF08\u672A\u914D\u7F6E\uFF09"}`);
            }),
            ...Object.entries(config.modelTiers ?? {}).filter(([key]) => !["fast", "deep", "vision", "dsh"].includes(key)).map(([key, tier]) => h("option", { key, value: key }, `${key} \xB7 ${tier.label}`))
          )),
          h(Field, { label: "\u5206\u914D\u6A21\u5F0F" }, h(
            "select",
            { className: "v-select", value: ai.mode, onChange: (event) => setAi({ ...ai, mode: event.target.value === "replace" ? "replace" : "merge" }) },
            h("option", { value: "merge" }, "\u5408\u5E76\u8865\u9F50"),
            h("option", { value: "replace" }, "\u5B8C\u5168\u91CD\u6392")
          )),
          h(Field, { label: "\u6BCF\u89D2\u8272\u6280\u80FD\u4E0A\u9650" }, h(TextInput, { value: String(ai.maxSkillsPerRole), onChange: (value) => setAi({ ...ai, maxSkillsPerRole: Math.max(1, Math.min(20, Number(value) || 8)) }), ariaLabel: "AI \u6280\u80FD\u4E0A\u9650" })),
          h(Field, { label: "\u6BCF\u89D2\u8272 MCP \u4E0A\u9650" }, h(TextInput, { value: String(ai.maxMcpPerRole), onChange: (value) => setAi({ ...ai, maxMcpPerRole: Math.max(1, Math.min(10, Number(value) || 4)) }), ariaLabel: "AI MCP \u4E0A\u9650" }))
        ),
        h("p", { className: "v-muted" }, aiTier.length === 0 ? "\u5B9E\u9645\u6A21\u578B\uFF1A\u8DDF\u968F DSH \u9ED8\u8BA4\u6A21\u578B" : aiValid ? `\u5B9E\u9645\u6A21\u578B\uFF1A${routeSummary(tierRoute)}` : aiTier === "fast" ? "\u5FEB\u901F\u6863\uFF08fast\uFF09\u5C1A\u672A\u914D\u7F6E provider/model\u3002\u8BF7\u5148\u5728\u6A21\u578B\u6863\u4F4D\u8865\u5168\uFF0C\u6216\u9009\u62E9\u201C\u8DDF\u968F DSH \u9ED8\u8BA4\u201D\u3002" : `\u6863\u4F4D ${aiTier} \u5C1A\u672A\u914D\u7F6E provider/model\u3002`),
        h(SectionTitle, { text: "\u53D1\u7ED9 AI \u7684\u63D0\u793A\u8BCD\uFF08\u53EF\u76F4\u63A5\u7F16\u8F91\uFF09" }),
        h(Field, { label: "System \u63D0\u793A\u8BCD", className: "v-prompt-box-field" }, h(TextArea, { value: systemPrompt, onChange: setSystemPrompt, rows: 30, className: "v-prompt-input v-prompt-box", ariaLabel: "AI System \u63D0\u793A\u8BCD" })),
        h(Field, { label: "User \u63D0\u793A\u8BCD\uFF08\u6A21\u677F\u53D8\u91CF\uFF1A{{skillsJson}} {{mcpJson}} {{rolesJson}} {{maxSkillsPerRole}} {{maxMcpPerRole}} {{mode}}\uFF09", className: "v-prompt-box-field" }, h(TextArea, { value: userPrompt, onChange: setUserPrompt, rows: 30, className: "v-prompt-input v-prompt-box", ariaLabel: "AI User \u63D0\u793A\u8BCD" })),
        h(Field, { label: "\u5982\u679C\u8FD9\u6B21\u914D\u5F97\u4E0D\u597D\uFF0C\u544A\u8BC9 AI \u600E\u4E48\u6539\uFF08\u53EF\u9009\uFF09", className: "v-prompt-box-field" }, h(TextArea, { value: feedback, onChange: setFeedback, rows: 9, className: "v-prompt-box", placeholder: "\u4F8B\u5982\uFF1A\u4FE1\u606F\u6536\u96C6\u4E0D\u8981\u6302 MCP\uFF1B\u6F0F\u6D1E\u63A2\u6D4B\u591A\u7ED9 web \u6280\u80FD\uFF1B\u62A5\u544A\u89D2\u8272\u53EA\u4FDD\u7559\u62A5\u544A\u6280\u80FD", ariaLabel: "AI \u53CD\u9988" })),
        h(Button, { label: busy === "ai" ? "AI \u5206\u6790\u4E2D\u2026" : "AI \u81EA\u52A8\u914D\u7F6E", size: "lg", loading: busy === "ai", disabled: !aiValid || skillList.length === 0, disabledReason: !aiValid ? aiTier === "fast" ? "\u5FEB\u901F\u6863 fast \u5C1A\u672A\u914D\u7F6E provider/model\uFF1B\u53EF\u6539\u7528\u8DDF\u968F DSH \u6216\u5148\u8865\u5168 fast \u6863" : "AI \u6863\u4F4D\u7F3A\u5C11 provider/model" : "\u6CA1\u6709\u53EF\u5206\u6790\u7684\u6280\u80FD", onClick: () => {
          setBusy("ai");
          void store.scanSkills({ refresh: true, directories, maxFileBytes: initial.skills.maxFileBytes, maxSkills }).then((current) => {
            if (current === null || current.skills.length === 0) {
              store.notify("error", "\u6CA1\u6709\u53EF\u5206\u6790\u7684\u6280\u80FD\u3002\u8BF7\u68C0\u67E5\u76EE\u5F55\u3001\u9012\u5F52\u626B\u63CF\u548C\u626B\u63CF\u8BCA\u65AD\u3002");
              return null;
            }
            setScan(current);
            return store.recommendCapability({ tier: aiTier, mode: ai.mode, maxSkillsPerRole: String(ai.maxSkillsPerRole), maxMcpPerRole: String(ai.maxMcpPerRole), systemPrompt, userPrompt, feedback, directories, maxFileBytes: initial.skills.maxFileBytes, maxSkills: initial.skills.maxSkills });
          }).then((result) => {
            if (result !== void 0 !== void 0) setAiResult(result);
          }).finally(() => setBusy(""));
        } }),
        aiResult === null ? null : h(
          "div",
          null,
          h("p", { className: "v-muted" }, String(aiResult.summary ?? "\u5DF2\u751F\u6210\u5EFA\u8BAE")),
          h(Button, { label: "\u5E94\u7528\u5EFA\u8BAE", variant: "primary", onClick: () => {
            const assignments = aiResult.assignments;
            if (assignments !== void 0) {
              const validSkills = new Set(skillList.filter((skill) => skill.modelInvocable === true).map((skill) => String(skill.name)));
              const validMcp = new Set(mcpServices.filter((service) => service.status === "connected").map((service) => String(service.name)));
              let ignored = 0;
              setSkillAssign(Object.fromEntries(Object.entries(assignments).map(([key, value]) => [key, (ai.mode === "replace" ? [] : skillAssign[key] ?? []).concat(value.skills.filter((name) => {
                const ok = validSkills.has(name);
                if (!ok) ignored++;
                return ok;
              })).filter((item, index, list) => list.indexOf(item) === index)])));
              setMcpAssign(Object.fromEntries(Object.entries(assignments).map(([key, value]) => [key, (ai.mode === "replace" ? [] : mcpAssign[key] ?? []).concat(value.mcp.filter((name) => {
                const ok = validMcp.has(name);
                if (!ok) ignored++;
                return ok;
              })).filter((item, index, list) => list.indexOf(item) === index)])));
              store.notify(ignored > 0 ? "error" : "success", ignored > 0 ? `\u5DF2\u5FFD\u7565 ${ignored} \u4E2A\u5DF2\u5931\u6548\u6280\u80FD/MCP\uFF0C\u8BF7\u91CD\u65B0\u626B\u63CF\u540E\u518D\u786E\u8BA4` : "AI \u5EFA\u8BAE\u5DF2\u5E94\u7528\uFF0C\u5C1A\u672A\u4FDD\u5B58");
            }
            setAiResult(null);
            setTab("assign");
          } })
        )
      ) : null,
      h("div", { className: "v-form-actions" }, h(Button, { label: "\u4FDD\u5B58\u6280\u80FD\u4E0E MCP \u8BBE\u7F6E", variant: "primary", onClick: save })),
      addingServer ? h(Modal, {
        title: editingServer === null ? "\u6DFB\u52A0 MCP \u670D\u52A1" : "\u7F16\u8F91 MCP \u670D\u52A1",
        onClose: () => {
          setAddingServer(false);
          setEditingServer(null);
        },
        actions: [
          h(Button, { key: "cancel", label: "\u53D6\u6D88", variant: "ghost", onClick: () => {
            setAddingServer(false);
            setEditingServer(null);
          } }),
          h(Button, { key: "ok", label: editingServer === null ? "\u6DFB\u52A0" : "\u4FDD\u5B58", variant: "primary", onClick: () => {
            const name = String(serverDraft.name ?? "").trim();
            if (!/^[A-Za-z0-9_-]{1,64}$/.test(name)) {
              store.notify("error", "\u670D\u52A1\u540D\u53EA\u80FD\u5305\u542B\u5B57\u6BCD\u3001\u6570\u5B57\u3001_\u3001-");
              return;
            }
            if (servers.some((row) => row.name === name && row.name !== editingServer)) {
              store.notify("error", "\u670D\u52A1\u540D\u5DF2\u5B58\u5728");
              return;
            }
            const transport = serverDraft.transport === "stdio" ? "stdio" : "streamable-http";
            if (transport === "stdio" && String(serverDraft.command ?? "").trim().length === 0) {
              store.notify("error", "stdio \u5FC5\u987B\u586B\u5199\u547D\u4EE4");
              return;
            }
            if (transport === "streamable-http" && String(serverDraft.url ?? "").trim().length === 0) {
              store.notify("error", "HTTP/SSE \u5FC5\u987B\u586B\u5199 URL");
              return;
            }
            const parseMap = (value) => Object.fromEntries(String(value ?? "").split("\n").map((line) => line.split("=")).filter((parts) => parts.length >= 2).map(([key, ...rest]) => [key.trim(), rest.join("=").trim()]));
            const envMap = parseMap(serverDraft.env);
            const headerMap = parseMap(serverDraft.headers);
            const secretLike = Object.entries({ ...envMap, ...headerMap }).some(([key, value]) => !value.includes("${credential:") && !value.includes("${secret:") && (/authorization|cookie|token|secret|password|api[-_]?key/i.test(key) || /^(bearer\s+)?[A-Za-z0-9_\-]{24,}$/.test(value)));
            if (secretLike) store.notify("info", "\u68C0\u6D4B\u5230\u7591\u4F3C\u660E\u6587\u51ED\u636E\uFF1A\u5C06\u6309\u5F53\u524D\u4E2A\u4EBA\u672C\u5730\u63D2\u4EF6\u7B56\u7565\u660E\u6587\u4FDD\u5B58\uFF0C\u8BF7\u6CE8\u610F settings.json \u672C\u673A\u53EF\u89C1\u3002");
            const nextServer = { name, enabled: true, transport, command: String(serverDraft.command ?? ""), args: String(serverDraft.args ?? "").split(/\s+/).filter(Boolean), env: envMap, cwd: "", url: String(serverDraft.url ?? ""), headers: headerMap, startupTimeoutMs: Number(serverDraft.startupTimeoutMs) || 3e4 };
            setServers(editingServer === null ? [...servers, nextServer] : servers.map((row) => row.name === editingServer ? { ...nextServer, enabled: row.enabled !== false } : row));
            setAddingServer(false);
            setEditingServer(null);
            setServerDraft({ name: "", transport: "streamable-http", command: "", args: "", env: "", url: "", headers: "", startupTimeoutMs: 3e4 });
          } })
        ]
      }, h(
        "div",
        null,
        h(Field, { label: "\u670D\u52A1\u540D / \u5DE5\u5177\u547D\u540D\u7A7A\u95F4" }, h(TextInput, { value: String(serverDraft.name ?? ""), onChange: (value) => setServerDraft({ ...serverDraft, name: value }), ariaLabel: "MCP \u670D\u52A1\u540D", placeholder: "\u5982 github" })),
        h(Field, { label: "\u4F20\u8F93\u8303\u5F0F" }, h(
          "select",
          { className: "v-select", value: String(serverDraft.transport), onChange: (event) => setServerDraft({ ...serverDraft, transport: event.target.value }) },
          h("option", { value: "streamable-http" }, "Streamable HTTP\uFF08\u517C\u5BB9 SSE/HTTP MCP\uFF09"),
          h("option", { value: "stdio" }, "stdio\uFF08\u672C\u5730\u8FDB\u7A0B\uFF09")
        )),
        String(serverDraft.transport) === "stdio" ? h(
          Fragment,
          null,
          h(Field, { label: "\u547D\u4EE4" }, h(TextInput, { value: String(serverDraft.command ?? ""), onChange: (value) => setServerDraft({ ...serverDraft, command: value }), ariaLabel: "MCP \u547D\u4EE4" })),
          h(Field, { label: "\u53C2\u6570\uFF08\u7A7A\u683C\u5206\u9694\uFF09" }, h(TextInput, { value: String(serverDraft.args ?? ""), onChange: (value) => setServerDraft({ ...serverDraft, args: value }), ariaLabel: "MCP \u53C2\u6570" })),
          h(Field, { label: "\u73AF\u5883\u53D8\u91CF\uFF08\u6BCF\u884C key=value\uFF1B\u53EF\u7528 ${secret:KEY}\uFF09" }, h(TextArea, { value: String(serverDraft.env ?? ""), onChange: (value) => setServerDraft({ ...serverDraft, env: value }), rows: 3, ariaLabel: "MCP \u73AF\u5883\u53D8\u91CF" }))
        ) : h(
          Fragment,
          null,
          h(Field, { label: "MCP URL" }, h(TextInput, { value: String(serverDraft.url ?? ""), onChange: (value) => setServerDraft({ ...serverDraft, url: value }), ariaLabel: "MCP URL", placeholder: "https://host/mcp" })),
          h(Field, { label: "\u8BF7\u6C42\u5934\uFF08\u6BCF\u884C key=value\uFF1B\u53EF\u7528 ${secret:KEY}\uFF09" }, h(TextArea, { value: String(serverDraft.headers ?? ""), onChange: (value) => setServerDraft({ ...serverDraft, headers: value }), rows: 3, ariaLabel: "MCP \u8BF7\u6C42\u5934" }))
        ),
        h(Field, { label: "\u542F\u52A8\u8D85\u65F6\uFF08\u6BEB\u79D2\uFF09" }, h(TextInput, { value: String(serverDraft.startupTimeoutMs ?? 3e4), onChange: (value) => setServerDraft({ ...serverDraft, startupTimeoutMs: value }), ariaLabel: "MCP \u542F\u52A8\u8D85\u65F6" }))
      )) : null,
      viewSkill === null ? null : h(Modal, {
        title: `\u6280\u80FD\u6307\u4EE4\uFF1A${viewSkill.name}`,
        onClose: () => setViewSkill(null),
        actions: [h(Button, { key: "copy", label: "\u590D\u5236\u5B8C\u6574\u6307\u4EE4", onClick: () => {
          void navigator.clipboard?.writeText(viewSkill.content);
          store.notify("success", "\u6280\u80FD\u6307\u4EE4\u5DF2\u590D\u5236");
        } }), h(Button, { key: "close", label: "\u5173\u95ED", variant: "ghost", onClick: () => setViewSkill(null) })]
      }, h("pre", { className: "v-code-block", style: { maxHeight: "520px", overflow: "auto" } }, viewSkill.content)),
      editingRole === null ? null : h(
        Modal,
        {
          title: `\u914D\u7F6E\u300C${roleLabel(editingRole)}\u300D\u7684\u6302\u8F7D`,
          onClose: () => setEditingRole(null),
          actions: [h(Button, { key: "cancel", label: "\u53D6\u6D88", variant: "ghost", onClick: () => setEditingRole(null) }), h(Button, { key: "ok", label: "\u4FDD\u5B58\u6302\u8F7D", variant: "primary", onClick: () => setEditingRole(null) })]
        },
        h(
          "div",
          { className: "v-assign-editor" },
          h("h4", null, "\u6280\u80FD"),
          ...skillList.filter((skill) => skill.modelInvocable === true).map((skill) => h(Checkbox, { key: String(skill.name), label: `${String(skill.name)} \xB7 ${String(skill.description)}`, checked: (skillAssign[editingRole] ?? []).includes(String(skill.name)), onChange: (value) => setSkillAssign({ ...skillAssign, [editingRole]: value ? [...skillAssign[editingRole] ?? [], String(skill.name)] : (skillAssign[editingRole] ?? []).filter((name) => name !== String(skill.name)) }) })),
          h("h4", null, "MCP \u670D\u52A1"),
          ...mcpServices.filter((service) => service.status === "connected").map((service) => h(Checkbox, { key: String(service.name), label: String(service.name), checked: (mcpAssign[editingRole] ?? []).includes(String(service.name)), onChange: (value) => setMcpAssign({ ...mcpAssign, [editingRole]: value ? [...mcpAssign[editingRole] ?? [], String(service.name)] : (mcpAssign[editingRole] ?? []).filter((name) => name !== String(service.name)) }) }))
        )
      )
    );
  }

  // src/client/components/WechatPanel.tsx
  function Check({ label, checked, onChange }) {
    return h("label", { className: "v-check" }, h("input", { type: "checkbox", checked, onChange: (event) => onChange(event.target.checked) }), label);
  }
  function WechatPanel({ config, store, t }) {
    const wechat = config.wechat ?? {};
    const [qr, setQr] = useState(null);
    useEffect(() => {
      const timer = window.setInterval(() => {
        void store.loadConfig();
      }, 3e4);
      return () => window.clearInterval(timer);
    }, [store]);
    const [status, setStatus] = useState("");
    const [pin, setPin] = useState("");
    const [needPin, setNeedPin] = useState(false);
    const [busy, setBusy] = useState(false);
    const [baseUrl, setBaseUrl] = useState(String(wechat.baseUrl ?? "https://ilinkai.weixin.qq.com"));
    const [baseUrlDirty, setBaseUrlDirty] = useState(false);
    const pinRef = useRef(pin);
    useEffect(() => {
      pinRef.current = pin;
    }, [pin]);
    useEffect(() => {
      if (!baseUrlDirty) setBaseUrl(String(wechat.baseUrl ?? "https://ilinkai.weixin.qq.com"));
    }, [wechat.baseUrl, baseUrlDirty]);
    useEffect(() => {
      if (qr === null) return;
      let cancelled = false;
      let timer;
      const poll = async () => {
        if (cancelled) return;
        setBusy(true);
        const result = await store.pollWechatLogin(qr.qrcode, pinRef.current ?? "");
        if (cancelled) return;
        setBusy(false);
        if (result === null) {
          timer = window.setTimeout(() => {
            void poll();
          }, 3e3);
          return;
        }
        setStatus(result.message ?? result.status);
        if (result.bound === true) {
          setQr(null);
          setStatus("\u5DF2\u7ED1\u5B9A\uFF0C\u6D88\u606F\u4F1A\u8F6C\u53D1\u7ED9\u5F53\u524D\u9879\u76EE\u603B\u6307\u6325");
          return;
        }
        if (result.needVerifyCode === true) setNeedPin(true);
        if (result.status === "expired" || result.status === "verify_code_blocked") {
          setQr(null);
          return;
        }
        timer = window.setTimeout(() => {
          void poll();
        }, 2500);
      };
      timer = window.setTimeout(() => {
        void poll();
      }, 1200);
      return () => {
        cancelled = true;
        if (timer !== void 0) window.clearTimeout(timer);
      };
    }, [qr, store]);
    const start = () => {
      setBusy(true);
      setStatus("");
      setNeedPin(false);
      setPin("");
      void store.startWechatLogin().then((result) => {
        if (result !== null) setQr(result);
        else setStatus("\u65E0\u6CD5\u83B7\u53D6\u4E8C\u7EF4\u7801");
      }).finally(() => setBusy(false));
    };
    const fields = h(
      "div",
      { className: "v-form-grid" },
      h(Field, { label: "\u6865\u63A5\u72B6\u6001" }, h("span", { className: "v-muted" }, wechat.bridgeStatus === "online" ? "\u5728\u7EBF" : wechat.bridgeStatus === "awaiting_first_message" ? "\u7B49\u5F85\u9996\u6761\u6D88\u606F" : wechat.bridgeStatus === "degraded" ? "\u8FDE\u63A5\u5F02\u5E38" : wechat.bridgeStatus === "connecting" ? "\u8FDE\u63A5\u4E2D" : wechat.bridgeStatus === "binding" ? "\u626B\u7801\u7ED1\u5B9A\u4E2D" : wechat.bridgeStatus === "disabled" ? "\u5DF2\u7981\u7528" : "\u672A\u7ED1\u5B9A")),
      h(Field, { label: "\u6700\u8FD1\u8F6E\u8BE2" }, h("span", { className: "v-muted" }, String(wechat.lastPollAt ? new Date(wechat.lastPollAt).toLocaleString() : "\u2014"))),
      h(Field, { label: "\u6700\u8FD1\u6536\u6D88\u606F" }, h("span", { className: "v-muted" }, String(wechat.lastMessageAt ? new Date(wechat.lastMessageAt).toLocaleString() : "\u2014"))),
      h(Field, { label: "\u6700\u8FD1\u53D1\u6D88\u606F" }, h("span", { className: "v-muted" }, String(wechat.lastSendAt ? new Date(wechat.lastSendAt).toLocaleString() : "\u2014"))),
      h(Field, { label: "\u7ED1\u5B9A\u72B6\u6001" }, h("div", { className: "v-inline" }, h("span", { className: "v-badge", "data-tone": wechat.enabled === true ? "success" : "neutral" }, wechat.enabled === true ? "\u5DF2\u542F\u7528" : "\u672A\u542F\u7528"), h("span", { className: "v-muted" }, wechat.botId ? `Bot ${wechat.botId}` : "\u672A\u7ED1\u5B9A"))),
      h(Field, { label: "\u9ED8\u8BA4\u63A5\u6536\u4EBA" }, h("span", { className: "v-muted" }, wechat.defaultTo || "\u626B\u7801\u540E\u81EA\u52A8\u5199\u5165")),
      h(Field, { label: "\u5FAE\u4FE1\u5F53\u524D\u9879\u76EE" }, h("span", { className: "v-muted" }, wechat.projectId || "\u672A\u9009\u62E9\uFF1B\u53EF\u5728\u5FAE\u4FE1\u53D1\u9001 /project \u9009\u62E9")),
      h(Field, { label: "ClawBot Base URL" }, h(TextInput, { value: baseUrl, onChange: (value) => {
        setBaseUrlDirty(true);
        setBaseUrl(value);
      }, ariaLabel: "ClawBot Base URL" })),
      h(Field, { label: "\u4FDD\u5B58 Base URL" }, h(Button, { label: "\u4FDD\u5B58", size: "sm", onClick: () => {
        setBaseUrlDirty(false);
        void store.saveConfig({ wechat: { ...wechat, baseUrl: baseUrl.trim() || "https://ilinkai.weixin.qq.com" } });
      } }))
    );
    const qrBlock = qr === null ? null : h(
      "div",
      { className: "v-wechat-qr" },
      needPin ? h("div", { className: "v-warning-box" }, "\u624B\u673A\u5FAE\u4FE1\u663E\u793A\u4E86\u9A8C\u8BC1\u6570\u5B57\uFF0C\u8BF7\u5728\u4E0B\u9762\u8F93\u5165\u540E\u7B49\u5F85\u786E\u8BA4\u3002") : null,
      needPin ? h(Field, { label: "\u5FAE\u4FE1\u9A8C\u8BC1\u6570\u5B57" }, h(TextInput, { value: pin, onChange: setPin, ariaLabel: "\u5FAE\u4FE1\u9A8C\u8BC1\u6570\u5B57" })) : null,
      h("img", { src: /^data:image\//i.test(qr.image) ? qr.image : `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(qr.image)}`, alt: "\u5FAE\u4FE1 ClawBot \u7ED1\u5B9A\u4E8C\u7EF4\u7801", className: "v-wechat-qr-img" }),
      h("a", { href: qr.image, target: "_blank", rel: "noreferrer", className: "v-wechat-link" }, "\u4E8C\u7EF4\u7801\u4E0D\u663E\u793A\uFF1F\u6253\u5F00\u5FAE\u4FE1\u7ED1\u5B9A\u9875"),
      h("p", { className: "v-muted" }, "\u5FAE\u4FE1 \u2192 \u6211 \u2192 \u8BBE\u7F6E \u2192 \u63D2\u4EF6 \u2192 \u626B\u63CF\u4E8C\u7EF4\u7801 / \u6309\u63D0\u793A\u786E\u8BA4\u3002"),
      h("p", { className: "v-muted" }, status || "\u7B49\u5F85\u626B\u7801\u2026")
    );
    return h(
      "div",
      null,
      h("p", { className: "v-muted" }, "\u628A\u5FAE\u4FE1 ClawBot \u5BF9\u63A5\u5230\u603B\u6307\u6325\u3002\u7ED1\u5B9A\u540E\uFF0C\u5FAE\u4FE1\u91CC\u53D1\u7684\u6D88\u606F\u4F1A\u8FDB\u5165\u5FAE\u4FE1\u5F53\u524D\u9879\u76EE\u7684\u603B\u6307\u6325\uFF1B\u53EF\u76F4\u63A5\u5728\u5FAE\u4FE1\u53D1\u9001 /help \u67E5\u770B\u6307\u4EE4\uFF0C\u53D1\u9001 /create \u9879\u76EE\u540D \u6388\u6743\u8303\u56F4 \u521B\u5EFA\u9879\u76EE\uFF0C\u6216\u53D1\u9001 /project \u9009\u62E9\u5DF2\u6709\u9879\u76EE\u3002\u603B\u6307\u6325\u56DE\u590D\u4F1A\u56DE\u5230\u5FAE\u4FE1\u3002"),
      fields,
      h(Check, { label: "\u542F\u7528\u5FAE\u4FE1 ClawBot \u6D88\u606F\u6865\u63A5", checked: wechat.enabled === true, onChange: (value) => {
        void store.saveConfig({ wechat: { ...wechat, enabled: value } });
      } }),
      wechat.lastError ? h("div", { className: "v-warning-box" }, String(wechat.lastError)) : null,
      h(SectionTitle, { text: "\u626B\u7801\u7ED1\u5B9A" }),
      h(
        "div",
        { className: "v-inline" },
        h(Button, { label: busy && qr !== null ? "\u8F6E\u8BE2\u4E2D\u2026" : "\u83B7\u53D6\u7ED1\u5B9A\u4E8C\u7EF4\u7801", variant: "primary", loading: busy && qr !== null, onClick: start }),
        h(Button, { label: "\u89E3\u9664\u7ED1\u5B9A", variant: "danger", disabled: wechat.enabled !== true && !wechat.botId, onClick: () => {
          if (!window.confirm("\u89E3\u9664\u5FAE\u4FE1 ClawBot \u7ED1\u5B9A\uFF1F")) return;
          void store.logoutWechat();
        } }),
        h(Button, { label: "\u91CD\u65B0\u8FDE\u63A5", onClick: () => {
          void store.reconnectWechat();
        } }),
        h(Button, { label: "\u53D1\u9001\u6D4B\u8BD5\u5E2E\u52A9", onClick: () => {
          void store.testWechatHelp();
        } })
      ),
      qrBlock,
      h("p", { className: "v-muted" }, "\u6D88\u606F\u4F1A\u53D1\u9001\u7ED9\u5F53\u524D\u9009\u4E2D\u7684\u9879\u76EE\u3002\u82E5\u6CA1\u6709\u9879\u76EE\u5904\u4E8E\u6253\u5F00\u72B6\u6001\uFF0C\u5FAE\u4FE1\u4F1A\u6536\u5230\u201C\u8BF7\u5148\u6253\u5F00\u9879\u76EE\u201D\u7684\u63D0\u793A\u3002")
    );
  }

  // src/client/components/SettingsDrawer.tsx
  var CORE_AUTOMATION_ROLE_KEYS = ["commander", "staff"];
  var AUTOMATION_COMMANDER_INSTRUCTION = [
    "\u5B9A\u65F6\u5DE1\u68C0\uFF1A\u53EA\u8BFB\u67E5\u770B\u5F53\u524D\u8BA1\u5212\u3001Task\u3001\u63A2\u7D22\u56FE\u3001\u8D44\u4EA7\u4E0E\u6700\u8FD1\u8F68\u8FF9\uFF0C\u8BC6\u522B\u5F85\u6279\u51C6\u3001\u5F85\u6D3E\u53D1\u3001\u963B\u585E\u548C\u8FD4\u5DE5\u4EFB\u52A1\u3002",
    "\u6309\u5F53\u524D\u6388\u6743\u8BBE\u7F6E\u5904\u7406\uFF1A\u6388\u6743\u5168\u90E8\u5F00\u542F\u65F6\uFF0C\u6279\u51C6\u5E76\u6D3E\u53D1\u5DF2\u5C31\u7EEA\u4EFB\u52A1\u3001\u5904\u7406\u963B\u585E\uFF1B\u5E76\u8C03\u7528 venery_request_staff_review \u8BF7\u53C2\u8C0B\u68C0\u67E5\u5E76\u4F18\u5316\u5F53\u524D\u4EFB\u52A1\u6D41\u7A0B\uFF08\u53C2\u8C0B\u5FD9\u65F6\u7CFB\u7EDF\u4F1A\u6392\u961F\uFF09\u3002",
    "\u6388\u6743\u5168\u90E8\u5173\u95ED\u65F6\uFF0C\u53EA\u5411\u4EBA\u7C7B\u63D0\u51FA\u5EFA\u8BAE\u5E76\u7B49\u5F85\u786E\u8BA4\u3002\u4E0D\u8981\u6267\u884C\u626B\u63CF\uFF0C\u4E0D\u8981\u4EE3\u66FF QA \u9A8C\u6536\u3002"
  ].join("\n");
  var AUTOMATION_STAFF_INSTRUCTION = [
    "\u5B9A\u65F6\u6D41\u7A0B\u4F18\u5316\uFF1A\u53EA\u8BFB\u68C0\u67E5\u5F53\u524D\u8BA1\u5212\u3001Task DAG\u3001\u963B\u585E/\u8FD4\u5DE5\u3001\u63A2\u7D22\u56FE\u3001\u8D44\u4EA7\u4E0E\u6700\u8FD1\u8F68\u8FF9\u3002",
    "\u8BC6\u522B\u6D41\u7A0B\u7F3A\u53E3\uFF1A\u53EF\u5E76\u884C\u6216\u91CD\u590D\u4EFB\u52A1\u3001\u7F3A\u5931\u9636\u6BB5\u3001\u957F\u671F\u963B\u585E\u3001QA \u53CD\u590D\u9A73\u56DE\u3001\u5019\u9009\u52A8\u4F5C\u4E0D\u8DB3\u3001\u9884\u7B97\u98CE\u9669\u3002",
    "\u7528\u770B\u677F\u8BB0\u5F55\u53D1\u73B0\uFF1B\u6709\u660E\u786E\u9AD8\u4EF7\u503C\u8865\u5145\u65F6\uFF0C\u8C03\u7528 venery_task_create \u521B\u5EFA proposed \u4EFB\u52A1\u5E76\u8BF4\u660E\u7406\u7531\uFF1B\u8BC1\u636E\u5145\u5206\u65F6\u8C03\u7528 venery_candidate_propose\u3002",
    "\u4E0D\u8981\u6267\u884C\u547D\u4EE4\u6216\u626B\u63CF\uFF0C\u4E0D\u8981\u4FEE\u6539\u5DF2\u6279\u51C6\u8BA1\u5212\uFF0C\u4E0D\u8981\u76F4\u63A5\u6D3E\u53D1\uFF0C\u4E0D\u8981\u9A8C\u6536\u3002"
  ].join("\n");
  function coreAutomationRole(role) {
    return role === "commander" || role === "staff";
  }
  function automationTargetLabel(role) {
    return coreAutomationRole(role) ? `\u5524\u9192${roleLabel(role)}` : `\u521B\u5EFA${roleLabel(role)}\u4EFB\u52A1`;
  }
  function coreAutomationPreset(role) {
    const staff = role === "staff";
    return {
      id: staff ? "rule_core_staff_10m" : "rule_core_commander_10m",
      enabled: true,
      eventType: "interval.tick",
      filters: { kind: "", valuePattern: "", tag: "", status: "", minSeverity: "" },
      role,
      taskTemplate: {
        titleTemplate: staff ? "\u6BCF 10 \u5206\u949F\u68C0\u67E5\u5E76\u4F18\u5316\u4EFB\u52A1\u6D41\u7A0B" : "\u6BCF 10 \u5206\u949F\u5DE1\u68C0\u5E76\u6D3E\u53D1\u4EFB\u52A1",
        goalTemplate: staff ? AUTOMATION_STAFF_INSTRUCTION : AUTOMATION_COMMANDER_INSTRUCTION,
        acceptanceTemplate: staff ? "\u7531\u53C2\u8C0B\u7ED9\u51FA\u53EF\u6267\u884C\u7684\u6D41\u7A0B\u4F18\u5316\u5EFA\u8BAE" : "\u7531\u603B\u6307\u6325\u6309\u5F53\u524D\u6388\u6743\u63A8\u8FDB"
      },
      modelTier: "",
      skills: [],
      mcp: [],
      cooldownMs: 0,
      intervalMs: 6e5,
      dedupeKey: "",
      requiresApproval: false,
      maxAutomationDepth: 0,
      riskLevel: 0
    };
  }
  var TABS2 = ["operator", "custom", "models", "roles", "prompts", "agents", "capability", "skills", "mcp", "wechat", "security", "secrets", "exploration", "environment", "memory", "report", "automation", "board", "appearance"];
  var TAB_GROUPS = [
    { id: "identity", label: "\u8EAB\u4EFD\u4E0E\u6388\u6743", icon: "\u25C7", tabs: ["operator", "security", "secrets"] },
    { id: "models", label: "\u6A21\u578B\u4E0E Agent", icon: "\u2B21", tabs: ["custom", "models", "roles", "agents", "capability", "skills", "mcp", "wechat", "prompts"] },
    { id: "runtime", label: "\u8FD0\u884C\u4E0E\u81EA\u52A8\u5316", icon: "\u2630", tabs: ["exploration", "environment", "automation"] },
    { id: "content", label: "\u5185\u5BB9\u4E0E\u62A5\u544A", icon: "\u25A4", tabs: ["memory", "board", "report"] },
    { id: "system", label: "\u754C\u9762\u4E0E\u7CFB\u7EDF", icon: "\u25A3", tabs: ["appearance"] }
  ];
  var TAB_DESC = {
    operator: "\u64CD\u4F5C\u8005\u8EAB\u4EFD\u3001\u6388\u6743\u8303\u56F4\u4E0E\u786E\u8BA4\u7B56\u7565",
    security: "\u547D\u4EE4\u6388\u6743\u6A21\u5F0F\u3001\u8D85\u65F6\u4E0E Docker/sudo \u8FB9\u754C",
    secrets: "\u672C\u5730\u5DE5\u5177\u4EE4\u724C\u4E0E API Key\uFF08\u660E\u6587\u5199\u5165\u672C\u673A\uFF0C\u4E0D\u8FDB\u5165\u6A21\u578B\u4E0A\u4E0B\u6587\uFF09",
    custom: "\u81EA\u5B9A\u4E49\u6A21\u578B\u3001Base URL\u3001API Key \u4E0E\u534F\u8BAE",
    models: "\u6863\u4F4D\u7ED1\u5B9A\u3001\u8DEF\u7531\u9884\u89C8\u4E0E\u5B8C\u6574\u66FF\u6362\u4FDD\u5B58",
    roles: "\u89D2\u8272\u6863\u4F4D\u3001\u76F4\u63A5\u8986\u76D6\u4E0E\u89E3\u6790\u7ED3\u679C",
    prompts: "\u5168\u90E8\u7CFB\u7EDF\u63D0\u793A\u8BCD\u3001\u4E0A\u4E0B\u6587\u4E0E\u6A21\u677F",
    agents: "Agent \u9ED8\u8BA4\u8EAB\u4EFD\u4E0E\u8FD0\u884C\u65F6\u53C2\u6570",
    capability: "\u6280\u80FD\u76EE\u5F55\u3001MCP \u72B6\u6001\u3001\u89D2\u8272\u6302\u8F7D\u4E0E AI \u81EA\u52A8\u914D\u7F6E",
    wechat: "\u626B\u7801\u5BF9\u63A5\u5FAE\u4FE1 ClawBot\uFF0C\u4E0E\u603B\u6307\u6325\u5B9E\u65F6\u5BF9\u8BDD",
    skills: "\u6309\u4E13\u5458\u89D2\u8272\u914D\u7F6E\u9ED8\u8BA4\u6280\u80FD",
    mcp: "\u6309\u4E13\u5458\u89D2\u8272\u914D\u7F6E MCP \u670D\u52A1\u540D",
    exploration: "\u524D\u6CBF\u4E0A\u9650\u3001\u98CE\u9669\u4E0A\u9650\u4E0E\u81EA\u52A8\u6269\u5C55",
    environment: "\u6267\u884C\u540E\u7AEF\u3001Docker \u6C99\u7BB1\u3001\u5DE5\u5177\u5B89\u88C5\u4E0E\u80FD\u529B\u7F3A\u53E3",
    memory: "\u6CE8\u5165\u4E0A\u9650\u4E0E\u9879\u76EE\u8BB0\u5FC6",
    report: "\u62A5\u544A\u6807\u9898\u3001\u8BED\u8A00\u3001\u9875\u811A\u4E0E\u8BC1\u636E\u9644\u5F55",
    automation: "\u81EA\u52A8\u521B\u5EFA\u4E13\u5458\u4EFB\u52A1\uFF0C\u6216\u5B9A\u65F6\u5524\u9192\u603B\u6307\u6325/\u53C2\u8C0B\u5904\u7406",
    board: "\u770B\u677F\u4E0A\u9650\u4E0E\u538B\u7F29\u8BF4\u660E",
    appearance: "\u4E3B\u9898\u3001\u753B\u5E03\u3001\u8F68\u8FF9\u4E0E\u7CFB\u7EDF\u8BCA\u65AD"
  };
  var ROLES = ["commander", "staff", "specialist", "qa"];
  var MEMORY_SOURCE = { human: "\u4EBA\u5DE5\u5F55\u5165", agent: "\u4E13\u5458\u5199\u5165", system: "\u7CFB\u7EDF\u751F\u6210" };
  var MEMORY_SCOPE = { project: "\u5F53\u524D\u9879\u76EE", global: "\u5168\u5C40", mission: "\u5F53\u524D Mission" };
  function confidenceLabel(value) {
    const pct = Math.round(value * 100);
    const tier = value < 0.4 ? "\u4F4E" : value < 0.7 ? "\u4E2D" : value < 0.9 ? "\u8F83\u9AD8" : "\u9AD8";
    return `${pct}%\uFF08${tier}\uFF09`;
  }
  var TAB_LABEL = {
    operator: "\u64CD\u4F5C\u8005\u8EAB\u4EFD",
    security: "\u547D\u4EE4\u4E0E\u5B89\u5168",
    secrets: "\u5BC6\u94A5\u4E0E\u4EE4\u724C",
    custom: "\u6A21\u578B\u6CE8\u518C\u8868",
    models: "\u6A21\u578B\u6863\u4F4D",
    roles: "\u89D2\u8272\u8DEF\u7531",
    prompts: "\u63D0\u793A\u8BCD\u4E2D\u5FC3",
    agents: "Agent \u9ED8\u8BA4\u914D\u7F6E",
    capability: "\u6280\u80FD\u4E0E MCP",
    wechat: "\u5FAE\u4FE1 ClawBot",
    skills: "\u6280\u80FD",
    mcp: "MCP",
    exploration: "\u63A2\u7D22\u7B56\u7565",
    environment: "\u73AF\u5883\u4E0E\u80FD\u529B",
    memory: "\u8BB0\u5FC6",
    report: "\u62A5\u544A\u8F93\u51FA",
    automation: "\u81EA\u52A8\u5316\u89C4\u5219",
    board: "\u770B\u677F\u4E0E\u4F1A\u8BAE",
    appearance: "\u5916\u89C2\u4E0E\u4E3B\u9898"
  };
  function normalizePrompts(value) {
    const source = typeof value === "object" && value !== null ? value : {};
    const object = (key) => {
      const raw = source[key];
      if (typeof raw !== "object" || raw === null) return {};
      const out = {};
      for (const [k, v] of Object.entries(raw)) if (typeof v === "string") out[k] = v;
      return out;
    };
    const core = object("coreRoles");
    const specialists = object("specialistRoles");
    const templates = object("templates");
    const text = (key) => typeof source[key] === "string" ? source[key] : "";
    return {
      common: text("common"),
      securityProtocol: text("securityProtocol"),
      capabilityPlanner: { system: String(source.capabilityPlanner?.system ?? ""), user: String(source.capabilityPlanner?.user ?? "") },
      runtime: { commanderTurn: String(source.runtime?.commanderTurn ?? ""), specialistTurn: String(source.runtime?.specialistTurn ?? ""), qaTurn: String(source.runtime?.qaTurn ?? "") },
      coreRoles: {
        commander: core.commander ?? "",
        staff: core.staff ?? "",
        specialist: core.specialist ?? "",
        qa: core.qa ?? ""
      },
      specialistRoles: {
        recon: specialists.recon ?? "",
        vuln: specialists.vuln ?? "",
        exploit: specialists.exploit ?? "",
        reverse: specialists.reverse ?? "",
        privesc: specialists.privesc ?? "",
        lateral: specialists.lateral ?? "",
        report: specialists.report ?? ""
      },
      templates: {
        missionContext: templates.missionContext ?? "",
        taskContext: templates.taskContext ?? "",
        qaReview: templates.qaReview ?? "",
        reportInjection: templates.reportInjection ?? "",
        boardContext: templates.boardContext ?? "",
        assetContext: templates.assetContext ?? "",
        explorationContext: templates.explorationContext ?? "",
        traceContext: templates.traceContext ?? "",
        memoryContext: templates.memoryContext ?? "",
        specialistCatalog: templates.specialistCatalog ?? ""
      },
      version: typeof source.version === "number" ? source.version : 1,
      updatedAt: typeof source.updatedAt === "number" ? source.updatedAt : 0
    };
  }
  function SettingsDrawer({ state, store, t }) {
    const config = state.settings;
    const [visited, setVisited] = useState(() => /* @__PURE__ */ new Set([state.settingsTab]));
    const [dirty, setDirty] = useState(false);
    const [draftRevision, setDraftRevision] = useState(null);
    const [confirmClose, setConfirmClose] = useState(false);
    const markDirty = () => {
      setDirty((current) => {
        if (!current) setDraftRevision(state.settings?.revision ?? null);
        return true;
      });
    };
    useEffect(() => {
      setVisited((current) => current.has(state.settingsTab) ? current : /* @__PURE__ */ new Set([...current, state.settingsTab]));
    }, [state.settingsTab]);
    const wasSavingRef = useRef(false);
    useEffect(() => {
      const saving = state.pending.has("config.set");
      if (wasSavingRef.current && !saving && state.lastError === null) {
        setDirty(false);
        setDraftRevision(null);
      }
      wasSavingRef.current = saving;
    }, [state.pending, state.lastError]);
    const requestClose = () => {
      if (dirty) setConfirmClose(true);
      else store.closeSettings();
    };
    useEffect(() => {
      const onKey = (event) => {
        if (event.key !== "Escape") return;
        if (confirmClose) setConfirmClose(false);
        else requestClose();
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    });
    const activeGroup = TAB_GROUPS.find((group) => group.tabs.includes(state.settingsTab)) ?? TAB_GROUPS[0];
    if (!state.settingsOpen) return null;
    return h(
      "div",
      null,
      h("div", { className: "v-drawer-backdrop", onClick: requestClose }),
      h(
        "aside",
        { className: "v-drawer v-settings-center", role: "dialog", "aria-modal": "true", "aria-label": t("settings.title") },
        h(
          "div",
          { className: "v-drawer-head" },
          h("strong", null, "\u8BBE\u7F6E\u4E2D\u5FC3"),
          h("span", { className: "v-settings-breadcrumb" }, `${activeGroup?.label ?? ""} / ${t(TAB_LABEL[state.settingsTab])}`),
          h("span", { className: "v-spacer" }),
          h(Button, { label: dirty ? "\u25CF \u672A\u4FDD\u5B58" : "\u2715", title: dirty ? "\u6709\u672A\u4FDD\u5B58\u4FEE\u6539" : t("settings.close"), onClick: requestClose, variant: "ghost", iconOnly: false })
        ),
        h(
          "div",
          { className: "v-settings-layout" },
          h(
            "nav",
            { className: "v-settings-a", "aria-label": "\u8BBE\u7F6E\u9886\u57DF" },
            TAB_GROUPS.map((group) => {
              const active = group.tabs.includes(state.settingsTab);
              return h("button", {
                key: group.id,
                type: "button",
                className: "v-settings-a-item",
                "data-active": active ? "true" : "false",
                "aria-current": active ? "page" : void 0,
                onClick: () => store.setSettingsTab(group.tabs[0])
              }, h("span", { className: "v-settings-a-icon" }, group.icon), h("span", null, group.label));
            })
          ),
          h(
            "nav",
            { className: "v-settings-b", role: "tablist", "aria-label": "\u8BBE\u7F6E\u9875\u9762" },
            (activeGroup?.tabs ?? []).map((tab) => h("button", {
              key: tab,
              type: "button",
              role: "tab",
              className: "v-settings-b-item",
              "data-active": state.settingsTab === tab ? "true" : "false",
              "aria-selected": state.settingsTab === tab,
              onClick: () => store.setSettingsTab(tab)
            }, h("strong", null, t(TAB_LABEL[tab])), h("span", null, TAB_DESC[tab])))
          ),
          h(
            "div",
            { className: "v-settings-c" },
            h(
              "div",
              { className: "v-settings-page-head" },
              h("h3", null, t(TAB_LABEL[state.settingsTab])),
              h("p", null, TAB_DESC[state.settingsTab])
            ),
            h(
              "div",
              { className: "v-settings-page-body", onChange: markDirty, onInput: markDirty },
              config === null ? h(Empty, { text: t("common.loading") }) : TABS2.filter((tab) => visited.has(tab)).map((tab) => h("div", {
                key: tab,
                className: "v-settings-page",
                style: { display: tab === state.settingsTab ? "block" : "none" }
              }, h(ErrorBoundary, null, h(SettingsPageContent, { key: `${tab}:${dirty ? draftRevision ?? config.revision : config.revision}`, tab, config, state, store, t }))))
            )
          )
        )
      ),
      confirmClose ? h(Modal, {
        title: "\u672A\u4FDD\u5B58\u4FEE\u6539",
        onClose: () => setConfirmClose(false),
        actions: h(
          "div",
          { className: "v-inline" },
          h(Button, { label: "\u7EE7\u7EED\u7F16\u8F91", onClick: () => setConfirmClose(false) }),
          h(Button, { label: "\u653E\u5F03\u4FEE\u6539", variant: "danger", onClick: () => {
            setConfirmClose(false);
            setDirty(false);
            setDraftRevision(null);
            store.closeSettings();
          } })
        )
      }, h("p", null, "\u5F53\u524D\u8BBE\u7F6E\u9875\u6709\u672A\u4FDD\u5B58\u4FEE\u6539\uFF0C\u5173\u95ED\u540E\u8FD9\u4E9B\u4FEE\u6539\u4F1A\u4E22\u5931\u3002")) : null
    );
  }
  function SettingsPageContent({ tab, config, state, store, t }) {
    switch (tab) {
      case "prompts":
        return h(PromptsTab, { config, store, t });
      case "operator":
        return h(OperatorTab, { config, store, t });
      case "agents":
        return h(AgentsTab, { config, store, t });
      case "capability":
        return h(CapabilityPanel, { config, store, t });
      case "wechat":
        return h(WechatPanel, { config, store, t });
      case "security":
        return h(SecurityTab, { config, store, t });
      case "secrets":
        return h(SecretsTab, { store });
      case "exploration":
        return h(ExplorationTab, { config, store, t });
      case "environment":
        return h(EnvironmentTab, { config, state, store, t });
      case "report":
        return h(ReportTab, { config, store, t });
      case "appearance":
        return h(AppearanceTab, { config, store, t });
      case "custom":
        return h(CustomModelsTab, { config, store, t });
      case "models":
        return h(ModelsTab, { config, store, t });
      case "roles":
        return h(RolesTab, { config, store, t });
      case "memory":
        return h(MemoryTab, { config, state, store, t });
      case "automation":
        return h(AutomationTab, { config, store, state, t });
      case "board":
        return h(BoardTab, { config, store, t });
      case "skills":
        return h(SkillsTab, { config, store, t });
      case "mcp":
        return h(McpTab, { config, store, t });
    }
  }
  function SaveButton({ store, t, patch }) {
    return h(Button, {
      label: t("settings.save"),
      variant: "primary",
      onClick: () => {
        void store.saveConfig(patch);
      },
      state: { visible: true, enabled: true, loading: state_pendingPlaceholder(store, "config.set"), disabledReason: null }
    });
  }
  function Check2({ label, checked, onChange }) {
    return h("label", { className: "v-check" }, h("input", { type: "checkbox", checked, onChange: (event) => onChange(event.target.checked) }), label);
  }
  function state_pendingPlaceholder(store, key) {
    const loading = store.getSnapshot().pending.has(key);
    return { visible: true, enabled: !loading, loading, disabledReason: null };
  }
  function num(value, fallback) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  function OperatorTab({ config, store, t }) {
    const [form, setForm] = useState(config.operator);
    return h(
      "div",
      null,
      h("p", { className: "v-muted" }, "\u64CD\u4F5C\u8005\u4FE1\u606F\u4F1A\u5199\u5165 Agent \u4E0A\u4E0B\u6587\u4E0E\u62A5\u544A\uFF0C\u4E0D\u4F5C\u4E3A\u767B\u5F55\u51ED\u636E\u3002"),
      h(SectionTitle, { text: "\u663E\u793A\u8EAB\u4EFD" }),
      h(Field, { label: "\u64CD\u4F5C\u8005\u540D\u79F0" }, h(TextInput, { value: form.displayName, onChange: (value) => setForm({ ...form, displayName: value }), ariaLabel: "\u64CD\u4F5C\u8005\u540D\u79F0" })),
      h(Field, { label: "\u7EC4\u7EC7 / \u56E2\u961F" }, h(TextInput, { value: form.organization, onChange: (value) => setForm({ ...form, organization: value }), ariaLabel: "\u7EC4\u7EC7" })),
      h(Field, { label: "\u9ED8\u8BA4 scope\uFF08\u65B0\u5EFA\u9879\u76EE\u9884\u586B\uFF09" }, h(TextInput, { value: form.defaultScope, onChange: (value) => setForm({ ...form, defaultScope: value }), ariaLabel: "\u9ED8\u8BA4 scope" })),
      h(Check2, { label: "\u9ED8\u8BA4\u5168\u90E8\u6388\u6743\uFF08\u65E0\u9700\u9010\u9879\u8BE2\u95EE\uFF0C\u6307\u6325\u5B98\u4E0B\u53D1\u7684\u4EFB\u52A1\u5747\u89C6\u4E3A\u5DF2\u6388\u6743\uFF09", checked: form.autoAuthorizeAll, onChange: (value) => setForm({ ...form, autoAuthorizeAll: value }) }),
      h(Field, { label: "\u957F\u671F\u6388\u6743\u8BF4\u660E\uFF08\u5199\u5165\u4E0A\u4E0B\u6587\uFF09" }, h(TextArea, { value: form.authorizationNote, onChange: (value) => setForm({ ...form, authorizationNote: value }), rows: 3, ariaLabel: "\u6388\u6743\u8BF4\u660E" })),
      h(Check2, { label: "\u5371\u9669\u64CD\u4F5C\u9700\u8981\u4EBA\u5DE5\u4E8C\u6B21\u786E\u8BA4", checked: form.confirmDestructive, onChange: (value) => setForm({ ...form, confirmDestructive: value }) }),
      h(SaveButton, { store, t, patch: { operator: form } })
    );
  }
  function agentDefaultSpec(config, role) {
    const spec = config.agentDefaults[role];
    return {
      name: spec?.name?.trim() || `\u4E13\u5458\xB7${roleLabel(role)}`,
      prompt: spec?.prompt ?? "",
      skills: spec?.skills !== void 0 && spec.skills.length > 0 ? spec.skills : [role],
      mcp: spec?.mcp ?? [],
      tier: spec?.tier ?? ""
    };
  }
  function AgentsTab({ config, store, t }) {
    const [form, setForm] = useState(() => ({
      maxConcurrentSpecialists: String(config.agents.maxConcurrentSpecialists),
      maxAutomationAgents: String(config.agents.maxAutomationAgents),
      enableAgents: config.agents.enableAgents,
      commander: String(config.agents.timeoutMs.commander),
      staff: String(config.agents.timeoutMs.staff),
      specialist: String(config.agents.timeoutMs.specialist),
      qa: String(config.agents.timeoutMs.qa),
      maxStepsPerSpecialist: String(config.agents.maxStepsPerSpecialist),
      maxMinutesPerSpecialist: String(config.agents.maxMinutesPerSpecialist),
      maxCommandsPerSpecialist: String(config.agents.maxCommandsPerSpecialist),
      maxTokensPerSpecialist: String(config.agents.maxTokensPerSpecialist),
      maxReworkDepth: String(config.agents.maxReworkDepth),
      maxQaNoConclusionAttempts: String(config.agents.maxQaNoConclusionAttempts)
    }));
    const [defaults, setDefaults] = useState(() => {
      const initial = {};
      for (const role of SPECIALIST_ROLE_KEYS) {
        const spec = agentDefaultSpec(config, role);
        initial[role] = {
          name: spec.name,
          prompt: spec.prompt,
          skills: spec.skills.join(", "),
          mcp: spec.mcp.join(", "),
          tier: spec.tier
        };
      }
      return initial;
    });
    const save = () => {
      const agentDefaults = {};
      for (const role of SPECIALIST_ROLE_KEYS) {
        const row = defaults[role];
        if (row === void 0) continue;
        agentDefaults[role] = {
          name: row.name,
          prompt: row.prompt,
          tier: row.tier,
          skills: row.skills.split(",").map((item) => item.trim()).filter(Boolean),
          mcp: row.mcp.split(",").map((item) => item.trim()).filter(Boolean)
        };
      }
      void store.saveConfig({
        agentDefaults,
        agents: {
          maxConcurrentSpecialists: num(form.maxConcurrentSpecialists, config.agents.maxConcurrentSpecialists),
          maxAutomationAgents: num(form.maxAutomationAgents, config.agents.maxAutomationAgents),
          enableAgents: form.enableAgents,
          timeoutMs: {
            commander: num(form.commander, config.agents.timeoutMs.commander),
            staff: num(form.staff, config.agents.timeoutMs.staff),
            specialist: num(form.specialist, config.agents.timeoutMs.specialist),
            qa: num(form.qa, config.agents.timeoutMs.qa)
          },
          maxStepsPerSpecialist: num(form.maxStepsPerSpecialist, config.agents.maxStepsPerSpecialist),
          maxMinutesPerSpecialist: num(form.maxMinutesPerSpecialist, config.agents.maxMinutesPerSpecialist),
          maxCommandsPerSpecialist: num(form.maxCommandsPerSpecialist, config.agents.maxCommandsPerSpecialist),
          maxTokensPerSpecialist: num(form.maxTokensPerSpecialist, config.agents.maxTokensPerSpecialist),
          maxReworkDepth: num(form.maxReworkDepth, config.agents.maxReworkDepth),
          maxQaNoConclusionAttempts: num(form.maxQaNoConclusionAttempts, config.agents.maxQaNoConclusionAttempts)
        }
      });
    };
    return h(
      "div",
      null,
      h("p", { className: "v-muted" }, "\u8FD0\u884C\u65F6\u53C2\u6570\u5373\u65F6\u751F\u6548\uFF08\u65B0 Task/\u65B0 run\uFF09\u3002"),
      h(
        "div",
        { className: "v-inline" },
        h(Field, { label: "\u5E76\u53D1\u4E13\u5458\u4E0A\u9650" }, h(TextInput, { value: form.maxConcurrentSpecialists, onChange: (value) => setForm({ ...form, maxConcurrentSpecialists: value }), ariaLabel: "\u5E76\u53D1\u4E13\u5458" })),
        h(Field, { label: "\u81EA\u52A8\u5316\u5E76\u53D1" }, h(TextInput, { value: form.maxAutomationAgents, onChange: (value) => setForm({ ...form, maxAutomationAgents: value }), ariaLabel: "\u81EA\u52A8\u5316\u5E76\u53D1" }))
      ),
      h(Check2, { label: "\u542F\u7528 Agent \u81EA\u52A8\u6D3E\u53D1", checked: form.enableAgents, onChange: (value) => setForm({ ...form, enableAgents: value }) }),
      h(SectionTitle, { text: "Agent \u8D85\u65F6\uFF08\u6BEB\u79D2\uFF09" }),
      h(
        "div",
        { className: "v-inline" },
        h(Field, { label: "\u603B\u6307\u6325" }, h(TextInput, { value: form.commander, onChange: (value) => setForm({ ...form, commander: value }), ariaLabel: "\u603B\u6307\u6325\u8D85\u65F6" })),
        h(Field, { label: "\u53C2\u8C0B" }, h(TextInput, { value: form.staff, onChange: (value) => setForm({ ...form, staff: value }), ariaLabel: "\u53C2\u8C0B\u8D85\u65F6" })),
        h(Field, { label: "\u4E13\u5458" }, h(TextInput, { value: form.specialist, onChange: (value) => setForm({ ...form, specialist: value }), ariaLabel: "\u4E13\u5458\u8D85\u65F6" })),
        h(Field, { label: "QA" }, h(TextInput, { value: form.qa, onChange: (value) => setForm({ ...form, qa: value }), ariaLabel: "QA \u8D85\u65F6" }))
      ),
      h(SectionTitle, { text: "\u4E13\u5458 Task \u9884\u7B97\uFF08\u65B0\u5EFA Task \u9ED8\u8BA4\u503C\uFF09" }),
      h(
        "div",
        { className: "v-form-grid" },
        h(Field, { label: "\u4E13\u5458\u6700\u5927\u6B65\u6570\uFF081-1000\uFF09" }, h(TextInput, { value: form.maxStepsPerSpecialist, onChange: (value) => setForm({ ...form, maxStepsPerSpecialist: value }), ariaLabel: "\u6700\u5927\u6B65\u6570" })),
        h(Field, { label: "\u4E13\u5458\u6700\u5927\u5206\u949F\uFF081-2880\uFF09" }, h(TextInput, { value: form.maxMinutesPerSpecialist, onChange: (value) => setForm({ ...form, maxMinutesPerSpecialist: value }), ariaLabel: "\u6700\u5927\u5206\u949F" })),
        h(Field, { label: "\u4E13\u5458\u6700\u5927\u547D\u4EE4\u6570\uFF081-2000\uFF09" }, h(TextInput, { value: form.maxCommandsPerSpecialist, onChange: (value) => setForm({ ...form, maxCommandsPerSpecialist: value }), ariaLabel: "\u6700\u5927\u547D\u4EE4\u6570" })),
        h(Field, { label: "\u4E13\u5458\u6700\u5927 Tokens\uFF081k-5M\uFF09" }, h(TextInput, { value: form.maxTokensPerSpecialist, onChange: (value) => setForm({ ...form, maxTokensPerSpecialist: value }), ariaLabel: "\u6700\u5927 Tokens" })),
        h(Field, { label: "\u6700\u5927\u8FD4\u5DE5\u8F6E\u6B21\uFF080-5\uFF09" }, h(TextInput, { value: form.maxReworkDepth, onChange: (value) => setForm({ ...form, maxReworkDepth: value }), ariaLabel: "\u6700\u5927\u8FD4\u5DE5\u8F6E\u6B21" })),
        h(Field, { label: "QA \u65E0\u7ED3\u8BBA\u4E0A\u9650\uFF081-5\uFF09" }, h(TextInput, { value: form.maxQaNoConclusionAttempts, onChange: (value) => setForm({ ...form, maxQaNoConclusionAttempts: value }), ariaLabel: "QA \u65E0\u7ED3\u8BBA\u4E0A\u9650" }))
      ),
      h(SectionTitle, { text: "\u4E13\u5458\u9ED8\u8BA4\u914D\u7F6E\uFF08\u65B0\u5EFA Agent \u65F6\u5E94\u7528\uFF09" }),
      ...SPECIALIST_ROLE_KEYS.map((role) => {
        const row = defaults[role];
        if (row === void 0) return null;
        const update = (patch) => setDefaults({ ...defaults, [role]: { ...row, ...patch } });
        return h(
          "div",
          { key: `def-${role}`, className: "v-card", style: { marginBottom: "18px" } },
          h("div", { className: "v-card-head" }, h("strong", { className: "v-card-title", style: { flex: 1 } }, roleLabel(role))),
          h(
            "div",
            { className: "v-inline" },
            h(TextInput, { value: row.name, onChange: (value) => update({ name: value }), placeholder: "\u9ED8\u8BA4\u4EE3\u53F7", ariaLabel: `${role} \u540D\u79F0` }),
            h(
              "select",
              { className: "v-select", value: row.tier, onChange: (event) => update({ tier: event.target.value }) },
              h("option", { value: "" }, "\u8DDF\u968F\u89D2\u8272\u6863\u4F4D"),
              ...Object.entries(config.modelTiers).map(([key, tier]) => h("option", { key, value: key }, `${key} \xB7 ${tier.label}`))
            )
          ),
          h("div", { className: "v-card-sub" }, `\u6280\u80FD\uFF1A${row.skills.trim().length === 0 ? 0 : row.skills.split(",").filter(Boolean).length} \u4E2A\uFF08\u7531\u300C\u6280\u80FD\u4E0E MCP\u300D\u7EDF\u4E00\u7BA1\u7406\uFF09`),
          h("div", { className: "v-card-sub" }, `MCP\uFF1A${row.mcp.trim().length === 0 ? 0 : row.mcp.split(",").filter(Boolean).length} \u4E2A\uFF08\u7531\u300C\u6280\u80FD\u4E0E MCP\u300D\u7EDF\u4E00\u7BA1\u7406\uFF09`),
          h(TextArea, { value: row.prompt, onChange: (value) => update({ prompt: value }), placeholder: "\u9ED8\u8BA4\u8FFD\u52A0\u63D0\u793A\u8BCD", ariaLabel: `${role} \u9ED8\u8BA4\u63D0\u793A\u8BCD`, rows: 6, className: "v-prompt-box" })
        );
      }),
      h(Button, { label: t("settings.save"), variant: "primary", onClick: save, state: { visible: true, enabled: true, loading: state_pendingPlaceholder(store, "config.set"), disabledReason: null } })
    );
  }
  function SecurityTab({ config, store, t }) {
    const [form, setForm] = useState(() => ({
      commandMode: config.security.commandMode ?? "host",
      commandTimeoutMs: String(config.security.commandTimeoutMs)
    }));
    const save = () => {
      void store.saveConfig({
        security: {
          commandMode: form.commandMode,
          commandTimeoutMs: num(form.commandTimeoutMs, config.security.commandTimeoutMs)
        }
      });
    };
    return h(
      "div",
      null,
      h("p", { className: "v-muted" }, "\u9ED8\u8BA4\u6C99\u7BB1\uFF1A\u53EA\u5141\u8BB8 Docker\uFF0C\u7981\u6B62\u5BBF\u4E3B\u6302\u8F7D\u3001\u7279\u6743\u5BB9\u5668\u548C\u5BBF\u4E3B\u547D\u540D\u7A7A\u95F4\u3002\u5207\u6362\u5230\u201C\u8DDF\u968F\u4E3B\u673A\u7528\u6237\u201D\u540E\uFF0CDSH \u8FDB\u7A0B\u80FD\u6267\u884C\u7684\u547D\u4EE4\u90FD\u53EF\u6267\u884C\uFF0C\u98CE\u9669\u81EA\u62C5\u3002"),
      h(
        Field,
        { label: "\u547D\u4EE4\u6267\u884C\u6A21\u5F0F" },
        h("select", {
          className: "v-select",
          value: form.commandMode,
          onChange: (event) => setForm({ ...form, commandMode: event.target.value === "host" ? "host" : "sandbox" })
        }, h("option", { value: "sandbox" }, "\u6C99\u7BB1\u6A21\u5F0F\uFF08\u4EC5 Docker\uFF09"), h("option", { value: "host" }, "\u8DDF\u968F\u4E3B\u673A\u7528\u6237"))
      ),
      h("p", { className: "v-muted" }, form.commandMode === "host" ? "\u8DDF\u968F\u4E3B\u673A\uFF1ADSH \u4EE5\u54EA\u4E2A\u7CFB\u7EDF\u7528\u6237\u8FD0\u884C\uFF0C\u5C31\u62E5\u6709\u8BE5\u7528\u6237\u80FD\u6267\u884C\u7684\u5168\u90E8\u547D\u4EE4\u6743\u9650\u3002" : "\u6C99\u7BB1\uFF1A\u53EA\u5141\u8BB8 Docker\uFF0C\u53EF\u4E0B\u8F7D\u955C\u50CF\u3001\u521B\u5EFA/\u8FD0\u884C\u5BB9\u5668\u3001\u5728\u5BB9\u5668\u5185\u4EE5 root \u5B89\u88C5\u548C\u6267\u884C\u547D\u4EE4\uFF1B\u7981\u6B62\u4EFB\u4F55\u5BBF\u4E3B\u76EE\u5F55\u6302\u8F7D\u3001\u7279\u6743\u5BB9\u5668\u548C\u5BBF\u4E3B\u547D\u540D\u7A7A\u95F4\u3002"),
      h(Field, { label: "\u547D\u4EE4\u8D85\u65F6\uFF08\u6BEB\u79D2\uFF1B0 = \u4E0D\u8D85\u65F6\uFF0C\u6700\u5927 86400000\uFF09" }, h(TextInput, { value: form.commandTimeoutMs, onChange: (value) => setForm({ ...form, commandTimeoutMs: value }), ariaLabel: "\u547D\u4EE4\u8D85\u65F6" })),
      h(Check2, { label: "\u4E0D\u9650\u5236\u547D\u4EE4\u8D85\u65F6\uFF08\u7B49\u540C\u4E8E 0\uFF0C\u9002\u5408\u957F\u65F6\u95F4\u626B\u63CF\uFF09", checked: Number(form.commandTimeoutMs) === 0, onChange: (value) => setForm({ ...form, commandTimeoutMs: value ? "0" : String(config.security.commandTimeoutMs || 36e5) }) }),
      h(Button, { label: t("settings.save"), variant: "primary", onClick: save, state: { visible: true, enabled: true, loading: state_pendingPlaceholder(store, "config.set"), disabledReason: null } })
    );
  }
  function EnvironmentTab({ config, state, store, t }) {
    const [form, setForm] = useState(() => ({
      allowToolInstall: config.environment.allowToolInstall,
      allowToolAuthoring: config.environment.allowToolAuthoring,
      allowHostInstall: config.environment.allowHostInstall,
      executionBackend: config.environment.executionBackend,
      dockerImage: config.environment.dockerImage,
      dockerNetwork: config.environment.dockerNetwork
    }));
    const manifest = state.environment;
    return h(
      "div",
      null,
      h(SectionTitle, { text: "\u73AF\u5883\u4E0E\u80FD\u529B" }),
      manifest === null ? h("p", { className: "v-muted" }, "\u73AF\u5883\u521D\u59CB\u5316\u5C1A\u672A\u5B8C\u6210\u3002\u9996\u4EFB\u52A1\u5B8C\u6210\u540E\uFF0C\u8FD9\u91CC\u4F1A\u663E\u793A\u6267\u884C\u540E\u7AEF\u3001\u6C99\u7BB1\u3001\u5DE5\u5177\u3001\u6280\u80FD\u548C\u7F3A\u53E3\u3002") : h(
        "div",
        null,
        h("p", null, `\u6267\u884C\u540E\u7AEF\uFF1A${manifest.backend}\uFF08${manifest.backendSource}\uFF09`),
        h("p", null, `\u63A7\u5236\u9762\uFF1A${manifest.controlPlane.os} / ${manifest.controlPlane.arch} / shell=${manifest.controlPlane.shell} / DSH=${manifest.controlPlane.dshVersion} / commandMode=${manifest.controlPlane.commandMode}`),
        h("p", null, `\u7F51\u7EDC\uFF1A${manifest.controlPlane.network.join("\u3001") || "\u65E0"}`),
        h("p", null, `\u6C99\u7BB1\uFF1A${manifest.sandbox === null ? "\u65E0" : `${manifest.sandbox.engine} ${manifest.sandbox.image} ${manifest.sandbox.containerName} (${manifest.sandbox.status})`}`),
        h("p", null, `\u5DE5\u5177\uFF1A\u53EF\u7528 ${manifest.tools.filter((tool) => tool.status === "available").length} / \u7F3A\u5931 ${manifest.tools.filter((tool) => tool.status === "missing").length}`),
        h(
          "div",
          { className: "v-env-tools" },
          manifest.tools.filter((tool) => tool.kind === "generated" || tool.kind === "installed" || tool.status === "available").slice(0, 80).map((tool) => h("span", { key: tool.id, className: "v-chip", title: `${tool.kind} ${tool.path} ${tool.notes}` }, `${tool.name}${tool.kind === "generated" ? "\xB7\u751F\u6210" : tool.kind === "installed" ? "\xB7\u5B89\u88C5" : ""}`))
        ),
        h("p", null, `\u80FD\u529B\uFF1A${manifest.capabilities.map((capability) => `${capability.id}=${capability.status}`).join("\uFF1B")}`),
        h("p", null, `\u6280\u80FD\uFF1A\u53EF\u7528 ${manifest.skills.filter((skill) => skill.available).length} \u4E2A\uFF1B\u6765\u6E90 ${[...new Set(manifest.skills.map((skill) => skill.source))].join("\u3001") || "\u4EC5\u5185\u7F6E"}`),
        manifest.gaps.length > 0 ? h("p", { className: "v-danger-text" }, `\u7F3A\u53E3\uFF1A${manifest.gaps.map((gap) => gap.capability).join("\u3001")}`) : null,
        manifest.warnings.length > 0 ? h("p", { className: "v-danger-text" }, `\u8B66\u544A\uFF1A${manifest.warnings.join("\uFF1B")}`) : null,
        h(
          "div",
          { className: "v-task-actions", style: { marginTop: "6px" } },
          h(Button, { label: "\u91CD\u65B0\u63A2\u6D4B", variant: "ghost", onClick: () => {
            void store.refreshEnvironment();
          } })
        )
      ),
      h(SectionTitle, { text: "\u5B89\u88C5\u4E0E\u751F\u6210\u7B56\u7565" }),
      h(Check2, { label: "\u5141\u8BB8\u81EA\u52A8\u5B89\u88C5\u5DE5\u5177\uFF08Docker \u6C99\u7BB1\u5185\u81EA\u52A8\uFF1B\u5BBF\u4E3B\u4F18\u5148\u4E0B\u8F7D\u5230\u5DE5\u4F5C\u76EE\u5F55\uFF09", checked: form.allowToolInstall, onChange: (value) => setForm({ ...form, allowToolInstall: value }) }),
      h(Check2, { label: "\u5141\u8BB8\u751F\u6210\u5C0F\u578B Python \u5DE5\u5177", checked: form.allowToolAuthoring, onChange: (value) => setForm({ ...form, allowToolAuthoring: value }) }),
      h(Check2, { label: "\u5141\u8BB8\u5BBF\u4E3B\u7CFB\u7EDF\u7EA7\u5B89\u88C5\uFF08\u9ED8\u8BA4\u5173\u95ED\uFF0C\u9700\u663E\u5F0F\u5F00\u542F\uFF09", checked: form.allowHostInstall, onChange: (value) => setForm({ ...form, allowHostInstall: value }) }),
      h(Field, { label: "\u6267\u884C\u540E\u7AEF" }, h(
        "select",
        { value: form.executionBackend, onChange: (event) => setForm({ ...form, executionBackend: event.target.value }) },
        h("option", { value: "auto" }, "\u81EA\u52A8"),
        h("option", { value: "host" }, "\u5BBF\u4E3B"),
        h("option", { value: "docker" }, "Docker \u6C99\u7BB1")
      )),
      h(Field, { label: "Docker \u57FA\u7840\u955C\u50CF" }, h(TextInput, { value: form.dockerImage, onChange: (value) => setForm({ ...form, dockerImage: value }), ariaLabel: "Docker \u57FA\u7840\u955C\u50CF" })),
      h(Field, { label: "Docker \u7F51\u7EDC" }, h(TextInput, { value: form.dockerNetwork, onChange: (value) => setForm({ ...form, dockerNetwork: value }), ariaLabel: "Docker \u7F51\u7EDC" })),
      h(SaveButton, { store, t, patch: { environment: { ...form, dockerImage: form.dockerImage.trim() || config.environment.dockerImage, dockerNetwork: form.dockerNetwork.trim() || config.environment.dockerNetwork } } })
    );
  }
  function SettingRow({ label, hint, children }) {
    return h(
      "label",
      { className: "v-settings-row" },
      h(
        "span",
        { className: "v-settings-label" },
        h("span", { className: "v-settings-label-text" }, label),
        hint === void 0 ? null : h("small", { className: "v-settings-hint" }, hint)
      ),
      h("span", { className: "v-settings-control" }, children)
    );
  }
  function ToggleSetting({ label, hint, checked, onChange }) {
    return h(
      SettingRow,
      { label, ...hint === void 0 ? {} : { hint } },
      h(
        "span",
        { className: "v-settings-toggle" },
        h("input", { type: "checkbox", checked, onChange: (event) => onChange(event.target.checked) }),
        h("span", { className: "v-settings-toggle-state" }, checked ? "\u5DF2\u5F00\u542F" : "\u5DF2\u5173\u95ED")
      )
    );
  }
  function SettingsGridHeader() {
    return h(
      "div",
      { className: "v-settings-row v-settings-row-head" },
      h("span", null, "\u8BBE\u7F6E\u9879"),
      h("span", null, "\u503C")
    );
  }
  function ExplorationTab({ config, store, t }) {
    const [form, setForm] = useState(() => ({
      frontierLimit: String(config.exploration.frontierLimit),
      riskCeiling: String(config.exploration.riskCeiling),
      autoExpand: config.exploration.autoExpand,
      autoApproveRisk: String(config.exploration.autoApproveRisk),
      parallelBatchMax: String(config.exploration.parallelBatchMax),
      maxInlineCandidatesPerNode: String(config.exploration.maxInlineCandidatesPerNode),
      staffReviewEnabled: config.exploration.staffReviewEnabled,
      staffReviewBatchMax: String(config.exploration.staffReviewBatchMax),
      unlimitedTokens: config.exploration.unlimitedTokens,
      tokenBudget: String(config.exploration.tokenBudget),
      stallRecoveryEnabled: config.exploration.stallRecoveryEnabled,
      stallIdleWaitMs: String(config.exploration.stallIdleWaitMs),
      stallFailureThreshold: String(config.exploration.stallFailureThreshold),
      stallCheckTimeoutMs: String(config.exploration.stallCheckTimeoutMs),
      allHandsEnabled: config.exploration.allHandsEnabled,
      allHandsReportTimeoutMs: String(config.exploration.allHandsReportTimeoutMs),
      allHandsStaffTimeoutMs: String(config.exploration.allHandsStaffTimeoutMs),
      allHandsDecisionTimeoutMs: String(config.exploration.allHandsDecisionTimeoutMs),
      allHandsMaxParticipants: String(config.exploration.allHandsMaxParticipants)
    }));
    return h(
      "div",
      null,
      h("p", { className: "v-muted" }, "\u6309\u201C\u8BBE\u7F6E\u9879 / \u503C\u201D\u4E24\u5217\u6392\u5217\uFF1B\u98CE\u9669\u8303\u56F4 0\u20135\uFF0C\u672A\u6807\u6CE8\u7684\u6570\u503C\u5747\u4E3A\u6B63\u6574\u6570\u3002"),
      h(SectionTitle, { text: "\u63A2\u7D22\u4E0E\u6269\u5C55" }),
      h(
        "div",
        { className: "v-settings-grid" },
        h(SettingsGridHeader),
        h(
          SettingRow,
          { label: "\u524D\u6CBF\u4E0A\u9650", hint: "\u63A2\u7D22\u524D\u6CBF\u6700\u591A\u4FDD\u7559\u7684\u5019\u9009\u6570\u91CF" },
          h(TextInput, { value: form.frontierLimit, onChange: (value) => setForm({ ...form, frontierLimit: value }), ariaLabel: "\u524D\u6CBF\u4E0A\u9650" })
        ),
        h(
          SettingRow,
          { label: "\u98CE\u9669\u4E0A\u9650", hint: "0\u20135" },
          h(TextInput, { value: form.riskCeiling, onChange: (value) => setForm({ ...form, riskCeiling: value }), ariaLabel: "\u98CE\u9669\u4E0A\u9650" })
        ),
        h(
          SettingRow,
          { label: "\u81EA\u52A8\u6279\u51C6\u98CE\u9669", hint: "0\u20135" },
          h(TextInput, { value: form.autoApproveRisk, onChange: (value) => setForm({ ...form, autoApproveRisk: value }), ariaLabel: "\u81EA\u52A8\u6279\u51C6\u98CE\u9669" })
        ),
        h(
          SettingRow,
          { label: "\u5E76\u884C\u6279\u6B21\u4E0A\u9650", hint: "\u4E00\u6B21\u5E76\u884C\u5904\u7406\u7684\u6279\u6B21\u6570" },
          h(TextInput, { value: form.parallelBatchMax, onChange: (value) => setForm({ ...form, parallelBatchMax: value }), ariaLabel: "\u5E76\u884C\u6279\u6B21\u4E0A\u9650" })
        ),
        h(
          SettingRow,
          { label: "\u6BCF\u8282\u70B9\u5019\u9009\u5361\u4E0A\u9650", hint: "\u540C\u4E00\u8282\u70B9\u6700\u591A\u5C55\u793A\u7684\u5019\u9009\u52A8\u4F5C" },
          h(TextInput, { value: form.maxInlineCandidatesPerNode, onChange: (value) => setForm({ ...form, maxInlineCandidatesPerNode: value }), ariaLabel: "\u6BCF\u8282\u70B9\u5019\u9009\u5361\u4E0A\u9650" })
        ),
        h(
          SettingRow,
          { label: "\u53C2\u8C0B\u8BC4\u5BA1\u6279\u6B21\u4E0A\u9650", hint: "\u6BCF\u6279\u4EA4\u7ED9\u53C2\u8C0B\u8BC4\u5BA1\u7684\u5019\u9009\u52A8\u4F5C\u6570\u91CF" },
          h(TextInput, { value: form.staffReviewBatchMax, onChange: (value) => setForm({ ...form, staffReviewBatchMax: value }), ariaLabel: "\u53C2\u8C0B\u8BC4\u5BA1\u6279\u6B21\u4E0A\u9650" })
        ),
        h(ToggleSetting, { label: "\u81EA\u52A8\u6269\u5C55\u63A2\u7D22\u524D\u6CBF", hint: "\u5141\u8BB8\u7CFB\u7EDF\u81EA\u52A8\u6269\u5C55\u5019\u9009\u52A8\u4F5C", checked: form.autoExpand, onChange: (value) => setForm({ ...form, autoExpand: value }) }),
        h(ToggleSetting, { label: "\u5141\u8BB8\u53C2\u8C0B\u4E3A\u76EE\u6807\u8865\u5145\u5019\u9009\u52A8\u4F5C", hint: "\u5141\u8BB8\u53C2\u8C0B\u52A8\u6001\u8865\u5145\u9488\u5BF9\u6027\u52A8\u4F5C", checked: form.staffReviewEnabled, onChange: (value) => setForm({ ...form, staffReviewEnabled: value }) })
      ),
      h(SectionTitle, { text: "\u9884\u7B97" }),
      h(
        "div",
        { className: "v-settings-grid" },
        h(SettingsGridHeader),
        h(ToggleSetting, { label: "\u65E0\u9650 Token \u9884\u7B97", hint: "\u9ED8\u8BA4\u5F00\u542F\uFF1B\u5F00\u542F\u540E\u5FFD\u7565\u4E0B\u65B9\u9884\u7B97", checked: form.unlimitedTokens, onChange: (value) => setForm({ ...form, unlimitedTokens: value }) }),
        h(
          SettingRow,
          { label: "Token \u9884\u7B97", hint: "\u5173\u95ED\u65E0\u9650\u65F6\u751F\u6548" },
          h(TextInput, { value: form.tokenBudget, onChange: (value) => setForm({ ...form, tokenBudget: value }), ariaLabel: "Token \u9884\u7B97" })
        )
      ),
      h(SectionTitle, { text: "\u505C\u6EDE\u6062\u590D" }),
      h(
        "div",
        { className: "v-settings-grid" },
        h(SettingsGridHeader),
        h(ToggleSetting, { label: "\u957F\u65F6\u95F4\u65E0\u6D3B\u52A8\u65F6\u81EA\u52A8\u6062\u590D\u68C0\u67E5", hint: "\u9ED8\u8BA4\u5F00\u542F", checked: form.stallRecoveryEnabled, onChange: (value) => setForm({ ...form, stallRecoveryEnabled: value }) }),
        h(
          SettingRow,
          { label: "\u505C\u6B62\u68C0\u67E5\u7B49\u5F85", hint: "\u6BEB\u79D2" },
          h(TextInput, { value: form.stallIdleWaitMs, onChange: (value) => setForm({ ...form, stallIdleWaitMs: value }), ariaLabel: "\u505C\u6B62\u68C0\u67E5\u7B49\u5F85" })
        ),
        h(
          SettingRow,
          { label: "\u8FDE\u7EED\u5931\u8D25\u89E6\u53D1\u9608\u503C", hint: "\u8FDE\u7EED\u5931\u8D25\u8FBE\u5230\u8BE5\u6B21\u6570\u89E6\u53D1\u6062\u590D" },
          h(TextInput, { value: form.stallFailureThreshold, onChange: (value) => setForm({ ...form, stallFailureThreshold: value }), ariaLabel: "\u8FDE\u7EED\u5931\u8D25\u89E6\u53D1\u9608\u503C" })
        ),
        h(
          SettingRow,
          { label: "\u603B\u6307\u6325\u68C0\u67E5\u8D85\u65F6", hint: "\u6BEB\u79D2" },
          h(TextInput, { value: form.stallCheckTimeoutMs, onChange: (value) => setForm({ ...form, stallCheckTimeoutMs: value }), ariaLabel: "\u603B\u6307\u6325\u68C0\u67E5\u8D85\u65F6" })
        )
      ),
      h(SectionTitle, { text: "\u5168\u5458\u5927\u4F1A" }),
      h(
        "div",
        { className: "v-settings-grid" },
        h(SettingsGridHeader),
        h(ToggleSetting, { label: "\u5141\u8BB8\u5361\u58F3\u65F6\u81EA\u52A8\u53EC\u5F00\u5168\u5458\u5927\u4F1A", hint: "\u9ED8\u8BA4\u5F00\u542F", checked: form.allHandsEnabled, onChange: (value) => setForm({ ...form, allHandsEnabled: value }) }),
        h(
          SettingRow,
          { label: "\u5168\u5458\u4F1A\u6C47\u62A5\u8D85\u65F6", hint: "\u6BEB\u79D2" },
          h(TextInput, { value: form.allHandsReportTimeoutMs, onChange: (value) => setForm({ ...form, allHandsReportTimeoutMs: value }), ariaLabel: "\u5168\u5458\u4F1A\u6C47\u62A5\u8D85\u65F6" })
        ),
        h(
          SettingRow,
          { label: "\u53C2\u8C0B\u65B9\u6848\u8D85\u65F6", hint: "\u6BEB\u79D2" },
          h(TextInput, { value: form.allHandsStaffTimeoutMs, onChange: (value) => setForm({ ...form, allHandsStaffTimeoutMs: value }), ariaLabel: "\u53C2\u8C0B\u65B9\u6848\u8D85\u65F6" })
        ),
        h(
          SettingRow,
          { label: "\u603B\u6307\u6325\u51B3\u8BAE\u8D85\u65F6", hint: "\u6BEB\u79D2" },
          h(TextInput, { value: form.allHandsDecisionTimeoutMs, onChange: (value) => setForm({ ...form, allHandsDecisionTimeoutMs: value }), ariaLabel: "\u603B\u6307\u6325\u51B3\u8BAE\u8D85\u65F6" })
        ),
        h(
          SettingRow,
          { label: "\u5168\u5458\u4F1A\u53C2\u4E0E\u4E0A\u9650", hint: "\u4EBA" },
          h(TextInput, { value: form.allHandsMaxParticipants, onChange: (value) => setForm({ ...form, allHandsMaxParticipants: value }), ariaLabel: "\u5168\u5458\u4F1A\u53C2\u4E0E\u4E0A\u9650" })
        )
      ),
      h(
        "div",
        { className: "v-form-actions" },
        h(SaveButton, { store, t, patch: { exploration: { frontierLimit: num(form.frontierLimit, config.exploration.frontierLimit), riskCeiling: num(form.riskCeiling, config.exploration.riskCeiling), autoExpand: form.autoExpand, autoApproveRisk: num(form.autoApproveRisk, config.exploration.autoApproveRisk), parallelBatchMax: num(form.parallelBatchMax, config.exploration.parallelBatchMax), maxInlineCandidatesPerNode: num(form.maxInlineCandidatesPerNode, config.exploration.maxInlineCandidatesPerNode), staffReviewEnabled: form.staffReviewEnabled, staffReviewBatchMax: num(form.staffReviewBatchMax, config.exploration.staffReviewBatchMax), unlimitedTokens: form.unlimitedTokens, tokenBudget: num(form.tokenBudget, config.exploration.tokenBudget), stallRecoveryEnabled: form.stallRecoveryEnabled, stallIdleWaitMs: num(form.stallIdleWaitMs, config.exploration.stallIdleWaitMs), stallFailureThreshold: num(form.stallFailureThreshold, config.exploration.stallFailureThreshold), stallCheckTimeoutMs: num(form.stallCheckTimeoutMs, config.exploration.stallCheckTimeoutMs), allHandsEnabled: form.allHandsEnabled, allHandsReportTimeoutMs: num(form.allHandsReportTimeoutMs, config.exploration.allHandsReportTimeoutMs), allHandsStaffTimeoutMs: num(form.allHandsStaffTimeoutMs, config.exploration.allHandsStaffTimeoutMs), allHandsDecisionTimeoutMs: num(form.allHandsDecisionTimeoutMs, config.exploration.allHandsDecisionTimeoutMs), allHandsMaxParticipants: num(form.allHandsMaxParticipants, config.exploration.allHandsMaxParticipants) } } })
      )
    );
  }
  function ReportTab({ config, store, t }) {
    const [form, setForm] = useState(config.report);
    return h(
      "div",
      null,
      h(Field, { label: "\u6807\u9898\u524D\u7F00" }, h(TextInput, { value: form.titlePrefix, onChange: (value) => setForm({ ...form, titlePrefix: value }), ariaLabel: "\u6807\u9898\u524D\u7F00" })),
      h(Field, { label: "\u9875\u811A" }, h(TextArea, { value: form.footer, onChange: (value) => setForm({ ...form, footer: value }), rows: 2, ariaLabel: "\u9875\u811A" })),
      h(
        "div",
        { className: "v-inline" },
        h(Field, { label: "\u8BED\u8A00" }, h("select", { className: "v-select", value: form.language, onChange: (event) => setForm({ ...form, language: event.target.value === "en" ? "en" : "zh" }) }, h("option", { value: "zh" }, "\u4E2D\u6587"), h("option", { value: "en" }, "English"))),
        h(Check2, { label: "\u5305\u542B\u8BC1\u636E\u9644\u5F55", checked: form.includeEvidence, onChange: (value) => setForm({ ...form, includeEvidence: value }) })
      ),
      h(SaveButton, { store, t, patch: { report: form } })
    );
  }
  function AppearanceTab({ config, store, t }) {
    const [form, setForm] = useState(config.appearance);
    return h(
      "div",
      null,
      h("p", { className: "v-muted" }, t("settings.appearance.hint")),
      h(
        "div",
        { className: "v-inline" },
        h(Field, { label: "\u4E3B\u8272" }, h("input", { type: "color", value: form.accent, onChange: (event) => setForm({ ...form, accent: event.target.value }) })),
        h(Field, { label: "\u8F85\u8272" }, h("input", { type: "color", value: form.accent2, onChange: (event) => setForm({ ...form, accent2: event.target.value }) }))
      ),
      h(
        "div",
        { className: "v-inline" },
        h(Check2, { label: "\u96F7\u8FBE\u626B\u63CF\u7EBF", checked: form.radarScanline, onChange: (value) => setForm({ ...form, radarScanline: value }) }),
        h(Check2, { label: "\u4ECE\u4E0A\u81F3\u4E0B\u626B\u63CF\u7EBF", checked: form.verticalScanline, onChange: (value) => setForm({ ...form, verticalScanline: value }) }),
        h(Check2, { label: "\u8FDE\u63A5\u7EBF\u79FB\u52A8\u70B9", checked: form.edgeFlowDots, onChange: (value) => setForm({ ...form, edgeFlowDots: value }) }),
        h(Check2, { label: "\u7F51\u683C\u80CC\u666F", checked: form.grid, onChange: (value) => setForm({ ...form, grid: value }) }),
        h(Check2, { label: "\u5BFC\u822A\u5C0F\u5730\u56FE", checked: form.minimap, onChange: (value) => setForm({ ...form, minimap: value }) }),
        h(Check2, { label: "\u8282\u70B9\u6807\u7B7E", checked: form.labels, onChange: (value) => setForm({ ...form, labels: value }) }),
        h(Check2, { label: "\u8DDF\u968F DSH \u4E3B\u9898", checked: form.followTheme === true, onChange: (value) => setForm({ ...form, followTheme: value }) })
      ),
      h(Field, { label: "\u56FE\u8C31\u52A8\u753B" }, h("select", { className: "v-select", value: form.graphAnimation ?? "full", onChange: (event) => setForm({ ...form, graphAnimation: event.target.value === "off" ? "off" : event.target.value === "subtle" ? "subtle" : "full" }) }, h("option", { value: "off" }, "\u5173\u95ED"), h("option", { value: "subtle" }, "\u8F7B\u5FAE"), h("option", { value: "full" }, "\u5B8C\u6574"))),
      h(Field, { label: "\u5BC6\u5EA6" }, h(
        "select",
        { className: "v-select", value: form.density, onChange: (event) => setForm({ ...form, density: event.target.value === "compact" ? "compact" : event.target.value === "comfortable" ? "comfortable" : "normal" }) },
        h("option", { value: "compact" }, "\u7D27\u51D1"),
        h("option", { value: "normal" }, "\u6807\u51C6"),
        h("option", { value: "comfortable" }, "\u5BBD\u677E")
      )),
      h(Field, { label: "\u8F68\u8FF9\u663E\u793A\u4E0A\u9650\uFF08100\u20135000\uFF09" }, h(TextInput, { value: String(form.traceLimit ?? 500), onChange: (value) => setForm({ ...form, traceLimit: Math.max(100, Math.min(5e3, Number.parseInt(value, 10) || 500)) }), ariaLabel: "\u8F68\u8FF9\u663E\u793A\u4E0A\u9650" })),
      h(SaveButton, { store, t, patch: { appearance: form } })
    );
  }
  var SECRET_PRESETS = [
    { name: "FOFA_KEY", description: "FOFA API Key\uFF08fofa-recon \u8D44\u4EA7\u6D4B\u7ED8\uFF09" },
    { name: "GITHUB_TOKEN", description: "GitHub Token\uFF08GitHub API / \u811A\u672C\uFF09" },
    { name: "GH_TOKEN", description: "GitHub CLI token\uFF08gh \u547D\u4EE4\uFF09" },
    { name: "REDTEAM_VPS_HOST", description: "VPS \u767B\u5F55\u5730\u5740 user@host\uFF08redteam \u6280\u80FD\uFF09" },
    { name: "REDTEAM_VPS_KEY", description: "VPS \u79C1\u94A5\u6587\u4EF6\u8DEF\u5F84\uFF08redteam \u6280\u80FD\uFF09" }
  ];
  function SecretsTab({ store }) {
    const [items, setItems] = useState([]);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [value, setValue] = useState("");
    const [editing, setEditing] = useState(null);
    const [loading, setLoading] = useState(false);
    const refresh = async () => {
      setLoading(true);
      const result = await store.listSecrets();
      if (result !== null) setItems(result.secrets);
      setLoading(false);
    };
    useEffect(() => {
      void refresh();
    }, []);
    const reset = () => {
      setEditing(null);
      setName("");
      setDescription("");
      setValue("");
    };
    const choosePreset = (preset) => {
      setEditing(null);
      setName(preset.name);
      setDescription(preset.description);
      setValue("");
    };
    const edit = (row) => {
      setEditing(row.name);
      setName(row.name);
      setDescription(row.description);
      setValue("");
    };
    const save = async () => {
      const trimmedName = name.trim().toUpperCase();
      if (trimmedName.length === 0) {
        store.notify("error", "\u8BF7\u5148\u586B\u5199\u5BC6\u94A5\u540D\uFF0C\u4F8B\u5982 FOFA_KEY");
        return;
      }
      if (editing === null && value.trim().length === 0) {
        store.notify("error", "\u65B0\u5BC6\u94A5\u5FC5\u987B\u586B\u5199\u503C");
        return;
      }
      const ok = await store.saveSecret({
        name: trimmedName,
        description,
        ...value.length === 0 ? {} : { value }
      });
      if (ok) {
        reset();
        await refresh();
      }
    };
    const remove = async (row) => {
      if (!window.confirm(`\u5220\u9664\u5BC6\u94A5 ${row.name}\uFF1F`)) return;
      if (await store.removeSecret(row.name)) {
        if (editing === row.name) reset();
        await refresh();
      }
    };
    return h(
      "div",
      null,
      h("p", { className: "v-muted" }, "\u5728\u8FD9\u91CC\u4FDD\u5B58 FOFA_KEY\u3001GitHub Token\u3001VPS \u767B\u5F55\u4FE1\u606F\u7B49\u5DE5\u5177\u5BC6\u94A5\u3002\u4FDD\u5B58\u540E\u660E\u6587\u5199\u5165\u672C\u673A secrets.json\uFF08\u6743\u9650 600\uFF09\uFF0C\u5E76\u5728\u4E13\u5458\u6267\u884C\u547D\u4EE4\u65F6\u4F5C\u4E3A\u540C\u540D\u73AF\u5883\u53D8\u91CF\u6CE8\u5165\uFF1B\u5BC6\u94A5\u503C\u4E0D\u4F1A\u8FDB\u5165\u6A21\u578B\u4E0A\u4E0B\u6587\uFF0C\u53EA\u5411 Agent \u66B4\u9732\u53D8\u91CF\u540D\u3002"),
      h("div", { className: "v-warning-box" }, "\u6CE8\u610F\uFF1A\u8FD9\u662F\u672C\u673A\u660E\u6587\u5BC6\u94A5\u3002\u80FD\u8BFB\u53D6\u672C\u673A\u6587\u4EF6\u7684\u4EBA\u53EF\u4EE5\u8BFB\u53D6\u8FD9\u4E9B\u503C\uFF1B\u4E0D\u8981\u628A\u8FD9\u91CC\u7528\u4E8E\u5171\u4EAB\u8D26\u6237\u6216\u751F\u4EA7\u4E3B\u5BC6\u94A5\u3002\u6A21\u578B API Key \u4ECD\u5728\u201C\u6A21\u578B\u6CE8\u518C\u8868\u201D\u4E2D\u7531 DSH credentials \u7BA1\u7406\u3002"),
      h(
        "div",
        { className: "v-inline", style: { alignItems: "center", flexWrap: "wrap", marginBottom: "10px" } },
        h("span", { className: "v-muted" }, "\u5FEB\u6377\u6DFB\u52A0\uFF1A"),
        ...SECRET_PRESETS.map((preset) => h(Button, { key: preset.name, label: preset.name, size: "sm", variant: "ghost", onClick: () => choosePreset(preset) }))
      ),
      h(
        "div",
        { className: "v-card", style: { marginBottom: "12px" } },
        h("div", { className: "v-card-head" }, h("strong", { className: "v-card-title", style: { flex: 1 } }, editing === null ? "\u6DFB\u52A0\u5BC6\u94A5" : `\u4FEE\u6539\u5BC6\u94A5\uFF1A${editing}`)),
        h(
          "div",
          { className: "v-inline" },
          h(Field, { label: "\u5BC6\u94A5\u540D\uFF08\u5199\u5165\u547D\u4EE4\u73AF\u5883\u53D8\u91CF\uFF0C\u5339\u914D\u65F6\u53EF\u7528 $FOFA_KEY \u7B49\u5F15\u7528\uFF09" }, h(TextInput, { value: name, onChange: (next) => setName(next.toUpperCase()), placeholder: "FOFA_KEY", ariaLabel: "\u5BC6\u94A5\u540D", disabled: editing !== null })),
          h(Field, { label: "\u8BF4\u660E\uFF08\u53EF\u9009\uFF09" }, h(TextInput, { value: description, onChange: setDescription, placeholder: "\u8FD9\u4E2A\u5BC6\u94A5\u7528\u4E8E\u4EC0\u4E48", ariaLabel: "\u5BC6\u94A5\u8BF4\u660E" }))
        ),
        h(
          Field,
          { label: editing === null ? "\u5BC6\u94A5\u503C\uFF08\u660E\u6587\u4FDD\u5B58\uFF09" : "\u65B0\u5BC6\u94A5\u503C\uFF08\u7559\u7A7A\u8868\u793A\u4FDD\u6301\u539F\u503C\uFF1B\u4E0D\u4F1A\u56DE\u663E\u65E7\u503C\uFF09" },
          h(TextArea, { value, onChange: setValue, rows: 3, placeholder: "\u7C98\u8D34 token / API key / \u79C1\u94A5\u5185\u5BB9\uFF1B\u4FDD\u5B58\u540E\u53EA\u5728\u547D\u4EE4\u73AF\u5883\u53D8\u91CF\u4E2D\u51FA\u73B0", ariaLabel: "\u5BC6\u94A5\u503C" })
        ),
        h(
          "div",
          { className: "v-model-actions" },
          h(Button, { label: editing === null ? "\u4FDD\u5B58\u65B0\u5BC6\u94A5" : "\u4FDD\u5B58\u4FEE\u6539", variant: "primary", onClick: () => {
            void save();
          }, loading, disabled: name.trim().length === 0, disabledReason: name.trim().length === 0 ? "\u5148\u586B\u5199\u5BC6\u94A5\u540D" : null }),
          editing === null ? null : h(Button, { label: "\u53D6\u6D88\u4FEE\u6539", variant: "ghost", onClick: reset })
        )
      ),
      h("div", { className: "v-card-sub", style: { marginBottom: "6px" } }, `\u5DF2\u4FDD\u5B58\u5BC6\u94A5\uFF08${items.length}\uFF09`),
      items.length === 0 ? h("p", { className: "v-muted" }, "\u8FD8\u6CA1\u6709\u4FDD\u5B58\u4EFB\u4F55\u5DE5\u5177\u5BC6\u94A5\u3002") : h("div", { style: { display: "grid", gap: "6px" } }, ...items.map((row) => h(
        "div",
        { key: row.name, className: "v-card", style: { marginBottom: 0 } },
        h(
          "div",
          { className: "v-card-head" },
          h("strong", { className: "v-card-title", style: { flex: 1 } }, row.name),
          h("span", { className: "v-chip" }, row.masked),
          h(Button, { label: "\u4FEE\u6539", size: "sm", variant: "ghost", onClick: () => edit(row) }),
          h(Button, { label: "\u5220\u9664", size: "sm", variant: "danger", onClick: () => {
            void remove(row);
          } })
        ),
        row.description.length === 0 ? null : h("div", { className: "v-card-sub" }, row.description)
      )))
    );
  }
  function CustomModelsTab({ config, store, t }) {
    const [rows, setRows] = useState(() => config.customModels.map((row) => ({ ...row, apiKey: "" })));
    const [modelLists, setModelLists] = useState({});
    const [modelTests, setModelTests] = useState({});
    const update = (index, patch) => {
      const row = rows[index];
      setRows(rows.map((candidate, i) => i === index ? { ...candidate, ...patch } : candidate));
      if (row === void 0) return;
      if ("baseURL" in patch || "protocol" in patch || "apiKey" in patch) {
        setModelLists((current) => {
          if (!(row.id in current)) return current;
          const next = { ...current };
          delete next[row.id];
          return next;
        });
        setModelTests((current) => ({ ...current, [row.id]: { status: "idle", message: "" } }));
      } else if ("model" in patch) {
        setModelTests((current) => ({ ...current, [row.id]: { status: "idle", message: "" } }));
      }
    };
    const save = () => {
      void store.saveConfig({
        customModels: rows.map((row) => ({
          id: row.id,
          name: row.name,
          baseURL: row.baseURL,
          protocol: row.protocol,
          model: row.model,
          reasoning: row.reasoning,
          provider: row.provider,
          keyRef: row.keyRef,
          ...row.apiKey.trim().length === 0 ? {} : { apiKey: row.apiKey.trim() }
        }))
      });
    };
    const discover = async (row) => {
      setModelLists((current) => ({ ...current, [row.id]: { status: "loading", models: current[row.id]?.models ?? [], message: "\u6B63\u5728\u83B7\u53D6\u6A21\u578B\u5217\u8868\u2026" } }));
      const result = await store.discoverModels({
        baseURL: row.baseURL,
        protocol: row.protocol,
        apiKey: row.apiKey.trim(),
        keyRef: row.keyRef
      });
      if (result === null) {
        const message = store.getSnapshot().lastError?.message ?? "\u83B7\u53D6\u6A21\u578B\u5217\u8868\u5931\u8D25";
        setModelLists((current) => ({ ...current, [row.id]: { status: "error", models: [], message } }));
        return;
      }
      if (result.error !== null) {
        setModelLists((current) => ({ ...current, [row.id]: { status: "error", models: [], message: result.error ?? "\u83B7\u53D6\u6A21\u578B\u5217\u8868\u5931\u8D25" } }));
        store.notify("error", result.error);
        return;
      }
      setModelLists((current) => ({ ...current, [row.id]: { status: "ok", models: result.models, message: `\u83B7\u53D6\u5230 ${result.models.length} \u4E2A\u6A21\u578B` } }));
      store.notify("success", `\u83B7\u53D6\u5230 ${result.models.length} \u4E2A\u6A21\u578B`);
    };
    const test = async (row) => {
      setModelTests((current) => ({ ...current, [row.id]: { status: "loading", message: "\u6B63\u5728\u8BA9\u6A21\u578B\u56DE\u590D\u201C\u6D4B\u8BD5\u6210\u529F\u201D\u2026" } }));
      const result = await store.testModel({
        baseURL: row.baseURL,
        protocol: row.protocol,
        apiKey: row.apiKey.trim(),
        keyRef: row.keyRef,
        model: row.model
      });
      if (result === null) {
        const message = store.getSnapshot().lastError?.message ?? "\u6A21\u578B\u6D4B\u8BD5\u5931\u8D25";
        setModelTests((current) => ({ ...current, [row.id]: { status: "error", message } }));
        return;
      }
      if (!result.ok) {
        const message = result.error ?? "\u6A21\u578B\u6CA1\u6709\u56DE\u590D\u201C\u6D4B\u8BD5\u6210\u529F\u201D";
        setModelTests((current) => ({ ...current, [row.id]: { status: "error", message } }));
        store.notify("error", message);
        return;
      }
      setModelTests((current) => ({ ...current, [row.id]: { status: "ok", message: `\u6A21\u578B\u56DE\u590D\u300C${result.reply}\u300D\uFF0C\u7528\u65F6 ${result.elapsedMs}ms` } }));
      store.notify("success", "\u6A21\u578B\u6D4B\u8BD5\u901A\u8FC7\uFF1A\u6A21\u578B\u5DF2\u56DE\u590D\u201C\u6D4B\u8BD5\u6210\u529F\u201D");
    };
    return h(
      "div",
      null,
      h("p", { className: "v-muted" }, "\u6DFB\u52A0\u6A21\u578B\uFF1A\u540D\u79F0 \u2192 Base URL \u2192 API Key \u2192 \u534F\u8BAE \u2192 \u6A21\u578B id \u2192 \u601D\u8003\u6DF1\u5EA6\u3002\u4FDD\u5B58\u540E\u4F1A\u6CE8\u518C\u5230 DSH \u7684 llm-pi-ai provider\uFF1B\u6863\u4F4D\u518D\u6309\u540D\u79F0\u7ED1\u5B9A\u3002API Key \u53EA\u5199\u5165 DSH \u51ED\u636E\u5E93\uFF0C\u4E0D\u5199\u8FDB\u63D2\u4EF6\u8BBE\u7F6E\u3002"),
      h("p", { className: "v-muted" }, "\u201C\u83B7\u53D6\u6A21\u578B\u201D\u4F1A\u8BF7\u6C42\u5F53\u524D Base URL \u7684\u6A21\u578B\u5217\u8868\uFF1B\u201C\u6D4B\u8BD5\u6A21\u578B\u201D\u4F1A\u53D1\u9001\u6D4B\u8BD5\u8BF7\u6C42\uFF0C\u53EA\u6709\u6A21\u578B\u56DE\u590D\u201C\u6D4B\u8BD5\u6210\u529F\u201D\u624D\u7B97\u914D\u7F6E\u6210\u529F\u3002\u6D4B\u8BD5\u4F7F\u7528\u7684\u662F\u5F53\u524D\u8868\u5355\u503C\uFF0C\u4E0D\u4F1A\u81EA\u52A8\u4FDD\u5B58\u3002"),
      ...rows.map((row, index) => {
        const keyReady = row.apiKey.trim().length > 0 || row.hasKey;
        const baseReady = row.baseURL.trim().length > 0;
        const listState = modelLists[row.id];
        const testState = modelTests[row.id];
        const testTone = testState?.status === "ok" ? "success" : testState?.status === "error" ? "danger" : testState?.status === "loading" ? "info" : "neutral";
        const testLabel = testState?.status === "ok" ? "\u914D\u7F6E\u6210\u529F" : testState?.status === "error" ? "\u914D\u7F6E\u5931\u8D25" : testState?.status === "loading" ? "\u6D4B\u8BD5\u4E2D" : "\u672A\u6D4B\u8BD5";
        return h(
          "div",
          { key: row.id, className: "v-card", style: { marginBottom: "8px" } },
          h(
            "div",
            { className: "v-card-head" },
            h("strong", { className: "v-card-title", style: { flex: 1 } }, row.name || "\u672A\u547D\u540D\u6A21\u578B"),
            h("span", { className: "v-chip" }, row.hasKey ? "Key \u5DF2\u4FDD\u5B58" : "Key \u672A\u4FDD\u5B58"),
            h("span", { className: "v-badge", "data-tone": testTone }, testLabel),
            h(Button, { label: "\u5220\u9664", variant: "ghost", onClick: () => setRows(rows.filter((_, i) => i !== index)) })
          ),
          h(Field, { label: "\u540D\u79F0\uFF08\u6863\u4F4D\u4E0B\u62C9\u663E\u793A\uFF0C\u5FC5\u987B\u552F\u4E00\uFF09" }, h(TextInput, { value: row.name, onChange: (value) => update(index, { name: value }), ariaLabel: "\u6A21\u578B\u540D\u79F0" })),
          h(
            "div",
            { className: "v-inline" },
            h(Field, { label: "Base URL" }, h(TextInput, { value: row.baseURL, onChange: (value) => update(index, { baseURL: value }), placeholder: "https://api.example.com/v1", ariaLabel: "Base URL" })),
            h(Field, { label: "\u6A21\u578B id" }, h(TextInput, { value: row.model, onChange: (value) => update(index, { model: value }), placeholder: "gpt-4o-mini", ariaLabel: "\u6A21\u578B id" }))
          ),
          h(
            "div",
            { className: "v-inline" },
            h(Field, { label: "\u534F\u8BAE" }, h(
              "select",
              { className: "v-select", value: row.protocol, onChange: (event) => update(index, { protocol: event.target.value }) },
              h("option", { value: "openai-completions" }, "OpenAI Completions"),
              h("option", { value: "openai-responses" }, "OpenAI Responses"),
              h("option", { value: "anthropic-messages" }, "Anthropic Messages")
            )),
            h(Field, { label: "\u601D\u8003\u6DF1\u5EA6" }, h(
              "select",
              { className: "v-select", value: row.reasoning, onChange: (event) => update(index, { reasoning: event.target.value }) },
              h("option", { value: "off" }, "off"),
              h("option", { value: "low" }, "low"),
              h("option", { value: "medium" }, "medium"),
              h("option", { value: "high" }, "high"),
              h("option", { value: "max" }, "max")
            ))
          ),
          h(Field, { label: "API Key" }, h(TextInput, { value: row.apiKey, onChange: (value) => update(index, { apiKey: value }), placeholder: row.hasKey ? "\u5DF2\u4FDD\u5B58\uFF0C\u7559\u7A7A\u4E0D\u4FEE\u6539" : "\u5FC5\u586B", ariaLabel: "API Key", type: "password" })),
          h(
            "div",
            { className: "v-inline", style: { alignItems: "center", flexWrap: "wrap" } },
            h(Button, {
              label: "\u83B7\u53D6\u6A21\u578B",
              onClick: () => {
                void discover(row);
              },
              loading: listState?.status === "loading",
              disabled: !baseReady || !keyReady,
              disabledReason: !baseReady ? "\u5148\u586B\u5199 Base URL" : !keyReady ? "\u5148\u586B\u5199\u6216\u4FDD\u5B58 API Key" : null
            }),
            h(Button, {
              label: "\u6D4B\u8BD5\u6A21\u578B",
              onClick: () => {
                void test(row);
              },
              loading: testState?.status === "loading",
              disabled: !baseReady || !keyReady || row.model.trim().length === 0,
              disabledReason: !baseReady ? "\u5148\u586B\u5199 Base URL" : !keyReady ? "\u5148\u586B\u5199\u6216\u4FDD\u5B58 API Key" : row.model.trim().length === 0 ? "\u5148\u586B\u5199\u6A21\u578B id" : null
            }),
            listState !== void 0 ? h("span", { className: "v-card-sub", style: { margin: 0 } }, listState.message) : null
          ),
          listState !== void 0 && listState.models.length > 0 ? h(
            Field,
            { label: "\u53EF\u7528\u6A21\u578B\uFF08\u4ECE\u5F53\u524D Base URL \u83B7\u53D6\uFF0C\u9009\u62E9\u540E\u586B\u5165\u6A21\u578B id\uFF09" },
            h("select", {
              className: "v-select",
              value: listState.models.includes(row.model) ? row.model : "",
              onChange: (event) => update(index, { model: event.target.value })
            }, h("option", { value: "" }, "\u9009\u62E9\u6A21\u578B"), ...listState.models.map((model) => h("option", { key: model, value: model }, model)))
          ) : null,
          testState !== void 0 && testState.message.length > 0 ? h("div", { className: "v-card-sub", "data-tone": testTone }, testState.message) : null,
          h("div", { className: "v-card-sub" }, `provider \u8DEF\u7531\uFF1A${row.provider || "\u4FDD\u5B58\u540E\u751F\u6210"}`)
        );
      }),
      h(
        "div",
        { className: "v-model-actions" },
        h(Button, {
          label: "\u6DFB\u52A0\u6A21\u578B",
          onClick: () => {
            const id = `cm_${Date.now().toString(36)}`;
            setRows([...rows, { id, name: "", provider: `venery-${id}`, keyRef: `VENERY_MODEL_${id.toUpperCase()}`, baseURL: "", protocol: "openai-completions", model: "", reasoning: "medium", hasKey: false, createdAt: Date.now(), apiKey: "" }]);
          }
        }),
        h(Button, { label: t("settings.save"), variant: "primary", onClick: save, state: { visible: true, enabled: true, loading: state_pendingPlaceholder(store, "config.set"), disabledReason: null } })
      )
    );
  }
  var PROMPT_GROUPS = [
    { id: "global", label: "\u5168\u5C40\u4E0E\u5B89\u5168" },
    { id: "core", label: "\u6838\u5FC3\u89D2\u8272" },
    { id: "specialists", label: "\u4E13\u5458\u89D2\u8272" },
    { id: "templates", label: "\u4E0A\u4E0B\u6587\u6A21\u677F" },
    { id: "runtime", label: "\u672C\u8F6E\u8FD0\u884C\u89C4\u5219" },
    { id: "planner", label: "AI \u7F16\u6392" },
    { id: "preview", label: "\u6700\u7EC8\u9884\u89C8" }
  ];
  function PromptsTab({ config, store, t }) {
    const [savedPrompts] = useState(() => normalizePrompts(config.prompts));
    const [prompts, setPrompts] = useState(() => normalizePrompts(config.prompts));
    const [group, setGroup] = useState("global");
    const [previewTarget, setPreviewTarget] = useState("commander");
    const set = (path, value) => {
      setPrompts((current) => {
        const next = JSON.parse(JSON.stringify(current));
        let node = next;
        for (const key of path.slice(0, -1)) node = node[key];
        node[path[path.length - 1]] = value;
        return next;
      });
    };
    const field = (path, label, rows = 14) => {
      const value = path.reduce((node, key) => node?.[key], prompts);
      const text = typeof value === "string" ? value : "";
      const savedValue = path.reduce((node, key) => node?.[key], savedPrompts);
      const isEmpty = text.trim().length === 0;
      return h(
        Field,
        { key: path.join("."), className: "v-prompt-field", label: `${label}${isEmpty ? "\uFF08\u5DF2\u5173\u95ED / \u7A7A\uFF09" : "\uFF08\u5DF2\u7F16\u8F91\uFF09"}` },
        h(TextArea, { value: text, onChange: (next) => set(path, next), placeholder: `\u7559\u7A7A\u8868\u793A\u4E0D\u6CE8\u5165\u8BE5\u6BB5\u63D0\u793A\u8BCD`, ariaLabel: label, rows, className: "v-prompt-input" })
      );
    };
    const emptyCount = [
      savedPrompts.common,
      savedPrompts.securityProtocol,
      ...Object.values(savedPrompts.coreRoles),
      ...Object.values(savedPrompts.specialistRoles),
      ...Object.values(savedPrompts.templates)
    ].filter((value) => String(value).trim().length === 0).length;
    const PREVIEW_TARGETS = [
      { key: "commander", label: "\u603B\u6307\u6325", exec: "commander" },
      { key: "staff", label: "\u53C2\u8C0B", exec: "staff" },
      { key: "specialist", label: "\u4E13\u5458\uFF08\u901A\u7528\uFF09", exec: "specialist" },
      { key: "qa", label: "QA", exec: "qa" },
      ...SPECIALIST_ROLE_KEYS.map((role) => ({ key: role, label: `${roleLabel(role)}\u4E13\u5458`, exec: "specialist", taskRole: role }))
    ];
    const target = PREVIEW_TARGETS.find((item) => item.key === previewTarget) ?? PREVIEW_TARGETS[0];
    const agentExtra = target.taskRole === void 0 ? "" : (() => {
      const spec = config.agentDefaults[target.taskRole];
      return spec?.prompt ?? "";
    })();
    const previewSections = target === void 0 ? [] : [
      { title: "\u5B89\u5168\u4E0E\u4E0D\u53EF\u4FE1\u6570\u636E\u534F\u8BAE", text: String(prompts.securityProtocol) },
      { title: "\u516C\u5171\u6307\u5F15", text: String(prompts.common) },
      { title: `${roleLabel(target.exec)} \u6838\u5FC3\u63D0\u793A\u8BCD`, text: String(prompts.coreRoles[target.exec] ?? "") },
      { title: "\u672C\u8F6E\u8FD0\u884C\u89C4\u5219", text: String(target.exec === "commander" ? prompts.runtime.commanderTurn : target.exec === "qa" ? prompts.runtime.qaTurn : prompts.runtime.specialistTurn) },
      ...target.taskRole === void 0 ? [] : [
        { title: `${roleLabel(target.taskRole)} \u4E13\u5458\u63D0\u793A\u8BCD`, text: String(prompts.specialistRoles[target.taskRole] ?? "") },
        { title: `${roleLabel(target.taskRole)} Agent \u8FFD\u52A0\u63D0\u793A\u8BCD`, text: agentExtra },
        ...target.taskRole === "report" ? [{ title: "\u62A5\u544A\u8F93\u51FA\u6CE8\u5165", text: String(prompts.templates.reportInjection ?? "") }] : []
      ]
    ];
    const preview = previewSections.map((section) => section.text.trim()).filter((value) => value.length > 0).join("\n\n");
    return h(
      "div",
      null,
      h("div", { className: "v-prompt-subtabs" }, PROMPT_GROUPS.map((item) => h("button", {
        key: item.id,
        type: "button",
        className: "v-tab",
        "data-active": group === item.id ? "true" : "false",
        onClick: () => setGroup(item.id)
      }, item.label))),
      h("p", { className: "v-muted" }, `${emptyCount} \u4E2A\u5B57\u6BB5\u4ECD\u4E3A\u9ED8\u8BA4\u503C\uFF1B\u8F93\u5165\u6846\u663E\u793A\u5F53\u524D\u5B9E\u9645\u751F\u6548\u5185\u5BB9\uFF0C\u7F16\u8F91\u5E76\u4FDD\u5B58\u540E\u65B0 Run \u4F7F\u7528\u4FDD\u5B58\u503C\u3002\u4FDD\u5B58\u4F1A\u5B8C\u6574\u66FF\u6362\u5168\u90E8\u63D0\u793A\u8BCD\u3002`),
      group === "global" ? h(
        "div",
        null,
        field(["securityProtocol"], "\u5B89\u5168\u4E0E\u4E0D\u53EF\u4FE1\u6570\u636E\u534F\u8BAE", 16),
        field(["common"], "\u516C\u5171\u6307\u5F15\uFF08\u6240\u6709\u89D2\u8272\uFF09", 16)
      ) : null,
      group === "core" ? h(
        "div",
        null,
        ...ROLES.map((role) => field(["coreRoles", role], `${roleLabel(role)}\u63D0\u793A\u8BCD`, 16))
      ) : null,
      group === "specialists" ? h(
        "div",
        null,
        ...SPECIALIST_ROLE_KEYS.map((role) => field(["specialistRoles", role], `${roleLabel(role)}\u4E13\u5458\u63D0\u793A\u8BCD`, 14))
      ) : null,
      group === "templates" ? h(
        "div",
        null,
        ...[
          ["missionContext", "Mission \u4E0A\u4E0B\u6587\u6A21\u677F"],
          ["taskContext", "Task \u4E0A\u4E0B\u6587\u6A21\u677F"],
          ["qaReview", "QA \u590D\u6838\u6A21\u677F"],
          ["reportInjection", "\u62A5\u544A\u8BBE\u7F6E\u6CE8\u5165\u6A21\u677F"],
          ["boardContext", "\u770B\u677F\u6458\u8981\u6A21\u677F"],
          ["assetContext", "\u8D44\u4EA7\u6458\u8981\u6A21\u677F"],
          ["explorationContext", "\u63A2\u7D22\u6458\u8981\u6A21\u677F"],
          ["traceContext", "\u8F68\u8FF9\u6458\u8981\u6A21\u677F"],
          ["memoryContext", "\u8BB0\u5FC6\u6458\u8981\u6A21\u677F"],
          ["specialistCatalog", "\u4E13\u5458\u76EE\u5F55\u6A21\u677F"],
          ["skillInjection", "\u6280\u80FD\u6CE8\u5165\u6A21\u677F"],
          ["chatDigest", "\u6700\u8FD1\u5BF9\u8BDD\u6A21\u677F"],
          ["agentExtra", "\u89D2\u8272\u8FFD\u52A0\u8981\u6C42\u6A21\u677F"]
        ].map(([key, label]) => field(["templates", key], label, 10))
      ) : null,
      group === "runtime" ? h(
        "div",
        null,
        field(["runtime", "commanderTurn"], "\u603B\u6307\u6325\u672C\u8F6E\u89C4\u5219", 14),
        field(["runtime", "specialistTurn"], "\u4E13\u5458\u672C\u8F6E\u89C4\u5219", 14),
        field(["runtime", "qaTurn"], "QA \u672C\u8F6E\u89C4\u5219", 14)
      ) : null,
      group === "planner" ? h(
        "div",
        null,
        field(["capabilityPlanner", "system"], "AI \u7F16\u6392 System \u63D0\u793A\u8BCD", 16),
        field(["capabilityPlanner", "user"], "AI \u7F16\u6392 User \u63D0\u793A\u8BCD", 16)
      ) : null,
      group === "preview" ? h(
        "div",
        null,
        h(
          "div",
          { className: "v-inline", style: { marginBottom: "10px" } },
          h("span", { className: "v-preview-select-label" }, "\u88AB\u6D3E\u53D1\u5BF9\u8C61"),
          h("select", {
            className: "v-select",
            value: previewTarget,
            "aria-label": "\u9009\u62E9\u88AB\u6D3E\u53D1\u5BF9\u8C61",
            onChange: (event) => setPreviewTarget(event.target.value)
          }, PREVIEW_TARGETS.map((item) => h("option", { key: item.key, value: item.key }, item.label)))
        ),
        h("p", { className: "v-muted" }, "\u6309\u300C\u5B89\u5168\u534F\u8BAE \u2192 \u516C\u5171\u6307\u5F15 \u2192 \u6838\u5FC3\u89D2\u8272 \u2192 \u4E13\u5458\u89D2\u8272 \u2192 Agent \u8FFD\u52A0\u300D\u987A\u5E8F\u62FC\u63A5\uFF1B\u7A7A\u6BB5\u4E0D\u6CE8\u5165\u3002"),
        h("h4", { className: "v-preview-heading" }, "\u6700\u7EC8\u53D1\u9001\u7684\u7CFB\u7EDF\u63D0\u793A\u8BCD"),
        h("pre", { className: "v-code-block v-preview-final" }, preview || "\u5DF2\u5173\u95ED\uFF08\u6240\u6709\u6BB5\u4E3A\u7A7A\uFF09"),
        h("h4", { className: "v-preview-heading" }, "\u5206\u6BB5\u5185\u5BB9"),
        ...previewSections.map((section, index) => h(
          "div",
          { key: `${section.title}-${index}`, className: "v-preview-section" },
          h("div", { className: "v-preview-section-head" }, section.title, h("span", null, `${section.text.length} \u5B57\u7B26`)),
          h("pre", { className: "v-code-block" }, section.text.trim().length > 0 ? section.text : "\uFF08\u7A7A\uFF0C\u6B64\u6BB5\u4E0D\u4F1A\u6CE8\u5165\uFF09")
        )),
        h("h4", { className: "v-preview-heading" }, "\u8FD0\u884C\u65F6\u4E0A\u4E0B\u6587\u6A21\u677F"),
        ...[
          ["missionContext", "Mission \u4E0A\u4E0B\u6587"],
          ...target?.taskRole !== void 0 || target?.exec === "specialist" || target?.exec === "qa" ? [["taskContext", "Task \u4E0A\u4E0B\u6587"]] : [],
          ...target?.exec === "qa" ? [["qaReview", "QA \u590D\u6838"]] : [],
          ...target?.taskRole === "report" ? [["reportInjection", "\u62A5\u544A\u8BBE\u7F6E\u6CE8\u5165"]] : [],
          ["boardContext", "\u770B\u677F\u6458\u8981"],
          ["assetContext", "\u8D44\u4EA7\u6458\u8981"],
          ["explorationContext", "\u63A2\u7D22\u6458\u8981"],
          ["traceContext", "\u8F68\u8FF9\u6458\u8981"],
          ["memoryContext", "\u8BB0\u5FC6\u6458\u8981"]
        ].map(([key, label]) => h(
          "div",
          { key, className: "v-preview-section" },
          h("div", { className: "v-preview-section-head" }, label, h("span", null, `${String(prompts.templates[key] ?? "").length} \u5B57\u7B26`)),
          h("pre", { className: "v-code-block" }, String(prompts.templates[key] ?? "").trim().length > 0 ? String(prompts.templates[key]) : "\uFF08\u7A7A\uFF0C\u6B64\u6BB5\u4E0D\u4F1A\u6CE8\u5165\uFF09")
        ))
      ) : null,
      h(Button, { label: "\u4FDD\u5B58\u63D0\u793A\u8BCD", variant: "primary", onClick: () => {
        void store.saveConfig({ prompts, replacePrompts: true });
      } })
    );
  }
  var BUILTIN_TIERS = /* @__PURE__ */ new Set(["fast", "deep", "vision", "dsh"]);
  function ModelsTab({ config, store, t }) {
    const [tiers, setTiers] = useState(() => ({ ...config.modelTiers }));
    const [roleTiers, setRoleTiers] = useState(() => ({ ...config.roleTiers }));
    const [newKey, setNewKey] = useState("");
    const [newLabel, setNewLabel] = useState("");
    const [deleteTierKey, setDeleteTierKey] = useState(null);
    const previewConfig = { ...config, modelTiers: tiers, roleTiers };
    const setTier = (key, patch) => setTiers({ ...tiers, [key]: { ...tiers[key], ...patch } });
    const save = () => {
      void store.saveConfig({ modelTiers: tiers, roleTiers, replaceModelRoutes: true });
    };
    const addTier = () => {
      const key = newKey.trim();
      if (!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(key) || tiers[key] !== void 0) {
        window.alert("\u6863\u4F4D key \u53EA\u80FD\u4F7F\u7528\u5C0F\u5199\u5B57\u6BCD\u3001\u6570\u5B57\u3001_\u3001-\uFF0C\u4E0D\u80FD\u91CD\u590D\u3002");
        return;
      }
      if (newLabel.trim().length === 0) {
        window.alert("\u8BF7\u586B\u5199\u6863\u4F4D\u663E\u793A\u540D\u3002");
        return;
      }
      setTiers({ ...tiers, [key]: { label: newLabel.trim(), modelRef: "", provider: "", model: "", reasoningEffort: "", maxTokens: 0 } });
      setNewKey("");
      setNewLabel("");
    };
    return h(
      "div",
      null,
      h("p", { className: "v-muted" }, "\u8DEF\u7531\u4F18\u5148\u7EA7\uFF1A\u4EFB\u52A1\u6307\u5B9A\u6863\u4F4D \u2192 \u89D2\u8272\u6863\u4F4D \u2192 \u89D2\u8272\u76F4\u63A5\u8986\u76D6 \u2192 DSH \u9ED8\u8BA4\u3002\u4FDD\u5B58\u540E\u53EA\u5F71\u54CD\u65B0\u7684\u5BF9\u8BDD\u548C\u4EFB\u52A1\uFF1B\u8FD0\u884C\u4E2D\u7684 Agent \u4E0D\u4F1A\u88AB\u5F3A\u5236\u5207\u6362\u3002"),
      h(SectionTitle, { text: "\u8DEF\u7531\u9884\u89C8" }),
      h("div", { className: "v-route-table" }, ...ROLES.map((role) => {
        const route = previewRoute(previewConfig, role);
        return h(
          "div",
          { key: `preview-${role}`, className: "v-route-row", "data-invalid": route.valid ? void 0 : "true" },
          h("span", { className: "v-route-role" }, roleLabel(role)),
          h("span", { className: "v-route-tier" }, route.tierKey.length === 0 ? "\u8DDF\u968F DSH" : tiers[route.tierKey]?.label ?? route.tierKey),
          h("span", { className: "v-route-result", title: route.warning ?? routeSummary(route) }, routeSummary(route)),
          h("span", { className: "v-badge", "data-tone": route.valid ? route.source === "dsh-default" ? "neutral" : "success" : "warning" }, route.valid ? route.source === "dsh-default" ? "\u8DDF\u968F\u9ED8\u8BA4" : "\u5DF2\u751F\u6548" : "\u672A\u751F\u6548")
        );
      })),
      h(SectionTitle, { text: "\u6A21\u578B\u6863\u4F4D" }),
      ...Object.entries(tiers).map(([key, tier]) => {
        const rolesUsing = ROLES.filter((role) => roleTiers[role] === key);
        const route = previewRoute(previewConfig, "commander", key);
        return h(
          "div",
          { key, className: "v-card", style: { marginBottom: "8px" } },
          h(
            "div",
            { className: "v-card-head" },
            h("strong", { className: "v-card-title", style: { flex: 1 } }, `${tier.label || key} \xB7 ${key}`),
            h("span", { className: "v-badge", "data-tone": BUILTIN_TIERS.has(key) ? "neutral" : "info" }, BUILTIN_TIERS.has(key) ? "\u5185\u7F6E" : "\u81EA\u5B9A\u4E49"),
            h("span", { className: "v-badge", "data-tone": route.valid ? "success" : "warning" }, route.valid ? "\u5DF2\u914D\u7F6E" : "\u672A\u914D\u7F6E"),
            BUILTIN_TIERS.has(key) ? null : h(Button, {
              label: "\u5220\u9664",
              variant: "ghost",
              onClick: () => setDeleteTierKey(key)
            })
          ),
          h(
            "div",
            { className: "v-form-grid" },
            h(Field, { label: "\u663E\u793A\u540D" }, h(TextInput, { value: tier.label, onChange: (value) => setTier(key, { label: value }), ariaLabel: `${key} \u663E\u793A\u540D` })),
            h(Field, { label: "\u7ED1\u5B9A\u6A21\u578B\u6CE8\u518C\u8868" }, h("select", {
              className: "v-select",
              value: tier.modelRef,
              onChange: (event) => {
                const ref = event.target.value;
                const model = config.customModels.find((row) => row.id === ref);
                setTier(key, { modelRef: ref, ...model === void 0 ? {} : { provider: model.provider, model: model.model, reasoningEffort: model.reasoning } });
              }
            }, h("option", { value: "" }, "\u76F4\u63A5\u586B\u5199 provider / model"), config.customModels.map((row) => h("option", { key: row.id, value: row.id }, row.name)))),
            h(Field, { label: "Provider" }, h(TextInput, { value: tier.provider, onChange: (value) => setTier(key, { provider: value }), placeholder: "\u5982 deepseek / acme-gateway", ariaLabel: `${key} provider` })),
            h(Field, { label: "Model" }, h(TextInput, { value: tier.model, onChange: (value) => setTier(key, { model: value }), placeholder: "\u5982 deepseek-chat", ariaLabel: `${key} model` })),
            h(Field, { label: "\u63A8\u7406\u5F3A\u5EA6" }, h("select", {
              className: "v-select",
              value: tier.reasoningEffort,
              onChange: (event) => setTier(key, { reasoningEffort: event.target.value })
            }, h("option", { value: "" }, "\u8DDF\u968F\u9ED8\u8BA4"), h("option", { value: "off" }, "off\uFF08\u5173\u95ED\uFF09"), h("option", { value: "low" }, "low\uFF08\u4F4E\uFF09"), h("option", { value: "medium" }, "medium\uFF08\u4E2D\uFF09"), h("option", { value: "high" }, "high\uFF08\u9AD8\uFF09"), h("option", { value: "max" }, "max\uFF08\u6700\u5927\uFF09"))),
            h(Field, { label: "Max Tokens\uFF080=\u9ED8\u8BA4\uFF09" }, h(TextInput, { value: String(tier.maxTokens), onChange: (value) => setTier(key, { maxTokens: num(value, 0) }), ariaLabel: `${key} maxTokens` }))
          ),
          h("div", { className: "v-card-sub" }, `\u4F7F\u7528\u89D2\u8272\uFF1A${rolesUsing.map(roleLabel).join("\u3001") || "\u6682\u65E0"} \xB7 ${tier.modelRef.length > 0 ? "\u6765\u6E90\uFF1A\u6A21\u578B\u6CE8\u518C\u8868" : "\u6765\u6E90\uFF1A\u76F4\u63A5\u586B\u5199"} \xB7 ${route.valid ? "\u89E3\u6790\u6709\u6548" : route.warning ?? "\u672A\u914D\u7F6E\u5B8C\u6574"}`),
          tier.provider.length > 0 !== tier.model.length > 0 ? h("div", { className: "v-danger-text" }, "provider \u4E0E model \u5FC5\u987B\u540C\u65F6\u586B\u5199\uFF0C\u5426\u5219\u8BE5\u6863\u4F4D\u4E0D\u4F1A\u751F\u6548\u3002") : null
        );
      }),
      h(SectionTitle, { text: "\u65B0\u589E\u6863\u4F4D" }),
      h(
        "div",
        { className: "v-inline" },
        h(TextInput, { value: newKey, onChange: setNewKey, placeholder: "\u6863\u4F4D key\uFF0C\u5982 local-fast", ariaLabel: "\u65B0\u589E\u6863\u4F4D key" }),
        h(TextInput, { value: newLabel, onChange: setNewLabel, placeholder: "\u663E\u793A\u540D\uFF0C\u5982 \u672C\u5730\u5FEB\u901F", ariaLabel: "\u65B0\u589E\u6863\u4F4D\u663E\u793A\u540D" }),
        h(Button, { label: "\u65B0\u589E\u6863\u4F4D", onClick: addTier })
      ),
      h(SectionTitle, { text: "\u89D2\u8272 \u2192 \u6863\u4F4D" }),
      ...ROLES.map((role) => {
        const route = previewRoute(previewConfig, role);
        return h(
          "div",
          { key: role, className: "v-entity-inline-row" },
          h("span", { className: "v-route-role" }, roleLabel(role)),
          h("select", {
            className: "v-select",
            value: roleTiers[role] ?? "",
            onChange: (event) => setRoleTiers({ ...roleTiers, [role]: event.target.value })
          }, h("option", { value: "" }, "\u8DDF\u968F DSH \u9ED8\u8BA4\u6A21\u578B"), Object.entries(tiers).map(([key, tier]) => h("option", { key, value: key }, `${tier.label || key}\uFF08${key}\uFF09`))),
          h("span", { className: "v-route-result", title: route.warning ?? routeSummary(route) }, routeSummary(route)),
          h("span", { className: "v-badge", "data-tone": route.valid ? "success" : "warning" }, route.valid ? "\u5DF2\u751F\u6548" : "\u672A\u751F\u6548")
        );
      }),
      h(Button, { label: "\u4FDD\u5B58\u6A21\u578B\u8BBE\u7F6E", variant: "primary", onClick: save, state: { visible: true, enabled: true, loading: state_pendingPlaceholder(store, "config.set"), disabledReason: null } }),
      deleteTierKey === null ? null : h(Modal, {
        title: "\u5220\u9664\u6863\u4F4D",
        onClose: () => setDeleteTierKey(null),
        actions: [
          h(Button, { key: "cancel", label: "\u53D6\u6D88", variant: "ghost", onClick: () => setDeleteTierKey(null) }),
          h(Button, { key: "ok", label: "\u786E\u8BA4\u5220\u9664", variant: "danger", onClick: () => {
            const next = { ...tiers };
            delete next[deleteTierKey];
            setTiers(next);
            setDeleteTierKey(null);
          } })
        ]
      }, h("p", null, `\u5220\u9664\u6863\u4F4D\u300C${tiers[deleteTierKey]?.label ?? deleteTierKey}\u300D\uFF1F\u6240\u6709\u4F7F\u7528\u8BE5\u6863\u4F4D\u7684\u89D2\u8272\u5C06\u56DE\u9000\u5230\u4E0B\u4E00\u4F18\u5148\u7EA7\u6A21\u578B\u3002\u6B64\u64CD\u4F5C\u4FDD\u5B58\u540E\u751F\u6548\u3002`))
    );
  }
  function RolesTab({ config, store, t }) {
    const [prompts, setPrompts] = useState(() => ({ ...config.prompts.coreRoles }));
    const [common, setCommon] = useState(config.prompts.common);
    return h(
      "div",
      { className: "v-role-prompt-page" },
      h("p", { className: "v-muted" }, "\u89D2\u8272\u786C\u7EA6\u675F\u4E0D\u53EF\u8986\u76D6\uFF1B\u8FD9\u91CC\u53EA\u8FFD\u52A0\u6307\u5F15\u3002"),
      h(SectionTitle, { text: "\u901A\u7528\u6307\u5F15\uFF08\u6240\u6709\u89D2\u8272\uFF09" }),
      h(TextArea, { value: common, onChange: setCommon, placeholder: "\u6240\u6709\u89D2\u8272\u5171\u4EAB\u7684\u5DE5\u4F5C\u8981\u6C42\u548C\u8F93\u51FA\u89C4\u8303", ariaLabel: "common prompt", rows: 12, className: "v-role-prompt" }),
      ...ROLES.map((role) => h(
        "div",
        { key: role },
        h(SectionTitle, { text: roleLabel(role) }),
        h(TextArea, {
          value: prompts[role] ?? "",
          onChange: (value) => setPrompts({ ...prompts, [role]: value }),
          placeholder: `${role} \u8FFD\u52A0\u6307\u5F15`,
          ariaLabel: `${role} prompt`,
          rows: 12,
          className: "v-role-prompt"
        })
      )),
      h(Button, {
        label: t("settings.save"),
        variant: "primary",
        onClick: () => {
          void store.saveConfig({ prompts: { ...config.prompts, common, coreRoles: prompts } });
        },
        state: { visible: true, enabled: true, loading: state_pendingPlaceholder(store, "config.set"), disabledReason: null }
      })
    );
  }
  function MemoryTab({ config, state, store, t }) {
    const [limits, setLimits] = useState({ maxEntries: String(config.memory.maxEntries), maxChars: String(config.memory.maxChars) });
    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
    const [scope, setScope] = useState("project");
    const [source, setSource] = useState("human");
    const [confidence, setConfidence] = useState("0.7");
    const valid = title.trim().length > 0 && content.trim().length > 0 && source.trim().length > 0;
    return h(
      "div",
      null,
      h(SectionTitle, { text: "\u6CE8\u5165\u4E0A\u9650" }),
      h(
        "div",
        { className: "v-form-grid" },
        h(Field, { label: "\u6700\u591A\u6761\u6570" }, h(TextInput, { value: limits.maxEntries, onChange: (value) => setLimits({ ...limits, maxEntries: value }), ariaLabel: "\u8BB0\u5FC6\u6761\u6570" })),
        h(Field, { label: "\u6700\u591A\u5B57\u7B26" }, h(TextInput, { value: limits.maxChars, onChange: (value) => setLimits({ ...limits, maxChars: value }), ariaLabel: "\u8BB0\u5FC6\u5B57\u7B26" }))
      ),
      h(SaveButton, { store, t, patch: { memory: { maxEntries: num(limits.maxEntries, config.memory.maxEntries), maxChars: num(limits.maxChars, config.memory.maxChars) } } }),
      h(SectionTitle, { text: `${t("settings.memory")} (${state.memories.length})` }),
      state.memories.length === 0 ? h(Empty, { text: t("settings.memory.empty") }) : state.memories.map((memory) => h(
        "div",
        { key: memory.id, className: "v-card", style: { marginBottom: "6px" } },
        h(
          "div",
          { className: "v-card-head" },
          h("span", { className: "v-card-title", style: { flex: 1 } }, memory.title),
          h("span", { className: "v-badge" }, MEMORY_SCOPE[memory.scope] ?? memory.scope)
        ),
        h("div", { className: "v-muted", style: { whiteSpace: "pre-wrap" } }, memory.content),
        h("div", { className: "v-card-sub" }, `\u6765\u6E90\uFF1A${MEMORY_SOURCE[memory.source] ?? memory.source} \xB7 \u7F6E\u4FE1\u5EA6 ${confidenceLabel(memory.confidence)} \xB7 ${memory.author}`),
        h(Button, {
          label: t("settings.memory.delete"),
          variant: "danger",
          onClick: () => {
            void store.removeMemory(memory.id);
          },
          state: { visible: true, enabled: state.capabilities.includes("memory.write"), loading: false, disabledReason: state.capabilities.includes("memory.write") ? null : t("reason.permission") }
        })
      )),
      h(SectionTitle, { text: t("settings.memory.add") }),
      h(Field, { label: t("settings.memory.title") }, h(TextInput, { value: title, onChange: setTitle, ariaLabel: t("settings.memory.title") })),
      h(Field, { label: t("settings.memory.content") }, h(TextArea, { value: content, onChange: setContent, ariaLabel: t("settings.memory.content"), rows: 3 })),
      h(
        "div",
        { className: "v-inline" },
        h(Field, { label: t("settings.memory.scope") }, h("select", { className: "v-select", value: scope, onChange: (event) => setScope(event.target.value), ariaLabel: t("settings.memory.scope") }, Object.entries(MEMORY_SCOPE).map(([value, label]) => h("option", { key: value, value }, label)))),
        h(Field, { label: t("settings.memory.source") }, h("select", { className: "v-select", value: source, onChange: (event) => setSource(event.target.value), ariaLabel: t("settings.memory.source") }, Object.entries(MEMORY_SOURCE).map(([value, label]) => h("option", { key: value, value }, label)))),
        h(Field, { label: t("settings.memory.confidence") }, h("select", { className: "v-select", value: confidence, onChange: (event) => setConfidence(event.target.value), ariaLabel: t("settings.memory.confidence") }, ["0.3", "0.5", "0.7", "0.9", "1"].map((value) => h("option", { key: value, value }, `${Math.round(Number(value) * 100)}%\uFF08${Number(value) < 0.4 ? "\u4F4E" : Number(value) < 0.7 ? "\u4E2D" : Number(value) < 0.9 ? "\u8F83\u9AD8" : "\u9AD8"}\uFF09`))))
      ),
      h(Button, {
        label: t("settings.memory.add"),
        variant: "primary",
        onClick: () => {
          void store.addMemory({
            title,
            content,
            tags: [],
            scope,
            source,
            confidence: Number.parseFloat(confidence) || 0.5
          }).then((ok) => {
            if (ok) {
              setTitle("");
              setContent("");
            }
          });
        },
        state: { visible: true, enabled: valid && state.capabilities.includes("memory.write"), loading: state.pending.has("memory.add"), disabledReason: !state.capabilities.includes("memory.write") ? t("reason.permission") : !valid ? t("reason.noTaskForm") : null }
      })
    );
  }
  function SkillsTab({ config, store, t }) {
    const [rows, setRows] = useState(() => {
      const initial = {};
      for (const role of SPECIALIST_ROLE_KEYS) {
        const spec = agentDefaultSpec(config, role);
        initial[role] = spec.skills.join(", ");
      }
      return initial;
    });
    return h(
      "div",
      null,
      h("p", { className: "v-muted" }, "\u6280\u80FD\u5217\u8868\u5199\u5165 AgentSpec\uFF0C\u7528\u4E8E\u89D2\u8272\u5339\u914D\u4E0E\u6D3E\u53D1\uFF1B\u5B9E\u9645 Skill \u7531 DSH \u6280\u80FD\u76EE\u5F55\u63D0\u4F9B\u3002"),
      ...SPECIALIST_ROLE_KEYS.map((role) => h(
        Field,
        { key: role, label: roleLabel(role) },
        h(TextInput, { value: rows[role] ?? "", onChange: (value) => setRows({ ...rows, [role]: value }), placeholder: "\u7528\u82F1\u6587\u9017\u53F7\u5206\u9694\uFF0C\u4F8B\u5982 dns\u3001port-scan", ariaLabel: `${role} skills` })
      )),
      h(Button, {
        label: t("settings.save"),
        variant: "primary",
        onClick: () => {
          const existing = config.agentDefaults;
          const next = {};
          for (const role of SPECIALIST_ROLE_KEYS) {
            const spec = existing[role];
            next[role] = { ...spec ?? {}, skills: (rows[role] ?? "").split(",").map((item) => item.trim()).filter(Boolean) };
          }
          void store.saveConfig({ agentDefaults: next });
        },
        state: { visible: true, enabled: true, loading: state_pendingPlaceholder(store, "config.set"), disabledReason: null }
      })
    );
  }
  function McpTab({ config, store, t }) {
    const [rows, setRows] = useState(() => {
      const initial = {};
      for (const role of SPECIALIST_ROLE_KEYS) {
        const spec = config.agentDefaults[role];
        initial[role] = (spec?.mcp ?? []).join(", ");
      }
      return initial;
    });
    return h(
      "div",
      null,
      h("p", { className: "v-muted" }, "MCP \u540D\u79F0\u5199\u5165 AgentSpec \u5E76\u5C55\u793A\u7ED9\u4E13\u5458\uFF1BMCP \u670D\u52A1\u4E0E\u5DE5\u5177\u66B4\u9732\u7531 DSH \u914D\u7F6E\u7BA1\u7406\u3002"),
      ...SPECIALIST_ROLE_KEYS.map((role) => h(
        Field,
        { key: role, label: roleLabel(role) },
        h(TextInput, { value: rows[role] ?? "", onChange: (value) => setRows({ ...rows, [role]: value }), placeholder: "\u53EA\u586B\u5199\u5DF2\u914D\u7F6E\u7684 MCP \u670D\u52A1\u540D", ariaLabel: `${role} mcp` })
      )),
      h(Button, {
        label: t("settings.save"),
        variant: "primary",
        onClick: () => {
          const existing = config.agentDefaults;
          const next = {};
          for (const role of SPECIALIST_ROLE_KEYS) {
            const spec = existing[role];
            next[role] = { ...spec ?? {}, mcp: (rows[role] ?? "").split(",").map((item) => item.trim()).filter(Boolean) };
          }
          void store.saveConfig({ agentDefaults: next });
        },
        state: { visible: true, enabled: true, loading: state_pendingPlaceholder(store, "config.set"), disabledReason: null }
      })
    );
  }
  function AutomationTab({ config, store, state, t }) {
    const rules = config.automation.rules;
    const [eventType, setEventType] = useState("node.created");
    const [role, setRole] = useState("vuln");
    const [title, setTitle] = useState("\u81EA\u52A8\u68C0\u67E5 {{value}}");
    const [goal, setGoal] = useState("\u5BF9 {{value}} \u505A\u53EA\u8BFB\u6307\u7EB9\u4E0E\u672A\u6388\u6743\u68C0\u67E5");
    const [acceptance, setAcceptance] = useState("\u7ED9\u51FA commandId \u4E0E\u7ED3\u8BBA");
    const [risk, setRisk] = useState("1");
    const [cooldown, setCooldown] = useState("45");
    const [interval, setInterval] = useState("60");
    const [modelTier, setModelTier] = useState("");
    const [depth, setDepth] = useState("2");
    const [filterKind, setFilterKind] = useState("");
    const [filterSeverity, setFilterSeverity] = useState("");
    const [skills, setSkills] = useState("");
    const [mcp, setMcp] = useState("");
    const [requiresApproval, setRequiresApproval] = useState(true);
    const isCore = coreAutomationRole(role);
    const valid = title.trim().length > 0 && goal.trim().length > 0 && (isCore || acceptance.trim().length > 0);
    const canWrite = state.capabilities.includes("automation.write");
    return h(
      "div",
      null,
      rules.length === 0 ? h(Empty, { text: t("settings.automation.empty") }) : rules.map((rule) => h(
        "div",
        { key: rule.id, className: "v-card", style: { marginBottom: "6px" } },
        h(
          "div",
          { className: "v-card-head" },
          h("span", { className: "v-card-title", style: { flex: 1 } }, `${AUTOMATION_EVENT_LABEL[rule.eventType] ?? rule.eventType}\u65F6 \xB7 ${automationTargetLabel(rule.role)}`),
          h("button", {
            type: "button",
            className: "v-btn",
            "data-variant": rule.enabled ? "primary" : "ghost",
            disabled: !canWrite,
            title: canWrite ? t("settings.automation.enabled") : t("reason.permission"),
            onClick: () => {
              void store.toggleRule(rule.id, !rule.enabled);
            }
          }, rule.enabled ? "\u5DF2\u542F\u7528" : "\u5DF2\u505C\u7528")
        ),
        h("div", { className: "v-card-sub" }, `${AUTOMATION_EVENT_LABEL[rule.eventType] ?? rule.eventType} \u2192 ${automationTargetLabel(rule.role)} \xB7 \u51B7\u5374 ${Math.round(rule.cooldownMs / 1e3)} \u79D2${coreAutomationRole(rule.role) ? ` \xB7 \u95F4\u9694 ${Math.round((rule.intervalMs ?? 6e4) / 1e3)} \u79D2` : ` \xB7 \u98CE\u9669 ${rule.riskLevel}`}`),
        h("div", { className: "v-muted" }, rule.taskTemplate.titleTemplate),
        h(Button, {
          label: t("settings.automation.remove"),
          variant: "danger",
          onClick: () => {
            if (store.getSnapshot().settings?.operator.confirmDestructive === false || window.confirm(`\u786E\u8BA4\u5220\u9664\u81EA\u52A8\u5316\u89C4\u5219\u300C${AUTOMATION_EVENT_LABEL[rule.eventType] ?? rule.eventType}\u65F6 \xB7 ${automationTargetLabel(rule.role)}\u300D\uFF1F\u6B64\u64CD\u4F5C\u4E0D\u53EF\u64A4\u9500\u3002`)) void store.removeRule(rule.id);
          },
          state: { visible: true, enabled: canWrite, loading: false, disabledReason: canWrite ? null : t("reason.permission") }
        })
      )),
      h(SectionTitle, { text: "\u5FEB\u6377\u6A21\u677F" }),
      h(
        "div",
        { className: "v-inline", style: { marginBottom: "8px" } },
        h(Button, {
          label: "\u6BCF 10 \u5206\u949F \xB7 \u603B\u6307\u6325\u5DE1\u68C0\u5E76\u6D3E\u53D1",
          variant: "ghost",
          onClick: () => {
            void store.upsertRule(coreAutomationPreset("commander"));
          },
          state: { visible: true, enabled: canWrite, loading: state.pending.has("automation.upsert"), disabledReason: canWrite ? null : t("reason.permission") }
        }),
        h(Button, {
          label: "\u6BCF 10 \u5206\u949F \xB7 \u53C2\u8C0B\u4F18\u5316\u4EFB\u52A1\u6D41\u7A0B",
          variant: "ghost",
          onClick: () => {
            void store.upsertRule(coreAutomationPreset("staff"));
          },
          state: { visible: true, enabled: canWrite, loading: state.pending.has("automation.upsert"), disabledReason: canWrite ? null : t("reason.permission") }
        })
      ),
      h("p", { className: "v-muted" }, "\u6838\u5FC3\u5E2D\u4F4D\u89C4\u5219\u4E0D\u4F1A\u521B\u5EFA\u4E13\u5458 Task\uFF0C\u800C\u662F\u5524\u9192\u603B\u6307\u6325/\u53C2\u8C0B\u5904\u7406\uFF1B\u603B\u6307\u6325\u662F\u5426\u76F4\u63A5\u6279\u51C6\u6D3E\u53D1\u53D6\u51B3\u4E8E\u5F53\u524D\u201C\u6388\u6743\u5168\u90E8\u201D\u8BBE\u7F6E\u3002"),
      h(SectionTitle, { text: t("settings.automation.add") }),
      h(
        "div",
        { className: "v-inline" },
        h("select", {
          className: "v-select",
          value: eventType,
          "aria-label": t("settings.automation.eventType"),
          onChange: (event) => setEventType(event.target.value)
        }, ["node.created", "node.updated", "vuln.created", "command.finished", "interval.tick"].map((value) => h("option", { key: value, value }, AUTOMATION_EVENT_LABEL[value] ?? value))),
        h("select", {
          className: "v-select",
          value: canonicalSpecialistRole(role) ?? role,
          "aria-label": t("settings.automation.role"),
          onChange: (event) => setRole(event.target.value)
        }, [...CORE_AUTOMATION_ROLE_KEYS, ...SPECIALIST_ROLE_KEYS].map((value) => h(
          "option",
          { key: value, value },
          coreAutomationRole(value) ? `${roleLabel(value)}\uFF08\u5524\u9192\uFF09` : `${roleLabel(value)}\uFF08\u4EFB\u52A1\uFF09`
        ))),
        isCore ? null : h(TextInput, { value: risk, onChange: setRisk, ariaLabel: t("settings.automation.risk") })
      ),
      h(Field, { label: isCore ? "\u89C4\u5219\u540D\u79F0 / \u6307\u4EE4\u6807\u9898" : t("settings.automation.titleTemplate") }, h(TextInput, { value: title, onChange: setTitle, ariaLabel: isCore ? "\u89C4\u5219\u540D\u79F0 / \u6307\u4EE4\u6807\u9898" : t("settings.automation.titleTemplate") })),
      h(Field, { label: isCore ? "\u5524\u9192\u6307\u4EE4\uFF08\u652F\u6301 {{value}} \u7B49\u4E8B\u4EF6\u5360\u4F4D\uFF09" : t("settings.automation.goalTemplate") }, h(TextArea, { value: goal, onChange: setGoal, ariaLabel: isCore ? "\u5524\u9192\u6307\u4EE4" : t("settings.automation.goalTemplate"), rows: 4 })),
      isCore ? null : h(Field, { label: t("settings.automation.acceptanceTemplate") }, h(TextInput, { value: acceptance, onChange: setAcceptance, ariaLabel: t("settings.automation.acceptanceTemplate") })),
      h(
        "div",
        { className: "v-inline" },
        h(Field, { label: "\u51B7\u5374\uFF08\u79D2\uFF09" }, h(TextInput, { value: cooldown, onChange: setCooldown, ariaLabel: "\u51B7\u5374\u79D2" })),
        h(Field, { label: "\u95F4\u9694\uFF08\u79D2\uFF0Cinterval.tick \u7528\uFF09" }, h(TextInput, { value: interval, onChange: setInterval, ariaLabel: "\u95F4\u9694\u79D2" })),
        h(Field, { label: "\u9012\u5F52\u4E0A\u9650" }, h(TextInput, { value: depth, onChange: setDepth, ariaLabel: "\u9012\u5F52\u4E0A\u9650" })),
        h(Field, { label: "\u8FC7\u6EE4\u8D44\u4EA7\u7C7B\u578B" }, h("select", {
          className: "v-select",
          value: filterKind,
          ariaLabel: "\u8FC7\u6EE4\u7C7B\u578B",
          onChange: (event) => setFilterKind(event.target.value)
        }, h("option", { value: "" }, "\u5168\u90E8\u8D44\u4EA7\u7C7B\u578B"), ...Object.entries(ASSET_KIND_LABEL).map(([value, label]) => h("option", { key: value, value }, label)))),
        h(Field, { label: "\u6700\u4F4E\u4E25\u91CD\u5EA6" }, h("select", {
          className: "v-select",
          value: filterSeverity,
          ariaLabel: "\u6700\u4F4E\u4E25\u91CD\u5EA6",
          onChange: (event) => setFilterSeverity(event.target.value)
        }, h("option", { value: "" }, "\u4E0D\u9650\u5236"), ...Object.entries(SEVERITY_LABEL).map(([value, label]) => h("option", { key: value, value }, label))))
      ),
      isCore ? null : h(
        "div",
        { className: "v-inline" },
        h(Field, { label: "\u6A21\u578B\u6863\u4F4D" }, h(
          "select",
          { className: "v-select", value: modelTier, onChange: (event) => setModelTier(event.target.value) },
          h("option", { value: "" }, "\u8DDF\u968F\u89D2\u8272\u6863\u4F4D"),
          ...Object.entries(config.modelTiers).map(([key, tier]) => h("option", { key, value: key }, `${key} \xB7 ${tier.label}`))
        )),
        h(Field, { label: "\u6280\u80FD\uFF08\u9017\u53F7\uFF09" }, h(TextInput, { value: skills, onChange: setSkills, ariaLabel: "\u81EA\u52A8\u5316\u6280\u80FD" })),
        h(Field, { label: "MCP\uFF08\u9017\u53F7\uFF09" }, h(TextInput, { value: mcp, onChange: setMcp, ariaLabel: "\u81EA\u52A8\u5316 MCP" }))
      ),
      isCore ? null : h(Check2, { label: "\u9700\u8981\u4EBA\u7C7B/\u603B\u6307\u6325\u6279\u51C6\u540E\u624D\u6D3E\u53D1", checked: requiresApproval, onChange: setRequiresApproval }),
      h(Button, {
        label: t("settings.automation.add"),
        variant: "primary",
        onClick: () => {
          const riskLevel = Math.max(0, Math.min(5, Number.parseInt(risk, 10) || 0));
          void store.upsertRule({
            id: "",
            enabled: true,
            eventType,
            filters: { kind: filterKind, valuePattern: "", tag: "", status: "", minSeverity: filterSeverity },
            role,
            taskTemplate: { titleTemplate: title, goalTemplate: goal, acceptanceTemplate: isCore ? `\u7531${roleLabel(role)}\u6309\u6307\u4EE4\u81EA\u884C\u5904\u7406` : acceptance },
            modelTier,
            skills: skills.split(",").map((item) => item.trim()).filter(Boolean),
            mcp: mcp.split(",").map((item) => item.trim()).filter(Boolean),
            cooldownMs: Math.max(0, Number.parseInt(cooldown, 10) || 0) * 1e3,
            intervalMs: Math.max(1, Number.parseInt(interval, 10) || 60) * 1e3,
            dedupeKey: "",
            requiresApproval,
            maxAutomationDepth: Math.max(0, Math.min(10, Number.parseInt(depth, 10) || 0)),
            riskLevel
          });
        },
        state: { visible: true, enabled: valid && canWrite, loading: state.pending.has("automation.upsert"), disabledReason: !canWrite ? t("reason.permission") : !valid ? t("reason.noTaskForm") : null }
      })
    );
  }
  function BoardTab({ config, store, t }) {
    const [limit, setLimit] = useState(String(config.board.limit));
    return h(
      "div",
      null,
      h(
        Field,
        { label: "\u770B\u677F\u4E0A\u9650\uFF0850..1000\uFF1B\u8D85\u9650\u81EA\u52A8\u538B\u7F29\u6700\u65E9\u4E00\u534A Agent \u6761\u76EE\uFF09" },
        h(TextInput, { value: limit, onChange: setLimit, ariaLabel: "\u770B\u677F\u4E0A\u9650" })
      ),
      h(Button, {
        label: t("settings.save"),
        variant: "primary",
        onClick: () => {
          void store.saveConfig({ board: { limit: Number.parseInt(limit, 10) } });
        },
        state: { visible: true, enabled: true, loading: state_pendingPlaceholder(store, "config.set"), disabledReason: null }
      })
    );
  }

  // src/client/components/EntityDetailDrawer.tsx
  var KIND_LABEL2 = {
    asset: "\u8D44\u4EA7",
    edge: "\u63A2\u7D22 / \u5173\u7CFB",
    task: "\u4EFB\u52A1",
    finding: "\u6F0F\u6D1E",
    trace: "\u8F68\u8FF9",
    command: "\u6267\u884C\u547D\u4EE4",
    agent: "\u6210\u5458",
    board: "\u770B\u677F\u6761\u76EE"
  };
  var TRACE_WHY = {
    decision: "\u8FD9\u6761\u8BB0\u5F55\u4EE3\u8868\u7CFB\u7EDF\u505A\u51FA\u4E86\u4E00\u4E2A\u4F1A\u5F71\u54CD\u540E\u7EED\u6267\u884C\u7684\u51B3\u5B9A\u3002",
    execution: "\u8FD9\u6761\u8BB0\u5F55\u4EE3\u8868\u7CFB\u7EDF\u5B9E\u9645\u6267\u884C\u4E86\u64CD\u4F5C\u6216\u547D\u4EE4\uFF0C\u662F\u540E\u7EED\u7ED3\u8BBA\u7684\u8BC1\u636E\u6765\u6E90\u3002",
    discovery: "\u8FD9\u6761\u8BB0\u5F55\u4EE3\u8868\u53D1\u73B0\u4E86\u65B0\u7684\u8D44\u4EA7\u3001\u5173\u7CFB\u6216\u6F0F\u6D1E\uFF0C\u4F1A\u6539\u53D8\u63A2\u7D22\u56FE\u548C\u4EFB\u52A1\u89C4\u5212\u3002",
    qa: "\u8FD9\u6761\u8BB0\u5F55\u4EE3\u8868\u4E00\u6B21\u8D28\u91CF\u9A8C\u6536\u7ED3\u8BBA\uFF0C\u51B3\u5B9A\u8BC1\u636E\u662F\u5426\u8DB3\u591F\u53EF\u4FE1\u3002",
    exception: "\u8FD9\u6761\u8BB0\u5F55\u4EE3\u8868\u6267\u884C\u5931\u8D25\u3001\u963B\u585E\u6216\u5F02\u5E38\uFF0C\u9700\u8981\u68C0\u67E5\u5173\u8054\u4EFB\u52A1\u548C\u8BC1\u636E\u3002",
    system: "\u8FD9\u6761\u8BB0\u5F55\u7531\u7CFB\u7EDF\u81EA\u52A8\u5199\u5165\uFF0C\u7528\u4E8E\u4FDD\u6301\u72B6\u6001\u548C\u5BA1\u8BA1\u94FE\u5B8C\u6574\u3002"
  };
  var TRACE_NEXT = {
    decision: "\u786E\u8BA4\u8BE5\u51B3\u5B9A\u5BF9\u5E94\u7684\u4EFB\u52A1\u662F\u5426\u5DF2\u8FDB\u5165\u6B63\u786E\u72B6\u6001\u3002",
    execution: "\u67E5\u770B\u5173\u8054\u547D\u4EE4\u548C\u8F93\u51FA\uFF0C\u786E\u8BA4\u6267\u884C\u662F\u5426\u6210\u529F\u3002",
    discovery: "\u6253\u5F00\u5173\u8054\u8D44\u4EA7/\u6F0F\u6D1E\uFF0C\u51B3\u5B9A\u662F\u5426\u6D3E\u53D1\u4E0B\u4E00\u6B65\u4EFB\u52A1\u3002",
    qa: "\u67E5\u770B\u8BC1\u636E\u662F\u5426\u5B8C\u6574\uFF1B\u901A\u8FC7\u6216\u9A73\u56DE\u4F1A\u6539\u53D8\u4EFB\u52A1\u72B6\u6001\u3002",
    exception: "\u68C0\u67E5\u963B\u585E\u539F\u56E0\uFF0C\u5FC5\u8981\u65F6\u91CD\u5F00\u4EFB\u52A1\u6216\u8865\u5145\u6388\u6743\u8303\u56F4\u3002",
    system: "\u901A\u5E38\u65E0\u9700\u64CD\u4F5C\uFF1B\u82E5\u72B6\u6001\u5F02\u5E38\uFF0C\u68C0\u67E5\u524D\u540E\u8F68\u8FF9\u3002"
  };
  function EntityDetailDrawer({ state, store, t }) {
    const selected = state.selected;
    const [copied, setCopied] = useState(false);
    const closeRef = useRef(null);
    useEffect(() => {
      if (selected !== null) closeRef.current?.focus();
    }, [selected?.id, selected?.kind]);
    useEffect(() => {
      const onKey = (event) => {
        if (event.key === "Escape" && selected !== null) store.select(null);
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }, [selected, store]);
    if (selected === null) return null;
    const display = resolveEntity(state, selected.kind, selected.id);
    const title = display?.title ?? "\u8BE5\u5173\u8054\u5BF9\u8C61\u5DF2\u88AB\u5220\u9664";
    const copy = () => {
      void navigator.clipboard?.writeText(selected.id).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
      }).catch(() => void 0);
    };
    return h(
      "div",
      null,
      h("div", { className: "v-entity-drawer-backdrop", onClick: () => store.select(null) }),
      h(
        "aside",
        { className: "v-entity-drawer", role: "dialog", "aria-modal": "true", "aria-label": title },
        h(
          "header",
          { className: "v-entity-drawer-head" },
          h("span", { className: "v-entity-icon" }, display?.icon ?? "\u25C7"),
          h(
            "div",
            { className: "v-entity-heading" },
            h("span", { className: "v-entity-kind" }, KIND_LABEL2[selected.kind]),
            h("strong", { className: "v-entity-title", title }, title)
          ),
          h("button", { ref: closeRef, type: "button", className: "v-entity-close", title: "\u5173\u95ED", "aria-label": "\u5173\u95ED", onClick: () => store.select(null) }, "\u2715")
        ),
        display === null ? h("div", { className: "v-entity-body" }, h("p", { className: "v-detail-summary" }, "\u8BE5\u5173\u8054\u5BF9\u8C61\u5DF2\u88AB\u5220\u9664\u3002")) : h(EntityBody, { state, store, display }),
        display === null ? null : h(
          "footer",
          { className: "v-entity-actions" },
          h(Button, { label: "\u5173\u95ED", variant: "ghost", onClick: () => store.select(null) }),
          h(Button, {
            label: copied ? "\u5DF2\u590D\u5236" : "\u590D\u5236\u5185\u90E8 ID",
            title: "\u5185\u90E8 ID \u53EA\u7528\u4E8E\u6392\u67E5\u548C\u5BA1\u8BA1\uFF0C\u4E0D\u5E94\u5F53\u4F5C\u4E1A\u52A1\u6807\u9898",
            onClick: copy
          })
        )
      )
    );
  }
  function EntityBody({ state, store, display }) {
    return h(
      "div",
      { className: "v-entity-body" },
      h("p", { className: "v-detail-summary" }, display.subtitle || "\u6682\u65E0\u8865\u5145\u8BF4\u660E"),
      h(
        "div",
        { className: "v-entity-status" },
        h("span", { className: "v-badge", "data-tone": display.statusTone }, display.statusLabel),
        h("span", { className: "v-entity-type" }, display.typeLabel),
        h("span", { className: "v-card-meta" }, display.facts.find((fact) => fact.label === "\u65F6\u95F4")?.value ?? "")
      ),
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u5173\u952E\u4FE1\u606F"),
        h(
          "dl",
          { className: "v-detail-kv" },
          display.facts.map((fact) => h(
            "div",
            { key: fact.label, style: { display: "contents" } },
            h("dt", null, fact.label),
            h("dd", null, fact.value)
          ))
        )
      ),
      display.kind === "task" ? h(TaskDetail, { state, store, id: display.id }) : null,
      display.kind === "asset" ? h(AssetDetail2, { state, store, id: display.id }) : null,
      display.kind === "finding" ? h(FindingDetail, { state, store, id: display.id }) : null,
      display.kind === "trace" ? h(TraceDetail, { state, store, id: display.id }) : null,
      display.kind === "command" ? h(CommandDetail, { state, store, id: display.id }) : null,
      display.kind === "agent" ? h(AgentDetail, { state, store, id: display.id }) : null,
      display.kind === "board" ? h(BoardDetail, { state, store, id: display.id }) : null,
      display.kind === "edge" ? h(EdgeDetail2, { state, store, id: display.id }) : null,
      h(
        "details",
        { className: "v-technical" },
        h("summary", null, "\u6280\u672F\u8BE6\u60C5"),
        h("code", null, `\u5185\u90E8 ID\uFF1A${display.id}`),
        h("div", { style: { marginTop: "6px" } }, h("code", null, `\u5BF9\u8C61\u7C7B\u578B\uFF1A${display.kind}`))
      )
    );
  }
  function Ref({ state, store, kind, id, fallback }) {
    const target = resolveEntity(state, kind, id);
    if (target === null) return h("span", { className: "v-entity-ref", "data-deleted": "true" }, fallback ?? "\u8BE5\u5173\u8054\u5BF9\u8C61\u5DF2\u88AB\u5220\u9664");
    return h("button", {
      type: "button",
      className: "v-entity-ref",
      title: target.title,
      onClick: () => store.select({ kind, id })
    }, `${KIND_LABEL2[kind]}\uFF1A${target.title}`);
  }
  function EnvironmentResultCard({ state, store, task }) {
    const manifest = state.environment;
    if (manifest === null) return null;
    const isEnvironmentTask = task.createdBy === "environment" || task.agent.systemRole === "environment" || manifest.taskId === task.id;
    if (!isEnvironmentTask) return null;
    const available = manifest.capabilities.filter((capability) => capability.status !== "unavailable").length;
    const gaps = manifest.gaps.length === 0 ? "\u65E0" : manifest.gaps.map((gap) => gap.capability).join("\u3001");
    const sandbox = manifest.sandbox === null ? "\u65E0" : `${manifest.sandbox.engine} ${manifest.sandbox.image} (${manifest.sandbox.status})`;
    const boardEntry = [...state.board].reverse().find((entry) => entry.summary.includes("\u5168\u5C40\u73AF\u5883\u58F0\u660E"));
    return h(
      "section",
      { className: "v-detail-section v-environment-result" },
      h("h4", null, "\u73AF\u5883\u521D\u59CB\u5316\u7ED3\u679C"),
      h(
        "dl",
        { className: "v-detail-kv" },
        h("dt", null, "\u6267\u884C\u540E\u7AEF"),
        h("dd", null, manifest.backend),
        h("dt", null, "\u6C99\u7BB1"),
        h("dd", null, sandbox),
        h("dt", null, "\u80FD\u529B"),
        h("dd", null, `${available}/${manifest.capabilities.length}`),
        h("dt", null, "\u7F3A\u53E3"),
        h("dd", null, gaps),
        h("dt", null, "\u8BB0\u5FC6 ID"),
        h("dd", null, manifest.memoryId ?? "\u65E0"),
        h("dt", null, "\u6E05\u5355\u7248\u672C"),
        h("dd", null, `v${manifest.version}`)
      ),
      h(
        "div",
        { className: "v-entity-refs" },
        h(Button, { label: "\u73AF\u5883\u4E0E\u80FD\u529B", onClick: () => {
          store.openSettings("environment");
        } }),
        h(Button, { label: "\u8BB0\u5FC6", onClick: () => {
          store.openSettings("memory");
        } }),
        boardEntry === void 0 ? h(Button, { label: "\u770B\u677F", onClick: () => {
          store.openSettings("board");
        } }) : h(Button, { label: "\u67E5\u770B\u73AF\u5883\u770B\u677F", onClick: () => {
          store.select({ kind: "board", id: boardEntry.id });
        } })
      )
    );
  }
  function TaskDetail({ state, store, id }) {
    const task = state.tasks.get(id);
    if (task === void 0) return null;
    const owner = task.owner === null ? void 0 : state.agents.get(task.owner);
    return h(
      "div",
      null,
      h("section", { className: "v-detail-section" }, h("h4", null, "\u76EE\u6807"), h("p", { className: "v-detail-para" }, task.goal || "\u6682\u65E0\u76EE\u6807")),
      h("section", { className: "v-detail-section" }, h("h4", null, "\u9A8C\u6536\u6807\u51C6"), h("p", { className: "v-detail-para" }, task.acceptance || "\u6682\u65E0\u9A8C\u6536\u6807\u51C6")),
      task.blockedReason === null ? null : h("section", { className: "v-detail-section" }, h("h4", null, "\u963B\u585E\u539F\u56E0"), h("p", { className: "v-danger-text" }, task.blockedReason)),
      task.lastSubmissionOutcome === "unobtainable" ? h("section", { className: "v-detail-section" }, h("h4", null, "\u63D0\u4EA4\u7ED3\u8BBA"), h("p", { className: "v-detail-para" }, "\u4E13\u5458\u5DF2\u63D0\u4EA4\u76EE\u6807\u4E0D\u53EF\u8FBE/\u5B9E\u5728\u65E0\u6CD5\u5B8C\u6210\u7684\u7ED3\u8BBA\uFF0C\u7B49\u5F85 QA \u5224\u65AD\u662F\u5426\u6309\u901A\u8FC7\u5904\u7406\u3002")) : null,
      task.lastSubmissionSummary === void 0 || task.lastSubmissionSummary.trim().length === 0 ? null : h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u63D0\u4EA4\u6458\u8981"),
        h("p", { className: "v-detail-para", style: { whiteSpace: "pre-wrap", overflowWrap: "anywhere" } }, task.lastSubmissionSummary)
      ),
      task.lastAcceptanceOutcome === "unobtainable" ? h("section", { className: "v-detail-section" }, h("h4", null, "QA \u9A8C\u6536\u7ED3\u8BBA"), h("p", { className: "v-detail-para" }, "\u76EE\u6807\u4E0D\u53EF\u8FBE/\u65E0\u6CD5\u5B8C\u6210\uFF0CQA \u5DF2\u6309\u901A\u8FC7\u5904\u7406\uFF0C\u4E0B\u6E38\u4E32\u884C\u4EFB\u52A1\u53EF\u4EE5\u7EE7\u7EED\u3002")) : null,
      task.lastAcceptanceNote === void 0 || task.lastAcceptanceNote === null || task.lastAcceptanceNote.trim().length === 0 ? null : h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "QA \u9A8C\u6536\u8BF4\u660E"),
        h("p", { className: "v-detail-para", style: { whiteSpace: "pre-wrap", overflowWrap: "anywhere" } }, task.lastAcceptanceNote)
      ),
      h(EnvironmentResultCard, { state, store, task }),
      h("section", { className: "v-detail-section" }, h("h4", null, "\u6267\u884C\u8005"), h(
        "p",
        null,
        owner === void 0 ? "\u5C1A\u672A\u5206\u914D" : h(Ref, { state, store, kind: "agent", id: owner.id })
      )),
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u8BC1\u636E"),
        task.evidence.commandIds.length + task.evidence.nodeIds.length + task.evidence.vulnIds.length === 0 ? h("p", { className: "v-muted" }, "\u8FD8\u6CA1\u6709\u63D0\u4EA4\u8BC1\u636E") : h(
          "div",
          { className: "v-entity-refs" },
          task.evidence.commandIds.map((commandId) => h(Ref, { key: commandId, state, store, kind: "command", id: commandId })),
          task.evidence.nodeIds.map((nodeId) => h(Ref, { key: nodeId, state, store, kind: "asset", id: nodeId })),
          task.evidence.vulnIds.map((vulnId) => h(Ref, { key: vulnId, state, store, kind: "finding", id: vulnId }))
        )
      ),
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u65F6\u95F4"),
        h(
          "dl",
          { className: "v-detail-kv" },
          h("dt", null, "\u521B\u5EFA"),
          h("dd", null, fullTime(task.createdAt)),
          h("dt", null, "\u66F4\u65B0"),
          h("dd", null, fullTime(task.updatedAt)),
          h("dt", null, "\u5F00\u59CB"),
          h("dd", null, task.startedAt === null || task.startedAt === void 0 ? "\u5C1A\u672A\u5F00\u59CB" : fullTime(task.startedAt)),
          h("dt", null, "\u6267\u884C\u65F6\u9650"),
          h("dd", null, `${task.budget.maxMinutes} \u5206\u949F`)
        )
      ),
      h(
        "div",
        { className: "v-entity-refs" },
        task.status === "proposed" && state.capabilities.includes("task.approve") ? h(Button, { label: "\u6279\u51C6\u4EFB\u52A1", variant: "primary", onClick: () => {
          void store.approveTask(task.id);
        } }) : null,
        task.status === "ready" && state.capabilities.includes("task.assign") ? h(Button, { label: "\u6D3E\u53D1\u4EFB\u52A1", variant: "primary", onClick: () => {
          void store.dispatchTask(task.id);
        } }) : null,
        (task.status === "blocked" || task.status === "failed") && state.capabilities.includes("task.reopen") ? h(Button, { label: "\u91CD\u5F00\u4EFB\u52A1", variant: "primary", onClick: () => {
          void store.reopenTask(task.id, "human_reopen");
        } }) : null
      )
    );
  }
  function AssetDetail2({ state, store, id }) {
    const asset = state.assets.get(id);
    if (asset === void 0) return null;
    const relations = [...state.edges.values()].filter((edge) => edge.from === id || edge.to === id);
    const findings = [...state.findings.values()].filter((finding) => finding.assetId === id);
    return h(
      "div",
      null,
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u5173\u8054\u5173\u7CFB"),
        relations.length === 0 ? h("p", { className: "v-muted" }, "\u6CA1\u6709\u5173\u8054\u5173\u7CFB") : h(
          "div",
          { className: "v-entity-refs" },
          relations.map((relation) => h(Ref, { key: relation.id, state, store, kind: "edge", id: relation.id }))
        )
      ),
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u5173\u8054\u6F0F\u6D1E"),
        findings.length === 0 ? h("p", { className: "v-muted" }, "\u6682\u65E0\u5173\u8054\u6F0F\u6D1E") : h(
          "div",
          { className: "v-entity-refs" },
          findings.map((finding) => h(Ref, { key: finding.id, state, store, kind: "finding", id: finding.id }))
        )
      ),
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u6267\u884C\u4F9D\u636E"),
        asset.commandIds.length === 0 ? h("p", { className: "v-muted" }, "\u6CA1\u6709\u5173\u8054\u6267\u884C\u8BB0\u5F55") : h(
          "div",
          { className: "v-entity-refs" },
          asset.commandIds.map((commandId) => h(Ref, { key: commandId, state, store, kind: "command", id: commandId }))
        )
      )
    );
  }
  function FindingDetail({ state, store, id }) {
    const finding = state.findings.get(id);
    const [status, setStatus] = useState("fixed");
    if (finding === void 0) return null;
    const canStatus = state.capabilities.includes("finding.status");
    const asset = finding.assetId.length > 0 ? state.assets.get(finding.assetId) : void 0;
    return h(
      "div",
      null,
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u5F71\u54CD\u9762"),
        h(
          "dl",
          { className: "v-detail-kv" },
          h("dt", null, "\u5F71\u54CD\u8D44\u4EA7"),
          h("dd", null, asset === void 0 ? "\u672A\u7ED1\u5B9A\u8D44\u4EA7" : h(Ref, { state, store, kind: "asset", id: asset.id })),
          finding.endpoint.length === 0 ? null : h("dt", null, "\u7AEF\u70B9"),
          finding.endpoint.length === 0 ? null : h("dd", null, finding.endpoint),
          finding.param.length === 0 ? null : h("dt", null, "\u53C2\u6570"),
          finding.param.length === 0 ? null : h("dd", null, finding.param),
          finding.cve.length === 0 ? null : h("dt", null, "CVE"),
          finding.cve.length === 0 ? null : h("dd", null, finding.cve)
        )
      ),
      h("section", { className: "v-detail-section" }, h("h4", null, "\u95EE\u9898\u8BF4\u660E"), h("p", { className: "v-detail-para" }, finding.description || "\u6682\u65E0\u8865\u5145\u8BF4\u660E")),
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u5904\u7F6E\u72B6\u6001"),
        h(
          "div",
          { className: "v-inline" },
          h("span", { className: "v-badge" }, finding.status),
          h(
            "select",
            { className: "v-select", value: status, disabled: !canStatus, onChange: (event) => setStatus(event.target.value) },
            h("option", { value: "fixed" }, "\u5DF2\u4FEE\u590D"),
            h("option", { value: "false-positive" }, "\u8BEF\u62A5"),
            h("option", { value: "open" }, "\u91CD\u65B0\u6253\u5F00")
          ),
          h(Button, { label: "\u66F4\u65B0\u72B6\u6001", variant: "primary", disabled: !canStatus || status === finding.status, disabledReason: canStatus ? "\u72B6\u6001\u672A\u53D8\u5316" : "\u5F53\u524D\u89D2\u8272\u65E0 finding.status \u6743\u9650", onClick: () => {
            if (status !== "fixed" && !window.confirm(`\u786E\u8BA4\u628A\u6F0F\u6D1E\u72B6\u6001\u6539\u4E3A\u300C${status}\u300D\uFF1F`)) return;
            void store.updateFindingStatus(finding.id, status, "\u9A7E\u9A76\u8231\u624B\u52A8\u5904\u7F6E");
          } })
        )
      ),
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u590D\u73B0\u8BC1\u636E"),
        h("p", { className: "v-detail-para" }, finding.evidence || "\u5C1A\u672A\u586B\u5199\u8BC1\u636E\u8BF4\u660E"),
        finding.payload.length === 0 ? null : h("pre", { className: "v-code-block" }, finding.payload),
        h(
          "div",
          { className: "v-entity-refs" },
          finding.commandIds.length === 0 ? h("span", { className: "v-danger-text" }, "\u8FD8\u6CA1\u6709\u5173\u8054\u6267\u884C\u8BB0\u5F55\uFF0C\u65E0\u6CD5\u590D\u6838\u3002") : null,
          finding.commandIds.map((commandId) => h(Ref, { key: commandId, state, store, kind: "command", id: commandId }))
        )
      ),
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u65F6\u95F4"),
        h(
          "dl",
          { className: "v-detail-kv" },
          h("dt", null, "\u521B\u5EFA"),
          h("dd", null, fullTime(finding.createdAt)),
          h("dt", null, "\u66F4\u65B0"),
          h("dd", null, fullTime(finding.updatedAt))
        )
      )
    );
  }
  function TraceDetail({ state, store, id }) {
    const trace = state.traces.find((candidate) => candidate.id === id);
    if (trace === void 0) return null;
    const refs = trace.refs;
    return h(
      "div",
      null,
      h("section", { className: "v-detail-section" }, h("h4", null, "\u53D1\u751F\u4E86\u4EC0\u4E48"), h("p", { className: "v-detail-para" }, trace.detail || "\u6682\u65E0\u8865\u5145\u8BF4\u660E")),
      h("section", { className: "v-detail-section" }, h("h4", null, "\u4E3A\u4EC0\u4E48\u91CD\u8981"), h("p", { className: "v-detail-para" }, TRACE_WHY[trace.kind] ?? "")),
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u5173\u8054\u5BF9\u8C61"),
        h(
          "div",
          { className: "v-entity-refs" },
          trace.taskId === void 0 ? null : h(Ref, { state, store, kind: "task", id: trace.taskId }),
          trace.commandId === void 0 ? null : h(Ref, { state, store, kind: "command", id: trace.commandId }),
          (refs.nodeIds ?? []).map((nodeId) => h(Ref, { key: nodeId, state, store, kind: "asset", id: nodeId })),
          (refs.vulnIds ?? []).map((vulnId) => h(Ref, { key: vulnId, state, store, kind: "finding", id: vulnId })),
          (refs.taskIds ?? []).map((taskId) => h(Ref, { key: taskId, state, store, kind: "task", id: taskId }))
        )
      ),
      h("section", { className: "v-detail-section" }, h("h4", null, "\u4E0B\u4E00\u6B65\u5EFA\u8BAE"), h("p", { className: "v-detail-para" }, TRACE_NEXT[trace.kind] ?? "")),
      h("section", { className: "v-detail-section" }, h("h4", null, "\u65F6\u95F4"), h("p", null, fullTime(trace.ts)))
    );
  }
  function CommandDetail({ state, store, id }) {
    const command = state.commands?.get(id);
    const [output, setOutput] = useState(null);
    const [loading, setLoading] = useState(false);
    if (command === void 0) return h("p", { className: "v-muted" }, "\u6267\u884C\u8BB0\u5F55\u5C1A\u672A\u540C\u6B65\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002");
    return h(
      "div",
      null,
      h("section", { className: "v-detail-section" }, h("h4", null, "\u547D\u4EE4"), h("pre", { className: "v-code-block" }, command.command)),
      h("section", { className: "v-detail-section" }, h("h4", null, "\u7528\u9014"), h("p", { className: "v-detail-para" }, command.purpose || "\u672A\u586B\u5199\u7528\u9014")),
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u6267\u884C\u7ED3\u679C"),
        h(
          "dl",
          { className: "v-detail-kv" },
          h("dt", null, "\u72B6\u6001"),
          h("dd", null, command.status === "running" ? "\u6267\u884C\u4E2D\u2026" : command.timedOut ? "\u6267\u884C\u8D85\u65F6" : "\u5DF2\u7ED3\u675F"),
          h("dt", null, "\u9000\u51FA\u7801"),
          h("dd", null, command.exitCode === null ? "\u672A\u77E5" : String(command.exitCode)),
          h("dt", null, "\u8017\u65F6"),
          h("dd", null, `${(command.durationMs / 1e3).toFixed(1)} \u79D2`),
          h("dt", null, "\u5F00\u59CB"),
          h("dd", null, fullTime(command.startedAt)),
          h("dt", null, "\u7ED3\u675F"),
          h("dd", null, command.finishedAt === null ? "\u4ECD\u5728\u8FD0\u884C" : fullTime(command.finishedAt))
        )
      ),
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u8F93\u51FA"),
        h(Button, { label: loading ? "\u8BFB\u53D6\u4E2D\u2026" : output === null ? "\u67E5\u770B\u8F93\u51FA\uFF08\u8131\u654F\uFF09" : "\u5237\u65B0\u8F93\u51FA", loading, disabled: command.status === "running", disabledReason: "\u547D\u4EE4\u4ECD\u5728\u8FD0\u884C", onClick: () => {
          setLoading(true);
          void store.readCommandOutput(command.id).then((result) => {
            if (result !== null) setOutput({ text: result.text, truncated: result.truncated });
          }).finally(() => setLoading(false));
        } }),
        output === null ? h("p", { className: "v-muted" }, "\u8F93\u51FA\u6309\u9700\u8BFB\u53D6\uFF0C\u907F\u514D\u5927\u6587\u4EF6\u8FDB\u5165\u6D4F\u89C8\u5668\u3002") : h("pre", { className: "v-code-block", style: { maxHeight: "300px", overflow: "auto" } }, `${output.truncated ? "\uFF08\u5DF2\u622A\u65AD\uFF0C\u4EC5\u663E\u793A\u672B\u5C3E 20KB\uFF09\n" : ""}${output.text || "\uFF08\u65E0\u8F93\u51FA\uFF09"}`)
      )
    );
  }
  function AgentDetail({ state, store, id }) {
    const agent = state.agents.get(id);
    if (agent === void 0) return null;
    const current = agent.currentTaskId === null ? void 0 : state.tasks.get(agent.currentTaskId);
    const last = agent.lastTaskId === null ? void 0 : state.tasks.get(agent.lastTaskId);
    return h(
      "div",
      null,
      h("section", { className: "v-detail-section" }, h("h4", null, "\u804C\u8D23"), h("p", { className: "v-detail-para" }, `${agentRoleDisplayLabel(state, agent)} \xB7 ${agent.skills.length > 0 ? agent.skills.join("\u3001") : "\u672A\u914D\u7F6E\u6280\u80FD"}`)),
      h("section", { className: "v-detail-section" }, h("h4", null, "\u5F53\u524D\u4EFB\u52A1"), h("p", null, current?.title ?? "\u5F53\u524D\u6CA1\u6709\u4EFB\u52A1")),
      last === void 0 ? null : h("section", { className: "v-detail-section" }, h("h4", null, "\u4E0A\u4E00\u4EFB\u52A1"), h("p", null, last.title)),
      h("section", { className: "v-detail-section" }, h("h4", null, "\u6A21\u578B\u6863\u4F4D"), h("p", null, agent.modelTier || "\u8DDF\u968F\u89D2\u8272\u6863\u4F4D")),
      state.capabilities.includes("agent.stop") && !agent.core ? h(Button, { label: "\u505C\u6B62\u8BE5\u6210\u5458", variant: "danger", title: "\u505C\u6B62\u540E\u4E0D\u4F1A\u63A5\u53D7\u65B0\u4EFB\u52A1\uFF1B\u8BB0\u5F55\u4ECD\u4FDD\u7559", onClick: () => {
        void store.stopAgent(agent.id, "human_stop");
      } }) : null
    );
  }
  function BoardDetail({ state, store, id }) {
    const entry = state.board.find((candidate) => candidate.id === id);
    if (entry === void 0) return null;
    return h(
      "div",
      null,
      h("section", { className: "v-detail-section" }, h("h4", null, "\u6B63\u6587"), h("p", { className: "v-detail-para" }, entry.detail || "\u6682\u65E0\u6B63\u6587")),
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u4F5C\u8005\u4E0E\u65F6\u95F4"),
        h(
          "dl",
          { className: "v-detail-kv" },
          h("dt", null, "\u4F5C\u8005"),
          h("dd", null, `${entry.author.name}\uFF08${entry.author.kind === "human" ? "\u4EBA\u7C7B" : "\u534F\u4F5C\u6210\u5458"}\uFF09`),
          h("dt", null, "\u65F6\u95F4"),
          h("dd", null, fullTime(entry.createdAt))
        )
      ),
      entry.author.kind === "human" ? h("p", { className: "v-muted" }, "\u8FD9\u662F\u4EBA\u7C7B\u53D1\u8A00\uFF0C\u7CFB\u7EDF\u4E0D\u4F1A\u538B\u7F29\u6216\u4FEE\u6539\u3002") : null,
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u5173\u8054\u5BF9\u8C61"),
        h(
          "div",
          { className: "v-entity-refs" },
          entry.refs.taskIds.map((taskId) => h(Ref, { key: taskId, state, store, kind: "task", id: taskId })),
          entry.refs.nodeIds.map((nodeId) => h(Ref, { key: nodeId, state, store, kind: "asset", id: nodeId })),
          entry.refs.vulnIds.map((vulnId) => h(Ref, { key: vulnId, state, store, kind: "finding", id: vulnId })),
          entry.refs.commandIds.map((commandId) => h(Ref, { key: commandId, state, store, kind: "command", id: commandId }))
        )
      )
    );
  }
  function EdgeDetail2({ state, store, id }) {
    const edge = state.exploration?.edges.find((candidate) => candidate.id === id);
    if (edge === void 0) {
      const relation = state.edges.get(id);
      if (relation === void 0) return null;
      return h(
        "div",
        null,
        h(
          "section",
          { className: "v-detail-section" },
          h("h4", null, "\u5173\u8054\u5BF9\u8C61"),
          h(
            "div",
            { className: "v-entity-refs" },
            h(Ref, { state, store, kind: "asset", id: relation.from }),
            h(Ref, { state, store, kind: "asset", id: relation.to })
          )
        ),
        h(
          "section",
          { className: "v-detail-section" },
          h("h4", null, "\u8BC1\u636E"),
          h("p", { className: "v-detail-para" }, relation.note || "\u6CA1\u6709\u5907\u6CE8"),
          relation.commandId.length === 0 ? h("p", { className: "v-muted" }, "\u6CA1\u6709\u5173\u8054\u6267\u884C\u8BB0\u5F55") : h(Ref, { state, store, kind: "command", id: relation.commandId })
        )
      );
    }
    const task = [...state.tasks.values()].find((candidate) => candidate.explorationEdgeId === edge.id);
    const from = state.exploration?.nodes.find((node) => node.id === edge.from);
    const to = state.exploration?.nodes.find((node) => node.id === edge.to);
    const action = edge.label || edge.action;
    return h(
      "div",
      null,
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u63A8\u8350\u8BF4\u660E"),
        h("p", { className: "v-detail-para" }, `\u8BE5\u52A8\u4F5C\u5728\u5F53\u524D\u63A2\u7D22\u961F\u5217\u4E2D\u6548\u7528 ${edge.utility.toFixed(2)}\uFF0C\u98CE\u9669 ${edge.risk}/5\uFF0C\u7F6E\u4FE1\u5EA6 ${Math.round(edge.confidence * 100)}%\u3002`)
      ),
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u8BC4\u5206\u4F9D\u636E"),
        h(
          "dl",
          { className: "v-detail-kv" },
          h("dt", null, "\u8D77\u70B9"),
          h("dd", null, from?.label ?? edge.from),
          h("dt", null, "\u7EC8\u70B9"),
          h("dd", null, to?.label ?? "\u5F85\u53D1\u73B0\u76EE\u6807"),
          h("dt", null, "\u6210\u672C/\u98CE\u9669"),
          h("dd", null, `${edge.cost}/5 \xB7 ${edge.risk}/5`),
          h("dt", null, "\u4FE1\u606F\u6536\u76CA"),
          h("dd", null, `${edge.infoGain}/5`),
          h("dt", null, "\u7F6E\u4FE1\u5EA6"),
          h("dd", null, `${Math.round(edge.confidence * 100)}%`)
        )
      ),
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u5173\u8054\u4EFB\u52A1"),
        task === void 0 ? h("p", { className: "v-muted" }, "\u5C1A\u672A\u6D3E\u53D1\u4EFB\u52A1\u3002") : h(Ref, { state, store, kind: "task", id: task.id })
      ),
      h(
        "section",
        { className: "v-detail-section" },
        h("h4", null, "\u6267\u884C\u8BC1\u636E"),
        edge.commandIds.length === 0 ? h("p", { className: "v-muted" }, "\u8FD8\u6CA1\u6709\u6267\u884C\u8BB0\u5F55\u3002") : h(
          "div",
          { className: "v-entity-refs" },
          edge.commandIds.map((commandId) => h(Ref, { key: commandId, state, store, kind: "command", id: commandId }))
        )
      ),
      h("p", { className: "v-muted" }, `\u52A8\u4F5C\uFF1A${action}`)
    );
  }

  // src/client/audit-markdown.ts
  function inline(text, key) {
    const nodes = [];
    const regex = /(`[^`]+`|\*\*[^*]+\*\*)/g;
    let last = 0;
    let match;
    let index = 0;
    while ((match = regex.exec(text)) !== null) {
      if (match.index > last) nodes.push(text.slice(last, match.index));
      const token = match[0];
      if (token.startsWith("`")) nodes.push(h("code", { key: `${key}:c${index}` }, token.slice(1, -1)));
      else nodes.push(h("strong", { key: `${key}:b${index}` }, token.slice(2, -2)));
      last = match.index + token.length;
      index += 1;
    }
    if (last < text.length) nodes.push(text.slice(last));
    return nodes;
  }
  function renderAuditMarkdown(input) {
    const lines = input.replace(/\r\n/g, "\n").split("\n");
    const nodes = [];
    let code = null;
    let list = null;
    const flushList = () => {
      if (list === null) return;
      nodes.push(h("ul", { key: `ul${nodes.length}` }, list.map((item, index) => h("li", { key: index }, inline(item, `li${nodes.length}:${index}`)))));
      list = null;
    };
    for (const line of lines) {
      if (line.startsWith("```")) {
        if (code === null) {
          flushList();
          code = [];
        } else {
          nodes.push(h("pre", { key: `pre${nodes.length}`, className: "v-audit-md-code" }, h("code", null, (code ?? []).join("\n"))));
          code = null;
        }
        continue;
      }
      if (code !== null) {
        code.push(line);
        continue;
      }
      const heading = /^(#{1,3})\s+(.*)$/.exec(line);
      if (heading !== null) {
        flushList();
        const level = heading[1]?.length ?? 1;
        nodes.push(h(`h${level}`, { key: `h${nodes.length}`, className: `v-audit-md-h${level}` }, inline(heading[2] ?? "", `h${nodes.length}`)));
        continue;
      }
      const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
      if (bullet !== null) {
        if (list === null) list = [];
        list.push(bullet[1] ?? "");
        continue;
      }
      const ordered = /^\s*\d+\.\s+(.*)$/.exec(line);
      if (ordered !== null) {
        flushList();
        nodes.push(h("ol", { key: `ol${nodes.length}` }, h("li", null, inline(ordered[1] ?? "", `oli${nodes.length}`))));
        continue;
      }
      flushList();
      if (line.trim().length === 0) {
        nodes.push(h("div", { key: `br${nodes.length}`, className: "v-audit-md-gap" }));
        continue;
      }
      nodes.push(h("p", { key: `p${nodes.length}`, className: "v-audit-md-p" }, inline(line, `p${nodes.length}`)));
    }
    flushList();
    if (code !== null) nodes.push(h("pre", { key: `pre${nodes.length}`, className: "v-audit-md-code" }, h("code", null, (code ?? []).join("\n"))));
    return nodes;
  }

  // src/client/audit-timeline.ts
  function extractCommandFromToolResult(entry) {
    let candidate = entry.resultJson;
    if (candidate === void 0) {
      try {
        candidate = JSON.parse(entry.resultText ?? "");
      } catch {
        candidate = void 0;
      }
    }
    if (typeof candidate !== "object" || candidate === null) return null;
    const obj = candidate;
    return {
      ...typeof obj.commandId === "string" ? { commandId: obj.commandId } : {},
      ...typeof obj.exitCode === "number" ? { exitCode: obj.exitCode } : {},
      ...obj.exitCode === null ? { exitCode: null } : {},
      ...typeof obj.outputPath === "string" ? { outputPath: obj.outputPath } : {},
      ...typeof obj.durationMs === "number" ? { durationMs: obj.durationMs } : {},
      ...typeof obj.stdoutTail === "string" ? { text: obj.stdoutTail } : {}
    };
  }
  function formatTime2(ts) {
    return new Date(ts).toLocaleTimeString("zh-CN", { hour12: false });
  }
  function lifecycleOutcome(item) {
    switch (item.kind) {
      case "task-submitted":
        return { status: "info", title: "Task \u5DF2\u63D0\u4EA4" };
      case "task-accepted":
        return { status: "passed", title: "QA \u901A\u8FC7" };
      case "task-rejected":
        return { status: "failed", title: "QA \u9A73\u56DE" };
      case "task-blocked":
        return { status: "blocked", title: "Task \u963B\u585E" };
      case "task-reopened":
        return { status: "info", title: "Task \u91CD\u5F00" };
      case "task-canceled":
        return { status: "blocked", title: "Task \u53D6\u6D88" };
      case "task-failed":
        return { status: "failed", title: "Task \u5931\u8D25" };
      case "agent-offboarded":
        return { status: "blocked", title: "\u4E13\u5458\u5DF2\u79BB\u5C97" };
      case "run-failed":
        return { status: "failed", title: "\u8FD0\u884C\u5931\u8D25" };
      case "run-timeout":
        return { status: "failed", title: "\u8FD0\u884C\u8D85\u65F6" };
      case "task-qa-attempted":
        return item.detail.length > 0 ? { status: "blocked", title: "QA \u590D\u6838\u672A\u5B8C\u6210" } : null;
      default:
        return null;
    }
  }
  function buildAuditItems(dossier, transcripts) {
    const sortable = [];
    let order = 0;
    const add = (item, sortOrder = 0) => {
      sortable.push({ item, order: sortOrder, index: order++ });
    };
    add({ id: "create", kind: "create", ts: dossier.agent.createdAt, dossier }, -100);
    const runs = [...dossier.runs].sort((a, b) => a.startedAt - b.startedAt);
    const coveredCommands = /* @__PURE__ */ new Set();
    runs.forEach((run, index) => {
      add({ id: `run:${run.runId}`, kind: "divider", ts: run.startedAt, label: `\u7B2C ${index + 1} \u6B21\u8FD0\u884C \xB7 ${run.runId} \xB7 ${formatTime2(run.startedAt)}` }, 0);
      const transcript = transcripts[run.runId];
      const entries = transcript?.entries ?? [];
      const firstSystem = entries.find((entry) => entry.kind === "system-message");
      const userMessages = entries.filter((entry) => entry.kind === "user-message");
      const runtimeContext = userMessages.filter((entry) => entry.source === "runtime-context").map((entry) => entry.text ?? "").join("\n\n");
      const actualUser = userMessages.find((entry) => entry.source !== "runtime-context");
      const metadata = entries.find((entry) => entry.kind === "metadata");
      const launch = transcript?.launch ?? null;
      const modelLine = metadata?.model === void 0 ? launch?.modelRoute === null || launch?.modelRoute === void 0 ? dossier.agent.modelTier : `${launch.modelRoute.provider}/${launch.modelRoute.model} ${launch.modelRoute.reasoningEffort ?? ""}`.trim() : `${metadata.model.provider ?? ""}/${metadata.model.model ?? ""} ${metadata.model.reasoningEffort ?? ""}`.trim();
      const prompt = {
        injectedSystemPrompt: launch?.prompt.injectedSystemPrompt ?? "",
        actualSystemPrompt: firstSystem?.text ?? "",
        actualUserPrompt: actualUser?.text ?? "",
        runtimeContext,
        agentPrompt: dossier.agent.prompt,
        modelLine,
        toolNames: metadata?.toolNames ?? [],
        launch
      };
      add({ id: `prompt:${run.runId}`, kind: "prompt", ts: run.startedAt, runId: run.runId, taskId: run.taskId, title: "\u672C\u6B21\u8FD0\u884C\u63D0\u793A\u8BCD", prompt, incomplete: transcript === void 0 }, 50);
      if (transcript === void 0) {
        add({ id: `notice:${run.runId}`, kind: "notice", ts: run.startedAt, text: "\u8BE5\u8FD0\u884C\u65E9\u4E8E\u9010\u8F6E\u91C7\u96C6\uFF1A\u5DF2\u6839\u636E\u4E8B\u4EF6\u65E5\u5FD7\u91CD\u5EFA\u547D\u4EE4/\u8F68\u8FF9/\u6C47\u62A5\uFF1B\u9010\u8F6E\u5BF9\u8BDD\u5185\u5BB9\u4E0D\u53EF\u7528\u3002" }, 60);
        const end = run.endedAt ?? Number.POSITIVE_INFINITY;
        for (const item of dossier.lifecycle) {
          if (item.ts < run.startedAt || item.ts > end) continue;
          if (item.kind === "command") {
            add({ id: `legacy-cmd:${item.seq}`, kind: "tool", ts: item.ts, runId: run.runId, taskId: run.taskId, toolName: "venery_run_command", resultText: "", ...item.commandId === void 0 ? {} : { commandId: item.commandId }, ...item.command === void 0 ? {} : { command: item.command }, ...item.purpose === void 0 ? {} : { purpose: item.purpose }, ...item.exitCode === void 0 ? {} : { exitCode: item.exitCode }, ...item.durationMs === void 0 ? {} : { durationMs: item.durationMs }, ...item.outputPath === void 0 ? {} : { outputPath: item.outputPath }, status: item.exitCode === 0 ? "ok" : "error" }, 100);
          } else if (item.kind === "trace" && item.traceKind !== "execution") {
            add({ id: `legacy-trace:${item.seq}`, kind: "trace", ts: item.ts, runId: run.runId, ...item.taskId === void 0 ? {} : { taskId: item.taskId }, title: item.title, detail: item.detail }, 150);
          }
        }
        if (run.finalText.trim().length > 0) add({ id: `final:${run.runId}`, kind: "assistant-message", ts: run.endedAt ?? run.startedAt, runId: run.runId, blocks: [{ type: "text", text: run.finalText }], final: true }, 100);
        return;
      }
      const toolCalls = /* @__PURE__ */ new Map();
      let firstSystemUsed = false;
      let firstUserUsed = false;
      let metadataUsed = false;
      let lastAssistantText = "";
      for (const [entryIndex, entry] of transcript.entries.entries()) {
        if (entry.kind === "system-message") {
          if (!firstSystemUsed) {
            firstSystemUsed = true;
          }
          continue;
        }
        if (entry.kind === "user-message") {
          if (entry.source === "runtime-context") continue;
          if (!firstUserUsed) {
            firstUserUsed = true;
            continue;
          }
          add({ id: entry.id, kind: "user-message", ts: entry.ts, runId: run.runId, taskId: run.taskId, text: entry.text ?? "", source: entry.source ?? "user" }, 100 + entryIndex);
          continue;
        }
        if (entry.kind === "metadata") {
          if (!metadataUsed) {
            metadataUsed = true;
          }
          ;
          continue;
        }
        if (entry.kind === "assistant-message") {
          const blocks = entry.blocks ?? [];
          for (const block of blocks) if (block.type === "tool-call" && block.callId !== void 0) toolCalls.set(block.callId, { name: block.name ?? "tool", args: block.arguments ?? "" });
          lastAssistantText = blocks.filter((block) => block.type === "text").map((block) => block.text ?? "").join("").trim();
          add({ id: entry.id, kind: "assistant-message", ts: entry.ts, runId: run.runId, blocks, ...entry.usage === void 0 ? {} : { usage: entry.usage } }, 100 + entryIndex);
          continue;
        }
        if (entry.kind === "tool-result") {
          const callId = entry.toolCallId ?? "";
          const call = toolCalls.get(callId);
          const command = entry.toolName === "venery_run_command" ? extractCommandFromToolResult(entry) : null;
          const commandId = command?.commandId;
          if (commandId !== void 0) coveredCommands.add(commandId);
          const lifecycle = commandId === void 0 ? void 0 : dossier.lifecycle.find((item) => item.kind === "command" && item.commandId === commandId);
          const exitCode = lifecycle?.exitCode ?? command?.exitCode;
          add({
            id: entry.id,
            kind: "tool",
            ts: entry.ts,
            runId: run.runId,
            taskId: run.taskId,
            toolName: entry.toolName ?? call?.name ?? "tool",
            ...callId.length > 0 ? { callId } : {},
            ...call?.args === void 0 ? {} : { args: call.args },
            resultText: entry.resultText ?? "",
            ...commandId === void 0 ? {} : { commandId },
            ...lifecycle?.command === void 0 ? {} : { command: lifecycle.command },
            ...lifecycle?.purpose === void 0 ? {} : { purpose: lifecycle.purpose },
            ...exitCode === void 0 ? {} : { exitCode },
            ...lifecycle?.durationMs === void 0 ? {} : { durationMs: lifecycle.durationMs },
            ...lifecycle?.outputPath === void 0 ? {} : { outputPath: lifecycle.outputPath },
            ...entry.truncated === true ? { truncated: true } : {},
            status: exitCode === void 0 ? entry.resultText?.includes('"error"') === true ? "error" : "ok" : exitCode === 0 ? "ok" : "error"
          }, 100 + entryIndex);
        }
      }
      const final = run.finalText.trim();
      if (final.length > 0 && lastAssistantText !== final && !lastAssistantText.includes(final)) {
        add({ id: `final:${run.runId}`, kind: "assistant-message", ts: run.endedAt ?? run.startedAt, runId: run.runId, blocks: [{ type: "text", text: run.finalText }], final: true }, 190);
      }
    });
    for (const item of dossier.lifecycle) {
      const outcome = lifecycleOutcome(item);
      if (outcome !== null) {
        add({
          id: `outcome:${item.seq}`,
          kind: "outcome",
          ts: item.ts,
          ...item.runId === void 0 ? {} : { runId: item.runId },
          ...item.taskId === void 0 ? {} : { taskId: item.taskId },
          status: outcome.status,
          title: outcome.title,
          detail: item.detail,
          meta: [item.taskId ?? "", formatTime2(item.ts)].filter((value) => value.length > 0)
        }, 200);
        continue;
      }
      if (item.kind === "command" && item.commandId !== void 0) {
        if (coveredCommands.has(item.commandId)) continue;
        add({ id: `cmd:${item.seq}`, kind: "tool", ts: item.ts, runId: item.runId ?? "", taskId: item.taskId ?? null, toolName: "venery_run_command", resultText: "", ...item.commandId === void 0 ? {} : { commandId: item.commandId }, ...item.command === void 0 ? {} : { command: item.command }, ...item.purpose === void 0 ? {} : { purpose: item.purpose }, ...item.exitCode === void 0 ? {} : { exitCode: item.exitCode }, ...item.durationMs === void 0 ? {} : { durationMs: item.durationMs }, ...item.outputPath === void 0 ? {} : { outputPath: item.outputPath }, status: item.exitCode === 0 ? "ok" : "error" }, 210);
      } else if (item.kind === "trace" && item.traceKind !== "execution") {
        add({ id: `trace:${item.seq}`, kind: "trace", ts: item.ts, ...item.runId === void 0 ? {} : { runId: item.runId }, ...item.taskId === void 0 ? {} : { taskId: item.taskId }, title: item.title, detail: item.detail }, 210);
      }
    }
    sortable.sort((a, b) => a.item.ts - b.item.ts || a.order - b.order || a.index - b.index);
    return sortable.map((entry) => entry.item);
  }
  function buildAuditSummary(dossier) {
    const lines = [
      `# \u4E13\u5458\u5BA1\u8BA1\u6458\u8981 \xB7 ${dossier.agent.name}`,
      `- Agent ID: ${dossier.agent.id}`,
      `- \u72B6\u6001: ${dossier.agent.status}`,
      `- \u521B\u5EFA\u65F6\u95F4: ${new Date(dossier.agent.createdAt).toISOString()}`,
      `- \u5173\u8054 Task: ${dossier.tasks.map((task) => task.id).join(", ") || "\u65E0"}`,
      `- \u8FD0\u884C\u6B21\u6570: ${dossier.stats.runCount} \xB7 \u547D\u4EE4\u6570: ${dossier.stats.commandCount} \xB7 Token: ${dossier.stats.tokenInput}/${dossier.stats.tokenOutput}`,
      "## \u8FD0\u884C\u8BB0\u5F55"
    ];
    for (const [index, run] of dossier.runs.entries()) {
      lines.push(`${index + 1}. ${run.runId} \xB7 ${run.status} \xB7 ${formatTime2(run.startedAt)}\u2013${run.endedAt === null ? "\u8FD0\u884C\u4E2D" : formatTime2(run.endedAt)} \xB7 \u547D\u4EE4 ${run.transcriptEntries < 0 ? "\u2014" : run.transcriptEntries}`);
    }
    lines.push("## \u6700\u8FD1 QA");
    for (const item of dossier.lifecycle.filter((entry) => ["task-accepted", "task-rejected"].includes(entry.kind)).slice(-5)) lines.push(`- ${item.taskId ?? ""}: ${item.title} \xB7 ${item.detail.slice(0, 200)}`);
    return lines.join("\n");
  }

  // src/client/components/AgentAuditPanel.tsx
  function auditableAgents(state) {
    const rank = { running: 0, idle: 1, blocked: 2, offboarded: 3 };
    const roleOrder = ["commander", "staff", "qa", "recon", "vuln", "exploit", "reverse", "privesc", "lateral", "report"];
    return [...state.agents.values()].filter((agent) => agent.role !== "system").sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9) || roleOrder.indexOf(specialistRoleOfAgent(state, a) ?? "") - roleOrder.indexOf(specialistRoleOfAgent(state, b) ?? "") || a.id.localeCompare(b.id));
  }
  function pickDefaultAgent(state) {
    const agents = auditableAgents(state);
    if (agents.length === 0) return null;
    if (state.selected?.kind === "agent") {
      const selected = agents.find((agent) => agent.id === state.selected?.id);
      if (selected !== void 0) return selected.id;
    }
    try {
      const stored = window.localStorage.getItem("venery.audit.agentId");
      if (stored !== null && agents.some((agent) => agent.id === stored)) return stored;
    } catch {
    }
    const running = agents.find((agent) => agent.currentTaskId !== null);
    return (running ?? agents[0])?.id ?? null;
  }
  function agentLabel(state, agent) {
    const role = specialistRoleOfAgent(state, agent);
    const roleName = role === null ? roleLabel(agent.role) : specialistHandLabel(role);
    const task = agent.currentTaskId !== null ? state.tasks.get(agent.currentTaskId) : agent.lastTaskId !== null ? state.tasks.get(agent.lastTaskId) : void 0;
    const status = agent.status === "running" ? "\u8FD0\u884C\u4E2D" : agent.status === "offboarded" ? "\u5DF2\u79BB\u5C97" : agent.status === "blocked" ? "\u963B\u585E" : "\u7A7A\u95F2";
    return `${roleName} \xB7 ${agent.name} \xB7 ${status}${task === void 0 ? "" : ` \xB7 ${task.title.slice(0, 28)}`}`;
  }
  function AgentAuditPanel({ state, store, t, onClose }) {
    const agents = useMemo(() => auditableAgents(state), [state.agents]);
    const [agentId, setAgentId] = useState(() => pickDefaultAgent(state));
    const [dossier, setDossier] = useState(null);
    const [transcripts, setTranscripts] = useState({});
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [commandOutputs, setCommandOutputs] = useState({});
    const [expandedPrompts, setExpandedPrompts] = useState({});
    const [atBottom, setAtBottom] = useState(false);
    const [showNew, setShowNew] = useState(false);
    const [copied, setCopied] = useState(false);
    const requestRef = useRef(0);
    const streamRef = useRef(null);
    const openOutput = async (commandId) => {
      const current = commandOutputs[commandId];
      if (current?.text !== void 0) {
        setCommandOutputs((prev) => ({ ...prev, [commandId]: { ...prev[commandId], open: !prev[commandId]?.open } }));
        return;
      }
      setCommandOutputs((prev) => ({ ...prev, [commandId]: { loading: true, open: true } }));
      try {
        const output = await store.readCommandOutput(commandId);
        if (output === null) throw new Error("\u547D\u4EE4\u8F93\u51FA\u4E0D\u53EF\u7528");
        setCommandOutputs((prev) => ({ ...prev, [commandId]: { loading: false, open: true, text: output.text, truncated: output.truncated } }));
      } catch (e) {
        setCommandOutputs((prev) => ({ ...prev, [commandId]: { loading: false, open: true, error: e instanceof Error ? e.message : String(e) } }));
      }
    };
    const load = async (id, mode) => {
      const request = (requestRef.current ?? 0) + 1;
      requestRef.current = request;
      if (mode === "reset") {
        setLoading(true);
        setDossier(null);
        setTranscripts({});
        setError(null);
        setCommandOutputs({});
      }
      try {
        const next = await store.auditAgent(id);
        if (request !== requestRef.current) return;
        setDossier(next);
        const wanted = next.runs.filter((run) => run.hasTranscript);
        const nextTranscripts = mode === "refresh" ? { ...transcripts } : {};
        const todo = wanted.filter((run) => nextTranscripts[run.runId] === void 0 || run.status === "running");
        for (let index = 0; index < todo.length; index += 3) {
          const batch = todo.slice(index, index + 3);
          const results = await Promise.all(batch.map(async (run) => {
            try {
              return await store.auditRunTranscript(run.runId);
            } catch {
              return null;
            }
          }));
          if (request !== requestRef.current) return;
          for (const result of results) if (result !== null) nextTranscripts[result.runId] = result;
        }
        setTranscripts(nextTranscripts);
        if (mode === "reset" && streamRef.current !== null) streamRef.current.scrollTop = 0;
      } catch (e) {
        if (request !== requestRef.current) return;
        const err = e;
        setError({ code: err.code ?? "INTERNAL", message: err.message ?? String(e) });
      } finally {
        if (request === requestRef.current) setLoading(false);
      }
    };
    useEffect(() => {
      if (agentId === null) return;
      try {
        window.localStorage.setItem("venery.audit.agentId", agentId);
      } catch {
      }
      void load(agentId, "reset");
    }, [agentId]);
    useEffect(() => {
      const previousOverflow = document.body.style.overflow;
      const previousFocus = document.activeElement;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = previousOverflow;
        if (previousFocus instanceof HTMLElement && document.contains(previousFocus)) previousFocus.focus();
      };
    }, []);
    useEffect(() => {
      if (agentId === null) return;
      const timer = window.setTimeout(() => {
        void load(agentId, "refresh");
      }, 500);
      return () => window.clearTimeout(timer);
    }, [state.seq]);
    const items = useMemo(() => dossier === null ? [] : buildAuditItems(dossier, transcripts), [dossier, transcripts]);
    const promptFor = (agent, runId) => items.find((item) => item.kind === "prompt" && item.runId === runId)?.prompt ?? null;
    const scroll = () => {
      const element = streamRef.current;
      if (element === null) return;
      const bottom = element.scrollTop + element.clientHeight >= element.scrollHeight - 32;
      setAtBottom(bottom);
      if (bottom) setShowNew(false);
    };
    const copySummary = async () => {
      if (dossier === null) return;
      try {
        await navigator.clipboard.writeText(buildAuditSummary(dossier));
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      } catch {
        setCopied(false);
      }
    };
    const renderPrompt = (item) => {
      const prompt = item.prompt;
      const brief = (label, content, id, fallback = "\uFF08\u672A\u8BB0\u5F55\uFF09") => {
        const expanded = expandedPrompts[`${item.runId}:${id}`] === true;
        return h("details", {
          key: id,
          className: "v-audit-prompt-block",
          open: expanded,
          onToggle: (event) => setExpandedPrompts((prev) => ({ ...prev, [`${item.runId}:${id}`]: event.target.open }))
        }, h("summary", null, label), h("pre", { className: "v-audit-pre" }, content.trim().length === 0 ? fallback : content));
      };
      return h(
        "section",
        { key: item.id, className: "v-audit-prompt-card" },
        h("header", null, item.title, " \xB7 ", item.runId),
        item.incomplete ? h("div", { className: "v-audit-banner", "data-kind": "info" }, "\u9010\u8F6E\u63D0\u793A\u8BCD\u672A\u91C7\u96C6\uFF0C\u4EE5\u4E0B\u4E3A\u542F\u52A8\u65F6\u6CE8\u5165\u53C2\u6570") : null,
        brief("\u2460 \u7CFB\u7EDF\u63D0\u793A\u8BCD\uFF08\u5B9E\u9645\u4E0B\u53D1\uFF09", prompt.actualSystemPrompt || prompt.injectedSystemPrompt, "system"),
        brief("\u2461 \u4EFB\u52A1\u4E0A\u4E0B\u6587\uFF08\u5B9E\u9645 user prompt\uFF09", prompt.actualUserPrompt || prompt.launch?.prompt.userPrompt || "", "user"),
        brief("\u2462 \u8FD0\u884C\u65F6\u4E0A\u4E0B\u6587 / \u6A21\u578B / \u5DE5\u5177", [prompt.runtimeContext, prompt.modelLine, prompt.toolNames.length > 0 ? `\u5DE5\u5177\uFF1A${prompt.toolNames.join(", ")}` : "\u5DE5\u5177\uFF1A\u2014"].filter(Boolean).join("\n\n"), "runtime"),
        brief("\u2463 \u521B\u5EFA\u65F6\u89D2\u8272\u63D0\u793A\u8BCD", prompt.agentPrompt, "agent", "\uFF08\u672A\u5355\u72EC\u914D\u7F6E\uFF09")
      );
    };
    const renderTool = (item) => {
      const commandId = item.commandId;
      const output = commandId === void 0 ? void 0 : commandOutputs[commandId];
      return h(
        "article",
        { key: item.id, className: "v-audit-tool", "data-status": item.status },
        h(
          "header",
          null,
          h("span", { className: "v-audit-tool-name" }, item.toolName),
          h("span", { className: "v-audit-tool-purpose" }, item.purpose ?? (item.args ?? "").slice(0, 120)),
          h("span", { className: "v-audit-tool-status" }, item.status === "error" ? "\u5931\u8D25" : item.status === "running" ? "\u8FD0\u884C\u4E2D" : "\u5B8C\u6210")
        ),
        item.command !== void 0 ? h("pre", { className: "v-audit-command" }, `$ ${item.command}`) : null,
        item.resultText.trim().length > 0 ? h("pre", { className: "v-audit-result" }, item.resultText.slice(0, 3e3)) : null,
        commandId === void 0 ? null : h(
          "div",
          { className: "v-audit-tool-actions" },
          h("button", { type: "button", className: "v-btn", "data-variant": "ghost", onClick: () => {
            void openOutput(commandId);
          } }, output?.open === true ? "\u6536\u8D77\u8F93\u51FA" : "\u5C55\u5F00\u8F93\u51FA"),
          item.outputPath === void 0 ? null : h("span", { className: "v-audit-path" }, `\u5B8C\u6574\u8F93\u51FA\uFF1A${item.outputPath}`)
        ),
        output?.open === true && commandId !== void 0 ? h(
          "div",
          { className: "v-audit-output" },
          output.loading === true ? h("span", { className: "v-muted" }, "\u8BFB\u53D6\u4E2D\u2026") : output.error !== void 0 ? h("span", { className: "v-error-text" }, output.error) : h("pre", { className: "v-audit-result" }, `${output.text ?? ""}${output.truncated === true ? "\n\u2026[truncated]" : ""}`)
        ) : null
      );
    };
    const renderItem = (item) => {
      switch (item.kind) {
        case "divider":
          return h("div", { key: item.id, className: "v-audit-divider" }, item.label);
        case "create": {
          const agent = item.dossier.agent;
          return h(
            "section",
            { key: item.id, className: "v-audit-create-card" },
            h("header", null, "\u4E13\u5458\u521B\u5EFA"),
            h(
              "dl",
              { className: "v-audit-kv" },
              h("dt", null, "Agent"),
              h("dd", null, agent.name),
              h("dt", null, "\u72B6\u6001"),
              h("dd", null, agent.status),
              h("dt", null, "\u89D2\u8272"),
              h("dd", null, agent.roleKey === null ? roleLabel(agent.role) : specialistHandLabel(agent.roleKey)),
              h("dt", null, "\u521B\u5EFA\u8005"),
              h("dd", null, agent.createdBy === null ? "\u2014" : `${agent.createdBy.kind}:${agent.createdBy.name}`),
              h("dt", null, "\u521B\u5EFA\u65F6\u95F4"),
              h("dd", null, formatTime(agent.createdAt)),
              h("dt", null, "\u6280\u80FD"),
              h("dd", null, agent.skills.join(", ") || "\u2014"),
              h("dt", null, "MCP"),
              h("dd", null, agent.mcp.join(", ") || "\u2014"),
              h("dt", null, "\u6A21\u578B\u6863\u4F4D"),
              h("dd", null, agent.modelTier || "\u2014"),
              h("dt", null, "\u5173\u8054 Task"),
              h("dd", null, item.dossier.tasks.map((task) => `${task.id} \xB7 ${task.title}`).join("\uFF1B") || "\u2014")
            )
          );
        }
        case "prompt":
          return renderPrompt(item);
        case "user-message":
          return h("div", { key: item.id, className: "v-audit-bubble", "data-role": "user" }, h("div", { className: "v-audit-bubble-meta" }, `\u7528\u6237 \xB7 ${formatTime(item.ts)}`), h("div", { className: "v-audit-bubble-body" }, item.text));
        case "assistant-message":
          return h(
            "div",
            { key: item.id, className: "v-audit-bubble", "data-role": "assistant" },
            h("div", { className: "v-audit-bubble-meta" }, `${dossier?.agent.roleKey === null || dossier?.agent.roleKey === void 0 ? dossier === null ? "\u4E13\u5458" : roleLabel(dossier.agent.role) : specialistHandLabel(dossier.agent.roleKey)} \xB7 ${formatTime(item.ts)}${item.final === true ? " \xB7 FINAL" : ""}`),
            h(
              "div",
              { className: "v-audit-bubble-body" },
              (item.blocks ?? []).map((block, index) => block.type === "reasoning" ? h("details", { key: index, className: "v-audit-reasoning" }, h("summary", null, `\u601D\u8003\u8FC7\u7A0B\uFF08${(block.text ?? "").length} \u5B57\uFF09`), h("pre", { className: "v-audit-pre" }, block.text ?? "")) : block.type === "text" ? h("div", { key: index, className: "v-audit-text" }, renderAuditMarkdown(block.text ?? "")) : null)
            )
          );
        case "tool":
          return renderTool(item);
        case "outcome":
          return h(
            "div",
            { key: item.id, className: "v-audit-outcome", "data-status": item.status },
            h("strong", null, item.title),
            h("p", null, item.detail),
            h("div", { className: "v-audit-meta" }, item.meta.join(" \xB7 "))
          );
        case "notice":
          return h("div", { key: item.id, className: "v-audit-banner", "data-kind": "info" }, item.text);
        case "trace":
          return h("details", { key: item.id, className: "v-audit-trace" }, h("summary", null, item.title), h("pre", { className: "v-audit-pre" }, item.detail));
        default:
          return null;
      }
    };
    return h(
      "div",
      { className: "v-audit-backdrop", role: "presentation", onClick: (event) => {
        if (event.target === event.currentTarget) onClose();
      } },
      h(
        "section",
        { className: "v-audit-panel", role: "dialog", "aria-label": "\u89D2\u8272\u5BA1\u8BA1", "aria-modal": "true" },
        h(
          "header",
          { className: "v-audit-header" },
          h("div", { className: "v-audit-title" }, "\u25C9 \u89D2\u8272\u5BA1\u8BA1"),
          h(
            "div",
            { className: "v-audit-picker" },
            h("span", { className: "v-label" }, "\u89D2\u8272"),
            h(
              "select",
              { className: "v-select v-audit-select", value: agentId ?? "", disabled: agents.length === 0, "aria-label": "\u9009\u62E9\u5BA1\u8BA1\u89D2\u8272", onChange: (event) => setAgentId(event.target.value) },
              agents.length === 0 ? h("option", { value: "" }, "\u6682\u65E0\u53EF\u5BA1\u8BA1\u89D2\u8272") : null,
              agents.map((agent) => h("option", { key: agent.id, value: agent.id }, agentLabel(state, agent)))
            )
          ),
          h("button", { type: "button", className: "v-btn", "data-variant": "ghost", onClick: () => {
            if (agentId !== null) void load(agentId, "refresh");
          } }, "\u5237\u65B0"),
          h("button", { type: "button", className: "v-btn", "data-variant": "ghost", "aria-label": "\u5173\u95ED\u5BA1\u8BA1", onClick: onClose }, "\u2715")
        ),
        dossier === null ? null : h(
          "div",
          { className: "v-audit-summary" },
          h("span", null, `\u25CF ${dossier.agent.status}`),
          h("span", null, dossier.agent.roleKey === null ? roleLabel(dossier.agent.role) : specialistHandLabel(dossier.agent.roleKey)),
          h("span", null, `\u8FD0\u884C ${dossier.stats.runCount}`),
          h("span", null, `\u547D\u4EE4 ${dossier.stats.commandCount}`),
          h("span", null, `${dossier.stats.tokenInput + dossier.stats.tokenOutput} tokens`),
          h("span", { className: "v-spacer" }),
          h("button", { type: "button", className: "v-btn", "data-variant": "ghost", onClick: () => {
            void copySummary();
          } }, copied ? "\u5DF2\u590D\u5236" : "\u590D\u5236\u6458\u8981")
        ),
        error === null ? null : h("div", { className: "v-audit-error", role: "alert" }, `${error.code}: ${error.message}`),
        loading ? h("div", { className: "v-audit-loading" }, "\u6B63\u5728\u8BFB\u53D6\u5BA1\u8BA1\u4E0A\u4E0B\u6587\u2026") : null,
        h(
          "div",
          { className: "v-audit-stream", ref: streamRef, onScroll: scroll },
          dossier === null ? null : items.length === 0 ? h("div", { className: "v-audit-empty" }, "\u8BE5\u4E13\u5458\u5C1A\u672A\u5F00\u59CB\u6267\u884C\u3002") : items.map(renderItem)
        ),
        showNew ? h("button", { type: "button", className: "v-audit-new", onClick: () => {
          const element = streamRef.current;
          if (element !== null) element.scrollTop = element.scrollHeight;
          setShowNew(false);
        } }, "\u6709\u65B0\u5185\u5BB9\uFF0C\u70B9\u51FB\u67E5\u770B\u6700\u65B0") : null,
        h("footer", { className: "v-audit-footer" }, h("span", null, "\u53EA\u8BFB\u5BA1\u8BA1 \xB7 \u4E0D\u80FD\u5411\u4E13\u5458\u53D1\u9001\u6D88\u606F"))
      )
    );
  }

  // src/client/components/Root.tsx
  var DEFAULT_LAYOUT = { left: 288, right: 344, dock: 252 };
  var MIN_LEFT = 240;
  var MAX_LEFT = 560;
  var MIN_RIGHT = 300;
  var MAX_RIGHT = 640;
  var MIN_CENTER = 440;
  var MIN_DOCK = 180;
  var SPLITTER_SIZE = 6;
  var MAIN_PADDING = 8;
  function loadLayout() {
    try {
      const raw = window.localStorage.getItem("venery.layout.v3");
      if (raw === null) return { ...DEFAULT_LAYOUT };
      const parsed = JSON.parse(raw);
      return {
        left: clamp(Number(parsed.left) || DEFAULT_LAYOUT.left, MIN_LEFT, MAX_LEFT),
        right: clamp(Number(parsed.right) || DEFAULT_LAYOUT.right, MIN_RIGHT, MAX_RIGHT),
        dock: clamp(Number(parsed.dock) || DEFAULT_LAYOUT.dock, MIN_DOCK, 620)
      };
    } catch {
      return { ...DEFAULT_LAYOUT };
    }
  }
  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }
  function saveLayout(layout) {
    try {
      window.localStorage.setItem("venery.layout.v3", JSON.stringify(layout));
    } catch {
    }
  }
  function Root({ store, t }) {
    const state = useSyncExternalStore(store.subscribe, store.getSnapshot);
    const [dialog, setDialog] = useState("none");
    const [auditOpen, setAuditOpen] = useState(false);
    const [layout, setLayout] = useState(() => loadLayout());
    const dragRef = useRef(null);
    const dockDragRef = useRef(null);
    const rootRef = useRef(null);
    const mainRef = useRef(null);
    const layoutRef = useRef(layout);
    const [rootSize, setRootSize] = useState({ width: 1440, height: 900 });
    const [leftOpen, setLeftOpen] = useState(false);
    const [rightOpen, setRightOpen] = useState(false);
    layoutRef.current = layout;
    const layoutMode = rootSize.width >= 1180 ? "wide" : rootSize.width >= 900 ? "medium" : "compact";
    useEffect(() => {
      if (layoutMode === "wide") {
        setLeftOpen(false);
        setRightOpen(false);
      }
    }, [layoutMode]);
    const persist = (next, save = true) => {
      setLayout(next);
      layoutRef.current = next;
      if (save) saveLayout(next);
    };
    useEffect(() => {
      const element = rootRef.current;
      if (element === null) return;
      const observer = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry === void 0) return;
        setRootSize({ width: entry.contentRect.width, height: entry.contentRect.height });
      });
      observer.observe(element);
      return () => observer.disconnect();
    }, []);
    useEffect(() => {
      if (rootSize.width <= 0) return;
      const usable = rootSize.width - MAIN_PADDING * 2 - SPLITTER_SIZE * 2;
      const maxLeft = Math.min(MAX_LEFT, usable - layout.right - MIN_CENTER);
      const maxRight = Math.min(MAX_RIGHT, usable - layout.left - MIN_CENTER);
      const next = { ...layout, left: clamp(layout.left, MIN_LEFT, Math.max(MIN_LEFT, maxLeft)), right: clamp(layout.right, MIN_RIGHT, Math.max(MIN_RIGHT, maxRight)) };
      if (next.left !== layout.left || next.right !== layout.right) persist(next);
    }, [rootSize.width]);
    const startResize = (side, event) => {
      event.preventDefault();
      const main = mainRef.current;
      if (main === null) return;
      const rect = main.getBoundingClientRect();
      const usable = rect.width - MAIN_PADDING * 2 - SPLITTER_SIZE * 2;
      const startX = event.clientX;
      const startLeft = layout.left;
      const startRight = layout.right;
      const pointerId = event.pointerId;
      const handle = event.currentTarget;
      if (pointerId !== void 0) handle?.setPointerCapture?.(pointerId);
      document.body.classList.add("v-is-resizing");
      document.body.style.cursor = "col-resize";
      let frame = 0;
      let pending = null;
      const apply = () => {
        frame = 0;
        if (pending !== null) {
          persist(pending, false);
          pending = null;
        }
      };
      const move = (moveEvent) => {
        if (pointerId !== void 0 && moveEvent.pointerId !== pointerId) return;
        const dx = moveEvent.clientX - startX;
        const base = layoutRef.current ?? DEFAULT_LAYOUT;
        if (side === "left") {
          const maxLeft = Math.min(MAX_LEFT, usable - startRight - MIN_CENTER);
          pending = { left: clamp(startLeft + dx, MIN_LEFT, Math.max(MIN_LEFT, maxLeft)), right: base.right, dock: base.dock };
        } else {
          const maxRight = Math.min(MAX_RIGHT, usable - startLeft - MIN_CENTER);
          pending = { left: base.left, right: clamp(startRight - dx, MIN_RIGHT, Math.max(MIN_RIGHT, maxRight)), dock: base.dock };
        }
        if (frame === 0) frame = window.requestAnimationFrame(apply);
      };
      const finish = () => {
        if (pointerId !== void 0) handle?.releasePointerCapture?.(pointerId);
        document.body.classList.remove("v-is-resizing");
        document.body.style.cursor = "";
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);
        if (frame !== 0) window.cancelAnimationFrame(frame);
        if (pending !== null) persist(pending);
        else saveLayout(layoutRef.current ?? DEFAULT_LAYOUT);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
    };
    const startDockResize = (event) => {
      event.preventDefault();
      const startY = event.clientY;
      const startDock = layout.dock;
      const pointerId = event.pointerId;
      const handle = event.currentTarget;
      if (pointerId !== void 0) handle?.setPointerCapture?.(pointerId);
      document.body.classList.add("v-is-resizing");
      document.body.style.cursor = "row-resize";
      const maxDock = Math.max(MIN_DOCK, Math.min(Math.round(rootSize.height * 0.55), rootSize.height - 160));
      const move = (moveEvent) => {
        if (pointerId !== void 0 && moveEvent.pointerId !== pointerId) return;
        const base = layoutRef.current ?? DEFAULT_LAYOUT;
        persist({ left: base.left, right: base.right, dock: clamp(startDock + (startY - moveEvent.clientY), MIN_DOCK, maxDock) }, false);
      };
      const finish = () => {
        if (pointerId !== void 0) handle?.releasePointerCapture?.(pointerId);
        document.body.classList.remove("v-is-resizing");
        document.body.style.cursor = "";
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);
        saveLayout(layoutRef.current ?? DEFAULT_LAYOUT);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
    };
    const resetLayout = () => persist({ ...DEFAULT_LAYOUT });
    useEffect(() => {
      void store.init();
      return () => void 0;
    }, []);
    useEffect(() => {
      const onKey = (event) => {
        if (event.key === "Escape" && auditOpen) setAuditOpen(false);
        if (event.key === "Escape" && state.settingsOpen) store.closeSettings();
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }, [state.settingsOpen, auditOpen]);
    const banner = state.connection === "offline" ? t("connection.offline") : state.connection === "reconnecting" ? t("connection.reconnecting") : null;
    const recovery = state.runtime.recovery;
    const recoveryBanner = recovery === void 0 || recovery.marker !== 1 ? null : recovery.phase === "commander_check" || recovery.phase === "commander_answered" ? "\u6062\u590D\u68C0\u67E5\uFF1A\u603B\u6307\u6325\u6B63\u5728\u786E\u8BA4\u662F\u5426\u7ED3\u675F" : recovery.phase === "meeting_pending" ? "\u6062\u590D\u68C0\u67E5\uFF1A\u51C6\u5907\u53EC\u5F00\u5168\u5458\u5927\u4F1A" : recovery.phase === "meeting_reports" ? "\u5168\u5458\u5927\u4F1A\uFF1A\u4E13\u5458\u6C47\u62A5\u5361\u58F3\u70B9" : recovery.phase === "meeting_synthesis" ? "\u5168\u5458\u5927\u4F1A\uFF1A\u53C2\u8C0B\u6B63\u5728\u7EFC\u5408\u65B9\u6848" : recovery.phase === "meeting_decision" ? "\u5168\u5458\u5927\u4F1A\uFF1A\u603B\u6307\u6325\u6B63\u5728\u51B3\u7B56" : recovery.phase === "waiting_human" ? "\u6062\u590D\u5DF2\u6682\u505C\uFF0C\u7B49\u5F85\u4EBA\u7C7B\u786E\u8BA4" : null;
    const appearance = state.settings?.appearance;
    const rootStyle = {
      ...appearance === void 0 ? {} : { "--v-accent": appearance.accent, "--v-accent-2": appearance.accent2 },
      "--v-dock": `${layout.dock}px`
    };
    return h(
      "div",
      {
        ref: rootRef,
        className: "venery-root",
        lang: "zh-CN",
        style: rootStyle,
        "data-radar-scanline": appearance?.radarScanline === false ? "false" : "true",
        "data-vertical-scanline": appearance?.verticalScanline === false ? "false" : "true",
        "data-grid": appearance?.grid === false ? "false" : "true",
        "data-density": appearance?.density ?? "normal",
        "data-follow-theme": appearance?.followTheme === true ? "true" : "false"
      },
      banner === null ? null : h(
        "div",
        { className: "v-banner", "data-kind": state.connection === "offline" ? "error" : "info", role: "status" },
        h("span", null, banner),
        h("span", { className: "v-spacer" }),
        state.connection === "offline" ? h(Button, { label: t("common.retry"), variant: "ghost", onClick: () => {
          void store.reloadSnapshot();
        } }) : null
      ),
      h(
        "div",
        { className: "v-top-wrap" },
        h(TopBar, {
          state,
          store,
          t,
          onNewProject: () => setDialog("create"),
          onEditScope: () => setDialog("scope"),
          onDeleteProject: () => setDialog("delete"),
          auditOpen,
          onOpenAudit: () => setAuditOpen(true)
        }),
        recoveryBanner === null ? null : h(
          "div",
          {
            key: recovery?.phase ?? "",
            className: "v-recovery-bubble",
            "data-phase": recovery?.phase ?? "",
            role: "status",
            "aria-live": "polite"
          },
          h("span", { className: "v-recovery-bubble-dot", "aria-hidden": "true" }),
          h("span", { className: "v-recovery-bubble-text" }, recoveryBanner)
        )
      ),
      state.lastError === null ? null : h(
        "div",
        { className: "v-error-box", role: "alert" },
        `${state.lastError.code}: ${state.lastError.message}`,
        h("span", { className: "v-spacer" }),
        h(Button, { label: t("common.retry"), variant: "ghost", onClick: () => {
          void store.retryConnection();
        } }),
        h(Button, { label: "\u2715", variant: "ghost", onClick: () => store.clearError() })
      ),
      state.connection === "empty" || state.project === null ? h(EmptyState, { store, t, onCreate: () => setDialog("create") }) : h(
        "div",
        {
          className: "v-main",
          ref: mainRef,
          "data-layout": layoutMode,
          "data-fullscreen": state.fullscreen ? "true" : "false",
          style: {
            "--v-left": `${layout.left}px`,
            "--v-right": `${layout.right}px`,
            "--v-dock": `${layout.dock}px`
          }
        },
        h(TracePanel, { state, store, t }),
        h(ResizeHandle, { orientation: "vertical", label: "\u62D6\u52A8\u8C03\u6574\u8F68\u8FF9\u680F\u5BBD\u5EA6\uFF0C\u53CC\u51FB\u91CD\u7F6E", onStart: (e) => startResize("left", e), onReset: resetLayout }),
        h(GraphStage, { key: state.projectId ?? "no-project", state, store, t }),
        h(ResizeHandle, { orientation: "vertical", label: "\u62D6\u52A8\u8C03\u6574\u60C5\u62A5\u680F\u5BBD\u5EA6\uFF0C\u53CC\u51FB\u91CD\u7F6E", onStart: (e) => startResize("right", e), onReset: resetLayout }),
        h(RightPanel, { state, store, t })
      ),
      layoutMode === "wide" || state.settingsOpen ? null : h(
        "div",
        { className: "v-layout-drawer-toggles" },
        h(Button, { label: "\u8F68\u8FF9", size: "sm", leadingIcon: null, onClick: () => setLeftOpen(true) }),
        h(Button, { label: "\u60C5\u62A5", size: "sm", variant: "primary", onClick: () => setRightOpen(true) })
      ),
      leftOpen && layoutMode !== "wide" ? h(
        "div",
        { className: "v-side-drawer-backdrop", onClick: () => setLeftOpen(false) },
        h(
          "aside",
          { className: "v-side-drawer left", onClick: (event) => event.stopPropagation(), role: "dialog", "aria-label": "\u8F68\u8FF9" },
          h(TracePanel, { state, store, t })
        )
      ) : null,
      rightOpen && layoutMode !== "wide" ? h(
        "div",
        { className: "v-side-drawer-backdrop", onClick: () => setRightOpen(false) },
        h(
          "aside",
          { className: "v-side-drawer right", onClick: (event) => event.stopPropagation(), role: "dialog", "aria-label": "\u60C5\u62A5" },
          h(RightPanel, { state, store, t })
        )
      ) : null,
      state.project === null ? null : h(
        Fragment,
        null,
        h(ResizeHandle, {
          orientation: "horizontal",
          label: "\u62D6\u52A8\u8C03\u6574\u5E95\u90E8\u6307\u6325\u53F0\u9AD8\u5EA6\uFF0C\u53CC\u51FB\u91CD\u7F6E",
          onStart: (e) => startDockResize(e),
          onReset: resetLayout
        }),
        h(BottomDock, { state, store, t, height: layout.dock })
      ),
      h(
        "div",
        { className: "v-frame", "aria-hidden": "true" },
        h("i", { className: "v-frame-c tl" }),
        h("i", { className: "v-frame-c tr" }),
        h("i", { className: "v-frame-c bl" }),
        h("i", { className: "v-frame-c br" })
      ),
      h(SettingsDrawer, { state, store, t }),
      auditOpen ? h(AgentAuditPanel, { state, store, t, onClose: () => setAuditOpen(false) }) : null,
      state.selected !== null && state.selected.kind !== "asset" && state.selected.kind !== "edge" ? h(EntityDetailDrawer, { key: `${state.selected.kind}:${state.selected.id}`, state, store, t }) : null,
      dialog === "create" ? h(CreateDialog, { store, t, onClose: () => setDialog("none") }) : null,
      dialog === "scope" ? h(ScopeDialog, { state, store, t, onClose: () => setDialog("none") }) : null,
      dialog === "delete" ? h(DeleteDialog, { state, store, t, onClose: () => setDialog("none") }) : null,
      state.toast === null ? null : h("div", {
        className: "v-toast",
        "data-kind": state.toast.kind,
        role: "status",
        onClick: () => store.clearToast()
      }, state.toast.text)
    );
  }
  function EmptyState({ store, t, onCreate }) {
    const state = useSyncExternalStore(store.subscribe, store.getSnapshot);
    const busy = state.pending.has("project.create");
    const loading = state.connection === "loading";
    return h(
      "div",
      { style: { flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "32px" } },
      h(
        "div",
        { style: { maxWidth: "520px", textAlign: "center", display: "flex", flexDirection: "column", gap: "12px", alignItems: "center" } },
        loading ? null : h("div", { className: "v-empty-radar", "aria-hidden": "true" }, h("span", null, "\u25CE")),
        h("h2", { className: "v-empty-title" }, loading ? t("common.loading") : t("empty.title")),
        loading ? null : h("p", { className: "v-muted", style: { whiteSpace: "pre-wrap" } }, t("empty.desc")),
        loading ? h("div", { className: "v-progress" }, h("i", { style: { width: "40%" } })) : h(
          "div",
          null,
          h(Button, {
            label: busy ? t("common.loading") : t("empty.create"),
            variant: "primary",
            onClick: onCreate,
            state: { visible: true, enabled: !busy, loading: busy, disabledReason: busy ? t("common.loading") : null }
          })
        )
      )
    );
  }
  function CreateDialog({ store, t, onClose }) {
    const [name, setName] = useState("");
    const [scope, setScope] = useState(() => store.getSnapshot().settings?.operator.defaultScope ?? "");
    const state = useSyncExternalStore(store.subscribe, store.getSnapshot);
    const busy = state.pending.has("project.create");
    const submit = () => {
      const scopeText = scope.trim().length > 0 ? scope : name;
      void store.createProject(name, scopeText).then((ok) => {
        if (ok) onClose();
      });
    };
    return h(
      Modal,
      {
        title: t("project.new"),
        onClose,
        actions: [
          h(Button, { key: "cancel", label: t("common.cancel"), variant: "ghost", onClick: onClose }),
          h(Button, {
            key: "ok",
            label: t("common.confirm"),
            variant: "primary",
            onClick: submit,
            state: { visible: true, enabled: name.trim().length > 0 && !busy, loading: busy, disabledReason: name.trim().length === 0 ? t("project.name") : busy ? t("common.loading") : null }
          })
        ]
      },
      h(Field, { label: t("project.name") }, h(TextInput, { value: name, onChange: setName, autoFocus: true, ariaLabel: t("project.name") })),
      h(Field, { label: t("project.scopeHint") }, h(TextInput, { value: scope, onChange: setScope, placeholder: scope.length === 0 ? name : "", ariaLabel: t("project.scopeHint") }))
    );
  }
  function ScopeDialog({ state, store, t, onClose }) {
    const [scope, setScope] = useState((state.mission?.scope ?? state.project?.scope ?? []).join(", "));
    const busy = state.pending.has("project.setScope");
    return h(
      Modal,
      {
        title: t("project.scope"),
        onClose,
        actions: [
          h(Button, { key: "cancel", label: t("common.cancel"), variant: "ghost", onClick: onClose }),
          h(Button, {
            key: "ok",
            label: t("common.save"),
            variant: "primary",
            onClick: () => {
              void store.setScope(scope).then((ok) => {
                if (ok) onClose();
              });
            },
            state: { visible: true, enabled: scope.trim().length > 0 && !busy, loading: busy, disabledReason: busy ? t("common.loading") : null }
          })
        ]
      },
      h("p", { className: "v-muted" }, "scope \u53EA\u5F71\u54CD\u76EE\u6807\u6821\u9A8C\uFF0C\u4E0D\u4F1A\u4FEE\u6539\u5DF2\u6709\u8D44\u4EA7\uFF1B\u8D8A\u754C\u547D\u4EE4\u4F1A\u88AB\u670D\u52A1\u7AEF\u62D2\u7EDD\u3002"),
      h(Field, { label: t("project.scopeHint") }, h(TextArea, { value: scope, onChange: setScope, rows: 3, ariaLabel: t("project.scopeHint") }))
    );
  }
  function DeleteDialog({ state, store, t, onClose }) {
    const [confirm, setConfirm] = useState("");
    const name = state.project?.name ?? "";
    const busy = state.pending.has("project.delete");
    return h(
      Modal,
      {
        title: t("project.delete"),
        onClose,
        actions: [
          h(Button, { key: "cancel", label: t("common.cancel"), variant: "ghost", onClick: onClose }),
          h(Button, {
            key: "ok",
            label: t("common.delete"),
            variant: "danger",
            onClick: () => {
              void store.deleteProject(confirm).then((ok) => {
                if (ok) onClose();
              });
            },
            state: { visible: true, enabled: confirm.trim().toLowerCase() === name.trim().toLowerCase() && name.length > 0 && !busy, loading: busy, disabledReason: confirm.trim().toLowerCase() !== name.trim().toLowerCase() ? t("project.deleteConfirm") : busy ? t("common.loading") : null }
          })
        ]
      },
      h("p", { className: "v-muted" }, t("project.deleteConfirm")),
      h(Field, { label: name }, h(TextInput, { value: confirm, onChange: setConfirm, autoFocus: true, ariaLabel: t("project.deleteConfirm") }))
    );
  }
  function ResizeHandle({ orientation, label, onStart, onReset }) {
    return h("div", {
      className: orientation === "vertical" ? "v-splitter" : "v-splitter-h",
      role: "separator",
      "aria-orientation": orientation,
      "aria-label": label,
      title: label,
      tabIndex: 0,
      onPointerDown: (event) => onStart(event),
      onDoubleClick: onReset,
      onKeyDown: (event) => {
        if (event.key === "Home") {
          event.preventDefault();
          onReset();
        }
      }
    }, h("i", null));
  }

  // src/client/plugin.tsx
  var PANEL_ID = "venery";
  function VeneryIcon() {
    return h(
      "svg",
      {
        viewBox: "0 0 24 24",
        width: 18,
        height: 18,
        fill: "none",
        stroke: "currentColor",
        "stroke-width": 1.6,
        "stroke-linecap": "round",
        "aria-hidden": true,
        style: { display: "block" }
      },
      h("circle", { cx: 12, cy: 12, r: 8.4, opacity: 0.45 }),
      h("circle", { cx: 12, cy: 12, r: 3.4 }),
      h("path", { d: "M12 1.8v3.2M12 19v3.2M1.8 12h3.2M19 12h3.2" }),
      h("path", { d: "M5 17.5c2.4-1 3-3.4 4.8-4 1.8-.6 2.4 1.4 4.4.2 1.6-1 2.2-2.8 3.8-3.6", stroke: "#fbbf24" })
    );
  }
  function createVeneryPlugin(React, ReactDOM) {
    bindReact(React, ReactDOM);
    return {
      inject: ["slots", "locale"],
      apply(rawCtx) {
        const ctx = rawCtx;
        let translate = makeTranslator(zh);
        const store = new UiStore();
        ctx.effect(() => {
          const style = document.createElement("style");
          style.dataset.venery = "v2";
          style.textContent = GLOBAL_CSS;
          document.head.appendChild(style);
          return () => style.remove();
        });
        ctx.effect(() => ctx.locale.register(NS, { zh, en }));
        ctx.effect(() => {
          const bound2 = ctx.locale.bind(NS);
          translate = (key, vars) => {
            let text = bound2(key);
            if (text === key) text = makeTranslator(zh)(key);
            if (vars !== void 0) {
              for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value));
            }
            return text;
          };
          return () => void 0;
        });
        const RootPanel = () => h(Root, { store, t: translate });
        const Icon = () => VeneryIcon();
        ctx.effect(() => ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({
          name: "sidebar.panellist",
          id: PANEL_ID,
          order: 20,
          locale: NS,
          label: () => translate("panel.label")
        }, Icon)));
        ctx.effect(() => ctx.slots.inject("main", () => ctx.slots.register({
          name: "main",
          key: PANEL_ID,
          locale: NS
        }, RootPanel)));
        ctx.effect(() => () => store.dispose());
      }
    };
  }

  // src/client/index.tsx
  function createClientPlugin(React, ReactDOM) {
    return createVeneryPlugin(React, ReactDOM);
  }
  return __toCommonJS(index_exports);
})();
