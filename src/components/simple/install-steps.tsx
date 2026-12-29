const INSTALL = [
  { on: "iPhone or iPad", steps: ["Open this site in Safari", "Tap Share", "Tap Add to Home Screen, then Add"] },
  { on: "Android", steps: ["Open this site in Chrome", "Tap the three dots", "Tap Add to Home screen or Install app"] },
  { on: "Computer, in Chrome or Edge", steps: ["Click the install icon in the address bar", "Click Install"] },
];

export const InstallSteps = () =>
  INSTALL.map((i) => (
    <section key={i.on} className="space-y-1.5">
      <h2 className="font-semibold">{i.on}</h2>
      <ol className="list-inside list-decimal space-y-1 text-muted-foreground">
        {i.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </section>
  ));
