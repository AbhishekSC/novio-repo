import {
  HasManyQueryBuilderContract,
  ModelQueryBuilderContract,
  RelationSubQueryBuilderContract,
} from '@ioc:Adonis/Lucid/Orm';
import Customer from 'App/Models/Customer';
import CustomerUpiAccount from 'App/Models/CustomerUpiAccount';
import OliveUpiWebhookLog from 'App/Models/OliveUpiWebhookLog';
import { CustomerUpiAccountTypeEnum, OliveUpiUrlTypeEnum } from 'Contracts/enums/OliveUpi';
import { CountType } from 'Contracts/types/Core';
import {
  OliveUpiCustomerOnboardingWebhookPayloadType,
  OliveUpiProfileVpaWebhookPayloadType,
  OliveUpiWebhookPayloadType,
} from 'Contracts/types/OliveUpi';
import UpiTransactionService from './UpiTransactionService';

type VpaSyncParams = {
  customerId: number;
  vpa?: string | null;
  accountType?: string | null;
  isNovioCard?: boolean;
};

type UrlSegmentList = string[];

export type CustomerUpiAccountSyncResult = {
  shouldUpdateCustomerOliveUpiVpa: boolean;
};

type OliveUpiWebhookLogQueryContract =
  | ModelQueryBuilderContract<typeof OliveUpiWebhookLog>
  | RelationSubQueryBuilderContract<typeof OliveUpiWebhookLog>
  | HasManyQueryBuilderContract<typeof OliveUpiWebhookLog, OliveUpiWebhookLog>;

class CustomerUpiAccountService {
  private readonly creditAccountTypes = ['SOD', 'CREDIT'];

  public resolveVpaType(accountType?: string | null): CustomerUpiAccountTypeEnum | null {
    const normalized = accountType?.toUpperCase().trim();
    if (!normalized) {
      return null;
    }
    if (this.creditAccountTypes.includes(normalized)) {
      return CustomerUpiAccountTypeEnum.CREDIT;
    }
    return CustomerUpiAccountTypeEnum.BANK_ACCOUNT;
  }

  public async storeOrUpdateVpa({
    customerId,
    vpa,
    accountType,
    type,
    markPrimary = true,
    isNovioCard = false,
  }: {
    customerId: number;
    vpa?: string | null;
    accountType?: string | null;
    type: CustomerUpiAccountTypeEnum | null;
    markPrimary?: boolean;
    isNovioCard?: boolean;
  }): Promise<CustomerUpiAccount | null> {
    const normalizedUpiVpa = vpa?.trim();
    const normalizedAccountType = accountType?.trim();

    if (!normalizedUpiVpa || !type || !normalizedAccountType) {
      return null;
    }

    const shouldMarkPrimary = markPrimary && type === CustomerUpiAccountTypeEnum.BANK_ACCOUNT;

    if (shouldMarkPrimary) {
      await this.unsetPrimary(customerId);
    }

    const existing = await CustomerUpiAccount.findOneBy({ vpa: normalizedUpiVpa });
    if (existing) {
      return CustomerUpiAccount.validateUpdate(existing.id, {
        customerId,
        accountType: normalizedAccountType,
        type,
        isNovioCard,
        ...(shouldMarkPrimary ? { isPrimary: true } : {}),
      });
    }

    return CustomerUpiAccount.validateCreate({
      customerId,
      vpa: normalizedUpiVpa,
      accountType: normalizedAccountType,
      type,
      isPrimary: shouldMarkPrimary,
      isNovioCard,
    });
  }

  public async hasBankAccountVpa(customerId: number, excludeVpa?: string | null): Promise<boolean> {
    const query = CustomerUpiAccount.query()
      .where(CustomerUpiAccount.columnName('customerId'), customerId)
      .where(CustomerUpiAccount.columnName('type'), CustomerUpiAccountTypeEnum.BANK_ACCOUNT);

    const vpa = excludeVpa?.trim();
    if (vpa) {
      query.whereNot(CustomerUpiAccount.columnName('vpa'), vpa);
    }

    const [{ count }] = await query.count('* as count').pojo<CountType>();
    return Number(count) > 0;
  }

