export type ImportGraph = ReadonlyMap<string, Iterable<string>>;

function findCyclePath(component: string[], graph: Map<string, Set<string>>): string[] | null {
  const members = new Set(component);
  const start = component[0];
  if (!start) return null;
  if (graph.get(start)?.has(start)) return [start, start];

  function visit(current: string, pathSoFar: string[], visited: Set<string>): string[] | null {
    for (const next of [...(graph.get(current) ?? [])].filter((item) => members.has(item)).sort()) {
      if (next === start) return [...pathSoFar, start];
      if (visited.has(next)) continue;
      const result = visit(next, [...pathSoFar, next], new Set([...visited, next]));
      if (result) return result;
    }
    return null;
  }

  return visit(start, [start], new Set([start]));
}

/** Returns one deterministic cycle path per strongly connected component. */
export function findImportCycles(input: ImportGraph): string[][] {
  const graph = new Map<string, Set<string>>();
  for (const [node, edges] of input) graph.set(node, new Set(edges));
  const nodes = new Set(graph.keys());
  for (const edges of graph.values()) for (const edge of edges) nodes.add(edge);
  for (const node of nodes) if (!graph.has(node)) graph.set(node, new Set());

  let nextIndex = 0;
  const indexByNode = new Map<string, number>();
  const lowLinkByNode = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const components: string[][] = [];

  function connect(node: string): void {
    indexByNode.set(node, nextIndex);
    lowLinkByNode.set(node, nextIndex++);
    stack.push(node);
    onStack.add(node);

    for (const neighbor of [...(graph.get(node) ?? [])].sort()) {
      if (!indexByNode.has(neighbor)) {
        connect(neighbor);
        lowLinkByNode.set(node, Math.min(lowLinkByNode.get(node)!, lowLinkByNode.get(neighbor)!));
      } else if (onStack.has(neighbor)) {
        lowLinkByNode.set(node, Math.min(lowLinkByNode.get(node)!, indexByNode.get(neighbor)!));
      }
    }

    if (lowLinkByNode.get(node) !== indexByNode.get(node)) return;
    const component: string[] = [];
    let member: string | undefined;
    do {
      member = stack.pop();
      if (member === undefined) break;
      onStack.delete(member);
      component.push(member);
    } while (member !== node);
    components.push(component.sort());
  }

  for (const node of [...nodes].sort()) if (!indexByNode.has(node)) connect(node);

  return components
    .filter((component) => component.length > 1 || graph.get(component[0])?.has(component[0]))
    .map((component) => findCyclePath(component, graph))
    .filter((cycle): cycle is string[] => cycle !== null)
    .sort((left, right) => left.join('\0').localeCompare(right.join('\0')));
}
