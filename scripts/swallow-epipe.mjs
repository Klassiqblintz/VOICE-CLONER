process.on('uncaughtException', (err) => {
  if (err && err.code === 'EPIPE') {
    return;
  }
  process.emitWarning('uncaughtException re-thrown', err);
});
