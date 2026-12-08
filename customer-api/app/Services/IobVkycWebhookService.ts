import Env from '@ioc:Adonis/Core/Env';
import AuthorizationException from 'App/Exceptions/AuthorizationException';
import IobVkycWebhookToken from 'App/Models/IobVkycWebhookToken';
import IobVkycWebhookQueue from 'App/Queues/IobVkycWebhookQueue';
import crypto from 'crypto';
import { DateTime } from 'luxon';

class IobVkycWebhookService {
  public async generateToken({
    clientId,
    clientSecret,
  }: {
    clientId: string;
    clientSecret: string;
  }): Promise<{ encryptedContent: string }> {
    const envClientId = Env.get('IOB_VKYC_WEBHOOK_CLIENT_ID');
    const envClientSecret = Env.get('IOB_VKYC_WEBHOOK_CLIENT_SECRET');

    if (clientId !== envClientId || clientSecret !== envClientSecret) {
      throw new AuthorizationException('Invalid client credentials');
    }

    const token = crypto.randomBytes(32).toString('hex');
    const refreshToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = DateTime.now().plus({ minutes: 30 });

    await IobVkycWebhookToken.create({
      token,
      expiresAt,
    });

    const tokenData = { token, type: 'bearer', tokenExpiry: expiresAt.toMillis().toString(), refreshToken };
    const encryptedContent = this.encryptData(JSON.stringify(tokenData));

    return {
      encryptedContent,
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public async handleWebhook(data: any): Promise<{ message: string; encryptedContent: string; success: boolean }> {
    try {
      await IobVkycWebhookQueue.send({
        encryptedWebhookPayload: data,
      });

      const encryptedContent = this.encryptData(JSON.stringify({ message: 'success' }));

      return {
        message: 'Success',
        encryptedContent,
        success: true,
      };
    } catch (error) {
      const encryptedContent = this.encryptData(JSON.stringify({ errorMsg: 'Error on webhook processing' }));
      return {
        message: 'Failed',
        encryptedContent,
        success: false,
      };
    }
  }

  private encryptData(data: string): string {
    const PBKDF2_ITERATIONS = 15000;
    const passphrase = Env.get('IOB_VKYC_WEBHOOK_PASSPHRASE');
    const salt = crypto.randomBytes(32);

    const key = crypto.pbkdf2Sync(passphrase, salt, PBKDF2_ITERATIONS, 32, 'sha256');
    const nonce = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce);
    const encrypted = Buffer.concat([cipher.update(data, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    const saltBase64 = salt.toString('base64');
    const nonceBase64 = nonce.toString('base64');
    const ciphertextBase64 = encrypted.toString('base64');
    const tagBase64 = tag.toString('base64');

    return `${saltBase64}:${nonceBase64}:${ciphertextBase64}:${tagBase64}`;
  }
}

export default new IobVkycWebhookService();
