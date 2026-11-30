import { storage } from 'wxt/utils/storage';

import type { Size } from '@encore/ui/geometry';

export const popupSizeItem = storage.defineItem<Size>('local:popupSize');
