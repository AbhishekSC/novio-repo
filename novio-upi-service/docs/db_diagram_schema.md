# UPI Webhook logs

```Table tbl_upi_webhook_logs {
  id string [primary key]
  transaction_id string
  api_type string
  response_encrypted jsonb
  processed boolean [default: false]
  processed_at timestamp
  error boolean [default: false]
  error_at timestamp
  error_details text
  is_transaction_processed boolean [default: false]
  retry_count integer [default: 0]
  created_at timestamp [not null]
  updated_at timestamp [not null]

  indexes {
    error
    api_type
    created_at
    updated_at
  }
}
```

# UPI Customer details

```Table tbl_upi_customer_details {
    id string [primary key]
    novio_code string
    mobile number
    deviceInfo jsonb
    email string

    indexes {
      mobile
      novio_code
    }
}
```

# UPI Event logs

```
Table tbl_upi_event_logs {
      id string [primary key]
      novio_code string [ref: > tbl_upi_customer_details.id]
      event_name sting
      mode string
      event_data jsonb

      indexes {
        novio_code
      }
}
```

# UPI transaction

```
Table tbl_upi_transactions {
  id string [primary key]
  novio_code string
  upi_webhook_log_id string [ref: > tbl_upi_webhook_logs.id]
  url string
  api string
  result string
  purpose_code string
  sub_type string
  code string
  tran_type string
  category string
  api_feature string
  api_sub_feature string
  transaction_id string
  txn_id string
  rrn string
  timestamp timestamp
  prod_type string
  ref_url string
  amount string
  error_code string
  error_message string
  remarks string
  order_id string
  api_type string
  initmode string
  payer_vpa string
  payer_ifsc string
  payer_account_type string
  payer_mobile string
  payer_account_number string
  payer_mcc string
  payer_name string
  payee_vpa string
  payee_ifsc string
  payee_mcc string
  payee_account_type string
  payee_name string
  payee_account_number string
  payee_mobile string
  account_type string
  bank_ifsc string
  bank_name string
  vpa_handle string
  profile_vpa string
  name string
  mobile string
  account_number string
  mandate_umn string
  mandate_name string
  mandate_type string
  recurrence string
  validity_start string
  validity_end string
  amount_rule string
  amount_rule_value string
  seq_num string
  initiated_by string
  block_fund string
  rule_type string
  rule_value string
  share_to_payee string
  expiry_time string
  adj_code string
  adj_flag string
  adj_remarks string
  complaint_resolved boolean
  txn_direction string
  payment_type string
  is_novio_card_txn boolean
  bank_partner string
  is_upi_lite_payment boolean
  lite_sub_type string
  account_link_type string
  mandate_stage string
  is_first_upi_payment boolean
  is_first_novio_credit_transaction boolean
  collect_status string
  is_novio_card_linked boolean
  novio_card_issuer string
  is_first_account_linked boolean
  created_at timestamp [not null]
  updated_at timestamp [not null]

  indexes {
    novio_code
    upi_webhook_log_id
    api_feature
    api_sub_feature
    transaction_id
    result
     created_at
    updated_at
  }
}
```
