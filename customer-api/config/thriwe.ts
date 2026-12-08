import Env from '@ioc:Adonis/Core/Env';

import { ThriweApiConfig } from 'App/Libraries/Thriwe/contract/types';

const thriweApiConfig: ThriweApiConfig = {
  apiKey: Env.get('THRIWE_API_KEY'),
  projectCode: Env.get('THRIWE_PROJECT_CODE'),
};

export default thriweApiConfig;
