export const MAX_VERSIONS = 20;

/** A, B, C, … T (até 20 versões). */
export const versionLabel = (i: number) => String.fromCharCode(65 + i);

export const newSeed = () => Math.floor(Math.random() * 2_147_483_647);
