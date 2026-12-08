/* eslint-disable @typescript-eslint/explicit-function-return-type */
import { healthChecks } from '#start/health';
import { ResponseBuilder } from '#helpers/response';
import ServiceUnavailableException from '#exceptions/service_unavailable_exception';

export default class HealthChecksController {
  async live() {
    return ResponseBuilder.ok({ success: true });
  }

  async ready() {
    const report = await healthChecks.run();
    if (report.isHealthy) {
      return ResponseBuilder.ok(report);
    }

    throw new ServiceUnavailableException(
      'Service Unavailable',
      'E_SERVICE_UNAVAILABLE',
      report as Record<string, unknown>,
    );
  }
}
