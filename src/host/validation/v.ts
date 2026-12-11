/**
 * Minimal strict runtime validator.
 *
 * The plugin ships with zero runtime dependencies, so boundary validation uses
 * this small combinator library instead of an external schema package. Its
 * contract mirrors the one the specification assigns to the validation layer:
 * unknown keys are rejected, failures carry a field path, and defaults only
 * apply to absent values.
 */

export class ValidationError extends Error {
  readonly path: string

  constructor(path: string, message: string) {
    super(path.length > 0 ? `${path}: ${message}` : message)
    this.name = 'ValidationError'
    this.path = path
  }
}

export interface Schema<T> {
  readonly isOptional: boolean
  readonly hasDefault: boolean
  readonly defaultValue: T | undefined
  parse(input: unknown, path: string): T
  optional(): Schema<T | undefined>
  nullable(): Schema<T | null>
  default(value: T): Schema<T>
  describe(): string
}

type OptionalSchema<T> = Schema<T | undefined>

class SchemaImpl<T> implements Schema<T> {
  readonly isOptional: boolean
  readonly hasDefault: boolean
  readonly defaultValue: T | undefined
  private readonly parseValue: (input: unknown, path: string) => T
  private readonly label: string

  constructor(
    label: string,
    parseValue: (input: unknown, path: string) => T,
    options: { optional?: boolean; hasDefault?: boolean; defaultValue?: T } = {},
  ) {
    this.label = label
    this.parseValue = parseValue
    this.isOptional = options.optional === true
    this.hasDefault = options.hasDefault === true
    this.defaultValue = options.defaultValue
  }

  parse(input: unknown, path: string): T {
    if (input === undefined) {
      if (this.hasDefault) return this.defaultValue as T
      if (this.isOptional) return undefined as T
      throw new ValidationError(path, `缺少必填字段（${this.label}）`)
    }
    return this.parseValue(input, path)
  }

  optional(): Schema<T | undefined> {
    return new SchemaImpl<T | undefined>(this.label, (input, path) => this.parse(input, path), { optional: true })
  }

  nullable(): Schema<T | null> {
    return new SchemaImpl<T | null>(this.label, (input, path) => {
      if (input === null) return null
      return this.parse(input, path)
    })
  }

  default(value: T): Schema<T> {
    return new SchemaImpl<T>(this.label, (input, path) => this.parse(input, path), { hasDefault: true, defaultValue: value })
  }

  describe(): string {
    return this.label
  }
}

function fail(path: string, expected: string, input: unknown): never {
  const actual = input === null ? 'null' : Array.isArray(input) ? 'array' : typeof input
  throw new ValidationError(path, `期望 ${expected}，收到 ${actual}`)
}

export function str(options: { min?: number; max?: number; trim?: boolean; pattern?: RegExp } = {}): Schema<string> {
  return new SchemaImpl<string>('string', (input, path) => {
    if (typeof input !== 'string') fail(path, 'string', input)
    const value = options.trim === false ? input : input.trim()
    if (options.min !== undefined && value.length < options.min) {
      throw new ValidationError(path, `至少 ${options.min} 个字符`)
    }
    if (options.max !== undefined && value.length > options.max) {
      throw new ValidationError(path, `最多 ${options.max} 个字符`)
    }
    if (options.pattern !== undefined && !options.pattern.test(value)) {
      throw new ValidationError(path, `格式不合法`)
    }
    return value
  })
}

export function int(options: { min?: number; max?: number } = {}): Schema<number> {
  return new SchemaImpl<number>('integer', (input, path) => {
    if (typeof input !== 'number' || !Number.isInteger(input)) fail(path, 'integer', input)
    if (options.min !== undefined && input < options.min) throw new ValidationError(path, `不得小于 ${options.min}`)
    if (options.max !== undefined && input > options.max) throw new ValidationError(path, `不得大于 ${options.max}`)
    return input
  })
}

