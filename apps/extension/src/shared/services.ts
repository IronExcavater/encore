// Type imports only, so the UI bundle never pulls in background code.
import type { ProxyServiceKey } from '@webext-core/proxy-service';

import type { AuthService } from '@/features/auth/authService';

/** The keys of the background services that the UI calls through proxy-service. */
export const AUTH_SERVICE: ProxyServiceKey<AuthService> = 'auth';
