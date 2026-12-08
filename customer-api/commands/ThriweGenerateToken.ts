import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';

import ThriweApiService from 'App/Libraries/Thriwe';

export default class ThriweGenerateTokenCommand extends BaseCommand {
  public static commandName = 'thriwe:generate_token';

  public static description = 'Generate Thriwe value pack token';

  public static settings = {
    loadApp: true,
    stayAlive: false,
  };

  @flags.string({ description: 'CustomerId for Value Pack' })
  public customer: string;

  @flags.array({ description: 'Array of Value Packs' })
  public packs: string[];

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    if (!this.customer) {
      this.logger.error('Please provide --customer');
      return;
    }

    if (!this.packs || !this.packs.length) {
      this.logger.error('Please provide at least one pack ID using --packs');
      return;
    }

    if (!Array.isArray(this.packs)) {
      this.logger.error('--packs must be an array');
      return;
    }

    this.logger.info('PROCESS STARTED!!!');

    for (const pack of this.packs) {
      try {
        const token = await ThriweApiService.generateJWTToken(this.customer, [pack]);
        const thriweDashboardUrl = `${ThriweApiService.dashboardBaseUrl}${token}`;
        const response = { valuePackId: pack, thriweDashboardUrl: thriweDashboardUrl };
        this.logger.info(JSON.stringify(response));
      } catch (error) {
        this.logger.error(`Failed to generate token for pack: ${pack}. Error: ${error.message}`);
      }
    }

    this.logger.info('PROCESS COMPLETED!!!');
  }
}
