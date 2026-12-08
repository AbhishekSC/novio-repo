import crypto from 'crypto';
import Config from '@ioc:Adonis/Core/Config';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import { DcbSpenseDecryptedDataType } from 'Contracts/types/DcbSpense';
import { DcbSpenseConfig } from '../contract/types';

const PBKDF2_ITERATIONS = 50;
const PBKDF2_KEY_LENGTH = 32;
const SALT_LENGTH = 20;
const IV_LENGTH = 12;
const GCM_TAG_LENGTH = 16;

export type RequestEncryptResponseType = {
  encrypted: string;
};

class DcbEncryptionDecryption {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public bufferToBase64(buffer: any): string {
    return Buffer.from(buffer).toString('base64');
  }

  public base64ToBuffer(base64: string): Uint8Array {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }

  private get s2sAesKey(): string {
    return this.apiKey.dcbS2sAesKey;
  }

  private derivePbkdf2Key(salt: Uint8Array): Uint8Array {
    const derived = crypto.pbkdf2Sync(this.s2sAesKey, salt, PBKDF2_ITERATIONS, PBKDF2_KEY_LENGTH, 'sha512');
    return new Uint8Array(derived);
  }

  private concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
    const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const merged = new Uint8Array(totalLength);
    let offset = 0;

    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }

    return merged;
  }

  private encryptAesV2(data: string): string {
    const salt = new Uint8Array(crypto.randomBytes(SALT_LENGTH));
    const key = this.derivePbkdf2Key(salt);
    const iv = new Uint8Array(crypto.randomBytes(IV_LENGTH));
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const cipherTextPart = new Uint8Array(cipher.update(data, 'utf8'));
    const cipherFinalPart = new Uint8Array(cipher.final());
    const cipherText = this.concatUint8Arrays([cipherTextPart, cipherFinalPart]);
    const authTag = new Uint8Array(cipher.getAuthTag());

    const encryptedPayload = this.concatUint8Arrays([salt, iv, cipherText, authTag]);
    return Buffer.from(encryptedPayload).toString('base64');
  }

  private decryptAesV2(encrypted: string): string {
    const buffer = this.base64ToBuffer(encrypted);
    if (buffer.length <= SALT_LENGTH + IV_LENGTH + GCM_TAG_LENGTH) {
      throw new Error('Invalid encrypted payload');
    }

    const salt = new Uint8Array(buffer.subarray(0, SALT_LENGTH));
    const iv = new Uint8Array(buffer.subarray(SALT_LENGTH, SALT_LENGTH + IV_LENGTH));
    const authTag = new Uint8Array(buffer.subarray(buffer.length - GCM_TAG_LENGTH));
    const cipherText = new Uint8Array(buffer.subarray(SALT_LENGTH + IV_LENGTH, buffer.length - GCM_TAG_LENGTH));
    const key = this.derivePbkdf2Key(salt);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);

    const decipherTextPart = new Uint8Array(decipher.update(cipherText));
    const decipherFinalPart = new Uint8Array(decipher.final());
    const decrypted = this.concatUint8Arrays([decipherTextPart, decipherFinalPart]);

    return new TextDecoder().decode(decrypted);
  }

  public async requestEncrypt(body: Record<string, unknown>): Promise<RequestEncryptResponseType> {
    return {
      encrypted: this.encryptAesV2(JSON.stringify(body)),
    };
  }

  public async decryptS2SResponse(encrypted: string): Promise<string> {
    return this.decryptAesV2(encrypted);
  }

  public decryptWebhook(encryptedData: string): DcbSpenseDecryptedDataType {
    try {
      const key = this.apiKey.dcbWebhookDecryptionKey;
      const decodedEncryptedData = Buffer.from(encryptedData, 'base64');
      const iv = decodedEncryptedData.subarray(0, 12);
      const encryptedBuffer = decodedEncryptedData.subarray(12, -16);
      const authTag = decodedEncryptedData.subarray(-16);

      const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(key, 'utf-8'), iv);
      decipher.setAuthTag(authTag);
      const decryptedData = Buffer.concat([decipher.update(encryptedBuffer), decipher.final()]);

      return JSON.parse(decryptedData.toString('utf8')) as DcbSpenseDecryptedDataType;
    } catch (error) {
      throw new UnProcessableException('Error in decrypting data');
    }
  }

  public get apiKey(): DcbSpenseConfig {
    return Config.get('dcbSpense');
  }
}

export default new DcbEncryptionDecryption();
