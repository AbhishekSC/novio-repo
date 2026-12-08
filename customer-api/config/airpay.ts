import Env from '@ioc:Adonis/Core/Env';

import { AirpayApiConfig } from 'App/Libraries/Airpay/contracts';

const airpayConfig: AirpayApiConfig = {
  merchantId: Env.get('AIRPAY_MERCHANT_ID'),
  username: Env.get('AIRPAY_USERNAME'),
  password: Env.get('AIRPAY_PASSWORD'),
  secret: Env.get('AIRPAY_SECRET'),
};

export default airpayConfig;
