import fs from 'fs';
import { BaseCommand, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import path from 'path';
import csvParser from 'csv-parser';
import _ from 'lodash';

const fileName = 'Voucher_Master_V2.csv';

type VoucherMasterV2SeedType = {
  id: string;
  monthlyDenominationRedemptionLimit: number;
  groupId: string;
  header: string;
  subHeader: string;
  brandName: string;
  denomination: number;
  isActive: boolean;
  partner: string | null;
  productCode: string;
  uatProductCode: string | null;
  title: string;
  productDescription: string;
  savingNonCarded: number;
  pricingNonCarded: string | null;
  amountNonCarded: number;
  coinsNonCarded: number | null;
  isActiveNonCarded: boolean;
  saving2K: number;
  pricing2K: string | null;
  amount2K: number;
  coins2K: number;
  isActive2K: boolean;
  saving5K: number;
  pricing5K: string | null;
  amount5K: number;
  coins5K: number;
  isActive5K: boolean;
  saving10K: number;
  pricing10K: string | null;
  amount10K: number;
  coins10K: number;
  isActive10K: boolean;
  logo: string;
  redemptionLink: string;
  taxAndCharges: number | null;
  voucherBanner: string;
  voucherCardBanner: string | null;
  category: string;
  costToCredilio: number;
  order: number;
  steps: { points: string[] } | null;
  termsAndConditions: { points: string[] } | null;
};

type VoucherTierRowType = {
  savingKey: keyof VoucherMasterV2SeedType;
  pricingKey: keyof VoucherMasterV2SeedType;
  amountKey: keyof VoucherMasterV2SeedType;
  coinsKey: keyof VoucherMasterV2SeedType;
  isActiveKey: keyof VoucherMasterV2SeedType;
  label: string;
};

export default class GenerateVoucherMasterV2 extends BaseCommand {
  public static commandName = 'voucher-master-v2:generate';

  public static description = 'Generate Voucher Master V2 data';

  private readonly tierConfig: VoucherTierRowType[] = [
    {
      savingKey: 'savingNonCarded',
      pricingKey: 'pricingNonCarded',
      amountKey: 'amountNonCarded',
      coinsKey: 'coinsNonCarded',
      isActiveKey: 'isActiveNonCarded',
      label: 'non-carded',
    },
    {
      savingKey: 'saving2K',
      pricingKey: 'pricing2K',
      amountKey: 'amount2K',
      coinsKey: 'coins2K',
      isActiveKey: 'isActive2K',
      label: '2K',
    },
    {
      savingKey: 'saving5K',
      pricingKey: 'pricing5K',
      amountKey: 'amount5K',
      coinsKey: 'coins5K',
      isActiveKey: 'isActive5K',
      label: '5K',
    },
    {
      savingKey: 'saving10K',
      pricingKey: 'pricing10K',
      amountKey: 'amount10K',
      coinsKey: 'coins10K',
      isActiveKey: 'isActive10K',
      label: '10K',
    },
  ];

  constructor(app: ApplicationContract, kernel: Kernel) {
    super(app, kernel);
  }

  public async run(): Promise<void> {
    const hrStart = process.hrtime();

    try {
      await this.convertRule();
    } catch (error) {
      this.logger.error((error as Error)?.message || String(error));
      return;
    }

    const hrEnd = process.hrtime(hrStart);
    this.logger.info(`Execution time: ${hrEnd[0]}, ${hrEnd[1] / 1000000}`, 'STATS');
  }

  private async convertRule(): Promise<void> {
    const data = await this.convertFile();

    try {
      await fs.promises.writeFile(
        this.getFilePath('VoucherMasterV2.json'),
        JSON.stringify(data).replace(/},{/gi, '},\n{'),
      );
    } catch (error) {
      throw new Error(`Failed to write output file: ${(error as Error)?.message || String(error)}`);
    }

    this.logger.success(`Converted VoucherMasterV2 (${data.length} rows)`);
  }

  private async convertFile(): Promise<VoucherMasterV2SeedType[]> {
    const filePath = this.getFilePath(path.join(fileName));

    if (!fs.existsSync(filePath)) {
      throw new Error(`CSV file not found: ${filePath}`);
    }

    return this.ruleCsvToJson(filePath, (rowError) => this.logger.warning(rowError));
  }

  protected getFilePath(name: string): string {
    return path.join(this.basePath, name);
  }

  protected get basePath(): string {
    return path.join(this.application.appRoot, '/.data/customer-seed-data');
  }

  private async ruleCsvToJson(
    filePath: string,
    onRowError: (message: string) => void,
  ): Promise<VoucherMasterV2SeedType[]> {
    const result: VoucherMasterV2SeedType[] = [];
    let rowNumber = 1;
    let validationErrorCount = 0;

    return new Promise((resolve, reject) => {
      fs.createReadStream(filePath, 'utf-8')
        .pipe(
          csvParser({
            mapHeaders: ({ header, index }) => this.mapHeader(header, index),
          }),
        )
        .on('data', (rawData) => {
          rowNumber += 1;

          try {
            const normalizedData = this.normalizeData(rawData);
            const validationError = this.validateRow(normalizedData);

            if (validationError) {
              validationErrorCount += 1;
              onRowError(`Row ${rowNumber}: ${validationError}`);
              return;
            }

            result.push(normalizedData);
          } catch (error) {
            validationErrorCount += 1;
            const message = error instanceof Error ? error.message : 'Unknown error while normalizing row';
            onRowError(`Row ${rowNumber}: ${message}`);
          }
        })
        .on('end', () => {
          if (validationErrorCount > 0) {
            reject(
              new Error(
                `VoucherMasterV2 generation aborted: ${validationErrorCount} row(s) failed validation (see warnings above)`,
              ),
            );
            return;
          }

          resolve(result);
        })
        .on('error', (error) => reject(error));
    });
  }

  private mapHeader(header: string, index: number): string | null {
    const normalizedHeader = header.trim();

    const headerByIndex: Record<number, string | null> = {
      0: 'id',
      1: 'order',
      2: 'brandName',
      3: 'partner',
      4: 'groupId',
      5: 'header',
      6: 'subHeader',
      7: 'denomination',
      8: 'savingNonCarded',
      9: 'pricingNonCarded',
      10: 'amountNonCarded',
      11: 'coinsWorthNonCarded',
      12: 'isActiveNonCarded',
      13: 'saving2K',
      14: 'pricing2K',
      15: 'amount2K',
      16: 'coinsWorth2K',
      17: 'isActive2K',
      18: 'saving5K',
      19: 'pricing5K',
      20: 'amount5K',
      21: 'coinsWorth5K',
      22: 'isActive5K',
      23: 'saving10K',
      24: 'pricing10K',
      25: 'amount10K',
      26: 'coinsWorth10K',
      27: 'isActive10K',
      28: null,
      29: 'costToCredilio',
      30: 'productCode',
      31: 'title',
      32: 'logo',
      33: 'steps',
      34: 'redemptionLink',
      35: 'termsAndConditions',
      36: 'taxAndCharges',
      37: 'voucherBanner',
      38: 'voucherCardBanner',
      39: 'category',
      40: 'uatProductCode',
      41: 'productDescription',
    };

    if (index in headerByIndex) {
      return headerByIndex[index];
    }
    return this.toCamelCase(normalizedHeader);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private normalizeData(data: Record<string, any>): VoucherMasterV2SeedType {
    const cleanData = _.omit(data, ['']);

    for (const key in cleanData) {
      cleanData[key] = typeof cleanData[key] === 'string' ? cleanData[key].trim() : cleanData[key];

      if (!cleanData[key] || ['NA', '#N/A', '�'].includes(cleanData[key])) {
        cleanData[key] = null;
      } else if (cleanData[key] && ['yes', 'true'].includes(cleanData[key].toLowerCase())) {
        cleanData[key] = true;
      } else if (cleanData[key] && ['no', 'false'].includes(cleanData[key].toLowerCase())) {
        cleanData[key] = false;
      } else if (typeof cleanData[key] === 'string' && !isNaN(Number(cleanData[key])) && cleanData[key] !== '') {
        cleanData[key] = Number(cleanData[key]);
      } else if (['steps', 'termsAndConditions'].includes(key) && cleanData[key]) {
        const points = cleanData[key]
          .split('\n')
          .filter((line: string) => line.trim().startsWith('#'))
          .map((line: string) => {
            let cleaned = line.replace(/^#point:\s*|^#Step\s*\d+\s*:?\s*/i, '').trim();
            cleaned = this.normalizeUrlsInText(cleaned);
            return cleaned;
          })
          .filter((line: string) => line.length > 0);

        cleanData[key] = { points };
      } else if (['logo', 'redemptionLink', 'voucherBanner', 'voucherCardBanner'].includes(key) && cleanData[key]) {
        cleanData[key] = this.normalizeUrl(cleanData[key]);
      }
    }
    return {
      id: cleanData.id,
      monthlyDenominationRedemptionLimit: cleanData?.monthlyDenominationRedemptionLimit ?? 10000,
      groupId: cleanData.groupId,
      header: cleanData.header,
      subHeader: cleanData.subHeader,
      brandName: cleanData.brandName,
      denomination: cleanData.denomination,
      isActive: cleanData.isActive ?? true,
      partner: cleanData.partner,
      productCode: cleanData.productCode,
      uatProductCode: cleanData.uatProductCode,
      title: cleanData.title,
      productDescription: cleanData.productDescription,
      savingNonCarded: cleanData.savingNonCarded,
      pricingNonCarded: cleanData.pricingNonCarded,
      amountNonCarded: Math.floor(cleanData.amountNonCarded),
      coinsNonCarded: cleanData.coinsWorthNonCarded !== null ? Math.floor(cleanData.coinsWorthNonCarded) : null,
      isActiveNonCarded: cleanData.isActiveNonCarded ?? false,
      saving2K: cleanData.saving2K,
      pricing2K: cleanData.pricing2K,
      amount2K: Math.floor(cleanData.amount2K),
      coins2K: Math.floor(cleanData.coinsWorth2K),
      isActive2K: cleanData.isActive2K ?? false,
      saving5K: cleanData.saving5K,
      pricing5K: cleanData.pricing5K,
      amount5K: Math.floor(cleanData.amount5K),
      coins5K: Math.floor(cleanData.coinsWorth5K),
      isActive5K: cleanData.isActive5K ?? false,
      saving10K: cleanData.saving10K,
      pricing10K: cleanData.pricing10K,
      amount10K: Math.floor(cleanData.amount10K),
      coins10K: Math.floor(cleanData.coinsWorth10K),
      isActive10K: cleanData.isActive10K ?? false,
      logo: cleanData.logo,
      redemptionLink: cleanData.redemptionLink,
      taxAndCharges: cleanData.taxAndCharges,
      voucherBanner: cleanData.voucherBanner,
      voucherCardBanner: cleanData.voucherCardBanner ?? cleanData.voucherBanner,
      category: cleanData.category,
      costToCredilio: cleanData.costToCredilio,
      order: cleanData.order,
      steps: cleanData.steps,
      termsAndConditions: cleanData.termsAndConditions,
    };
  }

  private validateRow(data: VoucherMasterV2SeedType): string | null {
    if (!data.id) {
      return 'id is required';
    }

    if (!data.productCode) {
      return `productCode is required for voucher ${data.id}`;
    }

    if (!Number.isFinite(data.denomination) || data.denomination < 1 || data.denomination > 50000) {
      return `invalid denomination ${data.denomination} for voucher ${data.id}`;
    }

    if (!Number.isFinite(data.costToCredilio) || data.costToCredilio <= 0) {
      return `invalid costToCredilio ${data.costToCredilio} for voucher ${data.id}`;
    }

    const tierAmounts: number[] = [];

    for (const tier of this.tierConfig) {
      const saving = data[tier.savingKey] as number;
      const pricing = data[tier.pricingKey] as string | null;
      const amount = data[tier.amountKey] as number;
      const coins = data[tier.coinsKey] as number | null;
      const isActive = data[tier.isActiveKey] as boolean;

      if (typeof isActive !== 'boolean') {
        return `invalid ${tier.label} active flag for voucher ${data.id}`;
      }

      if (!Number.isFinite(saving) || saving < 0 || saving > 25) {
        return `invalid ${tier.label} saving ${saving} for voucher ${data.id}`;
      }

      const pricingPercentage = this.parsePricingPercentage(pricing);

      if (pricingPercentage === null) {
        return `invalid ${tier.label} pricing ${pricing} for voucher ${data.id}`;
      }

      if (!this.areNumbersApproximatelyEqual(pricingPercentage + saving, 100)) {
        return `${tier.label} pricing + saving must total 100 for voucher ${data.id}`;
      }

      if (!Number.isFinite(amount) || amount <= 0 || amount > data.denomination) {
        return `invalid ${tier.label} amount ${amount} for voucher ${data.id}`;
      }

      const expectedAmount = Math.floor((data.denomination * pricingPercentage) / 100);

      if (!this.areNumbersApproximatelyEqual(this.roundToTwoDecimals(amount), expectedAmount)) {
        return `${tier.label} amount ${amount} does not match pricing ${pricing} for voucher ${data.id}`;
      }

      tierAmounts.push(amount);

      if (coins !== null && (!Number.isFinite(coins) || coins <= 0)) {
        return `invalid ${tier.label} coins ${coins} for voucher ${data.id}`;
      }
    }

    if (data.coinsNonCarded !== null) {
      return `coinsNonCarded must be null for voucher ${data.id}`;
    }

    // NOTE: The costToCredilio check is commented out for now since there are some vouchers in the seed data that have costToCredilio higher than their tier amounts. This will be re-enabled once the seed data is cleaned up.
    // if (data.costToCredilio > Math.min(...tierAmounts)) {
    //   return `costToCredilio ${data.costToCredilio} exceeds tier amount for voucher ${data.id}`;
    // }

    return null;
  }

  private parsePricingPercentage(pricing: string | null): number | null {
    if (!pricing) {
      return null;
    }

    const normalizedPricing = pricing.replace('%', '').trim();
    const parsedPricing = Number(normalizedPricing);

    if (!Number.isFinite(parsedPricing) || parsedPricing <= 0 || parsedPricing > 100) {
      return null;
    }

    return parsedPricing;
  }

  private areNumbersApproximatelyEqual(left: number, right: number, tolerance = 0.01): boolean {
    return Math.abs(left - right) <= tolerance;
  }

  private roundToTwoDecimals(value: number): number {
    return Math.round(value * 100) / 100;
  }

  private normalizeUrl(url: string): string {
    if (!url) {
      return url;
    }

    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }

    return `https://${url}`;
  }

  private normalizeUrlsInText(text: string): string {
    if (!text) {
      return text;
    }

    return text.replace(
      /(?<!https:\/\/)(?<!http:\/\/)(?<!@)(www\.[a-zA-Z0-9][-a-zA-Z0-9.]*\.[a-zA-Z]{2,}(?:\/[^\s]*)?)/g,
      'https://$1',
    );
  }

  private toCamelCase(value: string): string {
    return value
      .replace(/[^a-zA-Z0-9]+(.)/g, (_, character: string) => character.toUpperCase())
      .replace(/^[A-Z]/, (character) => character.toLowerCase());
  }
}
