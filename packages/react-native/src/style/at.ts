import { at as coreAt, type NestedKey } from '@umber-style/core'
import type { NativeStyleResult } from '../native'

/** The keys of `T`, of every member of a union. */
type KeyOf<T> = T extends object ? keyof T : never

/** The type of `K` in the members of `T` that have it. */
type ValueOf<T, K> = T extends object ? (K extends keyof T ? T[K] : never) : never

/**
 * `S` with `never` for each key, at any depth, that `T` does not have. A string is kept as it is, so that
 * the branded one that `em()` returns is not read as an object.
 */
type Exact<S, T> = S extends string
  ? S
  : S extends readonly unknown[]
    ? { [I in keyof S]: Exact<S[I], ValueOf<T, number>> }
    : S extends object
      ? {
          [K in keyof S]: K extends KeyOf<T>
            ? Exact<S[K], ValueOf<T, K>>
            : K extends symbol
              ? S[K]
              : never
        }
      : S

type NativeAt = <K extends NestedKey, S extends NativeStyleResult>(
  key: K,
  style: S & Exact<S, NativeStyleResult>
) => Record<K, S>

/**
 * `{ [key]: style }` typed so that it can be spread into a style, for a key that is computed:
 * `{ ...at(state('pressed'), { transform: [{ scale: 0.96 }] }) }`. `style` is checked as a style of the
 * platform and keeps its type.
 */
export const at = coreAt as unknown as NativeAt
