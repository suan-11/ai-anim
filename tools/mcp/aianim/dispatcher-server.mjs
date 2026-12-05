// Only the dispatcher session is provisioned with this stdio endpoint.
await import('./server.mjs').then(({ serve }) => serve({ dispatcher: true }));
