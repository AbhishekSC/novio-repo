import type UpiTransaction from '#models/upi_transaction';
import {
  UpiWebhookLogStatusEnum,
  UpiWebhookLogTransactionTypeEnum,
  UpiTransactionSubTypeEnum,
  UserTransactionType,
  ExclusionP2MCardsMccList,
  CO_BRAND_P2M_NOVIO_COIN_PERCENTAGE,
  UPI_NOVIO_COIN_P2M_DAY_LIMIT,
  P2M_NOVIO_COIN_PERCENTAGE,
  P2P_NOVIO_COIN_PERCENTAGE,
  UPI_NOVIO_COIN_P2P_DAY_LIMIT,
  RewardsTransactionPurposeEnum,
} from '#contracts/enums/upi';
import UpiTransactionService from '#services/upi_transaction_service';
import NovioUpiRewardProducer from '#producers/novio_upi_reward_producer';
import AppLogger from '#libraries/logger/logger';

const EXCLUSION_P2M_MCC_SET = new Set(ExclusionP2MCardsMccList);

type NovioRewardConfig = {
  userTransactionType: UserTransactionType;
  transactionPurpose: RewardsTransactionPurposeEnum;
  coinsLimit: number;
  percentage: number;
};

class UpiTransactionRewardService {
  public async assignReward(upiTransaction: UpiTransaction): Promise<void> {
    try {
      const { result, subType, tranType, amount, txnId, payerAccountNumber, payeeMcc, novioCode } = upiTransaction;
      if (
        UpiWebhookLogStatusEnum.SUCCESS === result &&
        UpiTransactionSubTypeEnum.DEBIT === subType &&
        [UpiWebhookLogTransactionTypeEnum.PAYMENT, UpiWebhookLogTransactionTypeEnum.COLLECT].includes(
          tranType as UpiWebhookLogTransactionTypeEnum,
        )
      ) {
        await this.creditNovioCoins({
          amount: Number(amount),
          txnId,
          payerAccountNumber,
          payeeMcc,
          novioCode,
        });
      }
    } catch (error) {
      AppLogger.logObject(
        {
          message: 'Error assigning reward for UPI transaction',
          transactionId: upiTransaction.transactionId,
          error: error instanceof Error ? error.message : String(error),
        },
        'Error assigning reward for UPI transaction',
        'error',
      );
    }
  }

  private getTransactionType({ coBrandCard, payeeMcc }: { coBrandCard: boolean; payeeMcc: string }): NovioRewardConfig {
    if (coBrandCard) {
      return {
        userTransactionType: UserTransactionType.CO_BRAND_P2M,
        transactionPurpose: RewardsTransactionPurposeEnum.UPI_CO_BRAND_P2M_EARNED,
        coinsLimit: UPI_NOVIO_COIN_P2M_DAY_LIMIT,
        percentage: CO_BRAND_P2M_NOVIO_COIN_PERCENTAGE,
      };
    } else if (!EXCLUSION_P2M_MCC_SET.has(payeeMcc)) {
      return {
        userTransactionType: UserTransactionType.P2M,
        transactionPurpose: RewardsTransactionPurposeEnum.UPI_P2M_EARNED,
        coinsLimit: UPI_NOVIO_COIN_P2M_DAY_LIMIT,
        percentage: P2M_NOVIO_COIN_PERCENTAGE,
      };
    } else {
      return {
        userTransactionType: UserTransactionType.P2P,
        transactionPurpose: RewardsTransactionPurposeEnum.UPI_P2P_EARNED,
        coinsLimit: UPI_NOVIO_COIN_P2P_DAY_LIMIT,
        percentage: P2P_NOVIO_COIN_PERCENTAGE,
      };
    }
  }

  private async creditNovioCoins({
    amount,
    txnId,
    payerAccountNumber,
    payeeMcc,
    novioCode,
  }: {
    amount: number;
    txnId: string;
    payerAccountNumber: string;
    payeeMcc: string;
    novioCode: string;
  }): Promise<void> {
    if (amount < 1) {
      return;
    }

    const coBrandCard = await UpiTransactionService.getCoBrandCard(novioCode, payerAccountNumber, 'credit');

    const { userTransactionType, transactionPurpose, coinsLimit, percentage } = this.getTransactionType({
      coBrandCard: !!coBrandCard,
      payeeMcc,
    });

    const novioCoins = this.calculateNovioCoinsForUpiTransaction({
      amount,
      limit: coinsLimit,
      percentage,
    });

    if (novioCoins > 0) {
      await NovioUpiRewardProducer.send({
        txnId,
        novioCode,
        novioCoins: novioCoins,
        userType: userTransactionType,
        transactionPurpose: transactionPurpose,
        coinsLimit,
      });
    }
  }

  public calculateNovioCoinsForUpiTransaction({
    amount,
    limit,
    percentage,
  }: {
    amount: number;
    limit: number;
    percentage: number;
  }): number {
    return Math.floor(Math.min(amount * (percentage / 100), limit));
  }
}

export default new UpiTransactionRewardService();
