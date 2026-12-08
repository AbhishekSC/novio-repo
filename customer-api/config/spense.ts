import Env from '@ioc:Adonis/Core/Env';
import { SpenseConfig } from 'App/Libraries/Spense/contract/types';

const spenseConfig: SpenseConfig = {
  spenseKeyId: Env.get('SPENSE_KEY_ID'),
  spenseDecryptionKey: Env.get('SPENSE_DECRYPTION_KEY'),
  spenseJwtSecretKey: Env.get('SPENSE_JWT_SECRET_KEY'),
  spenseUsername: Env.get('SPENSE_USERNAME'),
  spensePassword: Env.get('SPENSE_PASSWORD'),
};

export default spenseConfig;
