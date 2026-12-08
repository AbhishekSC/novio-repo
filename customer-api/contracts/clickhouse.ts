// contracts/clickhouse.ts
declare module '@ioc:Adonis/Addons/ClickHouse' {
  import type { ClickHouseClient } from '@clickhouse/client';

  const ClickHouse: ClickHouseClient;
  export default ClickHouse;
}
