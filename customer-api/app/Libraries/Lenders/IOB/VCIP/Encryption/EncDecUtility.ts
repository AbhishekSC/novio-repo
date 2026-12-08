import { CryptoUtil } from './CryptoUtil';

export interface APIRequest {
  encKey: string;
  encData: string;
}

export class EncDecUtility {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public static getEncryptedData(body: string, privateKeyPath: string, certPath: string): any {
    const privateKey = CryptoUtil.loadPrivateKey(privateKeyPath);
    const publicKey = CryptoUtil.loadPublicKeyFromCert(certPath);

    const jwtToken = CryptoUtil.createJwt(body, privateKey);

    const aesKey = CryptoUtil.randomString(32);

    const encryptedData = CryptoUtil.aesEncrypt(jwtToken, aesKey);

    const encryptedKey = CryptoUtil.rsaEncrypt(aesKey, publicKey);

    return {
      encKey: encryptedKey,
      encData: encryptedData,
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public static getDecryptedData(apiRequest: APIRequest, privateKeyPath: string, certPath: string): any {
    const privateKey = CryptoUtil.loadPrivateKey(privateKeyPath);

    const publicKey = CryptoUtil.loadPublicKeyFromCert(certPath);

    const decryptedKey = CryptoUtil.rsaDecrypt(apiRequest.encKey, privateKey);

    const decryptedJwt = CryptoUtil.aesDecrypt(apiRequest.encData, decryptedKey);

    const originalJson = CryptoUtil.verifyJwt(decryptedJwt, publicKey);

    return originalJson;
  }
}
