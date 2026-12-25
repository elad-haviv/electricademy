# Syllabus

מערכות מתח גבוה: תפעול, מיתוג ובטיחות · 18 chapters in 5 parts · about 20–22 hours. Every chapter has 5 segments (4–6 allowed). The companion plant is גלעד־פלסט (`content/case.js`).

## Part א · יסודות ובטיחות

### 1. המתקן, הרישוי וגבולות האחריות
- **Objectives:** to walk the plant from the utility connection to the LV boards and name each part; to decide who may do a given task by licence and authorisation; to mark where the utility's responsibility ends; to explain what this course does and does not give.
- **Segments:** 1.1 הסיור: מהכניסה ועד הלוחות · 1.2 מהו מתח גבוה, ולמה מפעל מקבל אותו · 1.3 חשמלאי־מסוייג: מה הרישיון מתיר ואיך מקבלים אותו · 1.4 גבול האחריות מול חברת החשמל ומול קבלנים · 1.5 מתי עוצרים ולמי מדווחים
- **Practice:** `sorter`: tasks at גלעד־פלסט into דנה / נועה / חברת החשמל / אף אחד בלי היתר.
- **Case artefact:** טבלת תפקידים והרשאות. **Also:** the 10-item diagnostic.

### 2. הסכנות ותגובה ראשונה לנפגע
- **Objectives:** to recognise shock, flashover without touch, arc, step and touch voltage in a situation; to choose the first action when someone is hurt near HV; to keep others out.
- **Segments:** 2.1 הלם והבזק בלי מגע · 2.2 קשת חשמלית: חום, לחץ ורסיסים · 2.3 מתח צעד ומתח מגע · 2.4 נפגע ליד מתח גבוה: לא מתקרבים לפני ניתוק מאושר · 2.5 שמן, גז ועשן: סכנות נלוות
- **Practice:** `scenario`: a contractor collapses at the cable box of J04.
- **Case artefact:** דף תגובה ראשונה לחדר המיתוג.

### 3. מרחקים, צוות וציוד מגן
- **Objectives:** to find the approach distances for a voltage and choose the working method; to decide whether a team is complete; to reject protective equipment that is out of date or unsuitable.
- **Segments:** 3.1 שני מרחקים: `DL` ו־`DV` · 3.2 מי בצוות ומי משגיח · 3.3 כפפות, מוטות ובוחנים: התאמה ותוקף · 3.4 לבוש, תיחום ושילוט · 3.5 רצף הניתוק במבט ראשון
- **Practice:** `picker`: choose the equipment fit for a no-voltage test at 22 kV from a cabinet with expired and wrong items.
- **Case artefact:** רשימת ציוד מגן עם תאריכי בדיקה.

### 4. קריאת תרשים חד־קווי
- **Objectives:** to read symbols and positions; to trace every source that can feed a point; to spot a diagram that does not match the plant.
- **Segments:** 4.1 הסמלים ומצבם · 4.2 מהכניסה לעומס: מסלול ההזנה · 4.3 כל המקורות: גנרטור, אל־פסק, סולארי, קבלים ומתח נמוך · 4.4 שמות, מספור ושילוט · 4.5 כשהתרשים לא תואם את השטח
- **Practice:** `switching` on board C (T3, generator G, changeover): make board C dead for work; the trap is the generator.
- **Case artefact:** תרשים מסומן עם כל מקורות ההזנה.

### 5. זרמים, הספק קצר ו־Uk
- **Objectives:** to calculate rated currents on both sides; to estimate fault current behind a transformer from Uk; to explain why T1 and T2 must not be paralleled on boards rated `50 kA`.
- **Segments:** 5.1 אותו הספק, שני זרמים · 5.2 מהו `Uk` ומה הוא מגביל · 5.3 זרם קצר בצד `400 V` · 5.4 זרם קצר בצד `22 kV` ומה רואים ממנו · 5.5 שנאים במקביל
- **Practice:** `calc`: fault current by kVA and Uk, compared with the board rating; and `faded`: from transformer nameplate to fault current.
- **Case artefact:** טבלת זרמים נומינליים וזרמי קצר.

## Part ב · הציוד

