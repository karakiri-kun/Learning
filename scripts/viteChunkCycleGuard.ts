import type { Plugin } from 'vite';
import { findImportCycles } from './doctor/cycleGraph.ts';

type ChunkImportNode = { fileName: string; imports: readonly string[] };

export function findChunkImportCycles(chunks: readonly ChunkImportNode[]): string[][] {
  const chunkNames = new Set(chunks.map((chunk) => chunk.fileName));
  const graph = new Map<string, Set<string>>();
  for (const chunk of chunks) {
    graph.set(chunk.fileName, new Set(chunk.imports.filter((name) => chunkNames.has(name))));
  }
  return findImportCycles(graph);
}

/** Fails production builds when emitted static chunk imports contain a cycle. */
export function circularChunkImportGuard(): Plugin {
  return {
    name: 'circular-chunk-import-guard',
    generateBundle(_options, bundle) {
      const chunks = Object.values(bundle).flatMap((item) =>
        item.type === 'chunk' ? [{ fileName: item.fileName, imports: item.imports }] : []
      );
      const cycles = findChunkImportCycles(chunks);
      if (cycles.length > 0) {
        throw new Error(
          'Circular static imports between emitted JavaScript chunks:\n' +
            cycles.map((cycle) => '  ' + cycle.join(' -> ')).join('\n')
        );
      }
    },
  };
}
