import type { OutputChunk, Plugin } from 'vite';
import { findImportCycles } from './doctor/cycleGraph.ts';

export function findChunkImportCycles(chunks: readonly Pick<OutputChunk, 'fileName' | 'imports'>[]): string[][] {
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
      const chunks = Object.values(bundle).filter((item): item is OutputChunk => item.type === 'chunk');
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
