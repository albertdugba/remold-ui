// Builds the shadcn registry in public/r from the live demos, so `npx shadcn add <url>/r/<name>.json`
// copies a demo, every local file it imports and its CSS into a project. Run before dev and build.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const demos = path.join(app, "components/demos");
const out = path.join(app, "public/r");
const sourceModule = path.join(app, "components/generated/demo-sources.ts");
const TARGET = "components/remold";
const EXTENSIONS = [".tsx", ".ts", ".js", ".css"];
const LARGEST_SOURCE_FILE = 40_000;

/** The items people can install: the demo file each one starts from, how it's described and, if it
 * doesn't live in components/demos, the folder under components it does live in. */
const ITEMS = [
  [
    "popover-menu",
    "Popover menu",
    "A project-actions menu that grows from a compact trigger into an anchored popover.",
  ],
  [
    "context-menu",
    "Context menu",
    "An ad campaigns tree with a right-click menu that nests three deep: new campaigns from templates, status, moving between nested folders, copy link, duplicate and archive. Built on Base UI's Context Menu, Motion and Remold Text.",
  ],
  [
    "unsaved-changes",
    "Unsaved changes",
    "A settings panel whose save bar springs up when something changes, counts the edits, and morphs to Saved before dropping away. Built on Base UI's Field, RadioGroup and Switch.",
  ],
  [
    "scheduled-payment",
    "Scheduled payment",
    "A web payment panel: flip Schedule for later to set a start date and repeat in fields that open inline stacked choices, with a plain sentence of what will happen.",
  ],
  [
    "approval-chain",
    "Funds request",
    "A team's request for company funds with its approvers on a route: approve with a note and the request travels on to Finance, or send it back to the requester.",
  ],
  [
    "add-to-bag",
    "Add to bag",
    "A product card where colour swatches swap the photo, a missing size gets a nudge, and Add to bag turns into a summary of what you added while the bag pill shows it.",
  ],
  [
    "card-reveal",
    "Virtual card",
    "A virtual card that tilts toward the pointer and flips over in 3D to show its full details, each with a copy button, then turns back on its own.",
  ],
  [
    "welcome-trailer",
    "Welcome trailer",
    "A welcome scene for onboarding in pure SVG: an envelope opens, its note folds into a paper plane that loops round, then lands as a bell that rings.",
  ],
  [
    "split-amount",
    "Split amount",
    "A bill splitter: tap the people at the table and your share rolls to the new amount while the bar re-divides. Built on Base UI's ToggleGroup.",
  ],
  [
    "range-slider",
    "Range slider",
    "A price range slider whose price rides above the handle while you drag and flies back into the label when you let go. Built on Base UI's Slider.",
  ],
  [
    "stepper-slider",
    "Stepper slider",
    "A number control that's a − / + stepper for small nudges and stretches into a slider when you drag the number sideways. Built on Base UI's Number Field and Slider.",
  ],
  [
    "event-rsvp",
    "Event RSVP",
    "An RSVP button that grows into a sheet for your answer, saves with a progress bar, and becomes your spot. Built on Base UI's Button, Radio Group, Checkbox, Progress, Tooltip and Separator.",
  ],
  [
    "promo-code",
    "Promo code",
    "A promo code field that shrinks into a chip when applied, slides in the discount and rolls the total; refused codes shake and say why. Built on Base UI's Field.",
  ],
  [
    "quantity-stepper",
    "Quantity stepper",
    "An Add button that stretches into a quantity stepper whose count rolls, with the minus becoming a bin at one. Built on Base UI's NumberField.",
  ],
  [
    "tag-input",
    "Tag input",
    "A tag field where the word you type becomes the chip in place: its fill and remove button grow in around the text. Built on Base UI's Combobox with Chips.",
  ],
  [
    "phone-input",
    "Phone input",
    "A phone number field that formats as you type, regrouping the same digits with sliding separators when you change country. Built on Base UI's Field and Select.",
  ],
  [
    "amount-input",
    "Amount input",
    "An amount field whose digits rise into place and separators slide, with a shake for refused input and a helper that morphs to say how far over your balance you are.",
  ],
  [
    "course-outline",
    "Course outline",
    "Modules and lessons joined by lines that stay attached as modules open and lessons are ticked off.",
  ],
  [
    "comment-thread",
    "Comment thread",
    "A post and the conversation under it, with live typing, lit reply paths and replies that fold away.",
  ],
  [
    "table-booking",
    "Table booking",
    "A restaurant booking that fell through offers two other times; the one you pick grows into the updated booking, whose party size opens a compact picker. Built on Base UI's Button, Toggle Group and Tooltip.",
  ],
  [
    "otp-input",
    "One-time code",
    "A sign-in card asking for an emailed code: the six cells fold into a Verifying pill, which turns green as its spinner becomes a check and the word becomes Verified.",
  ],
  [
    "morphing-dialog",
    "Morphing dialog",
    "A New trip button that grows into its dialog, and a dialog that shrinks into the trip it created. Built on Base UI's Dialog, Field and Toggle Group.",
  ],
  [
    "date-range-picker",
    "Date range picker",
    "A date range button that opens two months with quick ranges beside them: the range stretches to the day under your pointer, months slide the way you move, and the label re-letters when you apply. Built on React DayPicker and Base UI's Popover.",
  ],
  [
    "file-upload",
    "File upload",
    "A drop zone that folds into a strip as files land in a list, each row filling as it uploads and ending with a green tick, Compress for files over the limit, retry for failures and a summary that counts along. Built on Base UI's Progress and Button.",
  ],
  [
    "sign-in",
    "Sign in",
    "A sign-in card that works in steps: your email shrinks into a chip, the password step slides in, and the button becomes a check before the card greets you by name. Built on Base UI's Field, Button, Toggle, Avatar and Separator.",
  ],
  [
    "delete-account",
    "Delete account",
    "A delete-account dialog that grows from its button and unlocks as you type your email, then shrinks into an undo bar. Built on Base UI's Dialog, Field and Button.",
  ],
  [
    "podcast-player",
    "Podcast player",
    "A grid of episodes that opens into a player: tap one and its own tile grows into the player, the artwork becoming the cover, then shrinks home when you go back. Built on Remold's Morph.",
  ],
  [
    "share-link",
    "Share link",
    "A Share pill with the faces of who can already open the file: it opens into the link, who it lets in and a Copy button, and copying folds it back. Built on Base UI's Button, Toggle Group and Tooltip.",
  ],
  [
    "expanding-search",
    "Expanding search",
    "A food delivery search that grows out of its pill: the field and its results are one shape that springs open into a card and folds back into the pill. Built on Base UI's Autocomplete and Motion.",
  ],
  [
    "booking-steps",
    "Booking steps",
    "Booking a hospital appointment where each chosen option fills in and flies up into the summary as a chip, and flies back down to change. Built on Base UI's Radio Group.",
  ],
  [
    "feedback-prompt",
    "Feedback prompt",
    "A \"Was this helpful?\" pill that grows into a small card with quick reasons and a comment, then draws back into a thank-you. Built on Base UI's Button, Toggle Group and Field.",
  ],
  [
    "peel-reward",
    "Peel-off reward",
    "A coupon under a foil sticker: drag to peel it back by the corner, the paper folding along a real crease with its pale back showing, and past halfway it springs off in a burst of dots while the discount rolls up and the code is yours to copy. Built on Motion, Remold's Particles and Base UI's Button.",
  ],
  [
    "rate-and-review",
    "Rate and review",
    "Rate, then review, in one card: pick a star and the big stars fly up into the header while the card grows into a short review, then the form folds into the posted review. Built on Base UI's RadioGroup, ToggleGroup and Field, Motion and Remold Text.",
  ],
  [
    "gift-note",
    "Gift note",
    "A gift note for an order: the card you pick grows into the note you write on, then slips into an envelope that seals and tucks into the order as one line. Built on Base UI's Field and Button, Motion and Remold Text.",
  ],
  [
    "pagination",
    "Pagination",
    "Page numbers that keep their place: the current page slides to the one you pick, numbers shift in and out as the window moves, and the … buttons turn into arrows that jump five pages. Built on Motion and Remold Text.",
  ],
  [
    "sidebar-nav",
    "Sidebar nav",
    "A workspace sidebar with teams that fold open: each team's pages hang off its icon on Remold Connectors, the line to the open page lights up and the highlight springs to whatever you pick. It collapses to a rail of icons, where the tile under the pointer grows into a flyout of that team's pages. Built on Motion and Remold Connectors.",
  ],
  [
    "notification-inbox",
    "Notification inbox",
    "A bell that morphs into your notifications, grouped by day: the bell rings and the count rolls when one arrives, invites are answered in place, and marking all read clears them top to bottom until you're caught up. Built on Motion and Base UI's Popover, Toggle Group and Button.",
  ],
  [
    "product-tour",
    "Product tour",
    "A product tour where the spotlight springs from one control to the next, a line ties each tip to its target, and the tip grows out of the help button. Built on Remold.Tour.",
  ],
  [
    "command-palette",
    "Command palette",
    "A command palette that grows out of its search pill, keeps results in place as you type, and turns a scope into a chip in the field.",
  ],
  [
    "two-factor",
    "Two-factor setup",
    "A setting that opens a QR code and code field in place, moving the rows below, and folds to one line once on.",
  ],
  [
    "invite-team",
    "Invite teammates",
    "A team's members panel: an email becomes a chip, a pending invite, then a member in their place by name.",
  ],
  [
    "signature",
    "Adopt your signature",
    "A signature pad where drawn ink flows into your name set in a script and back: strokes become ink outlines and morph into real glyph outlines.",
  ],
  [
    "project-setup",
    "Project setup",
    "A setup checklist beside an isometric picture of the project: each finished step lowers its piece into place, and the lines between pieces appear once both ends exist.",
  ],
  [
    "task-list",
    "Task list",
    "Issues grouped by status, with Done folded: a completed issue's ID travels into the folded row, and opening Done spreads them back out into rows.",
  ],
  [
    "logo-morph",
    "Logo morph",
    "Text whose glyph outlines flow into the next word or mark: product names by default, or any SVG path data you pass in.",
  ],
  [
    "voice-orb",
    "Voice orb",
    "A voice orb made of dots: a ball at rest, a chasing arc as it connects, rings as it listens, three lifting dots as it thinks, a magnifying glass as it searches and a ball with a rippling edge as it speaks, with a status line that says which and a live translation demo whose translated line morphs as it revises itself.",
  ],
  [
    "editor-mentions",
    "Mentions",
    "Mentioning people in a comment: type @ and a picker opens at the caret, and the person you pick flies out of the list into the sentence as a chip.",
  ],
  [
    "wallet-stack",
    "Wallet",
    "A leather card holder whose cards slide up and fan out; choose one and it rises to the top while its latest transactions fill in.",
  ],
  [
    "revenue-card",
    "Revenue",
    "A dashboard revenue card whose chart line reshapes between ranges while the MRR and change badge roll.",
  ],
  [
    "streak",
    "Streak",
    "A daily streak celebration: the ember grows into a flame, sparks burst, the count rolls up and today's dot fills in.",
  ],
  [
    "send-message",
    "Send a message",
    "A chat composer whose mic becomes a send arrow; the message rises into the thread and the read receipt moves down to it.",
  ],
  [
    "kitchen-ticket",
    "Kitchen ticket",
    "A counter ticket whose ring fills as the order cooks, with a check and a cross that reshape into each other.",
  ],
  [
    "order-tracker",
    "Order tracker",
    "A waakye card with a quantity stepper and an Order button; when you order, the button reshapes into a cooking pot and the order plays out as one drawing: pot, bag, scooter and front door.",
  ],
  [
    "particle-shapes",
    "Particle shapes",
    "Thousands of dots turning in 3D that flow from a spiral galaxy into a double helix, then the Lorenz attractor's two wings, a honeybee, a butterfly and the Remold mark, drawn with Remold's particles camera.",
  ],
  [
    "chart-switch",
    "Chart switch",
    "One set of figures as a donut or as bars: switching straightens each slice into its bar instead of redrawing the chart.",
  ],
  [
    "payment-status",
    "Payment status",
    "A payment's status as one little character: the card blinks while it waits, the lock glances about while the bank confirms, it scrunches its eyes when declined and becomes a smiling receipt once paid, with a glow for each state.",
  ],
  [
    "send-money",
    "Send money",
    "A keypad for sending money: digits roll in, an amount over your balance is refused with a shake, and Send shows the transfer as a progress ring that closes in green round the recipient.",
  ],
  [
    "currency-converter",
    "Currency converter",
    "A converter at today's real exchange rates that springs into a searchable currency list, and whose Send button says what it did.",
  ],
  [
    "donation-goal",
    "Donation goal",
    "A fundraising goal told in dots: every donation flies in as particles and fills the picture of what it pays for, until the water gathers into a heart.",
  ],
  [
    "focus-timer",
    "Focus timer",
    "A Pomodoro focus timer drawn as a particle hourglass: the sand really falls as the session runs, freezes on pause, and the glass flips into the break.",
  ],
  [
    "qr-code",
    "QR code",
    "A share card whose logo breaks into squares and re-forms as a real, scannable QR code, then goes back.",
  ],
  [
    "unit-chart",
    "Unit chart",
    "A chart where every dot is 25 customers: regroup by plan, region or channel and the same dots walk to their new column.",
  ],
  [
    "storage-cleanup",
    "Free up space",
    "A phone's storage clean-up: the photos and videos you delete break into dust that pours into the free space, and the storage bar rolls down, with an undo toast.",
  ],
  [
    "api-keys",
    "API keys",
    "Creating an API key in one springing card: the secret decodes once, then travels into the newest row and scrambles into its masked form.",
  ],
  [
    "seat-calculator",
    "Seat calculator",
    "Pricing by team size: faces join your team, the price rolls, and the plan steps up at each tier.",
  ],
  [
    "usage-meter",
    "Usage meter",
    "A plan's usage bars that fill, warn and go over through the month, and spring back down on upgrade.",
  ],
  [
    "onboarding-checklist",
    "Onboarding checklist",
    "A getting-started checklist that opens each next step in place and folds into an \"All set\" pill when you're done.",
  ],
  [
    "bulk-select",
    "Bulk selection",
    "Rows you select by range, joined into bands, with an action bar whose count rolls and rows that fold away on delete.",
  ],
  [
    "filter-bar",
    "Filter bar",
    "Filtering transactions with segmented tokens, while the list, the count and the total spent move to match.",
  ],
  [
    "label-picker",
    "Label picker",
    "A searchable label picker that drops chips onto an issue and offers to create labels that don't exist yet.",
  ],
  [
    "files",
    "Sortable list",
    "A file list that sorts and filters with every row moving to its place.",
  ],
  [
    "expanding-row",
    "Expanding row",
    "A short list where the row you pick grows into a card in place, and the others make room.",
  ],
  [
    "morph",
    "Grid and list",
    "People as cards or rows: different markup, matched without keys.",
  ],
  [
    "library-morph",
    "Base UI tabs",
    "A pricing card built from Base UI tabs, animated through a ref with useRemoldMorph.",
  ],
  [
    "text",
    "Text morph",
    "A follow button whose label changes only the letters that differ.",
  ],
  ["icons", "Icon toggles", "Toggle buttons whose icons morph between states."],
  [
    "feedback-face",
    "Feedback face",
    "A rating whose face morphs part by part: brows, eyes, mouth and cheeks.",
  ],
  ["scene", "Scene", "An isometric canvas scene with layouts and focus."],
  [
    "particles",
    "Particles",
    "Text and shapes as dots that flow from one to the next.",
  ],
  [
    "match-lines",
    "Match lines",
    "Draw what Remold paired: a line from each element to its partner.",
  ],
];

