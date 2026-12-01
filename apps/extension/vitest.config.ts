import { defineConfig } from 'vitest/config';
import { WxtVitest } from 'wxt/testing/vitest-plugin';

// WXT's plugin gives the tests the `@/` paths and a fake `browser`.
export default defineConfig({
    plugins: [WxtVitest()],
});
