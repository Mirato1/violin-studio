// Lets Node run the app's TypeScript modules directly: Node strips the types itself,
// this only resolves the extensionless relative imports ("./source") that the bundler normally handles.
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (error) {
    if (!specifier.startsWith(".")) throw error;
    return next(`${specifier}.ts`, context);
  }
}
