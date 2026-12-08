import { BaseCommand } from '@adonisjs/core/build/standalone';
import fs, { existsSync } from 'fs';
import path from 'path';
import Utils from 'App/Utils/Utils';
import { UserCategoryEnum } from 'Contracts/enums/ScreenView';
import { CobrandDeeplinkStatus, CustomerNovioCardStatus } from 'Contracts/enums/CustomerJourneyExperience';

type RawCsvRow = Record<string, string>;

type CustomerJourneyExperienceType = {
  cobrandDeeplinkStatus: CobrandDeeplinkStatus | null;
  isEligibleForYesNovio: boolean;
  isEligibleForSbmNovio: boolean;
  yesNovioStatus: CustomerNovioCardStatus;
  sbmNovioStatus: CustomerNovioCardStatus;
  homeExperience: UserCategoryEnum;
  novioCardExperience: UserCategoryEnum;
};

export default class GenerateCustomerJourneyData extends BaseCommand {
  public static commandName = 'customer-journey:generate';

  public static description = 'Convert CustomerJourneyExperience CSV into JSON';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  public async run(): Promise<void> {
    const inputPath = this.getFilePath('CustomerJourneyExperience.csv');
    const outputPath = this.getFilePath('CustomerJourneyExperience.json');

    if (!existsSync(inputPath)) {
      this.logger.error('❌ CustomerJourneyExperience CSV file not found');
      process.exit(1);
    }

    try {
      const rawRows = await Utils.csvToJson<RawCsvRow>(inputPath);
      const outputData: CustomerJourneyExperienceType[] = [];

      for (const row of rawRows) {
        const parsedRow = this.normalizeRow(row);
        outputData.push(parsedRow as CustomerJourneyExperienceType);
      }

      await fs.promises.writeFile(outputPath, JSON.stringify(outputData, null, 2));
      this.logger.success(`✅ CustomerJourneyExperience JSON written`);
    } catch (error) {
      this.logger.error(error);
      process.exit(1);
    }
  }

  private normalizeRow(row: RawCsvRow): Record<string, unknown> {
    return {
      cobrandDeeplinkStatus: this.nullify(row?.cobrand_deeplink_status.trim()),
      isEligibleForYesNovio: Utils.toBoolean(row.is_eligible_for_yes_novio.trim()),
      isEligibleForSbmNovio: Utils.toBoolean(row.is_eligible_for_sbm_novio.trim()),
      yesNovioStatus: row.yes_novio_status.trim(),
      sbmNovioStatus: row.sbm_novio_status.trim(),
      homeExperience: row.home_experience.trim(),
      novioCardExperience: row.novio_card_experience.trim(),
    };
  }

  private nullify(value?: string | null): string | null {
    if (!value || value.trim().toUpperCase() === 'NULL') {
      return null;
    }
    return value.trim();
  }

  private getFilePath(name: string): string {
    return path.join(this.basePath, name);
  }

  private get basePath(): string {
    return path.join(this.application.appRoot, '/.data/customer-seed-data');
  }
}
