import Env from '@ioc:Adonis/Core/Env';
import crypto, { CipherGCM, CipherGCMTypes, DecipherGCM } from 'crypto';
import Logger from '@ioc:Adonis/Core/Logger';

/**
 * AES-GCM Encryption Service for IOB ISG integration.
 *
 * Provides authenticated encryption using AES-GCM (Galois/Counter Mode).
 * Supports AES-128, AES-192, and AES-256 based on the provided key length.
 *
 * @example
 * ```typescript
 * const encryptionService = new EncryptionService();
 * const encrypted = encryptionService.encrypt('sensitive data');
 * const decrypted = encryptionService.decrypt(encrypted);
 * ```
 */
export default class EncryptionService {
  /** Initialization Vector length in bytes (96 bits for GCM) */
  private static readonly IV_LENGTH = 12;

  /** Authentication Tag length in bytes (128 bits) */
  private static readonly AUTH_TAG_LENGTH = 16;

  /** Valid AES key lengths in bytes (128, 192, 256 bits) */
  private static readonly VALID_KEY_LENGTHS = [16, 24, 32] as const;

  /** Hex string validation pattern */
  private static readonly HEX_PATTERN = /^[0-9a-fA-F]+$/;

  private readonly encryptionKey: Buffer;

  private readonly algorithm: CipherGCMTypes;

  /**
   * Creates an instance of EncryptionService.
   *
   * @param key - Optional hex-encoded encryption key. Falls back to IOB_ISG_ENCRYPTION_KEY env variable.
   * @throws Error if encryption key is missing, invalid format, or invalid length.
   */
  constructor(key?: string) {
    try {
      const keyString = key || Env.get('IOB_ISG_ENCRYPTION_KEY', '');

      if (!keyString) {
        throw new Error('Encryption key not provided');
      }

      if (!EncryptionService.HEX_PATTERN.test(keyString)) {
        throw new Error('Encryption key must be a hex string');
      }

      const keyBuffer = Buffer.from(keyString, 'hex');

      if (!EncryptionService.VALID_KEY_LENGTHS.includes(keyBuffer.length as 16 | 24 | 32)) {
        throw new Error('Invalid key length. Supported lengths: 16, 24, 32 bytes');
      }

      this.encryptionKey = keyBuffer;
      this.algorithm = `aes-${keyBuffer.length * 8}-gcm` as CipherGCMTypes;
    } catch (error) {
      Logger.error('Failed to initialize encryption key', error);
      throw new Error('Invalid encryption key format');
    }
  }

  /**
   * Encrypts plaintext data using AES-GCM.
   *
   * @param data - The plaintext string to encrypt.
   * @returns Base64-encoded string containing: IV (12 bytes) + ciphertext + authTag (16 bytes)
   * @throws Error if encryption fails.
   */
  public encrypt(data: string): string {
    try {
      const iv = crypto.randomBytes(EncryptionService.IV_LENGTH);

      const cipher: CipherGCM = crypto.createCipheriv(
        this.algorithm,
        new Uint8Array(this.encryptionKey),
        new Uint8Array(iv),
      );

      const encrypted = Buffer.concat([cipher.update(data, 'utf8'), cipher.final()] as Uint8Array[]);
      const authTag = cipher.getAuthTag();
      const combined = Buffer.concat([iv, encrypted, authTag] as Uint8Array[]);

      return combined.toString('base64');
    } catch (error) {
      Logger.error('Encryption failed', { error });
      throw new Error(`Exception while encrypting data: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Decrypts AES-GCM encrypted data.
   *
   * @param encryptedData - Base64-encoded string containing: IV + ciphertext + authTag
   * @returns The decrypted plaintext string.
   * @throws Error if decryption or authentication fails.
   */
  public decrypt(encryptedData: string): string {
    try {
      const combined = Buffer.from(encryptedData, 'base64');

      const iv = combined.subarray(0, EncryptionService.IV_LENGTH);
      const authTag = combined.subarray(combined.length - EncryptionService.AUTH_TAG_LENGTH);
      const ciphertext = combined.subarray(
        EncryptionService.IV_LENGTH,
        combined.length - EncryptionService.AUTH_TAG_LENGTH,
      );

      const decipher: DecipherGCM = crypto.createDecipheriv(
        this.algorithm,
        new Uint8Array(this.encryptionKey),
        new Uint8Array(iv),
      );

      decipher.setAuthTag(new Uint8Array(authTag));

      const decrypted = Buffer.concat([decipher.update(new Uint8Array(ciphertext)), decipher.final()] as Uint8Array[]);

      return decrypted.toString('utf8');
    } catch (error) {
      Logger.error('Decryption failed', { error });
      throw new Error(`Exception while decrypting data: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
