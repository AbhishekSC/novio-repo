import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { SingularEventEnum } from 'App/Libraries/Singular/contract/enums';
import {
  DcbSpenseEventNameEnum,
  DcbSpenseWebhookEventDataTypeEnum,
  DcbSpenseWebhookEventStatusEnum,
  DcbSpenseGenderEnum,
  DcbSpenseAddressTypeEnum,
  DcbSpensePreferredAddressEnum,
  DcbSpenseWebhookNameEnum,
  DcbCustomerStatusEnum,
  DcbCustomerSubStatusEnum,
  DcbDefaultDecryptedDataEventCodeEnum,
  DcbSpenseWebhookEventDataCodeEnum,
  DcbSpenseEventUserCategoryEnum,
} from 'Contracts/enums/DcbSpense';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { SpenseJourneyTypeEnum } from 'Contracts/enums/SpenseCommon';
import { DcbSpenseDropOffEventNames } from 'Contracts/constants/DcbSpense';
import { AppsFlyerEventEnum } from 'App/Libraries/AppsFlyer/contract/enums';
import { ThresholdChangeStatusEnum } from 'Contracts/enums/SbmSpense';

export type DcbSpenseWebhookBodyType = {
  key: string;
  encrypted: string;
};

export type DcbSpenseWebhookLogType = {
  logId: number;
};

export type DcbSpenseWebookEventAttributeType2 = {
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

export type DcbSpenseWebookEventAttributeType = DcbSpenseWebookEventAttributeType2 &
  (
    | {
        eventName: DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_PAN_INPUT;
        vkyc_link?: string;
        webhookData: {
          dob: string;
        };
      }
    | {
        eventName: DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_ACCOUNT;
        vkyc_link?: string;
        webhookData: {
          fd_amount_selected: number;
        };
      }
    | {
        eventName:
          | DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_EMAIL_INPUT
          | DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_EMAIL;
        vkyc_link?: string;
        webhookData: {
          email: string;
        };
      }
    | {
        eventName: DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_NOMINEE;
        vkyc_link?: string;
        webhookData: {
          nominee_status: string;
        };
      }
    | {
        eventName: DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_VKYC_WEBLINK;
        vkyc_link?: string;
        webhookData: {
          url: string;
        };
      }
    | {
        eventName: DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_VKYC_STATUS;
        vkyc_link?: string;
        webhookData: {
          vkyc_status: string;
          sub_status: string;
        };
      }
    | {
        eventName: DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_SC_CREATE;
        vkyc_link?: string;
        webhookData: {
          cif_status: string;
        };
      }
    | {
        eventName:
          | DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_VKYC_SKIPPED
          | DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_BUSINESS_VALIDATION
          | DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_AGE_CHECK
          | DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_AADHAAR_EXPIRY
          | DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_PERMANENTLY_SUSPENDED
          | DcbSpenseWebhookNameEnum.BANKING_ONBOARDING_MISMATCH_CONTACT_INFO;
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
    type: DcbSpenseWebhookEventDataTypeEnum;
    message: string;
    code: DcbDefaultDecryptedDataEventCodeEnum;
  }>;
};

export type DcbSpenseDecryptedDataType = {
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
    | DcbSpenseDecryptedDropoffEventDataType
    | DcbSpenseDecryptedDataType1
    | DcbSpenseDecryptedDataType2
    | DcbSpenseDecryptedDataType3
    | DcbSpenseDecryptedDataType4
    | DcbSpenseDecryptedDataType5
    | DcbSpenseDecryptedDataType6
    | DcbSpenseDecryptedDataType7
    | DcbSpenseDecryptedDataType8
    | DcbSpenseDecryptedDataType9
    | DcbSpenseDecryptedDataType10
    | DcbSpenseDecryptedDataType11
    | DcbSpenseDecryptedDataType12
    | DcbSpenseDecryptedDataType13
    | DcbSpenseDecryptedDataType14
    | DcbSpenseDecryptedDataType15
    | DcbSpenseDecryptedDataType16
    | DcbSpenseDecryptedDataType17
    | DcbSpenseDecryptedDataType18
    | DcbSpenseDecryptedDataType19
    | DcbSpenseDecryptedDataType20
    | DcbSpenseDecryptedDataType21
    | DcbSpenseDecryptedDataType22
    | DcbSpenseDecryptedDataType23
    | DcbSpenseDecryptedDataType24
    | DcbSpenseDecryptedDataType25
    | DcbSpenseDecryptedDataType26
    | DcbSpenseDecryptedDataType28
    | DcbSpenseDecryptedDataType29
    | DcbSpenseDecryptedDataType30
    | DcbSpenseDecryptedDataType31
    | DcbSpenseDecryptedDataType32
    | DcbSpenseDecryptedDataType33
    | DcbSpenseDecryptedDataType34;
};

export type DcbSpenseDecryptedDataType1 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_ACCOUNT;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_ACCOUNT_UPDATE_SUCCESS;
    card_category?: DcbSpenseEventUserCategoryEnum;
  };
};

