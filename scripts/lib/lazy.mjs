/**
 * A module loaded once, on first need (1.8.0). A dynamic `import()` breaks a cycle between files, but it is not free:
 * in a headless Chromium driving the world, each call cost the better part of a second even for a module already
 * loaded, and the use pipeline asked for four on every use — five seconds before an action's card posted. The promise
 * is kept, so every later call is a resolved one.
 */
export function lazy(loader) {
    let promise = null;
    return () => (promise ??= loader());
}