### 6. מפסק, מנתק, מנתק עומס ומקצר
- **Objectives:** to match a device to a duty (load, fault, isolation, earthing); to predict what happens when the wrong device is used; to judge position from more than one indication.
- **Segments:** 6.1 ארבעה מכשירים, ארבעה תפקידים · 6.2 כיבוי קשת: ואקום, `SF6`, אוויר ושמן · 6.3 מנתק עומס עם נתיכים · 6.4 מקצר הארקה וכושר סגירה · 6.5 איפה המכשיר באמת: מחווני מצב
- **Practice:** `sorter`: operations into the right device.
- **Case artefact:** כרטיס ציוד לכל שדה.

### 7. מסדרים, חיגורים וגז SF6
- **Objectives:** to name the compartments of a panel; to explain what each interlock prevents; to decide what to do on a low gas alarm; to deal with a spare interlock key.
- **Segments:** 7.1 בתוך שדה: תאים, תריסים ופסים · 7.2 חיגור מכני, חשמלי ומפתח · 7.3 המפתח השני של `J04` · 7.4 גז `SF6`: מה בודקים ומתי עוצרים · 7.5 נורות נוכחות מתח ומה הן לא אומרות
- **Practice:** `switching`: panel J04, meet each interlock. Intro states: "התרגול מדגים חיגורים. רצף העבודה המלא נלמד בפרק 14."
- **Case artefact:** טבלת חיגורים: מה כל חיגור מונע.

### 8. שנאים: מבנה, העמסה וסבב בדיקה
- **Objectives:** to read a nameplate; to judge a temperature reading against load and air; to do an inspection round and grade findings.
- **Segments:** 8.1 שלט השנאי: `Dyn11`, `ONAN`, `Uk` · 8.2 שמן מול יצוק · 8.3 העמסה וחום: `92°C` ב־80% · 8.4 סבב בדיקה · 8.5 מחליף דרגות, מייבש אוויר ומיכל אצירה
- **Practice:** `scenario`: 21.7.2026, T1 oil at `92°C` at 80% load.
- **Case artefact:** דף סבב לשנאי.

### 9. כבלים וסופיות
- **Objectives:** to name the layers and their job; to grade route and termination defects; to explain stored charge after disconnection.
- **Segments:** 9.1 שכבות הכבל והסיכוך · 9.2 סופיות: איפה הכבל נכשל · 9.3 הנחה: עומק, כיפוף וסימון · 9.4 מטען שנשאר אחרי הניתוק · 9.5 לפני חפירה ולפני הפעלה
- **Practice:** `matrix`: rate eight cable findings by urgency and consequence.
- **Case artefact:** מפת תוואי עם ליקויים.

### 10. משני זרם ומשני מתח
- **Objectives:** to explain why an open CT secondary is dangerous; to read ratio and class; to choose what to do about a VT fuse failure.
- **Segments:** 10.1 למה מודדים דרך משנה · 10.2 משנה זרם: יחס, דרגה ורוויה · 10.3 מעגל משני פתוח · 10.4 משנה מתח, נתיכים וקצר משני · 10.5 קריאת מדידות ובדיקת סבירות
- **Practice:** `scenario`: the meter on J03 reads zero after a contractor's visit.
- **Case artefact:** טבלת משנים ובדיקת סבירות.

### 11. הארקות ושיטת האפס
- **Objectives:** to calculate earth potential rise; to explain how the neutral method shapes an earth fault; to decide when an earthing finding stops operation.
- **Segments:** 11.1 מה ההארקה עושה בתקלה · 11.2 עליית מתח ההארקה: `300 A × 0.8 Ω` · 11.3 נקודת האפס ברשת: מה משתנה לתפעול · 11.4 גדרות, צנרת וכבלי תקשורת · 11.5 בדיקות ומה עושים עם התוצאה
- **Practice:** `calc`: potential rise from fault current and resistance.
- **Case artefact:** דף הארקות של המתקן.

## Part ג · הגנות

### 12. הגנות זרם יתר ונתיכים
- **Objectives:** to read 50/51/50N/51N on a relay; to calculate operating time on a standard inverse curve; to judge coordination between J01 and J03; to decide what an operated fuse means.
- **Segments:** 12.1 מה ההגנה רואה: `50`, `51`, `51N` · 12.2 עקומה הפוכה: ככל שהזרם גדול, הזמן קצר · 12.3 סלקטיביות בין `J01` ל־`J03` · 12.4 נתיכי מתח גבוה והפעלת שלושת המופעים · 12.5 קריאת אירוע מהממסר
- **Practice:** `calc`: operating time for a fault current (IEC standard inverse); and `faded`: the J03 event, `640 A`, `0.29 s`.
- **Case artefact:** דף הגנות עם זמני פעולה.

