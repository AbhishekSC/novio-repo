import Env from '@ioc:Adonis/Core/Env';
import { driveConfig } from '@adonisjs/core/build/config';
import os from 'os';

export default driveConfig({
  disk: Env.get('DRIVE_DISK'),

  disks: {
    local: {
      driver: 'local',
      visibility: 'private',
      root: os.tmpdir(),
    },
    s3: {
      driver: 's3',
      visibility: 'private',
      key: Env.get('AWS_S3_KEY'),
      secret: Env.get('AWS_S3_SECRET'),
      bucket: Env.get('AWS_S3_BUCKET'),
      region: Env.get('AWS_S3_REGION'),
      cdnUrl: Env.get('CDN_BASE_URL'),
      signatureVersion: 's3v4',
    },
    's3-admin-report': {
      driver: 's3',
      visibility: 'private',
      key: Env.get('AWS_S3_KEY'),
      secret: Env.get('AWS_S3_SECRET'),
      bucket: Env.get('AWS_S3_ADMIN_REPORT_BUCKET'),
      cdnUrl: Env.get('ADMIN_REPORT_CDN_URL'),
      region: Env.get('AWS_S3_REGION'),
      signatureVersion: 's3v4',
    },
  },
});
