import type { DatabaseReadiness } from '../plugins/database.js'

export interface HealthResponse {
  service: string
  status: 'ready' | 'not_ready'
  timestamp: string
  uptimeSeconds: number
  checks: {
    database: DatabaseReadiness
  }
}
