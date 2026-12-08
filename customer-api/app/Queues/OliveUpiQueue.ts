import crypto from 'crypto';
import OliveUpiWebhookLog from 'App/Models/OliveUpiWebhookLog';
import CustomerService from 'App/Services/CustomerService';
import Utils from 'App/Utils/Utils';
import Env from '@ioc:Adonis/Core/Env';
import {
  OliveUpiWebhookLogApiTypeEnum,
  OliveUpiWebhookLogStatusEnum,
  OliveUpiWebhookLogTransactionTypeEnum,
  OliveUpiTransactionSubTypeEnum,
  OliveUpiUrlTypeEnum,
  OliveUpiApiFeatureEnum,
  OliveUpiApiSubFeatureEnum,
  UpiStatusEnum,
} from 'Contracts/enums/OliveUpi';
import {
  OliveUpiActionWebhookPayloadType,
  OliveUpiCustomerOnboardingWebhookPayloadType,
  OliveUpiPayeeInfoType,
  OliveUpiPayerInfoType,
  OliveUpiProfileVpaWebhookPayloadType,
  OliveUpiWebhookPayloadType,
} from 'Contracts/types/OliveUpi';
import { DateTime } from 'luxon';
import { BaseKafkaQueue } from './BaseKafkaQueue';
import Customer from 'App/Models/Customer';
import Event from '@ioc:Adonis/Core/Event';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import UpiTransactionService from 'App/Services/UpiTransactionService';
import UpiWebhookEventQueue from 'App/Queues/UpiWebhookEventQueue';
import CustomerUpiAccountService from 'App/Services/CustomerUpiAccountService';

type PayloadType = { oliveUpiWebhookLogId: number };

type UrlSegmentList = string[];

type CustomerLookupResponse =
  | OliveUpiCustomerOnboardingWebhookPayloadType
  | OliveUpiActionWebhookPayloadType
  | OliveUpiProfileVpaWebhookPayloadType;

type CustomerLookupRule = {
  canHandle: (response: CustomerLookupResponse, urlSegments: UrlSegmentList) => boolean;
  resolve: (response: CustomerLookupResponse) => Promise<Customer | null>;
};

type MobileResolutionContext = {
  api: OliveUpiWebhookLogApiTypeEnum | string;
  transactionType: OliveUpiWebhookLogTransactionTypeEnum;
  payeeInfo: OliveUpiPayeeInfoType;
  payerInfo: OliveUpiPayerInfoType;
};

type MobileResolverRule = {
  canHandle: (context: MobileResolutionContext) => boolean;
  getMobile: (context: MobileResolutionContext) => string | undefined;
};

