// /<kind>/<slug>.md: what the graph says about one thing.
import type { APIRoute } from 'astro';
import { allEntities } from '../../lib/model';
import type { Entity } from '../../lib/model';
import { docFor, docToMarkdown } from '../../lib/text';

export function getStaticPaths() {
  return allEntities().map((entity) => ({ params: { kind: entity.kind, slug: entity.slug }, props: { entity } }));
}

export const GET: APIRoute = async ({ props, site }) => {
  const entity = props.entity as Entity;
  const body = docToMarkdown(docFor(entity), site!.href);
  return new Response(body, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
