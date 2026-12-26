// /<kind>/<slug>.ttl: what the graph says about one thing.
import type { APIRoute } from 'astro';
import { allEntities } from '../../lib/model';
import type { Entity } from '../../lib/model';
import { entityTurtle } from '../../lib/serialize';

export function getStaticPaths() {
  return allEntities().map((entity) => ({ params: { kind: entity.kind, slug: entity.slug }, props: { entity } }));
}

export const GET: APIRoute = async ({ props }) => {
  const entity = props.entity as Entity;
  const body = await entityTurtle(entity.iri);
  return new Response(body, { headers: { 'Content-Type': 'text/turtle; charset=utf-8' } });
};