  public async handlePartnerBankOnboarded(params: VpaSyncParams): Promise<CustomerUpiAccountSyncResult> {
    const vpaType = this.resolveVpaType(params.accountType);

    if (vpaType === CustomerUpiAccountTypeEnum.CREDIT) {
      await this.storeOrUpdateVpa({
        customerId: params.customerId,
        vpa: params.vpa,
        accountType: params.accountType,
        type: vpaType,
        markPrimary: false,
        isNovioCard: params.isNovioCard ?? false,
      });
      return { shouldUpdateCustomerOliveUpiVpa: false };
    }

    const hasExistingBankAccount = await this.hasBankAccountVpa(params.customerId, params.vpa);
    const markPrimary = !hasExistingBankAccount;

    await this.storeOrUpdateVpa({
      customerId: params.customerId,
      vpa: params.vpa,
      accountType: params.accountType,
      type: vpaType,
      markPrimary,
      isNovioCard: params.isNovioCard ?? false,
    });

    return { shouldUpdateCustomerOliveUpiVpa: markPrimary };
  }

  public async handleProfileVpaUpdate(params: VpaSyncParams): Promise<CustomerUpiAccountSyncResult> {
    const vpaType = this.resolveVpaType(params.accountType);

    if (vpaType === CustomerUpiAccountTypeEnum.CREDIT) {
      await this.storeOrUpdateVpa({
        customerId: params.customerId,
        vpa: params.vpa,
        accountType: params.accountType,
        type: vpaType,
        markPrimary: false,
        isNovioCard: params.isNovioCard ?? false,
      });
      return { shouldUpdateCustomerOliveUpiVpa: false };
    }

    await this.storeOrUpdateVpa({
      customerId: params.customerId,
      vpa: params.vpa,
      accountType: params.accountType,
      type: vpaType,
      markPrimary: true,
      isNovioCard: params.isNovioCard ?? false,
    });

    return { shouldUpdateCustomerOliveUpiVpa: true };
  }

  private async unsetPrimary(customerId: number): Promise<void> {
    await CustomerUpiAccount.query()
      .where(CustomerUpiAccount.columnName('customerId'), customerId)
      .where(CustomerUpiAccount.columnName('isPrimary'), true)
      .update({ [CustomerUpiAccount.columnName('isPrimary')]: false });
  }

  public async getVpaTypeForCustomer(
    customerId: number,
    vpa: string,
  ): Promise<{
    vpaType: CustomerUpiAccountTypeEnum | null;
    accountType: string | null;
    isNovioCardLinked: boolean;
  }> {
    const webhookLog = await this.getWebhookLogForCustomerVpa(customerId, vpa);
    if (!webhookLog) {
      return {
        vpaType: null,
        accountType: null,
        isNovioCardLinked: false,
      };
    }

    const parsedVpa = this.parseWebhookVpaData(webhookLog.url, webhookLog.response);

    return {
      vpaType: this.resolveVpaType(parsedVpa.accountType),
      accountType: parsedVpa.accountType,
      isNovioCardLinked:
        (await UpiTransactionService.getCoBrandCard(
          customerId,
          parsedVpa.accountNumber as string,
          parsedVpa.accountType as string,
        )) !== null,
    };
  }

  public async getLatestBankAccountVpaFromWebhookLogs(
    customerId: number,
  ): Promise<{ vpa: string; accountType: string; isNovioCardLinked: boolean } | null> {
    const webhookLog = await this.getLatestBankAccountWebhookLog(customerId);
    if (!webhookLog) {
      return null;
    }

    return this.buildBankAccountVpaFromWebhookLog(customerId, webhookLog);
  }

  public applyPartnerAndProfileVpaWebhookLogFilters(query: OliveUpiWebhookLogQueryContract): void {
    const responseColumn = OliveUpiWebhookLog.columnName('response');
    const urlColumn = OliveUpiWebhookLog.columnName('url');

    query
      .where(OliveUpiWebhookLog.columnName('processed'), true)
      .whereNotNull(responseColumn)
      .whereRaw(`? = ANY(string_to_array(${urlColumn}, '/')) OR ? = ANY(string_to_array(${urlColumn}, '/'))`, [
        OliveUpiUrlTypeEnum.PARTNER_BANK_ONBOARDED,
        OliveUpiUrlTypeEnum.PROFILE_VPA,
      ]);
  }

