import { type UpiConfig } from '#libraries/olive/contract/type/index';
import env from '#start/env';

const oliveUpiConfig: UpiConfig = {
  merchantId: env.get('OLIVE_MERCHANT_ID'),
  merchantChannelId: env.get('OLIVE_MERCHANT_CHANNEL_ID'),
  subMerchantId: env.get('OLIVE_SUB_MERCHANT_ID'),
  mccCode: env.get('OLIVE_MCC_CODE'),
};

export default oliveUpiConfig;
