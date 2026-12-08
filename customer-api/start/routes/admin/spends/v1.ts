import Route from '@ioc:Adonis/Core/Route';

Route.group(() => {
  Route.group(() => {
    Route.post('', 'AdminController.storeSpendVoucherCodes').as('store.spend-voucher-codes');
    Route.get('', 'AdminController.showSpendVoucherCodeLogs').as('show.spend-voucher-codes-logs');
    Route.get('documents/:spendVoucherCodeQueueLogId', 'AdminController.downloadSpendVoucherDocument').as(
      'download.spend-voucher-codes',
    );
  })
    .prefix('voucher-codes')
    .as('voucher-codes');

  Route.group(() => {
    Route.post('', 'AdminController.storeCustomerSpendVouchers').as('store.customer-spend-vouchers');
    Route.get('', 'AdminController.showCustomerSpendVoucherLogs').as('show.customer-spend-voucher-logs');
    Route.get('documents/:customerSpendVoucherQueueLogId', 'AdminController.downloadCustomerSpendVoucherDocument').as(
      'download.customer-spend-voucher',
    );
  })
    .prefix('customer-voucher')
    .as('customer-voucher');

  Route.post('assign-voucher', 'SpendVoucherController.assignSpendVoucherToCardIssuedCustomer').as('assign-voucher');
})
  .middleware(['caseConverter', 'adminAuth'])
  .prefix('admin/v1/spends')
  .as('admin.v1.spends');
