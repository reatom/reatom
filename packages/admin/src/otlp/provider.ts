import type { AdminMcpFilter } from '../mcp/types'
import type { OtlpProviderRecord } from './ingest'

/** Cursors are opaque provider-owned values, including the initial location. */
export interface OtlpProviderRequest {
  position: string
  direction: 'seek' | 'before' | 'after'
  limit: number
  filter: AdminMcpFilter
  signal: AbortSignal
}

export interface OtlpProviderPage {
  items: readonly OtlpProviderRecord[]
  before: string | null
  after: string | null
  total?: number
}

/** An injectable remote OTLP source; occurrence IDs must survive page overlap. */
export interface OtlpPaginatedProvider {
  initialPosition: string
  query(request: OtlpProviderRequest): Promise<OtlpProviderPage>
}
