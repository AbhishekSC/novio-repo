import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { AdminRolesEnum } from 'Contracts/enums/Core';

export default class RoleUpdateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    id: schema.enum(Object.values(AdminRolesEnum)),
    creditCard: schema.object.optional().members({
      hasAccess: schema.boolean.optional(),
      canViewList: schema.boolean.optional(),
      operations: schema.object.optional().members({
        create: schema.boolean.optional(),
        read: schema.boolean.optional(),
        update: schema.boolean.optional(),
        delete: schema.boolean.optional(),
      }),
    }),
    personalLoan: schema.object.optional().members({
      hasAccess: schema.boolean.optional(),
      canViewList: schema.boolean.optional(),
      operations: schema.object.optional().members({
        create: schema.boolean.optional(),
        read: schema.boolean.optional(),
        update: schema.boolean.optional(),
        delete: schema.boolean.optional(),
      }),
    }),
    report: schema.object.optional().members({
      hasAccess: schema.boolean.optional(),
      canViewList: schema.boolean.optional(),
      operations: schema.object.optional().members({
        create: schema.boolean.optional(),
        read: schema.boolean.optional(),
        update: schema.boolean.optional(),
        delete: schema.boolean.optional(),
      }),
      onboarding: schema.boolean.optional(),
      creditCards: schema.boolean.optional(),
      customerListing: schema.boolean.optional(),
      creditScore: schema.boolean.optional(),
      valuePack: schema.boolean.optional(),
      customerValuePack: schema.boolean.optional(),
      sbmWelcomeOffers: schema.boolean.optional(),
      spenseCallback: schema.boolean.optional(),
      dcbSpenseCallback: schema.boolean.optional(),
      customerSbmSummary: schema.boolean.optional(),
      customerSbmTransactionLedger: schema.boolean.optional(),
      customerDcbSummary: schema.boolean(),
      customerDcbTransactionLedger: schema.boolean(),
      customerReward: schema.boolean.optional(),
      customerLeadReport: schema.boolean(),
      referEarnReport: schema.boolean(),
      onarrivalReport: schema.boolean(),
    }),
    valuePacks: schema.object.optional().members({
      hasAccess: schema.boolean.optional(),
      canViewList: schema.boolean.optional(),
      operations: schema.object.optional().members({
        create: schema.boolean.optional(),
        read: schema.boolean.optional(),
        update: schema.boolean.optional(),
        delete: schema.boolean.optional(),
      }),
    }),
    customer: schema.object.optional().members({
      hasAccess: schema.boolean.optional(),
      canViewList: schema.boolean.optional(),
      operations: schema.object.optional().members({
        create: schema.boolean.optional(),
        read: schema.boolean.optional(),
        update: schema.boolean.optional(),
        delete: schema.boolean.optional(),
      }),
      canSearch: schema.boolean.optional(),
      canFilterSearch: schema.boolean.optional(),
      canListRegisteredCustomer: schema.boolean.optional(),
      canListRegistrationCustomer: schema.boolean.optional(),
      profile: schema.object.optional().members({
        hasAccess: schema.boolean.optional(),
        hasAccessToCredilioHistory: schema.boolean.optional(),
        canUnmask: schema.object.optional().members({
          mobile: schema.boolean.optional(),
          bureauScore: schema.boolean.optional(),
          pan: schema.boolean.optional(),
          dateOfBirth: schema.boolean.optional(),
          email: schema.boolean.optional(),
          sbmEmail: schema.boolean.optional(),
          dcbEmail: schema.boolean.optional(),
        }),
      }),
      customerSbmSummary: schema.object.optional().members({
        hasAccess: schema.boolean.optional(),
        canUnmask: schema.object.optional().members({
          creditLimit: schema.boolean.optional(),
          maritalStatus: schema.boolean.optional(),
          gender: schema.boolean.optional(),
          age: schema.boolean.optional(),
          permanentAddress: schema.boolean.optional(),
          presentAddress: schema.boolean.optional(),
          totalTransactionAmount: schema.boolean.optional(),
          atmTransactionAmount: schema.boolean.optional(),
          onlineTransactionAmount: schema.boolean.optional(),
          domesticAtmEnabled: schema.boolean.optional(),
          domesticPosEnabled: schema.boolean.optional(),
          domesticOnlineEnabled: schema.boolean.optional(),
          domesticContactlessEnabled: schema.boolean.optional(),
          internationalAtmEnabled: schema.boolean.optional(),
          internationalPosEnabled: schema.boolean.optional(),
          internationalOnlineEnabled: schema.boolean.optional(),
          internationalContactlessEnabled: schema.boolean.optional(),
        }),
      }),
      customerDcbSummary: schema.object.optional().members({
        hasAccess: schema.boolean.optional(),
        canUnmask: schema.object.optional().members({
          creditLimit: schema.boolean.optional(),
          maritalStatus: schema.boolean.optional(),
          gender: schema.boolean.optional(),
          age: schema.boolean.optional(),
          permanentAddress: schema.boolean.optional(),
          presentAddress: schema.boolean.optional(),
          totalTransactionAmount: schema.boolean.optional(),
          atmTransactionAmount: schema.boolean.optional(),
          onlineTransactionAmount: schema.boolean.optional(),
          domesticAtmEnabled: schema.boolean.optional(),
          domesticPosEnabled: schema.boolean.optional(),
          domesticOnlineEnabled: schema.boolean.optional(),
          domesticContactlessEnabled: schema.boolean.optional(),
          internationalAtmEnabled: schema.boolean.optional(),
          internationalPosEnabled: schema.boolean.optional(),
          internationalOnlineEnabled: schema.boolean.optional(),
          internationalContactlessEnabled: schema.boolean.optional(),
        }),
      }),
      bureau: schema.object.optional().members({
        hasAccess: schema.boolean.optional(),
        canViewSummary: schema.boolean.optional(),
      }),
      timeline: schema.object.optional().members({
        hasAccess: schema.boolean.optional(),
        comments: schema.object.optional().members({
          hasAccess: schema.boolean.optional(),
          canViewList: schema.boolean.optional(),
          operations: schema.object.optional().members({
            create: schema.boolean.optional(),
            read: schema.boolean.optional(),
            update: schema.boolean.optional(),
            delete: schema.boolean.optional(),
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
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    '*.boolean': '{{ field }} must be a boolean',
  };
}
