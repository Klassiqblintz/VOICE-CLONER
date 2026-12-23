process.on('uncaughtException', (err) => {
  try {
    process.stderr.write('=== UNCAUGHT ===\\n' + (err && err.stack || err) + '\\n=== END ===\\n');
  } catch (_) {}
  process.exit(1);
});
