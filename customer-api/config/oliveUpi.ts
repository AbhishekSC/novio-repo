import Env from '@ioc:Adonis/Core/Env';
import { OliveUpiConfig } from 'App/Libraries/OliveUpi/contract/types';

const oliveUpiConfig: OliveUpiConfig = {
  oliveMerchantId: Env.get('OLIVE_MERCHANT_ID'),
  oliveMerchantChannelId: Env.get('OLIVE_MERCHANT_CHANNEL_ID'),
  oliveSubMerchantId: Env.get('OLIVE_SUB_MERCHANT_ID'),
  oliveMccCode: Env.get('OLIVE_MCC_CODE'),
};

export default oliveUpiConfig;