class OliveUpiQueue extends BaseKafkaQueue<PayloadType> {
  private readonly customerLookupRules: CustomerLookupRule[] = [
    {
      canHandle: (response): boolean => Boolean(response.partnerCustId),
      resolve: async (response): Promise<Customer | null> => Customer.findOneBy({ code: response.partnerCustId }),
    },
    {
      canHandle: (_response, urlSegments): boolean =>
        this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.PARTNER_BANK_ONBOARDED),
      resolve: async (response): Promise<Customer | null> => {
        const mobile = this.getRequiredMobile(
          (response as OliveUpiCustomerOnboardingWebhookPayloadType).mobilenumber,
          'Mobile not found in the response',
        );

        return CustomerService.getCustomerByMobile(mobile);
      },
    },
    {
      canHandle: (_response, urlSegments): boolean => this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.PROFILE_VPA),
      resolve: async (response): Promise<Customer | null> => {
        const mobile = this.getRequiredMobile(
          (response as OliveUpiProfileVpaWebhookPayloadType).mobileNumber,
          'Mobile not found in the response',
        );

        return CustomerService.getCustomerByMobile(mobile);
      },
    },
    {
      canHandle: (): boolean => true,
      resolve: async (response): Promise<Customer | null> => {
        const actionResponse = response as OliveUpiActionWebhookPayloadType;
        const mobile = this.getCustomerMobile({
          api: actionResponse.api?.toLowerCase() ?? '',
          transactionType: actionResponse.tranType,
          payerInfo: actionResponse.payerInfo,
          payeeInfo: actionResponse.payeeInfo,
        });

        if (!mobile) {
          throw 'Mobile not found in the response';
        }

        return CustomerService.getCustomerByMobile(mobile);
      },
    },
  ];

  private readonly mobileResolverRules: MobileResolverRule[] = [
    {
      canHandle: ({ transactionType, api }): boolean =>
        transactionType === OliveUpiWebhookLogTransactionTypeEnum.PAYMENT &&
        api === OliveUpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION,
      getMobile: ({ payeeInfo }): string | undefined => payeeInfo?.mobilenumber,
    },
    {
      canHandle: ({ transactionType, api }): boolean =>
        transactionType === OliveUpiWebhookLogTransactionTypeEnum.PAYMENT &&
        api === OliveUpiWebhookLogApiTypeEnum.RESP_PAY,
      getMobile: ({ payerInfo }): string | undefined => payerInfo?.mobilenumber,
    },
    {
      canHandle: ({ transactionType, api }): boolean =>
        transactionType === OliveUpiWebhookLogTransactionTypeEnum.COLLECT &&
        api === OliveUpiWebhookLogApiTypeEnum.REQ_TXN_CONFIRMATION,
      getMobile: ({ payerInfo }): string | undefined => payerInfo?.mobilenumber,
    },
    {
      canHandle: ({ transactionType, api }): boolean =>
        transactionType === OliveUpiWebhookLogTransactionTypeEnum.COLLECT &&
        api === OliveUpiWebhookLogApiTypeEnum.RESP_PAY,
      getMobile: ({ payeeInfo }): string | undefined => payeeInfo?.mobilenumber,
    },
    {
      canHandle: (): boolean => true,
      getMobile: ({ payerInfo }): string | undefined => payerInfo?.mobilenumber,
    },
  ];

  private async emitCustomerUpiRegisteredEvent(customerId: number): Promise<void> {
    Event.emit('clevertap:customer_upi_registered', {
      customerId,
      step: CleverTapEventEnum.CUSTOMER_UPI_REGISTERED,
    });

    Event.emit('mixpanel:customer_upi_registered', {
      customerId,
      step: MixPanelEventsEnum.CUSTOMER_UPI_REGISTERED,
    });
  }

  protected async storeError({ oliveUpiWebhookLogId }: PayloadType, error: string): Promise<void> {
    await OliveUpiWebhookLog.validateUpdate(oliveUpiWebhookLogId, {
      error: true,
      errorAt: DateTime.local().toUTC(),
      errorDetails: error,
    });
  }

  public async send(oliveUpiWebhookLog: OliveUpiWebhookLog): Promise<void> {
    try {
      await this.add({ oliveUpiWebhookLogId: oliveUpiWebhookLog.id });
    } catch (error) {
      await this.storeError({ oliveUpiWebhookLogId: oliveUpiWebhookLog.id }, Utils.collectionToString(error));
    }
  }

  public async retry({ oliveUpiWebhookLogId }: PayloadType): Promise<void> {
    try {
      await this.add({ oliveUpiWebhookLogId });
    } catch (error) {
      await this.storeError({ oliveUpiWebhookLogId }, Utils.collectionToString(error));
    }
  }

  private async getCustomerDetails(
    response: CustomerLookupResponse,
    urlSegments: UrlSegmentList,
  ): Promise<Customer | null> {
    for (const rule of this.customerLookupRules) {
      if (!rule.canHandle(response, urlSegments)) {
        continue;
      }

      return rule.resolve(response);
    }

    return null;
  }

  protected async process({ oliveUpiWebhookLogId }: PayloadType): Promise<boolean> {
    try {
      const oliveUpiWebhookLog = await OliveUpiWebhookLog.find(oliveUpiWebhookLogId);
      if (
        !oliveUpiWebhookLog?.responseEncrypted ||
        Utils.isEmptyObject(oliveUpiWebhookLog.responseEncrypted) ||
        !oliveUpiWebhookLog?.responseEncrypted?.data
      ) {
        throw 'Data not found';
      }
      const urlSegments = this.getUrlSegments(oliveUpiWebhookLog.url);
      const response = this.decryptAES(oliveUpiWebhookLog.responseEncrypted.data);
      const customer = await this.getCustomerDetails(response as OliveUpiWebhookPayloadType, urlSegments);

      if (!customer) {
        throw 'Customer not found';
      }

      const upiTransaction = await UpiTransactionService.storeFromWebhookLog({
        oliveUpiWebhookLog,
        response: response as OliveUpiWebhookPayloadType,
        customerId: customer.id,
        url: oliveUpiWebhookLog.url || '',
      });

      if (
        ![OliveUpiApiFeatureEnum.ACCOUNT_LINKED, OliveUpiApiFeatureEnum.VPA_UPDATED].includes(
          upiTransaction?.apiFeature as OliveUpiApiFeatureEnum,
        )
      ) {
        await UpiTransactionService.sendNotification(upiTransaction);
        if (
          upiTransaction.result === OliveUpiWebhookLogStatusEnum.SUCCESS &&
          upiTransaction.subType === OliveUpiTransactionSubTypeEnum.DEBIT &&
          [OliveUpiWebhookLogTransactionTypeEnum.PAYMENT, OliveUpiWebhookLogTransactionTypeEnum.COLLECT].includes(
            upiTransaction?.tranType as OliveUpiWebhookLogTransactionTypeEnum,
          )
        ) {
          await UpiTransactionService.creditNovioCoins({
            customerId: customer.id,
            response: response as OliveUpiActionWebhookPayloadType,
          });
        }

        if (
          upiTransaction.apiFeature === OliveUpiApiFeatureEnum.DEBIT_PAYMENT &&
          upiTransaction.apiSubFeature === OliveUpiApiSubFeatureEnum.PAYMENTS &&
          customer.upiStatus !== UpiStatusEnum.ACTIVATED
        ) {
          await Customer.validateUpdate(customer.id, {
            upiStatus: UpiStatusEnum.ACTIVATED,
          });
        }
      }
      if (
        [OliveUpiApiFeatureEnum.ACCOUNT_LINKED, OliveUpiApiFeatureEnum.VPA_UPDATED].includes(
          upiTransaction?.apiFeature as OliveUpiApiFeatureEnum,
        )
      ) {
        const vpaSyncParams = {
          customerId: customer.id,
          vpa: upiTransaction.profileVpa,
          accountType: upiTransaction.accountType,
          isNovioCard: upiTransaction.isNovioCardLinked,
        };

        let shouldUpdateCustomerOliveUpiVpa = false;

        if (upiTransaction.apiSubFeature === OliveUpiApiSubFeatureEnum.PARTNER_ONBOARDING) {
          ({ shouldUpdateCustomerOliveUpiVpa } =
            await CustomerUpiAccountService.handlePartnerBankOnboarded(vpaSyncParams));
        } else if (upiTransaction.apiSubFeature === OliveUpiApiSubFeatureEnum.VPA_PROFILE) {
          ({ shouldUpdateCustomerOliveUpiVpa } = await CustomerUpiAccountService.handleProfileVpaUpdate(vpaSyncParams));
        }

        await Customer.validateUpdate(customer.id, {
          ...(shouldUpdateCustomerOliveUpiVpa ? { oliveUpiVpa: upiTransaction.profileVpa } : {}),
          isUpiActive: true,
          upiStatus: UpiStatusEnum.REGISTERED,
          meta: { ...customer.meta, showUpi: 'true' },
          ...(customer.upiStatus !== UpiStatusEnum.ACTIVATED ? { upiStatus: UpiStatusEnum.REGISTERED } : {}),
        });
        await this.emitCustomerUpiRegisteredEvent(customer.id);
      }

      await UpiWebhookEventQueue.send({
        upiTransactionId: upiTransaction.id,
        customerId: customer.id,
        oliveUpiWebhookLogId,
      });

      const transactionType = (upiTransaction.tranType as OliveUpiWebhookLogTransactionTypeEnum) || '';
      await OliveUpiWebhookLog.validateUpdate(oliveUpiWebhookLog.id, {
        response: response as OliveUpiWebhookPayloadType,
        processed: true,
        processedAt: DateTime.local().toUTC(),
        customerId: customer.id,
        isTransactionProcessed: true,
        transactionType: transactionType,
        error: false,
      });
      return true;
    } catch (error) {
      this.storeError({ oliveUpiWebhookLogId }, Utils.collectionToString(error));
      return false;
    }
  }

  private getCustomerMobile({
    api,
    transactionType,
    payeeInfo,
    payerInfo,
  }: {
    api: OliveUpiWebhookLogApiTypeEnum | string;
    transactionType: OliveUpiWebhookLogTransactionTypeEnum;
    payeeInfo: OliveUpiPayeeInfoType;
    payerInfo: OliveUpiPayerInfoType;
  }): number | null {
    const mobileResolutionContext: MobileResolutionContext = {
      api,
      transactionType,
      payeeInfo,
      payerInfo,
    };

    for (const rule of this.mobileResolverRules) {
      if (!rule.canHandle(mobileResolutionContext)) {
        continue;
      }

      return this.sanitizeInputMobile(rule.getMobile(mobileResolutionContext));
    }

    return null;
  }

  private getUrlSegments(url?: string | null): UrlSegmentList {
    return url?.split('/') ?? [];
  }

  private hasUrlSegment(urlSegments: UrlSegmentList, segment: string): boolean {
    return urlSegments.includes(segment);
  }

  private getRequiredMobile(mobile: string | undefined, errorMessage: string): number {
    const sanitizedMobile = this.sanitizeInputMobile(mobile);

    if (!sanitizedMobile) {
      throw errorMessage;
    }

    return sanitizedMobile;
  }

  private sanitizeInputMobile(mobile?: string): number | null {
    if (mobile && mobile.length > 10) {
      return Number(mobile.substring(2) ?? null);
    }

    return mobile ? Number(mobile) : null;
  }

  public decryptAES<T>(encryptedData: string): T {
    try {
      const key = this.decryptionKey;
      const skey = Buffer.from(key, 'base64');
      const decodedEncryptedData = Buffer.from(encryptedData, 'base64');

      const iv = decodedEncryptedData.subarray(0, 16);
      const authTag = decodedEncryptedData.subarray(-16);
      const encryptedBuffer = decodedEncryptedData.subarray(16, -16);

      const decipher = crypto.createDecipheriv('aes-256-gcm', skey, iv);
      decipher.setAuthTag(authTag);
      const decryptedData = Buffer.concat([decipher.update(encryptedBuffer), decipher.final()]);

      return JSON.parse(decryptedData.toString('utf8'));
    } catch (error) {
      throw error;
    }
  }

  private get decryptionKey(): string {
    return Env.get('OLIVE_AES_KEY');
  }
}

export default new OliveUpiQueue();
