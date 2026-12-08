import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { SingularEventEnum } from 'App/Libraries/Singular/contract/enums';
import {
  SpenseEventNamesEnum,
  SpenseWebhookEventDataTypeEnum,
  SpenseWebhookEventStatusEnum,
  SpenseGenderEnum,
  SpenseAddressTypeEnum,
  SpensePreferredAddressEnum,
  SpenseWebhookNameEnum,
  CredilioGildStatusEnum,
  CredilioGildSubStatusEnum,
  DefaultDecryptedDataEventCodeEnum,
  SpenseWebhookEventDataCodeEnum,
  ThresholdChangeStatusEnum,
  SbmPanFlowTypeEnum,
} from 'Contracts/enums/SbmSpense';
import { SpenseDropOffEventNames } from 'Contracts/constants/Spense';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';

export type SpenseWebhookBodyType = {
  key: string;
  encrypted: string;
};

export type SpenseWebookEventAttributeType2 = {
  vkyc_link?: string;
  code?: string;
  spenseCreatedAt?: string;
  type?: string;
  aadhaarExpiryBasisKarza?: string;
  usage?: string | null;
  threshold?: number | null;
  vkycEndTime?: string;
  fd_application_flow: string;
};

export type SpenseWebookEventAttributeType = SpenseWebookEventAttributeType2 &
  (
    | {
        eventName: SpenseWebhookNameEnum.BANKING_ONBOARDING_PAN_INPUT;
        vkyc_link?: string;
        webhookData: {
          dob: string;
        };
      }
    | {
        eventName: SpenseWebhookNameEnum.BANKING_ONBOARDING_ACCOUNT;
        vkyc_link?: string;
        webhookData: {
          fd_amount_selected: number;
        };
      }
    | {
        eventName:
          | SpenseWebhookNameEnum.BANKING_ONBOARDING_EMAIL_INPUT
          | SpenseWebhookNameEnum.BANKING_ONBOARDING_EMAIL
          | SpenseWebhookNameEnum.BANKING_ONBOARDING_EMAIL_BLACKLIST;
        vkyc_link?: string;
        webhookData: {
          email: string;
        };
      }
    | {
        eventName: SpenseWebhookNameEnum.BANKING_ONBOARDING_NOMINEE;
        vkyc_link?: string;
        webhookData: {
          nominee_status: string;
        };
      }
    | {
        eventName: SpenseWebhookNameEnum.BANKING_ONBOARDING_VKYC_WEBLINK;
        vkyc_link?: string;
        webhookData: {
          url: string;
        };
      }
    | {
        eventName: SpenseWebhookNameEnum.BANKING_ONBOARDING_VKYC_STATUS;
        vkyc_link?: string;
        webhookData: {
          vkyc_status: string;
          sub_status: string;
        };
      }
    | {
        eventName: SpenseWebhookNameEnum.BANKING_ONBOARDING_SC_CREATE;
        vkyc_link?: string;
        webhookData: {
          cif_status: string;
        };
      }
    | {
        eventName:
          | SpenseWebhookNameEnum.BANKING_ONBOARDING_VKYC_MAX_ATTEMPT
          | SpenseWebhookNameEnum.BANKING_ONBOARDING_VKYC_SKIPPED
          | SpenseWebhookNameEnum.BANKING_ONBOARDING_PAYMENT_REFUND_STATUS
          | SpenseWebhookNameEnum.BANKING_ONBOARDING_PAYMENT_REFUND
          | SpenseWebhookNameEnum.BANKING_ONBOARDING_BUSINESS_VALIDATION
          | SpenseWebhookNameEnum.BANKING_ONBOARDING_AGE_CHECK
          | SpenseWebhookNameEnum.BANKING_ONBOARDING_AADHAAR_VALIDATE
          | SpenseWebhookNameEnum.BANKING_ONBOARDING_AADHAAR_EXPIRY
          | SpenseWebhookNameEnum.BANKING_ONBOARDING_AADHAAR_EXPIRED
          | SpenseWebhookNameEnum.BANKING_ONBOARDING_PERMANENTLY_SUSPENDED
          | SpenseWebhookNameEnum.BANKING_ONBOARDING_MISMATCH_CONTACT_INFO;
        vkyc_link?: string;
        webhookData: {
          type?: string;
          message?: string;
          status?: string;
          code?: string;
          webhook_name?: string;
        };
      }
    | {
        eventName: string;
        vkyc_link?: string;
        webhookData: Record<string, unknown>;
      }
  );

