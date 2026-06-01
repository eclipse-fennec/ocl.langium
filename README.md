# @emfts/ocl.langium

Langium-based OCL (Object Constraint Language) parser with LSP support for EMFTS.

Implements the OMG [Object Constraint Language specification](https://www.omg.org/spec/OCL/) (v2.4, `formal/2014-02-03`). Parsed expressions are evaluated by [`@emfts/ocl.engine`](https://github.com/eclipse-fennec/ocl.engine) over the `@emfts/ocl.model` metamodel.

## Features

- Full OCL grammar implementation using [Langium](https://langium.org/)
- Language Server Protocol (LSP) support
  - Code completion
  - Hover information
  - Validation
  - Scoping
- OCL expression evaluator (backed by [@emfts/ocl.engine](https://www.npmjs.com/package/@emfts/ocl.engine))
- EMF bridge for model integration via [@emfts/core](https://www.npmjs.com/package/@emfts/core) and [@emfts/ocl.model](https://www.npmjs.com/package/@emfts/ocl.model)
- Generated AST types and type guards

## Installation

```bash
npm install @emfts/ocl.langium
```

## Usage

```typescript
import { createOclServices, parseOcl, OclEvaluator } from '@emfts/ocl.langium';

// Create parser services
const services = createOclServices();

// Parse an OCL document
const result = await parseOcl('context Person inv: self.age >= 0');

// Evaluate against a context object
const evaluator = new OclEvaluator();
const evalResult = evaluator.evaluate(result.document, personObject);
console.log(evalResult.valid); // true or false
```

### LSP Integration

```typescript
import { createOclLspServices } from '@emfts/ocl.langium';

const lspServices = createOclLspServices();
```

## Development

### Prerequisites

- Node.js 20 or 22
- npm

### Build

```bash
npm install
npm run build
```

### Watch Mode

```bash
npm run watch
```

### Generate Grammar

```bash
npm run langium:generate
```

### Test

```bash
npm run test
```

## Project Structure

```
src/
  grammar/          # OCL grammar definition (.langium)
  generated/        # Generated AST, grammar, and module
  language/         # LSP services (completion, hover, validation, scoping)
  evaluator/        # OCL expression evaluator
  bridge/           # EMF bridge (AST converter)
  index.ts          # Public API exports
```

## Deployment & Artifacts

| | |
|---|---|
| Registry | [npmjs.com](https://www.npmjs.com/package/@emfts/ocl.langium) |
| Package | [`@emfts/ocl.langium`](https://www.npmjs.com/package/@emfts/ocl.langium) (public) |
| Build output | `dist/` (ESM, `tsc`) — only `dist` is published (see `files` in `package.json`) |
| Source | <https://github.com/eclipse-fennec/ocl.langium> (default branch `main`) |
| Project | [Eclipse Fennec](https://projects.eclipse.org/projects/modeling.fennec) |

Releases are published to the npm registry under the `@emfts` scope.

## License

[EPL-2.0](https://www.eclipse.org/legal/epl-2.0/) — see [`LICENSE`](./LICENSE).
