---
name: TypeScript quirks in syr-tracker
description: Non-obvious type pitfalls discovered during feature implementation
---

## Lucide icons — no `title` prop
Lucide icon components don't accept a `title` prop. Wrap in `<span title="...">` instead.

**Why:** LucideProps doesn't include `title` in its IntrinsicAttributes.

**How to apply:** Whenever adding a tooltip to an icon, use `<span title="…"><Icon … /></span>`.

## DONORS is an object array, not string[]
`DONORS` from `initialData.ts` is `{ name: string; start: string; end: string; }[]`. Always use `d.name` to get the donor string.

**Why:** The shape includes contract dates alongside the donor name.

## PR.suppliers is `string[]`
`PR.suppliers?: string[]` stores supplier names as plain strings, not objects. Don't construct `{ name, category }` objects.

**Why:** Simpler storage; category is on the Supplier record, not duplicated on the PR.

## SettingsAuditEntry field is `time`, not `at`
The audit entry interface uses `time: string` (ISO), not `at`.

## handle() in EditPRModal only accepts string | number
The `handle(field, value)` helper in EditPRModal is typed `string | number`. For array fields like `suppliers`, call `setFormData` directly.

## donorData useMemo type inference
When using `.filter(Boolean)` on a `.map()` that may return `null`, TypeScript infers `{}` type. Use a type predicate:
```ts
.filter((d): d is { name: string; ... } => d !== null)
```

## CurrentUser needs allowedDonors/allowedAreas
`CurrentUser` in `store.ts` must have `allowedDonors?: string[]` and `allowedAreas?: string[]` for granular permission filtering in MainContent.tsx.
