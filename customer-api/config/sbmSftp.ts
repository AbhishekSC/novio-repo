import Env from '@ioc:Adonis/Core/Env';
import { ConnectOptions } from 'ssh2-sftp-client';

const sbmSftpConfig: ConnectOptions = {
  host: Env.get('SBM_SFTP_HOST'),
  port: Env.get('SBM_SFTP_PORT'),
  username: Env.get('SBM_SFTP_USERNAME'),
  password: Env.get('SBM_SFTP_PASSWORD'),
  readyTimeout: 30000,
  keepaliveInterval: 10000,
};

export default sbmSftpConfig;
