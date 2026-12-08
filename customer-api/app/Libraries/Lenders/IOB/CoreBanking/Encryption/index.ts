import Application from '@ioc:Adonis/Core/Application';
import FileCache from 'App/Utils/FileCache';
import path from 'path';
import jose from 'node-jose';
import { JWE, JWK, JWS } from 'node-jose';

/**
 * IOB Encryption Service
 *
 * Implements JWE Encryption + JWS Signing as per IOB API documentation:
 *
 * Security Requirements:
 * - JWE Encryption: RSA-OAEP-256 (key encryption) + AES256-GCM (content encryption)
 * - JWS Signing: RSA-SHA256
 * - Key Size: 256 bits
 *
 * Process:
 * 1. Create JSON payload
 * 2. JWE Encrypt payload using IOB's public certificate
 * 3. JWS Sign the encrypted payload using Credilio's private key
 * 4. Send as: { "enc": "<signed_encrypted_payload>" }
 */
export default class IobEncryptionService {
  /**
   * Path to certificates folder
   */
  public get certificatesFolderPath(): string {
    return path.join(Application.appRoot, 'certificates');
  }

  /**
   * IOB public certificate filename for JWE encryption
   */
  public get iobPublicCertificateFileName(): string {
    return 'iob-public.crt';
  }

  /**
   * Credilio private key filename for JWS signing
   */
  public get credilioPrivateKeyFileName(): string {
    return 'novio.key';
  }

  /**
   * Credilio public certificate for response verification (optional)
   */
  public get credilioPublicCertificateFileName(): string {
    return 'novio.crt';
  }

  /**
   * Load IOB's public key for JWE encryption
   */
  public async getIobPublicKey(): Promise<JWK.Key> {
    const publicCert = await FileCache.read(path.join(this.certificatesFolderPath, this.iobPublicCertificateFileName));
    return JWK.asKey(publicCert, 'pem');
  }

  /**
   * Load Credilio's private key for JWS signing and JWE decryption
   */
  public async getCredilioPrivateKey(): Promise<JWK.Key> {
    const privateKey = await FileCache.read(path.join(this.certificatesFolderPath, this.credilioPrivateKeyFileName));
    return JWK.asKey(privateKey, 'pem');
  }

  /**
   * Step 1: JWE Encrypt the payload
   *
   * Uses RSA-OAEP-256 for key encryption and AES256-GCM for content encryption
   * as specified in IOB documentation
   *
   * @param data - Plain JSON payload to encrypt
   * @returns JWE compact serialization string
   */
  public async jweEncrypt(data: Record<string, unknown>): Promise<string> {
    const buffer = Buffer.from(JSON.stringify(data));
    const iobPublicKey = await this.getIobPublicKey();

    // JWE Encrypt with RSA-OAEP-256 + AES256-GCM as per IOB specs
    const encryptedData = await JWE.createEncrypt(
      {
        format: 'compact',
        contentAlg: 'A256GCM',
        fields: { alg: 'RSA-OAEP-256' },
      },
      iobPublicKey,
    )
      .update(buffer)
      .final();

    return encryptedData;
  }

  /**
   * Step 2: JWS Sign the encrypted payload
   *
   * Uses RS256 (RSA-SHA256) for signing as specified in IOB documentation
   *
   * @param encryptedPayload - JWE encrypted string to sign
   * @returns JWS compact serialization string
   */
  public async jwsSign(encryptedPayload: string): Promise<string> {
    const privateKey = await this.getCredilioPrivateKey();

    // JWS Sign with RS256 (RSA-SHA256) as per IOB specs
    const signedData = await JWS.createSign(
      {
        format: 'compact',
        fields: { alg: 'RS256' },
      },
      privateKey,
    )
      .update(encryptedPayload, 'utf8')
      .final();

    return signedData as unknown as string;
  }

