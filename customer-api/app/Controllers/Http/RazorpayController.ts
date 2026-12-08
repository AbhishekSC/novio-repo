import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RazorpayService from 'App/Services/RazorpayService';
import { RazorpayMidSourceEnum } from 'Contracts/enums/Razorpay';

export default class RazorpayController {
  public async tpvVerificationWebhook(ctx: HttpContextContract): Promise<void> {
    return this.handleWebhook(ctx, RazorpayMidSourceEnum.TPV_VERIFICATION);
  }

  public async upiIntentWebhook(ctx: HttpContextContract): Promise<void> {
    return this.handleWebhook(ctx, RazorpayMidSourceEnum.UPI_INTENT);
  }

  private async handleWebhook(
    { request, response }: HttpContextContract,
    source: RazorpayMidSourceEnum,
  ): Promise<void> {
    const signature = request.header('x-razorpay-signature');
    const rawBody = request.raw();

    if (!rawBody || !signature) {
      return response.badRequest({
        success: false,
        message: 'Invalid payload or missing signature',
      });
    }

    const isValid = RazorpayService.verifyWebhookSignature(rawBody, signature, source);

    if (!isValid) {
      return response.badRequest({
        success: false,
        message: 'Invalid signature',
      });
    }

    try {
      await RazorpayService.handleWebhook(rawBody, source);
      return response.ok({
        success: true,
      });
    } catch (error) {
      return response.internalServerError({
        success: false,
        message: 'Failed to process webhook',
      });
    }
  }
}
