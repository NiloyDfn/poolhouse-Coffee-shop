/**
 * A single error type carrying an HTTP status, a stable machine code and
 * optional per-field messages, so every endpoint answers in the same shape.
 */
export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields || null
  }

  toJSON() {
    return {
      ok: false,
      error: {
        code: this.code,
        message: this.message,
        ...(this.fields ? { fields: this.fields } : {}),
      },
    }
  }
}

export const badRequest = (message, fields) =>
  new ApiError(400, 'invalid_request', message, fields)

export const notFound = (message = 'Order not found.') =>
  new ApiError(404, 'not_found', message)

export const unauthorized = (message = 'Not authorised.') =>
  new ApiError(401, 'unauthorized', message)

export const tooMany = (message = 'Too many requests — please wait a moment and try again.') =>
  new ApiError(429, 'rate_limited', message)

export const serverError = (message = 'Something went wrong on our side.') =>
  new ApiError(500, 'server_error', message)
