import Env from '@ioc:Adonis/Core/Env';
import { CleverTapConfig } from 'App/Libraries/CleverTap/contract/types';

const cleverTapConfig: CleverTapConfig = {
  accountId: Env.get('CLEVERTAP_ACCOUNT_ID'),
  passCode: Env.get('CLEVERTAP_PASSCODE'),
};

export default cleverTapConfig;
