import tseslint from "typescript-eslint";
import hooks from "eslint-plugin-react-hooks";

// Small on purpose: TypeScript finds the rest. A hook after a `return` broke
// the category page (audit 2026-12-22, A6-04) and nothing here said so.
export default tseslint.config({
  files: ["**/*.{ts,tsx}"],
  languageOptions: { parser: tseslint.parser },
  plugins: { "react-hooks": hooks, "@typescript-eslint": tseslint.plugin },
  rules: {
    "react-hooks/rules-of-hooks": "error",
    "react-hooks/exhaustive-deps": "warn",
    "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
  },
});
