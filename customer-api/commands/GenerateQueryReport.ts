import { BaseCommand, flags, Kernel } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import QueryReportService from 'App/Services/QueryReportService';

export default class GenerateQueryReport extends BaseCommand {
  public static commandName = 'generate:query-report';

  public static description = 'Generate query based reports.';

  public static settings = {
    loadApp: true,
  };

  @flags.string({ description: 'Report Id' })
  public id: string;

  constructor(application: ApplicationContract, kernel: Kernel) {
    super(application, kernel);
  }

  public async run(): Promise<void> {
    try {
      if (this.id) {
        await QueryReportService.runById(this.id);
      } else {
        await QueryReportService.run();
      }
    } catch (error) {
      console.log(error);
    }
  }
}
