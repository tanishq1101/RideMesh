# Dependency security review

Last reviewed: 2026-07-28.

`npm audit` currently reports 34 advisories: 24 high, 10 moderate, and zero
critical. The suggested automatic fixes are unsafe because they downgrade current
Expo, NestJS CLI, or Jest major versions.

## Classification

- Expo CLI/config/xcode findings affect development and native build tooling, not
  JavaScript shipped in the application runtime.
- Jest, ts-jest, Nest CLI, glob, minimatch, and brace-expansion findings affect
  test/build tooling. CI must not process untrusted repositories or attacker-defined
  glob patterns.
- `@nestjs/swagger` currently pins vulnerable `js-yaml@5.2.1`. RideMitra does not
  accept or parse user-supplied YAML. Swagger UI and OpenAPI generation are disabled
  by default in production through `ENABLE_API_DOCS=false`.

## Decision

Do not run `npm audit fix --force`; its proposed downgrades would break framework
compatibility and remove current security/platform support. Track upstream releases,
rerun the audit on dependency updates, and remove this accepted risk as soon as
compatible patched releases exist.

