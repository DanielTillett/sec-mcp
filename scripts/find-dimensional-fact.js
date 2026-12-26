const { searchFactsByValue } = require('../src/edgar-api');
searchFactsByValue(
  process.argv[2] || 'JNJ',
  Number(process.argv[3] ?? 638000000),
  0,
  process.argv[4],
  {
    concept: 'Revenue',
    dimensions: { subsegment: 'Electrophysiology', geography: 'NonUS' },
  },
)
  .then((result) => console.log(JSON.stringify(result, null, 2)))
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
