#!/usr/bin/env node
const { buildFactTable } = require('../src/edgar-api');
async function demonstrateFactTable(company = process.argv[2] || 'JNJ') {
  const result = await buildFactTable(
    company,
    Number(process.argv[3] ?? 638000000),
    Number(process.argv[4] ?? 0),
  );
  console.log(JSON.stringify(result, null, 2));
  return result;
}
if (require.main === module) {
  demonstrateFactTable().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
module.exports = { demonstrateFactTable };
