// Hand-made practice rounds. All brands are made up; phone numbers use the fictional 555 range.
// `clue` must appear word-for-word in `text` (or `from`/`link`) so it can be highlighted after answering.
export const ROUNDS = [
  {
    channel: "sms", from: "KargoNet",
    text: "KargoNet: Your parcel is waiting at our depot. A customs fee of €1.99 is unpaid. Pay within 24 hours or it will be returned: kargonet-redelivery.top/pay",
    scam: true, clue: "kargonet-redelivery.top/pay",
    why: "A tiny \"fee\" and a strange link ending in .top. Real couriers don't text you payment links. If you're expecting a parcel, open the courier's own app or website yourself.",
  },
  {
    channel: "sms", from: "Mum ❤️",
    text: "Don't forget dinner on Sunday at 7. Bring bread if you can!",
    scam: false, clue: "",
    why: "A saved contact, no link, no money, no rush. Normal messages are allowed to be normal.",
  },
  {
    channel: "whatsapp", from: "+44 7700 900555",
    text: "Hi Dad it's me, I broke my phone so this is my new number. I need to pay a bill today, can you send €450? I'll pay you back tomorrow. Please don't call, I can't talk right now.",
    scam: true, clue: "Please don't call",
    why: "The \"new number, send money, don't call\" trick. Scammers stop you from calling because one call would expose them. Always call your child on their OLD number first.",
  },
  {
    channel: "email", from: "NovaBank <statements@novabank.com>",
    text: "Your November statement is ready. You can view it in the NovaBank app as usual. We will never ask for your password or card PIN by email.",
    scam: false, clue: "",
    why: "It comes from the bank's own address, has no link to click, and asks for nothing. It just tells you to use the app you already have.",
  },
  {
    channel: "email", from: "NovaBank Security <novabank.secure.team@gmail.com>",
    text: "We detected unusual activity. Your account will be suspended within 24 hours unless you verify your identity: https://novabank-verify-login.top",
    scam: true, clue: "novabank.secure.team@gmail.com",
    why: "A bank would never email you from a free Gmail address. Add the threat (\"suspended in 24 hours\") and the strange link, and it's a classic fake.",
  },
  {
    channel: "popup", from: "Security Alert",
    text: "WARNING! Your computer has 5 viruses! Your bank details are at risk. Do not close this page. Call Windows Support now: +1 (888) 555-0199",
    scam: true, clue: "Call Windows Support now",
    why: "Websites can't scan your computer, and real virus warnings never ask you to call a phone number. Close the browser; nothing is actually wrong.",
  },
  {
    channel: "sms", from: "NovaBank",
    text: "Your NovaBank login code is 482913. Never share this code with anyone, including NovaBank staff.",
    context: "You are logging in to your bank right now.",
    scam: false, clue: "",
    why: "You asked for this code a moment ago, and it tells you to share it with no one. It turns into a scam only if someone calls and asks you to read the code out.",
  },
  {
    channel: "sms", from: "+355 69 555 0142",
    text: "Congratulations! You have been selected to receive a €1000 gift card. Claim it now before it expires: gift-claim-now.xyz",
    scam: true, clue: "You have been selected",
    why: "You can't win something you never entered. \"Claim now before it expires\" is there to rush you.",
  },
  {
    channel: "whatsapp", from: "Recruiter Anna",
    text: "Hello! Earn €300 a day from home just by liking videos. No experience needed. Message our manager on Telegram to start today.",
    scam: true, clue: "Earn €300 a day from home just by liking videos",
    why: "Easy money for almost no work is always bait. These \"jobs\" end with you paying a \"deposit\" you never get back.",
  },
  {
    channel: "email", from: "Riverside School <office@riverside-school.edu>",
    text: "Dear parents, the parent-teacher meeting is on Thursday at 17:00 in room 12. See you there.",
    scam: false, clue: "",
    why: "A known sender, information only, no link, no money. Nothing to worry about.",
  },
];
