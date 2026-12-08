// src/adapters/primary/http/read_order.ts
import { z } from "zod";

export const orderSchema = z.object({ id: z.string() });
