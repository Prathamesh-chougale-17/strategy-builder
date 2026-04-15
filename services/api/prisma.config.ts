import 'dotenv/config'
import { defineConfig } from 'prisma/config'

const defaultDatabaseUrl = 'postgresql://strategy_builder:strategy_builder@127.0.0.1:5433/strategy_builder'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? defaultDatabaseUrl,
  },
})
