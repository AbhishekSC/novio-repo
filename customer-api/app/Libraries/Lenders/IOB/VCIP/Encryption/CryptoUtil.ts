import * as crypto from 'crypto';
import * as jwt from 'jsonwebtoken';
import * as fs from 'fs';

export class CryptoUtil {
  private static readonly CHARSET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

  private static readonly IV = Buffer.from('0000000000000000', 'utf8');

  // ===============================
  // Random String (Java compatible)
  // ===============================
  public static randomString(len: number): string {
    let result = '';
    for (let i = 0; i < len; i++) {
      const index = Math.floor(Math.random() * this.CHARSET.length);
      result += this.CHARSET.charAt(index);
    }
    return result;
  }

  // ===============================
  // Java MD5 → HEX → UPPER → ASCII
  // ===============================
  private static deriveKey(key: string): Buffer {
    const md5 = crypto.createHash('md5').update(Buffer.from(key, 'utf8')).digest('hex');

    const padded = md5.padStart(32, '0').toUpperCase();
    return Buffer.from(padded, 'utf8');
  }

  // ===============================
  // AES/CBC/PKCS5Padding
  // ===============================
  public static aesEncrypt(plaintext: string, key: string): string {
    const derivedKey = this.deriveKey(key);

    const cipher = crypto.createCipheriv('aes-256-cbc', derivedKey, this.IV);

    const encrypted = Buffer.concat([cipher.update(Buffer.from(plaintext, 'utf8')), cipher.final()]);

    return encrypted.toString('base64');
  }

  public static aesDecrypt(ciphertext: string, key: string): string {
    const derivedKey = this.deriveKey(key);

    const decipher = crypto.createDecipheriv('aes-256-cbc', derivedKey, this.IV);

    const decrypted = Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64')), decipher.final()]);

    return decrypted.toString('utf8');
  }

  // ===============================
  // Load Keys Directly
  // ===============================
  public static loadPrivateKey(path: string): string {
    return fs.readFileSync(path, 'utf8');
  }

  public static loadPublicKeyFromCert(path: string): string {
    const cert = fs.readFileSync(path, 'utf8');

    // Extract public key from certificate
    const publicKey = crypto.createPublicKey(cert);
    return publicKey
      .export({
        type: 'spki',
        format: 'pem',
      })
      .toString();
  }

  // ===============================
  // RSA PKCS1 v1.5
  // ===============================
  public static rsaEncrypt(data: string, publicKeyPem: string): string {
    const encrypted = crypto.publicEncrypt(
      {
        key: publicKeyPem,
        padding: crypto.constants.RSA_PKCS1_PADDING,
      },
      Buffer.from(data, 'utf8'),
    );

    return encrypted.toString('base64');
  }

  public static rsaDecrypt(data: string, privateKeyPem: string): string {
    const decrypted = crypto.privateDecrypt(
      {
        key: privateKeyPem,
        padding: crypto.constants.RSA_PKCS1_PADDING,
      },
      Buffer.from(data, 'base64'),
    );

    return decrypted.toString('utf8');
  }

  // ===============================
  // JWT RS256
  // ===============================
  public static createJwt(payload: string, privateKeyPem: string): string {
    return jwt.sign({ info: JSON.parse(payload) }, privateKeyPem, { algorithm: 'RS256' });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public static verifyJwt(token: string, publicKeyPem: string): any {
    const decoded = jwt.verify(token, publicKeyPem, {
      algorithms: ['RS256'],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    }) as any;

    return decoded.info;
  }
}
