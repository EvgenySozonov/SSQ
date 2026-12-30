export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const badRequest = (code: string, message: string, details?: unknown) =>
  new ApiError(400, code, message, details);
export const unauthorized = (code = 'unauthorized', message = 'Требуется вход') =>
  new ApiError(401, code, message);
export const forbidden = (code = 'forbidden', message = 'Недостаточно прав') =>
  new ApiError(403, code, message);
export const notFound = (code = 'not_found', message = 'Не найдено') =>
  new ApiError(404, code, message);
export const conflict = (code: string, message: string) => new ApiError(409, code, message);
