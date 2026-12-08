import { join } from 'path';
import { BaseCommand, args } from '@adonisjs/core/build/standalone';

import Application from '@ioc:Adonis/Core/Application';

export default class NewValidator extends BaseCommand {
  public static commandName = 'new:validator';

  public static description = 'Make new Create & Update Validators for a Model';

  /**
   * The name of the model file.
   */
  @args.string({ description: 'Name of the model class' })
  public model: string;

  /**
   * Execute command
   */
  public async run(): Promise<void> {
    const stub = join(Application.appRoot, 'templates', 'validator.txt');

    for (const action of ['Create', 'Update']) {
      this.generator
        .addFile(this.model + action, { pattern: 'pascalcase', form: 'singular', suffix: 'Validator' })
        .stub(stub)
        .destinationDir('app/Validators/Models')
        .appRoot(this.application.cliCwd || this.application.appRoot)
        .useMustache()
        .apply({
          model: this.model,
          action,
        });
    }
    await this.generator.run();
  }
}
