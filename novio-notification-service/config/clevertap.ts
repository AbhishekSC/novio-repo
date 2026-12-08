import { type CleverTapConfig } from '#libraries/clevertap/contracts/types/index';
import env from '#start/env';

const cleverTapConfig: CleverTapConfig = {
  accountId: env.get('CLEVERTAP_ACCOUNT_ID'),
  passCode: env.get('CLEVERTAP_PASSCODE'),
};

export default cleverTapConfig;
