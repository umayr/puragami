export default {
  extends: ['stylelint-config-standard'],
  rules: {
    // Formatting belongs to Prettier. Module files use JavaScript property names.
    'at-rule-empty-line-before': null,
    'rule-empty-line-before': null,
    'no-descending-specificity': null,
  },
  overrides: [
    { files: ['**/*.module.css'], rules: { 'selector-class-pattern': '^[a-z][a-zA-Z0-9]*$' } },
  ],
};
