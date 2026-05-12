/**
 * Reseed fees with clearly varied monthly collections.
 * Each month has a distinct payment rate so the bar chart looks natural.
 *
 * Month targets (tuition ₹5000 × 55 students = ₹2,75,000 max per month):
 *   Jan: ~85% paid  → ₹2,33,750
 *   Feb: ~60% paid  → ₹1,65,000
 *   Mar: ~45% paid  → ₹1,23,750
 *   Apr: ~70% paid  → ₹1,92,500
 *   May: ~20% paid  → ₹55,000   (month not over yet)
 *   Jun:  0% paid   → pending/future
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const Database = require('better-sqlite3');
const path     = require('path');

const db = new Database(path.join(__dirname, '../data/sms.db'));
db.pragma('foreign_keys = ON');

const TODAY = new Date().toISOString().slice(0, 10);

function seededRand(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 0x100000000; };
}

function randPay(rand) {
  return ['cash', 'bank_transfer', 'online', 'cheque'][Math.floor(rand() * 4)];
}

const students = db.prepare(
  'SELECT id FROM students WHERE is_active=1 ORDER BY roll_number'
).all();

// Month config: due date, paid_base, target paid-in-full rate, partial rate
const MONTHS = [
  { due: '2026-01-31', paid_base: '2026-01-', fullRate: 0.85, partialRate: 0.08 },
  { due: '2026-02-28', paid_base: '2026-02-', fullRate: 0.60, partialRate: 0.12 },
  { due: '2026-03-31', paid_base: '2026-03-', fullRate: 0.45, partialRate: 0.15 },
  { due: '2026-04-30', paid_base: '2026-04-', fullRate: 0.70, partialRate: 0.10 },
  { due: '2026-05-31', paid_base: '2026-05-', fullRate: 0.20, partialRate: 0.08 },
  { due: '2026-06-30', paid_base: null,        fullRate: 0.00, partialRate: 0.00 },
];

// Partial amounts pool
const PARTIAL_AMOUNTS = [500, 1000, 1500, 2000, 2500, 3000, 3500, 4000];

console.log('\n🗑  Clearing fees…');
db.prepare('DELETE FROM fees').run();

const insFee = db.prepare(
  `INSERT INTO fees
     (student_id, fee_type_id, amount, paid_amount, due_date, paid_date, status, payment_method)
   VALUES (?,?,?,?,?,?,?,?)`
);

let totalCollected = 0;

const seed = db.transaction(() => {
  students.forEach((student, si) => {
    MONTHS.forEach((month, mi) => {
      const rand    = seededRand(si * 31 + mi * 997 + 42);
      const isFuture = month.due > TODAY;
      const r       = rand();

      let status, paid, paidDate, method;

      if (isFuture || month.fullRate === 0) {
        // June or future: all pending
        status = 'pending'; paid = 0; paidDate = null; method = null;
      } else if (r < month.fullRate) {
        // Fully paid — paid on a random day in that month
        const day = 5 + Math.floor(rand() * 20);   // day 5–24
        status   = 'paid';
        paid     = 5000;
        paidDate = month.paid_base + String(day).padStart(2, '0');
        method   = randPay(rand);
        totalCollected += 5000;
      } else if (r < month.fullRate + month.partialRate) {
        // Partial
        const amt = PARTIAL_AMOUNTS[Math.floor(rand() * PARTIAL_AMOUNTS.length)];
        status   = 'partial';
        paid     = amt;
        paidDate = null;
        method   = randPay(rand);
        totalCollected += amt;
      } else if (r < month.fullRate + month.partialRate + 0.05) {
        // Overdue
        status = 'overdue'; paid = 0; paidDate = null; method = null;
      } else {
        // Pending
        status = 'pending'; paid = 0; paidDate = null; method = null;
      }

      insFee.run(student.id, 1, 5000, paid, month.due, paidDate, status, method);
    });

    // Library fee (annual, Jan)
    {
      const rand = seededRand(si * 13 + 7777);
      const r    = rand();
      const paid = r < 0.72 ? 500 : r < 0.85 ? 250 : 0;
      const st   = paid === 500 ? 'paid' : paid === 250 ? 'partial' : 'pending';
      const pd   = paid > 0 ? '2026-01-22' : null;
      insFee.run(student.id, 2, 500, paid, '2026-01-31', pd, st, paid > 0 ? randPay(rand) : null);
    }

    // Sports fee (annual, Feb)
    {
      const rand = seededRand(si * 17 + 8888);
      const paid = rand() < 0.68 ? 300 : 0;
      const st   = paid ? 'paid' : 'pending';
      insFee.run(student.id, 3, 300, paid, '2026-02-28', paid ? '2026-02-10' : null, st, paid ? randPay(rand) : null);
    }
  });
});

seed();

// Verify monthly collection
const monthly = db.prepare(
  `SELECT strftime('%Y-%m', paid_date) AS month,
          SUM(paid_amount) AS collected,
          COUNT(*) AS records
   FROM fees
   WHERE paid_date IS NOT NULL AND paid_date != ''
   GROUP BY month ORDER BY month`
).all();

const summary = db.prepare(
  'SELECT SUM(paid_amount) AS col, SUM(amount - paid_amount) AS pen FROM fees'
).get();

const statusBreakdown = db.prepare(
  "SELECT status, COUNT(*) AS cnt FROM fees GROUP BY status ORDER BY status"
).all();

console.log('\n✅ Fees reseeded!\n');
console.log('📊 Monthly fee collection:');
monthly.forEach(m => {
  const bar = '█'.repeat(Math.round(m.collected / 10000));
  console.log(`  ${m.month}: ₹${Number(m.collected).toLocaleString().padStart(9)}  ${bar}`);
});
console.log(`\n💰 Total collected : ₹${Number(summary.col || 0).toLocaleString()}`);
console.log(`   Total pending   : ₹${Number(summary.pen || 0).toLocaleString()}`);
console.log('\n📋 Status breakdown:');
statusBreakdown.forEach(s => console.log(`  ${s.status.padEnd(10)}: ${s.cnt}`));

db.close();
