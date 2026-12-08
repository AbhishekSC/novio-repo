import type { ApplicationContract } from '@ioc:Adonis/Core/Application';
import { createClient } from '@clickhouse/client';
import Env from '@ioc:Adonis/Core/Env';

/*
|--------------------------------------------------------------------------
| Provider
|--------------------------------------------------------------------------
|
| Your application is not ready when this file is loaded by the framework.
| Hence, the top level imports relying on the IoC container will not work.
| You must import them inside the life-cycle methods defined inside
| the provider class.
|
| @example:
|
| public async ready () {
|   const Database = this.app.container.resolveBinding('Adonis/Lucid/Database')
|   const Event = this.app.container.resolveBinding('Adonis/Core/Event')
|   Event.on('db:query', Database.prettyPrint)
| }
|
*/
export default class ClickHouseProvider {
  constructor(protected app: ApplicationContract) {}

  public register(): void {
    this.app.container.singleton('Adonis/Addons/ClickHouse', () => {
      return createClient({
        url: Env.get('CLICKHOUSE_HOST'),
        username: Env.get('CLICKHOUSE_USER'),
        password: Env.get('CLICKHOUSE_PASSWORD'),
        database: Env.get('CLICKHOUSE_DATABASE'),
      });
    });
  }

  public async shutdown(): Promise<void> {
    const client = this.app.container.resolveBinding('Adonis/Addons/ClickHouse');
    await client.close();
  }
}
