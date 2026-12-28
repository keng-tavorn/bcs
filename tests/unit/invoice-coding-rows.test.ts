import { describe, expect, it } from 'vitest'
import { codingRow, openingRows, withEdit, type CodingStart } from '@/ui/ap/invoice/coding-rows'

// NEW-147: saving the quantities and prices of a draft writes its lines anew (invoice.update), so the refreshed page
// gives the coding form the same PO lines under new invoice line ids. The form keeps what was chosen, by PO line, and
// never meets a line it knows nothing of. The screen itself: tests/e2e/p1demo/09-invoice-upload.spec.ts (no reload
// between saving the price and confirming the coding).

type Line = CodingStart & { readonly id: string }
const line = (over: Partial<Line> = {}): Line => ({
  id: 'invoice-line-1', poLineId: 'po-line-1', accountCode: null, costCenterId: null, costCenterReason: '', whtIncomeTypeCode: null,
  budgetCostCenterId: 'cc-budget', suggestion: { accountCode: '510101' }, ...over,
})

describe('[FR-AP-108/AC1] the coding a line shows', () => {
  it('[FR-AP-108/AC1] starts with what was confirmed, else the suggestion and the budget line’s cost center', () => {
    expect(codingRow(line(), {})).toEqual({ accountCode: '510101', costCenterId: 'cc-budget', reason: '', incomeType: '-' })
    expect(codingRow(line({ accountCode: '520202', costCenterId: 'cc-2', costCenterReason: 'ย้ายงาน', whtIncomeTypeCode: 'SERVICE' }), {})).toEqual({ accountCode: '520202', costCenterId: 'cc-2', reason: 'ย้ายงาน', incomeType: 'SERVICE' })
    expect(codingRow(line({ suggestion: null }), {}).accountCode).toBeNull()
  })

  it('[FR-AP-108/AC1] keeps what the member chose when the lines come back under new ids', () => {
    const chosen = withEdit(withEdit(openingRows([line()]), line(), { accountCode: '520202' }), line(), { incomeType: 'RENT' })
    expect(codingRow(line({ id: 'invoice-line-9' }), chosen)).toEqual({ accountCode: '520202', costCenterId: 'cc-budget', reason: '', incomeType: 'RENT' })
  })

  it('[FR-AP-108/AC1] keeps the code it opened with when the suggestion changes later (another invoice date), touched or not', () => {
    const opened = openingRows([line()])
    const moved = line({ id: 'invoice-line-9', suggestion: { accountCode: '520202' } })
    expect(codingRow(moved, opened).accountCode).toBe('510101')
    expect(codingRow(moved, withEdit(opened, moved, { incomeType: 'RENT' }))).toMatchObject({ accountCode: '510101', incomeType: 'RENT' })
  })

  it('[FR-AP-108/AC1] a line the form did not open with starts from the page, and a change to one line leaves the others', () => {
    const chosen = withEdit(openingRows([line()]), line(), { accountCode: '520202' })
    const other = line({ id: 'invoice-line-2', poLineId: 'po-line-2' })
    expect(codingRow(other, chosen).accountCode).toBe('510101')
    expect(codingRow(other, withEdit(chosen, other, { reason: 'x' }))).toMatchObject({ accountCode: '510101', reason: 'x' })
    expect(codingRow(line(), withEdit(chosen, other, { reason: 'x' })).accountCode).toBe('520202')
  })
})
