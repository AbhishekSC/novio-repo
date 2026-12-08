import Env from '@ioc:Adonis/Core/Env';
import { DcbSpenseConfig } from 'App/Libraries/DcbSpense/contract/types';

const spenseConfig: DcbSpenseConfig = {
  dcbKeyId: Env.get('DCB_SPENSE_KID'),
  dcbSecret: Env.get('DCB_SPENSE_SECRET'),
  dcbS2sSecret: Env.get('DCB_SPENSE_S2S_SECRET'),
  dcbWebhookDecryptionKey: Env.get('DCB_SPENSE_WEBHOOK_DECRYPTION_KEY'),
  dcbS2sAesKey: Env.get('DCB_SPENSE_S2S_AES_KEY'),
};

export default spenseConfig;
