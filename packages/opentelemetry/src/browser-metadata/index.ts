import { capturedUrl } from '../urlPolicy.ts'
import type { BooleanAtom, Ext } from '@reatom/core'
import { featureControl } from '../feature.ts'
import { setBrowserMetadata } from '../browserCapture.ts'
import type { BrowserTelemetry } from '../captureEngine.ts'
import type { OtlpAttrValue } from '../toOtlpValue.ts'
export interface BrowserMetadataOptions {
  /**
   * Explicit document URL capture, omits query and fragment unless allowed by
   * the URL policy.
   */
  pageUrl?: boolean
  bundleId?: string
  gitHash?: string
  installationId?: string
  /** Overrides for browsers not recognized by the bounded native parser. */
  attributes?: Record<string, OtlpAttrValue>
}
/**
 * Stateless document metadata. No persistent storage or visitor identity.
 * `traffic.type` is a heuristic marker (bot/browser/unknown), not verified
 * identity. Override with `attributes` when the host has a stronger signal.
 */
export const withBrowserMetadata =
  (
    options: BrowserMetadataOptions = {},
  ): Ext<BrowserTelemetry, { browserMetadata: BooleanAtom }> =>
  (otel) => ({
    browserMetadata: featureControl(otel, 'browserMetadata', () => {
      if (typeof window === 'undefined' || typeof navigator === 'undefined')
        return { dispose() {} }
      const remove = setBrowserMetadata(otel, () => {
        const ua = navigator.userAgent.slice(0, 2048)
        const attrs: Record<string, OtlpAttrValue> = {
          'user_agent.original': ua,
          'traffic.type':
            navigator.webdriver ||
            /bot\b|crawler|spider|slurp|headlesschrome|lighthouse|pagespeed|facebookexternalhit|preview\b|curl\/|wget\//i.test(
              ua,
            )
              ? 'bot'
              : /Mozilla\/|Chrome\/|Safari\/|Firefox\/|Opera\//i.test(ua)
                ? 'browser'
                : 'unknown',
          'browser.language': navigator.language.slice(0, 64),
          'browser.mobile': /Mobile|Android|iPhone|iPad/.test(ua),
          'browser.viewport.width': window.innerWidth,
          'browser.viewport.height': window.innerHeight,
        }
        const brands = (
          navigator as Navigator & {
            userAgentData?: {
              brands?: Array<{ brand: string; version: string }>
            }
          }
        ).userAgentData?.brands
        if (brands)
          attrs['browser.brands'] = brands
            .slice(0, 10)
            .map(({ brand, version }) => ({
              brand: brand.slice(0, 64),
              version: version.slice(0, 32),
            }))
        for (const [token, name] of Object.entries({
          Edg: 'Edge',
          OPR: 'Opera',
          Firefox: 'Firefox',
          Chrome: 'Chrome',
          Version: 'Safari',
        })) {
          const version = new RegExp(token + '/([\\d.]+)').exec(ua)?.[1]
          if (version) {
            attrs['browser.name'] = name
            attrs['browser.version'] = version
            break
          }
        }
        const os = /Windows NT/.test(ua)
          ? 'Windows'
          : /Android/.test(ua)
            ? 'Android'
            : /iPhone|iPad/.test(ua)
              ? 'iOS'
              : /Mac OS X/.test(ua)
                ? 'macOS'
                : /Linux/.test(ua)
                  ? 'Linux'
                  : undefined
        if (os) attrs['browser.os'] = os
        if (options.pageUrl) {
          const url = capturedUrl(
            otel,
            new URL(window.location.href),
            'metadata',
          )
          if (url) attrs['page.url'] = url
        }
        for (const [key, value] of Object.entries({
          'service.bundle.id': options.bundleId,
          'service.git.hash': options.gitHash,
          'service.installation.id': options.installationId,
        }))
          if (value !== undefined) attrs[key] = value.slice(0, 256)
        return { ...attrs, ...options.attributes }
      })
      return { dispose: remove }
    }),
  })
