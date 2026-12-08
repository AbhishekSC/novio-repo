import fs from 'fs';
import { BaseCommand, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import path from 'path';
import csvParser from 'csv-parser';
import VoucherMaster from 'App/Models/VoucherMaster';
import _ from 'lodash';

const fileName = 'Voucher_Master.csv';

export default class GenerateVoucherMaster extends BaseCommand {
  public static commandName = 'voucher-master:generate';

  public static description = 'Generate Voucher Master data';

  constructor(app: ApplicationContract, kernel: Kernel) {
    super(app, kernel);
  }

  public async run(): Promise<void> {
    const hrStart = process.hrtime();

    await this.convertRule();

    const hrEnd = process.hrtime(hrStart);
    this.logger.info(`Execution time: ${hrEnd[0]}, ${hrEnd[1] / 1000000}`, 'STATS');
  }

  private async convertRule(): Promise<void> {
    const data = await this.convertFile();
    await fs.promises.writeFile(this.getFilePath('VoucherMaster.json'), JSON.stringify(data).replace(/},{/gi, '},\n{'));
    this.logger.success(`Converted VoucherMaster`);
  }

  private async convertFile(): Promise<VoucherMaster[]> {
    const filePath = this.getFilePath(path.join(fileName));

    const data = await this.ruleCsvToJson<VoucherMaster>(filePath);

    return data;
  }

  protected getFilePath(name: string): string {
    return path.join(this.basePath, name);
  }

  protected get basePath(): string {
    return path.join(this.application.appRoot, '/.data/customer-seed-data');
  }

  private async ruleCsvToJson<T>(filePath: string): Promise<T[]> {
    const result: T[] = [];
    return new Promise((resolve, reject) => {
      fs.createReadStream(filePath, 'utf-8')
        .pipe(csvParser({ mapHeaders: ({ header }) => header.trim() }))
        .on('data', (data) => {
          data = this.normalizeData(data);
          result.push(data);
        })
        .on('end', () => {
          resolve(result);
        })
        .on('error', (error) => {
          reject(error);
        });
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private normalizeData(data: Record<string, any>): Record<string, any> {
    const cleanData = _.omit(data, ['', 'Pricing']);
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
            let cleaned = line.replace(/^#point:\s*|^#Step\s+\d+\s*:\s*/i, '').trim();
            cleaned = this.normalizeUrlsInText(cleaned);
            return cleaned;
          })
          .filter((line: string) => line.length > 0);

        cleanData[key] = { points };
      } else if (['logo', 'redemptionLink', 'voucherBanner', 'voucherCardBanner'].includes(key) && cleanData[key]) {
        cleanData[key] = this.normalizeUrl(cleanData[key]);
      }
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const normalized: Record<string, any> = {
      id: cleanData.id,
      monthlyDenominationRedemptionLimit: cleanData?.monthlyDenominationRedemptionLimit ?? 10000,
      groupId: cleanData.groupId,
      header: cleanData.header,
      subHeader: cleanData.subHeader,
      brandName: cleanData.brandName,
      denomination: cleanData.denomination,
      isActive: cleanData.isActive,
      partner: cleanData.partner,
      productCode: cleanData.productCode,
      uatProductCode: cleanData.uatProductCode,
      title: cleanData.title,
      productDescription: cleanData.productDescription,
      coins: cleanData.coinsWorth,
      amount: cleanData.amount,
      savings: cleanData.savings,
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

    return normalized;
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
}
