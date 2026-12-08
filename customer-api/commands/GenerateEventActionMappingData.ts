import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import fs, { existsSync } from 'fs';
import path from 'path';
import Utils from 'App/Utils/Utils';
import { SecondaryActionType, HeaderType, BulletsType } from 'Contracts/enums/EventActionMappingEnum';
import { LenderEnum } from 'Contracts/enums/Lender';

type RawCsvRow = Record<string, string>;

type SbmEventActionMappingType = {
  eventName: string | null;
  eventCode: string | null;
  eventType: string | null;
  eventStatus: string | null;
  eventMessage: string | null;
  errorReason: string | null;
  step: number | null;
  header: HeaderType | null;
  subHeader: HeaderType | null;
  bullets: BulletsType | null;
  timer: string | null;
  primaryActionText: string | null;
  secondaryAction: SecondaryActionType | null;
  infoText: string | null;
};

export default class GenerateEventActionMappingData extends BaseCommand {
  public static commandName = 'generate:event-action-mapping-data';

  public static description = 'Convert SBM/DCB EventActionMapping CSV into JSON';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  @flags.string({ description: 'Lender type: sbm or dcb (default: sbm)' })
  public lender: LenderEnum;

  @flags.string({ description: 'Input CSV file name (default: based on lender)' })
  public input: string;

  @flags.string({ description: 'Output JSON file name (default: based on lender)' })
  public output: string;

  private get lenderType(): LenderEnum {
    const lender = this.lender || LenderEnum.CREDILIO_GILD;
    if (lender !== LenderEnum.CREDILIO_GILD && lender !== LenderEnum.DCB_NOVIO) {
      this.logger.error('Invalid lender type.');
      process.exit(1);
    }
    return lender as LenderEnum;
  }

  private get lenderConfig(): { inputFile: string; outputFile: string; screen: string } {
    const configs: Record<string, { inputFile: string; outputFile: string; screen: string }> = {
      [LenderEnum.CREDILIO_GILD]: {
        inputFile: 'SbmEventActionMapping.csv',
        outputFile: 'SbmEventActionMapping.json',
        screen: 'SBM_LOGIN_BOTTOM_SHEET',
      },
      [LenderEnum.DCB_NOVIO]: {
        inputFile: 'DcbEventActionMapping.csv',
        outputFile: 'DcbEventActionMapping.json',
        screen: 'DCB_LOGIN_BOTTOM_SHEET',
      },
    };
    return configs[this.lenderType];
  }

  public async run(): Promise<void> {
    const config = this.lenderConfig;
    const inputFileName = this.input || config.inputFile;
    const outputFileName = this.output || config.outputFile;

    const inputPath = this.getFilePath(inputFileName);
    const outputPath = this.getFilePath(outputFileName);

    if (!existsSync(inputPath)) {
      this.logger.error(`${inputFileName} file not found at ${inputPath}`);
      process.exit(1);
    }

    try {
      const rawRows = await Utils.csvToJson<RawCsvRow>(inputPath);
      const outputData: SbmEventActionMappingType[] = [];

      for (const row of rawRows) {
        const parsedRow = this.normalizeRow(row, config.screen);
        outputData.push(parsedRow);
      }

      await fs.promises.writeFile(outputPath, JSON.stringify(outputData, null, 2));
      this.logger.success(`${outputFileName} written with ${outputData.length} records`);
    } catch (error) {
      this.logger.error(error);
      process.exit(1);
    }
  }

  private normalizeRow(row: RawCsvRow, screen: string): SbmEventActionMappingType {
    const eventType = this.nullify(row?.event_type);
    const subHeaderText = this.nullify(row?.sub_header);
    const actionCtaText = this.nullify(row?.action_cta_text);
    const actionText = this.nullify(row?.action_text);
    const headerText = this.nullify(row?.header);
    const bullets = this.nullify(row?.bullets);

    return {
      eventName: this.nullify(row?.event_name),
      eventCode: this.nullify(row?.event_code),
      eventType: eventType,
      eventStatus: this.nullify(row?.event_status),
      eventMessage: this.nullify(row?.event_message),
      errorReason: this.nullify(row?.error_reason),
      step: this.toNumber(row?.step),
      timer: this.buildTimer(row?.timer),
      infoText: this.nullify(row?.info_text),
      header: this.buildHeader(headerText, eventType),
      subHeader: this.buildSubHeader(subHeaderText),
      bullets: this.buildBullets(bullets),
      primaryActionText: this.nullify(row?.primary_cta_text),
      secondaryAction:
        this.lender === LenderEnum.CREDILIO_GILD ? this.buildSecondaryAction(actionCtaText, actionText, screen) : null,
    };
  }

  private buildHeader(headerText: string | null, eventType: string | null): HeaderType | null {
    if (!headerText) {
      return null;
    }

    const color = eventType === 'success' ? '#CF9617' : '#EE4D37';

    return {
      text: headerText,
      color: color,
    };
  }

  private buildSubHeader(subHeaderText: string | null): HeaderType | null {
    if (!subHeaderText) {
      return null;
    }

    return {
      text: subHeaderText,
      color: '#F6A69B',
    };
  }

  private buildBullets(bullets: string | null): BulletsType | null {
    if (!bullets) {
      return null;
    }

    const bulletList = bullets
      .split('\n')
      .map((bullet) => bullet.trim())
      .filter((bullet) => bullet.length > 0);

    if (bulletList.length === 0) {
      return null;
    }

    return {
      list: bulletList,
    };
  }

  private buildSecondaryAction(
    actionCtaText: string | null,
    actionText: string | null,
    screen: string,
  ): SecondaryActionType | null {
    if (!actionCtaText) {
      return null;
    }

    return {
      heading: actionText || '',
      title: actionCtaText,
      screen: screen,
      target: 'INAPP',
    };
  }

  private nullify(value?: string | null): string | null {
    if (!value || value.trim().toUpperCase() === 'NULL' || value.trim() === '') {
      return null;
    }
    return value.trim();
  }

  private toNumber(value?: string | null): number | null {
    if (!value || value.trim().toUpperCase() === 'NULL' || value.trim() === '') {
      return null;
    }
    const num = parseInt(value.trim(), 10);
    return isNaN(num) ? null : num;
  }

  private buildTimer(value?: string | null): string | null {
    if (!value || value.trim().toUpperCase() === 'NULL' || value.trim() === '') {
      return null;
    }
    const TIMER_UNIT_SUFFIX = 'min';

    return `${value.trim()} ${TIMER_UNIT_SUFFIX}`;
  }

  private getFilePath(name: string): string {
    return path.join(this.basePath, name);
  }

  private get basePath(): string {
    return path.join(this.application.appRoot, '/.data/customer-seed-data');
  }
}
