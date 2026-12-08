import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import UpiTransaction from 'App/Models/UpiTransaction';

export default class CreateUpiTransactions extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(UpiTransaction.table, (table) => {
      table.string(UpiTransaction.columnName('id'), 25).primary();
      table.bigInteger(UpiTransaction.columnName('customerId')).notNullable().index();
      table.bigInteger(UpiTransaction.columnName('oliveUpiWebhookLogId')).notNullable().index();

      table.string(UpiTransaction.columnName('url'), 150);
      table.string(UpiTransaction.columnName('api'), 100);
      table.string(UpiTransaction.columnName('result'), 50);
      table.string(UpiTransaction.columnName('purposeCode'), 50);
      table.string(UpiTransaction.columnName('subType'), 50);
      table.string(UpiTransaction.columnName('tranType'), 50);
      table.string(UpiTransaction.columnName('category'), 100);
      table.string(UpiTransaction.columnName('apiFeature'), 50);
      table.string(UpiTransaction.columnName('apiSubFeature'), 50);

      table.string(UpiTransaction.columnName('novioId'), 100);
      table.string(UpiTransaction.columnName('transactionId'), 100).index();
      table.string(UpiTransaction.columnName('txnId'), 100).index();
      table.string(UpiTransaction.columnName('code'), 50).index();

      table.string(UpiTransaction.columnName('rrn'), 100).index();
      table.dateTime(UpiTransaction.columnName('timestamp'));
      table.string(UpiTransaction.columnName('prodType'), 50);
      table.string(UpiTransaction.columnName('refUrl'), 150);
      table.string(UpiTransaction.columnName('amount'), 50);
      table.string(UpiTransaction.columnName('errorCode'), 100);
      table.string(UpiTransaction.columnName('errorMessage'), 500);
      table.string(UpiTransaction.columnName('remarks'), 500);
      table.string(UpiTransaction.columnName('orderId'), 100).index();
      table.string(UpiTransaction.columnName('apiType'), 100);
      table.string(UpiTransaction.columnName('initmode'), 50);

      table.string(UpiTransaction.columnName('payerVpa'), 100);
      table.string(UpiTransaction.columnName('payerIfsc'), 50);
      table.string(UpiTransaction.columnName('payerAccountType'), 50);
      table.string(UpiTransaction.columnName('payerMobile'), 20);
      table.string(UpiTransaction.columnName('payerAccountNumber'), 100);
      table.string(UpiTransaction.columnName('payerMcc'), 50);
      table.string(UpiTransaction.columnName('payerName'), 150);

      table.string(UpiTransaction.columnName('payeeVpa'), 100);
      table.string(UpiTransaction.columnName('payeeIfsc'), 50);
      table.string(UpiTransaction.columnName('payeeMcc'), 50);
      table.string(UpiTransaction.columnName('payeeAccountType'), 50);
      table.string(UpiTransaction.columnName('payeeName'), 150);
      table.string(UpiTransaction.columnName('payeeAccountNumber'), 100);
      table.string(UpiTransaction.columnName('payeeMobile'), 20);

      table.string(UpiTransaction.columnName('accountType'), 50);
      table.string(UpiTransaction.columnName('bankIfsc'), 50);
      table.string(UpiTransaction.columnName('bankName'), 150);
      table.string(UpiTransaction.columnName('vpaHandle'), 100);
      table.string(UpiTransaction.columnName('profileVpa'), 100);
      table.string(UpiTransaction.columnName('name'), 150);
      table.string(UpiTransaction.columnName('mobile'), 20);
      table.string(UpiTransaction.columnName('accountNumber'), 100);

      table.string(UpiTransaction.columnName('mandateUmn'), 100);
      table.string(UpiTransaction.columnName('mandateName'), 150);
      table.string(UpiTransaction.columnName('mandateType'), 50);
      table.string(UpiTransaction.columnName('recurrence'), 100);
      table.string(UpiTransaction.columnName('validityStart'), 50);
      table.string(UpiTransaction.columnName('validityEnd'), 50);
      table.string(UpiTransaction.columnName('amountRule'), 50);
      table.string(UpiTransaction.columnName('amountRuleValue'), 50);
      table.string(UpiTransaction.columnName('seqNum'), 50);
      table.string(UpiTransaction.columnName('initiatedBy'), 50);
      table.string(UpiTransaction.columnName('blockFund'), 50);
      table.string(UpiTransaction.columnName('ruleType'), 50);
      table.string(UpiTransaction.columnName('ruleValue'), 50);
      table.string(UpiTransaction.columnName('shareToPayee'), 50);
      table.string(UpiTransaction.columnName('expiryTime'), 50);

      table.string(UpiTransaction.columnName('adjCode'), 50);
      table.string(UpiTransaction.columnName('adjFlag'), 50);
      table.string(UpiTransaction.columnName('adjRemarks'), 500);
      table.boolean(UpiTransaction.columnName('complaintResolved'));

      table.string(UpiTransaction.columnName('txnDirection'), 50);
      table.string(UpiTransaction.columnName('paymentType'), 50);

      table.boolean(UpiTransaction.columnName('isNovioCardTxn'));
      table.string(UpiTransaction.columnName('bankPartner'), 100);
      table.boolean(UpiTransaction.columnName('isUpiLitePayment'));
      table.string(UpiTransaction.columnName('liteSubType'), 50);

      table.string(UpiTransaction.columnName('accountLinkType'), 50);
      table.string(UpiTransaction.columnName('mandateStage'), 50);

      table.boolean(UpiTransaction.columnName('isFirstUpiPayment'));
      table.boolean(UpiTransaction.columnName('isFirstNovioCreditTransaction'));
      table.string(UpiTransaction.columnName('collectStatus'), 50);
      table.boolean(UpiTransaction.columnName('isNovioCardLinked'));
      table.string(UpiTransaction.columnName('novioCardIssuer'), 100);
      table.boolean(UpiTransaction.columnName('isFirstAccountLinked'));

      table.dateTime(UpiTransaction.columnName('createdAt')).index();
      table.dateTime(UpiTransaction.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(UpiTransaction.table);
  }
}