  public async syncCustomerVpasFromWebhookLogs(
    customerId: number,
    webhookLogs: OliveUpiWebhookLog[],
    profileVpa?: string | null,
  ): Promise<void> {
    if (!webhookLogs.length) {
      return;
    }

    const customerUpiAccountsByVpa = new Map<
      string,
      {
        customerId: number;
        vpa: string;
        accountType: string;
        type: CustomerUpiAccountTypeEnum;
        isPrimary: boolean;
        isNovioCard: boolean;
        isProfileVpaLog: boolean;
      }
    >();

    for (const webhookLog of webhookLogs) {
      const parsedVpa = this.parseWebhookVpaData(webhookLog.url, webhookLog.response);
      const vpaType = this.resolveVpaType(parsedVpa.accountType);

      if (!parsedVpa.vpa || !parsedVpa.accountType || !vpaType) {
        continue;
      }

      const vpa = parsedVpa.vpa.trim();
      const isProfileVpaLog = this.hasUrlSegment(this.getUrlSegments(webhookLog.url), OliveUpiUrlTypeEnum.PROFILE_VPA);
      const existingAccount = customerUpiAccountsByVpa.get(vpa);

      if (existingAccount?.isProfileVpaLog) {
        continue;
      }

      if (existingAccount && !isProfileVpaLog) {
        continue;
      }

      customerUpiAccountsByVpa.set(vpa, {
        customerId,
        vpa,
        accountType: parsedVpa.accountType,
        type: vpaType,
        isPrimary: false,
        isNovioCard: false,
        isProfileVpaLog,
      });
    }

    const customerUpiAccounts = Array.from(customerUpiAccountsByVpa.values()).map(
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      ({ isProfileVpaLog: _isProfileVpaLog, ...account }) => account,
    );

    if (customerUpiAccounts.length) {
      await CustomerUpiAccount.updateOrCreateMany('vpa', customerUpiAccounts);
    }

    const primaryVpa = await this.resolvePrimaryVpaFromWebhookLogs(customerId, webhookLogs);
    if (!primaryVpa) {
      await this.clearCreditProfileVpaWhenNoBankAccount(customerId, webhookLogs, profileVpa);
      return;
    }

    await Customer.query()
      .where(Customer.columnName('id'), customerId)
      .update({
        [Customer.columnName('oliveUpiVpa')]: primaryVpa.vpa,
      });

    await this.storeOrUpdateVpa({
      customerId,
      vpa: primaryVpa.vpa,
      accountType: primaryVpa.accountType,
      type: CustomerUpiAccountTypeEnum.BANK_ACCOUNT,
      markPrimary: true,
      isNovioCard: primaryVpa.isNovioCardLinked,
    });
  }

  private async clearCreditProfileVpaWhenNoBankAccount(
    customerId: number,
    webhookLogs: OliveUpiWebhookLog[],
    profileVpa?: string | null,
  ): Promise<void> {
    const currentProfileVpa = profileVpa?.trim();
    if (!currentProfileVpa) {
      return;
    }

    const vpaTypeFromLogs = this.getVpaTypeFromWebhookLogs(webhookLogs, currentProfileVpa);
    const vpaType = vpaTypeFromLogs ?? (await this.getVpaTypeForCustomer(customerId, currentProfileVpa)).vpaType;

    if (vpaType !== CustomerUpiAccountTypeEnum.CREDIT) {
      return;
    }

    await Customer.query()
      .where(Customer.columnName('id'), customerId)
      .update({
        [Customer.columnName('oliveUpiVpa')]: null,
      });
  }

  private getVpaTypeFromWebhookLogs(webhookLogs: OliveUpiWebhookLog[], vpa: string): CustomerUpiAccountTypeEnum | null {
    const normalizedVpa = vpa.trim();

    for (const webhookLog of webhookLogs) {
      const parsedVpa = this.parseWebhookVpaData(webhookLog.url, webhookLog.response);
      if (parsedVpa.vpa?.trim() === normalizedVpa) {
        return this.resolveVpaType(parsedVpa.accountType);
      }
    }

    return null;
  }