export type DefaultDecryptedDataEventType = {
  data: Partial<{
    type: SpenseWebhookEventDataTypeEnum;
    message: string;
    code: DefaultDecryptedDataEventCodeEnum;
  }>;
};

export type SpenseDecryptedDataType = {
  context: {
    module: string;
    email: string;
    phone: number;
    attributes: {
      customerId: string;
      journeyType?: SpenseJourneyTypeEnum;
    };
  };
  event:
    | SpenseDecryptedDropoffEventDataType
    | SpenseDecryptedDataType1
    | SpenseDecryptedDataType2
    | SpenseDecryptedDataType3
    | SpenseDecryptedDataType4
    | SpenseDecryptedDataType5
    | SpenseDecryptedDataType6
    | SpenseDecryptedDataType7
    | SpenseDecryptedDataType8
    | SpenseDecryptedDataType9
    | SpenseDecryptedDataType10
    | SpenseDecryptedDataType11
    | SpenseDecryptedDataType12
    | SpenseDecryptedDataType13
    | SpenseDecryptedDataType14
    | SpenseDecryptedDataType15
    | SpenseDecryptedDataType16
    | SpenseDecryptedDataType17
    | SpenseDecryptedDataType18
    | SpenseDecryptedDataType19
    | SpenseDecryptedDataType20
    | SpenseDecryptedDataType21
    | SpenseDecryptedDataType22
    | SpenseDecryptedDataType23
    | SpenseDecryptedDataType24
    | SpenseDecryptedDataType25
    | SpenseDecryptedDataType26
    | SpenseDecryptedDataType27
    | SpenseDecryptedDataType28
    | SpenseDecryptedDataType29
    | SpenseDecryptedDataType30
    | SpenseDecryptedDataType31
    | SpenseDecryptedDataType32
    | SpenseDecryptedDataType33
    | SpenseDecryptedDataType34;
};

export type SpenseDecryptedDataType1 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_ACCOUNT;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_ACCOUNT_UPDATE_SUCCESS;
  };
};

export type SpenseDecryptedDataType2 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_PHONE_INPUT;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_PHONE_OTP_SENT_SUCCESS;
  };
};

export type SpenseDecryptedDataType3 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_PHONE;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_PHONE_OTP_VERIFY_SUCCESS;
  };
};

export type SpenseDecryptedDataType4 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_PHONE_INPUT;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_PHONE_OTP_SENT_SUCCESS;
  };
};

export type SpenseDecryptedDataType5 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_EMAIL;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_EMAIL_OTP_VERIFY_SUCCESS;
  };
};

export type SpenseDecryptedDataType6 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_PAN_INPUT;
  created_at?: string;
  data:
    | {
        type?: SpenseWebhookEventDataTypeEnum.ERROR;
        message?: string;
        code?: SpenseWebhookEventDataCodeEnum.PAN_NAME_MATCH_FAILED;
      }
    | {
        type?: SpenseWebhookEventDataTypeEnum.SUCCESS;
        message?: string;
        code?: SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_PAN_UPDATE_SUCCESS;
      };
};

export type SpenseDecryptedDataType7 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_PAN;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
    flow_type?: SbmPanFlowTypeEnum;
  };
};

export type SpenseDecryptedDataType8 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_CUSTOMER_DUPLICATE_CHECK;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
    customer_id?: string | false;
  };
};

export type SpenseDecryptedDataType9 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR_INPUT;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?:
      | SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_AADHAAR_OTP_SENT_SUCCESS
      | SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_AADHAAR_VERIFY_SUCCESS;
  };
};

export type SpenseDecryptedDataType10 = {
  name:
    | SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR_VALIDATE
    | SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_REFUND_STATUS
    | SpenseEventNamesEnum.BANKING_ONBOARDING_BUSINESS_VALIDATION
    | SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR_EXPIRY
    | SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR_EXPIRED
    | SpenseEventNamesEnum.BANKING_ONBOARDING_AADHAAR
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_NO_TRANSACTION_BILLING_MONTH
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_ACTIVATION_FAILURE;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
    status?: SpenseWebhookEventStatusEnum;
    title?: string;
    description?: string;
  };
};

