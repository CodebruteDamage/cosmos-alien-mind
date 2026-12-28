# COSMOS Dual MAXX — Phase 04A Runtime Discovery Runbook

## Purpose

Collect a minimal, read-only evidence snapshot before selecting a concrete Inference MAXX telemetry adapter. This runbook does not install, start, stop, configure, or connect to any runtime.

## Preconditions

- Run only on the explicitly authorized COSMOS workstation.
- Use a normal, non-elevated PowerShell session unless a separately approved inventory requires otherwise.
- Do not paste credentials, API keys, access tokens, prompts, completions, or private model data into the evidence record.
- Do not scan ports, enumerate networks, guess endpoints, or probe unconfirmed services.
- Do not change runtime, firewall, model, or host settings.

## Step 1 — Identify known runtime executables

Run the following read-only command:

```powershell
$runtimeNames = @('ollama', 'lms', 'llama-server', 'vllm')
$runtimeCommands = foreach ($name in $runtimeNames) {
  Get-Command $name -ErrorAction SilentlyContinue |
    Select-Object Name, Source, CommandType
}
$runtimeCommands | Format-Table -AutoSize
```

An empty result means no matching executable was found on PATH; it does not prove that no runtime is installed elsewhere.

## Step 2 — Identify matching running processes

```powershell
Get-Process -ErrorAction SilentlyContinue |
  Where-Object { $_.ProcessName -match 'ollama|lm studio|llama|vllm' } |
  Select-Object ProcessName, Id, StartTime
```

Record only process name and PID. Do not collect command-line arguments, environment variables, memory dumps, or process contents.

## Step 3 — Record version only for a discovered executable

For each executable returned in Step 1, run its documented version command individually. Examples:

```powershell
ollama --version
lms --version
llama-server --version
```

Run only the command corresponding to an executable actually discovered. Do not assume all commands are supported. For Python-hosted vLLM, record the environment/package version only if the operator already knows the active environment; do not search arbitrary directories or environments.

## Step 4 — Record host hardware only if authorized

```powershell
Get-CimInstance Win32_Processor |
  Select-Object Name, NumberOfCores, NumberOfLogicalProcessors

Get-CimInstance Win32_VideoController |
  Select-Object Name, DriverVersion
```

This is host inventory, not live utilization telemetry. Do not infer utilization, throughput, or latency from hardware inventory.

## Step 5 — Confirm runtime endpoint from operator configuration

The operator must identify the configured local/remote endpoint from the runtime's own settings or approved deployment documentation. Record:
- Runtime and version
- Local or remote deployment
- Confirmed endpoint origin (redacted host/path if sensitive)
- Documented read-only health/metrics API, if one exists
- Authentication type (never the credential)
- Model/provider identity fields
- Available metric names, units, and aggregation semantics

Do not discover endpoints by port scanning, guessing common ports, or trying candidate URLs. Do not send requests until the endpoint and read-only route are confirmed and explicitly approved.

## Evidence record

Create a redacted record containing:
- Discovery timestamp and operator
- Workstation identifier (non-sensitive label)
- Commands executed and concise outputs
- Runtime/version or explicit "not detected"
- Deployment type or "unknown"
- Confirmed endpoint and read-only API or "not verified"
- Metrics actually documented as available
- Permission/authorization status
- Unknowns and limitations

Do not include secrets, personal content, prompts, completions, or unrelated process data.

## Exit criteria

Phase 04A may move to adapter selection only when runtime identity, version, deployment type, confirmed read-only API, authentication model, model identity, and metric semantics are supported by reviewable evidence. Otherwise remain blocked and record the missing evidence.

## Phase boundary

This runbook is documentation only. It does not assert that a runtime is installed or running, that an endpoint is available, or that any telemetry has been collected. No production runtime is connected or modified.
