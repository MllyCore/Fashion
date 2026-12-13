# Plotter bridge

The cutting plotter is attached to a computer in the factory, not to the server. This small program runs on that computer. It picks up cut jobs that were queued in the Workspace, saves each cut file locally, and (optionally) runs a command that hands the file to the plotter software. It then tells the server the result.

**This has not been tested with a real plotter.** No machine was available, so the bridge was written against the server's API and its file handling was tested, but the step that talks to the plotter depends on the machine you buy. Expect to adjust `PLOT_COMMAND` (or replace that one step) once the plotter is installed.

## Requirements

- Node.js 18 or newer on the factory computer.
- A network connection to the ATELIER.OS server.
- An API key with the `plotter` scope. Create one on the server:

  ```bash
  sudo -u texflow node --disable-warning=ExperimentalWarning /srv/texflow/server/dist/cli.js create-api-key plotter-bridge plotter
  ```

  The key is printed once. Copy it somewhere safe.

## Run it

```bash
ATELIER_URL=https://your-site \
ATELIER_API_KEY=the-key \
OUTPUT_DIR=./cut-files \
node bridge.mjs
```

| Setting | Meaning |
|---|---|
| `ATELIER_URL` | Address of the site |
| `ATELIER_API_KEY` | The plotter key |
| `OUTPUT_DIR` | Folder where cut files are saved |
| `POLL_SECONDS` | How often to check for new jobs (default 15) |
| `PLOT_COMMAND` | Command that sends the file to the plotter; `{file}` is replaced with the saved file's path |

Without `PLOT_COMMAND` the bridge only saves the files, which is useful for testing. With it, a job is reported as sent only if the command exits successfully.

Examples of `PLOT_COMMAND`:

- A vendor command-line tool: `C:\Plotter\send.exe {file}`
- Copying into a folder the plotter software watches: `cmd /c copy {file} C:\Plotter\Inbox\`

## What happens to a job

1. A worker clicks "Kesish: …" on a ready design job in the Workspace.
2. The bridge downloads the cut file, checks its checksum, and saves it.
3. It runs `PLOT_COMMAND`, if set.
4. It reports success or failure. The Workspace shows the result; a failed job can be queued again.

## Run as a service

On Windows, run the command from a shortcut in the Startup folder, or install it as a service with a tool such as NSSM. On Linux, use a systemd unit that runs the same command.
