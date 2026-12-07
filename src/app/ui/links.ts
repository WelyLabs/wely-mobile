import type { Tab } from './nav.service';

/** Where a wely-web path lands in the app: a tab and the screen to push on it, or a conversation. */
export type Destination =
  { tab: Tab; segments: string[]; query?: Record<string, string> } | { chat: string } | { call: string };

/**
 * Reads wely-web's paths, so notifications and shared links land on the same screen as on the
 * web, as wely-ios' AppDestination does. Null for a path the app has no screen for.
 */
export function destinationOf(link: string): Destination | null {
  const [path, search = ''] = link
    .replace(/^https?:\/\/[^/]+/, '')
    .split('#')[0]
    .split('?');
  const parts = path.split('/').filter(Boolean);
  const query = Object.fromEntries(new URLSearchParams(search));
  switch (parts[0]) {
    case 'calendar':
      return query['date'] ? { tab: 'calendar', segments: [], query } : null;
    case 'event':
      return parts[1] ? { tab: 'feed', segments: ['event', parts[parts.length - 1]] } : null;
    case 'chat':
      return parts[1] ? { chat: parts[1] } : null;
    case 'friends':
      if (!parts[1]) return null;
      if (parts[2] === 'memories') return { tab: 'social', segments: ['person', parts[1], 'memories'] };
      return {
        tab: 'social',
        segments: ['person', parts[1]],
        query: query['propose'] === '1' ? { propose: '1' } : undefined,
      };
    case 'communities':
      if (parts[1] === 'invite' && parts[2]) return { tab: 'social', segments: ['invitation', parts[2]] };
      return parts[1] ? { tab: 'social', segments: ['community', parts[1]] } : null;
    case 'preferences':
      return { tab: 'profile', segments: ['preferences'] };
    case 'call':
      return parts[1] ? { call: parts[1] } : null;
    default:
      return null;
  }
}
