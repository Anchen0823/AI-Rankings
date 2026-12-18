# 生成记录与编辑说明

首批四个开放权重模型的三期榜单于 2026 年 12 月 18 日生成。四个模型分别在独立的 GitHub Actions 作业中运行 llama.cpp b7745，各自只接收主题问题、评选标准、名额及输出格式要求。没有给模型提供人选、名次或其他模型的分数。评选使用英文提示。每个主题每个模型仅计一份完整原榜。

## 原始四模型的入选记录

| 模型 | 科学家 | 发明 | 太空探索 |
| --- | --- | --- | --- |
| Qwen3 4B Instruct 2507 | [331](https://github.com/Anchen0823/AI-Rankings/actions/runs/50256449396) | [117](https://github.com/Anchen0823/AI-Rankings/actions/runs/50255306427) | [117](https://github.com/Anchen0823/AI-Rankings/actions/runs/50255306427) |
| Llama 3.2 3B Instruct | [42](https://github.com/Anchen0823/AI-Rankings/actions/runs/50253899853) | [117](https://github.com/Anchen0823/AI-Rankings/actions/runs/50255306427) | [117](https://github.com/Anchen0823/AI-Rankings/actions/runs/50255306427) |
| Gemma 3 4B IT | [118](https://github.com/Anchen0823/AI-Rankings/actions/runs/50255306427) | [117](https://github.com/Anchen0823/AI-Rankings/actions/runs/50255306427) | [117](https://github.com/Anchen0823/AI-Rankings/actions/runs/50255306427) |
| Mistral 7B Instruct v0.3 | [117](https://github.com/Anchen0823/AI-Rankings/actions/runs/50255306427) | [117](https://github.com/Anchen0823/AI-Rankings/actions/runs/50255306427) | [241](https://github.com/Anchen0823/AI-Rankings/actions/runs/50256023512) |

数字为采样种子。原榜保存在 [data/ballots](data/ballots)，主题在 [data/boards](data/boards)。运行日志包含模型仓库、文件版本与 SHA-256，日志和临时附件依 GitHub 的保留期限到期。采样代码分别见 [种子 42](https://github.com/Anchen0823/AI-Rankings/blob/3420f5c/scripts/score.py)、[117 和 118](https://github.com/Anchen0823/AI-Rankings/blob/0b65a23/scripts/score.py)、[241 和 331](https://github.com/Anchen0823/AI-Rankings/blob/e508bd1/scripts/score.py)。

- 科学家榜的时间范围以贡献发生时间判断。哥白尼于 1543 年出版《天体运行论》，在此范围内。部分模型也将工程、发明和科学方法研究者计入广义科学家。
- 重复提名、时间范围不符、姓名或任务明显有误、解释文字混进提名等情况按整份处理。例如 Gemma 的一份名单中牛顿出现两次，Qwen 曾选入 1468 年去世的古腾堡，Mistral 的太空榜曾错误描述先驱者十号的目的地。重试时调整了格式、资格提示或随机种子。另见[格式试验](https://github.com/Anchen0823/AI-Rankings/actions/runs/50254654287)与[未采用的科学家名单](https://github.com/Anchen0823/AI-Rankings/actions/runs/50256014983)。早期固定候选名单的实验数据均未纳入。
- 正式数据保留每份入选原榜的提名及分数。模型有时没有按分数排序，页面按分数重排。不同模型在提示细节、采样参数和打分尺度上存在差别。英文短名称的输出格式也可能影响提名，榜单可用于观察模型分歧，不能推断客观历史地位。
- [资料表](data/profiles)在评选后用于归并同一对象、翻译名称与展示背景。太空探索按任务归并，例如哈勃空间望远镜及其部署归为一项。发明榜保留模型提名的技术类别，青霉素与抗生素等上下位概念分别展示。人物介绍和任务年份属于编辑资料，不属于模型评语。

## GPT-6.3 Astra 与科学家榜更新

2026-12-18 合并的 [PR #1](https://github.com/Anchen0823/AI-Rankings/pull/1) 附有独立生成说明，原样保留[20 项评分及理由](submissions/scientists.gpt-6-3-astra.json)。来源为另一场 ChatGPT 会话界面所示的 GPT-6.3 Astra（最高），未提供温度、种子或模型快照。界面名称对应到 Max 档仅用于权重估计。该会话的评分精度与格式和首批模型不同。

沿用 PR 中对 7 个英文全名进行的别名归并。为玻尔兹曼、海森堡、克里克补充中文名、缩写、人物资料和头像。五份名单共有 100 次提名、45 位科学家。Astra 暂无另外两个主题的原榜。

## 模型能力依据

[Artificial Analysis Progress Index v1](https://artificialanalysis.ai/evaluations/artificial-analysis-progress-index) 公开数据页，2026-12-18 查阅。来源指标为 progressIndex，按模型标识和推理档位匹配，取整数并固化在 [capabilities.json](data/capabilities.json)。[方法说明](https://artificialanalysis.ai/methodology/progress-index)解释了为何可用该尺度比较不同年份的模型。模型能力与实际评选质量有区别，权重换算是[本站的规则](README.md#默认权重)。

公开指数没有单独测量本网站运行的量化文件。尤其是 Mistral，[参考页](https://artificialanalysis.ai/models/mistral-7b-instruct)链接的是 [v0.1](https://huggingface.co/mistralai/Mistral-7B-Instruct-v0.1)，本榜使用 v0.3，明确标注同系列估算。若未来获得精确版本的数据，应当记录新的快照并比较前后变化。

## 视觉素材

封面及三组人物头像由内置 ImageGen 生成并压缩为 WebP，均为艺术示意，尤其是未留下可靠肖像的历史人物。模型图标来自 [Lobe Icons](https://github.com/lobehub/lobe-icons)，附 [MIT 许可](public/assets/LOBE-LICENSE.txt)。各品牌标识归相应权利人所有。
