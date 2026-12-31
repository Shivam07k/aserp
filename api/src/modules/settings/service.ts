import { resolveSetting, type SettingDefinition, type ScopedSettingValue } from './settings-resolution.js';
import { requireRight } from '../../auth/require-right.js';
import type { RequestPrincipal, RightPolicyResolver } from '../../auth/types.js';

export interface SettingDefinitionRecord extends SettingDefinition {
  label: string;
  valueType: 'boolean' | 'integer' | 'decimal' | 'text' | 'date' | 'json';
  helpText: string;
}

export interface SettingsRepository {
  definitions(companyId: string, key?: string): Promise<SettingDefinitionRecord[]>;
  values(companyId: string, key: string, principal: RequestPrincipal): Promise<ScopedSettingValue[]>;
  save(companyId: string, key: string, value: unknown, principal: RequestPrincipal): Promise<void>;
}

export interface ResolvedSettingResponse {
  key: string;
  value: unknown;
  source: 'company' | 'role' | 'user';
  label: string;
  valueType: SettingDefinitionRecord['valueType'];
  helpText: string;
}

export function createSettingsService(repository: SettingsRepository, policies: RightPolicyResolver) {
  return {
    async list(principal: RequestPrincipal, key?: string): Promise<ResolvedSettingResponse[]> {
      requireRight(principal, 'settings', 'View', policies);
      const definitions = await repository.definitions(principal.company.id, key);
      const resolved: ResolvedSettingResponse[] = [];
      for (const definition of definitions) {
        const setting = resolveSetting(definition, await repository.values(principal.company.id, definition.key, principal));
        if (setting) resolved.push({ ...setting, label: definition.label, valueType: definition.valueType, helpText: definition.helpText });
      }
      return resolved;
    },

    async update(principal: RequestPrincipal, key: string, value: unknown): Promise<void> {
      requireRight(principal, 'settings', 'Edit', policies);
      const definitions = await repository.definitions(principal.company.id, key);
      const definition = definitions.find((candidate) => candidate.key === key);
      if (!definition) throw new Error(`Unknown setting ${key}`);
      if (!definition.validate(value)) throw new Error(`Invalid value for setting ${key}`);
      await repository.save(principal.company.id, key, value, principal);
    },
  };
}