  private async resolvePrimaryVpaFromWebhookLogs(
    customerId: number,
    webhookLogs: OliveUpiWebhookLog[],
  ): Promise<{ vpa: string; accountType: string; isNovioCardLinked: boolean } | null> {
    const hasProfileVpaWebhook = this.hasProfileVpaWebhookLog(webhookLogs);
    const hasPartnerOnboardWebhook = this.hasPartnerOnboardWebhookLog(webhookLogs);

    if (hasProfileVpaWebhook) {
      const latestProfileVpaLog = this.getLatestBankAccountProfileVpaWebhookLogFromLogs(webhookLogs);
      return latestProfileVpaLog ? this.buildBankAccountVpaFromWebhookLog(customerId, latestProfileVpaLog) : null;
    }

    if (hasPartnerOnboardWebhook) {
      const firstPartnerOnboardLog = this.getFirstPartnerOnboardWebhookLogFromLogs(webhookLogs);
      return firstPartnerOnboardLog ? this.buildBankAccountVpaFromWebhookLog(customerId, firstPartnerOnboardLog) : null;
    }

    return null;
  }

  private hasProfileVpaWebhookLog(webhookLogs: OliveUpiWebhookLog[]): boolean {
    return webhookLogs.some((webhookLog) =>
      this.hasUrlSegment(this.getUrlSegments(webhookLog.url), OliveUpiUrlTypeEnum.PROFILE_VPA),
    );
  }

  private hasPartnerOnboardWebhookLog(webhookLogs: OliveUpiWebhookLog[]): boolean {
    return webhookLogs.some((webhookLog) =>
      this.hasUrlSegment(this.getUrlSegments(webhookLog.url), OliveUpiUrlTypeEnum.PARTNER_BANK_ONBOARDED),
    );
  }

  private getFirstPartnerOnboardWebhookLogFromLogs(webhookLogs: OliveUpiWebhookLog[]): OliveUpiWebhookLog | null {
    const partnerOnboardLogs = webhookLogs.filter((webhookLog) =>
      this.hasUrlSegment(this.getUrlSegments(webhookLog.url), OliveUpiUrlTypeEnum.PARTNER_BANK_ONBOARDED),
    );

    if (!partnerOnboardLogs.length) {
      return null;
    }

    return partnerOnboardLogs.reduce((earliest, webhookLog) =>
      webhookLog.createdAt < earliest.createdAt ? webhookLog : earliest,
    );
  }

  private getLatestBankAccountProfileVpaWebhookLogFromLogs(
    webhookLogs: OliveUpiWebhookLog[],
  ): OliveUpiWebhookLog | null {
    const profileVpaLogs = webhookLogs.filter((webhookLog) => this.isBankAccountProfileVpaWebhookLog(webhookLog));

    if (!profileVpaLogs.length) {
      return null;
    }

    return profileVpaLogs.reduce((latest, webhookLog) =>
      webhookLog.createdAt > latest.createdAt ? webhookLog : latest,
    );
  }

  private isBankAccountProfileVpaWebhookLog(webhookLog: OliveUpiWebhookLog): boolean {
    if (!this.hasUrlSegment(this.getUrlSegments(webhookLog.url), OliveUpiUrlTypeEnum.PROFILE_VPA)) {
      return false;
    }

    const parsedVpa = this.parseWebhookVpaData(webhookLog.url, webhookLog.response);
    const accountType = parsedVpa.accountType?.toUpperCase();

    return !!parsedVpa.vpa && !!accountType && !this.creditAccountTypes.includes(accountType);
  }

  private async parseVpaFromWebhookLog(
    customerId: number,
    webhookLog: OliveUpiWebhookLog,
  ): Promise<{
    vpa: string | null;
    accountType: string | null;
    vpaType: CustomerUpiAccountTypeEnum | null;
    isNovioCardLinked: boolean;
  }> {
    const parsedVpa = this.parseWebhookVpaData(webhookLog.url, webhookLog.response);
    const vpaType = this.resolveVpaType(parsedVpa.accountType);

    return {
      vpa: parsedVpa.vpa,
      accountType: parsedVpa.accountType,
      vpaType,
      isNovioCardLinked:
        parsedVpa.accountNumber && parsedVpa.accountType
          ? (await UpiTransactionService.getCoBrandCard(customerId, parsedVpa.accountNumber, parsedVpa.accountType)) !==
            null
          : false,
    };
  }

