import mountApp from '@/app/mountApp';
import router from '@/app/router';
import { onInspectRequest } from '@/features/inspect/inspectRequest';

onInspectRequest(() => void router.navigate('/inspect'));
mountApp('sidepanel');
