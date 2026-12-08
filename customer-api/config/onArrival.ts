import Application from '@ioc:Adonis/Core/Application';
import Env from '@ioc:Adonis/Core/Env';
import { readFileSync } from 'fs';
import path from 'path';

export interface OnArrivalConfig {
  organizationId: string;
  organizationCode: string;
  jwtIssuer: string;
  certificatesDir: string;
  publicCertificateFile: string;
  privateCertificateFile: string;
  publicCertificate: string;
  privateCertificate: string;
  apiBaseUrl: string;
  apiTimeout: number;
  webhookApiKey: string;
}

const certificatesDir = 'certificates';
const publicCertificateFile = 'novio.crt';
const privateCertificateFile = 'novio.key';

const onArrivalConfig: OnArrivalConfig = {
  organizationId: Env.get('ON_ARRIVAL_ORGANIZATION_ID'),
  organizationCode: Env.get('ON_ARRIVAL_ORGANIZATION_CODE'),

  // JWT configuration
  jwtIssuer: Env.get('ON_ARRIVAL_JWT_ISSUER'),

  // Certificate paths
  certificatesDir,
  publicCertificateFile,
  privateCertificateFile,

  // Certificates for RS256 signing (read from files if they exist, otherwise use empty strings)
  publicCertificate: ((): string => {
    try {
      return readFileSync(path.join(Application.appRoot, certificatesDir, publicCertificateFile), 'utf8');
    } catch {
      return '';
    }
  })(),
  privateCertificate: ((): string => {
    try {
      return readFileSync(path.join(Application.appRoot, certificatesDir, privateCertificateFile), 'utf8');
    } catch {
      return '';
    }
  })(),

  // API configuration
  apiBaseUrl: Env.get('ON_ARRIVAL_API_BASE_URL'),
  apiTimeout: 30000, // 30 seconds

  // Webhook configuration
  webhookApiKey: Env.get('ON_ARRIVAL_WEBHOOK_SECRET'),
};

export default onArrivalConfig;