export type DcbSpenseDecryptedDataType2 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_PHONE_INPUT;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_PHONE_OTP_SENT_SUCCESS;
  };
};

export type DcbSpenseDecryptedDataType3 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_PHONE;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_PHONE_OTP_VERIFY_SUCCESS;
  };
};

export type DcbSpenseDecryptedDataType4 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_PHONE_INPUT;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_PHONE_OTP_SENT_SUCCESS;
  };
};

export type DcbSpenseDecryptedDataType5 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_EMAIL;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_EMAIL_OTP_VERIFY_SUCCESS;
  };
};

export type DcbSpenseDecryptedDataType6 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_PAN_INPUT;
  created_at?: string;
  data:
    | {
        type?: DcbSpenseWebhookEventDataTypeEnum.ERROR;
        message?: string;
        code?: DcbSpenseWebhookEventDataCodeEnum.PAN_NAME_MATCH_FAILED;
      }
    | {
        type?: DcbSpenseWebhookEventDataTypeEnum.SUCCESS;
        message?: string;
        code?: DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_PAN_UPDATE_SUCCESS;
      };
};

export type DcbSpenseDecryptedDataType7 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_PAN;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
  };
};

export type DcbSpenseDecryptedDataType8 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_CUSTOMER_DUPLICATE_CHECK;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
    customer_id?: string | false;
  };
};

export type DcbSpenseDecryptedDataType9 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_AADHAAR_INPUT;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?:
      | DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_AADHAAR_OTP_SENT_SUCCESS
      | DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_AADHAAR_VERIFY_SUCCESS;
  };
};

export type DcbSpenseDecryptedDataType10 = {
  name:
    | DcbSpenseEventNameEnum.BANKING_ONBOARDING_BUSINESS_VALIDATION
    | DcbSpenseEventNameEnum.BANKING_ONBOARDING_AADHAAR_EXPIRY
    | DcbSpenseEventNameEnum.BANKING_ONBOARDING_AADHAAR
    | DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_NO_TRANSACTION_BILLING_MONTH
    | DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_ACTIVATION_FAILURE;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
    status?: DcbSpenseWebhookEventStatusEnum;
    title?: string;
    description?: string;
  };
};

export type DcbSpenseDecryptedDataType11 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_NAME_MATCH;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
    match?: number;
    status?: DcbSpenseWebhookEventStatusEnum;
  };
};

export type DcbSpenseDecryptedDataType12 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_APPLICATION;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_CAF_UPDATED_SUCCESS;
  };
};

export type DcbSpenseDecryptedDataType13 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_ADDRESS;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_ADDRESS_UPDATE_SUCCESS;
  };
};

export type DcbSpenseDecryptedDataType14 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_NOMINEE;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_NOMINEE_UPDATE_SUCCESS;
  };
};

export type DcbSpenseDecryptedDataType15 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_TERMS_INPUT;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_TERMS_OTP_SENT_SUCCESS;
  };
};

export type DcbSpenseDecryptedDataType16 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_TERMS;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_TERMS_VERIFY_SUCCESS;
  };
};

