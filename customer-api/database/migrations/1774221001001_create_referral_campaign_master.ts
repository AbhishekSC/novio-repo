import BaseSchema from '@ioc:Adonis/Lucid/Schema';
import ReferralCampaignMaster from 'App/Models/ReferralCampaignMaster';

export default class CreateReferralCampaignMaster extends BaseSchema {
  protected tableName = 'tbl_referral_campaign_master';

  public async up(): Promise<void> {
    this.schema.createTable(this.tableName, (table) => {
      table.string(ReferralCampaignMaster.columnName('id')).primary();
      table.string(ReferralCampaignMaster.columnName('campaignName'), 150).notNullable().index();
      table.decimal(ReferralCampaignMaster.columnName('referral1Cash'), 10, 2).notNullable().defaultTo(0);
      table.decimal(ReferralCampaignMaster.columnName('referral2Cash'), 10, 2).notNullable().defaultTo(0);
      table.decimal(ReferralCampaignMaster.columnName('referral3Cash'), 10, 2).notNullable().defaultTo(0);
      table.decimal(ReferralCampaignMaster.columnName('referral4Cash'), 10, 2).notNullable().defaultTo(0);
      table.decimal(ReferralCampaignMaster.columnName('referral5Cash'), 10, 2).notNullable().defaultTo(0);
      table.decimal(ReferralCampaignMaster.columnName('referral6OnwardsCash'), 10, 2).notNullable().defaultTo(0);

      table.integer(ReferralCampaignMaster.columnName('referral1Coins')).notNullable().defaultTo(0);
      table.integer(ReferralCampaignMaster.columnName('referral2Coins')).notNullable().defaultTo(0);
      table.integer(ReferralCampaignMaster.columnName('referral3Coins')).notNullable().defaultTo(0);
      table.integer(ReferralCampaignMaster.columnName('referral4Coins')).notNullable().defaultTo(0);
      table.integer(ReferralCampaignMaster.columnName('referral5Coins')).notNullable().defaultTo(0);
      table.integer(ReferralCampaignMaster.columnName('referral6OnwardsCoins')).notNullable().defaultTo(0);
      table.decimal(ReferralCampaignMaster.columnName('referralCashLessThanMin'), 10, 2).notNullable().defaultTo(0);
      table.integer(ReferralCampaignMaster.columnName('referralCoinsLessThanMin')).notNullable().defaultTo(0);
      table.text(ReferralCampaignMaster.columnName('refereeHeaderBanner')).notNullable();
      table.text(ReferralCampaignMaster.columnName('referrerHeaderBanner')).notNullable();
      table.decimal(ReferralCampaignMaster.columnName('refereeCash'), 10, 2).notNullable().defaultTo(0);
      table.integer(ReferralCampaignMaster.columnName('refereeCoins')).notNullable().defaultTo(0);

      table.date(ReferralCampaignMaster.columnName('startDate')).notNullable().index();
      table.date(ReferralCampaignMaster.columnName('endDate')).notNullable().index();

      table.boolean(ReferralCampaignMaster.columnName('isActive')).notNullable().defaultTo(true);

      table.timestamp(ReferralCampaignMaster.columnName('createdAt')).index();
      table.timestamp(ReferralCampaignMaster.columnName('updatedAt')).index();
    });
  }

  public async down(): Promise<void> {
    this.schema.dropTable(this.tableName);
  }
}
