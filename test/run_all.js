/* test/run_all.js — 一键回归：核心断言 + 存档迁移 + 美术一致性 + 无头浏览器冒烟 */
const { spawnSync } = require('child_process');
const path = require('path');

const tests = ['sanity.js', 'bag.js', 'migrate.js', 'assets.js', 'smoke.js'];
let failed = 0;
for (const t of tests) {
  console.log('\n===== ' + t + ' =====');
  const r = spawnSync(process.execPath, [path.join(__dirname, t)], { stdio: 'inherit' });
  if (r.status !== 0) failed++;
}
if (failed) {
  console.error('\n' + failed + ' 个测试文件失败');
  process.exit(1);
}
console.log('\nALL TEST FILES PASS (' + tests.length + ')');
