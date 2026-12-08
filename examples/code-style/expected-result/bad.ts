// src/application/read_order.ts
export const read = (): string => {
  try {
    return "ok";
  } catch (error) {
    return error instanceof Error ? error.message : "failed";
  }
};
