export default {
  'package.json': 'sort-package-json',
  '*.{ts,tsx}': () => 'eslint --max-warnings=1 . --fix',
  '**/*.ts?(x)': () => 'tsc --noEmit',
}
