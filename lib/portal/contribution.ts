export type EntityFinance = {
  id: string;
  name: string;
  channel: string;
  campaign: string;
  tax: number;
  accounting: number;
  contractor: number;
  costs: number;
  monthlyTax: number;
  monthlyAccounting: number;
  outstanding: number;
};

export function contribution(
  row: Pick<EntityFinance, "tax" | "accounting" | "contractor" | "costs">,
) {
  const collected = row.tax + row.accounting;
  const margin = collected - row.contractor - row.costs;
  return {
    collected,
    margin,
    percent: collected > 0 ? margin / collected : null,
  };
}

export function financeTotals(rows: EntityFinance[]) {
  const totals = {
    tax: 0,
    accounting: 0,
    contractor: 0,
    costs: 0,
    monthlyTax: 0,
    monthlyAccounting: 0,
    outstanding: 0,
  };
  for (const row of rows) {
    totals.tax += row.tax;
    totals.accounting += row.accounting;
    totals.contractor += row.contractor;
    totals.costs += row.costs;
    totals.monthlyTax += row.monthlyTax;
    totals.monthlyAccounting += row.monthlyAccounting;
    totals.outstanding += row.outstanding;
  }
  return totals;
}
