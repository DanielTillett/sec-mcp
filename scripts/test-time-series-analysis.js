#!/usr/bin/env node
const { timeSeriesDimensionalAnalysis } = require('../src/edgar-api');
async function testTimeSeriesAnalysis(company = process.argv[2] || 'JNJ') {
  const result = await timeSeriesDimensionalAnalysis(company, {
    periods: 4,
    minValue: 0,
  });
  console.log(JSON.stringify(result, null, 2));
  return result;
}
if (require.main === module) {
  testTimeSeriesAnalysis().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
module.exports = { testTimeSeriesAnalysis };
