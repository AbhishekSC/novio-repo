import Env from '@ioc:Adonis/Core/Env';
import { CleverTapSbmConfig } from 'App/Libraries/CleverTapSbm/contract/types';

const cleverTapSbmConfig: CleverTapSbmConfig = {
  accountId: Env.get('CLEVERTAP_SBM_ACCOUNT_ID'),
  passCode: Env.get('CLEVERTAP_SBM_PASSCODE'),
};

export default cleverTapSbmConfig;
