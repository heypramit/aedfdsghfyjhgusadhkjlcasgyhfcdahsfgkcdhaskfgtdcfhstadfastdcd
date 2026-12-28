# The Kindlewick Almanac

Select **The Almanac** on the title screen, then **Move in** to begin a Normal life. A new life replaces the browser’s single save when you finish character creation. **Continue saved life** keeps an existing campaign, classic game or sandbox intact.

## First morning

Follow the route from the station to No. 13. Press **E** or tap the context button at the door. Stand beside the writing desk and open the book with **J** or the book button. Read the first leaf, cook garden soup at the kitchen counter, eat a portion from the fridge and use the bed to sleep.

Open **ID Wallet** on the phone for work papers. At Café Rosa, the Hopkins counter runs the morning and lunch queues. The Scran Diner counter is at Kindlewick Tandoori. Rush shifts start at 08:00–09:59, 12:00–13:59 and 18:00–19:59. They pay double tips but customers have less patience.

## Using the book

- **Leads** shows nearby actions first. Use Route to mark a destination, then go there on foot. Time is paused while the book is open. Waiting by the clock at home still costs food, energy and calendar time.
- **Pages** records six finds and their benefits. Each new heritage subject earns £24 and ten heritage points. The camera uses your location, time and travel mode. It accepts each subject once.
- **Deed** accepts cash payments. The first £1,200 counts toward the £3,200 total. Get there before day 20 to avoid the assessment penalty, then settle by the end of day 42. The book shows your balance and pressure.
- **Letters** keeps recent clues from the neighbours. Their messages also appear in Natter.

## When plans go wrong

If hunger falls to 20 or below and you have less than £6 cash, check Leads outside Café Rosa for a free supper. Eat it at home. Feeding ducks helps once each morning. A hot meal for Maureen needs to have been cooked that day.

The Last Mile requires both documents and at least 25 food and energy. Meet Dev at Swift between 06:00 and 16:59. Stop at each gold marker and interact in sequence. If you miss 18:00, try the next day.

The lantern hearing is available from day 36. You can wait until day 42 to build up 75 trust and six pages. Signing is final. Unpaid cases automatically receive a ten-day extension. Interest starts at 1% per day and rises to 2% after day 52, capped at £30 a day. You can keep playing and pay off the balance.

## Development

Run `npm install` and `npm run dev`. Use `npm run lint` for TypeScript, `npm test` for the simulation and world tests, and `npm run build` for the production bundle.

The story rules live in `src/state/almanac.ts`. The game clock, kitchen, service jobs, camera and delivery stops feed those rules. `tests/almanac.test.ts` exercises the campaign and alternative outcomes with controlled day and position changes.
