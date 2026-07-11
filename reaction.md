# Reaction Grounding

事实底座（非反应样本）：
- official/media:

来源/反应样本：
- [S1] platform: theqoo/Pann/DC url/source:  raw/snippet:  stance:  voice:
- [S2] platform: Reddit/YouTube评论/X/Threads/TikTok/Instagram url/source:  raw/snippet:  stance:  voice:

评论池：
- [C1] platform: theqoo/Pann/DC url/source:  raw/snippet:  voice:
- [C2] platform: Reddit/YouTube评论/X/Threads/TikTok/Instagram url/source:  raw/snippet:  voice:
- [C3] platform:  url/source:  raw/snippet:  voice:
- [C4] platform:  url/source:  raw/snippet:  voice:
- [C5] platform:  url/source:  raw/snippet:  voice:
- [C6] platform:  url/source:  raw/snippet:  voice:

口音特征：
- 句长/问法：
- 情绪词/重复点：
- 平台梗/禁用语：
- 口音回写候选：把 raw/snippet 里的短问法、重复词或平台梗列在这里，脚本必须用到其中一部分。

平台声线：
- forum:
- x:
- threads:
- reddit:
- youtube:
- 小红书/微博:

观点簇：
- C1 -> S1:
- C2 -> S2:

角色分配：
- 平台自然角色：
- 绑定观点簇：
- 发布版处理：不要把搬运楼/路人楼/质疑楼/粉丝楼/控场楼/吐槽楼整齐排满；正式发布尽量去掉角色名前缀。

脚本：
1. [依据:C1/C2]
2. [依据:C3]
3. 短楼/追问楼/半懂不懂楼：[依据:C4/C5]
4. 重复补充/轻跑题楼：[依据:C6]

边界：
- 这是互动脚本，不是真实网友评论。
