import { NO_WITHHOLDING } from './coding-values'

/** What a line's coding starts from: what is confirmed, else what is suggested */
export interface CodingStart {
  /** The PO line the invoice line bills: once per invoice (BR-MATCH-05), and the same after the lines are saved again */
  readonly poLineId: string
  readonly accountCode: string | null
  readonly costCenterId: string | null
  readonly costCenterReason: string
  readonly whtIncomeTypeCode: string | null
  readonly budgetCostCenterId: string
  readonly suggestion: { readonly accountCode: string | null } | null
}

/** One line's coding as the form shows it */
export interface CodingRow {
  readonly accountCode: string | null
  readonly costCenterId: string
  readonly reason: string
  readonly incomeType: string
}

/** What the member changed, by PO line; a line not in it shows what the page says of it */
export type CodingEdits = Readonly<Record<string, Partial<CodingRow>>>

/**
 * The coding of a line: the page's value with the member's changes over it. The changes are kept by PO line and not by
 * invoice line: saving the quantities and prices writes the invoice's lines anew under new ids (invoice.update), so a
 * form that remembers the old ids finds nothing for the lines the refreshed page brings (NEW-147).
 */
export function codingRow(line: CodingStart, edits: CodingEdits): CodingRow {
  return {
    accountCode: line.accountCode ?? line.suggestion?.accountCode ?? null,
    costCenterId: line.costCenterId ?? line.budgetCostCenterId,
    reason: line.costCenterReason,
    incomeType: line.whtIncomeTypeCode ?? NO_WITHHOLDING,
    ...edits[line.poLineId],
  }
}

/** The member's changes with one more */
export function withEdit(edits: CodingEdits, poLineId: string, patch: Partial<CodingRow>): CodingEdits {
  return { ...edits, [poLineId]: { ...edits[poLineId], ...patch } }
}
