import { articleFeed } from '../../utils/articleFeed';

export function GET({ site }: { site: URL }) {
  return articleFeed('fr', site);
}
