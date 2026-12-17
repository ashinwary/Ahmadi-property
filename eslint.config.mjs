import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
{
  // The secret key bypasses every database rule. Only these server modules may use it.
  files: ["src/**/*.{ts,tsx}"],
  // src/features/admin/logins.ts manages login accounts, and is called only after the owner check.
  ignores: ["src/features/{leads,consent,notifications,ai}/**", "src/features/admin/logins.ts", "src/app/api/cron/**", "src/lib/supabase/secret.ts"],
  rules: {
    "no-restricted-imports": ["error", { paths: [{ name: "@/lib/supabase/secret", message: "The secret database key is allowed only in leads, consent, notifications, the AI advisor, admin logins and scheduled jobs." }],
      patterns: [{ group: ["**/lib/supabase/secret"], message: "The secret database key is allowed only in leads, consent, notifications, the AI advisor, admin logins and scheduled jobs." }] }],
    "no-restricted-syntax": ["error", { selector: "MemberExpression[object.object.name='process'][object.property.name='env'][property.name='SUPABASE_SECRET_KEY']", message: "Read the secret key only through src/lib/env.ts." }],
  },
},
  globalIgnores([".next/**", ".claude/**", "next-env.d.ts", "playwright-report/**", "test-results/**"]),
]);
