# DeepSeek Harness 的 macOS ARM64 兼容性复测

此 Fork 以社区版 1.7.33 为基础。首个验证对象为 DeepSeek Harness 0.3.0-rc.2 的 mac-arm64 签名包。记录仅覆盖隔离环境中的解包、写入和回滚，不代表全部平台、真实用户配置或重启后的加载结果。

## 复测当前构建

在 macOS 上用 Node.js 22 或更新版本，从仓库根目录运行。选取未修改的官方 `.app`，保留原始 `app.asar` 和 `app.asar.unpacked`。如果电脑有两份安装，明确指定要验证的那一份。以下命令把测试目录留在临时文件夹，便于检查结果。

```sh
set -eu
npm ci --ignore-scripts --legacy-peer-deps
app="$HOME/Applications/DeepSeek Harness.app"
node scripts/check-macos-sidecars.mjs "$app"
root="$(mktemp -d)"
ln -s "$app" "$root/DeepSeek Harness.app"
node scripts/check-signed-sidecars.mjs "$root" 0.3.0-rc.2-mac-arm64
node --test test/maintenance-boundaries.test.mjs test/asar-swap-fallback.test.mjs test/host-layout.test.mjs test/host-layout-unknown.test.mjs test/host-backup.test.mjs test/desktop-target.test.mjs test/atomic-files.test.mjs test/native-input-integrity.test.mjs
```

第一步检查开发者签名、Bundle ID、归档头和外置模块。第二步按整个 ASAR 的 SHA-256 校验指定构建，在隔离副本中逐个测试篡改拒绝、模块缺失诊断、重复应用和回滚。每次检查使用新的临时目录。不要把实际应用目录当作测试目录。

## 遇到新版本

1. 在未修改的官方发行包上运行 `check-macos-sidecars.mjs`。签名、开发者、目录结构或归档头异常时停止。新构建会输出供复核的摘要并以非零状态退出，不会自行登记。
2. 独立复核发行来源。把新构建的归档头摘要和各模块完整文件摘要作为单独记录加入 `lib/signed-sidecars.mjs`，把 ASAR 全文件摘要和模块数加入 `scripts/check-signed-sidecars.mjs`。保留旧记录，拒绝仅按文件名或版本号放行。
3. 用新版本参数重新执行上面的检查。若宿主文件归属变化，复核实际包名和版本，检查缺失模块能否正确报告。对新的主次版本，还须确认 `checkDesktopStage` 确实执行。测试不通过时保留错误，不删断言。
4. 发布前另做真实桌面加载测试。社区插件更新可能覆盖本地改动，合并上游更新后应复测。不要把单个 Mac 构建的结果标成 Windows 或全平台已验证。
