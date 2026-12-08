// Mirrors customer-api's contracts/enums/OliveUpi.ts — only the value this
// service needs (UPI-earn daily-cap logic branches on user type).
export enum OliveUserTransactionType {
  P2P = 'P2P',
  P2M = 'P2M',
  CO_BRAND_P2M = 'CO_BRAND_P2M',
}
