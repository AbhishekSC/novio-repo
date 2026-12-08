import { type HttpContext } from '@adonisjs/core/http';
import vine from '@vinejs/vine';
import UnProcessableException from '#exceptions/un_processable_exception';

// Customer-facing routes (behind the future api-gateway) get their caller's
// own identity from this header, injected by the gateway after it validates
// the customer's token — never from a URL path param. This is deliberately
// different from admin routes, where :customerId in the path is the SUBJECT
// an admin operator is looking up, not the caller's own identity, and stays
// a path param regardless of auth mechanism.
//
// Until the real gateway's auth policy exists, this header is set manually by
// any caller already inside the x-api-key trust boundary (novio-api today,
// or a direct Postman/manual test) — same trust boundary, same header name,
// so nothing changes here once the gateway starts setting it for real.
const HEADER_NAME = 'x-customer-id';

export default class CustomerIdentity {
  public static async fromRequest(ctx: HttpContext): Promise<number> {
    const raw = ctx.request.header(HEADER_NAME);
    if (!raw) {
      throw new UnProcessableException(`Missing required ${HEADER_NAME} header`);
    }
    return vine.compile(vine.number()).validate(Number(raw));
  }

  public static async optionalFromRequest(ctx: HttpContext): Promise<number | null> {
    const raw = ctx.request.header(HEADER_NAME);
    if (!raw) {
      return null;
    }
    return vine.compile(vine.number()).validate(Number(raw));
  }
}
