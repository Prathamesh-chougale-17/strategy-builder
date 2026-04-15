# Bootstrap Notes

This repository was initialized from the official AlgoKit example:

```powershell
algokit init example typescript-fullstack
```

## Reproduce the baseline

From the parent directory:

```powershell
algokit init example -l
algokit init example typescript-fullstack
cd .\typescript-fullstack
```

Then run the standard baseline flow:

```powershell
algokit project bootstrap all
algokit localnet start
algokit project run build
algokit project deploy localnet
```

## Environment note from this run

In this shell environment, the workspace helper command below failed with:

```text
Unhandled NoConsoleScreenBufferError: No Windows console found. Are you running cmd.exe?
```

To finish bootstrapping without changing generated code, npm dependencies were installed per generated project instead:

```powershell
cd .\projects\typescript-hello-world-contracts
algokit project bootstrap npm

cd ..\typescript-hello-world-frontend
algokit project bootstrap npm
```

After that workaround, the rest of the standard baseline succeeded from the repo root:

```powershell
cd ..\..
algokit localnet start
algokit project run build
algokit project deploy localnet
```

## What the baseline generated

- Workspace root with AlgoKit workspace config
- React + TypeScript frontend with wallet integration
- Algorand TypeScript contract project
- Generated contract artifacts under `smart_contracts/artifacts/hello_world`
- Generated frontend typed client at `src/contracts/HelloWorld.ts`
