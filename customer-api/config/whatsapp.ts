import Env from '@ioc:Adonis/Core/Env';
import { WhatsappConfig } from 'App/Libraries/Whatsapp';

const whatsappConfig: WhatsappConfig = {
  accessKey: Env.get('WHATSAPP_ACCESS_KEY'),
  sourceNumber: Env.get('WHATSAPP_SOURCE_NUMBER'),
  channel: 'WABA',
  version: 'v1.0.9',
};

export default whatsappConfig;
