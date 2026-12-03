/**
 * The one source of truth for the network fee of a sponsored payment. Every page, the README and the GO-LIVE plan
 * state these numbers; tests fail if any of them says something else.
 *
 * Measured on Concordium testnet, checked on CCDExplorer (the transaction page and the chain parameters of its block):
 *  - f37c09e9…  28 Nov 2026 07:52 UTC  5.079346 CCD  635 energy  (the paid run the homepage shows)
 *  - bf32ec8e…  26 Nov 2026 15:03 UTC  5.197665 CCD  635 energy  (the first paid admission)
 * The energy is the same; the CCD differs because the CCD price moved. Concordium prices energy in euros: the chain
 * parameter "EUR per energy" is 1/50,000, so 635 energy is always 635/50,000 = EUR 0.0127, whatever CCD trades at.
 */

export interface MeasuredFee {
  tx: string;
  at: string;
  microCcd: number;
  energy: number;
}

/** The featured measurement: the paid run the site and the README show. */
export const FEE: MeasuredFee = {
  tx: "f37c09e971e9d252cbdb78e8d5dbe380d8cf33de71c3fa0f52d00b5f96b3d7f9",
  at: "2026-11-28T07:52:37Z",
  microCcd: 5_079_346,
  energy: 635,
};

/** The first paid admission, same energy, an earlier CCD price. Kept so the history is stated once, in one place. */
export const FIRST_FEE: MeasuredFee = {
  tx: "bf32ec8e33fbf66b210673a57ac92266e31f75a92754bce77adac93a6713a989",
  at: "2026-11-26T15:03:08Z",
  microCcd: 5_197_665,
  energy: 635,
};

/** The chain parameter "EUR per energy" (numerator, denominator), read from the block of the featured payment. */
export const EURO_PER_ENERGY = { numerator: 1, denominator: 50_000 } as const;

export const eurOf = (energy: number) => (energy * EURO_PER_ENERGY.numerator) / EURO_PER_ENERGY.denominator;

/** "5.079346", the exact CCD of the featured payment. */
export const FEE_CCD_EXACT = (FEE.microCcd / 1e6).toFixed(6);
/** "5.08", for tight spaces. Same number, two decimals. */
export const FEE_CCD_SHORT = (FEE.microCcd / 1e6).toFixed(2);
/** "0.0127": euros, from the energy and the chain's EUR per energy, not from a CCD price. */
export const FEE_EUR = eurOf(FEE.energy).toFixed(4);
export const FIRST_FEE_CCD_EXACT = (FIRST_FEE.microCcd / 1e6).toFixed(6);

/** The sentence every surface uses: "5.079346 CCD (€0.0127, 635 energy)". */
export const FEE_PHRASE = `${FEE_CCD_EXACT} CCD (€${FEE_EUR}, ${FEE.energy} energy)`;
/** The short form for a label: "5.08 CCD (€0.0127)". */
export const FEE_SHORT_PHRASE = `${FEE_CCD_SHORT} CCD (€${FEE_EUR})`;

/** Euros for n sponsored admissions at the measured energy, to the cent: 5,000 admissions is "63.50". */
export const eurForAdmissions = (n: number) => (eurOf(FEE.energy) * n).toFixed(2);
