import crypto from 'crypto';
import Config from '@ioc:Adonis/Core/Config';
import { SpenseDecryptedDataType } from 'Contracts/types/Spense';
import { SpenseConfig } from './contract/types';
import UnProcessableException from 'App/Exceptions/UnProcessableException';

class SpenseCipher {
  public get apiKey(): SpenseConfig {
    return Config.get('spense');
  }

  public decryptAES(encryptedData: string): SpenseDecryptedDataType {
    try {
      const key = this.apiKey.spenseDecryptionKey;

      const decodedEncryptedData = Buffer.from(encryptedData, 'base64');
      const iv = decodedEncryptedData.subarray(0, 12);

      const encryptedBuffer = decodedEncryptedData.subarray(12, -16);
      const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(key, 'utf-8'), iv);
      const decryptedData = Buffer.concat([decipher.update(encryptedBuffer)]);

      return JSON.parse(decryptedData.toString('utf8'));
    } catch (error) {
      throw new UnProcessableException('Error in decrypting data');
    }
  }

  public encryptAES(data: string, key: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(key, 'utf-8'), iv);

    const encryptedData = Buffer.concat([cipher.update(data, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();

    return Buffer.concat([iv, encryptedData, tag]).toString('base64');
  }
}

export default new SpenseCipher();
