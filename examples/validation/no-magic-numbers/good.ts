// src/adapters/secondary/clock/wait.ts
const retryDelayMs = 250;

export const wait = (run: (delayMs: number) => void): void => {
  run(retryDelayMs);
};
