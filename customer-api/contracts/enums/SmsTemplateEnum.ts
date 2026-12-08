export enum CustomerSmsTemplateEnum {
  CUSTOMER_APP_CC_AUTO_LOGIN = 'CUSTOMER_APP_CC_AUTO_LOGIN',
  CUSTOMER_ADMIN_LOGIN = 'CUSTOMER_ADMIN_LOGIN',
}

export const SmsTemplateEnum = {
  ...CustomerSmsTemplateEnum,
};

export type SmsTemplateEnum = CustomerSmsTemplateEnum;
