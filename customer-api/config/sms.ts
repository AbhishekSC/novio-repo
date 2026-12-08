import Env from '@ioc:Adonis/Core/Env';
import { SmsConfig } from 'App/Libraries/Sms';

const smsConfig: SmsConfig = {
  smsProvider: Env.get('SMS_PROVIDER'),
  msg91SenderId: Env.get('MSG91_SMS_SENDER_ID'),
  msg91Key: Env.get('MSG91_SMS_KEY'),
  kaleyraSenderId: Env.get('KALEYRA_SMS_SENDER_ID'),
  kaleyraSecurityIdentifier: Env.get('KALEYRA_SECURITY_IDENTIFIER'),
  kaleyraKey: Env.get('KALEYRA_SMS_KEY'),
};

export default smsConfig;
