// /data/all.ttl: the whole knowledge graph.
import type { APIRoute } from 'astro';
import { toTurtle } from '../../lib/serialize';

export const GET: APIRoute = async () =>
  new Response(await toTurtle(), { headers: { 'Content-Type': 'text/turtle; charset=utf-8' } });
