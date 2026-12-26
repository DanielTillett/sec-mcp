const { timeSeriesDimensionalAnalysis } = require('../src/edgar-api');
timeSeriesDimensionalAnalysis(process.argv[2] || 'JNJ', {
  periods: 1,
  minValue: 0,
})
  .then(({ table, warnings }) =>
    console.log(
      JSON.stringify(
        {
          segments: table.filter(
            (row) => row.segment !== 'Total' || row.subsegment !== 'Total',
          ),
          warnings,
        },
        null,
        2,
      ),
    ),
  )
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
