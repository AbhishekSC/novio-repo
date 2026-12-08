import jwt from 'jsonwebtoken';
import Config from '@ioc:Adonis/Core/Config';
import { OnArrivalConfig } from 'config/onArrival';

interface JwtPayload {
  sub: string; // OnArrival user ID (which is our customer code)
  iss: string; // Issuer domain (required)
  organizationId: string; // OnArrival organization ID (required)
  organizationCode: string; // OnArrival organization code (required)
  exp: number; // Expiration timestamp (required)
  iat?: number; // Issued at timestamp
}

class JwtTokenService {
  public async generateToken(userId: string): Promise<string> {
    const config: OnArrivalConfig = Config.get('onArrival');

    const expiryTimestamp = Math.floor(Date.now() / 1000) + 24 * 60 * 60;

    const payload = {
      sub: userId,
      iss: config.jwtIssuer,
      organizationId: config.organizationId,
      organizationCode: config.organizationCode,
      exp: expiryTimestamp,
    };

    // Sign JWT with RS256 using private key
    const token = jwt.sign(payload, config.privateCertificate, {
      algorithm: 'RS256',
    });

    return token;
  }

  public async validateToken(token: string): Promise<JwtPayload | null> {
    try {
      const config: OnArrivalConfig = Config.get('onArrival');

      // Verify JWT signature with RS256 using public key
      const payload = jwt.verify(token, config.publicCertificate, {
        algorithms: ['RS256'],
        issuer: config.jwtIssuer,
      }) as JwtPayload;

      if (payload.organizationId !== config.organizationId || payload.organizationCode !== config.organizationCode) {
        return null;
      }

      return payload;
    } catch (error) {
      return null;
    }
  }

  public async extractUserFromToken(token: string): Promise<{
    customerCode: string;
    userId: string;
  } | null> {
    const payload = await this.validateToken(token);

    if (!payload) {
      return null;
    }

    return {
      customerCode: payload.sub,
      userId: payload.sub,
    };
  }
}

export default new JwtTokenService();
