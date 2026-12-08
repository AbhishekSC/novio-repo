import { FCMConfig } from '@ioc:Adonis/Addons/FCM';
import Env from '@ioc:Adonis/Core/Env';

const fcmConfig: FCMConfig = {
  apiKey: Env.get('FCM_API_KEY'),
  requestOptions: {},
};

export default fcmConfig;
