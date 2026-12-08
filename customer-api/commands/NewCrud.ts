import { BaseCommand, args } from '@adonisjs/core/build/standalone';
import execa from 'execa';

export default class NewCrud extends BaseCommand {
  public static commandName = 'new:crud';

  public static description = 'Make a new Crud setup for a model name';

  /**
   * The name of the model file.
   */
  @args.string({ description: 'Name of the model class' })
  public model: string;

  /**
   * Execute command
   */
  public async run(): Promise<void> {
    await execa.node('ace', ['new:model', this.model], { stdio: 'inherit' });
    await execa.node('ace', ['new:migration', this.model], { stdio: 'inherit' });
    await execa.node('ace', ['new:validator', this.model], { stdio: 'inherit' });
    await execa.node('ace', ['new:service', this.model], { stdio: 'inherit' });
    await execa.node('ace', ['new:controller', this.model], { stdio: 'inherit' });
  }
}
