import { BaseCommand } from '@adonisjs/core/build/standalone';
import axios, { AxiosRequestConfig } from 'axios';
import { isEmpty } from 'lodash';
import SwaggerService from 'App/Services/SwaggerService';

export default class SwaggerValidator extends BaseCommand {
  public static commandName = 'swagger:validate';

  public static description = 'Validator Swagger / OpenAPI 3.0 definition';

  public static settings = {
    loadApp: true,
  };

  public async run(): Promise<void> {
    this.logger.info('Swagger Validation Begins');

    this.logger.info('Genarating OpenAPI schema');
    const specs = SwaggerService.specs();
    this.logger.info('Done');

    const requestConfig: AxiosRequestConfig = {
      method: 'POST',
      url: 'https://validator.swagger.io/validator/debug',
      data: specs,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    this.logger.info('Validating the schema');
    const response = await axios.request(requestConfig);

    if (isEmpty(response.data?.schemaValidationMessages)) {
      this.logger.info('Done');
      process.exit(0);
    }

    this.logger.error(this.logger.colors.red('Error validating Swagger docs'));
    if (response.data.messages) {
      this.logger.error(this.logger.colors.red(response.data.messages.join('\n')));
    }
    if (response.data.schemaValidationMessages) {
      this.logger.error(this.logger.colors.red(JSON.stringify(response.data.schemaValidationMessages, null, 2)));
    }
    process.exit(1);
  }
}
