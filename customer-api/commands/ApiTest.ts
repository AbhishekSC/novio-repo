import { BaseCommand } from '@adonisjs/core/build/standalone';
import Env from '@ioc:Adonis/Core/Env';
import { Signzy } from 'App/Libraries/Signzy/Base';
import Utils from 'App/Utils/Utils';
import { DateTime } from 'luxon';
import Config from '@ioc:Adonis/Core/Config';
import { AirpayApiConfig } from 'App/Libraries/Airpay/contracts';
import crypto from 'crypto';
import InitiateRefundApiService, { InitiateRefundRequestDataType } from 'App/Libraries/Airpay/InitiateRefund';
import UserMembershipsApiService, { UserMembershipsRequestDataType } from 'App/Libraries/Thriwe/UserMemberships';
import GenerateAuthToken from 'App/Libraries/Edenred/GenerateAuthToken';
import GenerateTokenService, { GenerateTokenRequestDataType } from 'App/Libraries/OliveUpi/GenerateToken';
import OliveUpiService from 'App/Libraries/OliveUpi/index';
import { OliveUpiConfig } from 'App/Libraries/OliveUpi/contract/types';
import DeviceSimBindingService from 'App/Libraries/Spense/DeviceSimBinding';

export default class ApiTest extends BaseCommand {
  public static commandName = 'test:api';

  public static settings = {
    loadApp: true,
  };

  public async run(): Promise<void> {
    this.logger.info('Process Start!');

    try {
      await this.startApiCall();
    } catch (error) {
      this.logger.error(error);
    }

    this.logger.info('Process End!');
  }

  private async startApiCall(): Promise<void> {
    // await this.experianGenerateAuthToken();
    // await this.crifInitiateBureauInquiry();
    await this.signzyGetPanDetail();
    await this.airPayInitiateRefund();
    await this.edenredGenerateToken();
    await this.thriweUserMembershipDetail();
    await this.oliveUpiGenerateToken();
    await this.spenseDeviceSimBinding();
  }

  // private async experianGenerateAuthToken(): Promise<void> {
  //   const generateAuthTokenService = new GenerateAuthTokenService();
  //   const generateAuthTokenResponse = await generateAuthTokenService.call({});

  //   console.log('Third Party Integration: Experian On Demand Check:');
  //   console.log({ ...generateAuthTokenResponse });
  //   this.logger.info(
  //     '====================================================================================================',
  //   );
  // }

  private async thriweUserMembershipDetail(): Promise<void> {
    const request: UserMembershipsRequestDataType = { userId: '234675432434' };
    const userMembershipDetailService = new UserMembershipsApiService();
    const userMembershipDetailResponse = await userMembershipDetailService.call(request);

    console.log('Thriwe User membership response');
    console.log({ ...userMembershipDetailResponse });
    this.logger.info(
      '====================================================================================================',
    );
  }

  // private async crifInitiateBureauInquiry(): Promise<void> {
  //   const orderId = `CRDL_${Utils.numberNanoid(10)}`;
  //   const headers: Record<string, string> = {
  //     accessCode: this.getAccessCode(),
  //     orderId,
  //     appID: this.getAppId(),
  //     merchantID: this.getMerchantId(),
  //   };

  //   const payload = {
  //     firstName: 'Gauatm',
  //     lastName: 'Pawar',
  //     phoneNo1: 9876543210,
  //     pan: 'AAAPA1114D',
  //   };

  //   const initiateBureauInquiry = new InitiateBureauInquiryService();
  //   const initiateBureauInquiryResponse = await initiateBureauInquiry.call(payload, {
  //     'Content-Type': 'text/plain',
  //     ...headers,
  //   });
  //   console.log('CRIF Initiate Bureau Inquiry');

  // }

  private async signzyGetPanDetail(): Promise<void> {
    const pan = 'AAAPA1114D';
    const signzy = new Signzy();
    const signzyPanDetailResponse = await signzy.getPanDetail(pan);

    console.log('Signzy pan detail response');
    console.log({ ...signzyPanDetailResponse });
    this.logger.info(
      '====================================================================================================',
    );
  }

