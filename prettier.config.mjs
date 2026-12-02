/** @type {import('prettier').Config} */
export default {
    singleQuote: true,
    tabWidth: 4,
    trailingComma: 'es5',
    // The Tailwind plugin comes last, so it also sorts the classes in .astro files.
    plugins: ['prettier-plugin-astro', 'prettier-plugin-tailwindcss'],
    tailwindStylesheet: './packages/ui/src/theme/theme.css',
};
