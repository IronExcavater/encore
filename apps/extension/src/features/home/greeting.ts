/** The greeting for an hour of the day, from 0 to 23. The night counts as evening, as a person says it. */
export function greetFor(hour: number): string {
    if (hour >= 5 && hour < 12) return 'Good morning';
    if (hour >= 12 && hour < 18) return 'Good afternoon';
    return 'Good evening';
}
