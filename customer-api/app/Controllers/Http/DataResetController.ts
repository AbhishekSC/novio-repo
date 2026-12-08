import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import { rules, schema } from '@ioc:Adonis/Core/Validator';

import CustomerDataResetService, {
  CustomerDataResetLog,
  CustomerDataResetResponse,
} from 'App/Services/CustomerDataResetService';

export default class DataResetController {
  public async resetCustomerData({ request }: HttpContextContract): Promise<CustomerDataResetResponse> {
    const dataResetSchema = schema.create({
      mobile: schema.array.optional().members(schema.number([rules.phone()])),
      pan: schema.array.optional().members(schema.string({}, [rules.pan()])),
      email: schema.array.optional().members(schema.string({}, [rules.email()])),
    });

    const values = await request.validate({ schema: dataResetSchema });
    return CustomerDataResetService.resetCustomerData(values);
  }

  public async enableSbm({ request }: HttpContextContract): Promise<CustomerDataResetLog> {
    const dataResetSchema = schema.create({
      mobiles: schema.array.optional().members(schema.number([rules.phone()])),
    });

    const values = await request.validate({ schema: dataResetSchema });
    return CustomerDataResetService.enableSbm(values);
  }

  public async resetCustomerDataLogs(): Promise<CustomerDataResetLog[]> {
    return CustomerDataResetService.getLogs();
  }

  public async issueSbmCard({
    request,
  }: HttpContextContract): Promise<{ success: boolean; response: Record<string, unknown>[] }> {
    const { mobile } = request.all();
    return CustomerDataResetService.issueSbmCard(mobile);
  }
}
