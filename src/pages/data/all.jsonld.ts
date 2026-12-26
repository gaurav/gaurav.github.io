// /data/all.jsonld: the whole knowledge graph.
import type { APIRoute } from 'astro';
import { toJsonLd } from '../../lib/serialize';

export const GET: APIRoute = async () =>
  new Response(JSON.stringify(await toJsonLd(), null, 2), {
    headers: { 'Content-Type': 'application/ld+json; charset=utf-8' },
  });
