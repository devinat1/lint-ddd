// src/application/read_order.ts
type LoadResult = { readonly ok: true; readonly value: string } | { readonly ok: false };

export const read = ({ value }: { value: string }): LoadResult => ({ ok: true, value });
