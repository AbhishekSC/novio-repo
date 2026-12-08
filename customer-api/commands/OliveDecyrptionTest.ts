import { BaseCommand } from '@adonisjs/core/build/standalone';
import crypto from 'crypto';

export default class OliveDecyrptionTest extends BaseCommand {
  public static commandName = 'olive:decyrption_test';

  public static settings = {
    loadApp: false,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    try {
      this.logger.info('START!!!');
      const value = this.decryptAES(`vfPYLXOGdCAl+nztSdCe3KixpSasaRj73Ys9OMfPVR5lHdTZxrASaa3DJ/YTgflvR
        hhTVMrIslgd4gSKJlW//7JkbWVFHI38fxtd4BtyW7NFR18sA1ORM4omSBJwgidSVfc
        aCPkX+eO+UHqI1kPw7jG4yvGMUAtIsBFW18YwJKalKbtC4H33m/CkKDEVwxim5bAE2
        SyysXv5Ja3jHQpNul1bm2HQiOrvNObhaGyE3QLBK2gajzBt2vXZk/wfCkjNegvPuAp
        CqZjW02t7NPRGJ19zXk5NAnzIJMHPghxJ51Few9dO3SLPVEh1Lx238+C8OPCDybuSx
        XcpNmznIC1lMyW4cMdd2/B5QQ==`);
      console.log(value);
    } catch (error) {
      console.log(error);
    } finally {
      this.logger.info('STOP!!!');
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public decryptAES(encryptedData: string): any {
    try {
      const key = 'G8KE2zO/LFk0GSyIjumkAqoiFko8mYiYStYpCl1FbFY=';
      const skey = Buffer.from(key, 'base64'); //Buffer.from(key, 'utf-8')
      const decodedEncryptedData = Buffer.from(encryptedData, 'base64');
      const iv = decodedEncryptedData.subarray(0, 12);

      const encryptedBuffer = decodedEncryptedData.subarray(12, -16);
      const decipher = crypto.createDecipheriv('aes-256-gcm', skey, iv);
      const decryptedData = Buffer.concat([decipher.update(encryptedBuffer)]);

      // return JSON.parse(decryptedData.toString('utf8'));
      return decryptedData.toString('utf8');
    } catch (error) {
      throw error;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public decrypt(encryptedData: string): any {
    const decodedEncryptedData = Buffer.from(encryptedData, 'base64');

    const key = 'G8KE2zO/LFk0GSyIjumkAqoiFko8mYiYStYpCl1FbFY=';
    const skey = Buffer.from(key, 'base64');

    const iv = decodedEncryptedData.subarray(0, 16);
    const authTag = decodedEncryptedData.subarray(-16);
    const encryptedBuffer = decodedEncryptedData.subarray(16, -16);

    const decipher = crypto.createDecipheriv('aes-256-gcm', skey, iv);
    decipher.setAuthTag(authTag);
    // const decryptedData = Buffer.concat([decipher.update(encryptedBuffer, undefined, 'utf8'), decipher.final('utf8')]);
    const decryptedData = decipher.update(encryptedBuffer, undefined, 'utf8'); //+ decipher.final('utf8');
    return decryptedData;
  }
}

//decipher.update(encryptedBuffer, 'base64', 'utf-8')
