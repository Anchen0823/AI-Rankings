# 生成记录与编辑说明

首批三期榜单于 2026 年 12 月 18 日生成。四个模型分别在独立的 GitHub Actions 作业中运行 llama.cpp b7745，各自只接收主题问题、评选标准、名额及输出格式要求。没有给模型提供人选、名次或其他模型的分数。评选使用英文提示。每个主题每个模型仅计一份完整原榜。

## 入选记录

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

## 视觉素材

封面及两组人物头像由内置 ImageGen 生成并压缩为 WebP，均为艺术示意，尤其是未留下可靠肖像的历史人物。模型图标来自 [Lobe Icons](https://github.com/lobehub/lobe-icons)，附 [MIT 许可](public/assets/LOBE-LICENSE.txt)。各品牌标识归相应权利人所有。
