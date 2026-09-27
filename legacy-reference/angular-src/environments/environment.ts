/**
 * Development Environment Configuration
 * This file is AUTO-GENERATED from .env.local
 * DO NOT EDIT - Run "pnpm start" to regenerate
 */

export const environment = {
  production: false,
  gbifApiUrl: 'https://api.gbif.org/v1',
  enableDebugLogging: true,
  enablePerformanceMonitoring: true,
  enableAnalytics: false,
  cacheEnabled: true,
  cacheTTL: 7 * 24 * 60 * 60 * 1000,
  cacheMaxSize: 50 * 1024 * 1024,
  cacheMaxEntries: 100,
  rateLimitEnabled: true,
  maxRequestsPerMinute: 300,
  maxRequestsPerHour: 10000,
  enableWebWorkers: true,
  maxWebWorkers: 6,
  dataLoadingBatchSize: 1000,
  dataLoadingProgressiveStages: 5,
  sentryDsn: '',
  sentryEnvironment: 'development',
  sentryTracesSampleRate: 1.0,
  sentryEnabled: false,
  googleAnalyticsId: '',
  analyticsEnabled: false,
  supabaseUrl: '',
  supabaseAnonKey: '',
  version: '1.0.0-dev',
  cacheVersion: '1.0.0',
  buildDate: '2026-09-27T01:24:14.342Z',
} as const;

export type Environment = typeof environment;
