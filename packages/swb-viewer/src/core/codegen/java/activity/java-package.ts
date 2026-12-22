/** The full names of several classes from the same package. */
export function inPackage(packageName: string, ...classNames: string[]): string[] {
  return classNames.map((className) => `${packageName}.${className}`);
}
