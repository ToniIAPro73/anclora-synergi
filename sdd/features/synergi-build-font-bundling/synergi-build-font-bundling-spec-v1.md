# Synergi Build Font Bundling Spec v1

Date: 2026-12-08
Status: Active
Feature key: `synergi-build-font-bundling`

## Objective

Make the production build pass reliably in GitHub Actions while preserving the existing DM Sans typography.

## Context

The `Validate` workflow runs `npm run build` with Next.js 16.1.6. Its default Turbopack build fails while resolving generated `next/font/google` internal font modules for DM Sans.

## Scope

- Run the production build with Next.js Webpack mode to avoid the failing Turbopack font resolver.
- Keep the current font declaration and rendering unchanged.

## Acceptance criteria

- `npm run build` invokes `next build --webpack`.
- The GitHub Actions `Validate` build completes successfully.
- DM Sans remains configured through the existing `next/font/google` declaration.
