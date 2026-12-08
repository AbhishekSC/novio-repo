import razorpayConfig from '../../../../config/razorpay';
import crypto from 'crypto';
import { RazorpayMidSourceEnum } from 'Contracts/enums/Razorpay';

export default class VerifySignatureService {
  constructor(private source: RazorpayMidSourceEnum) {}

  public get keySecret(): string {
    return razorpayConfig[this.source].keySecret;
  }

  public get webhookSecret(): string {
    return razorpayConfig[this.source].webhookSecret;
  }

  public verifyPaymentSignature(data: { orderId: string; paymentId: string; signature: string }): boolean {
    const { orderId, paymentId, signature } = data;

    const body = `${orderId}|${paymentId}`;
    const expectedSignature = crypto.createHmac('sha256', this.keySecret).update(body).digest('hex');

    const expected = new Uint8Array(Buffer.from(expectedSignature));
    const actual = new Uint8Array(Buffer.from(signature));

    if (expected.length !== actual.length) {
      return false;
    }

    return crypto.timingSafeEqual(expected, actual);
  }

  public verifyWebhookSignature(webhookBody: string, webhookSignature: string): boolean {
    const expectedSignature = crypto.createHmac('sha256', this.webhookSecret).update(webhookBody).digest('hex');

    const expected = new Uint8Array(Buffer.from(expectedSignature));
    const actual = new Uint8Array(Buffer.from(webhookSignature));

    if (expected.length !== actual.length) {
      return false;
    }

    return crypto.timingSafeEqual(expected, actual);
  }
}
