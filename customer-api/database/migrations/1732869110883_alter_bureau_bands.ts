import BaseSchema from '@ioc:Adonis/Lucid/Schema';

import Customer from 'App/Models/Customer';
import BureauReportService from 'App/Services/BureauReportService';
import { BureauRatingEnum } from 'Contracts/enums/Bureau';

export default class AlterBureauBand extends BaseSchema {
  public async up(): Promise<void> {
    const customers = await Customer.query()
      .where('status', 'APPROVED')
      .andWhereRaw(`meta->>'bureauRating' is null`)
      .andWhereBetween(Customer.queryColumn('createdAt'), ['2024-11-26 00:00:00', '2024-11-28 23:59:59'])
      .orderBy('created_at', 'desc');

    const updatedCustomerData = await Promise.all(
      customers.map(async (customer) => {
        const bureauReport = await BureauReportService.getByCustomerId(customer.id);

        let bureauRating;
        if (!bureauReport?.report) {
          bureauRating = BureauRatingEnum.NEW_TO_CREDIT;
        } else {
          bureauRating = BureauReportService.getBureauRatingByScore(bureauReport.report);
        }

        const updatedMeta = { ...customer.meta, bureauRating };

        return {
          id: customer.id,
          meta: updatedMeta,
        };
      }),
    );

    await Customer.updateOrCreateMany('id', updatedCustomerData);
  }
}