export type DcbSpenseDecryptedDataType17 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_FUNDING_ACCOUNT_INPUT;
  created_at?: string;
  data:
    | {
        type?: DcbSpenseWebhookEventDataTypeEnum.SUCCESS;
        message?: string;
        code?:
          | DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_FUNDING_ACCOUNT_VALIDATION_FAILURE
          | DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_FUNDING_ACCOUNT_VALIDATION_SUCCESS;
      }
    /**
     * TODO:
     *       Verify code here, because in received webhook,
     *       we received wrong code against DcbSpenseWebhookEventDataTypeEnum.ERROR type,
     *       code expected = DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_FUNDING_ACCOUNT_VALIDATION_FAILURE
     *       code received = DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_FUNDING_ACCOUNT_VALIDATION_SUCCESS
     **/
    | {
        type?: DcbSpenseWebhookEventDataTypeEnum.ERROR;
        message?: string;
        code?:
          | DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_FUNDING_ACCOUNT_VALIDATION_SUCCESS
          | DcbSpenseWebhookEventDataCodeEnum.BANK_ONBOARDING_FUNDING_ACCOUNT_VALIDATION_FAILURE;
      };
};

export type DcbSpenseDecryptedDataType18 = {
  name:
    | DcbSpenseEventNameEnum.BANKING_ONBOARDING_PAYMENT_STATUS_CHANGED
    | DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_PAYBILL_PAYMENT_STATUS;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    status?: DcbSpenseWebhookEventStatusEnum;
    message?: string;
    code?: string;
  };
};

export type DcbSpenseDecryptedDataType19 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_SETUP;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
  };
};

export type DcbSpenseDecryptedDataType20 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_WEBLINK;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
    url?: string;
  };
};

export type DcbSpenseDecryptedDataType21 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_STATUS;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: DcbSpenseWebhookEventDataCodeEnum;
    status?:
      | DcbSpenseWebhookEventStatusEnum.PENDING
      | DcbSpenseWebhookEventStatusEnum.FAILURE
      | DcbSpenseWebhookEventStatusEnum.SUCCESS
      | DcbSpenseWebhookEventStatusEnum.AGENT_SUCCESS;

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

export type DcbSpenseDecryptedDataType22 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_CIF_CREATE;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum.SUCCESS | DcbSpenseWebhookEventDataTypeEnum.ERROR;
    message?: string;
    code?: string;
    dob?: string;
    name?: string;
    email?: string;
    phone?: number;
    gender?: DcbSpenseGenderEnum;
    address?: {
      city?: number;
      type?: DcbSpenseAddressTypeEnum;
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
      preferred_address?: DcbSpensePreferredAddressEnum;
    }[];
    customer_id?: string | false;
  };
};

export type DcbSpenseDecryptedDataType23 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_FD_CREATE;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
    account_number?: string;
  };
};

export type DcbSpenseDecryptedDataType24 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_SC_CREATE;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
    valid?: boolean;
    card_id?: string; //KitId in M2P
    customer_id?: string; //entityId in M2P
  };
};

export type DcbSpenseDecryptedDataType25 = {
  name: DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_UTILIZATION;
  created_at?: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    usage?: string;
  };
};

