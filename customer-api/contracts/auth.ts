/**
 * Contract source: https://git.io/JOdz5
 *
 * Feel free to let us know via PR, if you find something broken in this
 * file.
 */

import Mobile from 'App/Models/Mobile';
import CustomerRegistration from '../app/Models/CustomerRegistration';
import Admin from 'App/Models/Admin';

declare module '@ioc:Adonis/Addons/Auth' {
  /*
  |--------------------------------------------------------------------------
  | AuthContract
  |--------------------------------------------------------------------------
  |
  | Here we are Extending AuthContract
  | in our controller and service, we use auth, but there we have to extend it
  | e.g AuthContract & { user: User }
  | But now we dont have to do it
  |
  */
  interface AuthContract {
    user: Mobile | CustomerRegistration | Admin;
  }

  /*
  |--------------------------------------------------------------------------
  | Providers
  |--------------------------------------------------------------------------
  |
  | The providers are used to fetch users. The Auth module comes pre-bundled
  | with two providers that are `Lucid` and `Database`. Both uses database
  | to fetch user details.
  |
  | You can also create and register your own custom providers.
  |
  */
  interface ProvidersList {
    /*
    |--------------------------------------------------------------------------
    | User Provider
    |--------------------------------------------------------------------------
    |
    | The following provider uses Lucid models as a driver for fetching user
    | details from the database for authentication.
    |
    | You can create multiple providers using the same underlying driver with
    | different Lucid models.
    |
    */
    Mobile: {
      implementation: LucidProviderContract<typeof Mobile>;
      config: LucidProviderConfig<typeof Mobile>;
    };
    CustomerRegistration: {
      implementation: LucidProviderContract<typeof CustomerRegistration>;
      config: LucidProviderConfig<typeof CustomerRegistration>;
    };
    Admin: {
      implementation: LucidProviderContract<typeof Admin>;
      config: LucidProviderConfig<typeof Admin>;
    };
  }

  /*
  |--------------------------------------------------------------------------
  | Guards
  |--------------------------------------------------------------------------
  |
  | The guards are used for authenticating users using different drivers.
  | The auth module comes with 3 different guards.
  |
  | - SessionGuardContract
  | - BasicAuthGuardContract
  | - OATGuardContract ( Opaque access token )
  |
  | Every guard needs a provider for looking up users from the database.
  |
  */
  interface GuardsList {
    /*
    |--------------------------------------------------------------------------
    | OAT Guard
    |--------------------------------------------------------------------------
    |
    | OAT, stands for (Opaque access tokens) guard uses database backed tokens
    | to authenticate requests.
    |
    */
    api: {
      implementation: OATGuardContract<'Mobile', 'api'>;
      config: OATGuardConfig<'Mobile'>;
      client: OATClientContract<'Mobile'>;
    };
    customerRegistration: {
      implementation: OATGuardContract<'CustomerRegistration', 'customerRegistration'>;
      config: OATGuardConfig<'CustomerRegistration'>;
      client: OATClientContract<'CustomerRegistration'>;
    };
    admin: {
      implementation: OATGuardContract<'Admin', 'admin'>;
      config: OATGuardConfig<'Admin'>;
      client: OATClientContract<'Admin'>;
    };
  }
}
