// Firefox in Playwright can route even loopback fixture requests through the
// system proxy. Restore Firefox's direct localhost path for local test servers.
export function launchLoopbackBrowser(engine, options = {}) {
  if (engine.name() !== 'firefox') return engine.launch(options);
  return engine.launch({
    ...options,
    firefoxUserPrefs: {
      ...options.firefoxUserPrefs,
      'network.proxy.allow_hijacking_localhost': false,
    },
  });
}
