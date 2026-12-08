import CustomerNovioScoreHistory from 'App/Models/CustomerNovioScoreHistory';
import Utils from 'App/Utils/Utils';
import { BureauScoreTargetMapping } from 'Contracts/constants/NovioScore';
import { ScoreHistoryType } from 'Contracts/types/NovioScore';
import { DateTime } from 'luxon';

class CustomerNovioScoreHistoryService {
  /**
   * Creates or updates customer Novio score history.
   * - If no history: Creates new with current entry and 6-month target.
   * - If update date > target: Deactivates current history, creates new.
   * - If update date <= last record: Updates matching entry or appends new if within 6-month window.
   */
  public async createOrUpdateCustomerNovioScoreHistory(
    customerId: number,
    score: number,
    fetchDate: DateTime,
  ): Promise<CustomerNovioScoreHistory | null> {
    const fetchDateNormalized = this.normalizeToEndOfMonth(fetchDate);
    const existingHistory = await CustomerNovioScoreHistory.findOneBy({ customerId, isActive: true });

    if (!existingHistory) {
      return this.createCustomerNovioScoreHistory(customerId, score, fetchDateNormalized);
    }

    const target = existingHistory.target;
    const targetDate = this.normalizeToEndOfMonth(DateTime.fromObject({ year: target.year, month: target.month }));
    const historyWindowStart = targetDate.minus({ months: Utils.MAX_NOVIO_SCORE_HISTORY_MONTH - 1 }).startOf('month');

    if (fetchDateNormalized > targetDate) {
      // Beyond target: Deactivate and create new
      await this.updateNovioScoreHistory(existingHistory.id, {
        isAchieved: target.score >= score,
        isActive: false,
      });
      return this.createCustomerNovioScoreHistory(customerId, score, fetchDateNormalized);
    }

    if (fetchDateNormalized < historyWindowStart) {
      // Too old for history window: Skip update
      return existingHistory;
    }

    let scoreHistory = existingHistory.scoreHistory?.data as ScoreHistoryType[];
    const lastEntry = scoreHistory.reduce((latest, entry) =>
      entry.order > latest.order ? entry : latest,
    ) as ScoreHistoryType;
    const lastEntryDate = this.normalizeToEndOfMonth(
      DateTime.fromObject({ year: lastEntry.year, month: lastEntry.month }),
    );

    if (fetchDateNormalized <= lastEntryDate) {
      // Same or earlier month: Update existing entry if it matches, or append if new within window
      const existingIndex = scoreHistory.findIndex(
        (entry) => entry.month === fetchDateNormalized.month && entry.year === fetchDateNormalized.year,
      );
      if (existingIndex >= 0) {
        // Update matching entry
        scoreHistory = scoreHistory.map((entry, index) => (index === existingIndex ? { ...entry, score } : entry));
      } else if (scoreHistory.length < Utils.MAX_NOVIO_SCORE_HISTORY_MONTH) {
        // Append new entry
        scoreHistory = scoreHistory.map((entry) => ({ ...entry, isCurrent: false })); // Clear previous current
        scoreHistory.push({
          month: fetchDateNormalized.month,
          year: fetchDateNormalized.year,
          score,
          order: lastEntry.order + 1,
          isCurrent: true,
        });
      }
    } else {
      // New month: Append if under max
      scoreHistory = scoreHistory.map((entry) => ({ ...entry, isCurrent: false }));
      if (scoreHistory.length < Utils.MAX_NOVIO_SCORE_HISTORY_MONTH) {
        scoreHistory.push({
          month: fetchDateNormalized.month,
          year: fetchDateNormalized.year,
          score,
          order: lastEntry.order + 1,
          isCurrent: true,
        });
      }
    }

    return this.updateNovioScoreHistory(existingHistory.id, { scoreHistory: { data: scoreHistory } });
  }

  /**
   * Creates a new customer Novio score history with initial entry and 6-month target.
   */
  public async createCustomerNovioScoreHistory(
    customerId: number,
    score: number,
    fetchDate: DateTime,
  ): Promise<CustomerNovioScoreHistory> {
    const initialEntry: ScoreHistoryType = {
      month: fetchDate.month,
      year: fetchDate.year,
      score,
      order: 1,
      isCurrent: true,
    };

    const targetDate = fetchDate.plus({ months: Utils.MAX_NOVIO_SCORE_HISTORY_MONTH - 1 });
    return CustomerNovioScoreHistory.create({
      customerId,
      scoreHistory: { data: [initialEntry] },
      target: {
        month: targetDate.month,
        year: targetDate.year,
        score: BureauScoreTargetMapping(score),
      },
    });
  }

  /**
   * Updates an existing Novio score history record.
   */
  public async updateNovioScoreHistory(
    id: number,
    payload: Partial<CustomerNovioScoreHistory>,
  ): Promise<CustomerNovioScoreHistory | null> {
    return CustomerNovioScoreHistory.updateOneBy({ id }, payload);
  }

  /**
   * Helper: Normalizes a DateTime to the end of its month.
   */
  private normalizeToEndOfMonth(date: DateTime): DateTime {
    return DateTime.fromObject({ year: date.year, month: date.month }).endOf('month');
  }
}

export default new CustomerNovioScoreHistoryService();