  private async airPayInitiateRefund(): Promise<void> {
    const airpayUserData = this.config.username + ':|:' + this.config.password;

    const privateKey = crypto
      .createHash('sha256')
      .update(this.config.secret + '@' + airpayUserData)
      .digest('hex');

    const keySha256 = crypto
      .createHash('sha256')
      .update(this.config.username + '~:~' + this.config.password)
      .digest('hex');

    const transactions = [
      {
        amount: '0',
        processor_id: '12345632123',
      },
    ];
    const mode = 'refund';

    const allData = `${this.config.merchantId}${mode}${JSON.stringify(transactions)}${DateTime.now().toFormat(
      'yyyy-MM-dd',
    )}`;

    const checksum = crypto
      .createHash('sha256')
      .update(keySha256 + '@' + allData)
      .digest('hex');

    const request: InitiateRefundRequestDataType = {
      merchantId: this.config.merchantId,
      privateKey,
      mode,
      checksum,
      transactions,
    };

    const initiateRefundService = new InitiateRefundApiService();
    const initiateRefundResponse = await initiateRefundService.call(request);

    console.log('Initiate refund response');
    console.log({ ...initiateRefundResponse });
    this.logger.info(
      '====================================================================================================',
    );
  }

  private async edenredGenerateToken(): Promise<void> {
    const requestData = {
      clientId: Env.get('EDENRED_CLIENT_ID'),
      clientSecret: Env.get('EDENRED_CLIENT_SECRET'),
      grantType: Env.get('EDENRED_GRANT_TYPE'),
      scope: Env.get('EDENRED_SCOPE'),
    };
    const generateAuthToken = new GenerateAuthToken();
    const generateAuthTokenResponse = await generateAuthToken.call(requestData, {}, '');

    console.log('Ederned Auth token response');
    console.log({ ...generateAuthTokenResponse });
    this.logger.info(
      '====================================================================================================',
    );
  }

  private async oliveUpiGenerateToken(): Promise<void> {
    const uniqueCustomerId = '18213456121';
    const uniqueTransactionId = Utils.numberNanoId(35);
    const timestamp = DateTime.now().toFormat('dd-MM-yyyy HH:mm:ss');
    const mobile = '9976543210';
    const { oliveMerchantId, oliveMerchantChannelId, oliveSubMerchantId, oliveMccCode } = this.apiKey;

    const merchantChecksum = await OliveUpiService.generateChecksum(
      'examaple@gmail.com',
      uniqueCustomerId,
      timestamp,
      mobile,
      uniqueTransactionId,
    );

    const generateTokenRequest: GenerateTokenRequestDataType = {
      mobile,
      email: 'examaple@gmail.com',
      merchantId: oliveMerchantId,
      merchantChannelId: oliveMerchantChannelId,
      subMerchantId: oliveSubMerchantId,
      mccCode: oliveMccCode,
      uniqueCustomerId,
      timestamp,
      uniqueTransactionId,
      merchantChecksum,
    };

    const generateTokenService = new GenerateTokenService();
    const generateTokenResponse = await generateTokenService.call(generateTokenRequest);

    console.log('Olive Upi generate token');
    console.log({ ...generateTokenResponse });
    this.logger.info(
      '====================================================================================================',
    );
  }

  private async spenseDeviceSimBinding(): Promise<void> {
    const data = {
      phone: '8092132768',
      email: 'customer@gmail.com',
      ip: '192.168.1.100',
      deviceUuid: '550e8400-e29b-41d4-a716-446655440000',
    };

    const deviceSimBindingService = new DeviceSimBindingService();
    const deviceSimBindingResponse = await deviceSimBindingService.call(data);

    console.log('Spense Device sim binding response');
    console.log({ ...deviceSimBindingResponse });
    this.logger.info(
      '====================================================================================================',
    );
  }

  // private getAccessCode(): string {
  //   return Buffer.from(
  //     [
  //       Env.get('CRIF_USER_ID'),
  //       Env.get('CRIF_CUSTOMER_ID'),
  //       Env.get('CRIF_PRODUCT_CODE'),
  //       Env.get('CRIF_PASSWORD'),
  //       DateTime.now().toFormat('dd-MM-yyyy HH:mm:ss'),
  //     ]
  //       .map((value) => value ?? '')
  //       .join('|'),
  //   ).toString('base64');
  //   ``;
  // }

  // private getAppId(): string {
  //   return Env.get('CRIF_APP_ID');
  // }

  // private getMerchantId(): string {
  //   return Env.get('CRIF_CUSTOMER_ID');
  // }

  private get config(): AirpayApiConfig {
    return Config.get('airpay');
  }

  private get apiKey(): OliveUpiConfig {
    return Config.get('oliveUpi');
  }
}
