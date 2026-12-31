import { type Metric, onCLS, onFCP, onINP, onLCP, onTTFB } from 'web-vitals'

import {
  initiators,
  limit,
  member,
  navigations,
  ratings,
  type Signal,
  slowMs,
  validStatus,
  vitals,
} from './protocol.ts'

type Report = (signal: Signal, startTime?: number) => void
export type Monitoring = (
  report: Report,
  isExport: (url: URL) => boolean,
) => () => void

// web-vitals has no unsubscribe. Keep its callbacks independent of client lifetimes.
const documents = new WeakMap<Document, Set<Report>>()
function subscribe(report: Report) {
  const listeners = documents.get(document)
  if (listeners) {
    listeners.add(report)
    return listeners
  }
  const group = new Set([report])
  documents.set(document, group)
  for (const observe of [onCLS, onFCP, onINP, onLCP, onTTFB]) {
    try {
      observe(({ name, value, rating }: Metric) => {
        if (member(vitals, name) && member(ratings, rating) && valid(value))
          group.forEach((send) => send(['w', name, value, rating]))
      })
    } catch {
      /* Partial browser support. */
    }
  }
  return group
}

const valid = (value: number) =>
  Number.isFinite(value) && value >= 0 && value <= limit

export function liteMonitoring(): Monitoring {
  return (report, isExport) => {
    const group = subscribe(report)
    const error = () => report(['x', 'window.error'])
    const rejection = () => report(['x', 'unhandledrejection'])
    window.addEventListener('error', error)
    window.addEventListener('unhandledrejection', rejection)
    const observers: PerformanceObserver[] = []
    function observe(
      type: 'navigation' | 'resource',
      read: (entry: PerformanceResourceTiming) => void,
    ) {
      try {
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries().slice(0, 100)) {
            if (entry.entryType === type && valid(entry.duration))
              read(entry as PerformanceResourceTiming)
          }
        })
        observer.observe({ type, buffered: type === 'navigation' })
        observers.push(observer)
      } catch {
        /* Unsupported entry type or no PerformanceObserver. */
      }
    }
    let recorded = false
    observe('navigation', (entry) => {
      const {
        type,
        duration,
        responseStart,
        domContentLoadedEventEnd: ready,
      } = entry as PerformanceNavigationTiming
      if (
        recorded ||
        !member(navigations, type) ||
        !valid(responseStart) ||
        !valid(ready)
      )
        return
      recorded = true
      report([
        'n',
        type,
        Math.round(duration),
        Math.round(responseStart),
        Math.round(ready),
      ])
    })
    observe('resource', (entry) => {
      const { duration, responseStatus, initiatorType, startTime, name } = entry
      const status = validStatus(responseStatus) ? responseStatus : 0
      if (
        (duration < slowMs && status < 400) ||
        !Number.isFinite(startTime) ||
        name.length > 8192
      )
        return
      try {
        const url = new URL(name)
        if (!/^https?:$/.test(url.protocol) || isExport(url)) return
      } catch {
        return
      }
      report(
        [
          'r',
          member(initiators, initiatorType) ? initiatorType : 'other',
          Math.round(duration),
          status,
        ],
        startTime,
      )
    })
    return () => {
      group.delete(report)
      window.removeEventListener('error', error)
      window.removeEventListener('unhandledrejection', rejection)
      observers.forEach((observer) => observer.disconnect())
    }
  }
}
