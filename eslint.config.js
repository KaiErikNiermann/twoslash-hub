import eslint from "@eslint/js";
import tseslint from "typescript-eslint";
import sonarjs from "eslint-plugin-sonarjs";
import unicorn from "eslint-plugin-unicorn";
import security from "eslint-plugin-security";
import globals from "globals";

export default tseslint.config(
  // test/fixtures/ holds backend stubs run as child processes, in plain JS;
  // docs/ is the docs site, with its own ESLint configuration.
  { ignores: ["dist/", "node_modules/", "coverage/", ".scratch/", ".claude/", ".remember/", "plugins/", "test/fixtures/", "docs/"] },
  eslint.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  sonarjs.configs.recommended,
  unicorn.configs.recommended,
  security.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // The DOM and the Twoslash protocol use null widely.
      "unicorn/no-null": "off",
      "unicorn/prevent-abbreviations": "off",
      "unicorn/name-replacements": "off",
      // Index access is bounds-checked by noUncheckedIndexedAccess instead.
      "security/detect-object-injection": "off",
      "unicorn/single-line-block-comment-style": "off",
      "unicorn/no-asterisk-prefix-in-documentation-comments": "off",
      "unicorn/consistent-boolean-name": "off",
    },
  },
  {
    // Tests write to their own temporary directories and drive fixture processes.
    files: ["test/**/*.ts"],
    rules: {
      "unicorn/no-await-expression-member": "off",
      "unicorn/max-nested-calls": "off",
      "security/detect-non-literal-fs-filename": "off",
    },
  },
  {
    // The cache directory and package manifests are paths the site or Node
    // resolution gives, never page or request input.
    files: ["src/hub.ts", "src/versions.ts"],
    rules: { "security/detect-non-literal-fs-filename": "off" },
  },
  {
    files: ["**/*.js"],
    ...tseslint.configs.disableTypeChecked,
  },
);
