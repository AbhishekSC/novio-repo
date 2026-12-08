const fs = require('fs');
const lines = fs.readFileSync('updates.csv', 'utf8').split('\n').filter(Boolean);
let sql = '';
for (let line of lines) {
  let [legacy, btid] = line.split(',');
  sql += `UPDATE tbl_rewards_transactions SET booking_transaction_id = ${btid} WHERE legacy_id = ${legacy};\n`;
}
fs.writeFileSync('updates.sql', sql);
