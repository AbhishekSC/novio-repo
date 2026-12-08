import { configApp } from '@adonisjs/eslint-config'

export default configApp({
  files: ['**/*.ts'],
  rules: {
    'curly': ['error', 'all'],
    '@typescript-eslint/no-shadow': 'error',
    '@typescript-eslint/explicit-function-return-type': ['error'],
    '@typescript-eslint/no-explicit-any': ['error'],
    // '@stylistic/indent': ['error', 2],
    // '@stylistic/no-extra-semi': ['error'],
    '@stylistic/lines-between-class-members': ['error', 'always'],
    'prettier/prettier': [
      'error',
      {
        semi: true,
        singleQuote: true,
        trailingComma: 'all',
        arrowParens: 'always',
        bracketSpacing: true,
        printWidth: 120,
      },
    ],
  },
  ignores: [
    '.git/**',
    'node_modules/**',
    '.data/**',
    'logs/**',
    '.data/**',
    'build/**',
    '.vscode/**',
    '.adonisjs/**',
    '.scannerwork/**',
    'coverage/**',
  ],
})
