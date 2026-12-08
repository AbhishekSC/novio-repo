import { rules, schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';

export default class Validator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    requestUuid: schema.string({ trim: true }),
    channelId: schema.string({ trim: true }),
    // Customer Info
    customerId: schema.string({ trim: true }),
    // Account Info
    schemeCode: schema.string({ trim: true }),
    schemeType: schema.string({ trim: true }),
    accountCurrency: schema.string.optional({ trim: true }),
    accountName: schema.string({ trim: true }),
    accountShortName: schema.string({ trim: true }),
    accountStmtMode: schema.string.optional({ trim: true }),
    despatchMode: schema.string.optional({ trim: true }),
    // Deposit Info
    initialDepositAmount: schema.string({ trim: true }),
    initialDepositCurrency: schema.string.optional({ trim: true }),
    depositTermMonths: schema.string({ trim: true }),
    depositTermDays: schema.string({ trim: true }),
    // Repay Account
    repayAccountId: schema.string.optional({ trim: true }),
    // Renewal Details
    autoCloseOnMaturityFlag: schema.string.optional({ trim: true }),
    autoRenewalFlag: schema.string.optional({ trim: true }),
    // Transaction Details
    transactionType: schema.string.optional({ trim: true }),
    transactionSubType: schema.string.optional({ trim: true }),
    debitAccountId: schema.string({ trim: true }),
    // Nominee Info (optional)
    nomineeRegNum: schema.string.optional({ trim: true }),
    nomineeName: schema.string.optional({ trim: true }),
    nomineeRelationType: schema.string.optional({ trim: true }),
    nomineeAddr1: schema.string.optional({ trim: true }),
    nomineeAddr2: schema.string.optional({ trim: true }),
    nomineeAddr3: schema.string.optional({ trim: true }),
    nomineeCity: schema.string.optional({ trim: true }),
    nomineeStateProv: schema.string.optional({ trim: true }),
    nomineePostalCode: schema.string.optional({ trim: true }, [rules.minLength(6), rules.maxLength(6)]),
    nomineeCountry: schema.string.optional({ trim: true }),
    nomineeMinorFlag: schema.string.optional({ trim: true }),
    nomineeBirthDate: schema.string.optional({ trim: true }),
    nomineePercent: schema.string.optional({ trim: true }),
    // Guardian Info (for minor nominee)
    guardianCode: schema.string.optional({ trim: true }),
    guardianName: schema.string.optional({ trim: true }),
    guardianAddr1: schema.string.optional({ trim: true }),
    guardianAddr2: schema.string.optional({ trim: true }),
    guardianAddr3: schema.string.optional({ trim: true }),
    guardianCity: schema.string.optional({ trim: true }),
    guardianStateProv: schema.string.optional({ trim: true }),
    guardianPostalCode: schema.string.optional({ trim: true }),
    guardianCountry: schema.string.optional({ trim: true }),
    // Custom Data
    solId: schema.string({ trim: true }),
    xferIndCode: schema.string.optional({ trim: true }),
    customDataChannelId: schema.string.optional({ trim: true }), // CHANNELID in TDAcctAdd_CustomData
    tranCreMode: schema.string.optional({ trim: true }),
    intRateCode: schema.string({ trim: true }),
    customDataAutoRenewalFlag: schema.string.optional({ trim: true }), // AutoRenewalFlg in TDAcctAdd_CustomData
    modeOfOperation: schema.string.optional({ trim: true }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'requestUuid.required': 'Request UUID is required',
    'channelId.required': 'Channel ID is required',
    'customerId.required': 'Customer ID is required',
    'schemeCode.required': 'Scheme code is required',
    'schemeType.required': 'Scheme type is required',
    'accountName.required': 'Account name is required',
    'accountShortName.required': 'Account short name is required',
    'initialDepositAmount.required': 'Initial deposit amount is required',
    'depositTermDays.required': 'Deposit term days is required',
    'depositTermMonths.required': 'Deposit term months is required',
    'repayAccountId.required': 'Repay account ID is required',
    'debitAccountId.required': 'Debit account ID is required',
    'solId.required': 'SOL ID is required',
    'intRateCode.required': 'IntRate code is required',
  };
}
