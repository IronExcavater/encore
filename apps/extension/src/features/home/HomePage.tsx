import Text from '@encore/ui/Text';

import useProfile from '@/shared/useProfile';

import { greetFor } from './greeting';

export default function HomePage() {
    const profile = useProfile();
    const greeting = greetFor(new Date().getHours());
    // The name comes when the profile loads, so the heading never waits for it.
    const title = profile.data ? `${greeting}, ${profile.data.name}` : greeting;

    return (
        <section className="p-4">
            <Text render={<h1 />} className="text-large font-bold">
                {title}
            </Text>
        </section>
    );
}
