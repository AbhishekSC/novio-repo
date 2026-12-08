import Application from '@ioc:Adonis/Core/Application';
import FileCache from 'App/Utils/FileCache';
import path from 'path';
import crypto, { CipherGCM, DecipherGCM } from 'crypto';
import forge from 'node-forge';

export default class IobCardManagementEncryptionService {
  /**
   * AES-GCM configuration constants
   */
  private static readonly AES_ALGORITHM = 'aes-256-gcm' as const;

  private static readonly GCM_IV_LENGTH = 12;

  private static readonly GCM_TAG_LENGTH = 16; // 128 bits = 16 bytes

  private static readonly AES_KEY_LENGTH = 32; // 256 bits = 32 bytes

  /**
   * Store the AES key used for request encryption (needed for response decryption)
   */
  private currentAesKey: Buffer | null = null;

  /**
   * Path to certificates folder
   */
  public get certificatesFolderPath(): string {
    return path.join(Application.appRoot, 'certificates');
  }

  /**
   * IOB Card Management public certificate filename for RSA encryption/decryption
   */
  public get iobCardPublicCertificateFileName(): string {
    return 'isg-card-mgmt-public.crt';
  }

  /**
   * Novio private key filename for decrypting webhook RSA-encrypted AES keys
   */
  public get novioPrivateKeyFileName(): string {
    return 'novio.key';
  }

  /**
   * Generate a random AES key (256-bit)
   */
  public generateKey(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()';
    let key = '';
    const randomBytes = crypto.randomBytes(IobCardManagementEncryptionService.AES_KEY_LENGTH);
    for (let i = 0; i < IobCardManagementEncryptionService.AES_KEY_LENGTH; i++) {
      key += chars[randomBytes[i] % chars.length];
    }
    return key;
  }

  /**
   * Generate a random IV for AES-GCM (12 bytes)
   */
  private generateIv(): Buffer {
    return crypto.randomBytes(IobCardManagementEncryptionService.GCM_IV_LENGTH);
  }

  /**
   * Load IOB Card Management's public certificate for RSA encryption/decryption
   */
  public async getIobPublicCertificate(): Promise<string> {
    return FileCache.read(path.join(this.certificatesFolderPath, this.iobCardPublicCertificateFileName), 'utf-8');
  }

  /**
   * Load Novio private key for RSA decryption of webhook AES keys
   */
  public async getNovioPrivateKey(): Promise<string> {
    return FileCache.read(path.join(this.certificatesFolderPath, this.novioPrivateKeyFileName), 'utf-8');
  }

  /**
   * Decrypt RSA-encrypted AES key using Novio's private key
   */
  public async decryptKey(encryptedKey: string): Promise<Buffer> {
    const privateKeyPem = await this.getNovioPrivateKey();
    const privateKey = forge.pki.privateKeyFromPem(privateKeyPem);
    const encryptedBytes = forge.util.decode64(encryptedKey);
    const decrypted = privateKey.decrypt(encryptedBytes, 'RSA-OAEP', {
      md: forge.md.sha256.create(),
      mgf1: { md: forge.md.sha1.create() },
    });

    return Buffer.from(decrypted, 'binary');
  }

  /**
   * Decrypt an incoming webhook payload
   *
   * Webhook format: { data: "<AES-GCM encrypted>", key: "<RSA encrypted AES key>" }
   * 1. Decrypt the RSA-encrypted AES key using our private key
   * 2. Use that AES key to AES-GCM decrypt the data
   */
  public async decryptWebhookPayload(webhookBody: { data: string; key: string }): Promise<Record<string, unknown>> {
    const aesKeyBuffer = await this.decryptKey(webhookBody.key);
    const decryptedJson = this.decryptResponseData(aesKeyBuffer, webhookBody.data);
    return JSON.parse(decryptedJson);
  }

  public encryptRequestData(aesKeyBuffer: Buffer, message: string): string {
    const iv = this.generateIv();

    const cipher: CipherGCM = crypto.createCipheriv(
      IobCardManagementEncryptionService.AES_ALGORITHM,
      aesKeyBuffer as Uint8Array,
      iv as Uint8Array,
    );

    // Encrypt the message
    const encrypted = Buffer.concat([cipher.update(message, 'utf8'), cipher.final()] as Uint8Array[]);

    // Get the authentication tag
    const authTag = cipher.getAuthTag();

    // Combine IV + ciphertext + authTag (as per IOB spec: IV prepended)
    const encryptedWithIv = Buffer.concat([iv, encrypted, authTag] as Uint8Array[]);

    return encryptedWithIv.toString('base64');
  }

  public decryptResponseData(keyBuffer: Buffer, encryptedData: string): string {
    const encryptedWithIv = Buffer.from(encryptedData, 'base64');

    // Extract IV (first 12 bytes)
    const iv = encryptedWithIv.subarray(0, IobCardManagementEncryptionService.GCM_IV_LENGTH);

    // Extract auth tag (last 16 bytes)
    const authTag = encryptedWithIv.subarray(
      encryptedWithIv.length - IobCardManagementEncryptionService.GCM_TAG_LENGTH,
    );

    // Extract ciphertext (middle portion)
    const encryptedBytes = encryptedWithIv.subarray(
      IobCardManagementEncryptionService.GCM_IV_LENGTH,
      encryptedWithIv.length - IobCardManagementEncryptionService.GCM_TAG_LENGTH,
    );

    const decipher: DecipherGCM = crypto.createDecipheriv(
      IobCardManagementEncryptionService.AES_ALGORITHM,
      keyBuffer as Uint8Array,
      iv as Uint8Array,
    );

    // Set the authentication tag
    decipher.setAuthTag(authTag as Uint8Array);
    // Decrypt
    const decrypted = Buffer.concat([decipher.update(encryptedBytes as Uint8Array), decipher.final()] as Uint8Array[]);

    return decrypted.toString('utf8');
  }

