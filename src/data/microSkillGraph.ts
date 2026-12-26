/**
 * Backward-compatible 42-KC Atomic Micro-Skill Graph barrel.
 *
 * Eager `/` Home and mastery-scoring paths should import lightweight metadata from
 * `./rustKcIndex.ts`, while lazy Rust CodeLab / Mastery / Guide chunks import
 * full academic prose from `./rustKcGraphData.ts`.
 */
export * from './rustKcGraphData.ts';
