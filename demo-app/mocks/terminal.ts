import { directories, files } from './data'
import { demoText } from './locale'
import type { Connection } from './socket'

const HOME = '/data'
const welcome = demoText({
  en: 'A small shell that runs in this browser tab. Type help to see what it knows.',
  zh: '这是运行在浏览器标签页里的迷你终端，输入help查看可用命令。',
  ja: 'このブラウザータブの中で動く小さなシェルです。help で使えるコマンドを表示します。',
})

function resolvePath(cwd: string, path = '.') {
  const parts = path.startsWith('/') ? [] : cwd.split('/')
  for (const part of path.replace(/^~/, HOME).split('/')) {
    if (part === '..') parts.pop()
    else if (part && part !== '.') parts.push(part)
  }
  return `/${parts.filter(Boolean).join('/')}`
}

const isDirectory = (path: string) => path === '/' || directories.has(path) || Object.keys(files).some((file) => file.startsWith(`${path}/`))

function childNames(path: string) {
  const prefix = path === '/' ? '/' : `${path}/`
  const names = [...Object.keys(files), ...directories]
    .filter((entry) => entry.startsWith(prefix))
    .map((entry) => entry.slice(prefix.length).split('/')[0]!)
  return [...new Set(names)].filter((name) => !name.startsWith('.')).sort()
}

/** Speaks the workspace terminal's protocol: bytes for keys and output, JSON text for resizes. */
export function runTerminal({ send }: Connection) {
  const encoder = new TextEncoder()
  const decoder = new TextDecoder()
  let cwd = HOME
  let line = ''
  const write = (output: string) => send(encoder.encode(output.replaceAll('\n', '\r\n')).buffer as ArrayBuffer)
  const prompt = () => write(`\x1b[35m${cwd.replace(HOME, '~')}\x1b[0m $ `)

  const commands: Record<string, (...args: string[]) => string> = {
    help: () => 'ls  cd  pwd  cat  echo  node --version  python --version  clear',
    pwd: () => cwd,
    ls: (path) => {
      const target = resolvePath(cwd, path)
      if (!isDirectory(target)) return target in files ? path! : `ls: ${path}: No such file or directory`
      return childNames(target).map((name) => isDirectory(resolvePath(target, name)) ? `\x1b[34m${name}\x1b[0m` : name).join('  ')
    },
    cd: (path = HOME) => {
      const target = resolvePath(cwd, path)
      if (!isDirectory(target)) return `cd: ${path}: No such file or directory`
      cwd = target
      return ''
    },
    cat: (path = '') => files[resolvePath(cwd, path)]?.trimEnd() ?? `cat: ${path}: No such file or directory`,
    echo: (...words) => words.join(' '),
    node: () => 'v24.11.0',
    python: () => 'Python 3.14.0',
    clear: () => { write('\x1b[2J\x1b[H'); return '' },
  }

  function run(input: string) {
    const [name, ...args] = input.trim().split(/\s+/)
    if (!name) return
    const command = Object.hasOwn(commands, name) ? commands[name] : undefined
    const output = command ? command(...args) : `${name}: command not found`
    if (output) write(`${output}\n`)
  }

  write(`${welcome}\n\n`)
  prompt()

  return (data: string | ArrayBuffer | ArrayBufferView) => {
    if (typeof data === 'string') return
    for (const char of decoder.decode(data, { stream: true })) {
      if (char === '\r' || char === '\n') {
        write('\n')
        const input = line
        line = ''
        run(input)
        prompt()
      } else if (char === '\x03') {
        line = ''
        write('^C\n')
        prompt()
      } else if (char === '\x7f') {
        if (!line) continue
        line = [...line].slice(0, -1).join('')
        write('\b \b')
      } else if (char >= ' ') {
        line += char
        write(char)
      }
    }
  }
}
