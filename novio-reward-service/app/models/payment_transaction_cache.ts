import { DateTime } from 'luxon'
import { BaseModel, column } from '@adonisjs/lucid/orm'

export default class PaymentTransactionCache extends BaseModel {
  public static table = 'tbl_payment_transaction_cache'

  @column({ isPrimary: true })
  declare id: number

  @column()
  declare transactionId: number

  @column()
  declare customerId: number

  @column()
  declare orderId: string

  @column()
  declare brandName: string | null

  @column()
  declare denomination: number | null

  @column()
  declare amount: number

  @column()
  declare productType: string

  @column()
  declare transactionStatus: string

  @column()
  declare modeOfPayment: string | null

  @column()
  declare paymentGateway: string | null

  @column()
  declare isRefunded: boolean

  @column()
  declare meta: Record<string, any> | null

  @column.dateTime()
  declare transactionDate: DateTime

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime
}