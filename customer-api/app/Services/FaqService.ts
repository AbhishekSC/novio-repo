import Faq, { FaqEntityNameEnum } from 'App/Models/Faq';

export class FaqService {
  public async getValuePackFaqs(valuePackIds: string[]): Promise<{ question: string; answer: string }[]> {
    return Faq.query()
      .pojo<{ question: string; answer: string }>()
      .where(Faq.queryColumn('entityName'), FaqEntityNameEnum.VALUE_PACK)
      .andWhereNull(Faq.queryColumn('entityId'))
      .orWhereIn(Faq.queryColumn('entityId'), valuePackIds)
      .select([Faq.queryColumn('question'), Faq.queryColumn('answer')])
      .orderBy(Faq.queryColumn('order'), 'asc');
  }

  public async getPersonalLoanFaqs(): Promise<{ question: string; answer: string }[]> {
    return Faq.query()
      .pojo<{ question: string; answer: string }>()
      .select([Faq.queryColumn('question'), Faq.queryColumn('answer')])
      .where(Faq.queryColumn('entityName'), FaqEntityNameEnum.PERSONAL_LOAN)
      .andWhereNull(Faq.queryColumn('entityId'))
      .orderBy(Faq.queryColumn('order'), 'asc');
  }

  public async getFixedDepositFaqs(): Promise<{ question: string; answer: string }[]> {
    return Faq.query()
      .pojo<{ question: string; answer: string }>()
      .where(Faq.queryColumn('entityName'), FaqEntityNameEnum.FIXED_DEPOSIT)
      .andWhereNull(Faq.queryColumn('entityId'))
      .select([Faq.queryColumn('question'), Faq.queryColumn('answer')])
      .orderBy(Faq.queryColumn('order'), 'asc');
  }
}

export default new FaqService();
