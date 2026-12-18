/** Small shared UI primitives (no external component library). */

import type { ChangeEvent, KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, ReactNode } from 'react'
import { baseComponent, h, useEffect, useRef } from '../react.js'
import type { ButtonState } from '../store/selectors.js'
import type { Translator } from '../locales.js'

export interface ButtonProps {
  label: string
  onClick: () => void
  state?: ButtonState
  variant?: 'default' | 'primary' | 'danger' | 'ghost'
  active?: boolean
  title?: string
  type?: 'button' | 'submit'
  leadingIcon?: ReactNode
  iconOnly?: boolean
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  disabled?: boolean
  disabledReason?: string | null
  loadingLabel?: string
  auditTrigger?: boolean
}

export function Button({ label, onClick, state, variant = 'default', active = false, title, type = 'button', leadingIcon, iconOnly = false, size = 'md', loading = false, disabled = false, disabledReason = null, loadingLabel, auditTrigger = false }: ButtonProps): ReactNode {
  const enabled = (state?.enabled ?? true) && !disabled
  const visible = state?.visible ?? true
  if (!visible) return null
  const isLoading = loading || state?.loading === true
  const reason = disabledReason ?? state?.disabledReason ?? null
  const isDisabled = !enabled || isLoading
  return h('button', {
    type,
    className: 'v-btn',
    'data-variant': variant,
    'data-size': size,
    'data-active': active ? 'true' : undefined,
    'data-icon': iconOnly ? 'true' : undefined,
    'data-loading': isLoading ? 'true' : undefined,
    'data-audit-trigger': auditTrigger ? 'true' : undefined,
    title: reason !== null ? reason : (title ?? label),
    'aria-label': label,
    'aria-busy': isLoading ? 'true' : undefined,
    'aria-disabled': isDisabled,
    disabled: isDisabled,
    onClick: () => {
      if (!isDisabled) onClick()
    },
  },
  isLoading ? h('span', { className: 'v-btn-spinner', 'aria-hidden': 'true' }) : leadingIcon ?? null,
  isLoading ? h('span', null, loadingLabel ?? label) : (iconOnly ? null : h('span', null, label)))
}

export function Chip({ label, value, title }: { label: string; value: string | number; title?: string }): ReactNode {
  return h('span', { className: 'v-chip', title: title ?? label },
    h('strong', null, value), h('span', null, label))
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }): ReactNode {
  return h('label', { className: className === undefined ? 'v-field' : `v-field ${className}` }, h('span', null, label), children)
}

export interface TextInputProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  ariaLabel?: string
  onKeyDown?: (event: ReactKeyboardEvent<HTMLInputElement>) => void
  autoFocus?: boolean
  type?: string
  disabled?: boolean
}

export function TextInput(props: TextInputProps): ReactNode {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (props.autoFocus === true) ref.current?.focus()
  }, [props.autoFocus])
  return h('input', {
    ref,
    className: 'v-input',
    type: props.type ?? 'text',
    value: props.value,
    disabled: props.disabled === true,
    placeholder: props.placeholder ?? '',
    'aria-label': props.ariaLabel ?? props.placeholder ?? 'input',
    onChange: (event: ChangeEvent<HTMLInputElement>) => props.onChange(event.target.value),
    onKeyDown: props.onKeyDown,
  })
}

export interface TextAreaProps {
  className?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  ariaLabel?: string
  rows?: number
  onKeyDown?: (event: ReactKeyboardEvent<HTMLTextAreaElement>) => void
  autoFocus?: boolean
}

export function TextArea(props: TextAreaProps): ReactNode {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (props.autoFocus === true) ref.current?.focus()
  }, [props.autoFocus])
  return h('textarea', {
    ref,
    className: props.className === undefined ? 'v-textarea' : `v-textarea ${props.className}`,
    value: props.value,
    rows: props.rows ?? 3,
    placeholder: props.placeholder ?? '',
    'aria-label': props.ariaLabel ?? props.placeholder ?? 'textarea',
    onChange: (event: ChangeEvent<HTMLTextAreaElement>) => props.onChange(event.target.value),
    onKeyDown: props.onKeyDown,
  })
}

export function Select(props: {
  value: string
  options: Array<{ value: string; label: string }>
  onChange: (value: string) => void
  ariaLabel?: string
}): ReactNode {
  return h('select', {
    className: 'v-select',
    value: props.value,
    'aria-label': props.ariaLabel ?? 'select',
    onChange: (event: ChangeEvent<HTMLSelectElement>) => props.onChange(event.target.value),
  }, props.options.map((option) => h('option', { key: option.value, value: option.value }, option.label)))
}

export function Modal(props: {
  title: string
  children: ReactNode
  onClose: () => void
  wide?: boolean
  actions?: ReactNode
}): ReactNode {
  useEffect(() => {
    const handler = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') props.onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])
  return h('div', {
    className: 'v-modal-backdrop',
    role: 'presentation',
    onMouseDown: (event: ReactMouseEvent<HTMLDivElement>) => {
      if (event.target === event.currentTarget) props.onClose()
    },
  },
  h('div', {
    className: 'v-modal',
    'data-wide': props.wide === true ? 'true' : undefined,
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': props.title,
  },
  h('h3', null, props.title),
  props.children,
  h('div', { className: 'v-modal-actions' }, props.actions ?? null)))
}

export function Badge(props: { text: string; severity?: string; status?: string; title?: string }): ReactNode {
  return h('span', {
    className: 'v-badge',
    'data-severity': props.severity,
    'data-status': props.status,
    title: props.title ?? props.text,
  }, props.text)
}

export function SectionTitle({ text }: { text: string }): ReactNode {
  return h('div', { className: 'v-section-title' }, text)
}

export function Empty({ text }: { text: string }): ReactNode {
  return h('div', { className: 'v-empty' }, text)
}

export function statusText(t: Translator, status: string): string {
  const key = `status.${status}`
  return t(key as never)
}


type BoundaryBase = new (props: { children: ReactNode }) => {
  props: { children: ReactNode }
  state: { error: string | null }
  setState(state: { error: string | null }): void
  render(): ReactNode
}
let CachedBoundary: BoundaryBase | null = null

function boundaryClass(): BoundaryBase {
  if (CachedBoundary !== null) return CachedBoundary
  const Base = baseComponent() as unknown as BoundaryBase
  class Boundary extends Base {
    override state: { error: string | null } = { error: null }
    static getDerivedStateFromError(error: unknown): { error: string } {
      return { error: error instanceof Error ? error.message : String(error) }
    }
    override render(): ReactNode {
      if (this.state.error !== null) {
        return h('div', { className: 'v-error-box', role: 'alert' },
          h('strong', null, '此设置页渲染失败'),
          h('span', { className: 'v-muted' }, this.state.error),
          h('button', { type: 'button', className: 'v-btn', onClick: () => this.setState({ error: null }) }, '重试'))
      }
      return this.props.children
    }
  }
  CachedBoundary = Boundary
  return Boundary
}

export function ErrorBoundary({ children }: { children: ReactNode }): ReactNode {
  return h(boundaryClass(), null, children)
}
