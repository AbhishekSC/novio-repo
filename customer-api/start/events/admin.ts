import Event from '@ioc:Adonis/Core/Event';

export type OptionsType = {
  mobile: number;
  otp: number;
};

export type LoginExpiryOptionType = {
  adminId: number;
};

// declaring interface for event

declare module '@ioc:Adonis/Core/Event' {
  interface EventsList {
    'admin:login': OptionsType;
    'admin:login_expiry': LoginExpiryOptionType;
  }
}

Event.on('admin:login', 'AdminListener.handleAdminLogin');
Event.on('admin:login_expiry', 'AdminLoginListener.handleLoginExpiry');
