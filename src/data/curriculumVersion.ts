/**
 * Monotonic curriculum schema version.
 *
 * - v1: Original 8-lesson Rust Reference Ch. 8 & 10 curriculum (Lessons 1–8)
 * - v2: Added 4-lesson IEEE Std 754-2019 Clause 3 track at Lessons 9–12
 * - v3: Reorganized into 3 progressive tracks (Track I Core Types L1–5, Track II Ops & Bits L6–10,
 *       Track III IEEE 754 L11–14), inserted bit-level bridge lessons at L9–10
 * - v4: Mandatory Deep Mastery Gates & Cumulative 1..K Synthesis progression
 */
export const CURRICULUM_VERSION = 4;

export const CURRICULUM_VERSION_LABEL = 'v4 · Mandatory Mastery Gates';
