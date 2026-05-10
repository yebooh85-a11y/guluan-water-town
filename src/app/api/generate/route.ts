import { NextRequest, NextResponse } from 'next/server';
import { ollamaClient } from '@/lib/ollama';
import { filterKeywords } from '@/lib/keywords-filter';
import fs from 'fs';
import path from 'path';

// 加载景区信息
function loadGuluanInfo() {
  const infoPath = path.join(process.cwd(), 'src', 'data', 'guluan-water-town', 'info.json');
  const hotspotsPath = path.join(process.cwd(), 'src', 'data', 'guluan-water-town', 'hotspots.json');
  const foodsPath = path.join(process.cwd(), 'src', 'data', 'guluan-water-town', 'foods.json');
  const promptsPath = path.join(process.cwd(), 'src', 'data', 'guluan-water-town', 'prompts', 'templates.json');

  return {
    info: JSON.parse(fs.readFileSync(infoPath, 'utf-8')),
    hotspots: JSON.parse(fs.readFileSync(hotspotsPath, 'utf-8')),
    foods: JSON.parse(fs.readFileSync(foodsPath, 'utf-8')),
    prompts: JSON.parse(fs.readFileSync(promptsPath, 'utf-8')),
  };
}

interface GenerateRequestBody {
  topic: string;
  platform: 'xiaohongshu' | 'douyin';
  style?: 'general' | 'fashion' | 'food' | 'photo';
  length?: 'short' | 'medium' | 'long';
  apiKey?: string;
  apiProvider?: 'ollama' | 'openai';
}

// 调用云端 API（OpenAI 兼容）
async function generateWithCloudApi(
  prompt: string,
  systemPrompt: string,
  apiKey?: string
): Promise<string> {
  if (!apiKey) {
    throw new Error('请在设置中配置 API Key');
  }

  const response = await fetch(process.env.OPENAI_API_URL || 'https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || 'gpt-3.5-turbo',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 1000,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`API 请求失败: ${error}`);
  }

  const data = await response.json();
  return data.choices[0]?.message?.content || '';
}

export async function POST(request: NextRequest) {
  try {
    const body: GenerateRequestBody = await request.json();
    const { topic, platform, style = 'general', length = 'medium', apiKey, apiProvider = 'ollama' } = body;

    if (!topic) {
      return NextResponse.json(
        { error: '请提供生成主题' },
        { status: 400 }
      );
    }

    const { info, hotspots, foods, prompts } = loadGuluanInfo();

    // 构建提示词
    const platformConfig = prompts[platform === 'xiaohongshu' ? 'xiaohongshu' : 'douyin'];

    // 获取随机打卡点和美食
    const randomHotspots = hotspots.sort(() => Math.random() - 0.5).slice(0, 2);
    const randomFoods = foods.sort(() => Math.random() - 0.5).slice(0, 2);

    const systemPrompt = `${platformConfig.system}\n\n景区信息：\n- 名称：${info.name}\n- 地址：${info.location}\n- 开放时间：${info.openingHours}\n- 门票：成人${info.ticket.adult}元，学生${info.ticket.student}元\n- 特色：${info.highlights.join('、')}\n- 标签：${info.tags.join(' ')}\n\n热门打卡点：\n${randomHotspots.map((h: any) => `- ${h.name}：${h.description}`).join('\n')}\n\n特色美食：\n${randomFoods.map((f: any) => `- ${f.name}：${f.description}（${f.price}）`).join('\n')}`;

    // 根据平台和长度构建用户提示
    let contentPrompt = '';
    if (platform === 'xiaohongshu') {
      const lengthGuide = {
        short: '简短几行， emoji 丰富，带话题标签',
        medium: '适中长度，细节丰富， emoji 充足',
        long: '长篇详细，包含所有实用信息',
      };
      contentPrompt = `请以小红书风格写一篇关于"${topic}"的游玩推荐文案。\n\n要求：\n- ${lengthGuide[length]}\n- 使用表情符号\n- 包含实用信息（地址、时间、门票）\n- 带话题标签 #古栾水镇 #石家庄周边游\n- 适合${style}风格`;
    } else {
      const lengthGuide = {
        short: '15字以内标题+30字以内正文',
        medium: '20字以内标题+80字以内正文',
        long: '25字以内标题+150字以内正文',
      };
      contentPrompt = `请以抖音风格写一段关于"${topic}"的短视频文案。\n\n要求：\n- ${lengthGuide[length]}\n- 开头有悬念hook\n- 结尾有行动号召 CTA\n- 使用 emoji\n- 带话题标签 #古栾水镇`;
    }

    // 调用 AI 生成文案
    let generatedContent: string;
    try {
      if (apiProvider === 'openai' && apiKey) {
        // 使用云端 API
        generatedContent = await generateWithCloudApi(contentPrompt, systemPrompt, apiKey);
      } else {
        // 使用本地 Ollama
        generatedContent = await ollamaClient.generateContent(contentPrompt, systemPrompt);
      }
    } catch (aiError: any) {
      // 如果 AI 不可用，返回模板内容
      console.error('AI error:', aiError.message);
      generatedContent = getFallbackContent(topic, platform, randomHotspots, randomFoods, style);
    }

    // 违禁词检测
    const filterResult = filterKeywords(generatedContent);

    return NextResponse.json({
      success: true,
      content: generatedContent,
      filter: filterResult,
      metadata: {
        topic,
        platform,
        style,
        length,
        hotspots: randomHotspots,
        foods: randomFoods,
      },
    });
  } catch (error: any) {
    console.error('Generate error:', error);
    return NextResponse.json(
      { error: error.message || '生成失败，请重试' },
      { status: 500 }
    );
  }
}

// 备用内容（当 AI 不可用时）
function getFallbackContent(
  topic: string,
  platform: string,
  hotspots: any[],
  foods: any[],
  style: string
): string {
  if (platform === 'xiaohongshu') {
    return `【${topic} | 古栾水镇攻略】\n\n姐妹们！发现了一个超级出片的地方——古栾水镇！\n\n📍 位置：河北省石家庄市栾城区\n⏰ 开放时间：09:00-21:00\n💰 门票：成人59元，学生29元\n\n🔥 推荐打卡点：\n${hotspots.map((h) => `• ${h.name}：${h.description}`).join('\n')}\n\n🍜 必吃美食：\n${foods.map((f) => `• ${f.name}（${f.price}）`).join('\n')}\n\n✨ 小贴士：穿汉服或者新中式风格的衣服超级出片！\n\n#古栾水镇 #石家庄周边游 #河北旅游 #周末去哪 #小众旅行地`;
  } else {
    return `${topic} | 古栾水镇\n\n👆点击下方链接查看详情\n\n河北省石家庄市栾城区的一个绝美水镇！\n\n小桥流水、红灯笼、古建筑...\n\n周末不知道去哪玩？来这里就对了！\n\n📍 点击头像定位\n\n#古栾水镇 #石家庄 #周边游 #打卡`;
  }
}