#!/usr/bin/env node
// 패치 버전을 한 번 올리고, 버전이 적힌 파일들을 한꺼번에 맞춥니다.
// 기준은 app.json의 expo.version. AGENTS.md의 "버전 규칙"을 보세요.
//
//   npm run version:patch
//
// 건드리는 곳:
//   app.json          expo.version
//   package.json      version
//   package-lock.json 맨 위 version 과 packages[""] version (앞의 두 곳만)
//   README.md         버전 배지
import { readFileSync, writeFileSync } from 'node:fs';

const cur = JSON.parse(readFileSync('app.json', 'utf8')).expo?.version;
const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(cur ?? '');
if (!m) {
  console.error(`app.json의 expo.version 형식이 이상해요: ${cur}`);
  process.exit(1);
}
const next = `${m[1]}.${m[2]}.${Number(m[3]) + 1}`;

function replace(path, needle, replacement, count) {
  const s = readFileSync(path, 'utf8');
  let out = s;
  for (let i = 0; i < count; i += 1) {
    if (!out.includes(needle)) {
      console.error(`${path}에서 "${needle}"를 찾지 못했어요. (버전이 이미 바뀌었을 수 있어요)`);
      process.exit(1);
    }
    out = out.replace(needle, replacement);
  }
  writeFileSync(path, out);
  console.log(`${path} 갱신`);
}

const field = (v) => `"version": "${v}"`;
replace('app.json', field(cur), field(next), 1);
replace('package.json', field(cur), field(next), 1);
replace('package-lock.json', field(cur), field(next), 2);
replace('README.md', `version-${cur}`, `version-${next}`, 1);
replace('README.md', `version ${cur}`, `version ${next}`, 1);

console.log(`버전 ${cur} → ${next}`);
