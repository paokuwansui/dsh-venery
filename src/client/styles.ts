/** Global styles for the Venery cockpit. Dark sci-fi HUD palette, theme-independent. */

export const GLOBAL_CSS = `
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


/* ── v1.2 cockpit chrome: status strip, git trace lanes, frontier queue ── */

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

/* ── draggable cockpit splitters ── */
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


/* ── ARTEX-inspired exploration card graph ── */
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
.v-node-detail h4::before { content: "▸ "; color: var(--v-accent); }
@media (max-width: 1360px) {
  .v-graph-legend-panel { max-width: 220px; }
  .v-legend-stats { margin: 0 0 8px; padding: 6px 8px; border: 1px solid var(--v-line); border-radius: 4px; font-size: 11px; color: var(--v-text-2); background: rgba(4,12,20,.5); }
.v-legend-types { max-width: 200px; }
  .v-frontier { width: 210px; }
}
@media (max-width: 1080px) {
  .v-graph-legend-panel, .v-frontier, .v-graph-telemetry { display: none; }
}


/* ── cockpit frame, radar sweep, holo accents ── */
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


/* ── configurable appearance & settings controls ── */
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
textarea.v-textarea[aria-label="AI System 提示词"],
textarea.v-textarea[aria-label="AI User 提示词"],
textarea.v-textarea[aria-label="AI 反馈"] { height: 96px; min-height: 96px; }
textarea.v-textarea[aria-label$="默认提示词"] { height: 200px; min-height: 200px; }
.v-role-prompt-page .v-section-title { margin: 48px 0 21px; }
.v-prompt-box-field { margin-bottom: 30px; }
.v-environment-result .v-entity-refs { margin-top: 9px; }
.v-drawer input[type="color"] { width: 46px; height: 26px; padding: 1px; border: 1px solid var(--v-line);
  border-radius: 3px; background: rgba(4,12,20,0.9); cursor: pointer; }


/* ── centered graph inspector ── */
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

/* ── right panel findings / board split ── */
.v-right-split { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.v-right-section { display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
.v-board-section { min-height: 96px; }
.v-right-splitter { flex: none; height: 7px; margin: 0 6px; cursor: row-resize; display: flex; align-items: center; justify-content: center;
  touch-action: none; user-select: none; }
.v-right-splitter i { width: 44px; height: 2px; border-radius: 2px; opacity: 0.55;
  background: linear-gradient(90deg, transparent, var(--v-accent), transparent);
  box-shadow: 0 0 10px rgba(34, 211, 238, 0.35); transition: width .12s, opacity .12s; }
.v-right-splitter:hover i { width: 100px; opacity: 1; }


/* ── live trace dots ── */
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


/* ── centered trace/finding/board detail content ── */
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


/* ── asset inspector: top-right, never blocks the whole canvas ── */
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


/* ── cockpit polish: deeper HUD framing, quieter glows ── */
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


/* ── optional DSH theme inheritance (cockpit remains default) ── */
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



/* ── settings drawer: grouped navigation + content ── */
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

/* ── trace return-to-latest ── */
.v-trace-latest { position: absolute; right: 10px; bottom: 10px; z-index: 4; height: 28px; padding: 0 10px;
  border: 1px solid var(--v-line-strong); border-radius: 4px; background: rgba(4, 11, 18, .94);
  color: var(--v-accent); font: 600 11px var(--v-font-ui); cursor: pointer; box-shadow: var(--v-glow-accent); }

/* ── board timeline ── */
.v-board-timeline { position: relative; padding-left: 16px; }
.v-board-timeline::before { content: ""; position: absolute; left: 7px; top: 6px; bottom: 6px; width: 1px; background: var(--v-line); }
.v-board-card { position: relative; padding-left: 12px; }
.v-board-card::before { content: ""; position: absolute; left: -13px; top: 14px; width: 6px; height: 6px; border-radius: 50%;
  background: var(--v-accent); box-shadow: 0 0 8px var(--v-accent-glow); }
.v-board-card[data-human="true"] { background: rgba(255, 99, 216, 0.05); border-left: 2px solid var(--v-human); }
.v-board-card[data-human="true"]::before { background: var(--v-human); box-shadow: 0 0 8px rgba(255, 99, 216, .35); }
.v-board-card:hover { border-color: var(--v-line-strong); }

/* ── topbar breakpoints ── */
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


/* ── unified entity detail drawer ── */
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
`
