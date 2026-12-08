import { BaseCommand, flags } from '@adonisjs/core/build/standalone';
import CleverTapService, { UploadProfileDataType } from 'App/Libraries/CleverTap/index';
import { CleverTapEventEnum } from 'App/Libraries/CleverTap/contract/enums';
import { CountType } from 'Contracts/types/Core';
import Utils from 'App/Utils/Utils';
import Customer from 'App/Models/Customer';
import _ from 'lodash';

export default class ClevertapUpdateProfile extends BaseCommand {
  public static commandName = 'clevertap:update-profile';

  public static description = 'clevertap update firstName and lastName in profile';

  public static settings = {
    loadApp: true,
  };

  @flags.number({ description: 'Manually change the batch size' })
  public batchSize: string;

  public async run(): Promise<void> {
    this.logger.info('PROCESS RUNNING');
    try {
      const [{ count: customerCount }] = await Customer.query().pojo<CountType>().count('*');

      const batchSize = Number(this.batchSize ?? 1000);
      const loopSize = Math.ceil(customerCount / batchSize);

      for (let i = 0; i < loopSize; i++) {
        const customerData = await Customer.query()
          .orderBy(Customer.queryColumn('createdAt'), 'asc')
          .offset(i * batchSize)
          .limit(batchSize);

        if (!customerData.length) {
          this.logger.error('Cannot find customer.');
          process.exit();
        }
        for (const [entry, customer] of customerData.entries()) {
          const profileData: UploadProfileDataType = {
            payload: {
              identity: customer.code,
              profileData: {
                first_name: _.startCase(_.lowerCase(customer.firstName || '')),
                last_name: _.startCase(_.lowerCase(customer.lastName || '')),
              },
            },
            eventName: CleverTapEventEnum.CT_UPDATE_PROFILE,
          };
          await CleverTapService.uploadProfile(profileData, customer.id);
          this.logger.logUpdate(
            `CleverTap Profile Updated ${Utils.getProgressBar(i * batchSize + entry + 1, customerCount)}`,
          );
        }
      }
      this.logger.info('PROCESS STOPPED');
    } catch (error) {
      this.logger.info('Error in fetching customer. Error:', error);
      process.exit();
    }
  }
}
