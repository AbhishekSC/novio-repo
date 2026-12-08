import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import IobRazorpayOrder from 'App/Models/IobRazorpayOrder';
import { RazorpayMidSourceEnum } from 'Contracts/enums/Razorpay';

export default class RazorpayOrderAddSource extends BaseSchema {
  public async up(): Promise<void> {
    await this.raw(
      `UPDATE ${IobRazorpayOrder.table} SET source = '${RazorpayMidSourceEnum.TPV_VERIFICATION}' WHERE source IS NULL`,
    );
  }

  public async down(): Promise<void> {
    await this.raw(
      `UPDATE ${IobRazorpayOrder.table} SET source = NULL WHERE source = '${RazorpayMidSourceEnum.TPV_VERIFICATION}'`,
    );
  }
}
