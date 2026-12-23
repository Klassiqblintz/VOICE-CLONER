// Fix process.execPath on Android (it's the linker, not node binary)
if (process.argv0 && process.execPath !== process.argv0) {
  Object.defineProperty(process, 'execPath', {
    value: process.argv0,
    writable: false,
    configurable: true
  });
}