export type SpenseDecryptedDataType11 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_NAME_MATCH;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
    match?: number;
    status?: SpenseWebhookEventStatusEnum;
  };
};

export type SpenseDecryptedDataType12 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_APPLICATION;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_CAF_UPDATED_SUCCESS;
  };
};

export type SpenseDecryptedDataType13 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_ADDRESS;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_ADDRESS_UPDATE_SUCCESS;
  };
};

export type SpenseDecryptedDataType14 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_NOMINEE;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_NOMINEE_UPDATE_SUCCESS;
  };
};

export type SpenseDecryptedDataType15 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_TERMS_INPUT;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_TERMS_OTP_SENT_SUCCESS;
  };
};

export type SpenseDecryptedDataType16 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_TERMS;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_TERMS_VERIFY_SUCCESS;
  };
};

export type SpenseDecryptedDataType17 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_FUNDING_ACCOUNT_INPUT;
  created_at?: string;
  data:
    | {
        type?: SpenseWebhookEventDataTypeEnum.SUCCESS;
        message?: string;
        code?:
          | SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_FUNDING_ACCOUNT_VALIDATION_FAILURE
          | SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_FUNDING_ACCOUNT_VALIDATION_SUCCESS;
      }
    /**
     * TODO:
     *       Verify code here, because in received webhook,
     *       we received wrong code against SpenseWebhookEventDataTypeEnum.ERROR type,
     *       code expected = SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_FUNDING_ACCOUNT_VALIDATION_FAILURE
     *       code received = SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_FUNDING_ACCOUNT_VALIDATION_SUCCESS
     **/
    | {
        type?: SpenseWebhookEventDataTypeEnum.ERROR;
        message?: string;
        code?:
          | SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_FUNDING_ACCOUNT_VALIDATION_SUCCESS
          | SpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_FUNDING_ACCOUNT_VALIDATION_FAILURE;
      };
};

export type SpenseDecryptedDataType18 = {
  name:
    | SpenseEventNamesEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_PAYBILL_PAYMENT_STATUS;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    status?: SpenseWebhookEventStatusEnum;
    message?: string;
    code?: string;
  };
};

export type SpenseDecryptedDataType19 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_SETUP;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
  };
};

export type SpenseDecryptedDataType20 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_WEBLINK;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
    url?: string;
  };
};

export type SpenseDecryptedDataType21 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: SpenseWebhookEventDataCodeEnum;
    status?:
      | SpenseWebhookEventStatusEnum.PENDING
      | SpenseWebhookEventStatusEnum.FAILURE
      | SpenseWebhookEventStatusEnum.SUCCESS
      | SpenseWebhookEventStatusEnum.AGENT_SUCCESS;

    bank?: string;
    info?: {
      token?: string;
      weblink?: {
        webLink?: string;
        transactionId?: string;
        linkExpiryTimestamp?: number;
      };
      transaction_id?: string;
      transaction_events?: {
        result?: {
          data?: {
            data?: {
              sessionId?: string;
              timeStamp?: string;
              customerId?: string;
              applicationId?: string;
              userAgentString?: string;
              customerArrivalTime?: string;
              agentId?: string;
              agentUserName?: string;
              callStartTime?: string;
              reason?: unknown | null;
              agentStatus?: string;
              callEndTime?: string;
              callDuration?: number;
              agentRemarks?: unknown | null;
              past?: {
                auditorId?: unknown | null;
                auditorUserName?: unknown | null;
              };
              present?: {
                auditorId?: string;
                auditorUserName?: string;
              };
            };
            event?: string;
            eventType?: string;
            requestId?: string;
            eventVersion?: string;
          }[];
          reason?: unknown | null;
          success?: boolean;
        };
        requestId?: string;
        statusCode?: number;
      };
    };
    user_id?: number;
    tenant_id?: number;
    created_at?: string;
    is_deleted?: number;
    modified_at?: string;
    onboarding_id?: number;
  };
};

export type SpenseDecryptedDataType22 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_CIF_CREATE;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum.SUCCESS | SpenseWebhookEventDataTypeEnum.ERROR;
    message?: string;
    code?: string;
    dob?: string;
    name?: string;
    email?: string;
    phone?: number;
    gender?: SpenseGenderEnum;
    address?: {
      city?: number;
      type?: SpenseAddressTypeEnum;
      state?: number;
      address_line_1?: string;
      address_line_2?: string;
      address_line_3?: string;
      address?: string;
      country?: string;
      category?: string;
      district?: string;
      landmark?: string;
      locality?: string;
      pincode?: number;
      start_date?: string;
      preferred_address?: SpensePreferredAddressEnum;
    }[];
    customer_id?: string | false;
  };
};

