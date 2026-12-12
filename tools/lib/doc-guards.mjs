// 文档守门总开关（2026-12-12）。docs/ 全量暂存于 docs/pending/，正在重整内容与结构；
// 暂停依赖 docs/ 的断言，避免把预期的迁移状态报成代码回归。跳过不等于通过。
// 恢复方法：新文档结构确定、相关断言路径统一调整后，只把下面的 false 改为 true，
// 再运行 regress-all --ci；生成器的写入模式与输出路径不受此开关影响。
// 整项停用：test-craft-rubric、lint-doc-facts 正式检查（--selftest 保留）、
// gen-changes --check（回归清单 meta:changes-fresh）。
// 部分跳过：test-motion、test-transition-collision、test-transition-modes、
// test-text-align、test-stroke、test-woodcut、test-hashes-policy 中读取 docs/ 的断言；
// lint-agents-refs 的 docs/ 扫描（AGENTS.md 锚点与代码引用检查保留）；
// lint-doc-commands 的 docs/ 扫描（AGENTS.md、README、skills、tools、tasks 里的命令检查保留）。
// 保留：全部代码行为断言、AGENTS.md 专属断言、lint-agents-size、镜头模板分类检查。
export const DOC_GUARDS_ENABLED = false;

/** 执行文档断言，或明确报告停用；不调用测试计数器，因此不会冒充通过。 */
export function runDocGuard(name, check) {
  if (!DOC_GUARDS_ENABLED) {
    console.log(`⏸ ${name}：已停用（文档整理中）`);
    return;
  }
  return check();
}
