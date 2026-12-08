import { column } from '@adonisjs/lucid/orm';
import { DateTime } from 'luxon';
import BaseEnhancedModel from './base_enhanced_model.js';

/**
 * Per-mobile WhatsApp opt-in state. One row per number. A message is only sent
 * when a row exists with `optedIn === true`. Written by
 * `WhatsappOptinConsumerHandler`, read by the WhatsApp send path.
 *
 * Mirrors customer-api `app/Models/WhatsappOptinLog.ts`. `mobile` is a bare
 * normalised number column — there is no FK to any customer record.
 */
export default class WhatsappOptinLog extends BaseEnhancedModel {
  public static readonly table = 'tbl_whatsapp_optin_logs';

  @column()
  declare mobile: string;

  @column()
  declare optedIn: boolean;

  @column.dateTime()
  declare optedInAt: DateTime | null;

  @column()
  declare response: string | null;

  @column()
  declare error: boolean;

  @column.dateTime()
  declare errorAt: DateTime | null;

  @column()
  declare errorDetails: string | null;
}
