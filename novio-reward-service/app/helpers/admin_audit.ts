import { type HttpContext } from '@adonisjs/core/http';
import logger from '@adonisjs/core/services/logger';

// Closes the audit gap found this session: today, reward-service has zero
// visibility into WHICH admin made a request — only that some
// x-api-key-trusted caller did. X-Admin-Id (gateway-injected once its admin
// SecurityPolicy exists; set manually by any trusted caller until then) is
// logged here so there's at least a record tying an admin operator to the
// customer data they looked up. Deliberately not enforced (no throw if
// missing) — this is audit visibility, not an auth gate; the x-api-key check
// already gates access.
export default class AdminAudit {
  public static log(ctx: HttpContext, action: string, customerId: number): void {
    const adminId = ctx.request.header('x-admin-id');
    logger.info({ adminId: adminId ?? 'unknown', action, customerId }, 'admin reward-service lookup');
  }
}