  /**
   * Complete encryption process for request payload
   *
   * 1. JWE Encrypt the JSON payload
   * 2. JWS Sign the encrypted payload
   * 3. Return the final signed+encrypted string
   *
   * @param data - Plain JSON payload
   * @returns Signed and encrypted payload string
   */
  public async encryptRequest(data: Record<string, unknown>): Promise<string> {
    // Step 1: JWE Encrypt
    const jweEncrypted = await this.jweEncrypt(data);

    // Step 2: JWS Sign the encrypted payload
    const jwsSigned = await this.jwsSign(jweEncrypted);

    return jwsSigned;
  }

  /**
   * Format encrypted payload for IOB API request
   *
   * IOB expects: { "enc": "<signed_encrypted_payload>" }
   *
   * @param data - Plain JSON payload
   * @returns Formatted request object with encrypted payload
   */
  public async formatEncryptedRequest(data: Record<string, unknown>): Promise<{ enc: string }> {
    const encryptedPayload = await this.encryptRequest(data);
    return { enc: encryptedPayload };
  }

  /**
   * Verify JWS signature on response
   *
   * @param signedPayload - JWS signed string from IOB
   * @returns The payload (JWE encrypted string) after signature verification
   */
  public async jwsVerify(signedPayload: string): Promise<string> {
    const iobPublicKey = await this.getIobPublicKey();

    try {
      const verified = await JWS.createVerify(iobPublicKey).verify(signedPayload);
      return verified.payload.toString('utf8');
    } catch (error) {
      // If verification fails, the payload might not be signed
      // In some cases, IOB may return JWE only without JWS
      throw new Error(`JWS verification failed: ${error.message}`);
    }
  }

  /**
   * JWE Decrypt the payload
   *
   * @param encryptedPayload - JWE encrypted string
   * @returns Decrypted JSON object
   */
  public async jweDecrypt(encryptedPayload: string): Promise<Record<string, unknown>> {
    const privateKey = await this.getCredilioPrivateKey();

    const decrypted = await jose.JWE.createDecrypt(privateKey).decrypt(encryptedPayload);
    const decryptedPayload = decrypted.plaintext.toString('utf8');

    return JSON.parse(decryptedPayload);
  }

  /**
   * Complete decryption process for response payload
   *
   * 1. JWS Verify and extract the JWE payload
   * 2. JWE Decrypt to get the plain JSON
   *
   * @param encryptedResponse - Response object with "enc" field or plain JWS string
   * @returns Decrypted JSON response
   */
  public async decryptResponse(encryptedResponse: string | { enc: string }): Promise<Record<string, unknown>> {
    let signedPayload: string;

    // Handle both string and object with "enc" field
    if (typeof encryptedResponse === 'string') {
      signedPayload = encryptedResponse;
    } else if (encryptedResponse && typeof encryptedResponse.enc === 'string') {
      signedPayload = encryptedResponse.enc;
    } else {
      throw new Error('Invalid encrypted response format');
    }

    try {
      // Step 1: Try to verify JWS signature and extract JWE payload
      const jwePayload = await this.jwsVerify(signedPayload);

      // Step 2: JWE Decrypt
      return await this.jweDecrypt(jwePayload);
    } catch (error) {
      // If JWS verification fails, try direct JWE decryption
      // (IOB might send JWE-only response in some cases)
      try {
        return await this.jweDecrypt(signedPayload);
      } catch (decryptError) {
        throw new Error(`Failed to decrypt response: ${error.message}, ${decryptError.message}`);
      }
    }
  }

  /**
   * Check if response is encrypted
   *
   * @param response - API response
   * @returns true if response contains encrypted payload
   */
  public isEncryptedResponse(response: unknown): boolean {
    if (typeof response === 'string') {
      // Check if it looks like a JWS/JWE token (starts with eyJ)
      return response.startsWith('eyJ');
    }
    if (response && typeof response === 'object' && 'enc' in response) {
      return true;
    }
    return false;
  }
}
