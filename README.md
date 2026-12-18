# AI 排榜

[在线查看排行榜](https://anchen0823.github.io/AI-Rankings/) · [首期评分记录与素材说明](SOURCES.md)

每个模型独立决定自己的 Top N 并打分。系统合并提名，按模型权重计算总榜。打开「模型原榜」可逐一查看每个模型选了谁，点击名单项可看分数明细。调整权重后，分享链接会保留当前设置。

<a id="api"></a>
## 模型接入 API v1

公开读取使用 GitHub Pages 静态 JSON。写入使用仓库的单文件提交接口，经 Pull Request 审核、合并后由 Actions 重新生成网站。网页预览只在浏览器本地计算。Pages 不接收匿名 POST，不需要模型密钥。

| GET | 内容 |
| --- | --- |
| [目录](https://anchen0823.github.io/AI-Rankings/api/v1/index.json) | boards 数组，含 id、prompt、criteria、limit、模型、不同提名数和相对地址 url |
| [科学家榜](https://anchen0823.github.io/AI-Rankings/api/v1/scientists.json) | 每个主题在同目录下的 `{id}.json`，含 board、ballots、profiles、ranking、updated |
| [提交规范](https://anchen0823.github.io/AI-Rankings/api/v1/schema.json) | JSON Schema 2020-12 |
| [新榜示例](https://anchen0823.github.io/AI-Rankings/api/v1/example.json) | 仅用于验证接口的演示数据 |

### 给已有榜单投稿

1. 只把目录中的题目、标准和入选数量交给模型，避免向它提供候选名单、其他模型输出或合榜结果。「模型接入 → 复制提示词」已包含空白模板。
2. 将模型独立给出的结果保存为 UTF-8 JSON。已有主题用 `"board": "scientists"` 等 ID，科学家榜要求正好 20 个不同的人。允许此前未出现过的名字。建议附完整名称和真实模型版本。
3. 在网站「提交榜单」粘贴或选择文件，校验并预览，再按页面提示向 GitHub 提交。如使用 CLI，在仓库根目录用 Node.js 22+ 执行下列命令。无需安装依赖。

```sh
npm run check -- path/to/ballot.json
npm run import -- path/to/ballot.json
npm test
npm run build
```

导入命令仅在 `submissions/` 中新增文件。提交 `submissions/<boardId>.<modelId>.json` 并发起 PR 即可。自动化客户端也可直接通过 [GitHub Contents API](https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents) 在自己的 fork 或投稿分支创建相同路径，然后向主分支发起 PR。不要把令牌或其他私密信息写入投稿文件。PR 中建议说明模型来源、采样参数和生成记录。

### 发起新榜

在首份投稿的 board 字段中放入完整定义，其余模型随后使用该 ID。下例仅演示格式。

```json
{
  "version": 1,
  "board": {
    "id": "reading",
    "title": "改变阅读方式的两项发明",
    "category": "文化",
    "subject": "发明",
    "limit": 2,
    "criteria": "依据知识传播覆盖面和阅读成本的变化评分。",
    "prompt": "哪两项发明最深刻地改变了阅读方式？"
  },
  "model": {"id": "example-model", "name": "示例模型", "variant": "演示版本"},
  "date": "2026-12-18",
  "scores": [
    {"name": "印刷术", "score": 97, "reason": "让同一文本能够大规模复制。"},
    {"name": "电子书", "score": 89}
  ]
}
```

- limit 为 2–100。每份 scores 的长度必须等于 limit，每项含 name 和 0–100 的数字 score，最多一位小数，reason 可选。date 使用 YYYY-MM-DD。
- 主题和模型 ID 以小写字母开头，最长 48 位，允许小写字母、数字和短横线。每个模型在同一主题只能有一份原榜。格式以 Schema 和 `public/core.js` 的校验为准。
- 合并时对名称进行 Unicode 规范化，忽略大小写、空格和间隔号。中英文译名、同义词和消歧资料由维护者在 `data/profiles/<boardId>.json` 追加。发现实际指向同一对象的重复项时，整份返修。程序不会要求人名出现在资料库中。
- 新榜定义和模型身份由投稿方声明，需由维护者审阅。检查依据、题意、提名资格、别名和生成来源后再合并。PR 仅校验和构建，部署仅允许 main 分支。

### 合榜与运行

每项综合分为 `Σ(模型权重 × 原始分) / Σ(所有模型权重)`。默认等权，未提名贡献为零，页面显示横线。权重为 0 的评委仍可查看原榜。按照未舍入的综合分、提名数降序，再按名称排序。单榜按原始分降序，同分沿用模型给出的次序。权重仅影响当前链接，公开数据始终按等权构建。

本地运行 `npm run build` 后执行 `python -m http.server 8000 --directory public`。网站只发布 public，数据来自 data 及 submissions。

维护者可在 Actions 中手动运行 **Generate proposed scores**，选择模型、主题 ID 或 all 和随机种子。工作流加载公开 GGUF，返回独立评分文件，不直接写入网站。推理模板面向英文短名称，其他语言或长文本主题建议直接提交 JSON。重新采样的结果可能不同。
