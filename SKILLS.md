# Claude Code Skills

Status (2026-12-08): **six skills installed as files in `.claude/skills/`. Loading in Claude Code is not yet confirmed.** One more, `playwright-cli`, is on hold until Phase 5.

## Installed

Copied from pinned commits. No installer was run and no packages were added.

| Skill folder | Source and commit | Files | Covers |
|---|---|---|---|
| `react-best-practices` | `vercel-labs/agent-skills` `5a37a6329fbad3666c3207392a6a7c0110e92efb` | 76 | React, Next.js |
| `web-design-guidelines` | same commit | 2 | Interface, responsive and accessibility review |
| `supabase` | `supabase/agent-skills` `c9be0e931b7930f7d02126d04774d904c381e7d7` | 4 | Supabase, access security |
| `supabase-postgres-best-practices` | same commit | 36 | PostgreSQL |
| `seo` | `addyosmani/web-quality-skills` `afa8da942115f2961fdbfa80807ea0b232ff6c00` | 2 | SEO |
| `accessibility` | same commit | 3 | Accessibility (WCAG 2.2) |

All are MIT licensed. The Supabase and web-quality licence files are in `.claude/skill-licenses/`. Vercel states MIT in its README but ships no licence file.

## Verification

| Check | Result |
|---|---|
| Contents read before installation | Done. The React skill's `AGENTS.md` was compared line by line with its rule files, and only headings and introductory text differ |
| Scripts, executables, symbolic links, hidden characters | None |
| Automatic commands, hooks or tool permissions | None |
| `web-design-guidelines` rules match their published SHA-256 | Yes |
| Installed files identical to the reviewed files | Yes |
| **Skills load in Claude Code** | **Not confirmed.** A load test failed in the Phase 2 session, which was started in a different folder. Repeat it in a session opened in this folder |

## Project rules that override the skills

The review found advice that is wrong or unsuitable here.

| Skill | Issue | Rule for this project |
|---|---|---|
| `supabase` | Suggests changing the database directly while iterating, and creating `.mcp.json` | Development database only. Ask the owner before connecting any Supabase tool to an account |
| `supabase` | Can submit feedback as a public GitHub issue, after asking | Do not submit |
| `supabase-postgres-best-practices` | One access-policy example revokes permission to run a helper function from the same users whose policy calls it, which would make their queries fail | Grant only the roles that need it, and test every policy |
| `supabase-postgres-best-practices` | Some examples use `alter system` | Use Supabase's supported settings |
| `react-best-practices` | Suggests caching data in server memory for minutes | Not for listings. Status changes must show promptly on the site and in AI search |
| `react-best-practices` | One example uses `ssr: false` in a root layout, which current Next.js rejects in Server Components | Put it in a Client Component |
| `react-best-practices` | Suggests extra packages such as `better-all`, `swr` and `lru-cache` | Add none without a clear need |
| `accessibility` | States large text as 18px, or 14px bold. WCAG uses points: about 24px, or 18.66px bold | Use the WCAG sizes for contrast checks |
| `accessibility` | Suggests a global npm install | Use project dependencies |
| `seo` | Sample markup includes ratings and review counts | Never publish ratings, reviews or claims that are not real |
| `web-design-guidelines` | Includes steps to download newer rules | Keep the pinned copy unless an update is reviewed |

## On hold

| Skill | Source | Reason |
|---|---|---|
| `playwright-cli` | `microsoft/playwright-cli`, screened at `57a222af808c` | Needs Node.js and a separate tool. Full review still to do, in Phase 5. Can read cookies, so use test accounts only |

## Available from Claude, not installed here

Check again in each new session: `frontend-design` (premium design), `claude-api` (AI agents and tool calling, if Claude is the chosen provider), `security-review` and `code-review`.

## The twelve areas in the brief

| Area | Plan |
|---|---|
| Premium frontend design | `frontend-design` |
| Next.js and React | `react-best-practices`, plus the documentation bundled with Next.js |
| TypeScript | No skill. Strict compiler settings and linting |
| Tailwind CSS | No skill. Official documentation |
| Responsive design | `web-design-guidelines`, plus Playwright at several screen sizes |
| Supabase and PostgreSQL | Both Supabase skills |
| AI agents, tool calling | `claude-api`, or the chosen provider's official documentation |
| SEO | `seo` |
| Accessibility | `accessibility`, plus automated axe tests |
| Cybersecurity | `security-review`, plus the `supabase` skill's security guidance |
| Playwright | `playwright-cli`, from Phase 5 |

## Considered and not installed

| Skill | Reason |
|---|---|
| `vercel-labs/next-skills` | Moved to the Next.js repository and bundled documentation |
| `vercel/next.js` skills | Aimed at performance and caching. Reconsider in Phase 14 |
| `anthropics/skills` `webapp-testing` | Uses Python; this project tests in TypeScript |
| `trailofbits/skills` | Broad, mostly for specialist audits. Reconsider in Phase 13 |
| `deploy-to-vercel` | Not needed before Phase 16 |

Phase 5 note: `playwright-cli` was not needed. Browser tests use the `@playwright/test` package directly, so the skill stays uninstalled.
