/**
 * Pulls Jest's global describe/it/expect declarations into the program.
 *
 * Added as a reference rather than a `types` array in tsconfig.json: setting
 * `types` would disable automatic inclusion of every other @types package
 * (node, react, …) that the Expo build relies on.
 */
/// <reference types="jest" />
