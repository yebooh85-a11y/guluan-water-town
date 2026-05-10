import { NextRequest, NextResponse } from 'next/server';

// 发布请求
interface PublishRequestBody {
  content: string;
  imageUrls?: string[];
  platform: 'xiaohongshu' | 'douyin';
}

interface PublishResponse {
  success: boolean;
  platform: string;
  message?: string;
  preview?: {
    title: string;
    content: string;
    tags: string[];
  };
  webUrl?: string;
}

// 小红书发布（模拟）
async function publishToXiaohongshu(
  content: string,
  images?: string[]
): Promise<PublishResponse> {
  // 实际需要小红书 token
  // 这里返回模拟结果
  const tags = content.match(/#[\w\u4e00-\u9fa5]+/g) || [];
  const title = content.split('\n')[0].replace(/【#】/, '').trim();

  return {
    success: true,
    platform: 'xiaohongshu',
    message: '内容已准备好，在小红书 App 中打开编辑页面',
    preview: {
      title: title.slice(0, 30),
      content: content.slice(0, 1000),
      tags: tags,
    },
    // 返回小红书发布的 deep link
    webUrl: 'xiaohongshu://publish',
  };
}

// 抖音发布（模拟）
async function publishToDouyin(
  content: string,
  images?: string[]
): Promise<PublishResponse> {
  // 实际需要抖音 token
  const tags = content.match(/#[\w\u4e00-\u9fa5]+/g) || [];
  const lines = content.split('\n').filter((l) => l.trim());
  const title = lines[0]?.replace(/【#】/, '').trim() || '古栾水镇';

  return {
    success: true,
    platform: 'douyin',
    message: '内容已准备好，在抖音 App 中打开发布页面',
    preview: {
      title: title.slice(0,
30),
      content: lines.slice(1).join('\n').slice(0, 500),
      tags: tags,
    },
    webUrl: 'douyin://publish',
  };
}

export async function POST(request: NextRequest) {
  try {
    const body: PublishRequestBody = await request.json();
    const { content, imageUrls, platform } = body;

    if (!content || !platform) {
      return NextResponse.json(
        { error: '请提供内容和平台' },
        { status: 400 }
      );
    }

    let result: PublishResponse;

    switch (platform) {
      case 'xiaohongshu':
        result = await publishToXiaohongshu(content, imageUrls);
        break;
      case 'douyin':
        result = await publishToDouyin(content, imageUrls);
        break;
      default:
        return NextResponse.json(
          { error: '不支持的平台' },
          { status: 400 }
        );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error('Publish error:', error);
    return NextResponse.json(
      { error: '发布失败' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    message: '内容分发 API',
    platforms: ['xiaohongshu', 'douyin'],
    usage: 'POST with { content, platform, imageUrls? }',
    note: '需要各平台开发者账号和 token',
  });
}