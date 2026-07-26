import winston from 'winston';
import 'winston-daily-rotate-file';
import { AsyncLocalStorage } from 'async_hooks';

export const requestContext = new AsyncLocalStorage<{ requestId: string }>();

export enum LogLevel {
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
  DEBUG = 'debug',
}

const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.printf(({ timestamp, level, message, context, ...metadata }) => {
    const store = requestContext.getStore();
    const requestId = store?.requestId || 'SYSTEM';
    let msg = `[${timestamp}] [ReqID: ${requestId}] [${level.toUpperCase()}] [${context || 'Server'}]: ${message}`;
    const cleanMeta = { ...metadata };
    delete cleanMeta.stack;
    
    if (Object.keys(cleanMeta).length > 0) {
      msg += `\nDetails: ${JSON.stringify(cleanMeta, null, 2)}`;
    }
    if (metadata.stack) {
      msg += `\nStack: ${metadata.stack}`;
    }
    return msg;
  })
);

const winstonLogger = winston.createLogger({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  format: logFormat,
  transports: [
    new winston.transports.DailyRotateFile({
      filename: 'logs/error-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      level: 'error',
      maxSize: '20m',
      maxFiles: '14d',
    }),
    new winston.transports.DailyRotateFile({
      filename: 'logs/combined-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '14d',
    }),
  ],
});

// Always log to console during development or if explicitly requested
if (process.env.NODE_ENV !== 'production') {
  winstonLogger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      logFormat
    ),
  }));
}

export class Logger {
  private static parseDetails(context: string, details?: any) {
    const meta: any = { context };
    if (details instanceof Error) {
      meta.error = details.message;
      meta.stack = details.stack;
    } else if (typeof details === 'object' && details !== null) {
      Object.assign(meta, details);
    } else if (details !== undefined) {
      meta.details = details;
    }
    return meta;
  }

  public static info(context: string, message: string, details?: any) {
    winstonLogger.info(message, this.parseDetails(context, details));
  }

  public static warn(context: string, message: string, details?: any) {
    winstonLogger.warn(message, this.parseDetails(context, details));
  }

  public static error(context: string, message: string, details?: any) {
    winstonLogger.error(message, this.parseDetails(context, details));
  }

  public static debug(context: string, message: string, details?: any) {
    winstonLogger.debug(message, this.parseDetails(context, details));
  }
}
