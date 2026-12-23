import { Navigate } from 'react-router';

import { useSurface } from './SurfaceProvider';

/** The first page of a surface: the inspector in the side panel, and the capture controls in the popup. */
export default function SurfaceHome() {
    const surface = useSurface();
    return (
        <Navigate
            to={surface === 'sidepanel' ? '/inspect' : '/capture'}
            replace
        />
    );
}
