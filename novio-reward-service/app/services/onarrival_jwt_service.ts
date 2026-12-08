import jwt from 'jsonwebtoken';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import env from '#start/env';
import logger from '@adonisjs/core/services/logger';

interface JwtPayload {
  sub: string;
  iss: string;
  organizationId: string;
  organizationCode: string;
  exp: number;
  iat?: number;
}

// Verify-only port of customer-api's app/Services/OnArrival/JwtTokenService.ts
// — signing (generateToken) stays in customer-api's getToken, where the
// token is minted for the mobile app. This only needs the public half to
// verify OnArrival's payment/init callback. process.cwd() is always the
// project root under AdonisJS, same assumption the rest of this app makes.
class OnArrivalJwtService {
  private cachedCert: string | null = null;

  private get publicCertificate(): string {
    if (this.cachedCert !== null) {
      return this.cachedCert;
    }
    try {
      this.cachedCert = readFileSync(path.join(process.cwd(), 'certificates', 'novio.crt'), 'utf8');
    } catch (error) {
      logger.error({ err: error }, 'Failed to read OA JWT public certificate — all token validations will fail');
      this.cachedCert = '';
    }
    return this.cachedCert;
  }

  public async validateToken(token: string): Promise<JwtPayload | null> {
    try {
      const payload = jwt.verify(token, this.publicCertificate, {
        algorithms: ['RS256'],
        issuer: env.get('ON_ARRIVAL_JWT_ISSUER'),
      }) as JwtPayload;

      if (
        payload.organizationId !== env.get('ON_ARRIVAL_ORGANIZATION_ID') ||
        payload.organizationCode !== env.get('ON_ARRIVAL_ORGANIZATION_CODE')
      ) {
        return null;
      }

      return payload;
    } catch {
      return null;
    }
  }

  public async extractUserFromToken(token: string): Promise<{ customerCode: string; userId: string } | null> {
    const payload = await this.validateToken(token);
    if (!payload) {
      return null;
    }
    return { customerCode: payload.sub, userId: payload.sub };
  }
}

export default new OnArrivalJwtService();
