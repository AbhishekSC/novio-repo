/*
|--------------------------------------------------------------------------
| Routes
|--------------------------------------------------------------------------
|
| This file is dedicated for defining HTTP routes. A single file is enough
| for majority of projects, however you can define routes in different
| files and just make sure to import them inside this file. For example
|
| Define routes in following two files
| ├── start/routes/cart.ts
| ├── start/routes/customer.ts
|
| and then import them inside `start/routes.ts` as follows
|
| import './routes/cart'
| import './routes/customer'
|
*/

import './admin/v1';
import './airpay';
import './payu';
import './banner/v1';
import './bureau/v1';
import './common/v1';
import './credit-card/application/v1';
import './credit-card/lead/v1';
import './credit-card/my-card/v1';
import './credit-card/recommendation/v1';
import './customer/auth/v1';
import './customer/sim-binding/v1';
import './customer/dcb-sim-binding/v1';
import './customer/iob-sim-binding/v1';
import './dashboard/v1';
import './data-reset/customer-data';
import './data-reset/sim-binding';
import './deals/v1';
import './master/v1';
import './novio-api/v1';
import './public/v1';
import './registration/v1';
import './value-pack/v1';
import './clevertap/v1';
import './credit-card/spense/v1';
import './spense';
import './kaleyra';
import './customer/review/v1';
import './personal-loan/v1';
import './fixed-deposit/v1';
import './welcome-offer/v1';
import './spense-web/v1';
import './dcb-spense-web/v1';
import './customer/retain-user/v1';
import './singular/sbm/v1';
import './olive-upi/v1';
import './customer/index';
import './rewards/v1';
import './refer-earn/v1';
import './onboarding-journey/v1';
import './screen/v1';
import './registration/v2';
import './customer/auth/v2';
import './dcb-spense/v1';
import './device-security/v1';
import './apps-flyer/v1';
import './sdk-config/v1';
import './yes-bank/v1';
import './yes-bank/v2';
import './credit-card/yes-bank/v1';
import './bureau-service/v1';
import './reward-service/v1';
import './payment-service/v1';
import './novio-score/v1';
import './credit-card/secured-card/v1';
import './on-arrival/v1';
import './equence';
import './sbm-visa-migration/v1';
import './iob/v1';
import './spend-voucher/v1';
import './sbm-headless/v1';

import Route from '@ioc:Adonis/Core/Route';

Route.get('/', async () => {
  return { status: true };
});
