import type { LoggerService } from '@nestjs/common';

const SENSITIVE_KEY =
  /authorization|cookie|otp|password|phone|token|secret|latitude|longitude|coordinate|deepLink/i;
const PHONE_LIKE_VALUE = /(?:\+?91[\s-]?)?[6-9]\d{9}/g;
const BEARER_VALUE = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;

export function redactForLog(value: unknown): unknown {
  if (typeof value === 'string') {
    return value
      .replace(PHONE_LIKE_VALUE, '[REDACTED_PHONE]')
      .replace(BEARER_VALUE, 'Bearer [REDACTED]');
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactForLog(item));
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactForLog(value.message),
      stack: redactForLog(value.stack),
    };
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, nestedValue]) => [
        key,
        SENSITIVE_KEY.test(key) ? '[REDACTED]' : redactForLog(nestedValue),
      ]),
    );
  }
  return value;
}

export class RedactingJsonLogger implements LoggerService {
  log(message: unknown, context?: string): void {
    this.write('info', message, context);
  }

  error(message: unknown, trace?: string, context?: string): void {
    this.write('error', message, context, trace);
  }

  warn(message: unknown, context?: string): void {
    this.write('warn', message, context);
  }

  debug(message: unknown, context?: string): void {
    this.write('debug', message, context);
  }

  verbose(message: unknown, context?: string): void {
    this.write('trace', message, context);
  }

  fatal(message: unknown, context?: string): void {
    this.write('fatal', message, context);
  }

  private write(
    level: string,
    message: unknown,
    context?: string,
    trace?: string,
  ): void {
    const entry = JSON.stringify({
      timestamp: new Date().toISOString(),
      level,
      context,
      message: redactForLog(message),
      ...(trace === undefined ? {} : { trace: redactForLog(trace) }),
    });

    if (level === 'error' || level === 'fatal') {
      console.error(entry);
      return;
    }
    console.log(entry);
  }
}
