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

/** What the form shows, by PO line */
export type CodingRows = Readonly<Record<string, CodingRow>>

/** What a line shows before anyone touches it: what is confirmed, else what is suggested */
function startOf(line: CodingStart): CodingRow {
  return {
    accountCode: line.accountCode ?? line.suggestion?.accountCode ?? null,
    costCenterId: line.costCenterId ?? line.budgetCostCenterId,
    reason: line.costCenterReason,
    incomeType: line.whtIncomeTypeCode ?? NO_WITHHOLDING,
  }
}

/**
 * What the form shows when it opens, kept from then on: a suggestion that moves later (another invoice date reads
 * another history) never changes a code the member has already looked at; the form warns that they differ instead.
 * Kept by PO line and not by invoice line: saving the quantities and prices writes the invoice's lines anew under new
 * ids (invoice.update), so a form that remembers the old ids finds nothing for the refreshed page's lines (NEW-147).
 */
export function openingRows(lines: readonly CodingStart[]): CodingRows {
  return Object.fromEntries(lines.map((l) => [l.poLineId, startOf(l)]))
}

/** The coding of a line; a PO line the form did not open with starts from the page */
export function codingRow(line: CodingStart, rows: CodingRows): CodingRow {
  return rows[line.poLineId] ?? startOf(line)
}

/** The rows with one line changed */
export function withEdit(rows: CodingRows, line: CodingStart, patch: Partial<CodingRow>): CodingRows {
  return { ...rows, [line.poLineId]: { ...codingRow(line, rows), ...patch } }
}
