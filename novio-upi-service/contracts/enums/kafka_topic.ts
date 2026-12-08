export enum KafkaGroupId {
  NOVIO_NOTIFICATION_GROUP = 'novio-notification-group',
  NOVIO_UPI_GROUP = 'novio-upi-group',
  NOVIO_CORE_GROUP = 'novio-core-group',
}

export const KafkaTopic = {
  UPI: {
    NOVIO_UPI_WEBHOOK_LOGS: 'novio-upi-webhook-logs-topic',
    NOVIO_UPI_REWARDS: 'novio-upi-rewards-topic',
    NOVIO_UPI_VPA_OR_STATUS: 'novio-upi-vpa-or-status-topic',
  },
  NOTIFICATION: {
    NOVIO_ALL_NOTIFICATION_TOPIC: 'novio-all-notification-topic',
  },
  NOVIO_LOGGING_TOPIC: 'novio-logging-topic',
  NOVIO_CUSTOMER_DETAILS: 'novio-customer-details-topic',
};

export enum KafkaErrorCodeEnum {
  KAFKA_TOPIC_ERROR = 'This server does not host this topic-partition',
}

export enum AppPlatform {
  IOS = 'IOS',
  ANDROID = 'ANDROID',
}

export enum NotificationChannelEnum {
  CLEVER_TAP = 'CLEVER_TAP',
  MIX_PANEL = 'MIX_PANEL',
  FIREBASE = 'FIREBASE',
  APPS_FLYER = 'APPS_FLYER',
  EMAIL = 'EMAIL',
  SMS = 'SMS',
  WHATSAPP = 'WHATSAPP',
}

export enum NotificationTypeEnum {
  EVENT = 'event',
  PROFILE = 'profile',
  FIREBASE = 'firebase',
}
