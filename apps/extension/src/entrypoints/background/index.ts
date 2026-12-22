import { defineBackground } from 'wxt/utils/define-background';

export default defineBackground(() => {
    // A message can wake the worker, so services register first in this function, before any await.
});
