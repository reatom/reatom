import type { AtomLike, Ext } from '@reatom/core'

import type { BrowserTelemetry } from './captureEngine.ts'
import { assertFeature, bindConsent } from './feature.ts'

export type ConsentSource = AtomLike<{
  diagnostics: boolean
  analytics?: boolean
}>

/** Bind an application-owned consent atom in the root that installs it. */
export const withConsent =
  <Source extends ConsentSource>(
    source: Source,
  ): Ext<BrowserTelemetry, { readonly consentSource: Source }> =>
  (otel) => {
    assertFeature(otel, 'consentSource')
    bindConsent(otel, source, (policy) => ({
      diagnostics: policy?.diagnostics === true,
      analytics: policy?.analytics === true,
    }))
    return { consentSource: source }
  }
