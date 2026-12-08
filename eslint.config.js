import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      // ログイン・カートなどの Context のファイルは、部品(Provider)と一緒に useAuth などのフックも出す決まりにしている
      'react-refresh/only-export-components': [
        'error',
        { allowConstantExport: true, allowExportNames: ['useAuth', 'useCart', 'useLikes', 'useRealtime'] },
      ],
      // 画面を開いたときに effect の中でデータを読みこむ(load を呼ぶ)のは、このアプリでは意図した書き方
      'react-hooks/set-state-in-effect': 'off',
      // 画面に出す文の中の全角スペース(「サイズ M　出品者 …」の区切り)は、わざと使っている
      'no-irregular-whitespace': ['error', { skipJSXText: true }],
    },
  },
])