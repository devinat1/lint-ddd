// src/adapters/secondary/clock/wait.ts
export const wait = (run: (delayMs: number) => void): void => {
  run(250);
};
