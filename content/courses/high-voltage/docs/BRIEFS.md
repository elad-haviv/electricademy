# Chapter briefs

Facts and limits a writer needs beyond the syllabus. Statuses are in `/mnt/project-files/hv-course/NOTES.md`; read it in full before writing.

## All chapters
- Computed values (checked in code): `1600 kVA` = `42.0 A` at `22 kV`, `2309 A` at `400 V`. Fault at the intake `9.19 kA` (350 MVA). Behind T1 at `400 V`: `35.8 kA` (network included), seen as `650 A` on the `22 kV` side. T1 and T2 in parallel: `66.8 kA`. Plant load `2900 kVA` = `76.1 A`. Earth potential rise `300 A × 0.8 Ω = 240 V`. All settings, the neutral method and the network fault level are fictional: say so where used.
- Event facts: 12.3.2026 J03 tripped `640 A`, `0.29 s`, on the 51 element (`60 A`, SI, TMS `0.1`): a current like that points at a fault on or near the `400 V` side of T1. 4.6 second interlock key for J04. 21.7 T1 oil `92°C`, load 80%, air `38°C`. 9.9 acetylene in T2 oil 0 → `12 ppm`. 2.11 DC `96 V` instead of `110 V`, faulty charger.
- Do not decide the cause of an event beyond this. A chapter that needs a root cause invents one and reports it.

## Chapter 1
- Verified: licence regulation 28 (workplace-bound, the type of work written in the licence, four documents for HV operation), ministry procedure (the plant applies; theory may be online, practical training and exams may not). Regulations 11(3), 13(3), 15(3), 17(3), 19(3): HV work by other licence holders. Read `licenses.txt`.
- Say plainly that the course gives no licence. Mistake to use: "עשיתי קורס, אז מותר לי".

## Chapter 2
- Rescue: keep away, call for disconnection and emergency services, approach only after disconnection is confirmed. In Israel: מד״א 101, כבאות 102, משטרה 100. First aid content only at the level of "call, and those trained act"; no treatment protocol without a cited official source.
- Step voltage: leave with small steps or feet together is common public advice; tag as practice with a source.

## Chapter 3
- Verified (`live-work.txt`), DL/DV in cm: `12.6 kV` 26/126 · `22 kV` 41/141 · `33 kV` 56/156. No row for 13 kV and no interpolation. Barrier distances reg. 13(ב): 6/11/16. HV live work needs a team of 3 and written instructions of a חשמלאי־מהנדס. HV gloves every 6 months, sticks every two years; read the table for the rest.
- Segment 3.5 is a short overview of the order (ניתוק, נעילה, בדיקה, הארקה, תיחום), pointing at chapter 14.

## Chapter 4
- Board C: fed from T3 through its main breaker, with a `500 kVA` generator and a changeover. Generator start on loss of supply is the trap: disconnect and lock both.

## Chapter 5
- Formulas: I = S / (√3·U); Ik ≈ In / (Uk/100) for an infinite network. Show the difference between the infinite-network result for T1 (`38.5 kA`) and the value with the network (`35.8 kA`).

## Chapter 6–7
- A disconnector does not break load current. An open breaker is not a visible isolating gap: a withdrawable breaker gives one when racked out. SF6: pressure limits only "לפי הוראות היצרן"; on a low-gas alarm the operator does not operate the device and calls the responsible person. SF6 is a strong greenhouse gas and heavier than air (find a public source).
- J04 key: a second key defeats the interlock. Best move: stop, take it out of use, report, find how it was made.

## Chapter 8
- `92°C` is judged against the maker's alarm and trip values and against past readings at similar load and air. Do not state limits as standard values.

## Chapter 9
- Verified (`hv-cables.txt`): depth 70/90/100 cm (reg. 24, read which case each fits); bending 12D/15D absent maker instructions (reg. 7); test before energising (32); dangerous cable (33(ב)). A disconnected cable keeps charge until it is discharged and earthed.

## Chapter 10
- Never open a CT secondary under load; never short a VT secondary. J03 CT is `75/1`, J01 `150/1`.

## Chapter 11
- Touch and step limits depend on duration and standards nobody here has read: teach the calculation of the rise and who decides, not a pass limit.

## Chapter 12
- IEC standard inverse: t = TMS × 0.14 / ((I/Is)^0.02 − 1). With `60 A`, TMS `0.1`, `640 A` → about `0.29 s`. J01: 51 `130 A`, TMS `0.2`; 50 `2000 A`/`0.3 s`; 51N `15 A`/`0.8 s`. J03: 50 `900 A`; 51N `5 A`/`0.3 s`. All fictional. J05 fuses `63 A`.

## Chapter 13
- A breaker whose trip circuit has no supply does not open on a fault. `96 V` of `110 V` is 87%. Whether that is enough is decided by the maker's data; the decision taught is: report at once, restore charging, do not switch unless needed, tell נועה.

## Chapter 14
- Regulation 8 (see AUTHORING 0). Items to fold in: written order; visible isolation from every source; lock and sign; tester suited to the voltage, checked before and after; short and earth all phases, and the neutral on LV; earth end first; stored cable charge; supervision; written notice before restoring. The review's points are already in the existing segment and practice.

## Chapter 15
- Return order: work closed and permit returned in writing, people and tools out, portable earths removed and counted, locks removed by their owner, insulation check if called for, then energise from the HV side with the LV breaker open, check voltage, transfer load with Q-AB open before Q2 closes (2-of-3 interlock). Teach as the plant's example, not a general program.

## Chapter 16
- Acetylene in oil points at arcing or very high temperature; a rise from 0 calls for a repeat sample and an engineer's decision. No numeric limits unless a public source is cited.

## Chapter 17
- No re-close before the cause is known. Fire: call 102, disconnect remotely if possible, do not enter smoke, no water near live equipment.

## Chapter 18
- Uses only the artefacts of earlier chapters. The final exam's unseen site: a food-storage plant at `22 kV` with other names, transformers, settings and events.
