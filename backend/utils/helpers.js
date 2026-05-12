/**
 * Calculate letter grade from percentage
 */
function calculateGrade(obtained, maxMarks) {
  const pct = (obtained / maxMarks) * 100;
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B';
  if (pct >= 60) return 'C';
  if (pct >= 50) return 'D';
  return 'F';
}

/**
 * Build a paginated response object
 */
function paginate(data, total, page, limit) {
  return {
    data,
    pagination: {
      total,
      page:       parseInt(page),
      limit:      parseInt(limit),
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Convert array of objects to CSV string
 */
function toCSV(rows) {
  if (!rows || rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.join(','),
    ...rows.map(row =>
      headers.map(h => {
        const val = row[h] == null ? '' : String(row[h]);
        return val.includes(',') ? `"${val}"` : val;
      }).join(',')
    ),
  ];
  return lines.join('\n');
}

module.exports = { calculateGrade, paginate, toCSV };
