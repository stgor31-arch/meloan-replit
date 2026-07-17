export interface LoanAuditEvent { id: string; loanId: string; type: string; data: unknown; createdAt: Date }
export interface AppendOnlyAuditRepository {
  append(data: { loanId: string; type: string; data: Record<string, unknown> }): Promise<unknown>;
  list(loanId: string): Promise<LoanAuditEvent[]>;
}
export class AuditService {
  constructor(private readonly repository: AppendOnlyAuditRepository) {}
  append(loanId: string, type: string, data: Record<string, unknown>) { return this.repository.append({ loanId, type, data }); }
  timeline(loanId: string) { return this.repository.list(loanId); }
}
