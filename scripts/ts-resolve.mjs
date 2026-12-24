/**
 * Lets Node run the app's TypeScript modules during prerender.
 * Vite resolves extensionless imports; Node's strip-types loader does not.
 */
export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error ? error.code : "";
    const canRetry =
      (code === "ERR_MODULE_NOT_FOUND" ||
        code === "ERR_UNSUPPORTED_DIR_IMPORT") &&
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !specifier.endsWith(".ts") &&
      !specifier.endsWith(".tsx") &&
      !specifier.endsWith(".json") &&
      !specifier.endsWith(".mjs") &&
      !specifier.endsWith(".js");
    if (!canRetry) throw error;
    if (code === "ERR_UNSUPPORTED_DIR_IMPORT") {
      return nextResolve(`${specifier}/index.ts`, context);
    }
    try {
      return await nextResolve(`${specifier}.ts`, context);
    } catch {
      return nextResolve(`${specifier}/index.ts`, context);
    }
  }
}
