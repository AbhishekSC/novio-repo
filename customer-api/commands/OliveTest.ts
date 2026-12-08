import { BaseCommand } from '@adonisjs/core/build/standalone';
import GenerateTokenService, { GenerateTokenRequestDataType } from 'App/Libraries/OliveUpi/GenerateToken';
import OliveService from 'App/Libraries/OliveUpi';

export default class OliveTest extends BaseCommand {
  public static commandName = 'olive:test';

  public static description = 'Test Olive on prod';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    this.logger.info('PROCESS START!');

    const { oliveMerchantId, oliveMerchantChannelId, oliveSubMerchantId, oliveMccCode } = OliveService.apiKey;
    console.log(OliveService.apiKey);
    const uniqueCustomerId = '1711968816736276';
    const email = 'mohid@credilio.in';
    const mobile = '8097643647';

    const timestamp = OliveService.getUpiTimestamp();
    const uniqueTransactionId = await OliveService.genrateUniqueTxnId();
    const merchantChecksum = await OliveService.generateChecksum(
      email,
      uniqueCustomerId,
      timestamp,
      mobile,
      uniqueTransactionId,
    );

    const generateTokenRequest: GenerateTokenRequestDataType = {
      mobile,
      email,
      merchantId: oliveMerchantId,
      merchantChannelId: oliveMerchantChannelId,
      subMerchantId: oliveSubMerchantId,
      mccCode: oliveMccCode,
      uniqueCustomerId,
      timestamp,
      uniqueTransactionId,
      merchantChecksum,
    };

    try {
      const generateTokenService = new GenerateTokenService();
      const generateTokenResponse = await generateTokenService.call(generateTokenRequest);

      console.log('code :: ', generateTokenResponse?.response?.code);
      console.log('result :: ', generateTokenResponse?.response?.result);
      console.log('data :: ', generateTokenResponse?.response?.data);
    } catch (error) {
      console.log(error);
    }
    this.logger.info('PROCESS STOP!');
  }
}
