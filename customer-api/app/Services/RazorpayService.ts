import { RazorpayWebhookPayloadType } from 'App/Libraries/RazorPay/contracts';
import RazorpayWebhookQueue from 'App/Queues/RazorpayWebhookQueue';
import { RazorpayMidSourceEnum } from 'Contracts/enums/Razorpay';
import razorpayConfig from '../../config/razorpay';
import crypto from 'crypto';

class RazorpayService {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public verifyWebhookSignature(rawBody: any, signature: string, razorpayMidSource: RazorpayMidSourceEnum): boolean {
    const rawBodyString = typeof rawBody === 'string' ? rawBody : rawBody.toString();

    const expectedSignature = crypto
      .createHmac('sha256', razorpayConfig[razorpayMidSource].webhookSecret)
      .update(rawBodyString)
      .digest('hex');

    const sigBuffer = Buffer.from(signature, 'utf-8');
    const expectedBuffer = Buffer.from(expectedSignature, 'utf-8');

    return sigBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(expectedBuffer, sigBuffer);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public async handleWebhook(rawBody: string | Buffer, source: RazorpayMidSourceEnum): Promise<void> {
    const payload: RazorpayWebhookPayloadType = JSON.parse(
      Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : rawBody,
    );

    await RazorpayWebhookQueue.send(payload, source);
  }
}

export default new RazorpayService();
