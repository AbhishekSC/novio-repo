import { Limiter } from '@adonisjs/limiter/build/services';
import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';

Limiter.define('auth', ({ request, auth }: HttpContextContract) => {
  const mobile = request.input('mobile');
  const rateLimitingKey = auth?.user?.id?.toString() ?? mobile ?? request.ip();
  return Limiter.allowRequests(25).every('1 min').blockFor('60 mins').usingKey(rateLimitingKey);
});

Limiter.define('initJourneyByDeviceId', ({ request }: HttpContextContract) => {
  const deviceId = request.input('deviceId');
  return Limiter.allowRequests(10)
    .every('1 min')
    .blockFor('5 mins')
    .usingKey(`initJourney:deviceId:${deviceId}`)
    .limitExceeded((error) => {
      error.message = 'Too many requests. Please try again later.';
    });
});

Limiter.define('initJourneyByIp', ({ request }: HttpContextContract) => {
  return Limiter.allowRequests(10)
    .every('1 min')
    .blockFor('5 mins')
    .usingKey(`initJourney:ip:${request.ip()}`)
    .limitExceeded((error) => {
      error.message = 'Too many requests. Please try again later.';
    });
});

Limiter.define('panCheck', ({ request, auth }: HttpContextContract) => {
  const rateLimitingKey = auth?.user?.id?.toString() ?? request.ip();
  return Limiter.allowRequests(5)
    .every('24 hours')
    .blockFor('24 hours')
    .usingKey(rateLimitingKey)
    .limitExceeded((error) => {
      error.message = 'Maximum attempts reached. Try again in 24 hours.';
    });
});

Limiter.define('verifyPanCheck', ({ request, auth }: HttpContextContract) => {
  const rateLimitingKey = auth?.user?.id?.toString() ?? request.ip();
  return Limiter.allowRequests(10)
    .every('24 hours')
    .blockFor('24 hours')
    .usingKey(rateLimitingKey)
    .limitExceeded((error) => {
      error.message = 'Maximum attempts reached. Try again in 24 hours.';
    });
});

Limiter.define('requestOtp', ({ request, auth }: HttpContextContract) => {
  const rateLimitingKey = auth?.user?.id?.toString() ?? request.ip();
  return Limiter.allowRequests(5)
    .every('10 minute')
    .blockFor('10 minute')
    .usingKey(rateLimitingKey)
    .limitExceeded((error) => {
      error.message = 'Oops, you have exceeded the OTP limit, please try after 10 mins.';
    });
});

Limiter.define('validateOtp', (ctx: HttpContextContract) => {
  const rateLimitingKey = ctx.auth.user?.id?.toString() ?? ctx.request.ip();
  return Limiter.allowRequests(5)
    .every('10 minute')
    .blockFor('10 minute')
    .usingKey(rateLimitingKey)
    .limitExceeded((error) => {
      error.message = 'Oops, Maximum attempts reached. Try again in 10 mins.';
    });
});

Limiter.define('splashScreen', ({ request, auth }: HttpContextContract) => {
  const isAuth = !!auth.user?.id;
  const rateLimitingKey = auth.user?.id?.toString() ?? request.ip();
  const allowRequest = isAuth ? 10 : 10;
  return Limiter.allowRequests(allowRequest)
    .every('1 min')
    .blockFor('10 mins')
    .usingKey(rateLimitingKey)
    .limitExceeded((error) => {
      error.message = 'Oops, Maximum attempts reached. Try again in 10 mins.';
    });
});

Limiter.define('appVersion', ({ request, auth }: HttpContextContract) => {
  const isAuth = !!auth.user?.id;
  const rateLimitingKey = auth.user?.id?.toString() ?? request.ip();
  const allowRequest = isAuth ? 10 : 10;
  return Limiter.allowRequests(allowRequest)
    .every('1 min')
    .blockFor('10 mins')
    .usingKey(rateLimitingKey)
    .limitExceeded((error) => {
      error.message = 'Oops, Maximum attempts reached. Try again in 10 mins.';
    });
});

Limiter.define('storeHashMobile', ({ request }: HttpContextContract) => {
  const rateLimitingKey = request.ip();
  return Limiter.allowRequests(30)
    .every('1 min')
    .blockFor('10 mins')
    .usingKey(rateLimitingKey)
    .limitExceeded((error) => {
      error.message = 'Oops, Maximum attempts reached. Try again in 10 mins.';
    });
});

export const { httpLimiters } = Limiter;
