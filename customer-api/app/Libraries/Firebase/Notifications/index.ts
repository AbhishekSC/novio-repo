import { AndroidConfig, ApnsConfig } from 'firebase-admin/lib/messaging/messaging-api';
import Firebase from './Base';
import { getAppCheck, VerifyAppCheckTokenResponse } from 'firebase-admin/app-check';

export type NotificationOptions = {
  notification: {
    title: string;
    body: string;
    imageUrl?: string;
  };
  android?: AndroidConfig;
  apns?: ApnsConfig;
  data: { [key: string]: string };
  token: string;
};

class FirebaseService {
  public async sendNotification({ notification, data, token, android, apns }: NotificationOptions): Promise<string> {
    const firebase = Firebase.getInstance();
    return firebase.messaging().send({
      notification,
      data,
      token,
      android,
      apns,
    });
  }

  public async verifyAppToken(
    token: string,
  ): Promise<{ isVerified: boolean; response?: VerifyAppCheckTokenResponse; error?: Record<string, unknown> }> {
    Firebase.getInstance();
    try {
      const verifyTokenResponse = await getAppCheck().verifyToken(token);
      return { isVerified: true, response: verifyTokenResponse };
    } catch (error) {
      return { isVerified: false, error };
    }
  }
}

export default new FirebaseService();
