# Dependency patches

## `ox@0.14.45`

`tempo/internal/virtualMasterPool` resolves `node:worker_threads` through a
variable in its ESM build. Webpack cannot statically analyze that import and
emits a critical-dependency warning for the wallet bundle. The patch keeps the
runtime import unchanged and marks it with `webpackIgnore`, so Node still loads
the builtin only when the Node worker pool is actually requested. A static
import is not suitable here because this module is also reachable from client
bundles.

Reapply with `pnpm install --frozen-lockfile`. Re-test the wallet production
build and wallet unit tests when upgrading or removing this patch.
