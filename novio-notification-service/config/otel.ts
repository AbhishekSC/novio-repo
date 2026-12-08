import { defineConfig, destinations } from '@adonisjs/otel';

export default defineConfig({
  /**
   * The service name appears in your telemetry backend
   */
  serviceName: process.env.PROJECT_NAME || 'novio-notification-service',

  /**
   * Route telemetry to an OpenTelemetry Collector or compatible backend.
   * Exporters use OTLP/HTTP, so the default points at the HTTP port (4318).
   * SigNoz Cloud additionally requires the `signoz-ingestion-key` header.
   */
  destinations: {
    primary: destinations.otlp({
      endpoint: process.env.OTEL_EXPORTER_OTLP_ENDPOINT || 'http://localhost:4318',
      signals: ['traces', 'metrics', 'logs'],
      headers: {
        ...(process.env.OTEL_EXPORTER_OTLP_HEADERS && {
          'signoz-ingestion-key': process.env.OTEL_EXPORTER_OTLP_HEADERS,
        }),
      },
    }),
  },
});
