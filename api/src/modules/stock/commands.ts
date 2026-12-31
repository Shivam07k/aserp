import { requireRight } from '../../auth/require-right.js';
import type { RequestPrincipal, RightPolicyResolver } from '../../auth/types.js';
import { applyStockMovement, type NegativeStockPolicy, type StockMovement } from './valuation.js';

export interface StockRepository {
  balance(companyId: string, itemId: string, godownId: string): Promise<{ quantity: number; averageCost: number }>;
  append(companyId: string, itemId: string, godownId: string, movement: StockMovement, averageCost: number, principal: RequestPrincipal): Promise<void>;
}

export function createStockService(repository: StockRepository, policies: RightPolicyResolver) {
  return {
    async post(principal: RequestPrincipal, itemId: string, godownId: string, movement: StockMovement, negativePolicy: NegativeStockPolicy) {
      requireRight(principal, 'stock', 'Add', policies);
      const current = await repository.balance(principal.company.id, itemId, godownId);
      const result = applyStockMovement(current, movement, negativePolicy);
      await repository.append(principal.company.id, itemId, godownId, movement, result.balance.averageCost, principal);
      return result;
    },
  };
}
