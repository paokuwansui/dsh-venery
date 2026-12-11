/** Application error vocabulary shared by every Host layer. */

import type { AppError, ErrorCode } from '../../shared/protocol.js'

export class VeneryError extends Error implements AppError {
  readonly code: ErrorCode
  readonly details: Record<string, unknown> | undefined
  readonly retryable: boolean

  constructor(code: ErrorCode, message: string, details?: Record<string, unknown>, retryable = false) {
    super(message)
    this.name = 'VeneryError'
    this.code = code
    this.details = details
    this.retryable = retryable
  }
}

export function isVeneryError(error: unknown): error is VeneryError {
  return error instanceof VeneryError
}

export function asAppError(error: unknown): AppError {
  if (error instanceof VeneryError) {
    const base: AppError = { code: error.code, message: error.message, retryable: error.retryable }
    if (error.details !== undefined) base.details = error.details
    return base
  }
  const message = error instanceof Error ? error.message : String(error)
  return { code: 'INTERNAL', message, retryable: false }
}

export const notFound = (what: string, id: string): VeneryError =>
  new VeneryError('NOT_FOUND', `${what} 不存在：${id}`, { id })

export const conflict = (message: string, details?: Record<string, unknown>): VeneryError =>
  new VeneryError('CONFLICT', message, details)

export const forbidden = (message: string, details?: Record<string, unknown>): VeneryError =>
  new VeneryError('FORBIDDEN', message, details)

export const validation = (message: string, details?: Record<string, unknown>): VeneryError =>
  new VeneryError('VALIDATION', message, details)

export function assert(condition: unknown, error: VeneryError): asserts condition {
  if (!condition) throw error
}
