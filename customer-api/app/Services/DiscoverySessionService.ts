import { DateTime } from 'luxon';
import DiscoverySession, { DiscoverySessionMetaType } from 'App/Models/DiscoverySession';
import CustomerService from './CustomerService';
import Utils from 'App/Utils/Utils';
import { RegistrationScreenEnum } from 'Contracts/enums/CustomerRegistration';
import { DiscoveryJourneyVariationEnum } from 'Contracts/enums/Customer';

export type InitJourneyResponseType = {
  isDiscoveryUser: boolean;
  screen?: RegistrationScreenEnum;
  token?: string;
};

// Keep for backward compatibility
export type DiscoveryTokenResponseType = InitJourneyResponseType;

export type InitJourneyPayload = {
  token?: string;
  deviceHash: string;
  deviceId?: string;
  appVersion?: string;
};

export type GetDiscoveryTokenPayload = {
  deviceHash: string;
  deviceId?: string;
  appVersion?: string;
};

class DiscoverySessionService {
  public async initJourney(payload: InitJourneyPayload): Promise<InitJourneyResponseType> {
    const { token, deviceHash, deviceId, appVersion } = payload;

    // Case 1 & 2: Token is provided
    if (token) {
      return this.handleTokenBasedJourney(token);
    }

    // Case 3: No token - check by device hash
    return this.handleDeviceBasedJourney(deviceHash, deviceId, appVersion);
  }

  public async handleTokenBasedJourney(token: string): Promise<InitJourneyResponseType> {
    // Check if it's a discovery token (starts with 'DS_')
    if (!token.startsWith('DS_')) {
      return { isDiscoveryUser: false };
    }

    // Find the discovery session (including expired ones)
    const session = await this.getSessionByToken(token);
    if (!session) {
      return { isDiscoveryUser: false };
    }

    // Check if user has already registered
    if (session.isRegistered) {
      return { isDiscoveryUser: false };
    }

    // Valid discovery session (or expired but not registered) - refresh expiry if expired
    if (session.isExpired()) {
      await this.refreshSessionExpiry(session);
    }

    return {
      isDiscoveryUser: true,
      screen: RegistrationScreenEnum.DISCOVERY_DASHBOARD,
      token: session.token,
    };
  }

  private async handleDeviceBasedJourney(
    deviceHash: string,
    deviceId?: string,
    appVersion?: string,
  ): Promise<InitJourneyResponseType> {
    // Check for existing session by device hash (including expired)
    const existingSession = await this.getLatestSessionByDeviceHash(deviceHash);

    if (existingSession) {
      // Check if user has already registered
      if (existingSession.isRegistered) {
        return { isDiscoveryUser: false };
      }

      // Refresh expiry if expired
      if (existingSession.isExpired()) {
        await this.refreshSessionExpiry(existingSession);
      }

      return {
        isDiscoveryUser: true,
        screen: RegistrationScreenEnum.DISCOVERY_DASHBOARD,
        token: existingSession.token,
      };
    }

    // No existing session - check A/B test variation
    const journeyVariation = await CustomerService.getDiscoveryJourneyVariation(appVersion);

    if (journeyVariation === DiscoveryJourneyVariationEnum.REGISTRATION) {
      return {
        isDiscoveryUser: false,
      };
    }

    // Discovery variation - create new session
    const newSession = await this.createDiscoverySession({
      deviceHash,
      deviceId,
      meta: {
        deviceData: {
          appVersion,
        },
      },
    });

    return {
      isDiscoveryUser: true,
      screen: RegistrationScreenEnum.DISCOVERY_DASHBOARD,
      token: newSession.token,
    };
  }

  private async refreshSessionExpiry(session: DiscoverySession): Promise<void> {
    const expiryHours = Utils.DISCOVERY_SESSION_EXPIRY_HOURS;
    const newExpiresAt = DateTime.now().plus({ hours: expiryHours });
    await DiscoverySession.validateUpdate(session.id, { expiresAt: newExpiresAt });
    session.expiresAt = newExpiresAt;
  }

  public async markSessionAsRegistered(token: string, customerId: number): Promise<void> {
    const session = await this.getSessionByToken(token);
    if (session) {
      await DiscoverySession.validateUpdate(session.id, {
        isRegistered: true,
        customerId,
      });
    }
  }

  public async getDiscoveryToken(payload: GetDiscoveryTokenPayload): Promise<InitJourneyResponseType> {
    return this.initJourney({
      deviceHash: payload.deviceHash,
      deviceId: payload.deviceId,
      appVersion: payload.appVersion,
    });
  }

  public async createDiscoverySession(data: {
    deviceHash: string;
    deviceId?: string;
    meta?: DiscoverySessionMetaType;
  }): Promise<DiscoverySession> {
    const expiryHours = Utils.DISCOVERY_SESSION_EXPIRY_HOURS;
    const expiresAt = DateTime.now().plus({ hours: expiryHours });

    return DiscoverySession.validateCreate({
      deviceHash: data.deviceHash,
      deviceId: data.deviceId,
      isRegistered: false,
      meta: data.meta || {},
      expiresAt,
    });
  }

  public async getValidSessionByDeviceHash(deviceHash: string): Promise<DiscoverySession | null> {
    const session = await DiscoverySession.query()
      .where('deviceHash', deviceHash)
      .where('expiresAt', '>', DateTime.now().toSQL() as string)
      .orderBy('createdAt', 'desc')
      .first();

    return session;
  }

  public async getLatestSessionByDeviceHash(deviceHash: string): Promise<DiscoverySession | null> {
    const session = await DiscoverySession.query().where('deviceHash', deviceHash).orderBy('createdAt', 'desc').first();

    return session;
  }

  public async getSessionByToken(token: string): Promise<DiscoverySession | null> {
    return DiscoverySession.findOneBy({ token });
  }

  public async isSessionValid(token: string): Promise<boolean> {
    const session = await this.getSessionByToken(token);
    if (!session) {
      return false;
    }
    return !session.isExpired();
  }
}

export default new DiscoverySessionService();
