export type VerifiedToken = {
  subject: string;
};

export type ActiveUser = {
  id: string;
  username: string;
  displayName: string;
  active: boolean;
};

export type CompanyContext = {
  id: string;
  name: string;
  jurisdictionCode: string;
  baseCurrencyCode: string;
  timezone: string;
  financialYearProfile: string;
  taxRegistrationId: string;
};

export type SessionEnvelope = {
  user: Pick<ActiveUser, 'id' | 'username' | 'displayName'>;
  company: CompanyContext;
  rightsVersion: string;
};

export interface TokenVerifier {
  verify(token: string): Promise<VerifiedToken>;
}

export interface ErpUserResolver {
  resolveFresh(subject: string): Promise<ActiveUser | null>;
}

export interface CompanyContextResolver {
  resolveSingle(user: ActiveUser): Promise<CompanyContext | null>;
}

export interface RightsVersionProvider {
  current(): string;
}

export interface RightsResolver {
  resolve(principal: RequestPrincipal): Promise<ReadonlySet<string>>;
}

export type AuthDependencies = {
  tokenVerifier: TokenVerifier;
  userResolver: ErpUserResolver;
  companyResolver: CompanyContextResolver;
  rightsVersionProvider: RightsVersionProvider;
  rightsResolver?: RightsResolver;
};

export type RightAction = 'View' | 'Add' | 'Edit' | 'Cancel' | 'Approve' | 'Print' | 'Export';

export interface RightPolicyResolver {
  allows(principal: RequestPrincipal, resource: string, action: RightAction): boolean;
  allowedFields(principal: RequestPrincipal, resource: string): ReadonlySet<string>;
}

export type RequestPrincipal = {
  requestId: string;
  token: VerifiedToken;
  user: ActiveUser;
  company: CompanyContext;
  rights?: ReadonlySet<string>;
};
