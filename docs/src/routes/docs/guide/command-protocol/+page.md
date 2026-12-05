---
title: Command protocol
description: What a command backend reads on stdin, what it prints, and how the hub handles cuts and queries for it.
---

# Command protocol

A command backend is a program the hub runs once per code block, without a shell, with the block on stdin. This is version 1 of the protocol.

## Request

The program reads one JSON object on stdin:

```json
{"protocol": 1, "lang": "py", "code": "value = helper(1)\nprint(value)\n"}
```

`lang` is the block's language after fence names are mapped. `code` is the block with its Twoslash notation already removed.

## Response

It prints one JSON object on stdout and exits 0:

```json
{
  "nodes": [
    {"type": "hover", "start": 0, "length": 5, "text": "value: int"},
    {
      "type": "error",
      "start": 8,
      "length": 6,
      "text": "\"helper\" is not defined",
      "level": "error",
      "code": "reportUndefinedVariable"
    }
  ]
}
```

| Field | Node | Meaning |
| --- | --- | --- |
| `type` | both | `hover` or `error` |
| `start`, `length` | both | the range in `code`, in UTF-16 code units, as JavaScript strings count |
| `text` | both | the type or signature for a hover, the message for an error |
| `docs` | hover, optional | Markdown shown under the type |
| `level` | error, optional | `error`, `warning`, `suggestion` or `message` |
| `code` | error, optional | the diagnostic's code, a number or a string |

A program written in a language whose strings count something else, such as code points in Python, has to convert its offsets.

## Failures

The hub fails the block, with the command's `id` in the message, when the program cannot be started, exits non-zero (the first 2000 characters of its stderr are in the error), runs past `timeoutMs` (60 s by default) and is killed, prints something that is not JSON, prints no `nodes` array, or prints a node that is not one of the two shapes. Output outside the protocol is never dropped silently.

## Notation

The hub reads the notation for command backends, with line comments starting with the backend's `comment` option:

- `# ---cut---` on a line of its own: the lines above it, the cut line included, are sent to the program but not shown. Nodes in that part are dropped.
- `#     ^?` on a line of its own: a query on the token above the caret. The line is not sent; the hover the program reports at that position is shown as an inline type line.

```python
import helper
# ---cut---
value = helper(1)
#        ^?
print(value)
```

## A minimal program

A toy backend in TypeScript that reports a hover on every name. Node 22.18 and later run it directly:

```ts
import {readFileSync} from 'node:fs';

interface Request {
  readonly protocol: 1;
  readonly lang: string;
  readonly code: string;
}

const request = JSON.parse(readFileSync(0, 'utf8')) as Request;
const nodes = [...request.code.matchAll(/[A-Za-z_]\w*/g)].map((match) => ({
  type: 'hover',
  start: match.index,
  length: match[0].length,
  text: `name ${match[0]}`,
}));
process.stdout.write(JSON.stringify({nodes}));
```

Registered with:

```ts
import {command} from '@appulsauce/twoslash-hub';

const names = command({
  id: 'names',
  version: '1',
  langs: ['py'],
  command: process.execPath,
  args: ['names-backend.ts'],
  comment: '#',
});
```
