import type { Config } from './config.ts';
import { randomNodeId, shuffle } from './random.ts';
import { chunk, placeholders, type SubmissionRow } from './store.ts';

interface GraphRow {
  twin_code: string;
  closest_code: string | null;
  show_code: number;
  top_build_genre: string;
  twinsies_code: string | null;
}

const GRAPH_COLUMNS = 'twin_code, closest_code, show_code, top_build_genre, twinsies_code';

export interface Constellation {
  size: number;
  truncated: boolean;
  nodes: { id: string; twinCode: string | null; topBuildGenre: string; isYou: boolean }[];
  edges: { from: string; to: string; type: 'closest' | 'twinsies' }[];
}

async function fetchRows(
  db: D1Database,
  column: 'twin_code' | 'closest_code',
  codes: string[]
): Promise<GraphRow[]> {
  const rows: GraphRow[] = [];
  for (const codeChunk of chunk(codes)) {
    const { results } = await db
      .prepare(`SELECT ${GRAPH_COLUMNS} FROM submissions WHERE ${column} IN (${placeholders(codeChunk.length)})`)
      .bind(...codeChunk)
      .all<GraphRow>();
    rows.push(...results);
  }
  return rows;
}

export async function buildConstellation(db: D1Database, config: Config, caller: SubmissionRow): Promise<Constellation> {
  const maxNodes = Math.max(config.constellationMaxNodes, 1);
  const visited = new Map<string, GraphRow>();
  visited.set(caller.twin_code, {
    twin_code: caller.twin_code,
    closest_code: caller.closest_code,
    show_code: caller.show_code,
    top_build_genre: caller.top_build_genre,
    twinsies_code: caller.twinsies_code
  });
  let frontier = [visited.get(caller.twin_code)!];
  let truncated = false;

  while (frontier.length > 0) {
    const frontierCodes = frontier.map((node) => node.twin_code);
    const outgoingCodes = frontier
      .map((node) => node.closest_code)
      .filter((code): code is string => code !== null && !visited.has(code));
    const [incomingRows, outgoingRows] = await Promise.all([
      fetchRows(db, 'closest_code', frontierCodes),
      fetchRows(db, 'twin_code', outgoingCodes)
    ]);
    const incomingByTarget = new Map<string, GraphRow[]>();
    for (const row of incomingRows) {
      const list = incomingByTarget.get(row.closest_code!) ?? [];
      list.push(row);
      incomingByTarget.set(row.closest_code!, list);
    }
    const outgoingByCode = new Map(outgoingRows.map((row) => [row.twin_code, row]));

    const next: GraphRow[] = [];
    for (const node of frontier) {
      const outgoing = node.closest_code ? outgoingByCode.get(node.closest_code) : undefined;
      const neighbours = [...(outgoing ? [outgoing] : []), ...(incomingByTarget.get(node.twin_code) ?? [])];
      for (const neighbour of neighbours) {
        if (visited.has(neighbour.twin_code)) continue;
        if (visited.size >= maxNodes) {
          truncated = true;
          continue;
        }
        visited.set(neighbour.twin_code, neighbour);
        next.push(neighbour);
      }
    }
    frontier = next;
  }

  const idByCode = new Map<string, string>();
  for (const code of visited.keys()) idByCode.set(code, randomNodeId());

  const nodes = shuffle(
    [...visited.values()].map((row) => {
      const isYou = row.twin_code === caller.twin_code;
      return {
        id: idByCode.get(row.twin_code)!,
        twinCode: isYou || row.show_code === 1 ? row.twin_code : null,
        topBuildGenre: row.top_build_genre,
        isYou
      };
    })
  );

  const edges: Constellation['edges'] = [];
  for (const row of visited.values()) {
    const from = idByCode.get(row.twin_code)!;
    const closestId = row.closest_code ? idByCode.get(row.closest_code) : undefined;
    if (closestId) edges.push({ from, to: closestId, type: 'closest' });
    const partnerId = row.twinsies_code ? idByCode.get(row.twinsies_code) : undefined;
    // Each locked pair is emitted once, from the member with the smaller code.
    if (partnerId && row.twinsies_code && row.twin_code < row.twinsies_code) {
      edges.push({ from, to: partnerId, type: 'twinsies' });
    }
  }
  return { size: nodes.length, truncated, nodes, edges };
}
