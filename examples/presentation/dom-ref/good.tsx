// src/presentation/order_card.tsx
export const OrderCard = (): JSX.Element => {
  const node = useRef<HTMLDivElement>(null);

  return <div ref={node} />;
};
