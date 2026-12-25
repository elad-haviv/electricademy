/**
 * A person who touches one phase and the earthed metalwork of an unearthed (IT) supply, 50 Hz.
 * The current returns through the capacitance between the live conductors and the metalwork, so the
 * source seen by the body is the phase voltage behind the capacitance of all the phases in parallel.
 * Insulation resistance is taken as perfect, and the neutral's own capacitance (which adds current) is left out.
 */
const OMEGA = 2 * Math.PI * 50;
export const PHASE_VOLTAGE = 230;
/** The usual round figure for calculations. The real impedance depends on voltage, skin and contact area. */
export const BODY_OHMS = 1000;

/** Current in mA with a solid connection between one phase and the metalwork; `microfarads` is per phase. */
export const firstFaultCurrent = (microfarads: number) => 3 * OMEGA * microfarads * 1e-6 * PHASE_VOLTAGE * 1000;

/** Current in mA through the body; `microfarads` is per phase. */
export const bodyCurrent = (microfarads: number) => (PHASE_VOLTAGE / Math.hypot(BODY_OHMS, 1 / (3 * OMEGA * microfarads * 1e-6))) * 1000;

/** Single-phase supply with neither conductor earthed: a solid connection of one of them, in mA. */
export const singlePhaseFaultCurrent = (microfarads: number) => OMEGA * microfarads * 1e-6 * PHASE_VOLTAGE * 1000;
