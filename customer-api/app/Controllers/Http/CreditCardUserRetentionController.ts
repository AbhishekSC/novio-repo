import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import RequestValidator from 'App/Decorators/RequestValidator';
import Mobile from 'App/Models/Mobile';
import CreditCardUserRetentionService from 'App/Services/CreditCardUserRetentionService';
import AdminRetainUserRequestValidator from 'App/Validators/Requests/AdminRetainUserRequestValidator';
import { ResponseStatusEnum } from 'Contracts/enums/Core';

export default class CreditCardUserRetentionController {
  public async retainUser({ auth }: HttpContextContract): Promise<{
    status: ResponseStatusEnum;
    message?: string;
  }> {
    const user = auth.user as Mobile;
    return CreditCardUserRetentionService.retainUser(user.customerId);
  }

  @RequestValidator(AdminRetainUserRequestValidator)
  public async retainUserByAdmin({ auth, request }: HttpContextContract): Promise<{
    status: ResponseStatusEnum;
    message?: string;
  }> {
    const { customerId, retentionChannel } = request.all();
    return CreditCardUserRetentionService.retainUserByAdmin({
      customerId,
      adminId: auth.user.id,
      ipAddress: request.ip(),
      retentionChannel,
    });
  }
}
