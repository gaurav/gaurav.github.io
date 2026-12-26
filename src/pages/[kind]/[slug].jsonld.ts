// /<kind>/<slug>.jsonld: what the graph says about one thing.
import type { APIRoute } from 'astro';
import { allEntities } from '../../lib/model';
import type { Entity } from '../../lib/model';
import { entityJsonLd } from '../../lib/serialize';

export function getStaticPaths() {
  return allEntities().map((entity) => ({ params: { kind: entity.kind, slug: entity.slug }, props: { entity } }));
}

export const GET: APIRoute = async ({ props }) => {
  const entity = props.entity as Entity;
  const body = JSON.stringify(await entityJsonLd(entity.iri), null, 2);
  return new Response(body, { headers: { 'Content-Type': 'application/ld+json; charset=utf-8' } });
};