  /**
   * Encrypt AES key using RSA with IOB's public certificate
   *
   * @param aesKey - AES key to encrypt
   * @returns Base64 encoded RSA encrypted key
   */
  public async encryptKey(keyBuffer: Buffer): Promise<string> {
    const publicCertificate = await this.getIobPublicCertificate();

    return crypto
      .publicEncrypt(
        {
          key: crypto.createPublicKey(publicCertificate),
          padding: crypto.constants.RSA_PKCS1_PADDING,
        },
        keyBuffer as Uint8Array,
      )
      .toString('base64');
  }

  /**
  //  * Decrypt RSA encrypted data using IOB's public key
  //  *
  //  * IOB encrypts the response with their private key, so we decrypt with their public key.
  //  *
  //  * @param encryptedData - Base64 encoded RSA encrypted data
  //  * @returns Decrypted data as Buffer
  //  */
  // public async decryptRSA(encryptedData: string): Promise<Buffer> {
  //   const certificatePem = await this.getIobPublicCertificate();

  //   const decryptedData = crypto.publicDecrypt(
  //     {
  //       key: publicKey,
  //       padding: crypto.constants.RSA_PKCS1_PADDING,
  //     },
  //     new Uint8Array(Buffer.from(encryptedData, 'base64')),
  //   );

  //   return decryptedData;
  // }

  /**
   * Complete encryption process for request payload
   *
   * 1. Generate random AES key
   * 2. Encrypt payload using AES-GCM
   * 3. Encrypt AES key using RSA
   * 4. Return formatted request object
   *
   * @param data - Plain JSON payload
   * @returns Encrypted request object { key: string, data: string }
   */
  public async encryptRequest(data: Record<string, unknown>): Promise<{ key: string; data: string }> {
    // Generate random AES key
    const key = this.generateKey();
    const keyBuffer = Buffer.from(key, 'utf-8');

    // Store for potential response decryption
    this.currentAesKey = keyBuffer;

    // Encrypt the payload with AES-GCM
    const jsonPayload = JSON.stringify(data);
    const encryptedData = this.encryptRequestData(keyBuffer, jsonPayload);
    // Encrypt the AES key with RSA
    const encryptedKey = await this.encryptKey(keyBuffer);

    return {
      key: encryptedKey,
      data: encryptedData,
    };
  }

  /**
   * Decrypt response using the AES key from the request
   *
   * Note: This assumes the same AES key is used for request/response.
   * If IOB uses a different mechanism, this method needs to be updated.
   *
   * @param encryptedResponse - Encrypted response { encData: string } or string
   * @returns Decrypted JSON object
   */
  public decryptResponse(encryptedResponse: string | { encData: string }): Record<string, unknown> {
    if (!this.currentAesKey) {
      throw new Error('No AES key available for decryption. Encrypt a request first.');
    }

    let encryptedData: string;

    // Handle both string and object with "encData" field
    if (typeof encryptedResponse === 'string') {
      encryptedData = encryptedResponse;
    } else if (encryptedResponse && typeof encryptedResponse.encData === 'string') {
      encryptedData = encryptedResponse.encData;
    } else {
      throw new Error('Invalid encrypted response format');
    }

    const decryptedJson = this.decryptResponseData(this.currentAesKey, encryptedData);
    return JSON.parse(decryptedJson);
  }

  /**
   * Decrypt response with a provided AES key
   *
   * Use this when you have the AES key from a different source
   *
  //  * @param encryptedResponse - Encrypted response
  //  * @param aesKey - AES key to use for decryption
  //  * @returns Decrypted JSON object
  //  */
  // public decryptResponseWithKey(
  //   encryptedResponse: string | { encData: string },
  //   aesKey: Buffer,
  // ): Record<string, unknown> {
  //   let encryptedData: string;

  //   if (typeof encryptedResponse === 'string') {
  //     encryptedData = encryptedResponse;
  //   } else if (encryptedResponse && typeof encryptedResponse.encData === 'string') {
  //     encryptedData = encryptedResponse.encData;
  //   } else {
  //     throw new Error('Invalid encrypted response format');
  //   }

  //   const decryptedJson = this.decryptResponseData(aesKey, encryptedData);
  //   return JSON.parse(decryptedJson);
  // }

  /**
   * Get the current AES key (for storing/reusing in session)
   *
   * @returns Current AES key as hex string, or null if not set
   */
  public getCurrentAesKeyHex(): string | null {
    return this.currentAesKey ? this.currentAesKey.toString('hex') : null;
  }

  /**
   * Set the AES key from hex string (for session restoration)
   *
   * @param hexKey - AES key as hex string
   */
  public setAesKeyFromHex(hexKey: string): void {
    this.currentAesKey = Buffer.from(hexKey, 'hex');
  }

  /**
   * Check if response is encrypted
   *
   * @param response - API response
   * @returns true if response contains encrypted payload
   */
  public isEncryptedResponse(response: unknown): boolean {
    if (response && typeof response === 'object' && 'encData' in response) {
      return true;
    }
    return false;
  }

  /**
   * Clear the stored AES key
   */
  public clearAesKey(): void {
    this.currentAesKey = null;
  }
}
