/** Links that look like the shared Button: an address must open in a new tab, which a button cannot. */
const BASE = 'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-6 text-sm font-semibold transition focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-dark-bg';

export const PRIMARY_LINK = `${BASE} bg-brand-700 text-white hover:bg-brand-800`;
export const OUTLINE_LINK = `${BASE} border border-slate-300 text-slate-700 hover:border-brand-500/50 hover:bg-slate-900/5 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-white/5`;
/** Text the board wrote in the visual editor: headings, lists and links need their own look here. */
export const RICH_TEXT = [
    'max-w-prose text-pretty leading-relaxed text-slate-700 dark:text-slate-300 [&>*+*]:mt-4',
    '[&_:is(h1,h2,h3,h4)]:font-serif [&_:is(h1,h2,h3,h4)]:text-xl [&_:is(h1,h2,h3,h4)]:font-semibold [&_:is(h1,h2,h3,h4)]:text-slate-900 dark:[&_:is(h1,h2,h3,h4)]:text-white',
    '[&_ul]:list-disc [&_ol]:list-decimal [&_:is(ul,ol)]:space-y-1.5 [&_:is(ul,ol)]:pl-5',
    '[&_a]:font-medium [&_a]:text-brand-700 [&_a]:underline dark:[&_a]:text-brand-300 [&_img]:rounded-2xl',
].join(' ');
export const CARD = 'rounded-3xl border border-slate-900/10 bg-white shadow-xl shadow-slate-900/5 dark:border-white/10 dark:bg-dark-surface dark:shadow-none';
export const SECTION_TITLE = 'font-serif text-2xl font-semibold text-slate-900 md:text-3xl dark:text-white';