/** Theme colours the demos use, with fallbacks for projects that don't define them. */
const FALLBACKS = {
  background: "#ffffff",
  foreground: "#0a0a0a",
  card: "#fafafa",
  border: "#e5e5e5",
  muted: "#f5f5f5",
  "muted-foreground": "#737373",
  accent: "#f0f0f0",
  "accent-foreground": "#0a0a0a",
  primary: "#171717",
  "primary-foreground": "#fafafa",
  secondary: "#f5f5f5",
  ring: "#2563eb",
};

async function resolve(name, dir) {
  const hasSupportedExtension = EXTENSIONS.some((extension) =>
    name.endsWith(extension),
  );
  for (const candidate of hasSupportedExtension
    ? [name]
    : EXTENSIONS.map((extension) => name + extension)) {
    try {
      return {
        name: candidate,
        code: await readFile(path.join(dir, candidate), "utf8"),
      };
    } catch {
      // Try the next extension.
    }
  }
  return null;
}

// Either quote style: the demos use double quotes, generated files may not.
const localImports = (code) =>
  [...code.matchAll(/(?:from|import)\s+(["'])\.\/([^"']+)\1/g)].map(
    (m) => m[2],
  );
const TYPES = { "d3-shape": "@types/d3-shape" };
/** Packages the project already has, so they aren't listed as dependencies. */
const PROVIDED = new Set(["react", "react-dom", "next"]);
/** Every bare import, as a package name (`@scope/name` or `name`): engine packages, icons and the rest. */
const packageImports = (code) =>
  [...code.matchAll(/(?:from|import)\s+(["'])([^."'][^"']*)\1/g)]
    .map((m) => {
      const parts = m[2].split("/");
      return m[2].startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
    })
    .filter((name) => !PROVIDED.has(name));

function summariseSource(file) {
  if (file.code.length <= LARGEST_SOURCE_FILE) return file.code;
  const head = file.code.split("\n").slice(0, 3).join("\n").slice(0, 600);
  const size = Math.round(file.code.length / 1024);
  return `${head}\n// … ${size} KB of generated data, left out here. See the comment above for how it's made.\n`;
}

/** A small first-use example for the docs. The full component source stays in its own tab below. */
function usageExample(entry, file) {
  // A component, not an exported constant: the docs demo if there is one, else the first component.
  const components = [...file.code.matchAll(/export\s+(?:function|class)\s+([A-Z]\w*)/g)].map((match) => match[1]);
  const exported = components.find((name) => name.endsWith("Demo")) ?? components[0];
  const hook = [...file.code.matchAll(/export\s+(?:function|const)\s+(use[A-Z]\w*)/g)]
    .map((match) => match[1])
    .find(Boolean);
  const stem = path.basename(entry).replace(/\.[^.]+$/, "");
  const props = /\bplaying\??:\s*boolean/.test(file.code) ? " playing={false}" : "";
  const usage = {
    name: "usage.tsx",
    code: exported
      ? `import { ${exported} } from "./${stem}";\n\nexport function Example() {\n  return <${exported}${props} />;\n}\n`
      : `import { ${hook ?? "useComponent"} } from "./${stem}";\n\nexport function Example() {\n  const { overlay } = ${hook ?? "useComponent"}();\n\n  return <div>{overlay}</div>;\n}\n`,
  };
  return {
    ...usage,
    lang: "tsx",
    packages: [],
  };
}

function withFallbacks(css) {
  return css.replace(/var\(--color-fd-([a-z-]+)\)/g, (whole, name) =>
    FALLBACKS[name] ? `var(--color-fd-${name}, ${FALLBACKS[name]})` : whole,
  );
}

async function collect(entry, dir = demos) {
  const files = [];
  const sourceFiles = [];
  const dependencies = new Set();
  const seen = new Set();
  const visit = async (name) => {
    const file = await resolve(name, dir);
    if (!file || seen.has(file.name)) return;
    seen.add(file.name);
    for (const dep of packageImports(file.code)) dependencies.add(dep);
    const css = file.name.endsWith(".css");
    sourceFiles.push({
      name: file.name,
      code: summariseSource(file),
      lang: path.extname(file.name).slice(1),
      packages: packageImports(file.code),
    });
    files.push({
      path: `${TARGET}/${file.name}`,
      content: css ? withFallbacks(file.code) : file.code,
      type: css ? "registry:file" : "registry:component",
      target: `${TARGET}/${file.name}`,
    });
    for (const dep of localImports(file.code)) await visit(dep);
  };
  await visit(entry);
  if (files.length === 0)
    throw new Error(`build-registry: no demo file for "${entry}"`);
  return {
    files,
    dependencies: [...dependencies].sort(),
    sourceFiles,
    usage: usageExample(entry, sourceFiles[0]),
  };
}

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const index = [];
const demoSources = {};
for (const [name, title, description, folder] of ITEMS) {
  const { files, dependencies, sourceFiles, usage } = await collect(
    name,
    folder ? path.join(app, "components", folder) : demos,
  );
  demoSources[name] = { usage, files: sourceFiles };
  const typePackages = dependencies.flatMap((dependency) => TYPES[dependency] ?? []);
  const item = {
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    name,
    type: "registry:block",
    title,
    description,
    dependencies,
    ...(typePackages.length > 0 && { devDependencies: typePackages }),
    files,
  };
  await writeFile(
    path.join(out, `${name}.json`),
    `${JSON.stringify(item, null, 2)}\n`,
  );
  index.push({
    name,
    type: item.type,
    title,
    description,
    dependencies,
    files: files.map(({ path: p, type, target }) => ({
      path: p,
      type,
      target,
    })),
  });
}

await mkdir(path.dirname(sourceModule), { recursive: true });
await writeFile(
  sourceModule,
  `// Generated by scripts/build-registry.mjs. Do not edit.\nexport const demoSources = ${JSON.stringify(
    demoSources,
  )} as const;\n`,
);

await writeFile(
  path.join(out, "registry.json"),
  `${JSON.stringify(
    {
      $schema: "https://ui.shadcn.com/schema/registry.json",
      name: "remold",
      homepage: process.env.NEXT_PUBLIC_SITE_URL ?? "https://remoldui.xyz",
      items: index,
    },
    null,
    2,
  )}\n`,
);
console.log(`registry: ${ITEMS.length} items in public/r`);
