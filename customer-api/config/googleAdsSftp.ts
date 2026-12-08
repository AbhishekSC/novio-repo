import Env from '@ioc:Adonis/Core/Env';
import { ConnectOptions } from 'ssh2-sftp-client';

const googleAdsSftp: ConnectOptions = {
  host: Env.get('GOOGLE_ADS_SFTP_HOST'),
  port: Env.get('GOOGLE_ADS_SFTP_PORT'),
  username: Env.get('GOOGLE_ADS_SFTP_USERNAME'),
  password: Env.get('GOOGLE_ADS_SFTP_PASSWORD'),
  readyTimeout: 30000,
  keepaliveInterval: 10000,
};

export default googleAdsSftp;
