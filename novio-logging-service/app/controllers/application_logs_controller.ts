/* eslint-disable @typescript-eslint/explicit-function-return-type */
import type { HttpContext } from '@adonisjs/core/http';
import { ResponseBuilder } from '#helpers/response';
import { applicationLogApiValidator } from '#validators/services/application_log_validator';
import applicationLogProducer from '#producers/application_log_producer';
import { ServiceEnum } from '#contracts/enums/service';
import { LOG_RESPONSE_MESSAGES } from '#contracts/constants/constants';
import CommonHelper from '#helpers/common';
import { DateTime } from 'luxon';

export default class ApplicationLogsController {
  async store({ request }: HttpContext) {
    const payload = await applicationLogApiValidator.validate(request.all());

    const eventId = `${CommonHelper.uniqueString(16)}`;
    const producedAt = payload.producedAt || DateTime.now().toUTC().toISO();

    const kafkaPayload = {
      eventId,
      producedAt,
      service: ServiceEnum.ApplicationService,
      platform: payload.platform,
      level: payload.level,
      novioCode: payload.novioCode ?? '',
      identifier: payload.identifier,
      status: payload.status,
      errorMessage: payload.errorMessage ?? null,
      responseTime: payload.responseTime ?? 0,
      request: payload.request ?? {},
      response: payload.response ?? {},
      metadata: payload.metadata ?? {},
    };

    await applicationLogProducer.publishLog(kafkaPayload);

    return ResponseBuilder.ok({ eventId, queued: true }, LOG_RESPONSE_MESSAGES.APPLICATION_LOG_SUCCESS);
  }
}
