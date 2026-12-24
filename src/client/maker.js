import { MAKER } from '../shared/options.js';
import { h, icon } from './dom.js';

export const INSTAGRAM = '<rect x="3.500" y="3.500" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".6" fill="currentColor"/>';

/** Who made the site, shown at the foot of its pages. */
export const maker = () => h('footer', { class: 'credit', dir: 'ltr' }, h('p', {}, `© ${MAKER.year} ${MAKER.name}`),
  h('a', { href: MAKER.url, target: '_blank', rel: 'noopener', 'aria-label': `Instagram ${MAKER.handle}` }, h('span', {}, icon(INSTAGRAM, 16), MAKER.handle)));
