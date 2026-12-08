import { BaseCommand, Kernel, flags } from '@adonisjs/core/build/standalone';
import { ApplicationContract } from '@ioc:Adonis/Core/Application';
import { AppType } from 'App/Models/AppVersion';
import AppVersion from 'App/Models/AppVersion';
import AppVersionService from 'App/Services/AppVersionService';
import { AppPlatform } from 'Contracts/enums/Core';
import semver from 'semver';

export default class AppRelease extends BaseCommand {
  public static commandName = 'app:release';

  public static description = 'Add app release version details in AppVersion';

  @flags.string({ description: 'Type of the app being released' })
  public type: AppType;

  @flags.string({ description: 'Platform for which the app being released' })
  public platform: AppPlatform;

  @flags.string({ description: 'Version of the app being released' })
  public appVersion: string;

  @flags.boolean({ description: 'Whether the app release is a mandatory update' })
  public mandatory: boolean;

  public static settings = {
    loadApp: true,
  };

  constructor(app: ApplicationContract, kernel: Kernel) {
    super(app, kernel);
  }

  public async run(): Promise<void> {
    if (!this.type) {
      this.logger.error(`Please provide --type [${Object.values(AppType).join(', ')}]`);
      return;
    }
    if (!Object.values(AppType).includes(this.type)) {
      this.logger.error(`Invalid type provided. Valid values are [${Object.values(AppType).join(', ')}]`);
      return;
    }
    if (!this.platform) {
      this.logger.error(`Please provide --platform [${Object.values(AppPlatform).join(', ')}]`);
      return;
    }
    if (!Object.values(AppPlatform).includes(this.platform)) {
      this.logger.error(`Invalid platform provided. Valid values are [${Object.values(AppPlatform).join(', ')}]`);
      return;
    }
    if (!this.appVersion) {
      this.logger.error(`Please provide --app-version`);
      return;
    }
    if (semver.valid(this.appVersion) === null) {
      this.logger.error(`Please provide valid app version in semver format`);
      return;
    }
    if (this.mandatory === undefined) {
      this.logger.error(`Please provide --mandatory`);
      return;
    }

    const appVersion = await AppVersion.findOneBy({
      type: this.type,
      platform: this.platform,
      version: this.appVersion,
    });
    if (appVersion) {
      this.logger.error(`App version already exists for ${this.type} ${this.platform} ${this.appVersion}`);
      return;
    }

    await AppVersionService.validateCreate({
      type: this.type,
      platform: this.platform,
      version: this.appVersion,
      mandatory: this.mandatory,
    });
    this.logger.success('App version added successfully');
  }
}
