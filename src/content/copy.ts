/**
 * Page copy that is reused in more than one place (visible content and
 * structured data). Keep claims factual: anything shown as an example in the
 * product UI is labelled as sample data on the page.
 */

export const faq: { q: string; a: string }[] = [
  {
    q: 'What is Tovar?',
    a: 'Tovar is an AI dispatcher for road freight. It connects to the TIMOCOM freight exchange and to your company mailbox, finds offers that fit your trucks, asks for missing prices, follows up and ranks every offer by profit per kilometre.',
  },
  {
    q: 'Do I need my own TIMOCOM account?',
    a: 'Yes. Tovar works through your company’s own TIMOCOM access and API credentials. API access is arranged with TIMOCOM, which may charge for it separately. We help you set it up during onboarding.',
  },
  {
    q: 'Which mailboxes can Tovar send from?',
    a: 'Google (Gmail and Google Workspace) and Microsoft (Outlook and Microsoft 365). Enquiries and follow-ups go out from your connected address, so replies land in your own inbox.',
  },
  {
    q: 'Does Tovar store offers from the exchange?',
    a: 'No. Tovar does not build a database of exchange offers. It keeps only the offers you accept, together with the conversation about them.',
  },
  {
    q: 'What does Tovar check before it recommends an offer?',
    a: 'Distance and empty kilometres to pickup, tolls per country, fuel along the route, road quality, closures and roadworks, and the company behind the offer. The result is a margin and a price per kilometre you can compare.',
  },
  {
    q: 'Can Tovar phone shippers?',
    a: 'Not yet. Tovar works by email today. Voice agents that phone for prices are on the roadmap.',
  },
  {
    q: 'Which freight exchanges are supported?',
    a: 'TIMOCOM is supported first. More freight exchanges are planned.',
  },
  {
    q: 'Is Tovar affiliated with TIMOCOM?',
    a: 'No. Tovar is an independent product that connects to TIMOCOM through its API. TIMOCOM is a trademark of TIMOCOM GmbH.',
  },
  {
    q: 'How do I join the pilot?',
    a: 'Apply with the form on this page. We onboard each pilot company personally: connecting TIMOCOM and your mailbox, adding trucks and lanes, and tuning the rules with your dispatchers.',
  },
];

export const steps = [
  {
    title: 'Tell Tovar where your trucks are',
    body: 'Add each truck’s start point, the direction it should head and when it needs a load. Add a return or onward leg if you want one, and choose how early Tovar reminds you.',
  },
  {
    title: 'It watches the exchange for matches',
    body: 'Tovar reads new TIMOCOM offers for every truck and keeps only the ones that fit its route, its dates and your rules.',
  },
  {
    title: 'It asks, reads and follows up',
    body: 'When an offer has no price, Tovar emails the company behind it from your Gmail or Microsoft 365 address. It reads the reply, pulls out the price and terms, and follows up if details are missing or nobody answers.',
  },
  {
    title: 'It prices the whole trip',
    body: 'Every offer is costed end to end: empty kilometres to pickup, tolls per country, where to refuel, road quality, closures and roadworks. Tovar also checks the company behind the offer.',
  },
  {
    title: 'You choose, Tovar keeps the record',
    body: 'You get a short list ranked by profit per kilometre. Accept the one you want. Tovar saves it with its full conversation and starts on the return or onward leg.',
  },
] as const;

export const featureList = [
  'Finds TIMOCOM freight offers that match each truck’s route, dates and rules',
  'Requests missing prices by email from your Gmail or Microsoft 365 mailbox',
  'Reads replies and extracts price, dates and terms',
  'Follows up automatically when details are missing or there is no reply',
  'Costs every trip: empty kilometres, tolls per country, fuel, road quality, closures and roadworks',
  'Checks the company behind each offer',
  'Ranks offers by profit per kilometre',
  'Plans return and onward legs to cut empty kilometres',
  'Lane statistics for price per kilometre',
];
