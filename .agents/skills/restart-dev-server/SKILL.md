---
name: restart-dev-server
description: Restart the Next.js development server to apply changes to source files or environment variables.
---

# Restarting the Development Server

Follow these steps to restart the Next.js development server when source files or environment variables (`.env`) are modified.

## 1. Locate and Terminate the Running Server Processes

Find any active Node/Next.js server processes by running:
```bash
ps aux | grep -E "node|next"
```

Look for the parent processes or the dev server runner. Kill the PIDs (for example, `1931302` or `1894233`) using:
```bash
kill -9 <PID1> <PID2>
```

Alternatively, terminate them using `pkill` if appropriate:
```bash
pkill -9 -f "next dev"
```

## 2. Start the Dev Server in the Background

Start the Next.js development server in the background using the custom Node.js binary path configured for this local environment:

```bash
PATH=/usr/local/google/home/sinjoongk/node-env/node-v22.11.0-linux-x64/bin:$PATH npm run dev -- -H 127.0.0.1
```

Set the `WaitMsBeforeAsync` parameter of the `run_command` tool to a value like `3000` so that it transitions into a background task cleanly.

## 3. Verify Server Status

Once the task is running in the background, check its status and log output using the `manage_task` tool:
```json
{
  "Action": "status",
  "TaskId": "<TaskId>"
}
```

Verify that the output contains:
`✓ Ready` or `Local: http://127.0.0.1:3000`
