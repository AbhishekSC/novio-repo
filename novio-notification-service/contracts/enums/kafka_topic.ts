export enum KafkaGroupId {
  NOVIO_NOTIFICATION_GROUP = 'novio-notification-group',
}

export const KafkaTopic = {
  NOTIFICATION: {
    NOVIO_ALL_NOTIFICATION_TOPIC: 'novio-all-notification-topic',
  },
  NOVIO_LOGGING_TOPIC: 'novio-logging-topic',
  NOVIO_CUSTOMER_DETAILS: 'novio-customer-details-topic',
};

export enum NotificationChannelEnum {
  CLEVER_TAP = 'CLEVER_TAP',
  MIX_PANEL = 'MIX_PANEL',
  FIREBASE = 'FIREBASE',
  APPS_FLYER = 'APPS_FLYER',
  EMAIL = 'EMAIL',
  SMS = 'SMS',
  WHATSAPP = 'WHATSAPP',
  WHATSAPP_OPTIN = 'WHATSAPP_OPTIN',
}

export enum LoggingIdentifierEnum {
  FIREBASE_NOTIFICATION = 'firebase_notification',
  CLEVER_TAP_REQUEST_RESPONSE = 'clever_tap_request_response',
  MIXPANEL_REQUEST_RESPONSE = 'mixpanel_request_response',
  SMS_REQUEST_RESPONSE = 'sms_request_response',
  EMAIL_REQUEST_RESPONSE = 'email_request_response',
  WHATSAPP_REQUEST_RESPONSE = 'whatsapp_request_response',
  WHATSAPP_OPTIN_REQUEST_RESPONSE = 'whatsapp_optin_request_response',
}
