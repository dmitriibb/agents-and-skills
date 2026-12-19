# Exclude groups

Each `<group>.txt` file here is a group of global skills to hide from OpenCode.
One skill folder name per line. Lines starting with `#` are comments.

Example `figma.txt`:

```text
# Figma skills, rarely needed
figma-design
figma-export
```

Hide the group: `opencode-mode exclude figma`. Show it again: `opencode-mode exclude figma off`.
Restart OpenCode after switching.
