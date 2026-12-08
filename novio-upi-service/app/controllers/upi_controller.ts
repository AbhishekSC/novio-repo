import type { HttpContext } from '@adonisjs/core/http';

import { type SuccessType } from '#types/core';
import { type UpiWebhookEncryptedPayloadType } from '#types/upi';
import UpiService, { type InitiateOliveUpiResponseType } from '#services/upi_service';
import { UpiWebhookRequestValidator } from '#validators/request/upi_webhook_request_validator';
import { RequestHeaderEnum } from '#contracts/enums/core';

export default class UpiController {
  public async consumeWebhook({ request }: HttpContext): Promise<SuccessType> {
    await UpiWebhookRequestValidator.validate(request.params());
    const payload = request.all();
    const { transactionId, urlType } = request.params();
    return UpiService.consumeWebhook(transactionId, payload as UpiWebhookEncryptedPayloadType, urlType);
  }

  public async initiate({ request }: HttpContext): Promise<InitiateOliveUpiResponseType> {
    const novioCode = request.header(RequestHeaderEnum.X_NOVIO_CODE) as string;
    return UpiService.initiate(novioCode);
  }

  public async OliveUpiEvent({ request }: HttpContext): Promise<SuccessType> {
    const novioCode = request.header(RequestHeaderEnum.X_NOVIO_CODE) as string;
    const eventData = request.all();
    return UpiService.OliveUpiEvent(novioCode, eventData);
  }
}
