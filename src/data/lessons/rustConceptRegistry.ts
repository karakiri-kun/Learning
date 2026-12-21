import type { ModuleConceptSequence } from '../../components/math/conceptEngine/types';
import { RUST_1_TO_7_CONCEPTS } from './rust1To7Concepts';
import { RUST_8_TO_14_CONCEPTS } from './rust8To14Concepts';

export const RUST_CONCEPT_SEQUENCE_REGISTRY: readonly ModuleConceptSequence[] = [
  ...RUST_1_TO_7_CONCEPTS,
  ...RUST_8_TO_14_CONCEPTS,
];

const RUST_SEQUENCE_BY_MODULE = new Map<string, ModuleConceptSequence>(
  RUST_CONCEPT_SEQUENCE_REGISTRY.map((seq) => [seq.moduleId, seq])
);

export function getConceptSequenceForRustLesson(lessonId: number): ModuleConceptSequence | null {
  return RUST_SEQUENCE_BY_MODULE.get(`rust-${lessonId}`) ?? null;
}