export function num(options: { min?: number; max?: number } = {}): Schema<number> {
  return new SchemaImpl<number>('number', (input, path) => {
    if (typeof input !== 'number' || !Number.isFinite(input)) fail(path, 'number', input)
    if (options.min !== undefined && input < options.min) throw new ValidationError(path, `不得小于 ${options.min}`)
    if (options.max !== undefined && input > options.max) throw new ValidationError(path, `不得大于 ${options.max}`)
    return input
  })
}

export function bool(): Schema<boolean> {
  return new SchemaImpl<boolean>('boolean', (input, path) => {
    if (typeof input !== 'boolean') fail(path, 'boolean', input)
    return input
  })
}

export function literal<T extends string | number | boolean | null>(value: T): Schema<T> {
  return new SchemaImpl<T>(`literal ${String(value)}`, (input, path) => {
    if (input !== value) fail(path, String(value), input)
    return value
  })
}

export function oneOf<const T extends readonly (string | number)[]>(values: T): Schema<T[number]> {
  return new SchemaImpl<T[number]>(`one of ${values.join('|')}`, (input, path) => {
    if (typeof input !== 'string' && typeof input !== 'number') fail(path, values.join('|'), input)
    if (!(values as readonly (string | number)[]).includes(input)) {
      throw new ValidationError(path, `必须是 ${values.join(' | ')} 之一`)
    }
    return input as T[number]
  })
}

export function arr<T>(item: Schema<T>, options: { min?: number; max?: number } = {}): Schema<T[]> {
  return new SchemaImpl<T[]>('array', (input, path) => {
    if (!Array.isArray(input)) fail(path, 'array', input)
    if (options.min !== undefined && input.length < options.min) throw new ValidationError(path, `至少 ${options.min} 项`)
    if (options.max !== undefined && input.length > options.max) throw new ValidationError(path, `最多 ${options.max} 项`)
    return input.map((value, index) => item.parse(value, `${path}[${index}]`))
  })
}

export function record<T>(value: Schema<T>): Schema<Record<string, T>> {
  return new SchemaImpl<Record<string, T>>('record', (input, path) => {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) fail(path, 'object', input)
    const output: Record<string, T> = {}
    for (const [key, raw] of Object.entries(input as Record<string, unknown>)) {
      output[key] = value.parse(raw, path.length > 0 ? `${path}.${key}` : key)
    }
    return output
  })
}

export function unknown(): Schema<unknown> {
  return new SchemaImpl<unknown>('unknown', (input) => input)
}

type Shape = Record<string, Schema<unknown>>

export type InferShape<S extends Shape> = {
  [K in keyof S]: S[K] extends Schema<infer T> ? T : never
}

export function obj<S extends Shape>(shape: S): Schema<InferShape<S>> {
  return new SchemaImpl<InferShape<S>>('object', (input, path) => {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) fail(path, 'object', input)
    const raw = input as Record<string, unknown>
    for (const key of Object.keys(raw)) {
      if (!Object.hasOwn(shape, key)) {
        throw new ValidationError(path.length > 0 ? `${path}.${key}` : key, '未知字段被拒绝')
      }
    }
    const output: Record<string, unknown> = {}
    for (const key of Object.keys(shape)) {
      const field = shape[key] as Schema<unknown>
      const child = path.length > 0 ? `${path}.${key}` : key
      if (!Object.hasOwn(raw, key) || raw[key] === undefined) {
        if (field.hasDefault) output[key] = field.parse(undefined, child)
        else if (field.isOptional) continue
        else throw new ValidationError(child, '缺少必填字段')
      } else {
        output[key] = field.parse(raw[key], child)
      }
    }
    return output as InferShape<S>
  })
}

/** Loose object schema for opaque third-party structures (e.g. settings patches). */
export function openObject(): Schema<Record<string, unknown>> {
  return new SchemaImpl<Record<string, unknown>>('object', (input, path) => {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) fail(path, 'object', input)
    return { ...(input as Record<string, unknown>) }
  })
}

export function stringArray(options: { max?: number } = {}): Schema<string[]> {
  return arr(str({ min: 1 }), options)
}

export function parseOrThrow<T>(schema: Schema<T>, input: unknown): T {
  return schema.parse(input, '')
}

export type { OptionalSchema }