export type DcbSpenseDecryptedDataType26 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_STATUS;
  created_at?: string;
  data: {
    code?: string;
    date?: string;
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    bank?: string;
    info?: {
      token?: string;
      weblink?: {
        webLink?: string;
        transactionId?: string;
        linkExpiryTimestamp?: number | string;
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

export type DcbSpenseDecryptedDataType28 = {
  name: DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_PAYBILL_INITIATED;
  created_at?: string;
  data: {
    code?: string;
    type?: string;
    message?: string;
    payment_method?: string;
  };
};

export type DcbSpenseDecryptedDataType29 = {
  name: DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_NOT_ACTIVATED;
  created_at?: string;
  data: {
    code?: string;
    type?: string;
    message?: string;
    days?: number;
    alert?: string;
  };
};

export type DcbSpenseDecryptedDataType30 = {
  name: DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_PAYMENT_STATUS;
  created_at?: string;
  data: {
    code?: string;
    type?: string;
    message?: string;
    transaction_status?: string;
  };
};

export type DcbSpenseDecryptedDataType31 = {
  name: DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_THRESHOLD;
  created_at?: string;
  data: {
    code?: string;
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    value?: ThresholdChangeStatusEnum;
    threshold?: string | number | null;
  };
};

export type DcbSpenseDecryptedDataType32 = {
  name: DcbSpenseEventNameEnum.BANKING_ONBOARDING_PAN_INPUT | DcbSpenseEventNameEnum.BANKING_ONBOARDING_VKYC_SETUP;
  created_at: string;
  data: {
    code?: string;
    type?: string;
    attempt?: number;
    message?: string;
  };
};

export type DcbSpenseDecryptedDataType33 = {
  name:
    | DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_INITIATE_CLOSURE_REQUEST
    | DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_CLOSURE_OTP_VALIDATE
    | DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_RETAIN_OTP
    | DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_RETAIN_OTP_VALIDATE
    | DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_CLOSURE_APPROVED
    | DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_CLOSURE_COMPLETED
    | DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ACTIVATE_VIRTUAL_SUCCESS
    | DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ACTIVATE_PHYSICAL_SUCCESS
    | DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_BLOCK;

  created_at: string;
  data: {
    code?: string;
    type?: string;
    message?: string;
  };
};

export type DcbSpenseDecryptedDataType34 = {
  name: string;
  created_at: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: Record<string, any>;
};

export type DcbSpenseDecryptedDataType35 = {
  name: DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ORDER;
  created_at: string;
  data: {
    code?: string;
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    credit_card_id?: number;
    credit_card_customer_id?: string;
  };
};

export type DcbSpenseDecryptedDataType36 = {
  name: DcbSpenseEventNameEnum.BANKING_CREDIT_CARD_ENHANCE_LIMIT_SUCCESS;
  created_at?: string;
  event_id?: number;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
  };
};

export type DcbSpenseDecryptedDropoffEventDataType = {
  name:
    | (typeof DcbSpenseDropOffEventNames)[DcbSpenseEventNameEnum.BANKING_ONBOARDING_PHONE_BLACKLIST]
    | (typeof DcbSpenseDropOffEventNames)[DcbSpenseEventNameEnum.BANKING_ONBOARDING_STATE_CHECK]
    | (typeof DcbSpenseDropOffEventNames)[DcbSpenseEventNameEnum.BANKING_ONBOARDING_PINCODE_CHECK]
    | (typeof DcbSpenseDropOffEventNames)[DcbSpenseEventNameEnum.BANKING_ONBOARDING_AGE_CHECK]
    | (typeof DcbSpenseDropOffEventNames)[DcbSpenseEventNameEnum.BANKING_ONBOARDING_NAME_MATCH]
    | (typeof DcbSpenseDropOffEventNames)[DcbSpenseEventNameEnum.BANKING_ONBOARDING_PERMANENTLY_SUSPENDED]
    | (typeof DcbSpenseDropOffEventNames)[DcbSpenseEventNameEnum.BANKING_ONBOARDING_MISMATCH_CONTACT_INFO]
    | (typeof DcbSpenseDropOffEventNames)[DcbSpenseEventNameEnum.BANKING_ONBOARDING_DISTRICT_CHECK];
  created_at: string;
  data: {
    type?: DcbSpenseWebhookEventDataTypeEnum;
    message?: string;
    code?: string;
    status?: DcbSpenseWebhookEventStatusEnum;
    title?: string;
    reason?: string;
    description?: string;
  };
};

export type DcbSpenseWebhookEventToStatusMappingDataType = {
  status: DcbCustomerStatusEnum;
  subStatus: DcbCustomerSubStatusEnum | null;
  clevertapEvent?: CleverTapEventEnum;
  singularEvent?: SingularEventEnum;
  mixpanelEvent?: MixPanelEventsEnum;
  appsFlyerEvent?: AppsFlyerEventEnum;
};

export type DcbSpenseWebhookEventToStatusMappingType = {
  [key in DcbSpenseEventNameEnum]: DcbSpenseWebhookEventToStatusMappingDataType[];
};

export type DcbSpenseAddressDetailsType = {
  city?: number;
  type?: DcbSpenseAddressTypeEnum;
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
  preferred_address?: DcbSpensePreferredAddressEnum;
};
