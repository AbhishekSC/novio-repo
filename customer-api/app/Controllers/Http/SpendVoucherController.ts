import Admin from 'App/Models/Admin';
import Mobile from 'App/Models/Mobile';
import SpendVoucherService, {
  SpendVoucherClaimResponseType,
  SpendVoucherDetailsResponseType,
  SpendVoucherListResponseType,
} from 'App/Services/SpendVoucherService';
import { HttpContextContract } from '@ioc:Adonis/Core/HttpContext';
import CustomerSpendVoucherListRequestValidator from 'App/Validators/Requests/CustomerSpendVoucherListRequestValidator';
import RequestValidator from 'App/Decorators/RequestValidator';
import CustomerService from 'App/Services/CustomerService';
import SpendVoucherClaimRequestValidator from '../../Validators/Requests/SpendVoucherClaimRequestValidator';
import AssignSpendVoucherToCardIssuedCustomerRequestValidator from 'App/Validators/Requests/AssignSpendVoucherToCardIssuedCustomerRequestValidator';
import UnProcessableException from 'App/Exceptions/UnProcessableException';
import { AdminRolesEnum } from 'Contracts/enums/Core';
import { LenderEnum } from 'Contracts/enums/Lender';

const SECURED_CARD_LENDERS: LenderEnum[] = [LenderEnum.SBM, LenderEnum.DCB_NOVIO, LenderEnum.IOB_NOVIO];

export default class SpendVoucherController {
  @RequestValidator(CustomerSpendVoucherListRequestValidator)
  public async CustomerSpendVoucher({ auth, request }: HttpContextContract): Promise<SpendVoucherListResponseType> {
    const { page, limit, filter } = request.body();
    return SpendVoucherService.CustomerSpendVoucher({
      mobile: auth.user as Mobile,
      page,
      limit,
      filter,
    });
  }

  public async CustomerSpendVoucherDetail({
    auth,
    request,
  }: HttpContextContract): Promise<SpendVoucherDetailsResponseType | null> {
    const { customerSpendVoucherId } = request.params();
    return SpendVoucherService.CustomerSpendVoucherDetail({
      mobile: auth.user as Mobile,
      customerSpendVoucherId,
    });
  }

  @RequestValidator(SpendVoucherClaimRequestValidator)
  public async claimSpendVoucher({ auth, request }: HttpContextContract): Promise<SpendVoucherClaimResponseType> {
    const { customerSpendVoucherId } = request.body();
    const customer = await CustomerService.getCustomer({ mobile: auth.user as Mobile });

    return SpendVoucherService.claimSpendVoucher({
      customerId: customer.id,
      customerSpendVoucherId,
    });
  }

  @RequestValidator(AssignSpendVoucherToCardIssuedCustomerRequestValidator)
  public async assignSpendVoucherToCardIssuedCustomer({
    auth,
    request,
  }: HttpContextContract): Promise<{ success: true }> {
    throw new UnProcessableException('This API is temporarily disabled', 'E_API_DISABLED');

    const admin = auth.user as Admin;
    const allowedRoles = [AdminRolesEnum.ADMIN, AdminRolesEnum.OPERATION];
    if (!allowedRoles.includes(admin.roleId as AdminRolesEnum)) {
      throw new UnProcessableException('Unauthorized: insufficient role permissions', 'E_UNAUTHORIZED_ROLE');
    }

    const { customerId, cardIssuedDate, fdAmount, lender } = request.body();

    if (fdAmount <= 0) {
      throw new UnProcessableException('FD amount must be greater than 0', 'E_INVALID_FD_AMOUNT');
    }

    if (lender && !SECURED_CARD_LENDERS.includes(lender)) {
      throw new UnProcessableException(`Lender must be one of: ${SECURED_CARD_LENDERS.join(', ')}`, 'E_INVALID_LENDER');
    }

    const { isCardIssued: isCardIssuedCustomer } = await CustomerService.hasCardIssued(customerId);
    if (!isCardIssuedCustomer) {
      throw new UnProcessableException('Customer is not a card issued user', 'E_CUSTOMER_CARD_NOT_ISSUED');
    }

    await SpendVoucherService.assignSpendVoucherToCardIssuedCustomer({
      customerId,
      cardIssuedDate,
      fdAmount,
      lender,
    });

    return {
      success: true,
    };
  }
}
