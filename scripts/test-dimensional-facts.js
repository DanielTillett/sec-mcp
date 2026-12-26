#!/usr/bin/env node
const { searchFactsByValue } = require('../src/edgar-api');
async function testDimensionalFacts(company = process.argv[2] || 'JNJ') {
  const result = await searchFactsByValue(
    company,
    638000000,
    0,
    process.argv[3],
    { concept: 'Revenue' },
  );
  console.log(JSON.stringify(result, null, 2));
  return result;
}
if (require.main === module) {
  testDimensionalFacts().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
module.exports = { testDimensionalFacts };
