import { clearScreenDown, cursorTo, emitKeypressEvents, type Key } from "node:readline";

export type Choice = { section: string; label: () => string; toggle: () => void };

export async function navigate(choices: Choice[], notice: string): Promise<boolean> {
  const { stdin, stdout } = process;
  const wasRaw = stdin.isRaw;
  let focus = 0;
  let firstLine = 0;
  const actions = ["Apply changes", "Quit"];

  function draw(): void {
    const lines: string[] = [];
    let highlighted = 0;
    let section = "";
    const rows = [
      ...choices.map(choice => ({ section: choice.section, label: choice.label() })),
      ...actions.map(label => ({ section: "Actions", label })),
    ];
    for (const [index, row] of rows.entries()) {
      if (row.section !== section) {
        section = row.section;
        lines.push(section);
      }
      if (index === focus) highlighted = lines.length;
      lines.push(`${index === focus ? ">" : " "} ${row.label}`);
    }

    const height = Math.max(1, stdout.rows - (notice ? 5 : 4));
    firstLine = Math.max(0, Math.min(firstLine, highlighted, lines.length - height));
    firstLine = Math.max(firstLine, highlighted - height + 1);
    const position = `Global setup  (${focus + 1}/${rows.length})`;
    const help = "Up/Down move | Space toggle | Enter on Apply or Quit";
    const shortcuts = "A apply | Q or Esc quit";
    const visible = [position, ...lines.slice(firstLine, firstLine + height), help, shortcuts];
    if (notice) visible.push(notice);
    const width = Math.max(1, stdout.columns - 1);
    cursorTo(stdout, 0, 0);
    clearScreenDown(stdout);
    stdout.write(visible.map(line => line.slice(0, width)).join("\r\n"));
  }

  emitKeypressEvents(stdin);
  stdin.setRawMode(true);
  try {
    stdout.write("\x1b[?1049h\x1b[?25l");
    return await new Promise<boolean>((resolve, reject) => {
      function finish(apply: boolean, error?: unknown): void {
        stdin.off("keypress", onKey);
        stdin.off("end", onEnd);
        stdout.off("resize", redraw);
        if (error) reject(error);
        else resolve(apply);
      }
      function onEnd(): void { finish(false); }
      function redraw(): void {
        try { draw(); } catch (error) { finish(false, error); }
      }
      function onKey(_text: string | undefined, key: Key): void {
        if (key.name === "escape" || key.name === "q" || (key.ctrl && key.name === "c")) return finish(false);
        if (key.name === "a" && !key.ctrl && !key.meta) return finish(true);
        const rowCount = choices.length + actions.length;
        switch (key.name) {
          case "up": focus = (focus + rowCount - 1) % rowCount; break;
          case "down": focus = (focus + 1) % rowCount; break;
          case "home": focus = 0; break;
          case "end": focus = rowCount - 1; break;
          case "return":
          case "enter":
            if (focus < choices.length) return;
            return finish(focus === choices.length);
          case "space":
            if (focus < choices.length) choices[focus].toggle();
            break;
          default: return;
        }
        redraw();
      }

      stdin.on("keypress", onKey);
      stdin.once("end", onEnd);
      stdout.on("resize", redraw);
      stdin.resume();
      redraw();
    });
  } finally {
    stdin.setRawMode(wasRaw);
    stdin.pause();
    stdout.write("\x1b[?25h\x1b[?1049l");
  }
}
