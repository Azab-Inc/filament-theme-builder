/**
 * Shared timeout policy for specs that mount the full production editor.
 * Keep slow mounts in this list instead of raising the global Vitest timeout.
 */
export const HEAVY_APP_TEST_TIMEOUT: number = 20_000

/** A single spec mounts the full editor twice and needs one bounded extension. */
export const EXTENDED_HEAVY_APP_TEST_TIMEOUT: number = 30_000
