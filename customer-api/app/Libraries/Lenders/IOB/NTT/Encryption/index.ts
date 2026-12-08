import Env from '@ioc:Adonis/Core/Env';
import crypto from 'crypto';

export default class EncryptionService {
  private static readonly pswdIterations = 65536;

  private static readonly keySize = 256;

  private static readonly ivBytes = Buffer.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);

  private static get encryptionKey(): string {
    return Env.get('IOB_NTT_ENCRYPTION_KEY', '');
  }

  private static get decryptionKey(): string {
    return Env.get('IOB_NTT_DECRYPTION_KEY', '');
  }

  public static encrypt(plainText: string): string {
    try {
      const saltBytes = Buffer.from(this.encryptionKey, 'utf8');
      const derivedKey = crypto.pbkdf2Sync(
        this.encryptionKey,
        saltBytes,
        this.pswdIterations,
        this.keySize / 8,
        'sha512',
      );
      const cipher = crypto.createCipheriv('aes-256-cbc', derivedKey, this.ivBytes);
      const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
      return encrypted.toString('hex');
    } catch (error) {
      throw new Error('Exception while encrypting data: ' + error);
    }
  }

  public static decrypt(encryptedText: string): string {
    try {
      const saltBytes = Buffer.from(this.decryptionKey, 'utf8');
      const encryptedTextBytes = Buffer.from(encryptedText, 'hex');
      const derivedKey = crypto.pbkdf2Sync(
        this.decryptionKey,
        saltBytes,
        this.pswdIterations,
        this.keySize / 8,
        'sha512',
      );
      const decipher = crypto.createDecipheriv('aes-256-cbc', derivedKey, this.ivBytes);
      const decrypted = Buffer.concat([decipher.update(encryptedTextBytes), decipher.final()]);
      return decrypted.toString('utf8');
    } catch (error) {
      throw new Error('Exception while decrypting data: ' + error);
    }
  }

  public static byteToHex(buffer: Buffer): string {
    return buffer.toString('hex').toUpperCase();
  }

  public static hexToByteArray(hex: string): Buffer {
    return Buffer.from(hex, 'hex');
  }

  private static encodeWithHMACSHA512(text: string, key: string): Buffer {
    return crypto.createHmac('sha512', Buffer.from(key, 'utf8')).update(text, 'utf8').digest();
  }

  public static generateSignature(hashKey: string, params: string[]): string {
    const concatenated = params.join('');
    const hmac = this.encodeWithHMACSHA512(concatenated, hashKey);
    return hmac.toString('hex');
  }
}
