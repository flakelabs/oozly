// Injected only into the optional comparison bundle for both libraries.
// Each observer runs outside the lab's draw callback on the same frame clock.
let time = 0,
  callbacks = 0;
export function takeCallbacks() {
  const n = callbacks;
  callbacks = 0;
  return n;
}
export function requestAnimationFrame(callback) {
  return window.requestAnimationFrame((timestamp) => {
    callbacks++;
    const start = performance.now();
    try {
      callback(timestamp);
    } finally {
      time += performance.now() - start;
    }
  });
}
export function takeTime() {
  const total = time;
  time = 0;
  return total;
}
