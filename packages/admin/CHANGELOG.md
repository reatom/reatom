# Changelog

## Unreleased

- **Changed:** live values retention is unlimited by default (limit 0). Settings
  now has a persisted live values limit that applies immediately to Admin models
  without an explicit `localValuesLimit`.

- **Changed:** native Admin views now start closed with their launcher visible.
  Pass `initialOpen: true` to `mountAdminView` or the fourth argument of
  `createOtlpAdminApp` to retain immediately open panels. This includes embedded
  views that should remain visible on mount. A direct `OtlpApp` starts closed
  unless its caller supplies a `closed` atom. Legacy `createAdminApp` and
  `createAdminDevtools` behavior is unchanged.
