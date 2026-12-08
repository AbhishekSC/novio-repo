import Env from '@ioc:Adonis/Core/Env';
import { ConnectOptions } from 'ssh2-sftp-client';

const dcbSftpConfig: ConnectOptions = {
  host: Env.get('DCB_SFTP_HOST'),
  port: Env.get('DCB_SFTP_PORT'),
  username: Env.get('DCB_SFTP_USERNAME'),
  password: Env.get('DCB_SFTP_PASSWORD'),
  readyTimeout: 30000,
  keepaliveInterval: 10000,
};

export default dcbSftpConfig;
