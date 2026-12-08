import admin from 'firebase-admin';
import { getMessaging, type Messaging } from 'firebase-admin/messaging';
import fs from 'node:fs';
import path from 'node:path';

export default class Firebase {
  private static instance: Firebase;

  private readonly adminApp: admin.App;

  private constructor() {
    const data = JSON.parse(fs.readFileSync(this.certificateFilePath, 'utf-8'));
    this.adminApp = admin.initializeApp({
      credential: admin.cert({
        clientEmail: data.client_email,
        privateKey: data.private_key,
        projectId: data.project_id,
      }),
    });
  }

  public static getInstance(): Firebase {
    if (!this.instance) {
      this.instance = new Firebase();
    }
    return this.instance;
  }

  private get certificateFilePath(): string {
    return path.join(process.cwd(), 'certificates/firebase', 'service-account-key.json');
  }

  public messaging(): Messaging {
    return getMessaging(this.adminApp);
  }
}
