/*
|--------------------------------------------------------------------------
| Application middleware
|--------------------------------------------------------------------------
|
| This file is used to define middleware for HTTP requests. You can register
| middleware as a `closure` or an IoC container binding. The bindings are
| preferred, since they keep this file clean.
|
*/

import Server from '@ioc:Adonis/Core/Server';

/*
|--------------------------------------------------------------------------
| Global middleware
|--------------------------------------------------------------------------
|
| An array of global middleware, that will be executed in the order they
| are defined for every HTTP requests.
|
*/
Server.middleware.register([
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (): any => import('App/Middleware/BlockPublicIp'),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (): any => import('@ioc:Adonis/Core/BodyParser'),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (): any => import('App/Middleware/SilentAuth'),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (): any => import('App/Middleware/RequestLog'),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (): any => import('@ioc:Adonis/Addons/Shield'),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (): any => import('App/Middleware/SecurityHeaders'),
]);

/*
|--------------------------------------------------------------------------
| Named middleware
|--------------------------------------------------------------------------
|
| Named middleware are defined as key-value pair. The value is the namespace
| or middleware function and key is the alias. Later you can use these
| alias on individual routes. For example:
|
| { auth: () => import('App/Middleware/Auth') }
|
| and then use it as follows
|
| Route.get('dashboard', 'UserController.dashboard').middleware('auth')
|
*/
Server.middleware.registerNamed({
  auth: () => import('App/Middleware/CustomerAuth'),
  customerOrGuestAuth: () => import('App/Middleware/CustomerOrGuestAuth'),
  customerRegistrationAuth: () => import('App/Middleware/CustomerRegistrationAuth'),
  customerJourneyAuth: () => import('App/Middleware/CustomerJourneyAuth'),
  adminAuth: () => import('App/Middleware/AdminAuth'),
  dataResetAuth: () => import('App/Middleware/DataResetAuth'),
  caseConverter: () => import('App/Middleware/RequestResponseCaseConverter'),
  novioAdminCustomerMaskedResponse: () => import('App/Middleware/NovioAdminCustomerMaskedResponse'),
  throttle: () => import('@adonisjs/limiter/build/throttle'),
  clevertapWebhookAuth: () => import('App/Middleware/CleverTapWebhookAuth'),
  oliveUpiWebhookAuth: () => import('App/Middleware/OliveUpiWebhookAuth'),
  bureauServiceAuth: () => import('App/Middleware/BureauServiceAuth'),
  rewardServiceAuth: () => import('App/Middleware/RewardServiceAuth'),
  extractBearerToken: () => import('App/Middleware/ExtractBearerToken'),
  onArrivalJwtAuth: () => import('App/Middleware/OnArrivalJwtAuth'),
  onArrivalApiKeyAuth: () => import('App/Middleware/OnArrivalWebhookAuth'), // Preferred alias
  onArrivalWebhookAuth: () => import('App/Middleware/OnArrivalWebhookAuth'), // Backward-compatible alias for legacy usage
  iobVkycWebhookAuth: () => import('App/Middleware/IobVkycWebhookAuth'),
  isgCardMgtAuth: () => import('App/Middleware/IsgCardMgtAuth'),
});
