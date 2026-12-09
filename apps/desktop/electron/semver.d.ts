// Minimal ambient types for the subset of semver used by the profile installer.
// semver@7 ships no bundled types and @types/semver is not a workspace dep.
declare module "semver" {
  interface SemVerOptions {
    includePrerelease?: boolean;
    loose?: boolean;
  }
  function satisfies(
    version: string,
    range: string,
    options?: SemVerOptions,
  ): boolean;
  function validRange(range: string, options?: SemVerOptions): string | null;
  function valid(version: string, options?: SemVerOptions): string | null;
  function gt(a: string, b: string, options?: SemVerOptions): boolean;
  const semver: {
    satisfies: typeof satisfies;
    validRange: typeof validRange;
    valid: typeof valid;
    gt: typeof gt;
  };
  export default semver;
}
