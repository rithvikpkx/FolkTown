# Weekly performance runs

The performance budgets in `docs/final-vision.md` (`[perf]` lines) are defined on a MacBook Air M1 16 GB. Once a
week Rithvik runs the perf suite on his M1 Air by hand (`pnpm verify:perf` once it exists; until then the verifier's
baseline commands in `roles/verifier.md` step 3) and commits `perf/<YYYY-MM-DD>.md` here with the `dev` sha, the
numbers per pose, memory and load times, and which `[perf]` lines pass.

Verifiers read the latest file here before marking any requirement with `[perf]` lines `VERIFIED`. Numbers from any
other machine never pass a `[perf]` line.
