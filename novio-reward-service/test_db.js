const { Client } = require('pg');
const client = new Client({ connectionString: 'postgres://postgres:postgres@localhost:5432/reward' });
async function run() {
  await client.connect();
  const voucherRes = await client.query("SELECT id, brand_name, denomination FROM tbl_voucher_master_v2 WHERE is_active = true LIMIT 1;");
  const customerRes = await client.query("SELECT customer_id, coins FROM tbl_rewards_summary WHERE coins > 500 LIMIT 1;");
  console.log('Voucher:', voucherRes.rows[0]);
  console.log('Customer:', customerRes.rows[0]);
  await client.end();
}
run().catch(console.error);
