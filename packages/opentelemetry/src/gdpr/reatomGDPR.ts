import {
  type Atom,
  atom,
  type Ext,
  type FormAtom,
  reatomForm,
  withLocalStorage,
} from '@reatom/core'

import type { BrowserTelemetry } from '../captureEngine.ts'
import { assertFeature, bindConsent, preflightConsent } from '../feature.ts'
import { internalName } from '../internalName.ts'

export const DEFAULT_GDPR_CATEGORIES = {
  diagnostics: false,
  analytics: false,
  marketing: false,
} as const

export type GdprCategories = {
  diagnostics: boolean
  analytics: boolean
  marketing: boolean
}

export type GdprFormState<
  Categories extends Record<string, boolean> = GdprCategories,
> = {
  [Key in keyof Categories]: boolean
}

export type GdprConsentSnapshot<
  Categories extends Record<string, boolean> = GdprCategories,
> = {
  submitted: true
  categories: GdprFormState<Categories>
}

const persistKeyOf = (name: string, persist: boolean | string): string =>
  typeof persist === 'string' ? persist : `reatom.gdpr.${name}`

export interface ReatomGDPROptions<
  Categories extends Record<string, boolean> = GdprCategories,
> {
  name?: string
  categories?: Categories
  persist?: boolean | string
}

export type ReatomGDPR<
  Categories extends Record<string, boolean> = GdprCategories,
> = FormAtom<GdprFormState<Categories>, undefined, void, []> & {
  /**
   * Last submitted categories. Live `fields.*` are a draft until `submit`.
   * After submit, `snapshot().categories` has a boolean for every category.
   * Analytics must read this atom, not the checkboxes. Persist restores it.
   */
  snapshot: Atom<GdprConsentSnapshot<Categories> | null>
}

/** Consent fields are drafts; only submit updates the persisted snapshot. */
export const reatomGDPR = <
  Categories extends Record<string, boolean> = GdprCategories,
>(
  options: ReatomGDPROptions<Categories> = {},
): ReatomGDPR<Categories> => {
  const name = options.name ?? 'consent'
  const persist = options.persist ?? true
  const persistKey = persist === false ? undefined : persistKeyOf(name, persist)
  const schema = {
    ...(options.categories ?? DEFAULT_GDPR_CATEGORIES),
  } as GdprFormState<Categories>
  type Snapshot = GdprConsentSnapshot<Categories> | null
  const snapshot = atom<Snapshot>(null, `${name}.snapshot`)
  if (persistKey) {
    snapshot.extend(
      withLocalStorage({
        key: persistKey,
        fromSnapshot(data: unknown): Snapshot {
          if (
            !data ||
            typeof data !== 'object' ||
            !('submitted' in data) ||
            data.submitted !== true ||
            !('categories' in data)
          )
            return null
          const stored = data.categories
          if (!stored || typeof stored !== 'object' || Array.isArray(stored))
            return null
          if (Object.values(stored).some((value) => typeof value !== 'boolean'))
            return null
          // A new category needs its own grant, even with a checked draft default.
          const categories = Object.fromEntries(
            Object.keys(schema).map((key) => [
              key,
              Object.hasOwn(stored, key) &&
                (stored as Record<string, unknown>)[key] === true,
            ]),
          ) as GdprFormState<Categories>
          return { submitted: true, categories }
        },
      }),
    )
  }
  const initial = snapshot()?.categories ?? schema

  const form = reatomForm(initial, {
    name,
    onSubmit: (categories) => {
      const submitted = categories as GdprFormState<Categories>
      snapshot.set({ submitted: true, categories: submitted })
    },
  })

  const consentForm: ReatomGDPR<Categories> = Object.assign(form, { snapshot })
  return consentForm
}

/** Attach a submitted consent policy before installing collectors or capturing. */
export const withGDPR =
  <Categories extends Record<string, boolean> = GdprCategories>(
    options: ReatomGDPROptions<Categories> | ReatomGDPR<Categories> = {},
  ): Ext<BrowserTelemetry, { gdpr: ReatomGDPR<Categories> }> =>
  (otel) => {
    assertFeature(otel, 'gdpr')
    preflightConsent(otel)
    const shared = typeof options === 'function'
    const offered = shared
      ? Object.keys(options.fields)
      : Object.keys(options.categories ?? DEFAULT_GDPR_CATEGORIES)
    const denied = Object.fromEntries(offered.map((key) => [key, false]))
    otel.set((state) => ({ ...state, consent: denied }))
    const gdpr = shared
      ? options
      : reatomGDPR({
          ...options,
          name: internalName(otel.instanceName, options.name ?? 'gdpr'),
          persist:
            options.persist === false
              ? false
              : typeof options.persist === 'string'
                ? options.persist
                : persistKeyOf(options.name ?? 'consent', true),
        })
    bindConsent(
      otel,
      gdpr.snapshot,
      (snapshot) => snapshot?.categories ?? denied,
    )
    return { gdpr }
  }
