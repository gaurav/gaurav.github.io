import type { Alternate } from '../layouts/Base.astro';
import type { Entity } from './model';

/** The Turtle, JSON-LD and Markdown twins of an entity's page. */
export function entityAlternates(entity: Entity): Alternate[] {
  const stem = `/${entity.kind}/${entity.slug}`;
  return [
    { type: 'text/turtle', href: `${stem}.ttl`, title: 'Turtle' },
    { type: 'application/ld+json', href: `${stem}.jsonld`, title: 'JSON-LD' },
    { type: 'text/markdown', href: `${stem}.md`, title: 'Markdown' },
  ];
}
