import Env from '@ioc:Adonis/Core/Env';

import { PayuApiConfig } from 'App/Libraries/Payu/contracts';

const payuConfig: PayuApiConfig = {
  key: Env.get('PAYU_KEY'),
  salt: Env.get('PAYU_SALT'),
};

export default payuConfig;
