/** What the simple version and Teo's version each have, for the admin's
 *  comparison page. Update it with every change to either. A number stays with
 *  its feature for good, because that's how people refer to it. */
export type Feature = { n: number; name: string; simple: boolean; teo: boolean };

const both = (n: number, name: string): Feature => ({ n, name, simple: true, teo: true });
const simple = (n: number, name: string): Feature => ({ n, name, simple: true, teo: false });
const teo = (n: number, name: string): Feature => ({ n, name, simple: false, teo: true });
const neither = (n: number, name: string): Feature => ({ n, name, simple: false, teo: false });

export const FEATURES: { area: string; list: Feature[] }[] = [
  {
    area: "Today",
    list: [
      both(1, "Greeting and date"),
      both(2, "Log reading tab"),
      both(3, "Start or keep reading"),
      both(4, "Read ahead when the day is done"),
      both(5, "Catch up when behind"),
      both(6, "Shortcuts: plan, reminders, invite"),
      both(7, "Chapter checklist, tap to check off"),
      simple(8, "Day's reading as a headline"),
      teo(9, "Chapter boxes, tap to open, hold or swipe to mark"),
      teo(10, "Select, drag across boxes to mark many"),
      both(11, "Mark all as read"),
      teo(12, "Daily meter"),
      teo(13, "Bible meter"),
      teo(14, "Plan status card"),
      teo(15, "Groups card"),
      teo(16, "Friends card"),
      teo(17, "Logged today card"),
      teo(18, "Suggested reading card"),
      teo(19, "Show, hide and reorder cards"),
      both(63, "Read a plan before it starts"),
      simple(20, "Reading preferences button (KJV)"),
      both(68, "Last seven days, tap to check off (a switch in Teo's)"),
    ],
  },
  {
    area: "Menu and text",
    list: [
      both(21, "Bible tab"),
      teo(22, "Metrics tab when chapters open in another app"),
      simple(23, "Helper text"),
      simple(24, "Info icon beside Translation"),
      both(65, "Feedback and your picture in the sidebar"),
      both(61, "Menu highlight that slides to the open page"),
    ],
  },
  {
    area: "Bible",
    list: [
      both(25, "Book list with progress"),
      both(26, "Find a book or chapter"),
      both(27, "Chapter reader"),
      both(28, "Translation search"),
      both(29, "Related passages"),
      neither(30, "Full Book button"),
      neither(31, "Back returns to the page before the chapter"),
      neither(32, "Checklist of the whole Bible"),
    ],
  },
  {
    area: "Reading plan",
    list: [
      both(33, "Length, order, days and books"),
      both(34, "Own finish date"),
      both(35, "Add a daily psalm or proverb"),
      both(36, "Coming up list"),
      both(37, "Share link, PDF and spreadsheet"),
      both(38, "Calendar that stays in sync"),
      both(39, "Schedule several plans in a row"),
      both(40, "Verses a day"),
      both(41, "Own start date"),
      both(42, "Every day of the plan on one page"),
      neither(43, "Plan changes save by themselves, with Undo"),
    ],
  },
  {
    area: "Groups",
    list: [
      both(44, "Friends and groups"),
      both(45, "Invite by link, find by name"),
      both(46, "What a friend read this week"),
      both(47, "Challenge status inside its group"),
      both(64, "Filter the challenge group by plan"),
      both(69, "Telegram pictures beside names"),
    ],
  },
  {
    area: "You",
    list: [
      both(48, "Bible ring, streak and month"),
      both(49, "Add or fix reading on a past day"),
      both(50, "Metrics: charts, pace and streaks"),
      teo(67, "Metrics as a wide dashboard on computers"),
      neither(51, "Calendar with the plan's readings"),
    ],
  },
  {
    area: "Settings",
    list: [
      both(62, "Guided start: on your own or with a group, plan, reminder"),
      both(52, "Notifications and daily reminder"),
      both(66, "Public or private profile switch"),
      both(53, "Light, dark or auto"),
      both(54, "Import and export"),
      both(55, "Plans and resources"),
      both(56, "Feedback"),
      both(59, "Choose which notifications, for the app and Telegram"),
      both(60, "Daily reading notification on a device"),
      neither(57, "Steps for installing the app"),
      neither(58, "Custom colors"),
    ],
  },
];
