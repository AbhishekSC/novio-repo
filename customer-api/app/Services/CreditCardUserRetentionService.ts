import UnProcessableException from 'App/Exceptions/UnProcessableException';
import SpenseService from 'App/Libraries/Spense';
import AdminCustomerRetentionLog from 'App/Models/AdminCustomerRetentionLog';
import Customer from 'App/Models/Customer';
import SbmCustomerDetail from 'App/Models/SbmCustomerDetail';
import { AdminRolesEnum, ResponseStatusEnum } from 'Contracts/enums/Core';
import { DateTime } from 'luxon';
import Event from '@ioc:Adonis/Core/Event';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { MixPanelEventsEnum } from 'App/Libraries/MixPanel/contract/enums';
import { RetentionChannelEnum } from 'Contracts/enums/Admin';
import Admin from 'App/Models/Admin';

class CreditCardUserRetentionService {
  public async retainUser(customerId: number): Promise<{
    status: ResponseStatusEnum;
    message?: string;
  }> {
    try {
      const customer = await Customer.findOneBy({ id: customerId });
      await customer?.load('customerSbmLeadDetails');

      if (!customer) {
        throw new UnProcessableException('Profile not found.');
      }

      if (!customer.customerSbmLeadDetails) {
        throw new UnProcessableException('Cannot continue, SBM Journey not started.');
      }

      const creditCardClosureInitiated = customer?.customerSbmLeadDetails?.creditCardClosureInitiated;
      const creditCardClosureWithdraw = customer?.customerSbmLeadDetails?.creditCardClosureWithdraw;

      if (!creditCardClosureInitiated) {
        throw new UnProcessableException('You have not requested for card closure');
      }

      if (creditCardClosureWithdraw) {
        throw new UnProcessableException('You have already withdrawn card closure request');
      }
      const cardClosureInitiatedAt = customer?.customerSbmLeadDetails
        ?.creditCardClosureInitiatedAt as unknown as DateTime;

      const userRetentionResponse = await SpenseService.userRetention(customerId, {
        phone: customer.customerSbmLeadDetails.mobile,
        description: 'Customer has withdrawn card closure request',
        srNumber: customer.code,
      });

      const isSuccessResponse = userRetentionResponse?.response?.type === 'success';

      Event.emit('clevertap:sbm-smt-card-closure-withdrawal', {
        customerId,
        cardClosureInitiatedAt,
        step: isSuccessResponse
          ? CleverTapEventEnum.SBM_SMT_CARD_CLOSURE_WITHRAWAL_DONE
          : CleverTapEventEnum.SBM_SMT_CARD_CLOSURE_WITHRAWAL_FAILED,
      });
      Event.emit('mixpanel:sbm-smt-card-closure-withdrawal', {
        customerId,
        cardClosureInitiatedAt,
        step: isSuccessResponse
          ? MixPanelEventsEnum.SBM_SMT_CARD_CLOSURE_WITHRAWAL_DONE
          : MixPanelEventsEnum.SBM_SMT_CARD_CLOSURE_WITHRAWAL_FAILED,
      });

      if (userRetentionResponse.status === ResponseStatusEnum.FAILED) {
        return {
          status: ResponseStatusEnum.FAILED,
          message: 'Something went wrong, please try again after some time.',
        };
      }

      await SbmCustomerDetail.updateOneBy(
        { customerId },
        {
          creditCardClosureWithdraw: isSuccessResponse,
          creditCardClosureInitiated: false,
          creditCardClosureWithdrawAt: isSuccessResponse ? DateTime.local() : null,
          creditCardClosureInitiatedAt: null,
        },
      );

      return {
        status: ResponseStatusEnum.SUCCESS,
      };
    } catch (error) {
      return {
        status: ResponseStatusEnum.FAILED,
        message: error.message,
      };
    }
  }

  public async retainUserByAdmin({
    customerId,
    adminId,
    ipAddress,
    retentionChannel,
  }: {
    customerId: number;
    adminId: number;
    ipAddress?: string;
    retentionChannel: RetentionChannelEnum;
  }): Promise<{
    status: ResponseStatusEnum;
    message?: string;
  }> {
    try {
      const admin = await Admin.find(adminId);
      if (!admin || admin.roleId !== AdminRolesEnum.ADMIN) {
        throw new UnProcessableException('Unauthorized access');
      }

      const customer = await Customer.findOneBy({ id: customerId });
      if (!customer) {
        throw new UnProcessableException('Customer not found.');
      }

      await customer.load('customerSbmLeadDetails');
      if (!customer.customerSbmLeadDetails) {
        throw new UnProcessableException('Customer did not start SBM Journey. Cannot proceed.');
      }

      const creditCardClosureInitiated = customer.customerSbmLeadDetails?.creditCardClosureInitiated;
      const creditCardClosureWithdraw = customer.customerSbmLeadDetails?.creditCardClosureWithdraw;

      if (!creditCardClosureInitiated) {
        throw new UnProcessableException('Customer has not requested for card closure');
      }

      if (creditCardClosureWithdraw) {
        throw new UnProcessableException('Customer has already withdrawn card closure request');
      }

      await AdminCustomerRetentionLog.validateCreate({
        customerId,
        adminId,
        ipAddress,
        retentionChannel,
      });

      const cardClosureInitiatedAt = customer.customerSbmLeadDetails
        ?.creditCardClosureInitiatedAt as unknown as DateTime;

      const userRetentionResponse = await SpenseService.userRetention(customerId, {
        phone: customer.customerSbmLeadDetails.mobile,
        description: 'Customer has withdrawn card closure request',
        srNumber: customer.code,
      });

      const isSuccessResponse = userRetentionResponse?.response?.type === 'success';

      Event.emit('clevertap:sbm-smt-card-closure-withdrawal', {
        customerId,
        cardClosureInitiatedAt,
        step: isSuccessResponse
          ? CleverTapEventEnum.SBM_SMT_CARD_CLOSURE_WITHRAWAL_DONE
          : CleverTapEventEnum.SBM_SMT_CARD_CLOSURE_WITHRAWAL_FAILED,
      });
      Event.emit('mixpanel:sbm-smt-card-closure-withdrawal', {
        customerId,
        cardClosureInitiatedAt,
        step: isSuccessResponse
          ? MixPanelEventsEnum.SBM_SMT_CARD_CLOSURE_WITHRAWAL_DONE
          : MixPanelEventsEnum.SBM_SMT_CARD_CLOSURE_WITHRAWAL_FAILED,
      });

      if (userRetentionResponse.status === ResponseStatusEnum.FAILED) {
        return {
          status: ResponseStatusEnum.FAILED,
          message: 'Something went wrong, please try again after some time.',
        };
      }

      await SbmCustomerDetail.updateOneBy(
        { customerId },
        {
          creditCardClosureWithdraw: isSuccessResponse,
          creditCardClosureInitiated: false,
          creditCardClosureWithdrawAt: isSuccessResponse ? DateTime.local() : null,
          creditCardClosureInitiatedAt: null,
        },
      );

      return {
        status: ResponseStatusEnum.SUCCESS,
      };
    } catch (error) {
      return {
        status: ResponseStatusEnum.FAILED,
        message: error.message,
      };
    }
  }
}

export default new CreditCardUserRetentionService();
