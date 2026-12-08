import { BaseCommand, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import Env from '@ioc:Adonis/Core/Env';

export default class EnvValidate extends BaseCommand {
  public static commandName = 'env:validate';

  public static description = 'Validate .env file';

  public static settings = {
    loadApp: true,
  };

  constructor(app: ApplicationContract, kernel: Kernel) {
    super(app, kernel);
  }

  public async run(): Promise<void> {
    this.validateLenderJourneyFlowPercentage();

    this.logger.success('Env file validated successfully.');
    process.exit(0);
  }

  private validateLenderJourneyFlowPercentage(): void {
    const sbmPercent = Number(Env.get('SBM_CARD_REDIRECTION_PERCENT', 0));
    const dcbPercent = Number(Env.get('DCB_CARD_REDIRECTION_PERCENT', 0));
    const iobPercent = Number(Env.get('IOB_CARD_REDIRECTION_PERCENT', 0));
    const lenderJourneyFlowPercentage = sbmPercent + dcbPercent + iobPercent;

    if (lenderJourneyFlowPercentage !== 100) {
      this.logger.error(
        `Lender journey flow validation failed: SBM_CARD_REDIRECTION_PERCENT (${sbmPercent}) + DCB_CARD_REDIRECTION_PERCENT (${dcbPercent}) + IOB_CARD_REDIRECTION_PERCENT (${iobPercent}) = ${lenderJourneyFlowPercentage}, expected 100.`,
      );
      process.exit(1);
    }
  }
}
