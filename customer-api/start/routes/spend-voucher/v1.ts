import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.post('vouchers', 'SpendVoucherController.CustomerSpendVoucher').as('customer-vouchers');
  Route.post('claim-voucher', 'SpendVoucherController.claimSpendVoucher').as('claim-voucher');
  Route.get('voucher-details/:customerSpendVoucherId', 'SpendVoucherController.CustomerSpendVoucherDetail').as(
    'customer-voucher-details',
  );
})
  .middleware(['auth', 'caseConverter'])
  .prefix('customer/v1/spends')
  .as('customer.v1.spends');
