export type SettingScope = 'company' | 'role' | 'user';

export interface SettingDefinition {
  key: string;
  validate(value: unknown): boolean;
}

export interface ScopedSettingValue {
  scope: SettingScope;
  value: unknown;
}

export interface ResolvedSetting<T> {
  key: string;
  value: T;
  source: SettingScope;
}

const precedence: readonly SettingScope[] = ['user', 'role', 'company'];

export function resolveSetting<T>(
  definition: SettingDefinition,
  values: readonly ScopedSettingValue[],
): ResolvedSetting<T> | undefined {
  for (const scope of precedence) {
    const match = values.find((candidate) => candidate.scope === scope);
    if (!match) continue;
    if (!definition.validate(match.value)) {
      throw new Error(`Invalid value for setting ${definition.key}`);
    }
    return { key: definition.key, value: match.value as T, source: scope };
  }
  return undefined;
}
