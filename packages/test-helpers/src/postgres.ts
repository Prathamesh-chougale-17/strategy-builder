export function buildTestDatabaseUrl(overrides?: Partial<{
  host: string
  port: number
  database: string
  user: string
  password: string
}>): string {
  const config = {
    host: overrides?.host ?? '127.0.0.1',
    port: overrides?.port ?? 5433,
    database: overrides?.database ?? 'strategy_builder',
    user: overrides?.user ?? 'strategy_builder',
    password: overrides?.password ?? 'strategy_builder',
  }

  return `postgresql://${config.user}:${config.password}@${config.host}:${config.port}/${config.database}`
}
