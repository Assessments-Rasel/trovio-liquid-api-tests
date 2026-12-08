module.exports = {
  default: {
    requireModule: ['ts-node/register'],
    require: ['features/support/*.ts', 'features/step_definitions/**/*.ts'],
    paths: ['features/**/*.feature'],
    format: [
      'progress-bar',
      'html:cucumber-report.html',
    ],
    timeout: 30_000,
  },
};
