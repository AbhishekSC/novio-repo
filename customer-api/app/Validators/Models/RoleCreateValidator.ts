import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { AdminRolesEnum } from 'Contracts/enums/Core';

export default class RoleCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.enum(Object.values(AdminRolesEnum)),
    creditCard: schema.object().members({
      hasAccess: schema.boolean(),
      canViewList: schema.boolean(),
      operations: schema.object().members({
        create: schema.boolean(),
        read: schema.boolean(),
        update: schema.boolean(),
        delete: schema.boolean(),
      }),
    }),
    personalLoan: schema.object().members({
      hasAccess: schema.boolean(),
      canViewList: schema.boolean(),
      operations: schema.object().members({
        create: schema.boolean(),
        read: schema.boolean(),
        update: schema.boolean(),
        delete: schema.boolean(),
      }),
    }),
    report: schema.object().members({
      hasAccess: schema.boolean(),
      canViewList: schema.boolean(),
      operations: schema.object().members({
        create: schema.boolean(),
        read: schema.boolean(),
        update: schema.boolean(),
        delete: schema.boolean(),
      }),
      onboarding: schema.boolean(),
      creditCards: schema.boolean(),
      customerListing: schema.boolean(),
      creditScore: schema.boolean(),
      valuePack: schema.boolean(),
      customerValuePack: schema.boolean(),
      sbmWelcomeOffers: schema.boolean(),
      spenseCallback: schema.boolean(),
      dcbSpenseCallback: schema.boolean(),
      customerSbmSummary: schema.boolean(),
      customerSbmTransactionLedger: schema.boolean(),
      customerDcbSummary: schema.boolean(),
      customerDcbTransactionLedger: schema.boolean(),
      customerReward: schema.boolean(),
      customerLeadReport: schema.boolean(),
      referEarnReport: schema.boolean(),
      onarrivalReport: schema.boolean(),
    }),
    valuePacks: schema.object().members({
      hasAccess: schema.boolean(),
      canViewList: schema.boolean(),
      operations: schema.object().members({
        create: schema.boolean(),
        read: schema.boolean(),
        update: schema.boolean(),
        delete: schema.boolean(),
      }),
    }),
    customer: schema.object().members({
      hasAccess: schema.boolean(),
      canViewList: schema.boolean(),
      operations: schema.object().members({
        create: schema.boolean(),
        read: schema.boolean(),
        update: schema.boolean(),
        delete: schema.boolean(),
      }),
      canSearch: schema.boolean(),
      canFilterSearch: schema.boolean(),
      canListRegisteredCustomer: schema.boolean(),
      canListRegistrationCustomer: schema.boolean(),
      profile: schema.object().members({
        hasAccess: schema.boolean(),
        hasAccessToCredilioHistory: schema.boolean(),
        canUnmask: schema.object().members({
          mobile: schema.boolean(),
          bureauScore: schema.boolean(),
          pan: schema.boolean(),
          dateOfBirth: schema.boolean(),
          email: schema.boolean.optional(),
          sbmEmail: schema.boolean.optional(),
          dcbEmail: schema.boolean.optional(),
        }),
      }),
      customerSbmSummary: schema.object.optional().members({
        hasAccess: schema.boolean.optional(),
        canUnmask: schema.object.optional().members({
          creditLimit: schema.boolean(),
          maritalStatus: schema.boolean(),
          gender: schema.boolean(),
          age: schema.boolean(),
          permanentAddress: schema.boolean(),
          presentAddress: schema.boolean(),
          totalTransactionAmount: schema.boolean(),
          atmTransactionAmount: schema.boolean(),
          onlineTransactionAmount: schema.boolean(),
          domesticAtmEnabled: schema.boolean(),
          domesticPosEnabled: schema.boolean(),
          domesticOnlineEnabled: schema.boolean(),
          domesticContactlessEnabled: schema.boolean(),
          internationalAtmEnabled: schema.boolean(),
          internationalPosEnabled: schema.boolean(),
          internationalOnlineEnabled: schema.boolean(),
          internationalContactlessEnabled: schema.boolean(),
        }),
      }),
      customerDcbSummary: schema.object.optional().members({
        hasAccess: schema.boolean.optional(),
        canUnmask: schema.object.optional().members({
          creditLimit: schema.boolean(),
          maritalStatus: schema.boolean(),
          gender: schema.boolean(),
          age: schema.boolean(),
          permanentAddress: schema.boolean(),
          presentAddress: schema.boolean(),
          totalTransactionAmount: schema.boolean(),
          atmTransactionAmount: schema.boolean(),
          onlineTransactionAmount: schema.boolean(),
          domesticAtmEnabled: schema.boolean(),
          domesticPosEnabled: schema.boolean(),
          domesticOnlineEnabled: schema.boolean(),
          domesticContactlessEnabled: schema.boolean(),
          internationalAtmEnabled: schema.boolean(),
          internationalPosEnabled: schema.boolean(),
          internationalOnlineEnabled: schema.boolean(),
          internationalContactlessEnabled: schema.boolean(),
        }),
      }),
      bureau: schema.object().members({
        hasAccess: schema.boolean(),
        canViewSummary: schema.boolean(),
      }),
      timeline: schema.object().members({
        hasAccess: schema.boolean(),
        comments: schema.object().members({
          hasAccess: schema.boolean(),
          canViewList: schema.boolean(),
          operations: schema.object().members({
            create: schema.boolean(),
            read: schema.boolean(),
            update: schema.boolean(),
            delete: schema.boolean(),
          }),
        }),
      }),
    }),
    misUpload: schema.object.optional().members({
      hasAccess: schema.boolean.optional(),
      canViewList: schema.boolean.optional(),
      operations: schema.object.optional().members({
        create: schema.boolean.optional(),
        read: schema.boolean.optional(),
        update: schema.boolean.optional(),
        delete: schema.boolean.optional(),
      }),
    }),
    sbmWelcomeOfferUpload: schema.object.optional().members({
      hasAccess: schema.boolean.optional(),
      canViewList: schema.boolean.optional(),
      operations: schema.object.optional().members({
        create: schema.boolean.optional(),
        read: schema.boolean.optional(),
        update: schema.boolean.optional(),
        delete: schema.boolean.optional(),
      }),
    }),
    promotionalCoin: schema.object.optional().members({
      hasAccess: schema.boolean.optional(),
      canViewList: schema.boolean.optional(),
      operations: schema.object.optional().members({
        create: schema.boolean.optional(),
        read: schema.boolean.optional(),
        update: schema.boolean.optional(),
        delete: schema.boolean.optional(),
      }),
    }),
    referEarnPayoutUpload: schema.object.optional().members({
      hasAccess: schema.boolean.optional(),
      canViewList: schema.boolean.optional(),
      operations: schema.object.optional().members({
        create: schema.boolean.optional(),
        read: schema.boolean.optional(),
        update: schema.boolean.optional(),
        delete: schema.boolean.optional(),
      }),
    }),
    sbmUserRetentionUpload: schema.object.optional().members({
      hasAccess: schema.boolean.optional(),
      canViewList: schema.boolean.optional(),
      operations: schema.object.optional().members({
        create: schema.boolean.optional(),
        read: schema.boolean.optional(),
        update: schema.boolean.optional(),
        delete: schema.boolean.optional(),
      }),
    }),
    spendVoucherCode: schema.object.optional().members({
      hasAccess: schema.boolean.optional(),
      canViewList: schema.boolean.optional(),
      operations: schema.object.optional().members({
        create: schema.boolean.optional(),
        read: schema.boolean.optional(),
        update: schema.boolean.optional(),
        delete: schema.boolean.optional(),
      }),
    }),
    spendVoucherQualification: schema.object.optional().members({
      hasAccess: schema.boolean.optional(),
      canViewList: schema.boolean.optional(),
      operations: schema.object.optional().members({
        create: schema.boolean.optional(),
        read: schema.boolean.optional(),
        update: schema.boolean.optional(),
        delete: schema.boolean.optional(),
      }),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    '*.required': '{{ field }} is required.',
    '*.boolean': '{{ field }} must be a boolean',
  };
}
