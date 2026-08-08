# Galleria Autopilot

一个用于 [The Florentines Galleria](https://galleria.theflorentines.xyz/) 的确定性自动驾驶脚本。

脚本复现网页公开前端中的固定迷宫和 33 枚 Florin 位置，规划收集路线，并通过 Playwright 发送真实、持续的键盘事件完成移动。它不会直接请求领奖接口，也不会伪造任务状态或完成时间；只有网页实际显示 `33/33` 和通关弹窗后，才会按用户明确提供的地址执行页面提交。

## 环境要求

- Node.js 20 或更高版本
- npm
- Google Chrome，或 Playwright 可用的 Chromium

## 安装

```bash
git clone git@github.com:fangTiger/galleria-bot.git
cd galleria-bot
npm install
```

## 使用

先验证迷宫、Florin 数量和规划路线，不启动浏览器：

```bash
npm run dry-run
```

仅自动通关，不提交任何地址：

```bash
npm run start -- --headless --no-submit
```

自动通关，并在网页确认成功后提交你自己提供的 ETH 地址：

```bash
npm run start -- --headless --address 0xYOUR_ADDRESS
```

运行测试：

```bash
npm test
```

推荐使用 `--headless`。有界面模式下点击游戏画布可能触发 Pointer Lock，鼠标移动也可能改变摄像机方向并使固定路线失效。

运行截图会保存到本地 `artifacts/`，该目录默认不会提交到 Git。

## 工作方式与安全边界

- 使用固定种子重建网页公开前端生成的迷宫和 Florin 位置。
- 通过寻路算法生成覆盖全部 33 个目标的路线。
- 使用正常的 Playwright 键盘按下和释放事件控制角色。
- 每次收集后读取网页 HUD；路线丢失时停止，并且不会提交地址。
- 提交前必须同时确认 `33/33` 和 `Wow, you did it!`。
- 不包含任何预置钱包地址、私钥、助记词或其他账户凭据。

## 免责声明

本项目是非官方的研究与自动化示例，与 The Florentines、Galleria 及其开发者、运营方没有隶属、授权或合作关系。

使用者必须自行确认并遵守目标网站当时有效的服务条款、活动规则、资格限制以及所在地法律法规。自动化操作、重复参与或提交多个地址可能违反活动规则，并可能导致限流、取消资格、封禁或其他后果。请勿使用本项目绕过访问控制、反滥用机制或其他技术限制。

本项目按“原样”提供，不保证脚本持续可用、任务一定完成、提交会被接受或能够获得任何奖励。目标网站更新、网络异常、浏览器差异和风控策略都可能导致失败。使用本项目产生的一切风险、损失和责任由使用者自行承担。
