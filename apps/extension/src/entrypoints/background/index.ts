import { registerService } from '@webext-core/proxy-service';
import { defineBackground } from 'wxt/utils/define-background';

import { authService } from '@/features/auth/authService';
import { playerService } from '@/features/player/playerService';
import { AUTH_SERVICE, PLAYER_SERVICE } from '@/shared/services';

export default defineBackground(() => {
    // A message can wake the worker, so every handler is registered at once, before any await.
    registerService(AUTH_SERVICE, authService);
    registerService(PLAYER_SERVICE, playerService);
});
