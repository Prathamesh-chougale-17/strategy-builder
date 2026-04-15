import pino, { type DestinationStream, type Logger, type LoggerOptions, type LevelWithSilent } from 'pino'

export interface ServiceLoggerOptions {
  service: string
  level: LevelWithSilent
  environment: string
  destination?: DestinationStream
}

export type AppLogger = Logger

export function createLogger(options: LoggerOptions, destination?: DestinationStream): Logger {
  return pino(options, destination)
}

export function createServiceLogger(options: ServiceLoggerOptions): Logger {
  return createLogger(
    {
      level: options.level,
      base: {
        service: options.service,
        environment: options.environment,
      },
      timestamp: pino.stdTimeFunctions.isoTime,
    },
    options.destination,
  )
}