  private async buildBankAccountVpaFromWebhookLog(
    customerId: number,
    webhookLog: OliveUpiWebhookLog,
  ): Promise<{ vpa: string; accountType: string; isNovioCardLinked: boolean } | null> {
    const parsedVpa = await this.parseVpaFromWebhookLog(customerId, webhookLog);
    if (!parsedVpa.vpa || !parsedVpa.accountType || parsedVpa.vpaType !== CustomerUpiAccountTypeEnum.BANK_ACCOUNT) {
      return null;
    }

    return {
      vpa: parsedVpa.vpa,
      accountType: parsedVpa.accountType,
      isNovioCardLinked: parsedVpa.isNovioCardLinked,
    };
  }

  private async getWebhookLogForCustomerVpa(customerId: number, vpa: string): Promise<OliveUpiWebhookLog | null> {
    const responseColumn = OliveUpiWebhookLog.columnName('response');
    const urlColumn = OliveUpiWebhookLog.columnName('url');
    const normalizedVpa = vpa.trim();

    return OliveUpiWebhookLog.query()
      .where(OliveUpiWebhookLog.columnName('customerId'), customerId)
      .where(OliveUpiWebhookLog.columnName('processed'), true)
      .whereNotNull(responseColumn)
      .whereRaw(
        `(? = ANY(string_to_array(${urlColumn}, '/')) AND ${responseColumn}->>'profileVpa' = ?
          OR ? = ANY(string_to_array(${urlColumn}, '/')) AND ${responseColumn}->>'vpa' = ?)`,
        [OliveUpiUrlTypeEnum.PROFILE_VPA, normalizedVpa, OliveUpiUrlTypeEnum.PARTNER_BANK_ONBOARDED, normalizedVpa],
      )
      .orderBy(OliveUpiWebhookLog.columnName('createdAt'), 'desc')
      .first();
  }

  private async getLatestBankAccountWebhookLog(customerId: number): Promise<OliveUpiWebhookLog | null> {
    const responseColumn = OliveUpiWebhookLog.columnName('response');
    const urlColumn = OliveUpiWebhookLog.columnName('url');
    const [sod, credit] = this.creditAccountTypes;

    return OliveUpiWebhookLog.query()
      .where(OliveUpiWebhookLog.columnName('customerId'), customerId)
      .where(OliveUpiWebhookLog.columnName('processed'), true)
      .whereNotNull(responseColumn)
      .whereRaw(
        `(? = ANY(string_to_array(${urlColumn}, '/')) AND UPPER(${responseColumn}->>'actype') NOT IN (?, ?) AND ${responseColumn}->>'profileVpa' IS NOT NULL
          OR ? = ANY(string_to_array(${urlColumn}, '/')) AND UPPER(${responseColumn}->>'acType') NOT IN (?, ?) AND ${responseColumn}->>'vpa' IS NOT NULL)`,
        [OliveUpiUrlTypeEnum.PROFILE_VPA, sod, credit, OliveUpiUrlTypeEnum.PARTNER_BANK_ONBOARDED, sod, credit],
      )
      .orderBy(OliveUpiWebhookLog.columnName('createdAt'), 'desc')
      .first();
  }

  private parseWebhookVpaData(
    url: string | null | undefined,
    response: OliveUpiWebhookPayloadType,
  ): {
    vpa: string | null;
    accountType: string | null;
    accountNumber: string | null;
  } {
    const urlSegments = this.getUrlSegments(url);

    if (this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.PROFILE_VPA)) {
      const profileResponse = response as OliveUpiProfileVpaWebhookPayloadType;
      return {
        vpa: profileResponse.profileVpa?.trim() ?? null,
        accountType: profileResponse.actype?.trim() ?? null,
        accountNumber: profileResponse.accountNumber?.trim() ?? null,
      };
    }

    if (this.hasUrlSegment(urlSegments, OliveUpiUrlTypeEnum.PARTNER_BANK_ONBOARDED)) {
      const onboardingResponse = response as OliveUpiCustomerOnboardingWebhookPayloadType;
      return {
        vpa: onboardingResponse.vpa?.trim() ?? null,
        accountType: onboardingResponse.acType?.trim() ?? null,
        accountNumber: onboardingResponse.accountnumber?.trim() ?? null,
      };
    }

    return { vpa: null, accountType: null, accountNumber: null };
  }

  private getUrlSegments(url?: string | null): UrlSegmentList {
    return url?.split('/') ?? [];
  }

  private hasUrlSegment(urlSegments: UrlSegmentList, segment: string): boolean {
    return urlSegments.includes(segment);
  }
}

export default new CustomerUpiAccountService();
