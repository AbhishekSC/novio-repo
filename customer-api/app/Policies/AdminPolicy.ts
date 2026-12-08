import AdminDefaultPolicy from 'App/Policies/index';
import Admin from 'App/Models/Admin';
import { AccessControlObjectType } from 'Contracts/types/Core';
import _ from 'lodash';

export const getAccessControlObject = (admin: Admin): AccessControlObjectType => {
  return Object.assign(
    {},
    _.omit(admin.role.toJSON(), ['id', 'created_at', 'updated_at']),
    admin.accessModifiers,
  ) as AccessControlObjectType;
};

/**
 * NOTE:
 * 1. You get access to "context: HttpContextContract" as second parameter
 * 2. context can be used to add in additional checks (such as: access for specific customer using customerId for request params, etc)
 */
export default class AdminPolicy extends AdminDefaultPolicy {
  public viewList(admin: Admin): boolean {
    const accessControl = getAccessControlObject(admin);

    return accessControl?.customer?.hasAccess && accessControl?.customer?.canViewList;
    // For Customer Listing
  }

  public view(admin: Admin): boolean {
    const accessControl = getAccessControlObject(admin);

    return accessControl?.customer?.hasAccess && accessControl?.customer?.operations?.read;
    // For Profile and Timeline
  }

  public update(admin: Admin): boolean {
    const accessControl = getAccessControlObject(admin);

    return (
      accessControl?.customer?.hasAccess &&
      accessControl?.customer?.operations?.read &&
      accessControl?.customer?.operations?.update
    );
    // For Adding comments to customer timeline
  }

  public delete(admin: Admin): boolean {
    const accessControl = getAccessControlObject(admin);

    return (
      accessControl?.customer?.hasAccess &&
      accessControl?.customer?.operations?.read &&
      accessControl?.customer?.operations?.delete
    );
    // For Suspending Accounts
  }

  public listReports(admin: Admin): boolean {
    const accessControl = getAccessControlObject(admin);

    return accessControl?.report?.hasAccess && accessControl?.report?.canViewList;
    // For accessing reports
  }

  public promotionalCoins(admin: Admin): boolean {
    const accessControl = getAccessControlObject(admin);

    return accessControl?.promotional_coin?.hasAccess && accessControl?.promotional_coin?.canViewList;
    // For accessing reports
  }

  public referEarnPayoutUpload(admin: Admin): boolean {
    const accessControl = getAccessControlObject(admin);

    return accessControl?.refer_earn_payout_upload?.hasAccess && accessControl?.refer_earn_payout_upload?.canViewList;
    // For accessing refer earn payout upload
  }

  public spendVoucherCode(admin: Admin): boolean {
    const accessControl = getAccessControlObject(admin);

    return accessControl?.spend_voucher_code?.hasAccess && accessControl?.spend_voucher_code?.canViewList;
    // For accessing spend voucher code
  }

  public spendVoucherQualification(admin: Admin): boolean {
    const accessControl = getAccessControlObject(admin);

    return (
      accessControl?.spend_voucher_qualification?.hasAccess && accessControl?.spend_voucher_qualification?.canViewList
    );
    // For accessing spend voucher qualification
  }
}
