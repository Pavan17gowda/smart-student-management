const Database = require('better-sqlite3');
const path = require('path');
const db = new Database(path.join(__dirname, '../data/sms.db'));

const rows = db.prepare(
  "SELECT id, roll_number FROM students WHERE is_active=1 ORDER BY roll_number"
).all();

const bands = { above90: [], b80_90: [], b60_80: [], b50_60: [], below50: [] };

rows.forEach(s => {
  const r = db.prepare(
    "SELECT COUNT(*) AS t, SUM(CASE WHEN status IN ('present','late') THEN 1 ELSE 0 END) AS p FROM attendance WHERE student_id=?"
  ).get(s.id);
  const pct = r.t > 0 ? parseFloat((r.p / r.t * 100).toFixed(1)) : 0;
  if      (pct > 90)  bands.above90.push(`${s.roll_number}(${pct}%)`);
  else if (pct >= 80) bands.b80_90.push(`${s.roll_number}(${pct}%)`);
  else if (pct >= 60) bands.b60_80.push(`${s.roll_number}(${pct}%)`);
  else if (pct >= 50) bands.b50_60.push(`${s.roll_number}(${pct}%)`);
  else                bands.below50.push(`${s.roll_number}(${pct}%)`);
});

console.log(`> 90%  : ${bands.above90.length}  → ${bands.above90.join(', ')}`);
console.log(`80-90% : ${bands.b80_90.length}  → ${bands.b80_90.join(', ')}`);
console.log(`60-80% : ${bands.b60_80.length}  → ${bands.b60_80.slice(0,5).join(', ')}...`);
console.log(`50-60% : ${bands.b50_60.length}  → ${bands.b50_60.join(', ')}`);
console.log(`< 50%  : ${bands.below50.length}  → ${bands.below50.join(', ')}`);
console.log(`Total  : ${rows.length}`);
db.close();
