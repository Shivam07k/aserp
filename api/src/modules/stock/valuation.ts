export type NegativeStockPolicy = 'Block' | 'Warn' | 'Allow';

export interface StockBalance {
  quantity: number;
  averageCost: number;
}

export interface StockMovement {
  direction: 'in' | 'out';
  quantity: number;
  rate?: number;
}

export interface StockMovementResult {
  balance: StockBalance;
  warning?: string;
}

export function applyStockMovement(
  current: StockBalance,
  movement: StockMovement,
  policy: NegativeStockPolicy,
): StockMovementResult {
  if (!Number.isFinite(current.quantity) || current.quantity < 0) throw new Error('Invalid stock quantity');
  if (!Number.isFinite(current.averageCost) || current.averageCost < 0) throw new Error('Invalid average cost');
  if (!Number.isFinite(movement.quantity) || movement.quantity <= 0) throw new Error('Movement quantity must be positive');

  if (movement.direction === 'out') {
    const nextQuantity = current.quantity - movement.quantity;
    if (nextQuantity < 0 && policy === 'Block') throw new Error('Insufficient stock');
    const result: StockMovementResult = {
      balance: { quantity: nextQuantity, averageCost: current.averageCost },
    };
    if (nextQuantity < 0 && policy === 'Warn') result.warning = 'Stock became negative';
    return result;
  }

  if (movement.rate === undefined || !Number.isFinite(movement.rate) || movement.rate < 0) {
    throw new Error('Inward movement rate must be non-negative');
  }
  const totalValue = current.quantity * current.averageCost + movement.quantity * movement.rate;
  const nextQuantity = current.quantity + movement.quantity;
  return { balance: { quantity: nextQuantity, averageCost: totalValue / nextQuantity } };
}
