export * from 'lucide-react';
// Tabler fills some gaps in Lucide, like filled media icons. Its names start with Icon.
export * from '@tabler/icons-react';
// Both libraries export these names, so Lucide's win.
export { Icon, type IconNode, icons } from 'lucide-react';
export { default as GripCorner } from './GripCorner';

// Each status has one icon, so an error, a warning or a hint looks the same everywhere.
export {
    CircleAlert as ErrorIcon,
    TriangleAlert as WarningIcon,
    Info as InfoIcon,
    Lightbulb as HintIcon,
    CircleCheck as SuccessIcon,
} from 'lucide-react';
