/**
 * Catalogue of SMS template names. Each maps to a row in `tbl_sms_templates`
 * holding the DLT-registered `dltTemplateId`, an Edge body, and an `isActive`
 * kill switch. Mirrors customer-api `contracts/enums/SmsTemplateEnum.ts`.
 */
export enum CustomerSmsTemplateEnum {
  CUSTOMER_APP_CC_AUTO_LOGIN = 'CUSTOMER_APP_CC_AUTO_LOGIN',
  CUSTOMER_ADMIN_LOGIN = 'CUSTOMER_ADMIN_LOGIN',
}

export const SmsTemplateEnum = {
  ...CustomerSmsTemplateEnum,
};

export type SmsTemplateEnum = CustomerSmsTemplateEnum;