### 13. הגנות שנאי, מתחי יתר ומעגל ההפסקה
- **Objectives:** to say what Buchholz, temperature and differential protection see; to explain a surge arrester; to act on a DC supply that is failing.
- **Segments:** 13.1 בוכהולץ, לחץ וטמפרטורה · 13.2 הגנה דיפרנציאלית במילים פשוטות · 13.3 מגיני מתח יתר · 13.4 מצברים ומעגל ההפסקה: מפסק בלי מתח פיקוד · 13.5 בדיקת שרשרת ההפסקה
- **Practice:** `scenario`: 2.11.2026, the DC supply is at `96 V`.
- **Case artefact:** טבלת הגנה: מה רואה, מה מפסיק, מי מאפס.

## Part ד · תפעול בטוח

### 14. ניתוק, נעילה, בדיקת היעדר מתח והארקה
- **Objectives:** as in `content/ch14.js`.
- **Segments:** 14.1 לפני שנוגעים: הוראה, תרשים ומקורות · 14.2 ניתוק גלוי לעין ונעילה · 14.3 הבוחן שותק: האם אין מתח? · 14.4 קיצור והארקה · 14.5 תיחום ומסירת היתר
- **Practice:** `switching`: isolate T1 (built and reviewed; do not change its rules).
- **Case artefact:** תכנית ניתוק בדוקה לשנאי `T1`, עם נקודות עצירה.

### 15. תכנית מיתוג, היתר עבודה והחזרה לשירות
- **Objectives:** to check a switching program for missing steps; to give and repeat back an instruction; to return equipment to service without a forgotten earth or person.
- **Segments:** 15.1 מה יש בתכנית מיתוג · 15.2 תקשורת: הוראה, חזרה, אישור · 15.3 היתר עבודה: מי פותח ומי סוגר · 15.4 לפני החזרת מתח · 15.5 כשמשהו משתנה באמצע
- **Practice:** `switching`: return T1 to service; and `scenario`: read-back decisions on the phone.
- **Case artefact:** תכנית החזרה לשירות לשנאי `T1`.

## Part ה · אחזקה ותקלות

### 16. בדיקות ואבחון: בידוד, שמן, תרמוגרפיה
- **Objectives:** to choose a test for a question; to read a trend rather than one number; to turn a finding into a decision and a date.
- **Segments:** 16.1 איזו בדיקה עונה על איזו שאלה · 16.2 התנגדות בידוד ומה משבש אותה · 16.3 גזים בשמן: אצטילן ב־`T2` · 16.4 תרמוגרפיה: הפרש חשוב מהערך · 16.5 מדוח לממצא פתוח וסגור
- **Practice:** `board`: fit the yearly HV maintenance tasks into shutdown windows; and `picker` or `scenario` on the T2 acetylene trend.
- **Case artefact:** תכנית בדיקות שנתית.

### 17. תגובה לתקלה, אש והצלה
- **Objectives:** to act in the first minutes after a trip; to refuse an unjustified re-close; to handle fire in the switch room.
- **Segments:** 17.1 הדקות הראשונות אחרי הפסקה · 17.2 מה הממסר, הריח והמראה מספרים · 17.3 למה לא מחברים שוב · 17.4 אש בחדר מתח גבוה · 17.5 הצלה, תיעוד ולקחים
- **Practice:** `scenario`: 12.3.2026, J03 tripped at `640 A` in `0.29 s` and איתן wants production back.
- **Case artefact:** דוח אירוע ל־12.3.2026.

### 18. תיק המתקן של גלעד־פלסט: פרויקט מסכם
- **Objectives:** to assemble the chapter artefacts into one installation file; to find contradictions between documents; to present the three most urgent risks to management.
- **Segments:** 18.1 מה נכנס לתיק · 18.2 תרשים, ציוד וזרמים · 18.3 תפעול והרשאות · 18.4 ממצאים ועדיפויות · 18.5 להציג להנהלה
- **Practice:** `matrix`: rank the open risks; and `sorter` or `picker`: which documents contradict each other.
- **Case artefact:** תיק המתקן. **Also:** `content/final.js`, 60 items about an unseen site.
