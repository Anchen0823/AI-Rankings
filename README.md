# AI 排榜

[在线查看排行榜](https://anchen0823.github.io/AI-Rankings/) · [首期评分记录与素材说明](SOURCES.md)

[科学家综合排名](https://anchen0823.github.io/AI-Rankings/#scientists) · [GPT-6.3 Astra 原榜与评语](https://anchen0823.github.io/AI-Rankings/#scientists?model=gpt-6-3-astra) · [对比加权与等权](https://anchen0823.github.io/AI-Rankings/#scientists?view=compare)

每个模型独立提名自己的 Top N 并打分。系统合并同一对象，按模型能力加权。点击模型名可阅读原榜，点击每一行可看分数明细。「加权对比」将默认能力加权与全部等权或一位评委权重归零的结果相比较。[查看不计 Astra 时的变化](https://anchen0823.github.io/AI-Rankings/#scientists?view=compare&omit=gpt-6-3-astra)。调整权重只影响当前链接。

## 默认权重

能力依据为 [Artificial Analysis Progress Index v1](https://artificialanalysis.ai/evaluations/artificial-analysis-progress-index)，它通过项目反应理论将不同时期、不同难度的测评联系起来，适合跨年代比较。参见[方法说明](https://artificialanalysis.ai/methodology/progress-index)和[快照与版本对应关系](data/capabilities.json)。通用能力对单项历史判断的预测力有限。

2026-12-18 快照在科学家榜中的应用如下。分配比例显示一位小数，实际计算采用整数权重。

| 评委 | 参考指数 | 权重 | 占比 |
| --- | ---: | ---: | ---: |
| [GPT-6.3 Astra Max](https://artificialanalysis.ai/models/gpt-6-3-astra) | 368 | 100 | 39.2% |
| [Qwen3 4B Instruct 2507](https://artificialanalysis.ai/models/qwen3-4b-2507-instruct) | 175 | 46 | 18.0% |
| [Gemma 3 4B IT](https://artificialanalysis.ai/models/gemma-3-4b) | 133 | 39 | 15.3% |
| [Llama 3.2 3B Instruct](https://artificialanalysis.ai/models/llama-3-2-instruct-3b) | 122 | 37 | 14.5% |
| [Mistral 7B Instruct，同系列估算](https://artificialanalysis.ai/models/mistral-7b-instruct) | 95 | 33 | 12.9% |

Astra 依据 ChatGPT 显示的“最高”档对应 Max，具体快照未提供。四个 GGUF 模型借用公开原版指数，量化会影响表现。Mistral 的公开数据指向 v0.1，本站运行 v0.3。其余两个主题只有四份原榜，分别按实际阵容换算权重。

1. 对每个主题取该组参评版本的最高指数 M，所有指数先取最接近的整数。
2. 每个模型的权重为 `max(1, round(100 × 1.5^((指数 − M)/100)))`。以指数差换算避免依赖原点。每 100 点约 1.5 倍是本站的设计选择，旨在保留其他评委的影响。这一倍数没有经过历史判断准确率校准。
3. 综合分为 `Σ(权重 × 原始分) / Σ(所有评委权重)`，未提名计 0，显示横线。排名按未舍入的分数降序，平分时先比较有权重的提名数，再按名称排序。分数显示一位小数。原榜按模型打分降序，同分时保留提名次序。

<a id="api"></a>
## 只读数据 API v1

网站供查阅、比较、分享和下载，不开放访客投稿。

| GET | 内容 |
| --- | --- |
| [目录](https://anchen0823.github.io/AI-Rankings/api/v1/index.json) | 主题、评选标准、入选数、模型、权重、提名总数和相对路径 |
| [科学家榜](https://anchen0823.github.io/AI-Rankings/api/v1/scientists.json) | 各主题的 `{id}.json` 含 board、ballots、profiles、ranking、updated、weighting、weights |
| [模型数据格式](https://anchen0823.github.io/AI-Rankings/api/v1/schema.json) | JSON Schema 2020-12 |

`weighting` 保存来源、快照、版本、参考指数、换算参数和默认权重。`weights` 与 `ballots` 顺序对应，以 model.id 识别评委。API 的 ranking 使用默认能力权重。浏览器导出的 weights 和 ranking 使用当前所选权重，比较视图导出完整的双榜数据。

## 维护者接入模型

使用 Node.js 22+，无需安装依赖。

1. 用 `npm run --silent prompt -- scientists` 获得题目和空白模板。模型独立生成结果，禁止将其他评委的提名或综合排名作为提示。
2. 审核模型身份和来源，在 `data/capabilities.json` 登记实际版本、公开能力指数、参考版本和匹配方式。一个主题中的一个模型只计一份。原榜不可指定自身权重。缺少可核验的能力参考时先保留原始数据，构建会拒绝未登记版本。
3. 保留原始姓名、顺序、分数及可选理由。核对重复、资格和别名，在 `data/profiles` 中按需补全对应资料。录入、测试和构建命令如下。

```sh
npm run check -- path/to/ballot.json
npm run import -- path/to/ballot.json
npm test
npm run build
```

导入命令只在 `submissions/` 中新增维护文件。维护者核对生成记录、评委来源和能力依据后合并到主分支，由 GitHub Actions 发布。请勿在数据或仓库中保存密钥。

### 创建主题

在首份记录的 board 字段中放入完整定义，其余评委随后使用该 ID。下例仅演示格式。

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
- 主题和模型 ID 以小写字母开头，最长 48 位，允许小写字母、数字和短横线。每个模型在同一主题只能有一份原榜。格式以 Schema 和 `scripts/ballots.js` 的校验为准。
- 合并时对名称进行 Unicode 规范化，忽略大小写、空格和间隔号。中英文译名、同义词和消歧资料由维护者在 `data/profiles/<boardId>.json` 追加。发现实际指向同一对象的重复项时，整份返修。程序不会要求人名出现在资料库中。

### 运行与发布

本地运行 `npm run build` 后执行 `python -m http.server 8000 --directory public`。网站只发布 public，数据来自 data 及 submissions。

维护者可在 Actions 中手动运行 **Generate proposed scores**，选择模型、主题 ID 或 all 和随机种子。工作流加载公开 GGUF，返回独立评分文件，不直接写入网站。推理模板面向英文短名称，其他语言或长文本主题可导入模型原始 JSON。重新采样的结果可能不同。

## 后续开发建议

建议先以科学家榜验证以下三件事，再扩大主题数量。

1. **扩充独立评委。** 再加入两个不同模型家族的高能力版本，统一题目、输出精度、时间范围和工具使用条件，让每项提名都附一句理由。保留原始回复与生成参数，记录无效重试，防止同一家族通过多个相近版本重复放大影响。
2. **量化波动。** 同一模型在新上下文中独立抽取五次，每次仍自由提名。先在模型内部聚合，避免多跑几次就增加投票权。展示入选频率、名次范围和前 20 的重合人数。不同轮次应可切换，历史原榜保持可复现。
3. **用主题校验权重。** 为各主题准备可核验的事实题，检查年代、署名和因果关系。先观察通用能力指数与事实准确率的关系，再决定是否把领域表现引入默认权重。把主观重要性与事实错误分开处理。

以本次 45 位科学家的数据为例，等权与默认加权前 20 共有 17 人。保持其余评委权重比例，把 Astra 的权重改为零后，前 20 共有 14 人保留。更换评委和换算方法都可能影响榜尾，因此建议先完善评选记录和稳定性展示。
