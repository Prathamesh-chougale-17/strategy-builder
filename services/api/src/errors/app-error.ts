export interface ErrorDetail {
  path: string
  code: string
  message: string
}

export class AppError extends Error {
  public readonly code: string
  public readonly details: ErrorDetail[] | undefined
  public readonly statusCode: number

  public constructor(statusCode: number, code: string, message: string, details?: ErrorDetail[]) {
    super(message)
    this.name = 'AppError'
    this.statusCode = statusCode
    this.code = code
    this.details = details
  }
}

export class NotFoundError extends AppError {
  public constructor(message: string) {
    super(404, 'NOT_FOUND', message)
    this.name = 'NotFoundError'
  }
}

export class ConflictError extends AppError {
  public constructor(message: string, details?: ErrorDetail[]) {
    super(409, 'CONFLICT', message, details)
    this.name = 'ConflictError'
  }
}

export class RequestValidationError extends AppError {
  public constructor(message: string, details: ErrorDetail[]) {
    super(400, 'VALIDATION_ERROR', message, details)
    this.name = 'RequestValidationError'
  }
}
