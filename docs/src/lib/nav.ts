/**
 * Every page of the site, in reading order. The sidebar, the page titles,
 * the previous/next links and the search palette all read this list.
 */

export interface NavPage {
  readonly title: string;
  /** Route without the base path, as `resolve()` takes it. */
  readonly path: string;
  /** One line for the palette and the overview cards. */
  readonly summary: string;
}

export interface NavSection {
  readonly title: string;
  readonly pages: readonly NavPage[];
}

export const NAV: readonly NavSection[] = [
  {
    title: 'Getting started',
    pages: [
      {
        title: 'Introduction',
        path: '/',
        summary: 'One Twoslash entry point for every language.',
      },
      {
        title: 'How it works',
        path: '/docs/how-it-works',
        summary:
          'Where the hub sits between Shiki and the analysers behind it, and why it exists.',
      },
      {
        title: 'Installation',
        path: '/docs/installation',
        summary:
          'Get the package, its peer dependencies, and the three entry points.',
      },
      {
        title: 'Quickstart',
        path: '/docs/quickstart',
        summary:
          'Highlight a TypeScript block with hover types, then show its popups in the browser.',
      },
    ],
  },
  {
    title: 'Guide',
    pages: [
      {
        title: 'Backends',
        path: '/docs/guide/backends',
        summary:
          'The TypeScript, Svelte and command backends, and writing your own.',
      },
      {
        title: 'Command protocol',
        path: '/docs/guide/command-protocol',
        summary:
          'What a command backend reads, what it prints, and how cuts and queries work for it.',
      },
      {
        title: 'Caching',
        path: '/docs/guide/caching',
        summary:
          'Keep results on disk so a build reruns only what changed, and what the cache cannot see.',
      },
      {
        title: 'Hover popups',
        path: '/docs/guide/popups',
        summary:
          'Show popups in a fixed layer that stays on its token while things scroll.',
      },
      {
        title: 'Contributing',
        path: '/docs/guide/contributing',
        summary: 'Set up the library and the site, and the checks they pass.',
      },
    ],
  },
  {
    title: 'Reference',
    pages: [
      {
        title: 'API reference',
        path: '/api',
        summary: 'Every export, generated from the TypeScript sources.',
      },
    ],
  },
];

export const PAGES: readonly (NavPage & {readonly section: string})[] =
  NAV.flatMap((section) =>
    section.pages.map((page) => ({...page, section: section.title}))
  );

/** The page at `path`, ignoring a trailing slash. */
export function pageAt(path: string) {
  const bare = path.length > 1 ? path.replace(/\/$/, '') : path;
  return PAGES.find((page) => page.path === bare);
}
