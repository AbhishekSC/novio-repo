import { BaseSchema } from '@adonisjs/lucid/schema';
import UpiTransaction from '#models/upi_transaction';

export default class CreateUpiTransactionsTable extends BaseSchema {
  async up(): Promise<void> {
    this.schema.createTable(UpiTransaction.table, (table) => {
      table.string(UpiTransaction.columnName('id')).primary();
      table.string(UpiTransaction.columnName('novioCode')).index();
      table.string(UpiTransaction.columnName('upiWebhookLogId')).index();
      table.string(UpiTransaction.columnName('api'));
      table.string(UpiTransaction.columnName('result'));
      table.string(UpiTransaction.columnName('purposeCode'));
      table.string(UpiTransaction.columnName('subType'));
      table.string(UpiTransaction.columnName('code'));
      table.string(UpiTransaction.columnName('tranType'));
      table.string(UpiTransaction.columnName('category'));
      table.string(UpiTransaction.columnName('apiFeature')).index();
      table.string(UpiTransaction.columnName('apiSubFeature')).index();
      table.string(UpiTransaction.columnName('transactionId')).index();
      table.string(UpiTransaction.columnName('txnId')).index();
      table.string(UpiTransaction.columnName('rrn')).index();
      table.timestamp(UpiTransaction.columnName('timestamp'), { useTz: true });
      table.string(UpiTransaction.columnName('prodType'));
      table.string(UpiTransaction.columnName('refUrl'));
      table.string(UpiTransaction.columnName('amount'));
      table.string(UpiTransaction.columnName('errorCode'));
      table.string(UpiTransaction.columnName('errorMessage'));
      table.string(UpiTransaction.columnName('remarks'));
      table.string(UpiTransaction.columnName('orderId'));
      table.string(UpiTransaction.columnName('urlType'));
      table.string(UpiTransaction.columnName('initmode'));
      table.string(UpiTransaction.columnName('payerVpa'));
      table.string(UpiTransaction.columnName('payerIfsc'));
      table.string(UpiTransaction.columnName('payerAccountType'));
      table.string(UpiTransaction.columnName('payerMobile'));
      table.string(UpiTransaction.columnName('payerAccountNumber'));
      table.string(UpiTransaction.columnName('payerMcc'));
      table.string(UpiTransaction.columnName('payerName'));
      table.string(UpiTransaction.columnName('payeeVpa'));
      table.string(UpiTransaction.columnName('payeeIfsc'));
      table.string(UpiTransaction.columnName('payeeMcc'));
      table.string(UpiTransaction.columnName('payeeAccountType'));
      table.string(UpiTransaction.columnName('payeeName'));
      table.string(UpiTransaction.columnName('payeeAccountNumber'));
      table.string(UpiTransaction.columnName('payeeMobile'));
      table.string(UpiTransaction.columnName('accountType'));
      table.string(UpiTransaction.columnName('bankIfsc'));
      table.string(UpiTransaction.columnName('bankName'));
      table.string(UpiTransaction.columnName('vpaHandle'));
      table.string(UpiTransaction.columnName('profileVpa'));
      table.string(UpiTransaction.columnName('name'));
      table.string(UpiTransaction.columnName('mobile'));
      table.string(UpiTransaction.columnName('accountNumber'));
      table.string(UpiTransaction.columnName('mandateUmn'));
      table.string(UpiTransaction.columnName('mandateName'));
      table.string(UpiTransaction.columnName('mandateType'));
      table.string(UpiTransaction.columnName('recurrence'));
      table.string(UpiTransaction.columnName('validityStart'));
      table.string(UpiTransaction.columnName('validityEnd'));
      table.string(UpiTransaction.columnName('amountRule'));
      table.string(UpiTransaction.columnName('amountRuleValue'));
      table.string(UpiTransaction.columnName('seqNum'));
      table.string(UpiTransaction.columnName('initiatedBy'));
      table.string(UpiTransaction.columnName('blockFund'));
      table.string(UpiTransaction.columnName('ruleType'));
      table.string(UpiTransaction.columnName('ruleValue'));
      table.string(UpiTransaction.columnName('shareToPayee'));
      table.string(UpiTransaction.columnName('expiryTime'));
      table.string(UpiTransaction.columnName('adjCode'));
      table.string(UpiTransaction.columnName('adjFlag'));
      table.string(UpiTransaction.columnName('adjRemarks'));
      table.string(UpiTransaction.columnName('complaintResolved'));
      table.string(UpiTransaction.columnName('txnDirection'));
      table.string(UpiTransaction.columnName('paymentType'));
      table.boolean(UpiTransaction.columnName('isNovioCardTxn'));
      table.string(UpiTransaction.columnName('bankPartner'));
      table.boolean(UpiTransaction.columnName('isUpiLitePayment'));
      table.string(UpiTransaction.columnName('liteSubType'));
      table.string(UpiTransaction.columnName('accountLinkType'));
      table.string(UpiTransaction.columnName('mandateStage'));
      table.boolean(UpiTransaction.columnName('isFirstUpiPayment'));
      table.boolean(UpiTransaction.columnName('isFirstNovioCreditTransaction'));
      table.string(UpiTransaction.columnName('collectStatus'));
      table.boolean(UpiTransaction.columnName('isNovioCardLinked'));
      table.string(UpiTransaction.columnName('novioCardIssuer'));
      table.boolean(UpiTransaction.columnName('isFirstAccountLinked'));

      table.timestamp(UpiTransaction.columnName('createdAt'), { useTz: true }).notNullable();
      table.timestamp(UpiTransaction.columnName('updatedAt'), { useTz: true }).notNullable();
    });
  }

  async down(): Promise<void> {
    this.schema.dropTable(UpiTransaction.table);
  }
}
