import type { ErrorRequestHandler } from 'express';
import { ApiError } from '../utils/api-error';

function sanitizeDiagnosticText(value: string): string {
  return value
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"'`<>]+/gi, '[REDACTED_MONGODB_URI]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED_TOKEN]')
    .replace(/\b([A-Za-z][A-Za-z0-9_-]*(?:password|passwd|secret|token|credential|authorization|uri))\b\s*[:=]\s*["']?[^,\s"'`]+["']?/gi, '$1=[REDACTED]')
    .replace(/\b[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\b/g, '[REDACTED_JWT]');
}

export const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  if (error instanceof ApiError) {
    response.status(error.statusCode).json({
      error: { code: error.code, message: error.message },
    });
    return;
  }

  const diagnosticError = error instanceof Error ? error : new Error(String(error));
  console.error('Unhandled API error', {
    name: sanitizeDiagnosticText(diagnosticError.name),
    message: sanitizeDiagnosticText(diagnosticError.message),
    stack: sanitizeDiagnosticText(diagnosticError.stack ?? `${diagnosticError.name}: ${diagnosticError.message}`),
  });
  response.status(500).json({
    error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred.' },
  });
};