export type SpenseDecryptedDataType23 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_FD_CREATE;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
    account_number?: string;
  };
};

export type SpenseDecryptedDataType24 = {
  name:
    | SpenseEventNamesEnum.BANKING_ONBOARDING_SC_CREATE
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_CREATE_SUCCESS
    | SpenseEventNamesEnum.BANKING_MIGRATION_SC_CREATE;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
    valid?: boolean;
    card_id?: string; //KitId in M2P
    customer_id?: string; //entityId in M2P
  };
};

export type SpenseDecryptedDataType25 = {
  name: SpenseEventNamesEnum.BANKING_CREDIT_CARD_UTILIZATION;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    usage?: string;
  };
};

export type SpenseDecryptedDataType26 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_STATUS;
  created_at?: string;
  data: {
    code?: string;
    date?: string;
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    bank?: string;
    info?: {
      token?: string;
      weblink?: {
        webLink?: string;
        transactionId?: string;
        linkExpiryTimestamp?: number;
      };
      transaction_id?: string;
      transaction_events?: {
        data?: {
          data?: {
            sessionId?: string;
            timeStamp?: string;
            customerId?: string;
            applicationId?: string;
            userAgentString?: string;
            customerArrivalTime?: string;
            agentId?: string;
            agentUserName?: string;
            callStartTime?: string;
            reason?: string | null;
            agentStatus?: string;
            callEndTime?: string;
            callDuration?: number;
            agentRemarks?: string | null;
            past?: {
              auditorId?: unknown | null;
              auditorUserName?: unknown | null;
            };
            present?: {
              auditorId?: string;
              auditorUserName?: string;
            };
          };
          event?: string;
          eventType?: string;
          requestId?: string;
          eventVersion?: string;
        }[];
        reason?: unknown | null;
        success?: boolean;
      };
      requestId?: string;
      statusCode?: number;
    };
    status?: string;
    user_id?: number;
    tenant_id?: number;
    created_at?: string;
    is_deleted?: number;
    modified_at?: string;
    onboarding_id?: number;
  };
};

export type SpenseDecryptedDataType27 = {
  name: SpenseEventNamesEnum.BANKING_CREDIT_CARD_SET_LIMIT;
  created_at?: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    code?: string;
    message?: string;
    limit_changes: {
      control: {
        domestic: {
          atm: {
            enabled: boolean;
          };
          pos: {
            enabled: boolean;
          };
          online: {
            enabled: boolean;
          };
          contactless: {
            enabled: boolean;
          };
        };
        international: {
          atm: {
            enabled: boolean;
          };
          pos: {
            enabled: boolean;
          };
          online: {
            enabled: boolean;
          };
          contactless: {
            enabled: boolean;
          };
          enabled?: boolean;
          dynamic_currency_convert?: boolean;
        };
      };
    };
  };
};

export type SpenseDecryptedDataType28 = {
  name: SpenseEventNamesEnum.BANKING_CREDIT_CARD_PAYBILL_INITIATED;
  created_at?: string;
  data: {
    code?: string;
    type?: string;
    message?: string;
    payment_method?: string;
  };
};

export type SpenseDecryptedDataType29 = {
  name: SpenseEventNamesEnum.BANKING_CREDIT_CARD_NOT_ACTIVATED;
  created_at?: string;
  data: {
    code?: string;
    type?: string;
    message?: string;
    days?: number;
    alert?: string;
  };
};

export type SpenseDecryptedDataType30 = {
  name: SpenseEventNamesEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_PAYMENT_STATUS;
  created_at?: string;
  data: {
    code?: string;
    type?: string;
    message?: string;
    transaction_status?: string;
  };
};

export type SpenseDecryptedDataType31 = {
  name:
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_THRESHOLD
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_MIGRATION_THRESHOLD;
  created_at?: string;
  data: {
    code?: string;
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    value?: ThresholdChangeStatusEnum;
    threshold?: string | number | null;
  };
};

