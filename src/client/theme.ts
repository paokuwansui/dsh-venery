/** Single source of truth for cockpit colors. Keep styles.ts variables in sync. */

export const VENERY_TOKENS = {
  bgVoid: '#02050a',
  bgHull: '#060d15',
  bgPanel: '#081520',
  bgPanelAlt: '#0b1c29',
  bgElevated: '#0e2232',
  bgInset: '#040b12',
  bgOverlay: 'rgba(4, 11, 18, 0.94)',
  lineSoft: 'rgba(100, 190, 226, 0.08)',
  line: 'rgba(100, 190, 226, 0.16)',
  lineStrong: 'rgba(66, 232, 255, 0.46)',
  accent: '#42e8ff',
  accentHot: '#7af6ff',
  accentDim: 'rgba(66, 232, 255, 0.10)',
  accentGlow: 'rgba(66, 232, 255, 0.24)',
  info: '#6c8cff',
  human: '#ff63d8',
  success: '#39e6a2',
  warning: '#ffb648',
  danger: '#ff5f7e',
  critical: '#ff3d68',
  task: '#b38cff',
  text: '#eaf8ff',
  text2: '#b6cedd',
  text3: '#7891a4',
  textDisabled: '#4b6070',
} as const

export const GRAPH_PALETTE = {
  canvasBackground: '#02060b',
  grid: 'rgba(66, 232, 255, 0.035)',
  gridMajor: 'rgba(66, 232, 255, 0.065)',
  nodeSurface: '#071521',
  nodeSurfaceHover: '#0a1d2b',
  nodeSurfaceSelected: '#0c2434',
  nodeBorder: 'rgba(100, 190, 226, 0.30)',
  nodeBorderHover: 'rgba(66, 232, 255, 0.70)',
  nodeText: '#eaf8ff',
  nodeTextMuted: '#7891a4',
  edgeDefault: 'rgba(108, 140, 255, 0.32)',
  edgeActive: '#42e8ff',
  edgeCandidate: '#ffb648',
  edgeKnown: '#39e6a2',
  edgeDead: '#ff5f7e',
  edgeBlocked: '#7891a4',
  selection: '#42e8ff',
  selectionGlow: 'rgba(66, 232, 255, 0.30)',
  overlaySurface: 'rgba(4, 11, 18, 0.92)',
} as const

export const ASSET_KIND_COLOR: Record<string, string> = {
  root: '#42e8ff', domain: '#58a6ff', ip: '#7c9bff', cidr: '#9b8cff', service: '#ffb648',
  url: '#39e6a2', endpoint: '#ff63d8', tech: '#8aa5b8', cert: '#d18cff', finding: '#ff5f7e',
  asset: '#8aa5b8', action: '#ffb648', task: '#b38cff',
}

export const EXPLORATION_STATUS_COLOR: Record<string, string> = {
  known: '#39e6a2', candidate: '#ffb648', active: '#42e8ff', dead: '#ff5f7e', blocked: '#8aa5b8',
}

export const ACTOR_COLORS: Record<string, string> = {
  human: '#ff63d8', commander: '#42e8ff', staff: '#6c8cff', specialist: '#39e6a2',
  qa: '#ffb648', system: '#7891a4',
}

export const SEVERITY_COLORS: Record<string, string> = {
  critical: '#ff3d68', high: '#ff7a5c', medium: '#ffb648', low: '#42e8ff', info: '#8aa5b8',
}

export const ROLE_COLORS: Record<string, string> = {
  recon: '#42e8ff', vuln: '#ffb648', exploit: '#ff5f7e', reverse: '#b38cff',
  privesc: '#ff63d8', lateral: '#6c8cff', report: '#39e6a2',
}
