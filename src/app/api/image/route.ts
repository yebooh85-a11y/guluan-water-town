import { NextRequest, NextResponse } from 'next/server';

// 图片生成请求
interface ImageRequestBody {
  prompt: string;
  style?: 'ancient' | 'modern' | 'watercolor';
  size?: 'square' | 'portrait' | 'landscape';
}

interface GenerateImageResponse {
  success: boolean;
  imageUrl?: string;
  prompt?: string;
  error?: string;
}

// 检查图片生成服务是否可用（需要本地 Stable Diffusion 或类似服务）
async function checkImageService(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);

    const response = await fetch('http://localhost:7860/sdapi/v1/options', {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timeout);
    return response.ok;
  } catch {
    return false;
  }
}

// 调用图片生成服务
async function generateImage(
  prompt: string,
  style: string = 'ancient'
): Promise<GenerateImageResponse> {
  // 构建风格化提示词
  const stylePrompts: Record<string, string> = {
    ancient: 'Chinese ancient style, traditional water town, Guluan Water Town, architecture, lantern, bridge, --ar 4:3 --v 6',
    modern: 'modern travel photo, Guluan Water Town, travel, beautiful light --ar 4:3 --v 6',
    watercolor: 'watercolor painting style, Chinese water town, soft colors, Guluan Water Town --ar 4:3 --v 6',
  };

  const fullPrompt = stylePrompts[style] || stylePrompts.ancient;

  try {
    const response = await fetch('http://localhost:7860/sdapi/v1/txt2img', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: fullPrompt,
        negative_prompt: 'low quality, blurry, distorted',
        steps: 20,
        width: 512,
        height: 384,
        cfg_scale: 7,
      }),
    });

    if (!response.ok) {
      throw new Error('Image generation failed');
    }

    const data = await response.json();
    return {
      success: true,
      imageUrl: `data:image/png;base64,${data.images[0]}`,
      prompt: fullPrompt,
    };
  } catch (error) {
    console.error('Image generation error:', error);
    return {
      success: false,
      error: '图片生成服务不可用，请确保 Stable Diffusion WebUI 正在运行',
      prompt: fullPrompt,
    };
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: ImageRequestBody = await request.json();
    const { prompt, style = 'ancient', size = 'landscape' } = body;

    if (!prompt) {
      return NextResponse.json(
        { error: '请提供图片描述' },
        { status: 400 }
      );
    }

    // 先检查服务是否可用
    const serviceAvailable = await checkImageService();

    if (!serviceAvailable) {
      // 服务不可用，返回提示信息
      return NextResponse.json({
        success: false,
        error: '图片生成服务未运行',
        message: '请启动 Stable Diffusion WebUI 或其他图片生成服务',
        prompt: prompt,
        note: '你可以使用 freefloa.art 或其他在线图片生成服务',
      });
    }

    // 生成图片
    const result = await generateImage(prompt, style);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Image API error:', error);
    return NextResponse.json(
      { error: '图片生成失败' },
      { status: 500 }
    );
  }
}

// GET 请求返回使用说明
export async function GET() {
  return NextResponse.json({
    message: '图片生成 API',
    usage: 'POST with { prompt, style, size }',
    styles: ['ancient', 'modern', 'watercolor'],
    sizes: ['square', 'portrait', 'landscape'],
    note: '需要本地 Stable Diffusion WebUI 运行在 http://localhost:7860',
  });
}