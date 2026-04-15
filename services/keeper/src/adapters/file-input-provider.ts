import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import type { AppLogger } from '@strategy-builder/logger'

import { StrategyInputBundleSchema, type StrategyInputBundle, type StrategyInputProvider } from '../inputs/types.js'

export interface FileInputProviderOptions {
  fixturePath: string
  logger: AppLogger
}

export function createFileInputProvider(options: FileInputProviderOptions): StrategyInputProvider {
  return {
    async loadInputs(): Promise<StrategyInputBundle> {
      const resolvedPath = resolve(process.cwd(), options.fixturePath)
      const rawFile = await readFile(resolvedPath, 'utf8')
      const payload = StrategyInputBundleSchema.parse(JSON.parse(rawFile) as unknown)

      options.logger.debug(
        {
          assetSnapshots: payload.assets.length,
          fixturePath: resolvedPath,
          metrics: payload.metrics.length,
          protocols: payload.protocols.length,
          quotes: payload.quotes.length,
        },
        'Loaded keeper input bundle from fixture file',
      )

      return payload
    },
  }
}
