import Application from '@ioc:Adonis/Core/Application';
import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';

export default class Firebase {
  private static instance: Firebase;

  private adminApp: admin.app.App;

  private constructor() {
    const data = JSON.parse(fs.readFileSync(this.certificateFilePath, 'utf-8'));
    this.adminApp = admin.initializeApp({
      credential: admin.credential.cert({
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
    return path.join(Application.appRoot, 'certificates/firebase', 'service-account-key.json');
  }

  public messaging(): admin.messaging.Messaging {
    return this.adminApp.messaging();
  }
}
