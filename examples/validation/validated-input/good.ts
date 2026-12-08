// src/adapters/primary/http/read_order.ts
import { orderSchema } from "./order.generated.ts";

export const readOrder = (text: string): { id: string } => orderSchema.parse(JSON.parse(text));
