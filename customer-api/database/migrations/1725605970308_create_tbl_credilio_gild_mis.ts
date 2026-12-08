import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import CredilioGildMis from 'App/Models/CredilioGildMis';

export default class CreateCredilioGildMis extends BaseSchema {
  public async up(): Promise<void> {
    this.schema.createTable(CredilioGildMis.table, (table) => {
      table.bigInteger(CredilioGildMis.columnName('id')).primary();
      table.bigint(CredilioGildMis.columnName('batchId')).index();
      table.string(CredilioGildMis.columnName('tenant'));
      table.string(CredilioGildMis.columnName('reportDate')).index();
      table.bigInteger(CredilioGildMis.columnName('contactNumber')).index();
      table.string(CredilioGildMis.columnName('creditLimitRange'));
      table.string(CredilioGildMis.columnName('gender'));
      table.string(CredilioGildMis.columnName('pincode')).index();
      table.string(CredilioGildMis.columnName('maritalStatus'));
      table.string(CredilioGildMis.columnName('ageBucket'));
      table.integer(CredilioGildMis.columnName('topUpFdCount'));
      table.integer(CredilioGildMis.columnName('topUpFdCountInCurrentMonth'));
      table.string(CredilioGildMis.columnName('cardIssueDate')).index();
      table.string(CredilioGildMis.columnName('statusChangeDate'));
      table.string(CredilioGildMis.columnName('billGeneratedDate'));
      table.integer(CredilioGildMis.columnName('physicalCard'));
      table.integer(CredilioGildMis.columnName('virtualCard'));
      table.integer(CredilioGildMis.columnName('activeCard'));
      table.integer(CredilioGildMis.columnName('closed'));
      table.integer(CredilioGildMis.columnName('replaced'));
      table.string(CredilioGildMis.columnName('firstTransactionDone'));
      table.string(CredilioGildMis.columnName('transactionDoneInCurrentMonth'));
      table.string(CredilioGildMis.columnName('transactionAmountInCurrentMonthRange'));
      table.string(CredilioGildMis.columnName('atmAmountInCurrentMonthRange'));
      table.integer(CredilioGildMis.columnName('atmCountInCurrentMonth'));
      table.string(CredilioGildMis.columnName('ecomPosAmountInCurrentMonthRange'));
      table.integer(CredilioGildMis.columnName('ecomPosCountInCurrentMonth'));
      table.string(CredilioGildMis.columnName('creditAmountInCurrentMonthRange'));
      table.string(CredilioGildMis.columnName('transactionDoneInPreviousMonth'), 1);
      table.string(CredilioGildMis.columnName('transactionAmountInPreviousMonthRange'));
      table.string(CredilioGildMis.columnName('atmAmountInPreviousMonthRange'));
      table.integer(CredilioGildMis.columnName('atmCountInPreviousMonth'));
      table.string(CredilioGildMis.columnName('ecomPosAmountInPreviousMonthRange'));
      table.integer(CredilioGildMis.columnName('ecomPosCountInPrevMonth'));
      table.string(CredilioGildMis.columnName('creditAmountInPreviousMonthRange'));
      table.string(CredilioGildMis.columnName('totalOutstandingRange'));
      table.string(CredilioGildMis.columnName('pendingAmountStatus'));
      table.integer(CredilioGildMis.columnName('daysPastDue')).index();
      table.boolean(CredilioGildMis.columnName('isSmt')).defaultTo(false);

      table.boolean(CredilioGildMis.columnName('isValid'));
      table.text(CredilioGildMis.columnName('errorDetails'));
      table.boolean(CredilioGildMis.columnName('error')).defaultTo(false);
      table.boolean(CredilioGildMis.columnName('success')).defaultTo(false);

      table.dateTime(CredilioGildMis.columnName('createdAt')).index();
      table.dateTime(CredilioGildMis.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(CredilioGildMis.table);
  }
}