export type SpenseDecryptedDataType32 = {
  name: SpenseEventNamesEnum.BANKING_ONBOARDING_PAN_INPUT | SpenseEventNamesEnum.BANKING_ONBOARDING_VKYC_SETUP;
  created_at: string;
  data: {
    code?: string;
    type?: string;
    attempt?: number;
    message?: string;
  };
};

export type SpenseDecryptedDataType33 = {
  name:
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_INITIATE_CLOSURE_REQUEST
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_INITIATE_CLOSURE_OTP
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_OTP_VALIDATE
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_RETAIN_OTP
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_RETAIN_OTP_VALIDATE
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_APPROVED
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_CLOSURE_COMPLETED
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_SUCCESS
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_BLOCK
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_SET_BILLING_CYCLE;

  created_at: string;
  data: {
    code?: string;
    type?: string;
    message?: string;
  };
};

export type SpenseDecryptedDataType34 = {
  name: string;
  created_at: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: Record<string, any>;
};

export type SpenseDecryptedDataType35 = {
  name: SpenseEventNamesEnum.BANKING_CREDIT_CARD_ORDER | SpenseEventNamesEnum.BANKING_CREDIT_CARD_MIGRATION_ORDER;
  created_at: string;
  data: {
    code?: string;
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    credit_card_id?: number;
    credit_card_customer_id?: string;
  };
};

export type SpenseDecryptedDataType36 = {
  name:
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_STATEMENT_GENERATION
    | SpenseEventNamesEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_SUCCESS;
  created_at?: string;
  event_id?: number;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
  };
};

export type SpenseDecryptedDropoffEventDataType = {
  name:
    | (typeof SpenseDropOffEventNames)[SpenseEventNamesEnum.BANKING_ONBOARDING_PHONE_BLACKLIST]
    | (typeof SpenseDropOffEventNames)[SpenseEventNamesEnum.BANKING_ONBOARDING_EMAIL_BLACKLIST]
    | (typeof SpenseDropOffEventNames)[SpenseEventNamesEnum.BANKING_ONBOARDING_AML_CHECK]
    | (typeof SpenseDropOffEventNames)[SpenseEventNamesEnum.BANKING_ONBOARDING_STATE_CHECK]
    | (typeof SpenseDropOffEventNames)[SpenseEventNamesEnum.BANKING_ONBOARDING_PINCODE_CHECK]
    | (typeof SpenseDropOffEventNames)[SpenseEventNamesEnum.BANKING_ONBOARDING_AGE_CHECK]
    | (typeof SpenseDropOffEventNames)[SpenseEventNamesEnum.BANKING_ONBOARDING_NAME_MATCH]
    | (typeof SpenseDropOffEventNames)[SpenseEventNamesEnum.BANKING_ONBOARDING_PERMANENTLY_SUSPENDED]
    | (typeof SpenseDropOffEventNames)[SpenseEventNamesEnum.BANKING_ONBOARDING_MISMATCH_CONTACT_INFO]
    | (typeof SpenseDropOffEventNames)[SpenseEventNamesEnum.BANKING_ONBOARDING_DISTRICT_CHECK];
  created_at: string;
  data: {
    type?: SpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
    status?: SpenseWebhookEventStatusEnum;
    title?: string;
    reason?: string;
    description?: string;
    error_reason?: string;
    error_description?: string;
  };
};

export type SpenseWebhookEventToStatusMappingDataType = {
  status: CredilioGildStatusEnum;
  subStatus: CredilioGildSubStatusEnum | null;
  clevertapEvent?: CleverTapEventEnum;
  singularEvent?: SingularEventEnum;
  mixpanelEvent?: MixPanelEventsEnum;
  appsFlyerEvent?: AppsFlyerEventEnum;
};

export type SpenseWebhookEventToStatusMappingType = {
  [key in SpenseEventNamesEnum]: SpenseWebhookEventToStatusMappingDataType[];
};

export type SpenseAddressDetailsType = {
  city?: number;
  type?: SpenseAddressTypeEnum;
  state?: number;
  address_line_1?: string;
  address_line_2?: string;
  address_line_3?: string;
  address?: string;
  country?: string;
  category?: string;
  district?: string;
  landmark?: string;
  locality?: string;
  pincode?: number;
  start_date?: string;
  preferred_address?: SpensePreferredAddressEnum;
};
